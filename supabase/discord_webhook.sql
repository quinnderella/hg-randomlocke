-- ============================================================================
-- HeartGold Randomlocke · Discord Real-Time Notifications (Supabase pg_net)
-- Runs 24/7 inside Postgres with zero external servers and keeps your
-- Discord Webhook URL private (inaccessible to public/anon API roles).
-- ============================================================================

create extension if not exists pg_net;

-- Private schema not exposed by Supabase Data API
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
  v_species jsonb := '{"1":"Bulbasaur","2":"Ivysaur","3":"Venusaur","4":"Charmander","5":"Charmeleon","6":"Charizard","7":"Squirtle","8":"Wartortle","9":"Blastoise","10":"Caterpie","11":"Metapod","12":"Butterfree","13":"Weedle","14":"Kakuna","15":"Beedrill","16":"Pidgey","17":"Pidgeotto","18":"Pidgeot","19":"Rattata","20":"Raticate","21":"Spearow","22":"Fearow","23":"Ekans","24":"Arbok","25":"Pikachu","26":"Raichu","27":"Sandshrew","28":"Sandslash","29":"Nidoran♀","30":"Nidorina","31":"Nidoqueen","32":"Nidoran♂","33":"Nidorino","34":"Nidoking","35":"Clefairy","36":"Clefable","37":"Vulpix","38":"Ninetales","39":"Jigglypuff","40":"Wigglytuff","41":"Zubat","42":"Golbat","43":"Oddish","44":"Gloom","45":"Vileplume","46":"Paras","47":"Parasect","48":"Venonat","49":"Venomoth","50":"Diglett","51":"Dugtrio","52":"Meowth","53":"Persian","54":"Psyduck","55":"Golduck","56":"Mankey","57":"Primeape","58":"Growlithe","59":"Arcanine","60":"Poliwag","61":"Poliwhirl","62":"Poliwrath","63":"Abra","64":"Kadabra","65":"Alakazam","66":"Machop","67":"Machoke","68":"Machamp","69":"Bellsprout","70":"Weepinbell","71":"Victreebel","72":"Tentacool","73":"Tentacruel","74":"Geodude","75":"Graveler","76":"Golem","77":"Ponyta","78":"Rapidash","79":"Slowpoke","80":"Slowbro","81":"Magnemite","82":"Magneton","83":"Farfetch’d","84":"Doduo","85":"Dodrio","86":"Seel","87":"Dewgong","88":"Grimer","89":"Muk","90":"Shellder","91":"Cloyster","92":"Gastly","93":"Haunter","94":"Gengar","95":"Onix","96":"Drowzee","97":"Hypno","98":"Krabby","99":"Kingler","100":"Voltorb","101":"Electrode","102":"Exeggcute","103":"Exeggutor","104":"Cubone","105":"Marowak","106":"Hitmonlee","107":"Hitmonchan","108":"Lickitung","109":"Koffing","110":"Weezing","111":"Rhyhorn","112":"Rhydon","113":"Chansey","114":"Tangela","115":"Kangaskhan","116":"Horsea","117":"Seadra","118":"Goldeen","119":"Seaking","120":"Staryu","121":"Starmie","122":"Mr. Mime","123":"Scyther","124":"Jynx","125":"Electabuzz","126":"Magmar","127":"Pinsir","128":"Tauros","129":"Magikarp","130":"Gyarados","131":"Lapras","132":"Ditto","133":"Eevee","134":"Vaporeon","135":"Jolteon","136":"Flareon","137":"Porygon","138":"Omanyte","139":"Omastar","140":"Kabuto","141":"Kabutops","142":"Aerodactyl","143":"Snorlax","144":"Articuno","145":"Zapdos","146":"Moltres","147":"Dratini","148":"Dragonair","149":"Dragonite","150":"Mewtwo","151":"Mew","152":"Chikorita","153":"Bayleef","154":"Meganium","155":"Cyndaquil","156":"Quilava","157":"Typhlosion","158":"Totodile","159":"Croconaw","160":"Feraligatr","161":"Sentret","162":"Furret","163":"Hoothoot","164":"Noctowl","165":"Ledyba","166":"Ledian","167":"Spinarak","168":"Ariados","169":"Crobat","170":"Chinchou","171":"Lanturn","172":"Pichu","173":"Cleffa","174":"Igglybuff","175":"Togepi","176":"Togetic","177":"Natu","178":"Xatu","179":"Mareep","180":"Flaaffy","181":"Ampharos","182":"Bellossom","183":"Marill","184":"Azumarill","185":"Sudowoodo","186":"Politoed","187":"Hoppip","188":"Skiploom","189":"Jumpluff","190":"Aipom","191":"Sunkern","192":"Sunflora","193":"Yanma","194":"Wooper","195":"Quagsire","196":"Espeon","197":"Umbreon","198":"Murkrow","199":"Slowking","200":"Misdreavus","201":"Unown","202":"Wobbuffet","203":"Girafarig","204":"Pineco","205":"Forretress","206":"Dunsparce","207":"Gligar","208":"Steelix","209":"Snubbull","210":"Granbull","211":"Qwilfish","212":"Scizor","213":"Shuckle","214":"Heracross","215":"Sneasel","216":"Teddiursa","217":"Ursaring","218":"Slugma","219":"Magcargo","220":"Swinub","221":"Piloswine","222":"Corsola","223":"Remoraid","224":"Octillery","225":"Delibird","226":"Mantine","227":"Skarmory","228":"Houndour","229":"Houndoom","230":"Kingdra","231":"Phanpy","232":"Donphan","233":"Porygon2","234":"Stantler","235":"Smeargle","236":"Tyrogue","237":"Hitmontop","238":"Smoochum","239":"Elekid","240":"Magby","241":"Miltank","242":"Blissey","243":"Raikou","244":"Entei","245":"Suicune","246":"Larvitar","247":"Pupitar","248":"Tyranitar","249":"Lugia","250":"Ho-Oh","251":"Celebi","252":"Treecko","253":"Grovyle","254":"Sceptile","255":"Torchic","256":"Combusken","257":"Blaziken","258":"Mudkip","259":"Marshtomp","260":"Swampert","261":"Poochyena","262":"Mightyena","263":"Zigzagoon","264":"Linoone","265":"Wurmple","266":"Silcoon","267":"Beautifly","268":"Cascoon","269":"Dustox","270":"Lotad","271":"Lombre","272":"Ludicolo","273":"Seedot","274":"Nuzleaf","275":"Shiftry","276":"Taillow","277":"Swellow","278":"Wingull","279":"Pelipper","280":"Ralts","281":"Kirlia","282":"Gardevoir","283":"Surskit","284":"Masquerain","285":"Shroomish","286":"Breloom","287":"Slakoth","288":"Vigoroth","289":"Slaking","290":"Nincada","291":"Ninjask","292":"Shedinja","293":"Whismur","294":"Loudred","295":"Exploud","296":"Makuhita","297":"Hariyama","298":"Azurill","299":"Nosepass","300":"Skitty","301":"Delcatty","302":"Sableye","303":"Mawile","304":"Aron","305":"Lairon","306":"Aggron","307":"Meditite","308":"Medicham","309":"Electrike","310":"Manectric","311":"Plusle","312":"Minun","313":"Volbeat","314":"Illumise","315":"Roselia","316":"Gulpin","317":"Swalot","318":"Carvanha","319":"Sharpedo","320":"Wailmer","321":"Wailord","322":"Numel","323":"Camerupt","324":"Torkoal","325":"Spoink","326":"Grumpig","327":"Spinda","328":"Trapinch","329":"Vibrava","330":"Flygon","331":"Cacnea","332":"Cacturne","333":"Swablu","334":"Altaria","335":"Zangoose","336":"Seviper","337":"Lunatone","338":"Solrock","339":"Barboach","340":"Whiscash","341":"Corphish","342":"Crawdaunt","343":"Baltoy","344":"Claydol","345":"Lileep","346":"Cradily","347":"Anorith","348":"Armaldo","349":"Feebas","350":"Milotic","351":"Castform","352":"Kecleon","353":"Shuppet","354":"Banette","355":"Duskull","356":"Dusclops","357":"Tropius","358":"Chimecho","359":"Absol","360":"Wynaut","361":"Snorunt","362":"Glalie","363":"Spheal","364":"Sealeo","365":"Walrein","366":"Clamperl","367":"Huntail","368":"Gorebyss","369":"Relicanth","370":"Luvdisc","371":"Bagon","372":"Shelgon","373":"Salamence","374":"Beldum","375":"Metang","376":"Metagross","377":"Regirock","378":"Regice","379":"Registeel","380":"Latias","381":"Latios","382":"Kyogre","383":"Groudon","384":"Rayquaza","385":"Jirachi","386":"Deoxys","387":"Turtwig","388":"Grotle","389":"Torterra","390":"Chimchar","391":"Monferno","392":"Infernape","393":"Piplup","394":"Prinplup","395":"Empoleon","396":"Starly","397":"Staravia","398":"Staraptor","399":"Bidoof","400":"Bibarel","401":"Kricketot","402":"Kricketune","403":"Shinx","404":"Luxio","405":"Luxray","406":"Budew","407":"Roserade","408":"Cranidos","409":"Rampardos","410":"Shieldon","411":"Bastiodon","412":"Burmy","413":"Wormadam","414":"Mothim","415":"Combee","416":"Vespiquen","417":"Pachirisu","418":"Buizel","419":"Floatzel","420":"Cherubi","421":"Cherrim","422":"Shellos","423":"Gastrodon","424":"Ambipom","425":"Drifloon","426":"Drifblim","427":"Buneary","428":"Lopunny","429":"Mismagius","430":"Honchkrow","431":"Glameow","432":"Purugly","433":"Chingling","434":"Stunky","435":"Skuntank","436":"Bronzor","437":"Bronzong","438":"Bonsly","439":"Mime Jr.","440":"Happiny","441":"Chatot","442":"Spiritomb","443":"Gible","444":"Gabite","445":"Garchomp","446":"Munchlax","447":"Riolu","448":"Lucario","449":"Hippopotas","450":"Hippowdon","451":"Skorupi","452":"Drapion","453":"Croagunk","454":"Toxicroak","455":"Carnivine","456":"Finneon","457":"Lumineon","458":"Mantyke","459":"Snover","460":"Abomasnow","461":"Weavile","462":"Magnezone","463":"Lickilicky","464":"Rhyperior","465":"Tangrowth","466":"Electivire","467":"Magmortar","468":"Togekiss","469":"Yanmega","470":"Leafeon","471":"Glaceon","472":"Gliscor","473":"Mamoswine","474":"Porygon-Z","475":"Gallade","476":"Probopass","477":"Dusknoir","478":"Froslass","479":"Rotom","480":"Uxie","481":"Mesprit","482":"Azelf","483":"Dialga","484":"Palkia","485":"Heatran","486":"Regigigas","487":"Giratina","488":"Cresselia","489":"Phione","490":"Manaphy","491":"Darkrai","492":"Shaymin","493":"Arceus"}'::jsonb;
  v_routes jsonb := '{"new_bark":"Pueblo Primavera (Inicial)","cherrygrove":"Ciudad Cerezo","violet":"Ciudad Malva","azalea":"Pueblo Azalea","goldenrod":"Ciudad Trigal","olivine":"Ciudad Olivo / Faro","cianwood":"Ciudad Orquídea","ecruteak":"Ciudad Iris","mahogany":"Pueblo Caoba","blackthorn":"Ciudad Endrino","sprout_tower":"Torre Bellsprout","slowpoke_well":"Pozo Slowpoke","burned_tower":"Torre Quemada","bell_tower":"Torre Campana","dragons_den":"Guarida Dragón","safari_zone":"Zona Safari","battle_frontier":"Acceso al Frente","national_park":"Parque Nacional","ruins_of_alph":"Ruinas Alfa","lake_of_rage":"Lago de la Furia","ilex_forest":"Encinar","union_cave":"Cueva Unión","whirl_islands":"Islas Remolino","mt_mortar":"Mt. Mortero","dark_cave":"Cueva Oscura","ice_path":"Ruta Helada","tohjo_falls":"Cataratas Tohjo","mt_silver":"Monte Plateado","victory_road":"Calle Victoria","indigo_plateau":"Meseta Añil","r29":"Ruta 29","r46":"Ruta 46","r30":"Ruta 30","r31":"Ruta 31","r32":"Ruta 32","r33":"Ruta 33","r34":"Ruta 34","r35":"Ruta 35","r36":"Ruta 36","r37":"Ruta 37","r38":"Ruta 38","r39":"Ruta 39","r40":"Ruta 40","r41":"Ruta 41","r47":"Ruta 47 / Cueva Acantilado","r48":"Ruta 48","r42":"Ruta 42","r43":"Ruta 43","r44":"Ruta 44","r45":"Ruta 45","r27":"Ruta 27","r26":"Ruta 26","r28":"Ruta 28","pallet":"Pueblo Paleta","viridian":"Ciudad Verde","viridian_forest":"Bosque Verde","pewter":"Ciudad Plateada","mt_moon":"Mt. Moon","cerulean":"Ciudad Celeste","cerulean_cave":"Cueva Celeste","rock_tunnel":"Túnel Roca / Central Energía","lavender":"Pueblo Lavanda","saffron":"Ciudad Azafrán","celadon":"Ciudad Azulona","vermilion":"Ciudad Carmín","diglett_cave":"Cueva Diglett","fuchsia":"Ciudad Fucsia","seafoam":"Islas Espuma","cinnabar":"Isla Canela","r1":"Ruta 1","r2":"Ruta 2","r3":"Ruta 3","r4":"Ruta 4","r5":"Ruta 5","r6":"Ruta 6","r7":"Ruta 7","r8":"Ruta 8","r9":"Ruta 9","r10":"Ruta 10","r11":"Ruta 11","r12":"Ruta 12","r13":"Ruta 13","r14":"Ruta 14","r15":"Ruta 15","r16":"Ruta 16","r17":"Ruta 17","r18":"Ruta 18","r19":"Ruta 19","r20":"Ruta 20","r21":"Ruta 21","r22":"Ruta 22","r24":"Ruta 24","r25":"Ruta 25"}'::jsonb;
  v_gyms jsonb := '{"johto_1":{"leader":"Pegaso","badge":"Medalla Céfiro","num":1,"region":"Johto","sprite":"falkner"},"johto_2":{"leader":"Antón","badge":"Medalla Colmena","num":2,"region":"Johto","sprite":"bugsy"},"johto_3":{"leader":"Blanca","badge":"Medalla Planicie","num":3,"region":"Johto","sprite":"whitney"},"johto_4":{"leader":"Morti","badge":"Medalla Niebla","num":4,"region":"Johto","sprite":"morty"},"johto_5":{"leader":"Aníbal","badge":"Medalla Tormenta","num":5,"region":"Johto","sprite":"chuck"},"johto_6":{"leader":"Yasmina","badge":"Medalla Mineral","num":6,"region":"Johto","sprite":"jasmine"},"johto_7":{"leader":"Fredo","badge":"Medalla Glaciar","num":7,"region":"Johto","sprite":"pryce"},"johto_8":{"leader":"Débora","badge":"Medalla Dragón","num":8,"region":"Johto","sprite":"clair"},"johto_league":{"leader":"Lance","badge":"Campeón de la Liga Johto","num":9,"region":"Liga Johto","sprite":"lance"},"kanto_1":{"leader":"Lt. Surge","badge":"Medalla Trueno","num":9,"region":"Kanto","sprite":"ltsurge"},"kanto_2":{"leader":"Sabrina","badge":"Medalla Pantano","num":10,"region":"Kanto","sprite":"sabrina"},"kanto_3":{"leader":"Misty","badge":"Medalla Cascada","num":11,"region":"Kanto","sprite":"misty"},"kanto_4":{"leader":"Erika","badge":"Medalla Arcoíris","num":12,"region":"Kanto","sprite":"erika"},"kanto_5":{"leader":"Sachiko","badge":"Medalla Alma","num":13,"region":"Kanto","sprite":"janine"},"kanto_6":{"leader":"Brock","badge":"Medalla Roca","num":14,"region":"Kanto","sprite":"brock"},"kanto_7":{"leader":"Blaine","badge":"Medalla Volcán","num":15,"region":"Kanto","sprite":"blaine"},"kanto_8":{"leader":"Azul","badge":"Medalla Tierra","num":16,"region":"Kanto","sprite":"blue"}}'::jsonb;
  v_colors jsonb := '{"charlie":16103746,"kaqui":3718648,"berzek":16007006,"koke":3462041}'::jsonb;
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
  v_fail_id text;
  v_fail_name text;
  v_old_fails jsonb;
  v_new_fails jsonb;
  v_new_count int;
  v_old_sync text;
