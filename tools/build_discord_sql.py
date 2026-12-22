"""
Generate the Supabase PostgreSQL pg_net trigger SQL for real-time Discord
Webhook notifications in Spanish (Knekro streamer style).
- Groups multiple catches or deaths from the same save into ONE compact embed
  per player (zero spam), showing the highest-level (or shiny) Pokemon sprite.
- Alerts ONLY on: route captures (with Shiny hype), fallen Pokemon / manual life
  loss, and gym badges completed.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

GYMS_MAP = {
    "johto_1": {"leader": "Pegaso", "badge": "Medalla Céfiro", "num": 1, "region": "Johto", "sprite": "falkner"},
    "johto_2": {"leader": "Antón", "badge": "Medalla Colmena", "num": 2, "region": "Johto", "sprite": "bugsy"},
    "johto_3": {"leader": "Blanca", "badge": "Medalla Planicie", "num": 3, "region": "Johto", "sprite": "whitney"},
    "johto_4": {"leader": "Morti", "badge": "Medalla Niebla", "num": 4, "region": "Johto", "sprite": "morty"},
    "johto_5": {"leader": "Aníbal", "badge": "Medalla Tormenta", "num": 5, "region": "Johto", "sprite": "chuck"},
    "johto_6": {"leader": "Yasmina", "badge": "Medalla Mineral", "num": 6, "region": "Johto", "sprite": "jasmine"},
    "johto_7": {"leader": "Fredo", "badge": "Medalla Glaciar", "num": 7, "region": "Johto", "sprite": "pryce"},
    "johto_8": {"leader": "Débora", "badge": "Medalla Dragón", "num": 8, "region": "Johto", "sprite": "clair"},
    "johto_league": {"leader": "Lance", "badge": "Liga Johto", "num": 9, "region": "Liga Johto", "sprite": "lance"},
    "kanto_1": {"leader": "Lt. Surge", "badge": "Medalla Trueno", "num": 9, "region": "Kanto", "sprite": "ltsurge"},
    "kanto_2": {"leader": "Sabrina", "badge": "Medalla Pantano", "num": 10, "region": "Kanto", "sprite": "sabrina"},
    "kanto_3": {"leader": "Misty", "badge": "Medalla Cascada", "num": 11, "region": "Kanto", "sprite": "misty"},
    "kanto_4": {"leader": "Erika", "badge": "Medalla Arcoíris", "num": 12, "region": "Kanto", "sprite": "erika"},
    "kanto_5": {"leader": "Sachiko", "badge": "Medalla Alma", "num": 13, "region": "Kanto", "sprite": "janine"},
    "kanto_6": {"leader": "Brock", "badge": "Medalla Roca", "num": 14, "region": "Kanto", "sprite": "brock"},
    "kanto_7": {"leader": "Blaine", "badge": "Medalla Volcán", "num": 15, "region": "Kanto", "sprite": "blaine"},
    "kanto_8": {"leader": "Azul", "badge": "Medalla Tierra", "num": 16, "region": "Kanto", "sprite": "blue"},
}


def build_sql(
    webhook_placeholder: str,
    mention_tag: str = "@here",
    player_mentions: dict[str, str] | None = None,
) -> str:
    gd_raw = (ROOT / "js" / "gamedata.js").read_text(encoding="utf-8")
    gd = json.loads(gd_raw[gd_raw.index("window.HG_DATA = ") + 17 :].strip().rstrip(";"))
    species_map = {str(p["id"]): p["name"] for p in gd["pokemon"] if p}

    mentions_map = player_mentions or {
        "charlie": "Charlie",
        "kaqui": "Kaqui",
        "berzek": "Berzek",
        "koke": "Koke",
    }

    sp_json = json.dumps(species_map, ensure_ascii=False, separators=(",", ":")).replace("'", "''")
    gm_json = json.dumps(GYMS_MAP, ensure_ascii=False, separators=(",", ":")).replace("'", "''")
    mn_json = json.dumps(mentions_map, ensure_ascii=False, separators=(",", ":")).replace("'", "''")

    return f"""-- ============================================================================
-- HeartGold Randomlocke · Alertas de Discord estilo Knekro (Supabase pg_net)
-- Agrupa capturas y muertes múltiples de un mismo guardado en 1 sola tarjeta
-- compacta (mostrando el sprite del Pokémon Shiny o de mayor nivel).
-- ============================================================================

