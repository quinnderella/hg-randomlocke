"""
Generate the Supabase PostgreSQL pg_net trigger SQL for real-time Discord
Webhook notifications in Spanish (Knekro streamer style).
Alerts ONLY on:
  - New route Pokemon capture (including Shiny celebration)
  - Fallen Pokemon (Box 18) and manual life loss (-)
  - Gym badge completed
Omits failed-route alerts and player-connect alerts per user preference.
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


def build_sql(webhook_placeholder: str) -> str:
    gd_raw = (ROOT / "js" / "gamedata.js").read_text(encoding="utf-8")
    gd = json.loads(gd_raw[gd_raw.index("window.HG_DATA = ") + 17 :].strip().rstrip(";"))
    species_map = {str(p["id"]): p["name"] for p in gd["pokemon"] if p}

    sp_json = json.dumps(species_map, ensure_ascii=False, separators=(",", ":")).replace("'", "''")
    gm_json = json.dumps(GYMS_MAP, ensure_ascii=False, separators=(",", ":")).replace("'", "''")

    return f"""-- ============================================================================
-- HeartGold Randomlocke · Alertas de Discord estilo Knekro (Supabase pg_net)
-- Corre 24/7 dentro de Postgres sin servidor externo y protege tu Webhook URL
-- en el esquema privado (inaccesible para la API pública/anon).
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
  v_dash text;
  v_embeds jsonb := '[]'::jsonb;
  v_species jsonb := '{sp_json}'::jsonb;
  v_gyms jsonb := '{gm_json}'::jsonb;
  v_colors jsonb := '{{"charlie":16103746,"kaqui":3718648,"berzek":16007006,"koke":3462041}}'::jsonb;
  v_pid text;
  v_old_p jsonb;
  v_new_p jsonb;
  v_pname text;
  v_pcolor int;
  v_max_lives int;
  v_old_adj int;
  v_new_adj int;
  v_dead_cnt int;
  v_lives_left int;
  v_mon jsonb;
  v_mon_pid text;
  v_sp_id text;
  v_sp_name text;
  v_nick text;
  v_lv text;
  v_route text;
  v_sprite text;
  v_shiny boolean;
  v_old_had_pid boolean;
  v_old_was_dead boolean;
  v_badge text;
  v_gym jsonb;
  v_new_count int;
  v_old_sync text;
  v_pick int;
  v_msg text;
