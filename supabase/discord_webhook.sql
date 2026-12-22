-- ============================================================================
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
  'PEGA_AQUI_TU_DISCORD_WEBHOOK_URL',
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
     jsonb_each(coalesce(r.state->'players', '{}'::jsonb)) p,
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
  v_species jsonb := '{"1":"Bulbasaur","2":"Ivysaur","3":"Venusaur","4":"Charmander","5":"Charmeleon","6":"Charizard","7":"Squirtle","8":"Wartortle","9":"Blastoise","10":"Caterpie","11":"Metapod","12":"Butterfree","13":"Weedle","14":"Kakuna","15":"Beedrill","16":"Pidgey","17":"Pidgeotto","18":"Pidgeot","19":"Rattata","20":"Raticate","21":"Spearow","22":"Fearow","23":"Ekans","24":"Arbok","25":"Pikachu","26":"Raichu","27":"Sandshrew","28":"Sandslash","29":"Nidoran♀","30":"Nidorina","31":"Nidoqueen","32":"Nidoran♂","33":"Nidorino","34":"Nidoking","35":"Clefairy","36":"Clefable","37":"Vulpix","38":"Ninetales","39":"Jigglypuff","40":"Wigglytuff","41":"Zubat","42":"Golbat","43":"Oddish","44":"Gloom","45":"Vileplume","46":"Paras","47":"Parasect","48":"Venonat","49":"Venomoth","50":"Diglett","51":"Dugtrio","52":"Meowth","53":"Persian","54":"Psyduck","55":"Golduck","56":"Mankey","57":"Primeape","58":"Growlithe","59":"Arcanine","60":"Poliwag","61":"Poliwhirl","62":"Poliwrath","63":"Abra","64":"Kadabra","65":"Alakazam","66":"Machop","67":"Machoke","68":"Machamp","69":"Bellsprout","70":"Weepinbell","71":"Victreebel","72":"Tentacool","73":"Tentacruel","74":"Geodude","75":"Graveler","76":"Golem","77":"Ponyta","78":"Rapidash","79":"Slowpoke","80":"Slowbro","81":"Magnemite","82":"Magneton","83":"Farfetch’d","84":"Doduo","85":"Dodrio","86":"Seel","87":"Dewgong","88":"Grimer","89":"Muk","90":"Shellder","91":"Cloyster","92":"Gastly","93":"Haunter","94":"Gengar","95":"Onix","96":"Drowzee","97":"Hypno","98":"Krabby","99":"Kingler","100":"Voltorb","101":"Electrode","102":"Exeggcute","103":"Exeggutor","104":"Cubone","105":"Marowak","106":"Hitmonlee","107":"Hitmonchan","108":"Lickitung","109":"Koffing","110":"Weezing","111":"Rhyhorn","112":"Rhydon","113":"Chansey","114":"Tangela","115":"Kangaskhan","116":"Horsea","117":"Seadra","118":"Goldeen","119":"Seaking","120":"Staryu","121":"Starmie","122":"Mr. Mime","123":"Scyther","124":"Jynx","125":"Electabuzz","126":"Magmar","127":"Pinsir","128":"Tauros","129":"Magikarp","130":"Gyarados","131":"Lapras","132":"Ditto","133":"Eevee","134":"Vaporeon","135":"Jolteon","136":"Flareon","137":"Porygon","138":"Omanyte","139":"Omastar","140":"Kabuto","141":"Kabutops","142":"Aerodactyl","143":"Snorlax","144":"Articuno","145":"Zapdos","146":"Moltres","147":"Dratini","148":"Dragonair","149":"Dragonite","150":"Mewtwo","151":"Mew","152":"Chikorita","153":"Bayleef","154":"Meganium","155":"Cyndaquil","156":"Quilava","157":"Typhlosion","158":"Totodile","159":"Croconaw","160":"Feraligatr","161":"Sentret","162":"Furret","163":"Hoothoot","164":"Noctowl","165":"Ledyba","166":"Ledian","167":"Spinarak","168":"Ariados","169":"Crobat","170":"Chinchou","171":"Lanturn","172":"Pichu","173":"Cleffa","174":"Igglybuff","175":"Togepi","176":"Togetic","177":"Natu","178":"Xatu","179":"Mareep","180":"Flaaffy","181":"Ampharos","182":"Bellossom","183":"Marill","184":"Azumarill","185":"Sudowoodo","186":"Politoed","187":"Hoppip","188":"Skiploom","189":"Jumpluff","190":"Aipom","191":"Sunkern","192":"Sunflora","193":"Yanma","194":"Wooper","195":"Quagsire","196":"Espeon","197":"Umbreon","198":"Murkrow","199":"Slowking","200":"Misdreavus","201":"Unown","202":"Wobbuffet","203":"Girafarig","204":"Pineco","205":"Forretress","206":"Dunsparce","207":"Gligar","208":"Steelix","209":"Snubbull","210":"Granbull","211":"Qwilfish","212":"Scizor","213":"Shuckle","214":"Heracross","215":"Sneasel","216":"Teddiursa","217":"Ursaring","218":"Slugma","219":"Magcargo","220":"Swinub","221":"Piloswine","222":"Corsola","223":"Remoraid","224":"Octillery","225":"Delibird","226":"Mantine","227":"Skarmory","228":"Houndour","229":"Houndoom","230":"Kingdra","231":"Phanpy","232":"Donphan","233":"Porygon2","234":"Stantler","235":"Smeargle","236":"Tyrogue","237":"Hitmontop","238":"Smoochum","239":"Elekid","240":"Magby","241":"Miltank","242":"Blissey","243":"Raikou","244":"Entei","245":"Suicune","246":"Larvitar","247":"Pupitar","248":"Tyranitar","249":"Lugia","250":"Ho-Oh","251":"Celebi","252":"Treecko","253":"Grovyle","254":"Sceptile","255":"Torchic","256":"Combusken","257":"Blaziken","258":"Mudkip","259":"Marshtomp","260":"Swampert","261":"Poochyena","262":"Mightyena","263":"Zigzagoon","264":"Linoone","265":"Wurmple","266":"Silcoon","267":"Beautifly","268":"Cascoon","269":"Dustox","270":"Lotad","271":"Lombre","272":"Ludicolo","273":"Seedot","274":"Nuzleaf","275":"Shiftry","276":"Taillow","277":"Swellow","278":"Wingull","279":"Pelipper","280":"Ralts","281":"Kirlia","282":"Gardevoir","283":"Surskit","284":"Masquerain","285":"Shroomish","286":"Breloom","287":"Slakoth","288":"Vigoroth","289":"Slaking","290":"Nincada","291":"Ninjask","292":"Shedinja","293":"Whismur","294":"Loudred","295":"Exploud","296":"Makuhita","297":"Hariyama","298":"Azurill","299":"Nosepass","300":"Skitty","301":"Delcatty","302":"Sableye","303":"Mawile","304":"Aron","305":"Lairon","306":"Aggron","307":"Meditite","308":"Medicham","309":"Electrike","310":"Manectric","311":"Plusle","312":"Minun","313":"Volbeat","314":"Illumise","315":"Roselia","316":"Gulpin","317":"Swalot","318":"Carvanha","319":"Sharpedo","320":"Wailmer","321":"Wailord","322":"Numel","323":"Camerupt","324":"Torkoal","325":"Spoink","326":"Grumpig","327":"Spinda","328":"Trapinch","329":"Vibrava","330":"Flygon","331":"Cacnea","332":"Cacturne","333":"Swablu","334":"Altaria","335":"Zangoose","336":"Seviper","337":"Lunatone","338":"Solrock","339":"Barboach","340":"Whiscash","341":"Corphish","342":"Crawdaunt","343":"Baltoy","344":"Claydol","345":"Lileep","346":"Cradily","347":"Anorith","348":"Armaldo","349":"Feebas","350":"Milotic","351":"Castform","352":"Kecleon","353":"Shuppet","354":"Banette","355":"Duskull","356":"Dusclops","357":"Tropius","358":"Chimecho","359":"Absol","360":"Wynaut","361":"Snorunt","362":"Glalie","363":"Spheal","364":"Sealeo","365":"Walrein","366":"Clamperl","367":"Huntail","368":"Gorebyss","369":"Relicanth","370":"Luvdisc","371":"Bagon","372":"Shelgon","373":"Salamence","374":"Beldum","375":"Metang","376":"Metagross","377":"Regirock","378":"Regice","379":"Registeel","380":"Latias","381":"Latios","382":"Kyogre","383":"Groudon","384":"Rayquaza","385":"Jirachi","386":"Deoxys","387":"Turtwig","388":"Grotle","389":"Torterra","390":"Chimchar","391":"Monferno","392":"Infernape","393":"Piplup","394":"Prinplup","395":"Empoleon","396":"Starly","397":"Staravia","398":"Staraptor","399":"Bidoof","400":"Bibarel","401":"Kricketot","402":"Kricketune","403":"Shinx","404":"Luxio","405":"Luxray","406":"Budew","407":"Roserade","408":"Cranidos","409":"Rampardos","410":"Shieldon","411":"Bastiodon","412":"Burmy","413":"Wormadam","414":"Mothim","415":"Combee","416":"Vespiquen","417":"Pachirisu","418":"Buizel","419":"Floatzel","420":"Cherubi","421":"Cherrim","422":"Shellos","423":"Gastrodon","424":"Ambipom","425":"Drifloon","426":"Drifblim","427":"Buneary","428":"Lopunny","429":"Mismagius","430":"Honchkrow","431":"Glameow","432":"Purugly","433":"Chingling","434":"Stunky","435":"Skuntank","436":"Bronzor","437":"Bronzong","438":"Bonsly","439":"Mime Jr.","440":"Happiny","441":"Chatot","442":"Spiritomb","443":"Gible","444":"Gabite","445":"Garchomp","446":"Munchlax","447":"Riolu","448":"Lucario","449":"Hippopotas","450":"Hippowdon","451":"Skorupi","452":"Drapion","453":"Croagunk","454":"Toxicroak","455":"Carnivine","456":"Finneon","457":"Lumineon","458":"Mantyke","459":"Snover","460":"Abomasnow","461":"Weavile","462":"Magnezone","463":"Lickilicky","464":"Rhyperior","465":"Tangrowth","466":"Electivire","467":"Magmortar","468":"Togekiss","469":"Yanmega","470":"Leafeon","471":"Glaceon","472":"Gliscor","473":"Mamoswine","474":"Porygon-Z","475":"Gallade","476":"Probopass","477":"Dusknoir","478":"Froslass","479":"Rotom","480":"Uxie","481":"Mesprit","482":"Azelf","483":"Dialga","484":"Palkia","485":"Heatran","486":"Regigigas","487":"Giratina","488":"Cresselia","489":"Phione","490":"Manaphy","491":"Darkrai","492":"Shaymin","493":"Arceus"}'::jsonb;
  v_gyms jsonb := '{"johto_1":{"leader":"Pegaso","badge":"Medalla Céfiro","num":1,"region":"Johto","sprite":"falkner"},"johto_2":{"leader":"Antón","badge":"Medalla Colmena","num":2,"region":"Johto","sprite":"bugsy"},"johto_3":{"leader":"Blanca","badge":"Medalla Planicie","num":3,"region":"Johto","sprite":"whitney"},"johto_4":{"leader":"Morti","badge":"Medalla Niebla","num":4,"region":"Johto","sprite":"morty"},"johto_5":{"leader":"Aníbal","badge":"Medalla Tormenta","num":5,"region":"Johto","sprite":"chuck"},"johto_6":{"leader":"Yasmina","badge":"Medalla Mineral","num":6,"region":"Johto","sprite":"jasmine"},"johto_7":{"leader":"Fredo","badge":"Medalla Glaciar","num":7,"region":"Johto","sprite":"pryce"},"johto_8":{"leader":"Débora","badge":"Medalla Dragón","num":8,"region":"Johto","sprite":"clair"},"johto_league":{"leader":"Lance","badge":"Liga Johto","num":9,"region":"Liga Johto","sprite":"lance"},"kanto_1":{"leader":"Lt. Surge","badge":"Medalla Trueno","num":9,"region":"Kanto","sprite":"ltsurge"},"kanto_2":{"leader":"Sabrina","badge":"Medalla Pantano","num":10,"region":"Kanto","sprite":"sabrina"},"kanto_3":{"leader":"Misty","badge":"Medalla Cascada","num":11,"region":"Kanto","sprite":"misty"},"kanto_4":{"leader":"Erika","badge":"Medalla Arcoíris","num":12,"region":"Kanto","sprite":"erika"},"kanto_5":{"leader":"Sachiko","badge":"Medalla Alma","num":13,"region":"Kanto","sprite":"janine"},"kanto_6":{"leader":"Brock","badge":"Medalla Roca","num":14,"region":"Kanto","sprite":"brock"},"kanto_7":{"leader":"Blaine","badge":"Medalla Volcán","num":15,"region":"Kanto","sprite":"blaine"},"kanto_8":{"leader":"Azul","badge":"Medalla Tierra","num":16,"region":"Kanto","sprite":"blue"}}'::jsonb;
  v_mentions jsonb := '{"charlie":"Charlie","kaqui":"Kaqui","berzek":"Berzek","koke":"Koke"}'::jsonb;
  v_colors jsonb := '{"charlie":16103746,"kaqui":3718648,"berzek":16007006,"koke":3462041}'::jsonb;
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
    v_old_p := coalesce(OLD.state->'players'->v_pid, '{}'::jsonb);
    v_new_p := coalesce(NEW.state->'players'->v_pid, '{}'::jsonb);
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
        'description', format('%s%s❤️ Vidas restantes: **%s / %s**', v_msg, E'\n', v_lives_left, v_max_lives),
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
              case when v_dead_new_cnt > 1 then E'\n' else '' end,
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
            case when v_catch_cnt > 1 then E'\n' else '' end,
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
          case when v_catch_single_route is not null then format('%s📍 Ruta: **%s**', E'\n', v_catch_single_route) else '' end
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
        'description', format('%s%s%s', v_msg, E'\n\n', v_catch_lines),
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
          case when v_dead_single_route is not null then format('%s📍 Capturado en: *%s*', E'\n', v_dead_single_route) else '' end,
          E'\n',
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
        'description', format('%s%s%s%s%s❤️ Vidas restantes: **%s / %s**', v_msg, E'\n\n', v_dead_lines, E'\n\n', '', v_lives_left, v_max_lives),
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
        case when v_ping_here then '@here' else null end,
        nullif(v_extra_mentions, '')
      )
    );
    perform net.http_post(
      url := v_webhook,
      headers := '{"Content-Type":"application/json"}'::jsonb,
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
    v_old_p := coalesce(OLD.state->'players'->v_pid, '{}'::jsonb);
    v_new_p := coalesce(NEW.state->'players'->v_pid, '{}'::jsonb);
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