create extension if not exists pg_net;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.discord_config (
  room_id text primary key,
  webhook_url text not null,
  dashboard_url text not null default 'https://quinnderella.github.io/hg-randomlocke/',
  updated_at timestamptz not null default now()
);
revoke all on table private.discord_config from public, anon, authenticated;

insert into private.discord_config (room_id, webhook_url, dashboard_url)
values (
  'hg-johto-locke',
  '{webhook_placeholder}',
  'https://quinnderella.github.io/hg-randomlocke/'
)
on conflict (room_id) do update
set webhook_url = excluded.webhook_url,
    dashboard_url = excluded.dashboard_url,
    updated_at = now();

create table if not exists private.discord_announced_deaths (
  room_id text not null,
  player_id text not null,
  mon_pid text not null,
  announced_at timestamptz not null default now(),
  primary key (room_id, player_id, mon_pid)
);
revoke all on table private.discord_announced_deaths from public, anon, authenticated;

-- Registrar caidos ya existentes para no repetir alertas viejas al reinstalar el trigger
insert into private.discord_announced_deaths (room_id, player_id, mon_pid)
select
  r.room_id,
  p.key as player_id,
  coalesce(m->>'pid', m->>'uid') as mon_pid
from public.locke_rooms r,
     jsonb_each(coalesce(r.state->'players', '{{}}'::jsonb)) p,
     jsonb_array_elements(coalesce(p.value->'pokemon', '[]'::jsonb)) m
where coalesce(m->>'pid', m->>'uid') is not null
  and not coalesce((m->>'isEgg')::boolean, false)
  and (
    (m->>'status') = 'dead'
    or (
      (m->>'status') = 'team'
      and coalesce((m->>'hpCurrent')::int, 1) = 0
      and coalesce((m->>'hpMax')::int, 0) > 0
    )
  )
on conflict do nothing;

create or replace function private.clean_gen4_nick(raw_nick text)
returns text
language sql
immutable
as $$
  select translate(
    coalesce(raw_nick, '???'),
    '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑯⑰⑱⑲⑳⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽⑾⑿⒀⒁⒂⒃⒄⒅⒆⒇⒈⒉⒊⒎⒏',
    '😊😆😠😢↗↘☽×÷¹²³…:;♠♣♥♦★◉●■◆♪%☀☁☂☃😊😆😠😢↗☽ ⁴₧₦ __'
  );
$$;

create or replace function private.notify_discord_locke_events()
returns trigger
language plpgsql
security definer
set search_path = private, public, net
as $$
declare
  v_webhook text;
  v_embeds jsonb := '[]'::jsonb;
  v_species jsonb := '{sp_json}'::jsonb;
  v_gyms jsonb := '{gm_json}'::jsonb;
  v_mentions jsonb := '{mn_json}'::jsonb;
  v_colors jsonb := '{{"charlie":16103746,"kaqui":3718648,"berzek":16007006,"koke":3462041}}'::jsonb;
  v_pid text;
  v_old_p jsonb;
  v_new_p jsonb;
  v_pname text;
  v_pcolor int;
  v_max_lives int;
  v_base_lives int;
  v_pvp_titles int;
  v_old_adj int;
  v_new_adj int;
  v_dead_cnt int;
  v_lives_left int;
  v_mon jsonb;
  v_mon_pid text;
  v_sp_id text;
  v_sp_name text;
  v_nick text;
  v_lv_int int;
  v_route text;
  v_sprite text;
  v_shiny boolean;
  v_old_had_pid boolean;
  v_old_was_dead boolean;
  v_is_dead_now boolean;
  v_already_announced boolean;
  v_badge text;
  v_gym jsonb;
  v_new_count int;
  v_old_sync text;
  v_pick int;
  v_msg text;
  v_ping_here boolean := false;
  v_extra_mentions text := '';
  v_content text := '';
  v_earned_badges text[] := array[]::text[];
  v_check_pid text;
  v_old_have_cnt int;
  v_new_have_cnt int;
  v_missing_pid text;
  v_missing_name text;
  v_missing_mention text;
  v_badge_thumb text;
  -- Per-player batch accumulators (1 compact embed per save)
  v_catch_cnt int;
  v_catch_lines text;
  v_catch_any_shiny boolean;
  v_catch_top_score int;
  v_catch_top_sprite text;
  v_catch_single_nick text;
  v_catch_single_sp text;
  v_catch_single_lv int;
  v_catch_single_route text;
  v_dead_new_cnt int;
  v_dead_lines text;
  v_dead_top_lv int;
  v_dead_top_sprite text;
  v_dead_single_nick text;
  v_dead_single_sp text;
  v_dead_single_lv int;
  v_dead_single_route text;
  v_score int;