begin
  -- Nunca avisar en modo Demo
  if coalesce((NEW.state->>'isDemo')::boolean, false) then
    return NEW;
  end if;

  select webhook_url, dashboard_url
    into v_webhook, v_dash
    from private.discord_config
   where room_id = NEW.room_id;

  if v_webhook is null or v_webhook = '' or v_webhook like '%PEGA_AQUI%' then
    return NEW;
  end if;

  v_max_lives := coalesce((NEW.state->'settings'->>'maxLives')::int, 15);

  for v_pid in select unnest(array['charlie', 'kaqui', 'berzek', 'koke']) loop
    v_old_p := coalesce(OLD.state->'players'->v_pid, '{{}}'::jsonb);
    v_new_p := coalesce(NEW.state->'players'->v_pid, '{{}}'::jsonb);
    v_pname := coalesce(v_new_p->>'name', initcap(v_pid));
    v_pcolor := coalesce((v_colors->>v_pid)::int, 16103746);

    v_old_adj := coalesce((OLD.state->'lifeAdjust'->>v_pid)::int, 0);
    v_new_adj := coalesce((NEW.state->'lifeAdjust'->>v_pid)::int, 0);

    select count(*)
      into v_dead_cnt
      from jsonb_array_elements(coalesce(v_new_p->'pokemon', '[]'::jsonb)) m
     where m->>'status' = 'dead';

    v_lives_left := greatest(0, least(v_max_lives, v_max_lives - v_dead_cnt + v_new_adj));

    -- 1) VIDA PERDIDA MANUAL (- botón: wipe o caído liberado)
    if v_new_adj < v_old_adj then
      v_pick := floor(random() * 3)::int;
      v_msg := case v_pick
        when 0 then format('¡Madre mía! **%s** se acaba de dejar %s vida(s) por el camino. ¡A espabilar, tío, que esto se va al mondongo!', v_pname, (v_old_adj - v_new_adj))
        when 1 then format('¡Pero qué desastre, macho! **%s** pierde %s vida(s). Ni IlloJuan palma vidas tan rápido, eh.', v_pname, (v_old_adj - v_new_adj))
        else format('F en el chat... **%s** palma %s vida(s) (wipe o caído liberado). ¡Qué sufrimiento!', v_pname, (v_old_adj - v_new_adj))
      end;
      v_embeds := v_embeds || jsonb_build_object(
        'title', format('💔 ¡Vida al hoyo! · %s', v_pname),
        'description', format('%s%s❤️ Vidas restantes: **%s / %s**', v_msg, E'\\n', v_lives_left, v_max_lives),
        'color', 15158332,
        'url', v_dash
      );
    end if;

    -- 2) MUERTES (Caja 18) Y NUEVAS CAPTURAS DE RUTA
    -- (Si es la primera sincronización con un equipo ya empezado de >1 Pokémon, no spamea ni avisa conexión)
    v_old_sync := v_old_p->>'lastSyncAt';
    v_new_count := jsonb_array_length(coalesce(v_new_p->'pokemon', '[]'::jsonb));

    if not (v_old_sync is null and v_new_count > 1) then
      for v_mon in select * from jsonb_array_elements(coalesce(v_new_p->'pokemon', '[]'::jsonb)) loop
        v_mon_pid := coalesce(v_mon->>'pid', v_mon->>'uid');
        v_sp_id := coalesce(v_mon->>'speciesId', '0');
        v_sp_name := coalesce(v_species->>v_sp_id, '#' || v_sp_id);
        v_nick := private.clean_gen4_nick(v_mon->>'nickname');
        v_lv := coalesce(v_mon->>'level', '?');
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
        ) into v_old_had_pid;

        select exists(
          select 1 from jsonb_array_elements(coalesce(v_old_p->'pokemon', '[]'::jsonb)) om
           where coalesce(om->>'pid', om->>'uid') = v_mon_pid
             and om->>'status' = 'dead'
        ) into v_old_was_dead;

        -- 2a) Pokémon caído en Caja 18
        if (v_mon->>'status') = 'dead' and not v_old_was_dead then
          v_pick := floor(random() * 4)::int;
          v_msg := case v_pick
            when 0 then format('¡No me fastidies, tío! Se nos ha ido **%s** (%s · Nv.%s) de **%s**... Directo pal mondongo y a la Caja 18. F en el chat.', v_nick, v_sp_name, v_lv, v_pname)
            when 1 then format('¡Me cago en la leche! **%s** pierde a **%s** (%s · Nv.%s) en combate. Ni IlloJuan la lía así, macho... qué pena más grande.', v_pname, v_nick, v_sp_name, v_lv)
            when 2 then format('¡Ay, pobrecillo! **%s** (%s · Nv.%s) de **%s** ha caído. Un minuto de silencio, que esto duele muchísimo, eh.', v_nick, v_sp_name, v_lv, v_pname)
            else format('Qué desastre, tío... **%s** (%s · Nv.%s) de **%s** no lo ha contado. Descansa en paz, crack.', v_nick, v_sp_name, v_lv, v_pname)
          end;
          v_embeds := v_embeds || jsonb_build_object(
            'title', format('🪦 ¡F en el chat! Ha caído %s · %s', v_nick, v_pname),
            'description', format(
              '%s%s%s❤️ Vidas restantes: **%s / %s**',
              v_msg,
              case when v_route is not null then format('%s📍 Capturado en: *%s*', E'\\n', v_route) else '' end,
              E'\\n',
              v_lives_left, v_max_lives
            ),
            'color', 15158332,
            'thumbnail', jsonb_build_object('url', v_sprite),
            'url', v_dash
          );
        -- 2b) Primer Pokémon de ruta capturado (o Shiny)
        elsif not v_old_had_pid then
          if v_shiny then
            v_msg := format('¡PERO QUÉ ME ESTÁS CONTANDO! ¡¡UN SHINY!! **%s** acaba de pillar a **%s** (%s · Nv.%s). ¡Llama a IlloJuan ahora mismo que esto es historia de Pokémon, tío!', v_pname, v_nick, v_sp_name, v_lv);
          else
            v_pick := floor(random() * 4)::int;
            v_msg := case v_pick
              when 0 then format('¡Ojito! **%s** acaba de cazar a **%s** (%s · Nv.%s). ¡Vaya bicharraco! Que se lo enseñen a IlloJuan, que se va a quedar loco.', v_pname, v_nick, v_sp_name, v_lv)
              when 1 then format('¡Pero bueno! **%s** ficha a **%s** (%s · Nv.%s) para el equipo. Ni tan mal, ¿eh? Se vienen cositas.', v_pname, v_nick, v_sp_name, v_lv)
              when 2 then format('A ver, a ver... **%s** atrapa a **%s** (%s · Nv.%s). Esto huele a buen mondongo, tío.', v_pname, v_nick, v_sp_name, v_lv)
              else format('¡Qué barbaridad! **%s** se saca de la manga a **%s** (%s · Nv.%s). ¡A ver qué tal sale este bicho!', v_pname, v_nick, v_sp_name, v_lv)
            end;
          end if;
          v_embeds := v_embeds || jsonb_build_object(
            'title', format('%s · %s', case when v_shiny then '✨ ¡¡UN SHINY!!' else '🎯 ¡Ojito, nueva captura!' end, v_pname),
            'description', format(
              '%s%s',
              v_msg,
              case when v_route is not null then format('%s📍 Ruta: **%s**', E'\\n', v_route) else '' end
            ),
            'color', v_pcolor,
            'thumbnail', jsonb_build_object('url', v_sprite),
            'url', v_dash
          );
        end if;
      end loop;
    end if;

    -- 3) GIMNASIO COMPLETADO
    for v_badge in
      select jsonb_array_elements_text(coalesce(v_new_p->'badges', '[]'::jsonb))
      except
      select jsonb_array_elements_text(coalesce(v_old_p->'badges', '[]'::jsonb))
    loop
      v_gym := v_gyms->v_badge;
      if v_gym is not null then
        v_pick := floor(random() * 3)::int;
        v_msg := case v_pick
          when 0 then format('¡Vaya paliza! **%s** se ha pasado por la piedra a **%s** y se lleva la **%s** (%s). ¡Esto ni IlloJuan se lo pasa tan limpio!', v_pname, v_gym->>'leader', v_gym->>'badge', v_gym->>'region')
          when 1 then format('¡Brutal, eh! **%s** acaba de tumbar a **%s** y ya tiene la **%s** en el bolsillo (%s). ¡Esto es cine!', v_pname, v_gym->>'leader', v_gym->>'badge', v_gym->>'region')
          else format('¡Qué barbaridad! **%s** revienta a **%s** y **%s** pa'' la saca (%s). ¡Mondongo puro y duro!', v_pname, v_gym->>'leader', v_gym->>'badge', v_gym->>'region')
        end;
        v_embeds := v_embeds || jsonb_build_object(
          'title', format('🏅 ¡Gimnasio a la saca! · %s', v_pname),
          'description', v_msg,
          'color', 16103746,
          'thumbnail', jsonb_build_object('url', format('https://play.pokemonshowdown.com/sprites/trainers/%s.png', v_gym->>'sprite')),
          'url', v_dash
        );
      end if;
    end loop;
  end loop;

  if jsonb_array_length(v_embeds) > 0 then
    perform net.http_post(
      url := v_webhook,
      headers := '{{"Content-Type":"application/json"}}'::jsonb,
      body := jsonb_build_object(
        'username', 'Knekro',
        'embeds', (select jsonb_agg(e) from (select value as e from jsonb_array_elements(v_embeds) limit 10) sub)
      )
    );
  end if;

  return NEW;
end;
$$;

revoke all on function private.notify_discord_locke_events() from public, anon, authenticated;
revoke all on function private.clean_gen4_nick(text) from public, anon, authenticated;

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
    print("Wrote public Knekro template supabase/discord_webhook.sql")


if __name__ == "__main__":
    main()