begin
  -- Never notify on Demo states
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
    v_old_p := coalesce(OLD.state->'players'->v_pid, '{}'::jsonb);
    v_new_p := coalesce(NEW.state->'players'->v_pid, '{}'::jsonb);
    v_pname := coalesce(v_new_p->>'name', initcap(v_pid));
    v_pcolor := coalesce((v_colors->>v_pid)::int, 16103746);

    v_old_adj := coalesce((OLD.state->'lifeAdjust'->>v_pid)::int, 0);
    v_new_adj := coalesce((NEW.state->'lifeAdjust'->>v_pid)::int, 0);

    select count(*)
      into v_dead_cnt
      from jsonb_array_elements(coalesce(v_new_p->'pokemon', '[]'::jsonb)) m
     where m->>'status' = 'dead';

    v_lives_left := greatest(0, least(v_max_lives, v_max_lives - v_dead_cnt + v_new_adj));

    -- 1) MANUAL LIFE LOSS (- button: wipe / released fallen Pokemon)
    if v_new_adj < v_old_adj then
      v_embeds := v_embeds || jsonb_build_object(
        'title', format('💔 Vida perdida · %s', v_pname),
        'description', format(
          '**%s** perdió %s vida(s) (wipe o caído liberado).%s❤️ Vidas restantes: **%s / %s**',
          v_pname, (v_old_adj - v_new_adj), E'\n', v_lives_left, v_max_lives
        ),
        'color', 15158332,
        'url', v_dash
      );
    end if;

    -- 2) POKEMON DEATHS (Box 18 / MUERTOS) & NEW ROUTE CATCHES
    v_old_sync := v_old_p->>'lastSyncAt';
    v_new_count := jsonb_array_length(coalesce(v_new_p->'pokemon', '[]'::jsonb));

    if v_old_sync is null and v_new_count > 1 then
      -- First sync with an already-started team: send 1 clean join summary instead of spamming
      v_embeds := v_embeds || jsonb_build_object(
        'title', format('🎮 %s se conectó al Randomlocke', v_pname),
        'description', format('Sincronizó **%s Pokémon** · ❤️ **%s / %s** vidas.', v_new_count, v_lives_left, v_max_lives),
        'color', v_pcolor,
        'url', v_dash
      );
    else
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

        -- 2a) Newly dead in Box 18
        if (v_mon->>'status') = 'dead' and not v_old_was_dead then
          v_embeds := v_embeds || jsonb_build_object(
            'title', format('🪦 ¡Pokémon caído! · %s', v_pname),
            'description', format(
              '**%s** (%s · Nv.%s)%s ha caído en combate.%s❤️ Vidas restantes: **%s / %s**',
              v_nick, v_sp_name, v_lv,
              case when v_route is not null then format(' · *%s*', v_route) else '' end,
              E'\n',
              v_lives_left, v_max_lives
            ),
            'color', 15158332,
            'thumbnail', jsonb_build_object('url', v_sprite),
            'url', v_dash
          );
        -- 2b) Brand-new capture (first Pokemon of route / starter)
        elsif not v_old_had_pid then
          v_embeds := v_embeds || jsonb_build_object(
            'title', format('%s · %s', case when v_shiny then '✨ ¡SHINY CAPTURADO!' else '🎯 ¡Nueva captura!' end, v_pname),
            'description', format(
              '**%s** (%s · Nv.%s)%s',
              v_nick, v_sp_name, v_lv,
              case when v_route is not null then format('%s📍 Ruta: **%s**', E'\n', v_route) else '' end
            ),
            'color', v_pcolor,
            'thumbnail', jsonb_build_object('url', v_sprite),
            'url', v_dash
          );
        end if;
      end loop;
    end if;

    -- 3) FAILED FIRST ROUTE ENCOUNTER (marked in Map)
    v_old_fails := coalesce(OLD.state->'failedRoutes'->v_pid, '[]'::jsonb);
    v_new_fails := coalesce(NEW.state->'failedRoutes'->v_pid, '[]'::jsonb);
    for v_fail_id in
      select jsonb_array_elements_text(v_new_fails)
      except
      select jsonb_array_elements_text(v_old_fails)
    loop
      v_fail_name := coalesce(v_routes->>v_fail_id, v_fail_id);
      v_embeds := v_embeds || jsonb_build_object(
        'title', format('❌ Encuentro fallido · %s', v_pname),
        'description', format('**%s** perdió el primer Pokémon de **%s** (ruta cerrada sin captura).', v_pname, v_fail_name),
        'color', 16098851,
        'url', v_dash
      );
    end loop;

    -- 4) NEW GYM BADGE COMPLETED
    for v_badge in
      select jsonb_array_elements_text(coalesce(v_new_p->'badges', '[]'::jsonb))
      except
      select jsonb_array_elements_text(coalesce(v_old_p->'badges', '[]'::jsonb))
    loop
      v_gym := v_gyms->v_badge;
      if v_gym is not null then
        v_embeds := v_embeds || jsonb_build_object(
          'title', format('🏅 ¡Gimnasio completado! · %s', v_pname),
          'description', format(
            '**%s** derrotó a **%s** y consiguió la **%s** (%s)!',
            v_pname, v_gym->>'leader', v_gym->>'badge', v_gym->>'region'
          ),
          'color', 16103746,
          'thumbnail', jsonb_build_object('url', format('https://play.pokemonshowdown.com/sprites/trainers/%s.png', v_gym->>'sprite')),
          'url', v_dash
        );
      end if;
    end loop;
  end loop;

  -- Send batched Discord Webhook embeds (max 10 per request per Discord API)
  if jsonb_array_length(v_embeds) > 0 then
    perform net.http_post(
      url := v_webhook,
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object(
        'username', 'HeartGold Randomlocke',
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