begin
  -- Nunca avisar en modo Demo
  if coalesce((NEW.state->>'isDemo')::boolean, false) then
    return NEW;
  end if;

  select webhook_url
    into v_webhook
    from private.discord_config
   where room_id = NEW.room_id;

  if v_webhook is null or v_webhook = '' or v_webhook like '%PEGA_AQUI%' then
    return NEW;
  end if;

  v_base_lives := coalesce((NEW.state->'settings'->>'maxLives')::int, 10);

  for v_pid in select unnest(array['charlie', 'kaqui', 'berzek', 'koke']) loop
    v_old_p := coalesce(OLD.state->'players'->v_pid, '{{}}'::jsonb);
    v_new_p := coalesce(NEW.state->'players'->v_pid, '{{}}'::jsonb);
    v_pname := coalesce(v_new_p->>'name', initcap(v_pid));
    v_pcolor := coalesce((v_colors->>v_pid)::int, 16103746);

    v_old_adj := coalesce((OLD.state->'lifeAdjust'->>v_pid)::int, 0);
    v_new_adj := coalesce((NEW.state->'lifeAdjust'->>v_pid)::int, 0);

    select count(*)
      into v_pvp_titles
      from jsonb_array_elements(coalesce(NEW.state->'matches', '[]'::jsonb)) fm
     where fm->>'stage' = 'final'
       and fm->>'winner' = v_pid;

    v_max_lives := v_base_lives + v_pvp_titles;

    select count(*)
      into v_dead_cnt
      from jsonb_array_elements(coalesce(v_new_p->'pokemon', '[]'::jsonb)) m
     where not coalesce((m->>'isEgg')::boolean, false)
       and (
         (m->>'status') = 'dead'
         or (
           (m->>'status') = 'team'
           and coalesce((m->>'hpCurrent')::int, 1) = 0
           and coalesce((m->>'hpMax')::int, 0) > 0
         )
       );

    v_lives_left := greatest(0, least(v_max_lives, v_max_lives - v_dead_cnt + v_new_adj));

    -- 1) VIDA PERDIDA MANUAL (- botón: wipe o caído liberado)
    if v_new_adj < v_old_adj then
      v_pick := floor(random() * 3)::int;
      v_msg := case v_pick
        when 0 then format('¡Madre mía! **%s** se acaba de dejar %s vida(s) por el camino. ¡A espabilar, tío, que esto se va al mondongo!', v_pname, (v_old_adj - v_new_adj))
        when 1 then format('¡Pero qué desastre, macho! **%s** pierde %s vida(s). Ni IlloJuan palma vidas tan rápido, eh.', v_pname, (v_old_adj - v_new_adj))
        else format('F en el chat... **%s** palma %s vida(s) (wipe o caído liberado). ¡Qué sufrimiento!', v_pname, (v_old_adj - v_new_adj))
      end;
      v_ping_here := true;
      v_embeds := v_embeds || jsonb_build_object(
        'title', format('💔 Vida perdida · %s', v_pname),
        'description', format('%s%s❤️ Vidas restantes: **%s / %s**', v_msg, E'\\n', v_lives_left, v_max_lives),
        'color', 15158332
      );
    end if;

    -- 2) ACUMULAR NUEVAS CAPTURAS Y MUERTES DEL GUARDADO (1 tarjeta compacta por categoría)
    v_old_sync := v_old_p->>'lastSyncAt';
    v_new_count := jsonb_array_length(coalesce(v_new_p->'pokemon', '[]'::jsonb));

    v_catch_cnt := 0;
    v_catch_lines := '';
    v_catch_any_shiny := false;
    v_catch_top_score := -1;
    v_catch_top_sprite := null;

    v_dead_new_cnt := 0;
    v_dead_lines := '';
    v_dead_top_lv := -1;
    v_dead_top_sprite := null;

    if not (v_old_sync is null and v_new_count > 1) then
      for v_mon in select * from jsonb_array_elements(coalesce(v_new_p->'pokemon', '[]'::jsonb)) loop
        -- Ignorar huevos sin eclosionar (asi no avisa #0 y celebra cuando nace!)
        if coalesce((v_mon->>'isEgg')::boolean, false) or coalesce(v_mon->>'speciesId', '0') = '0' then
          continue;
        end if;

        v_mon_pid := coalesce(v_mon->>'pid', v_mon->>'uid');
        v_sp_id := coalesce(v_mon->>'speciesId', '0');
        v_sp_name := coalesce(v_species->>v_sp_id, '#' || v_sp_id);
        v_nick := private.clean_gen4_nick(v_mon->>'nickname');
        v_lv_int := coalesce((v_mon->>'level')::int, 1);
        v_route := nullif(trim(coalesce(v_mon->>'route', '')), '');
        v_shiny := coalesce((v_mon->>'shiny')::boolean, false);
        v_sprite := format(
          'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/%s%s.png',
          case when v_shiny then 'shiny/' else '' end,
          v_sp_id
        );

        select exists(
          select 1 from jsonb_array_elements(coalesce(v_old_p->'pokemon', '[]'::jsonb)) om
           where coalesce(om->>'pid', om->>'uid') = v_mon_pid
             and not coalesce((om->>'isEgg')::boolean, false)
             and coalesce(om->>'speciesId', '0') <> '0'
        ) into v_old_had_pid;

        select exists(
          select 1 from jsonb_array_elements(coalesce(v_old_p->'pokemon', '[]'::jsonb)) om
           where coalesce(om->>'pid', om->>'uid') = v_mon_pid
             and (
               om->>'status' = 'dead'
               or (
                 om->>'status' = 'team'
                 and coalesce((om->>'hpCurrent')::int, 1) = 0
                 and coalesce((om->>'hpMax')::int, 0) > 0
               )
             )
        ) into v_old_was_dead;

        v_is_dead_now := (
          (v_mon->>'status') = 'dead'
          or (
            (v_mon->>'status') = 'team'
            and coalesce((v_mon->>'hpCurrent')::int, 1) = 0
            and coalesce((v_mon->>'hpMax')::int, 0) > 0
          )
        );

        -- 2a) Caido en batalla (0 HP al instante) o en Caja 18 (sin duplicar alerta)
        if v_is_dead_now and not v_old_was_dead then
          select exists(
            select 1
              from private.discord_announced_deaths d
             where d.room_id = NEW.room_id
               and d.player_id = v_pid
               and d.mon_pid = v_mon_pid
          ) into v_already_announced;

          if not v_already_announced then
            insert into private.discord_announced_deaths (room_id, player_id, mon_pid)
            values (NEW.room_id, v_pid, v_mon_pid)
            on conflict do nothing;

            v_dead_new_cnt := v_dead_new_cnt + 1;
            v_dead_lines := v_dead_lines || format(
              '%s• **%s** (%s · Nv.%s)%s',
              case when v_dead_new_cnt > 1 then E'\\n' else '' end,
              v_nick, v_sp_name, v_lv_int,
              case when v_route is not null then format(' — *%s*', v_route) else '' end
            );
            if v_lv_int > v_dead_top_lv then
              v_dead_top_lv := v_lv_int;
              v_dead_top_sprite := v_sprite;
            end if;
            v_dead_single_nick := v_nick;
            v_dead_single_sp := v_sp_name;
            v_dead_single_lv := v_lv_int;
            v_dead_single_route := v_route;
          end if;

        -- 2b) Nueva captura de ruta (o starter / shiny)
        elsif not v_old_had_pid then
          v_catch_cnt := v_catch_cnt + 1;
          if v_shiny then
            v_catch_any_shiny := true;
          end if;
          v_catch_lines := v_catch_lines || format(
            '%s• %s**%s** (%s · Nv.%s)%s',
            case when v_catch_cnt > 1 then E'\\n' else '' end,
            case when v_shiny then '✨ ' else '' end,
            v_nick, v_sp_name, v_lv_int,
            case when v_route is not null then format(' — *%s*', v_route) else '' end
          );
          -- Priorizar sprite de Shiny y luego el de mayor nivel
          v_score := v_lv_int + case when v_shiny then 1000 else 0 end;
          if v_score > v_catch_top_score then
            v_catch_top_score := v_score;
            v_catch_top_sprite := v_sprite;
          end if;
          v_catch_single_nick := v_nick;
          v_catch_single_sp := v_sp_name;
          v_catch_single_lv := v_lv_int;
          v_catch_single_route := v_route;
        end if;
      end loop;
    end if;

    -- Emitir 1 sola tarjeta compacta de capturas si hubo >= 1
    if v_catch_cnt = 1 then
      if v_catch_any_shiny then
        v_msg := format('¡PERO QUÉ ME ESTÁS CONTANDO! ¡¡UN SHINY!! **%s** acaba de pillar a **%s** (%s · Nv.%s). ¡Llama a IlloJuan ahora mismo que esto es historia de Pokémon, tío!', v_pname, v_catch_single_nick, v_catch_single_sp, v_catch_single_lv);
      else
        v_pick := floor(random() * 4)::int;
        v_msg := case v_pick
          when 0 then format('**%s** acaba de cazar a **%s** (%s · Nv.%s). ¡Vaya bicharraco! Que se lo enseñen a IlloJuan, que se va a quedar loco.', v_pname, v_catch_single_nick, v_catch_single_sp, v_catch_single_lv)
          when 1 then format('¡Pero bueno! **%s** ficha a **%s** (%s · Nv.%s) para el equipo. Ni tan mal, ¿eh? Se vienen cositas.', v_pname, v_catch_single_nick, v_catch_single_sp, v_catch_single_lv)
          when 2 then format('A ver, a ver... **%s** atrapa a **%s** (%s · Nv.%s). Esto huele a buen mondongo, tío.', v_pname, v_catch_single_nick, v_catch_single_sp, v_catch_single_lv)
          else format('¡Qué barbaridad! **%s** se saca de la manga a **%s** (%s · Nv.%s). A ver qué tal sale este bicho.', v_pname, v_catch_single_nick, v_catch_single_sp, v_catch_single_lv)
        end;
      end if;
      v_embeds := v_embeds || jsonb_build_object(
        'title', format('%s · %s', case when v_catch_any_shiny then '✨ ¡¡UN SHINY!!' else '🎯 Nueva captura' end, v_pname),
        'description', format(
          '%s%s',
          v_msg,
          case when v_catch_single_route is not null then format('%s📍 Ruta: **%s**', E'\\n', v_catch_single_route) else '' end
        ),
        'color', v_pcolor,
        'thumbnail', jsonb_build_object('url', v_catch_top_sprite)
      );
    elsif v_catch_cnt > 1 then
      if v_catch_any_shiny then
        v_msg := format('¡PERO QUÉ ME ESTÁS CONTANDO! **%s** se lleva **%s Pokémon** (¡con SHINY incluido!). ¡Llama a IlloJuan ahora mismo, tío!', v_pname, v_catch_cnt);
      else
        v_pick := floor(random() * 3)::int;
        v_msg := case v_pick
          when 0 then format('¡Pero bueno! **%s** viene desatado y se lleva **%s fichajes** de golpe. Esto huele a buen mondongo, tío:', v_pname, v_catch_cnt)
          when 1 then format('¡Qué barbaridad! **%s** acaba de atrapar **%s bichos** del tirón. Que se lo enseñen a IlloJuan, que se va a quedar loco:', v_pname, v_catch_cnt)
          else format('A ver, a ver... **%s** suma **%s Pokémon** nuevos al equipo. Ni tan mal, ¿eh?:', v_pname, v_catch_cnt)
        end;
      end if;
      v_embeds := v_embeds || jsonb_build_object(
        'title', format('%s · %s', case when v_catch_any_shiny then format('✨ %s capturas (¡SHINY!)', v_catch_cnt) else format('🎯 %s nuevas capturas', v_catch_cnt) end, v_pname),
        'description', format('%s%s%s', v_msg, E'\\n\\n', v_catch_lines),
        'color', v_pcolor,
        'thumbnail', jsonb_build_object('url', v_catch_top_sprite)
      );
    end if;

    -- Emitir 1 sola tarjeta compacta de caídos si hubo >= 1
    if v_dead_new_cnt = 1 then
      v_ping_here := true;
      v_pick := floor(random() * 4)::int;
      v_msg := case v_pick
        when 0 then format('¡No me fastidies, tío! Se nos ha ido **%s** (%s · Nv.%s) de **%s**... Directo pal mondongo y a la Caja 18. F en el chat.', v_dead_single_nick, v_dead_single_sp, v_dead_single_lv, v_pname)
        when 1 then format('¡Me cago en la leche! **%s** pierde a **%s** (%s · Nv.%s) en combate. Ni IlloJuan la lía así, macho... qué pena más grande.', v_pname, v_dead_single_nick, v_dead_single_sp, v_dead_single_lv)
        when 2 then format('¡Ay, pobrecillo! **%s** (%s · Nv.%s) de **%s** ha caído. Un minuto de silencio, que esto duele muchísimo, eh.', v_dead_single_nick, v_dead_single_sp, v_dead_single_lv, v_pname)
        else format('Qué desastre, tío... **%s** (%s · Nv.%s) de **%s** no lo ha contado. Descansa en paz, crack.', v_dead_single_nick, v_dead_single_sp, v_dead_single_lv, v_pname)
      end;
      v_embeds := v_embeds || jsonb_build_object(
        'title', format('🪦 Ha caído %s · %s', v_dead_single_nick, v_pname),
        'description', format(
          '%s%s%s❤️ Vidas restantes: **%s / %s**',
          v_msg,
          case when v_dead_single_route is not null then format('%s📍 Capturado en: *%s*', E'\\n', v_dead_single_route) else '' end,
          E'\\n',
          v_lives_left, v_max_lives
        ),
        'color', 15158332,
        'thumbnail', jsonb_build_object('url', v_dead_top_sprite)
      );
    elsif v_dead_new_cnt > 1 then
      v_ping_here := true;
      v_msg := format('¡Me cago en la leche, qué masacre! **%s** acaba de mandar **%s Pokémon** directos pal mondongo y a la Caja 18. Ni IlloJuan monta un drama así, macho:', v_pname, v_dead_new_cnt);
      v_embeds := v_embeds || jsonb_build_object(
        'title', format('🪦 %s Pokémon caídos · %s', v_dead_new_cnt, v_pname),
        'description', format('%s%s%s%s%s❤️ Vidas restantes: **%s / %s**', v_msg, E'\\n\\n', v_dead_lines, E'\\n\\n', '', v_lives_left, v_max_lives),
        'color', 15158332,
        'thumbnail', jsonb_build_object('url', v_dead_top_sprite)
      );
    end if;

    -- 3) GIMNASIO COMPLETADO
    for v_badge in
      select jsonb_array_elements_text(coalesce(v_new_p->'badges', '[]'::jsonb))
      except
      select jsonb_array_elements_text(coalesce(v_old_p->'badges', '[]'::jsonb))
    loop
      v_gym := v_gyms->v_badge;
      if v_gym is not null then
        v_ping_here := true;
        v_pick := floor(random() * 3)::int;
        v_msg := case v_pick
          when 0 then format('¡Vaya paliza! **%s** se ha pasado por la piedra a **%s** y se lleva la **%s** (%s). ¡Esto ni IlloJuan se lo pasa tan limpio!', v_pname, v_gym->>'leader', v_gym->>'badge', v_gym->>'region')
          when 1 then format('¡Brutal, eh! **%s** acaba de tumbar a **%s** y ya tiene la **%s** en el bolsillo (%s). ¡Esto es cine!', v_pname, v_gym->>'leader', v_gym->>'badge', v_gym->>'region')
          else format('¡Qué barbaridad! **%s** revienta a **%s** y **%s** pa'' la saca (%s). ¡Mondongo puro y duro!', v_pname, v_gym->>'leader', v_gym->>'badge', v_gym->>'region')
        end;
        v_embeds := v_embeds || jsonb_build_object(
          'title', format('🏅 Gimnasio completado · %s', v_pname),
          'description', v_msg,
          'color', 16103746,
          'thumbnail', jsonb_build_object('url', format('https://play.pokemonshowdown.com/sprites/trainers/%s.png', v_gym->>'sprite'))
        );
        if not (v_badge = any(v_earned_badges)) then
          v_earned_badges := array_append(v_earned_badges, v_badge);
        end if;
      end if;
    end loop;
  end loop;

  -- 4) PROGRESO GRUPAL DE GIMNASIOS (3/4 -> apurar al que falta · 4/4 -> toca PvP)
  for v_badge in select unnest(v_earned_badges) loop
    v_gym := v_gyms->v_badge;
    if v_gym is null then
      continue;
    end if;

    v_old_have_cnt := 0;
    v_new_have_cnt := 0;
    v_missing_pid := null;

    for v_check_pid in select unnest(array['charlie', 'kaqui', 'berzek', 'koke']) loop
      if exists (
        select 1
          from jsonb_array_elements_text(coalesce(OLD.state->'players'->v_check_pid->'badges', '[]'::jsonb)) b
         where b = v_badge
      ) then
        v_old_have_cnt := v_old_have_cnt + 1;
      end if;

      if exists (
        select 1
          from jsonb_array_elements_text(coalesce(NEW.state->'players'->v_check_pid->'badges', '[]'::jsonb)) b
         where b = v_badge
      ) then
        v_new_have_cnt := v_new_have_cnt + 1;
      else
        v_missing_pid := v_check_pid;
      end if;
    end loop;

    if (v_badge like 'johto_%' and v_badge <> 'johto_league') or v_badge like 'kanto_%' then
      v_badge_thumb := format('https://quinnderella.github.io/hg-randomlocke/assets/badges/%s.png', v_badge);
    else
      v_badge_thumb := format('https://play.pokemonshowdown.com/sprites/trainers/%s.png', v_gym->>'sprite');
    end if;

    -- Solo falta 1 persona (3/4)
    if v_new_have_cnt = 3 and v_old_have_cnt < 3 and v_missing_pid is not null then
      v_missing_name := coalesce(NEW.state->'players'->v_missing_pid->>'name', initcap(v_missing_pid));
      v_missing_mention := coalesce(v_mentions->>v_missing_pid, v_missing_name);
      if position(v_missing_mention in v_extra_mentions) = 0 then
        v_extra_mentions := trim(v_extra_mentions || ' ' || v_missing_mention);
      end if;

      v_pick := floor(random() * 4)::int;
      v_msg := case v_pick
        when 0 then format('¡Espabila, %s! Ya se han pasado a **%s** los otros 3 y solo quedas tú para el PvP, tío. ¡Deja de dar vueltas que esto se va al mondongo!', v_missing_mention, v_gym->>'leader')
        when 1 then format('Oye %s, ¡que ya están 3 de 4 con la **%s**! Ni IlloJuan tarda tanto en pasarse un gimnasio, macho. ¡A darle caña!', v_missing_mention, v_gym->>'badge')
        when 2 then format('¡Pero bueno, %s! Toda la peña esperando con la **%s** lista pa'' darse de tortas en el PvP y tú aún sin tumbar a **%s**. ¡Venga, dale gas, tío!', v_missing_mention, v_gym->>'badge', v_gym->>'leader')
        else format('¡Atención! Solo falta %s contra **%s** (%s). Como sigas así nos jubilamos antes del combate PvP, eh. ¡A por esa medalla!', v_missing_mention, v_gym->>'leader', v_gym->>'badge')
      end;

      v_embeds := v_embeds || jsonb_build_object(
        'title', format('⏳ ¡Solo falta %s! (3/4 · %s)', v_missing_name, v_gym->>'badge'),
        'description', v_msg,
        'color', 16750848,
        'thumbnail', jsonb_build_object('url', v_badge_thumb)
      );

    -- Todos completaron el gimnasio (4/4)
    elsif v_new_have_cnt = 4 and v_old_have_cnt < 4 then
      v_ping_here := true;
      v_pick := floor(random() * 3)::int;
      v_msg := case v_pick
        when 0 then format('¡SE VIENE, SE VIENE! Los 4 ya tenéis la **%s** tras tumbar a **%s**. ¡A prepararse los equipos que toca PvP y esto va a ser puro cine!', v_gym->>'badge', v_gym->>'leader')
        when 1 then format('¡4 de 4 con la **%s**! Ya no hay excusas, tío: preparad los equipos que toca darse de tortas en el PvP. ¡Mondongo total!', v_gym->>'badge')
        else format('¡Brutal! Los 4 habéis pasado por la piedra a **%s** (**%s**). Que llame alguien a IlloJuan porque el PvP de ahora va a ser histórico.', v_gym->>'leader', v_gym->>'badge')
      end;

      v_embeds := v_embeds || jsonb_build_object(
        'title', format('⚔️ ¡4/4 completado · Hora del PvP! (%s)', v_gym->>'badge'),
        'description', v_msg,
        'color', 5763719,
        'thumbnail', jsonb_build_object('url', v_badge_thumb)
      );
    end if;
  end loop;

  if jsonb_array_length(v_embeds) > 0 then
    v_content := trim(
      concat_ws(
        ' ',
        case when v_ping_here then '{mention_tag}' else null end,
        nullif(v_extra_mentions, '')
      )
    );
    perform net.http_post(
      url := v_webhook,
      headers := '{{"Content-Type":"application/json"}}'::jsonb,
      body := jsonb_build_object(
        'username', 'Kenkro',
        'content', v_content,
        'allowed_mentions', jsonb_build_object('parse', jsonb_build_array('roles', 'users', 'everyone')),
        'embeds', (select jsonb_agg(e) from (select value as e from jsonb_array_elements(v_embeds) limit 10) sub)
      )
    );
  end if;

  return NEW;
end;
$$;

revoke all on function private.notify_discord_locke_events() from public, anon, authenticated;
revoke all on function private.clean_gen4_nick(text) from public, anon, authenticated;

-- Escudo anti-clones: bloquea que un jugador pise por error el perfil de otro
-- con los mismos Pokemon (PIDs unicos de 32 bits) aunque use una version vieja del .exe.
create or replace function private.guard_duplicate_player_sync()
returns trigger
language plpgsql
security definer
set search_path = private, public
as $$
declare
  v_pid text;
  v_other text;
  v_new_p jsonb;
  v_old_p jsonb;
  v_new_len int;
  v_overlap int;
  v_state jsonb := NEW.state;
begin
  if coalesce((NEW.state->>'isDemo')::boolean, false) then
    return NEW;
  end if;

  for v_pid in select unnest(array['charlie', 'kaqui', 'berzek', 'koke']) loop
    v_old_p := coalesce(OLD.state->'players'->v_pid, '{{}}'::jsonb);
    v_new_p := coalesce(NEW.state->'players'->v_pid, '{{}}'::jsonb);
    v_new_len := jsonb_array_length(coalesce(v_new_p->'pokemon', '[]'::jsonb));

    if (v_new_p->'pokemon') is distinct from (v_old_p->'pokemon') and v_new_len > 0 then
      for v_other in select unnest(array['charlie', 'kaqui', 'berzek', 'koke']) loop
        if v_other = v_pid then
          continue;
        end if;

        select count(*)
          into v_overlap
          from (
            select distinct (m->>'pid') as pid
              from jsonb_array_elements(coalesce(v_new_p->'pokemon', '[]'::jsonb)) m
             where m->>'pid' is not null
          ) np
          join (
            select distinct (om->>'pid') as pid
              from jsonb_array_elements(coalesce(OLD.state->'players'->v_other->'pokemon', '[]'::jsonb)) om
             where om->>'pid' is not null
          ) op on op.pid = np.pid;

        if v_overlap >= 2 or (v_overlap = 1 and v_new_len = 1) then
          v_state := jsonb_set(v_state, array['players', v_pid], v_old_p, true);
          exit;
        end if;
      end loop;
    end if;
  end loop;

  NEW.state := v_state;
  return NEW;
end;
$$;

revoke all on function private.guard_duplicate_player_sync() from public, anon, authenticated;

drop trigger if exists trg_locke_rooms_guard_dupes on public.locke_rooms;
create trigger trg_locke_rooms_guard_dupes
  before update of state on public.locke_rooms
  for each row
  when (OLD.state is distinct from NEW.state)
  execute function private.guard_duplicate_player_sync();

drop trigger if exists trg_locke_rooms_discord on public.locke_rooms;
create trigger trg_locke_rooms_discord
  after update of state on public.locke_rooms
  for each row
  when (OLD.state is distinct from NEW.state)
  execute function private.notify_discord_locke_events();
"""


def main() -> None:
    pub_sql = build_sql("PEGA_AQUI_TU_DISCORD_WEBHOOK_URL")
    (ROOT / "supabase" / "discord_webhook.sql").write_text(pub_sql, encoding="utf-8")
    print("Wrote compact Knekro template supabase/discord_webhook.sql")


if __name__ == "__main__":
    main()
