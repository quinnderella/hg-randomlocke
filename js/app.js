/**
 * Streamlined Live Spectator & Post-Gym PvP Dashboard for HeartGold Randomlocke.
 * Built to UI/UX Pro Max standards:
 * - Zero emoji icons (consistent 1.8px Lucide vector SVG set)
 * - WCAG 2.2 AA >= 4.5:1 contrast across all dark surfaces and type pills
 * - >= 44px touch targets, WAI-ARIA modal focus trap + Escape return-focus
 * - prefers-reduced-motion respected (disables animated GIFs automatically)
 */
(function () {
  "use strict";

  const PLAYER_ORDER = ["charlie", "kaqui", "berzek", "koke"];

  const JOHTO_GYMS = [
    { id: "johto_1", num: 1, badge: "Céfiro", leader: "Pegaso", cap: 13, color: "#60a5fa" },
    { id: "johto_2", num: 2, badge: "Colmena", leader: "Antón", cap: 17, color: "#a3e635" },
    { id: "johto_3", num: 3, badge: "Planicie", leader: "Blanca", cap: 19, color: "#f472b6" },
    { id: "johto_4", num: 4, badge: "Niebla", leader: "Morti", cap: 25, color: "#c084fc" },
    { id: "johto_5", num: 5, badge: "Tormenta", leader: "Aníbal", cap: 31, color: "#fb923c" },
    { id: "johto_6", num: 6, badge: "Mineral", leader: "Yasmina", cap: 35, color: "#cbd5e1" },
    { id: "johto_7", num: 7, badge: "Glaciar", leader: "Fredo", cap: 34, color: "#38bdf8" },
    { id: "johto_8", num: 8, badge: "Dragón", leader: "Débora", cap: 41, color: "#818cf8" },
    { id: "johto_league", num: 9, badge: "Liga Johto", leader: "Lance", cap: 50, color: "#f5b942" },
  ];

  // High-contrast accessible type palette (every pair >= 5.8:1 contrast ratio)
  const ACCESSIBLE_TYPES = {
    normal: { es: "Normal", bg: "#27303f", fg: "#e2e8f0", border: "#64748b" },
    fighting: { es: "Lucha", bg: "#451218", fg: "#fecaca", border: "#ef4444" },
    flying: { es: "Volador", bg: "#172b4d", fg: "#bfdbfe", border: "#60a5fa" },
    poison: { es: "Veneno", bg: "#34144f", fg: "#e9d5ff", border: "#a855f7" },
    ground: { es: "Tierra", bg: "#3d2408", fg: "#fde68a", border: "#d97706" },
    rock: { es: "Roca", bg: "#362511", fg: "#fed7aa", border: "#b45309" },
    bug: { es: "Bicho", bg: "#1e330b", fg: "#d9f99d", border: "#84cc16" },
    ghost: { es: "Fantasma", bg: "#28154a", fg: "#ddd6fe", border: "#8b5cf6" },
    steel: { es: "Acero", bg: "#1e293b", fg: "#e2e8f0", border: "#94a3b8" },
    fire: { es: "Fuego", bg: "#431a08", fg: "#fed7aa", border: "#f97316" },
    water: { es: "Agua", bg: "#102a56", fg: "#bfdbfe", border: "#3b82f6" },
    grass: { es: "Planta", bg: "#0d331d", fg: "#bbf7d0", border: "#22c55e" },
    electric: { es: "Eléctrico", bg: "#3b2e05", fg: "#fef08a", border: "#eab308" },
    psychic: { es: "Psíquico", bg: "#47112e", fg: "#fbcfe8", border: "#ec4899" },
    ice: { es: "Hielo", bg: "#0b3340", fg: "#a5f3fc", border: "#06b6d4" },
    dragon: { es: "Dragón", bg: "#1d1d54", fg: "#c7d2fe", border: "#6366f1" },
    dark: { es: "Siniestro", bg: "#22222a", fg: "#e4e4e7", border: "#71717a" },
    unknown: { es: "???", bg: "#1f2937", fg: "#e5e7eb", border: "#6b7280" },
  };

  // Consistent Lucide 1.8px stroke SVG icons
  const ICONS = {
    heart: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`,
    swords: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/></svg>`,
    box: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>`,
    skull: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M8 20v2h8v-2"/><path d="m12.5 17-.5-1-.5 1h1z"/><path d="M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20"/></svg>`,
    copy: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`,
    sparkle: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2 14.4 9.6 22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2Z"/></svg>`,
    trophy: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
    refresh: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>`,
    plus: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    trash: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  };

  const reducedMotionQuery =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  function createDefaultState() {
    return {
      version: 2,
      isDemo: false,
      resetEpoch: 0,
      settingsUpdatedAt: 0,
      settings: { maxLives: 10 },
      players: {
        charlie: { id: "charlie", name: "Charlie", avatar: "ethan", accent: "#f5b942", badges: [], pokemon: [], lastSyncAt: null, updatedAt: 0 },
        kaqui: { id: "kaqui", name: "Kaqui", avatar: "silver", accent: "#38bdf8", badges: [], pokemon: [], lastSyncAt: null, updatedAt: 0 },
        berzek: { id: "berzek", name: "Berzek", avatar: "lance", accent: "#f43f5e", badges: [], pokemon: [], lastSyncAt: null, updatedAt: 0 },
        koke: { id: "koke", name: "Koke", avatar: "morty", accent: "#34d399", badges: [], pokemon: [], lastSyncAt: null, updatedAt: 0 },
      },
      lifeAdjust: {},
      lifeAdjustUpdatedAt: {},
      failedRoutes: {},
      failedRoutesUpdatedAt: {},
      matches: [],
      feed: [],
      deletedIds: [],
    };
  }

  function createDemoState() {
    const st = createDefaultState();
    const now = Date.now();
    st.isDemo = true;

    const mk = (spId, nick, lv, status, moves, abilityId, itemId, extra) => ({
      uid: `d_${spId}_${Math.random().toString(36).slice(2, 6)}`,
      speciesId: spId,
      nickname: nick,
      level: lv,
      shiny: Boolean(extra && extra.shiny),
      gender: "M",
      natureId: 3,
      abilityId: abilityId || (window.HG_DATA.pokemon[spId].abilities[0] || 1),
      itemId: itemId || 0,
      moves: moves || [33],
      metLocId: (extra && extra.metLocId) || 0,
      route: (extra && extra.metLocId && window.HG_DATA.locationsEs[String(extra.metLocId)]) || "",
      hpCurrent: extra && typeof extra.hpCurrent === "number" ? extra.hpCurrent : 48,
      hpMax: extra && typeof extra.hpMax === "number" ? extra.hpMax : 52,
      status,
    });

    st.players.charlie.badges = ["johto_1"];
    st.players.charlie.lastSyncAt = now - 10000;
    st.players.charlie.pokemon = [
      mk(445, "Chompy", 16, "team", [337, 89, 44, 14], 62, 234, { hpCurrent: 54, hpMax: 54, metLocId: 126 }),
      mk(181, "Nikola", 15, "team", [85, 86, 33, 45], 9, 0, { hpCurrent: 46, hpMax: 50, metLocId: 177 }),
      mk(212, "Tenazas", 15, "team", [232, 98, 210, 104], 101, 0, { hpCurrent: 44, hpMax: 44, metLocId: 179 }),
      mk(131, "Nessie", 14, "team", [57, 58, 47, 109], 11, 0, { hpCurrent: 58, hpMax: 60, metLocId: 128 }),
      mk(398, "Halcón", 12, "box", [17, 98], 22, 0, { metLocId: 178 }),
      mk(175, "Huevito", 11, "dead", [118], 32, 0, { metLocId: 204 }),
    ];

    st.players.kaqui.badges = ["johto_1"];
    st.players.kaqui.lastSyncAt = now - 42000;
    st.players.kaqui.pokemon = [
      mk(376, "Coloso", 16, "team", [309, 93, 418, 334], 29, 0, { hpCurrent: 51, hpMax: 51, metLocId: 126 }),
      mk(94, "Sombra", 15, "team", [247, 95, 109, 188], 26, 0, { shiny: true, hpCurrent: 39, hpMax: 42, metLocId: 204 }),
      mk(257, "KFC", 15, "team", [53, 136, 98, 28], 66, 0, { hpCurrent: 47, hpMax: 47, metLocId: 177 }),
      mk(130, "Leviatán", 15, "team", [127, 44, 349, 43], 22, 0, { hpCurrent: 19, hpMax: 55, metLocId: 180 }),
    ];

    st.players.berzek.badges = ["johto_1"];
    st.players.berzek.lastSyncAt = now - 7000;
    st.players.berzek.pokemon = [
      mk(248, "Godzilla", 16, "team", [157, 242, 89, 184], 45, 0, { hpCurrent: 56, hpMax: 56, metLocId: 126 }),
      mk(448, "Anubis", 15, "team", [396, 418, 14, 98], 39, 0, { hpCurrent: 43, hpMax: 45, metLocId: 220 }),
      mk(468, "Querubín", 14, "team", [403, 94, 86, 204], 32, 0, { hpCurrent: 49, hpMax: 49, metLocId: 178 }),
      mk(282, "Valquiria", 14, "dead", [94], 36, 0, { metLocId: 179 }),
      mk(306, "Blindado", 12, "dead", [442], 5, 0, { metLocId: 194 }),
    ];

    st.players.koke.badges = ["johto_1"];
    st.players.koke.lastSyncAt = now - 28000;
    st.players.koke.pokemon = [
      mk(384, "Quetzal", 15, "team", [337, 245, 403, 349], 76, 0, { hpCurrent: 55, hpMax: 55, metLocId: 126 }),
      mk(260, "Axolotl", 15, "team", [57, 89, 58, 110], 67, 0, { hpCurrent: 52, hpMax: 52, metLocId: 177 }),
      mk(466, "Turbina", 14, "team", [85, 8, 98, 86], 78, 0, { hpCurrent: 41, hpMax: 44, metLocId: 180 }),
      mk(472, "Nosferatu", 14, "team", [89, 400, 355, 103], 79, 0, { hpCurrent: 46, hpMax: 46, metLocId: 210 }),
    ];

    st.matches = [
      { id: "m1", milestoneId: "johto_1", stageLabel: "Post-Pegaso", p1: "charlie", p2: "kaqui", score1: 2, score2: 0, winner: "charlie", createdAt: now - 90000, updatedAt: now - 90000 },
      { id: "m2", milestoneId: "johto_1", stageLabel: "Post-Pegaso", p1: "koke", p2: "berzek", score1: 1, score2: 0, winner: "koke", createdAt: now - 80000, updatedAt: now - 80000 },
    ];
    return st;
  }

  let state = window.HG_SYNC.loadLocalState(createDefaultState);

  const ui = {
    activeTab: "overview",
    selectedPvpGym: "johto_1",
    selectedMapPlayer: "all", // 'all' | 'charlie' | 'kaqui' | 'berzek' | 'koke'
    selectedMapRegion: "full",
    selectedMapNodeId: null,
    highlightedGymId: null,
    mapListFilter: "caught", // 'caught' | 'open'
    selectedGymRegion: "johto",
    selectedGymId: "johto_1",
    typesDefSelected: [], // 0..2 defending columns clicked on the table
    typesAtkSelected: null, // optional attacking row clicked on the table
    typesPinnedCell: null, // { atk, def }
    expandedDrawer: {},
    editingMatchId: null,
    activeModalId: null,
    lastFocusedOpener: null,
  };

  const GEN4_PLACEHOLDER_MAP = {
    "①": "😊", "②": "😆", "③": "😠", "④": "😢", "⑤": "↗", "⑥": "↘", "⑦": "☽",
    "⑧": "×", "⑨": "÷", "⑩": "¹", "⑪": "²", "⑫": "³", "⑬": "…",
    "⑯": ":", "⑰": ";", "⑱": "♠", "⑲": "♣", "⑳": "♥",
    "⑴": "♦", "⑵": "★", "⑶": "◉", "⑷": "●", "⑸": "■", "⑹": "◆",
    "⑺": "♪", "⑻": "%", "⑼": "☀", "⑽": "☁", "⑾": "☂", "⑿": "☃",
    "⒀": "😊", "⒁": "😆", "⒂": "😠", "⒃": "😢", "⒄": "↗", "⒅": "☽",
    "⒆": " ", "⒇": "⁴", "⒈": "₧", "⒉": "₦", "⒊": " ", "⒎": "_", "⒏": "_",
  };

  function cleanNick(str) {
    return String(str ?? "").replace(/[①-⑬⑯-⑳⑴-⒇⒈-⒏]/g, (ch) => GEN4_PLACEHOLDER_MAP[ch] ?? ch);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const stack = document.getElementById("toastStack");
    if (!stack) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  function getEggStatusPhrase(cycles) {
    const c = Number(cycles);
    if (!Number.isFinite(c) || c <= 0) return "¡Se oyen sonidos! ¡Está a punto de abrirse!";
    if (c <= 5) return "A veces se mueve. Debería abrirse pronto.";
    if (c <= 10) return "¿Qué saldrá de esto? Aún le falta bastante tiempo.";
    return "Parece que va a tardar mucho en abrirse.";
  }

  function getStaticSpriteUrl(speciesId, shiny) {
    const sub = shiny ? "shiny/" : "";
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${sub}${speciesId}.png`;
  }

  function getSpriteUrl(speciesId, shiny) {
    if (prefersReducedMotion()) {
      return getStaticSpriteUrl(speciesId, shiny);
    }
    const sub = shiny ? "shiny/" : "";
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${sub}${speciesId}.gif`;
  }

  function getTrainerSpriteUrl(avatarId) {
    return `https://play.pokemonshowdown.com/sprites/trainers/${avatarId || "ethan"}.png`;
  }

  function isMonFallen(m) {
    if (!m || m.isEgg) return false;
    if (m.status === "dead") return true;
    return m.status === "team" && m.hpCurrent === 0 && typeof m.hpMax === "number" && m.hpMax > 0;
  }

  function getPlayerLives(player) {
    const baseLives = Number((state.settings && state.settings.maxLives) || 10);
    const pvpBonus = (state.matches || []).filter(
      (m) => m && m.stage === "final" && m.winner === player.id
    ).length;
    const maxLives = baseLives + pvpBonus;
    const deaths = (player.pokemon || []).filter((p) => isMonFallen(p)).length;
    const adjust = Number((state.lifeAdjust && state.lifeAdjust[player.id]) || 0);
    const current = Math.max(0, Math.min(maxLives, maxLives - deaths + adjust));
    return { current, maxLives, baseLives, pvpBonus, deaths, adjust };
  }

  function formatSyncStatus(ts) {
    if (!ts) return { text: "Sin conexión aún", active: false };
    const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (sec < 15) return { text: "Jugando ahora", active: true };
    if (sec < 60) return { text: `Actualizado hace ${sec}s`, active: true };
    if (sec < 3600) return { text: `Hace ${Math.floor(sec / 60)}m`, active: false };
    return { text: `Hace ${Math.floor(sec / 3600)}h`, active: false };
  }

  function renderBadgeIcon(gymId, label, size) {
    const px = size || 22;
    return `<img class="badge-img" src="assets/badges/${escapeHtml(gymId)}.png" width="${px}" height="${px}" alt="${escapeHtml(label || gymId)}" loading="lazy">`;
  }

  function renderTypeBadges(speciesId) {
    const sp = window.HG_DATA.pokemon[speciesId];
    if (!sp) return "";
    return sp.types
      .map((t) => {
        const info = ACCESSIBLE_TYPES[t] || ACCESSIBLE_TYPES.unknown;
        return `<span class="type-dot" style="--type-bg:${info.bg};--type-fg:${info.fg};--type-border:${info.border}">${info.es}</span>`;
      })
      .join("");
  }

  function getPrimaryTypeGlow(speciesId) {
    const sp = window.HG_DATA.pokemon[speciesId];
    if (!sp) return "rgba(255,255,255,0.08)";
    const info = window.HG_DATA.typesInfo[sp.types[0]];
    return info ? `${info.color}40` : "rgba(255,255,255,0.08)";
  }

  function computePvpStats() {
    const stats = {};
    for (const pid of PLAYER_ORDER) {
      stats[pid] = { playerId: pid, played: 0, wins: 0, losses: 0, titles: 0, diff: 0, points: 0 };
    }
    for (const m of state.matches || []) {
      if (!m || !m.winner || m.score1 === null || m.score2 === null) continue;
      const s1 = stats[m.p1];
      const s2 = stats[m.p2];
      if (!s1 || !s2) continue;
      s1.played++;
      s2.played++;
      s1.diff += Number(m.score1) - Number(m.score2);
      s2.diff += Number(m.score2) - Number(m.score1);
      if (m.winner === m.p1) {
        s1.wins++;
        s1.points += 3;
        if (m.stage === "final") s1.titles++;
        s2.losses++;
      } else {
        s2.wins++;
        s2.points += 3;
        if (m.stage === "final") s2.titles++;
        s1.losses++;
      }
    }
    const sorted = Object.values(stats).sort(
      (a, b) => b.points - a.points || b.titles - a.titles || b.diff - a.diff || b.wins - a.wins
    );
    return { byPlayer: stats, sorted };
  }

  /* ============================
     ACCESSIBLE MODAL DIALOG MANAGER
     ============================ */
  function openModal(modalId, openerEl) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    ui.lastFocusedOpener = openerEl || document.activeElement;
    ui.activeModalId = modalId;
    modal.hidden = false;

    const focusables = modal.querySelectorAll(
      'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (focusables.length > 0) {
      focusables[0].focus();
    }
  }

  function closeModal(modalId) {
    const id = modalId || ui.activeModalId;
    if (!id) return;
    hideMoveTooltip();
    const modal = document.getElementById(id);
    if (modal) modal.hidden = true;
    ui.activeModalId = null;
    if (ui.lastFocusedOpener && typeof ui.lastFocusedOpener.focus === "function") {
      ui.lastFocusedOpener.focus();
    }
    ui.lastFocusedOpener = null;
  }

  function trapModalTabKey(e) {
    if (!ui.activeModalId) return;
    const modal = document.getElementById(ui.activeModalId);
    if (!modal || modal.hidden) return;

    if (e.key === "Escape") {
      e.preventDefault();
      closeModal(ui.activeModalId);
      return;
    }

    if (e.key !== "Tab") return;
    const focusables = Array.from(
      modal.querySelectorAll(
        'button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  async function commitState() {
    renderAll();
    const merged = await window.HG_SYNC.pushAndMerge(state);
    if (merged && merged !== state) {
      state = merged;
      renderAll();
    }
  }

  /* ============================
     VIEW 1: CLEAN LIVE PROGRESS
     ============================ */
  function renderOverview() {
    const root = document.getElementById("viewOverview");
    if (!root) return;

    const pvp = computePvpStats();

    const cardsHtml = PLAYER_ORDER.map((pid) => {
      const p = state.players[pid];
      const lives = getPlayerLives(p);
      const pStats = pvp.byPlayer[pid];
      const team = (p.pokemon || []).filter((m) => m.status === "team").slice(0, 6);
      const boxList = (p.pokemon || []).filter((m) => m.status === "box");
      const deadList = (p.pokemon || []).filter((m) => m.status === "dead");
      const syncInfo = formatSyncStatus(p.lastSyncAt);

      const lifeClass = lives.current <= 3 ? "danger" : lives.current <= 6 ? "warn" : "";
      let pips = "";
      for (let i = 0; i < lives.maxLives; i++) {
        const isAlive = i < lives.current;
        const isBonus = i >= lives.baseLives;
        pips += `<span class="heart-pip ${isAlive ? "alive" : ""} ${isBonus ? "bonus" : ""}"></span>`;
      }

      const badgesHtml = JOHTO_GYMS.slice(0, 8)
        .map((g) => {
          const earned = (p.badges || []).includes(g.id);
          const statusTxt = earned ? "Ganada" : "Pendiente";
          const gymMeta = (window.HG_GYMS_DATA || []).find((x) => x.id === g.id);
          const cityTxt = gymMeta ? ` · ${gymMeta.city}` : "";
          return `<span class="badge-slot ${earned ? "earned" : ""}" role="button" tabindex="0" data-action="open-gym-badge" data-gym="${g.id}" data-badge-gym="${g.id}" data-badge-earned="${earned ? "1" : "0"}" aria-label="Medalla ${escapeHtml(g.badge)} — ${escapeHtml(g.leader)}${escapeHtml(cityTxt)} (Cap Nv.${g.cap}): ${statusTxt}">${renderBadgeIcon(g.id, `Medalla ${g.badge}`, 22)}</span>`;
        })
        .join("");

      const slotsHtml = [];
      for (let s = 0; s < 6; s++) {
        const mon = team[s];
        if (!mon) {
          slotsHtml.push(`<div class="poke-slot empty" aria-label="Espacio de equipo vacío">Vacío</div>`);
        } else if (mon.isEgg) {
          const cycles = typeof mon.eggCycles === "number" ? mon.eggCycles : null;
          const steps = cycles !== null ? Math.max(0, cycles * 255) : null;
          const stepTag = steps === null ? "Huevo" : cycles <= 1 ? "¡Casi abre!" : `~${steps.toLocaleString("es-CL")} pasos`;
          slotsHtml.push(`
            <button type="button" class="poke-slot" data-action="inspect-mon" data-player="${pid}" data-uid="${escapeHtml(mon.uid)}" aria-label="Ver detalles del Huevo Pokémon (${escapeHtml(stepTag)})">
              <div class="poke-sprite-wrap" style="--type-glow:rgba(253,230,138,0.28)">
                <img class="pixel-sprite" src="assets/egg.png?v=2" width="42" height="42" alt="Huevo Pokémon">
              </div>
              <div class="poke-info">
                <div class="poke-nick"><span>Huevo</span></div>
                <div class="poke-sub">Huevo Misterioso</div>
                <div class="poke-tags">
                  <span class="lv-tag" style="background:rgba(245,185,66,0.18);color:#fde68a">${escapeHtml(stepTag)}</span>
                </div>
              </div>
            </button>
          `);
        } else {
          const sp = window.HG_DATA.pokemon[mon.speciesId] || { name: "???" };
          const hasHp = typeof mon.hpCurrent === "number" && mon.hpMax > 0;
          const isFainted = hasHp && mon.hpCurrent === 0;
          const hpPct = hasHp ? Math.max(0, Math.min(100, Math.round((mon.hpCurrent / mon.hpMax) * 100))) : null;
          const hpColor = hpPct === null ? "#34d399" : hpPct <= 25 ? "#f87171" : hpPct <= 55 ? "#fbbf24" : "#34d399";

          slotsHtml.push(`
            <button type="button" class="poke-slot" ${isFainted ? 'style="border-color:rgba(248,113,113,0.55)"' : ""} data-action="inspect-mon" data-player="${pid}" data-uid="${escapeHtml(mon.uid)}" aria-label="Ver detalles de ${escapeHtml(cleanNick(mon.nickname))} (${escapeHtml(sp.name)} nivel ${mon.level}${isFainted ? ", caído 0 HP" : ""})">
              <div class="poke-sprite-wrap" style="--type-glow:${isFainted ? "rgba(248,113,113,0.28)" : getPrimaryTypeGlow(mon.speciesId)}">
                <img class="pixel-sprite ${isFainted ? "grave-sprite" : ""}" src="${getSpriteUrl(mon.speciesId, mon.shiny)}" onerror="this.onerror=null;this.src='${getStaticSpriteUrl(mon.speciesId, mon.shiny)}'" width="44" height="44" alt="${escapeHtml(sp.name)}">
              </div>
              <div class="poke-info">
                <div class="poke-nick">
                  ${mon.shiny ? `<span class="shiny-star" title="Shiny">${ICONS.sparkle}</span>` : ""}
                  <span>${escapeHtml(cleanNick(mon.nickname))}</span>
                </div>
                <div class="poke-sub">${escapeHtml(sp.name)}${isFainted ? ` · <strong style="color:#fca5a5">0 HP · CAÍDO</strong>` : ""}</div>
                <div class="poke-tags">
                  <span class="lv-tag">Nv.${mon.level}</span>
                  ${renderTypeBadges(mon.speciesId)}
                </div>
                ${
                  hpPct !== null
                    ? `<div class="hp-track" role="progressbar" aria-label="Puntos de salud" aria-valuenow="${mon.hpCurrent}" aria-valuemin="0" aria-valuemax="${mon.hpMax}">
                         <div class="hp-fill" style="width:${hpPct}%;background:${hpColor}"></div>
                       </div>`
                    : ""
                }
              </div>
            </button>
          `);
        }
      }

      const drawerMode = ui.expandedDrawer[pid];
      let drawerHtml = "";
      if (drawerMode === "box" || drawerMode === "dead") {
        const list = drawerMode === "box" ? boxList : deadList;
        const items = list
          .map((m) => {
            if (m.isEgg) {
              const steps = typeof m.eggCycles === "number" ? `~${(m.eggCycles * 255).toLocaleString("es-CL")}p` : "Huevo";
              return `
                <button type="button" class="picker-item" data-action="inspect-mon" data-player="${pid}" data-uid="${escapeHtml(m.uid)}">
                  <img class="pixel-sprite" src="assets/egg.png?v=2" width="28" height="28" loading="lazy" alt="Huevo Pokémon">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Huevo <small style="color:var(--color-muted-foreground)">${escapeHtml(steps)}</small></span>
                </button>`;
            }
            const sp = window.HG_DATA.pokemon[m.speciesId] || { name: "?" };
            return `
              <button type="button" class="picker-item ${drawerMode === "dead" ? "grave-sprite" : ""}" data-action="inspect-mon" data-player="${pid}" data-uid="${escapeHtml(m.uid)}">
                <img class="pixel-sprite" src="${getStaticSpriteUrl(m.speciesId, m.shiny)}" width="30" height="30" loading="lazy" alt="${escapeHtml(sp.name)}">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(cleanNick(m.nickname))} <small style="color:var(--color-muted-foreground)">Nv.${m.level}</small></span>
              </button>`;
          })
          .join("");
        drawerHtml = `
          <div class="drawer-panel">
            <div class="drawer-title">
              ${drawerMode === "box" ? ICONS.box : ICONS.skull}
              <span>${drawerMode === "box" ? `En Caja PC (${boxList.length})` : `Caídos en Caja 18 (${deadList.length})`}</span>
            </div>
            ${
              items
                ? `<div class="drawer-grid">${items}</div>`
                : `<div style="font-size:0.84rem;color:var(--color-muted-foreground)">Ninguno registrado.</div>`
            }
          </div>`;
      }

      const earnedJohtoCount = (p.badges || []).filter((b) => b.startsWith("johto_") && b !== "johto_league").length;

      return `
        <article class="player-card ${lives.current === 0 ? "eliminated" : ""}" style="--player-accent:${p.accent}">
          <div class="player-header">
            <div class="player-id">
              <div class="trainer-avatar">
                <img class="pixel-sprite" src="${getTrainerSpriteUrl(p.avatar)}" width="48" height="48" alt="Avatar de ${escapeHtml(p.name)}">
              </div>
              <div>
                <div class="player-name-row">
                  <h2 class="player-name">${escapeHtml(p.name)}</h2>
                  <span class="pvp-record-pill">${ICONS.swords} <span>${pStats.wins}G - ${pStats.losses}P</span></span>
                </div>
                <div class="sync-state-line">
                  <span class="live-indicator ${syncInfo.active ? "active" : ""}" aria-hidden="true"></span>
                  <span>${escapeHtml(syncInfo.text)}${p.playTime ? ` · ${escapeHtml(p.playTime)}` : ""}</span>
                </div>
              </div>
            </div>

            <div class="lives-box">
              <div class="lives-top-row">
                <button type="button" class="life-step-btn" data-action="adjust-life" data-player="${pid}" data-delta="-1" ${lives.current <= 0 ? "disabled" : ""} title="Quitar 1 vida (ej. wipe, reinicio o caído liberado)" aria-label="Quitar 1 vida a ${escapeHtml(p.name)}">−</button>
                <span class="lives-count ${lifeClass}" aria-label="${lives.current} de ${lives.maxLives} vidas restantes${lives.pvpBonus ? ` (incluye +${lives.pvpBonus} por 1° lugar PvP)` : ""}">
                  ${ICONS.heart}
                  <span>${lives.current} / ${lives.maxLives}</span>
                </span>
                ${lives.pvpBonus > 0 ? `<span class="pvp-bonus-life-pill" title="Bono por ganar ${lives.pvpBonus} torneo(s) Post-Gimnasio">+${lives.pvpBonus} PvP</span>` : ""}
                <button type="button" class="life-step-btn" data-action="adjust-life" data-player="${pid}" data-delta="1" ${lives.current >= lives.maxLives ? "disabled" : ""} title="Sumar 1 vida" aria-label="Sumar 1 vida a ${escapeHtml(p.name)}">+</button>
              </div>
              <div class="hearts-track" aria-hidden="true">${pips}</div>
            </div>
          </div>

          <div class="badges-strip">
            <div class="badges-group">${badgesHtml}</div>
            <span class="badges-summary"><strong class="tabular">${earnedJohtoCount}/8</strong> Medallas</span>
          </div>

          <div class="party-grid">${slotsHtml.join("")}</div>

          ${drawerHtml}

          <div class="player-footer">
            <div class="drawer-toggles">
              <button type="button" class="btn btn-compact ${drawerMode === "box" ? "btn-ghost-gold" : ""}" data-action="toggle-drawer" data-player="${pid}" data-drawer="box" aria-expanded="${drawerMode === "box"}">
                ${ICONS.box}
                <span>Caja (<span class="tabular">${boxList.length}</span>)</span>
              </button>
              <button type="button" class="btn btn-compact ${drawerMode === "dead" ? "btn-danger" : ""}" data-action="toggle-drawer" data-player="${pid}" data-drawer="dead" aria-expanded="${drawerMode === "dead"}">
                ${ICONS.skull}
                <span>Caídos (<span class="tabular">${deadList.length}</span>)</span>
              </button>
            </div>
            <button type="button" class="btn btn-compact" data-action="copy-showdown" data-player="${pid}">
              ${ICONS.copy}
              <span>Showdown</span>
            </button>
          </div>
        </article>
      `;
    }).join("");

    root.innerHTML = `<section class="players-grid" aria-label="Progreso de los 4 jugadores">${cardsHtml}</section>`;
  }

  /* ============================
     VIEW 2: INTERACTIVE HGSS MAP OF CAPTURES
     ============================ */
  function matchPokemonToMapNodes(player) {
    const mapData = window.HG_MAP_DATA;
    const byNodeId = {};
    if (!mapData || !player) return byNodeId;

    const locIdToNode = {};
    const nameToNode = {};
    for (const node of mapData.nodes) {
      for (const lid of node.locIds || []) {
        locIdToNode[lid] = node.id;
      }
      nameToNode[node.name.toLowerCase()] = node.id;
    }

    for (const mon of player.pokemon || []) {
      if (mon.isEgg) continue;
      let nodeId = null;
      if (mon.metLocId && locIdToNode[mon.metLocId]) {
        nodeId = locIdToNode[mon.metLocId];
      } else if (mon.route) {
        const lower = mon.route.toLowerCase();
        if (nameToNode[lower]) {
          nodeId = nameToNode[lower];
        } else {
          const found = mapData.nodes.find((n) => n.name.toLowerCase().includes(lower) || lower.includes(n.name.toLowerCase()));
          if (found) nodeId = found.id;
        }
      }
      if (!nodeId) continue;
      if (!byNodeId[nodeId]) byNodeId[nodeId] = [];
      byNodeId[nodeId].push(mon);
    }
    return byNodeId;
  }

  function isRouteFailed(playerId, nodeId) {
    const list = state.failedRoutes && state.failedRoutes[playerId];
    return Array.isArray(list) && list.includes(nodeId);
  }

  function renderMapView() {
    const root = document.getElementById("viewMap");
    const mapData = window.HG_MAP_DATA;
    if (!root || !mapData) return;

    const isAllMode = ui.selectedMapPlayer === "all";
    const activePlayer = isAllMode ? null : (state.players[ui.selectedMapPlayer] || state.players.charlie);

    // Precompute captures per node for every player
    const capturesPerPlayer = {};
    const groupCapturesByNode = {};
    for (const pid of PLAYER_ORDER) {
      const mapP = matchPokemonToMapNodes(state.players[pid]);
      capturesPerPlayer[pid] = mapP;
      for (const [nid, mons] of Object.entries(mapP)) {
        if (!groupCapturesByNode[nid]) groupCapturesByNode[nid] = [];
        for (const m of mons) {
          groupCapturesByNode[nid].push({ playerId: pid, player: state.players[pid], mon: m });
        }
      }
    }

    const capturesByNode = isAllMode ? groupCapturesByNode : capturesPerPlayer[activePlayer.id];
    const regionCfg = mapData.views[ui.selectedMapRegion] || mapData.views.full;

    const visibleNodes = mapData.nodes.filter(
      (n) => ui.selectedMapRegion === "full" || n.region === ui.selectedMapRegion
    );

    const selectedNode = visibleNodes.find((n) => n.id === ui.selectedMapNodeId) || null;
    if (!selectedNode) {
      ui.selectedMapNodeId = null;
    }

    const groupNodeCount = Object.keys(groupCapturesByNode).length;
    const allBtnHtml = `
      <button type="button" class="map-player-btn ${isAllMode ? "active" : ""}" style="--player-accent:var(--color-primary)" data-action="select-map-player" data-player="all" aria-pressed="${isAllMode}">
        <span style="display:inline-flex;gap:3px;padding:0 3px" aria-hidden="true">
          ${PLAYER_ORDER.map((id) => `<span class="player-dot-mini" style="background:${state.players[id].accent}"></span>`).join("")}
        </span>
        <span>Todos (4)</span>
        <span class="nav-badge">${groupNodeCount}</span>
      </button>`;

    const playerPillsHtml =
      allBtnHtml +
      PLAYER_ORDER.map((pid) => {
        const pl = state.players[pid];
        const count = Object.keys(capturesPerPlayer[pid]).length;
        const active = !isAllMode && pid === activePlayer.id;
        return `
          <button type="button" class="map-player-btn ${active ? "active" : ""}" style="--player-accent:${pl.accent}" data-action="select-map-player" data-player="${pid}" aria-pressed="${active}">
            <img class="pixel-sprite" src="${getTrainerSpriteUrl(pl.avatar)}" width="28" height="28" alt="">
            <span>${escapeHtml(pl.name)}</span>
            <span class="nav-badge">${count}</span>
          </button>`;
      }).join("");

    const regionPillsHtml = ["full", "johto", "kanto"]
      .map((rk) => {
        const active = ui.selectedMapRegion === rk;
        return `<button type="button" class="region-tab ${active ? "active" : ""}" data-action="select-map-region" data-region="${rk}" aria-pressed="${active}">${escapeHtml(mapData.views[rk].label)}</button>`;
      })
      .join("");

    const kindOrder = { route: 0, city: 1, dungeon: 2 };
    const sortedNodes = [...visibleNodes].sort((a, b) => {
      const na = a.nested ? 1 : 0;
      const nb = b.nested ? 1 : 0;
      if (na !== nb) return na - nb;
      const ca = capturesByNode[a.id] ? 1 : 0;
      const cb = capturesByNode[b.id] ? 1 : 0;
      if (ca !== cb) return ca - cb;
      return (kindOrder[a.kind] || 0) - (kindOrder[b.kind] || 0);
    });

    const isFull = ui.selectedMapRegion === "full";
    const spriteSize = isFull ? 24 : 28;
    const ringRadius = isFull ? 10 : 12;

    const renderZoneShapes = (shapes) =>
      (shapes || [])
        .map((sh) => {
          if (sh.type === "rect") {
            return `<rect class="map-zone-shape" x="${sh.x}" y="${sh.y}" width="${sh.w}" height="${sh.h}" rx="${sh.rx || 3}"/>`;
          }
          if (sh.type === "circle") {
            return `<circle class="map-zone-shape" cx="${sh.cx}" cy="${sh.cy}" r="${sh.r}"/>`;
          }
          if (sh.type === "path") {
            return `<path class="map-zone-shape" d="${sh.d}"/>`;
          }
          return "";
        })
        .join("");

    const svgNodesHtml = sortedNodes
      .map((node) => {
        const entries = capturesByNode[node.id] || [];
        const isSelected = node.id === ui.selectedMapNodeId;
        const shapesMarkup = renderZoneShapes(node.shapes);
        const anchors = node.anchors && node.anchors.length ? node.anchors : [{ x: node.x, y: node.y }];

        // GROUP MODE ("Todos (4)"): show colored pips for caught AND failed encounters
        if (isAllMode) {
          const activePids = PLAYER_ORDER.filter(
            (pid) => entries.some((e) => e.playerId === pid) || isRouteFailed(pid, node.id)
          );
          if (activePids.length === 0) {
            return `
              <g class="map-node map-node-open ${isSelected ? "is-selected" : ""}" role="button" tabindex="0" data-action="select-map-node" data-node="${node.id}" aria-label="${escapeHtml(node.name)}: Disponible sin captura">
                ${shapesMarkup}
              </g>`;
          }
          const spacing = 9.5;
          const badgesHtml = anchors
            .map((pt) => {
              const startX = pt.x - ((activePids.length - 1) * spacing) / 2;
              const pipsMarkup = activePids
                .map((pid, idx) => {
                  const pl = state.players[pid];
                  const pEntries = entries.filter((e) => e.playerId === pid);
                  const cx = startX + idx * spacing;
                  if (pEntries.length === 0) {
                    // Failed encounter pip: dark slate circle with player's accent ring + amber X
                    return `
                      <circle cx="${cx}" cy="${pt.y}" r="4.8" fill="#1e293b" stroke="${pl.accent}" stroke-width="1.5"/>
                      <path d="M${cx - 2} ${pt.y - 2} l4 4 M${cx + 2} ${pt.y - 2} l-4 4" stroke="#fbbf24" stroke-width="1.3" stroke-linecap="round"/>`;
                  }
                  const allDead = pEntries.every((e) => e.mon.status === "dead");
                  return `
                    <circle cx="${cx}" cy="${pt.y}" r="4.8" fill="${allDead ? "#451218" : pl.accent}" stroke="${allDead ? "#f87171" : "#090d16"}" stroke-width="1.4"/>
                    ${allDead ? `<path d="M${cx - 2} ${pt.y - 2} l4 4 M${cx + 2} ${pt.y - 2} l-4 4" stroke="#fecaca" stroke-width="1.2" stroke-linecap="round"/>` : ""}`;
                })
                .join("");
              return `
                <g class="map-sprite-badge">
                  <rect x="${startX - 7}" y="${pt.y - 7.5}" width="${(activePids.length - 1) * spacing + 14}" height="15" rx="7.5" fill="rgba(9,13,22,0.88)" stroke="${isSelected ? "#ffd166" : "rgba(245,185,66,0.65)"}" stroke-width="1.3"/>
                  ${pipsMarkup}
                </g>`;
            })
            .join("");

          return `
            <g class="map-node map-node-group ${isSelected ? "is-selected" : ""}" role="button" tabindex="0" data-action="select-map-node" data-node="${node.id}" aria-label="${escapeHtml(node.name)}: ${activePids.length} jugadores con ruta usada">
              ${shapesMarkup}
              ${badgesHtml}
            </g>`;
        }

        // SINGLE PLAYER MODE: failed route (no capture, encounter lost)
        if (entries.length === 0) {
          if (isRouteFailed(activePlayer.id, node.id)) {
            const failBadges = anchors
              .map(
                (pt) => `
                <g class="map-sprite-badge">
                  <circle cx="${pt.x}" cy="${pt.y}" r="${Math.max(8, ringRadius - 2)}" fill="rgba(30,41,59,0.92)" stroke="${isSelected ? "#ffd166" : "#f59e0b"}" stroke-width="${isSelected ? 2.4 : 1.7}"/>
                  <path d="M${pt.x - 3.5} ${pt.y - 3.5} l7 7 M${pt.x + 3.5} ${pt.y - 3.5} l-7 7" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
                </g>`
              )
              .join("");
            return `
              <g class="map-node map-node-failed ${isSelected ? "is-selected" : ""}" role="button" tabindex="0" data-action="select-map-node" data-node="${node.id}" aria-label="${escapeHtml(node.name)}: Encuentro fallido sin captura">
                ${shapesMarkup}
                ${failBadges}
              </g>`;
          }
          return `
            <g class="map-node map-node-open ${isSelected ? "is-selected" : ""}" role="button" tabindex="0" data-action="select-map-node" data-node="${node.id}" aria-label="${escapeHtml(node.name)}: Disponible sin captura">
              ${shapesMarkup}
            </g>`;
        }

        // SINGLE PLAYER MODE: show Pokemon sprite centered on each anchor of the route/city/cave
        const mons = entries;
        const primaryMon = mons.find((m) => m.status !== "dead") || mons[0];
        const allDead = mons.every((m) => m.status === "dead");
        const sp = window.HG_DATA.pokemon[primaryMon.speciesId] || { name: "Pokémon" };
        const ringColor = allDead ? "#f87171" : "#34d399";
        const fillBg = allDead ? "rgba(69,18,24,0.92)" : "rgba(11,28,36,0.92)";
        const half = spriteSize / 2;

        const spritesHtml = anchors
          .map((pt) => {
            const multiBadge =
              mons.length > 1
                ? `<circle cx="${pt.x - ringRadius + 1}" cy="${pt.y + ringRadius - 1}" r="5.5" fill="#f5b942" stroke="#0b0f19" stroke-width="1"/>
                   <text x="${pt.x - ringRadius + 1}" y="${pt.y + ringRadius + 1.8}" text-anchor="middle" fill="#0b0f19" font-size="7.5" font-weight="800" font-family="monospace">${mons.length}</text>`
                : "";
            return `
              <g class="map-sprite-badge">
                <circle cx="${pt.x}" cy="${pt.y}" r="${ringRadius}" fill="${fillBg}" stroke="${isSelected ? "#ffd166" : ringColor}" stroke-width="${isSelected ? 2.6 : 1.8}"/>
                <image href="${getStaticSpriteUrl(primaryMon.speciesId, primaryMon.shiny)}" x="${pt.x - half}" y="${pt.y - half}" width="${spriteSize}" height="${spriteSize}" style="${allDead ? "filter:grayscale(1) opacity(0.85)" : ""}" preserveAspectRatio="xMidYMid meet"/>
                ${
                  allDead
                    ? `<circle cx="${pt.x + ringRadius - 1}" cy="${pt.y - ringRadius + 1}" r="4.2" fill="#dc2626" stroke="#fff" stroke-width="1"/>
                       <path d="M${pt.x + ringRadius - 3} ${pt.y - ringRadius - 1} l4 4 M${pt.x + ringRadius + 1} ${pt.y - ringRadius - 1} l-4 4" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>`
                    : `<circle cx="${pt.x + ringRadius - 1}" cy="${pt.y - ringRadius + 1}" r="4.2" fill="#10b981" stroke="#fff" stroke-width="1"/>
                       <path d="M${pt.x + ringRadius - 3} ${pt.y - ringRadius + 1} l1.3 1.4 l2.7 -2.8" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>`
                }
                ${multiBadge}
              </g>`;
          })
          .join("");

        return `
          <g class="map-node ${allDead ? "map-node-dead" : "map-node-alive"} ${isSelected ? "is-selected" : ""}" role="button" tabindex="0" data-action="select-map-node" data-node="${node.id}" aria-label="${escapeHtml(node.name)}: Capturado ${escapeHtml(primaryMon.nickname)} (${escapeHtml(sp.name)})${allDead ? ", caído" : ""}">
            ${shapesMarkup}
            ${spritesHtml}
          </g>`;
      })
      .join("");

    // Johto | Kanto visual divider on full panoramic map
    const dividerSvg = isFull
      ? `
        <g pointer-events="none" aria-hidden="true">
          <line x1="646" y1="6" x2="646" y2="400" stroke="#ffd166" stroke-width="1.8" stroke-dasharray="6 5" opacity="0.72"/>
          <rect x="218" y="10" width="84" height="22" rx="11" fill="rgba(9,13,22,0.74)" stroke="rgba(245,185,66,0.55)" stroke-width="1.2"/>
          <text x="260" y="25" text-anchor="middle" fill="#ffd166" font-size="11.5" font-weight="800" font-family="Russo One, sans-serif" letter-spacing="1.4">JOHTO</text>
          <rect x="802" y="10" width="84" height="22" rx="11" fill="rgba(9,13,22,0.74)" stroke="rgba(56,189,248,0.55)" stroke-width="1.2"/>
          <text x="844" y="25" text-anchor="middle" fill="#7dd3fc" font-size="11.5" font-weight="800" font-family="Russo One, sans-serif" letter-spacing="1.4">KANTO</text>
        </g>`
      : "";

    // Pulsing Gym Locator Beacon or Selected Node Target Halo
    const highlightedGym =
      ui.highlightedGymId && window.HG_GYMS_DATA
        ? window.HG_GYMS_DATA.find((g) => g.id === ui.highlightedGymId)
        : null;
    const isGymPinActive = Boolean(highlightedGym && selectedNode && highlightedGym.mapNodeId === selectedNode.id);

    let beaconSvg = "";
    let gymPinCalloutHtml = "";
    if (isGymPinActive) {
      const gx = selectedNode.x;
      const gy = selectedNode.y;
      const pinColor = highlightedGym.color || "#ffd166";
      beaconSvg = `
        <g pointer-events="none" aria-hidden="true">
          <circle class="gym-beacon-ring" cx="${gx}" cy="${gy}" r="14" stroke="${pinColor}"/>
          <circle class="gym-beacon-ring delay" cx="${gx}" cy="${gy}" r="14" stroke="#ffd166"/>
          <circle cx="${gx}" cy="${gy}" r="12" fill="rgba(9,13,22,0.88)" stroke="${pinColor}" stroke-width="2.6"/>
          <circle cx="${gx}" cy="${gy}" r="15.5" fill="none" stroke="#ffd166" stroke-width="1.5" stroke-dasharray="4 3"/>
          <text x="${gx}" y="${gy + 4}" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="800" font-family="monospace">#${highlightedGym.num}</text>
        </g>`;

      const [vbX, vbY, vbW, vbH] = regionCfg.viewBox.split(" ").map(Number);
      const pinXPct = Math.max(18, Math.min(82, ((gx - vbX) / vbW) * 100));
      const pinYPct = ((gy - vbY) / vbH) * 100;
      const showBelow = pinYPct < 28;
      gymPinCalloutHtml = `
        <div class="map-gym-pin ${showBelow ? "below" : ""}" id="mapGymPin" style="left:${pinXPct}%;top:${pinYPct}%;--gym-pin-color:${pinColor}" role="status" aria-live="polite">
          <img class="pixel-sprite" src="${getTrainerSpriteUrl(highlightedGym.sprite)}" width="32" height="32" alt="">
          <div style="min-width:0">
            <div style="font-size:0.82rem;font-weight:800;color:#ffffff;line-height:1.2">Gimnasio #${highlightedGym.num} · ${escapeHtml(highlightedGym.leader)}</div>
            <div style="font-size:0.74rem;color:var(--color-muted-foreground);line-height:1.25">${escapeHtml(highlightedGym.city)} · Cap Nv.${highlightedGym.cap}</div>
          </div>
          <button type="button" class="map-gym-pin-btn" data-action="back-to-gym" data-gym="${highlightedGym.id}" title="Volver a la ficha del gimnasio">← Gimnasio</button>
          <button type="button" class="map-gym-pin-btn" data-action="dismiss-gym-pin" aria-label="Quitar marcador de gimnasio">✕</button>
        </div>`;
    } else if (selectedNode) {
      beaconSvg = `
        <g pointer-events="none" aria-hidden="true">
          <circle cx="${selectedNode.x}" cy="${selectedNode.y}" r="16" fill="none" stroke="#ffd166" stroke-width="2" stroke-dasharray="4 3" opacity="0.9"/>
        </g>`;
    }

    // Selected node inspector panel
    const whoLabel = isAllMode ? "los 4 jugadores" : activePlayer.name;
    let detailHtml = "";
    if (!selectedNode) {
      detailHtml = `
        <div class="panel">
          <div class="panel-header" style="margin-bottom:8px">
            <h2 class="panel-title">Inspector de Ruta</h2>
            <span class="route-status-pill open">${escapeHtml(regionCfg.label)}</span>
          </div>
          <p style="margin:0;color:var(--color-muted-foreground);font-size:0.9rem">
            Pasa el mouse o haz clic en cualquier ruta o ciudad del mapa para revisar las capturas de <strong>${escapeHtml(whoLabel)}</strong>.
          </p>
        </div>`;
    } else if (isAllMode) {
      const rows4 = PLAYER_ORDER.map((pid) => {
        const pl = state.players[pid];
        const mons = capturesPerPlayer[pid][selectedNode.id] || [];
        if (mons.length === 0) {
          const failed = isRouteFailed(pid, selectedNode.id);
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--color-slot);padding:9px 12px;border-radius:10px;border:1px solid ${failed ? "rgba(245,158,11,0.45)" : "var(--color-border)"}">
              <div style="display:flex;align-items:center;gap:8px">
                <span style="font-weight:700;color:${pl.accent}">${escapeHtml(pl.name)}</span>
                <span class="route-status-pill ${failed ? "failed" : "open"}">${failed ? "✕ Fallido" : "Disponible"}</span>
              </div>
              <button type="button" class="btn btn-compact" data-action="toggle-failed-route" data-player="${pid}" data-node="${selectedNode.id}" style="min-height:32px;padding:4px 9px;font-size:0.76rem">
                ${failed ? "↩ Devolver a libre" : "✕ Marcar fallido"}
              </button>
            </div>`;
        }
        return mons
          .map((m) => {
            const sp = window.HG_DATA.pokemon[m.speciesId] || { name: "???" };
            const isDead = m.status === "dead";
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--color-slot);padding:9px 12px;border-radius:10px;border:1px solid var(--color-border);flex-wrap:wrap">
                <div style="display:flex;align-items:center;gap:10px">
                  <img class="pixel-sprite ${isDead ? "grave-sprite" : ""}" src="${getStaticSpriteUrl(m.speciesId, m.shiny)}" width="34" height="34" alt="${escapeHtml(sp.name)}">
                  <div>
                    <div style="font-size:0.86rem;font-weight:700"><span style="color:${pl.accent}">${escapeHtml(pl.name)}:</span> ${escapeHtml(cleanNick(m.nickname))} <span style="color:var(--color-muted-foreground);font-weight:500">(${escapeHtml(sp.name)} Nv.${m.level})</span></div>
                    <span class="route-status-pill ${isDead ? "dead" : "alive"}">${isDead ? "Caído (Caja 18)" : m.status === "team" ? "En Equipo" : "En Caja PC"}</span>
                  </div>
                </div>
                <button type="button" class="btn btn-compact" data-action="inspect-mon" data-player="${pid}" data-uid="${escapeHtml(m.uid)}">Ver</button>
              </div>`;
          })
          .join("");
      }).join("");

      detailHtml = `
        <div class="panel">
          <div class="panel-header" style="margin-bottom:10px">
            <h2 class="panel-title">${escapeHtml(selectedNode.name)}</h2>
            <span class="route-status-pill open">Vista 4 Jugadores</span>
          </div>
          <div style="display:grid;gap:7px">${rows4}</div>
        </div>`;
    } else {
      const mons = capturesByNode[selectedNode.id] || [];
      if (mons.length > 0) {
        const cards = mons
          .map((m) => {
            const sp = window.HG_DATA.pokemon[m.speciesId] || { name: "???" };
            const isDead = m.status === "dead";
            const statusText = m.status === "team" ? "En Equipo" : m.status === "box" ? "En Caja PC" : "Caído (Caja 18)";
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--color-slot);padding:12px;border-radius:12px;border:1px solid var(--color-border);flex-wrap:wrap">
                <div style="display:flex;align-items:center;gap:12px">
                  <div class="poke-sprite-wrap ${isDead ? "grave-sprite" : ""}" style="--type-glow:${getPrimaryTypeGlow(m.speciesId)}">
                    <img class="pixel-sprite" src="${getSpriteUrl(m.speciesId, m.shiny)}" onerror="this.onerror=null;this.src='${getStaticSpriteUrl(m.speciesId, m.shiny)}'" width="46" height="46" alt="${escapeHtml(sp.name)}">
                  </div>
                  <div>
                    <div style="font-weight:700;font-size:1rem">${escapeHtml(cleanNick(m.nickname))} <span style="color:var(--color-muted-foreground);font-weight:500">(${escapeHtml(sp.name)})</span></div>
                    <div class="poke-tags" style="margin-top:4px">
                      <span class="lv-tag">Nv.${m.level}</span>
                      <span class="route-status-pill ${isDead ? "dead" : "alive"}">${statusText}</span>
                      ${renderTypeBadges(m.speciesId)}
                    </div>
                  </div>
                </div>
                <button type="button" class="btn btn-compact" data-action="inspect-mon" data-player="${activePlayer.id}" data-uid="${escapeHtml(m.uid)}">Ver ataques</button>
              </div>`;
          })
          .join("");

        detailHtml = `
          <div class="panel">
            <div class="panel-header" style="margin-bottom:10px">
              <h2 class="panel-title">${escapeHtml(selectedNode.name)}</h2>
              <span class="route-status-pill ${mons.every((x) => x.status === "dead") ? "dead" : "alive"}">Ruta usada</span>
            </div>
            <div style="display:grid;gap:8px">${cards}</div>
          </div>`;
      } else {
        const failed = isRouteFailed(activePlayer.id, selectedNode.id);
        detailHtml = `
          <div class="panel">
            <div class="panel-header" style="margin-bottom:8px">
              <h2 class="panel-title">${escapeHtml(selectedNode.name)}</h2>
              <span class="route-status-pill ${failed ? "failed" : "open"}">${failed ? "✕ Encuentro fallido" : "Disponible"}</span>
            </div>
            <p style="margin:0 0 12px;color:var(--color-muted-foreground);font-size:0.9rem">
              ${
                failed
                  ? `<strong>${escapeHtml(activePlayer.name)}</strong> marcó esta ruta como <strong>fallida</strong> (mató o escapó el primer Pokémon; ya no puede capturar aquí).`
                  : `<strong>${escapeHtml(activePlayer.name)}</strong> todavía no registra captura en <strong>${escapeHtml(selectedNode.name)}</strong>.`
              }
            </p>
            <button type="button" class="btn btn-compact ${failed ? "" : "btn-danger"}" data-action="toggle-failed-route" data-player="${activePlayer.id}" data-node="${selectedNode.id}">
              ${failed ? "↩ Devolver a Disponible" : "✕ Marcar encuentro fallido (sin captura)"}
            </button>
          </div>`;
      }
    }

    const isNodeUsed = (node) => {
      if (capturesByNode[node.id] && capturesByNode[node.id].length > 0) return true;
      if (isAllMode) return PLAYER_ORDER.some((pid) => isRouteFailed(pid, node.id));
      return isRouteFailed(activePlayer.id, node.id);
    };

    const caughtNodes = visibleNodes.filter((n) => isNodeUsed(n));
    const openNodes = visibleNodes.filter((n) => !isNodeUsed(n));
    const listToShow = ui.mapListFilter === "open" ? openNodes : caughtNodes;

    const listCardsHtml = listToShow
      .map((node) => {
        const entries = capturesByNode[node.id] || [];
        if (isAllMode) {
          const activePids = PLAYER_ORDER.filter(
            (pid) => entries.some((e) => e.playerId === pid) || isRouteFailed(pid, node.id)
          );
          if (activePids.length === 0) {
            return `
              <button type="button" class="route-capture-card" data-action="select-map-node" data-node="${node.id}">
                <div style="min-width:0;flex:1">
                  <div style="font-weight:700;font-size:0.88rem">${escapeHtml(node.name)}</div>
                  <div style="font-size:0.78rem;color:var(--color-muted-foreground)">Sin captura todavía</div>
                </div>
                <span class="route-status-pill open">Libre</span>
              </button>`;
          }
          const dots = activePids
            .map((pid) => {
              const hasCatch = entries.some((e) => e.playerId === pid);
              return `<span class="player-dot-mini" style="background:${hasCatch ? state.players[pid].accent : "#1e293b"};${hasCatch ? "" : `box-shadow:0 0 0 1.5px ${state.players[pid].accent}`}" title="${escapeHtml(state.players[pid].name)}${hasCatch ? "" : " (fallido)"}"></span>`;
            })
            .join("");
          const names = activePids
            .map((pid) => {
              const hasCatch = entries.some((e) => e.playerId === pid);
              return hasCatch ? state.players[pid].name : `${state.players[pid].name} (✕)`;
            })
            .join(", ");
          return `
            <button type="button" class="route-capture-card" data-action="select-map-node" data-node="${node.id}">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(node.name)}</div>
                <div style="font-size:0.76rem;color:var(--color-muted-foreground);display:flex;align-items:center;gap:5px;margin-top:2px">${dots} <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(names)}</span></div>
              </div>
              <span class="route-status-pill alive">${activePids.length}/4</span>
            </button>`;
        }
        if (entries.length === 0) {
          const failed = isRouteFailed(activePlayer.id, node.id);
          return `
            <button type="button" class="route-capture-card ${failed ? "is-failed" : ""}" data-action="select-map-node" data-node="${node.id}">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:0.88rem">${escapeHtml(node.name)}</div>
                <div style="font-size:0.78rem;color:var(--color-muted-foreground)">${failed ? "Encuentro fallido (sin captura)" : "Sin captura todavía"}</div>
              </div>
              <span class="route-status-pill ${failed ? "failed" : "open"}">${failed ? "✕ Fallida" : "Libre"}</span>
            </button>`;
        }
        const m = entries[0];
        const sp = window.HG_DATA.pokemon[m.speciesId] || { name: "?" };
        const isDead = m.status === "dead";
        return `
          <button type="button" class="route-capture-card ${isDead ? "is-dead" : ""}" data-action="select-map-node" data-node="${node.id}">
            <img class="pixel-sprite ${isDead ? "grave-sprite" : ""}" src="${getStaticSpriteUrl(m.speciesId, m.shiny)}" width="36" height="36" loading="lazy" alt="${escapeHtml(sp.name)}">
            <div style="min-width:0;flex:1">
              <div style="font-weight:700;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(node.name)}</div>
              <div style="font-size:0.78rem;color:var(--color-muted-foreground);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(cleanNick(m.nickname))} · ${escapeHtml(sp.name)} Nv.${m.level}</div>
            </div>
            <span class="route-status-pill ${isDead ? "dead" : "alive"}">${isDead ? "Caído" : "Vivo"}</span>
          </button>`;
      })
      .join("");

    const legendItemsHtml = isAllMode
      ? PLAYER_ORDER.map(
          (pid) =>
            `<span class="legend-item"><span class="legend-swatch" style="background:${state.players[pid].accent}"></span> ${escapeHtml(state.players[pid].name)}</span>`
        ).join("") + `<span class="legend-item"><span class="legend-swatch" style="background:#1e293b;border-color:#fbbf24"></span> ✕ Fallida</span>`
      : `<span class="legend-item"><span class="legend-swatch" style="background:#10b981"></span> Capturada (Vivo)</span>
         <span class="legend-item"><span class="legend-swatch" style="background:#dc2626"></span> Capturada (Caído)</span>
         <span class="legend-item"><span class="legend-swatch" style="background:#f59e0b"></span> Fallida (sin captura)</span>`;

    root.innerHTML = `
      <div class="map-controls-bar">
        <div class="map-player-pills" role="group" aria-label="Seleccionar jugador en el mapa">
          ${playerPillsHtml}
        </div>
        <div class="map-region-pills" role="group" aria-label="Zoom de región">
          ${regionPillsHtml}
        </div>
      </div>

      <section class="map-stage" aria-label="Mapa interactivo de capturas de ${escapeHtml(whoLabel)} en ${escapeHtml(regionCfg.label)}">
        <div class="map-canvas-wrap map-view-${ui.selectedMapRegion}">
          <div class="map-svg-box" id="mapSvgBox">
            <svg class="hg-map-svg" viewBox="${regionCfg.viewBox}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa de ${escapeHtml(regionCfg.label)}">
              <defs>
                <clipPath id="mapRegionClip">
                  <rect x="${regionCfg.viewBox.split(" ")[0]}" y="${regionCfg.viewBox.split(" ")[1]}" width="${regionCfg.viewBox.split(" ")[2]}" height="${regionCfg.viewBox.split(" ")[3]}" />
                </clipPath>
              </defs>
              <g clip-path="url(#mapRegionClip)">
                <image class="map-bg" href="assets/hgss-map.jpg" x="0" y="0" width="${mapData.width}" height="${mapData.height}" />
                ${dividerSvg}
                ${svgNodesHtml}
                ${beaconSvg}
              </g>
            </svg>
            ${gymPinCalloutHtml}
            <div class="map-tooltip" id="mapTooltip" role="tooltip" aria-hidden="true"></div>
          </div>
        </div>
        <div class="map-legend">
          <div class="legend-items">${legendItemsHtml}</div>
          <div><strong class="tabular">${caughtNodes.length}</strong> con captura · <strong class="tabular">${openNodes.length}</strong> libres en ${escapeHtml(regionCfg.label)}</div>
        </div>
      </section>

      <div class="map-detail-strip">
        ${detailHtml}
        <section class="panel" aria-label="Lista de rutas">
          <div class="panel-header" style="margin-bottom:12px">
            <h2 class="panel-title">Registro de Rutas — ${isAllMode ? "Los 4 Jugadores" : escapeHtml(activePlayer.name)}</h2>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-compact ${ui.mapListFilter === "caught" ? "btn-ghost-gold" : ""}" data-action="set-map-filter" data-filter="caught" aria-pressed="${ui.mapListFilter === "caught"}">Usadas (${caughtNodes.length})</button>
              <button type="button" class="btn btn-compact ${ui.mapListFilter === "open" ? "btn-ghost-gold" : ""}" data-action="set-map-filter" data-filter="open" aria-pressed="${ui.mapListFilter === "open"}">Disponibles (${openNodes.length})</button>
            </div>
          </div>
          ${
            listCardsHtml
              ? `<div class="route-cards-grid">${listCardsHtml}</div>`
              : `<div style="padding:18px;text-align:center;color:var(--color-muted-foreground)">No hay rutas en esta categoría.</div>`
          }
        </section>
      </div>
    `;

    bindMapTooltipHandlers(isAllMode, isAllMode ? null : activePlayer.id, capturesByNode, regionCfg);
  }

  function bindMapTooltipHandlers(isAllMode, activePlayerId, capturesByNode, regionCfg) {
    const box = document.getElementById("mapSvgBox");
    const tip = document.getElementById("mapTooltip");
    const mapData = window.HG_MAP_DATA;
    if (!box || !tip || !mapData) return;

    const [vbX, vbY, vbW, vbH] = regionCfg.viewBox.split(" ").map(Number);
    const nodeById = {};
    for (const n of mapData.nodes) nodeById[n.id] = n;

    const showTipForNode = (nodeId) => {
      const node = nodeById[nodeId];
      if (!node) return;
      const entries = capturesByNode[node.id] || [];
      const xPct = Math.max(10, Math.min(90, ((node.x - vbX) / vbW) * 100));
      const yPct = ((node.y - vbY) / vbH) * 100;
      const showBelow = yPct < 24;

      let bodyHtml = "";
      if (isAllMode) {
        const rows = [];
        for (const e of entries) {
          const sp = window.HG_DATA.pokemon[e.mon.speciesId] || { name: "?" };
          const deadTag = e.mon.status === "dead" ? " · RIP" : "";
          rows.push(`<div class="map-tooltip-row"><span class="player-dot-mini" style="background:${e.player.accent}"></span><strong style="color:var(--color-foreground)">${escapeHtml(e.player.name)}:</strong> <span>${escapeHtml(cleanNick(e.mon.nickname))} (${escapeHtml(sp.name)}${deadTag})</span></div>`);
        }
        for (const pid of PLAYER_ORDER) {
          if (!entries.some((e) => e.playerId === pid) && isRouteFailed(pid, node.id)) {
            const pl = state.players[pid];
            rows.push(`<div class="map-tooltip-row"><span class="player-dot-mini" style="background:#1e293b;box-shadow:0 0 0 1.5px ${pl.accent}"></span><strong style="color:var(--color-foreground)">${escapeHtml(pl.name)}:</strong> <span style="color:#fbbf24">✕ Fallido</span></div>`);
          }
        }
        bodyHtml = rows.length
          ? `<div class="map-tooltip-list">${rows.slice(0, 4).join("")}</div>`
          : `<div class="map-tooltip-body"><span>Disponible</span></div>`;
      } else if (entries.length === 0) {
        const failed = activePlayerId && isRouteFailed(activePlayerId, node.id);
        bodyHtml = failed
          ? `<div class="map-tooltip-body"><strong style="color:#fbbf24">✕ Encuentro fallido (sin captura)</strong></div>`
          : `<div class="map-tooltip-body"><span>Disponible</span></div>`;
      } else {
        const m = entries.find((x) => x.status !== "dead") || entries[0];
        const sp = window.HG_DATA.pokemon[m.speciesId] || { name: "?" };
        const isDead = m.status === "dead";
        const extra = entries.length > 1 ? ` +${entries.length - 1}` : "";
        bodyHtml = `
          <div class="map-tooltip-body">
            <img class="pixel-sprite ${isDead ? "grave-sprite" : ""}" src="${getStaticSpriteUrl(m.speciesId, m.shiny)}" width="22" height="22" alt="">
            <span><strong style="color:var(--color-foreground)">${escapeHtml(cleanNick(m.nickname))}</strong> (${escapeHtml(sp.name)} Nv.${m.level}${extra}) · <strong style="color:${isDead ? "#fca5a5" : "#6ee7b7"}">${isDead ? "Caído" : "Vivo"}</strong></span>
          </div>`;
      }

      tip.innerHTML = `<div class="map-tooltip-title">${escapeHtml(node.name)}</div>${bodyHtml}`;
      tip.style.left = `${xPct}%`;
      tip.style.top = `${yPct}%`;
      tip.classList.toggle("below", showBelow);
      tip.classList.add("visible");
      tip.setAttribute("aria-hidden", "false");
    };

    const hideTip = () => {
      tip.classList.remove("visible");
      tip.setAttribute("aria-hidden", "true");
    };

    box.querySelectorAll(".map-node").forEach((el) => {
      el.addEventListener("mouseenter", () => showTipForNode(el.dataset.node));
      el.addEventListener("focus", () => showTipForNode(el.dataset.node));
      el.addEventListener("mouseleave", hideTip);
      el.addEventListener("blur", hideTip);
    });
  }

  /* ============================
     VIEW 3: GYMS GUIDE (SPOILER-FREE + INTERIOR MAPS)
     ============================ */
  function renderGymsView() {
    const root = document.getElementById("viewGyms");
    const gyms = window.HG_GYMS_DATA || [];
    if (!root || !gyms.length) return;

    const regionGyms = gyms.filter((g) => g.region === ui.selectedGymRegion);
    let activeGym = regionGyms.find((g) => g.id === ui.selectedGymId) || regionGyms[0];
    ui.selectedGymId = activeGym.id;

    const regionSwitchHtml = ["johto", "kanto"]
      .map((rk) => {
        const active = ui.selectedGymRegion === rk;
        const label = rk === "johto" ? "Johto (1–8)" : "Kanto (9–16)";
        return `<button type="button" class="region-tab ${active ? "active" : ""}" data-action="select-gym-region" data-region="${rk}" aria-pressed="${active}">${label}</button>`;
      })
      .join("");

    const listHtml = regionGyms
      .map((g) => {
        const active = g.id === activeGym.id;
        const playerDots = PLAYER_ORDER.map((pid) => {
          const pl = state.players[pid];
          const has = (pl.badges || []).includes(g.id);
          return `<span class="player-dot-mini" style="background:${has ? pl.accent : "rgba(255,255,255,0.12)"}" title="${escapeHtml(pl.name)}: ${has ? "Medalla ganada" : "Pendiente"}"></span>`;
        }).join("");
        return `
          <button type="button" class="gym-list-item ${active ? "active" : ""}" data-action="select-gym" data-gym="${g.id}" aria-pressed="${active}">
            <div style="display:flex;align-items:center;gap:10px;min-width:0">
              <span class="gym-badge-thumb" data-badge-gym="${g.id}">${renderBadgeIcon(g.id, g.badge, 26)}</span>
              <div style="min-width:0">
                <div style="font-weight:700;font-size:0.9rem;color:var(--color-foreground)">${escapeHtml(g.leader)} · ${escapeHtml(g.city)}</div>
                <div style="font-size:0.76rem;color:var(--color-muted-foreground)">${escapeHtml(g.badge)} · ${g.trainers} entrenadores</div>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0">
              <span class="lv-tag">Cap ${g.cap}</span>
              <span style="display:inline-flex;gap:3px">${playerDots}</span>
            </div>
          </button>`;
      })
      .join("");

    const groupChecksHtml = PLAYER_ORDER.map((pid) => {
      const pl = state.players[pid];
      const has = (pl.badges || []).includes(activeGym.id);
      return `
        <div class="gym-player-check ${has ? "done" : ""}">
          <span style="color:${pl.accent}">${escapeHtml(pl.name)}</span>
          <span class="route-status-pill ${has ? "alive" : "open"}">${has ? "Ganada" : "Pendiente"}</span>
        </div>`;
    }).join("");

    root.innerHTML = `
      <div class="map-controls-bar">
        <div>
          <h2 class="panel-title" style="font-size:1.12rem">Guía de Gimnasios · Sin Spoilers de Pokémon</h2>
          <div style="font-size:0.84rem;color:var(--color-muted-foreground)">Mapa interior literal, Level Cap y peleas dentro de cada gimnasio (equipos ocultos por Randomlocke).</div>
        </div>
        <div class="map-region-pills" role="group" aria-label="Región de gimnasios">
          ${regionSwitchHtml}
        </div>
      </div>

      <div class="gym-layout">
        <div class="gym-selector-list" role="group" aria-label="Lista de gimnasios">
          ${listHtml}
        </div>

        <article class="panel" aria-label="Ficha de gimnasio de ${escapeHtml(activeGym.leader)}">
          <div class="panel-header" style="margin-bottom:14px">
            <div style="display:flex;align-items:center;gap:12px">
              <div class="trainer-avatar" style="border-color:${activeGym.color}88">
                <img class="pixel-sprite" src="${getTrainerSpriteUrl(activeGym.sprite)}" width="48" height="48" alt="Líder ${escapeHtml(activeGym.leader)}">
              </div>
              <div>
                <h2 class="panel-title" style="font-size:1.15rem;display:flex;align-items:center;gap:8px"><span style="display:inline-flex" data-badge-gym="${activeGym.id}">${renderBadgeIcon(activeGym.id, activeGym.badge, 24)}</span><span>${escapeHtml(activeGym.badge)} · ${escapeHtml(activeGym.leader)}</span></h2>
                <div style="font-size:0.84rem;color:var(--color-muted-foreground)">Gimnasio #${activeGym.num} · ${escapeHtml(activeGym.city)} (${activeGym.region === "johto" ? "Johto" : "Kanto"})</div>
              </div>
            </div>
            <button type="button" class="btn btn-ghost-gold btn-compact" data-action="locate-gym-on-map" data-gym="${activeGym.id}" data-node="${activeGym.mapNodeId}" data-region="${activeGym.region}">
              Ver ubicación en el Mapa
            </button>
          </div>

          <div class="gym-kpi-grid">
            <div class="gym-kpi-card">
              <div class="gym-kpi-label">Level Cap</div>
              <div class="gym-kpi-val" style="color:var(--color-primary-bright)">Nivel ${activeGym.cap}</div>
            </div>
            <div class="gym-kpi-card">
              <div class="gym-kpi-label">Peleas dentro</div>
              <div class="gym-kpi-val" style="font-size:0.92rem;font-family:var(--font-body);font-weight:700">${escapeHtml(activeGym.battlesSummary)}</div>
            </div>
            <div class="gym-kpi-card">
              <div class="gym-kpi-label">Equipos rivales</div>
              <div class="gym-kpi-val" style="font-size:0.92rem;font-family:var(--font-body);font-weight:700;color:var(--color-accent)">Ocultos (Sorpresa)</div>
            </div>
          </div>

          <div style="background:var(--color-slot);border:1px solid var(--color-border);border-radius:10px;padding:10px 12px;margin-bottom:14px;font-size:0.86rem;color:var(--color-muted-foreground)">
            <div><strong style="color:var(--color-foreground)">Puzzle / Diseño:</strong> ${escapeHtml(activeGym.puzzle)}</div>
            <div style="margin-top:4px"><strong style="color:var(--color-foreground)">Nota táctica:</strong> ${escapeHtml(activeGym.avoidableNote)}</div>
          </div>

          <div class="gym-interior-frame">
            <div style="font-size:0.78rem;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:var(--color-muted-foreground)">Mapa interior del gimnasio (HeartGold)</div>
            <img class="gym-interior-img" src="${activeGym.image}" alt="Mapa interior del gimnasio de ${escapeHtml(activeGym.city)} (${escapeHtml(activeGym.leader)})" onerror="this.alt='Mapa interior no disponible todavía';this.style.opacity='0.4'">
          </div>

          <div class="gym-group-badges">
            ${groupChecksHtml}
          </div>
        </article>
      </div>
    `;
  }

  /* ============================
     VIEW 3: CLASSIC INTERACTIVE GEN 4 TYPE CHART
     ============================ */
  function renderTypePillTag(typeKey, extraAttrs) {
    const info = ACCESSIBLE_TYPES[typeKey] || ACCESSIBLE_TYPES.unknown;
    return `<span class="type-dot" ${extraAttrs || ""} style="--type-bg:${info.bg};--type-fg:${info.fg};--type-border:${info.border}">${info.es}</span>`;
  }

  function getMultCssClass(m) {
    if (m === 0) return "m-0";
    if (m >= 4) return "m-4";
    if (m === 2) return "m-2";
    if (m <= 0.25) return "m-025";
    if (m === 0.5) return "m-05";
    return "m-1";
  }

  function renderTypeReadoutHtml(atk, def, defComboTypes) {
    const T = window.HG_TYPES;
    if (!atk || !def) {
      return `
        <div style="font-size:0.84rem;color:var(--color-muted-foreground)">
          Pasa el mouse sobre la tabla para cruzar <strong style="color:var(--color-foreground)">Atacante → Defensor</strong> · Clic en 1 o 2 columnas para ver doble tipo.
        </div>
        <div style="font-size:0.78rem;color:var(--color-muted-foreground)">Gen 4 (HGSS): Acero resiste Fantasma y Siniestro (½)</div>`;
    }

    const mult = def === "__combo__" ? T.getDualMultiplier(atk, defComboTypes) : T.getMultiplier(atk, def);
    const mClass = getMultCssClass(mult);
    const isGen4Special =
      (atk === "ghost" || atk === "dark") &&
      (def === "steel" || (def === "__combo__" && (defComboTypes || []).includes("steel")));
    const defBadge =
      def === "__combo__"
        ? (defComboTypes || []).map((t) => renderTypePillTag(t)).join(" + ")
        : renderTypePillTag(def);

    return `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:0.88rem">
        ${renderTypePillTag(atk)}
        <span style="color:var(--color-muted-foreground);font-weight:700">→</span>
        ${defBadge}
        <span style="color:var(--color-muted-foreground)">=</span>
        <span class="chart-badge ${mClass}">${T.formatMultiplier(mult)}</span>
        <strong style="color:var(--color-foreground)">${T.getMultiplierLabelEs(mult)}</strong>
      </div>
      ${
        isGen4Special
          ? `<span class="types-rule-badge" style="padding:3px 9px;font-size:0.74rem">Regla Gen 4: Acero resiste ${ACCESSIBLE_TYPES[atk].es}</span>`
          : `<span style="font-size:0.75rem;color:var(--color-muted-foreground)">${ui.typesPinnedCell ? "Celda fijada (clic para soltar)" : "Clic para fijar"}</span>`
      }`;
  }

  function renderTypesView() {
    const root = document.getElementById("viewTypes");
    if (!root || !window.HG_TYPES) return;
    const T = window.HG_TYPES;

    const defSel = ui.typesDefSelected || [];
    const atkSel = ui.typesAtkSelected || null;
    const pinned = ui.typesPinnedCell;
    const showComboCol = defSel.length === 2;
    const hasFilter = defSel.length > 0 || Boolean(atkSel) || Boolean(pinned);

    // Optional compact 1-line defense summary ONLY when the user clicks 1 or 2 defending columns
    let selectionStripHtml = "";
    if (defSel.length > 0) {
      const prof = T.computeDefense(defSel);
      const parts = [];
      if (prof.groups.x4.length) {
        parts.push(`<span class="chart-summary-group"><span class="chart-badge m-4">×4</span> ${prof.groups.x4.map((t) => renderTypePillTag(t)).join("")}</span>`);
      }
      if (prof.groups.x2.length) {
        parts.push(`<span class="chart-summary-group"><span class="chart-badge m-2">×2</span> ${prof.groups.x2.map((t) => renderTypePillTag(t)).join("")}</span>`);
      }
      if (prof.groups.x05.length) {
        parts.push(`<span class="chart-summary-group"><span class="chart-badge m-05">×½</span> ${prof.groups.x05.map((t) => renderTypePillTag(t)).join("")}</span>`);
      }
      if (prof.groups.x025.length) {
        parts.push(`<span class="chart-summary-group"><span class="chart-badge m-025">×¼</span> ${prof.groups.x025.map((t) => renderTypePillTag(t)).join("")}</span>`);
      }
      if (prof.groups.x0.length) {
        parts.push(`<span class="chart-summary-group"><span class="chart-badge m-0">×0</span> ${prof.groups.x0.map((t) => renderTypePillTag(t)).join("")}</span>`);
      }
      selectionStripHtml = `
        <div class="chart-selection-strip">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <strong style="font-size:0.8rem;color:var(--color-muted-foreground);text-transform:uppercase">Defendiendo:</strong>
            ${defSel.map((t) => renderTypePillTag(t)).join(`<span style="color:var(--color-muted-foreground)">+</span>`)}
            ${prof.groups.x4.length === 0 && prof.groups.x2.length === 0 ? `<span class="route-status-pill alive">Sin debilidades en Gen 4</span>` : ""}
          </div>
          <div class="chart-summary-groups">${parts.join("")}</div>
        </div>`;
    }

    const matrixHeadCols = T.TYPE_ORDER.map((def) => {
      const info = ACCESSIBLE_TYPES[def];
      const isSelected = defSel.includes(def);
      return `
        <th scope="col" class="${isSelected ? "is-selected-col" : ""}" data-col="${def}">
          <button type="button" class="type-axis-btn ${isSelected ? "is-selected" : ""}"
                  data-action="type-matrix-col" data-type="${def}" title="Defensor: ${info.es} (clic para filtrar o combinar 2 tipos)"
                  style="--type-bg:${info.bg};--type-fg:${info.fg};--type-border:${info.border}">
            ${T.TYPE_SHORT[def]}
          </button>
        </th>`;
    }).join("");

    const matrixRowsHtml = T.TYPE_ORDER.map((atk) => {
      const info = ACCESSIBLE_TYPES[atk];
      const isRowSel = atkSel === atk;

      let comboCell = "";
      if (showComboCol) {
        const cm = T.getDualMultiplier(atk, defSel);
        const isPin = pinned && pinned.atk === atk && pinned.def === "__combo__";
        comboCell = `<td class="type-cell is-combo-col ${getMultCssClass(cm)} ${isPin ? "is-pinned" : ""}" data-atk="${atk}" data-def="__combo__" title="${info.es} vs ${defSel.map((x) => ACCESSIBLE_TYPES[x].es).join("/")}: ${T.formatMultiplier(cm)}">${T.formatShortMultiplier(cm)}</td>`;
      }

      const cells = T.TYPE_ORDER.map((def) => {
        const m = T.getMultiplier(atk, def);
        const isColSel = defSel.includes(def);
        const isPin = pinned && pinned.atk === atk && pinned.def === def;
        return `<td class="type-cell ${getMultCssClass(m)} ${isColSel ? "is-selected-col" : ""} ${isRowSel ? "is-selected-row" : ""} ${isPin ? "is-pinned" : ""}" data-atk="${atk}" data-def="${def}" title="${info.es} → ${ACCESSIBLE_TYPES[def].es}: ${T.formatMultiplier(m)}">${T.formatShortMultiplier(m)}</td>`;
      }).join("");

      return `
        <tr data-row="${atk}">
          <th scope="row" class="type-matrix-rowhead">
            <button type="button" class="type-axis-btn ${isRowSel ? "is-selected" : ""}"
                    data-action="type-matrix-row" data-type="${atk}" title="Atacante: ${info.es} (clic para resaltar fila)"
                    style="--type-bg:${info.bg};--type-fg:${info.fg};--type-border:${info.border}">
              ${info.es}
            </button>
          </th>
          ${comboCell}
          ${cells}
        </tr>`;
    }).join("");

    root.innerHTML = `
      <section class="panel" aria-label="Tabla de tipos clásica Generación 4 HeartGold">
        <div class="panel-header" style="margin-bottom:10px">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <h2 class="panel-title" style="font-size:1.1rem">Tabla de Tipos · HeartGold (Gen 4)</h2>
            <span class="types-rule-badge">17 Tipos · Sin Hada</span>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;font-size:0.78rem;align-items:center">
            <span class="chart-badge m-2">2</span><span style="color:var(--color-muted-foreground)">Súper eficaz</span>
            <span class="chart-badge m-05">½</span><span style="color:var(--color-muted-foreground)">Poco eficaz</span>
            <span class="chart-badge m-0">0</span><span style="color:var(--color-muted-foreground)">Inmune</span>
            ${hasFilter ? `<button type="button" class="btn btn-compact" data-action="type-clear-all">Limpiar</button>` : ""}
          </div>
        </div>

        <div class="type-matrix-readout" id="typeMatrixReadout">
          ${renderTypeReadoutHtml(pinned ? pinned.atk : null, pinned ? pinned.def : null, defSel)}
        </div>

        ${selectionStripHtml}

        <div class="type-matrix-scroll">
          <table class="type-matrix-table" id="typeMatrixTable">
            <thead>
              <tr>
                <th scope="col" class="type-matrix-corner">ATQ ↓ / DEF →</th>
                ${showComboCol ? `<th scope="col" class="type-matrix-combo-head" data-col="__combo__" title="Daño combinado de los 2 tipos elegidos">COMBO</th>` : ""}
                ${matrixHeadCols}
              </tr>
            </thead>
            <tbody>
              ${matrixRowsHtml}
            </tbody>
          </table>
        </div>
      </section>
    `;

    // Smooth crosshair hover + click pin on the 17x17 chart
    const table = document.getElementById("typeMatrixTable");
    const readout = document.getElementById("typeMatrixReadout");
    if (table && readout) {
      let lastRow = null;
      let lastCol = null;
      let lastCell = null;

      const clearHover = () => {
        if (lastCell) lastCell.classList.remove("is-cell-hover");
        if (lastRow) {
          table.querySelectorAll(`tr[data-row="${lastRow}"] .type-cell`).forEach((c) => c.classList.remove("is-row-hover"));
        }
        if (lastCol) {
          table.querySelectorAll(`.type-cell[data-def="${lastCol}"]`).forEach((c) => c.classList.remove("is-col-hover"));
        }
        lastRow = null;
        lastCol = null;
        lastCell = null;
      };

      table.addEventListener("mouseover", (e) => {
        const cell = e.target.closest(".type-cell");
        if (!cell) return;
        const atk = cell.dataset.atk;
        const def = cell.dataset.def;
        if (cell === lastCell) return;
        clearHover();
        lastCell = cell;
        lastRow = atk;
        lastCol = def;
        cell.classList.add("is-cell-hover");
        table.querySelectorAll(`tr[data-row="${atk}"] .type-cell`).forEach((c) => c.classList.add("is-row-hover"));
        table.querySelectorAll(`.type-cell[data-def="${def}"]`).forEach((c) => c.classList.add("is-col-hover"));
        readout.innerHTML = renderTypeReadoutHtml(atk, def, defSel);
      });

      table.addEventListener("mouseleave", () => {
        clearHover();
        const pin = ui.typesPinnedCell;
        readout.innerHTML = renderTypeReadoutHtml(pin ? pin.atk : null, pin ? pin.def : null, defSel);
      });

      table.addEventListener("click", (e) => {
        const cell = e.target.closest(".type-cell");
        if (!cell) return;
        const atk = cell.dataset.atk;
        const def = cell.dataset.def;
        if (ui.typesPinnedCell && ui.typesPinnedCell.atk === atk && ui.typesPinnedCell.def === def) {
          ui.typesPinnedCell = null;
        } else {
          ui.typesPinnedCell = { atk, def };
        }
        table.querySelectorAll(".type-cell.is-pinned").forEach((c) => c.classList.remove("is-pinned"));
        if (ui.typesPinnedCell) cell.classList.add("is-pinned");
        readout.innerHTML = renderTypeReadoutHtml(
          ui.typesPinnedCell ? ui.typesPinnedCell.atk : atk,
          ui.typesPinnedCell ? ui.typesPinnedCell.def : def,
          defSel
        );
      });
    }
  }

  /* ============================
     VIEW 4: POST-GYM PVP BRACKET
     ============================ */
  const BRACKET_STAGE_LABELS = {
    semi1: "Semifinal 1",
    semi2: "Semifinal 2",
    final: "Gran Final",
    third: "3er Lugar",
  };

  function getBracketForGym(gymId) {
    const list = (state.matches || []).filter((m) => m.milestoneId === gymId);
    const semi1 = list.find((m) => m.stage === "semi1") || null;
    const semi2 = list.find((m) => m.stage === "semi2") || null;
    const finalM = list.find((m) => m.stage === "final") || null;
    const thirdM = list.find((m) => m.stage === "third") || null;
    const extras = list.filter((m) => !["semi1", "semi2", "final", "third"].includes(m.stage));
    return { semi1, semi2, final: finalM, third: thirdM, extras, hasBracket: Boolean(semi1 || semi2 || finalM || thirdM) };
  }

  function createOrResetBracket(gymId, pairs) {
    const now = Date.now();
    const ids = [`b_${gymId}_semi1`, `b_${gymId}_semi2`, `b_${gymId}_final`, `b_${gymId}_third`];
    // Remove deleted tombstones for these deterministic bracket IDs so recreation syncs cleanly
    state.deletedIds = (state.deletedIds || []).filter((id) => !ids.includes(id));
    state.matches = (state.matches || []).filter((m) => !(m.milestoneId === gymId && ["semi1", "semi2", "final", "third"].includes(m.stage)));

    const [[a1, a2], [b1, b2]] = pairs;
    state.matches.push(
      { id: ids[0], milestoneId: gymId, stage: "semi1", p1: a1, p2: a2, score1: null, score2: null, winner: null, createdAt: now + 1, updatedAt: now + 1 },
      { id: ids[1], milestoneId: gymId, stage: "semi2", p1: b1, p2: b2, score1: null, score2: null, winner: null, createdAt: now + 2, updatedAt: now + 2 },
      { id: ids[2], milestoneId: gymId, stage: "final", p1: null, p2: null, score1: null, score2: null, winner: null, createdAt: now + 3, updatedAt: now + 3 },
      { id: ids[3], milestoneId: gymId, stage: "third", p1: null, p2: null, score1: null, score2: null, winner: null, createdAt: now + 4, updatedAt: now + 4 }
    );
  }

  function syncBracketFinals(gymId) {
    const b = getBracketForGym(gymId);
    if (!b.semi1 || !b.semi2) return;
    const now = Date.now();

    const w1 = b.semi1.winner || null;
    const l1 = w1 ? (w1 === b.semi1.p1 ? b.semi1.p2 : b.semi1.p1) : null;
    const w2 = b.semi2.winner || null;
    const l2 = w2 ? (w2 === b.semi2.p1 ? b.semi2.p2 : b.semi2.p1) : null;

    if (b.final) {
      const changed = b.final.p1 !== w1 || b.final.p2 !== w2;
      if (changed) {
        b.final.p1 = w1;
        b.final.p2 = w2;
        b.final.score1 = null;
        b.final.score2 = null;
        b.final.winner = null;
        b.final.updatedAt = now + 1;
      }
    }
    if (b.third) {
      const changed = b.third.p1 !== l1 || b.third.p2 !== l2;
      if (changed) {
        b.third.p1 = l1;
        b.third.p2 = l2;
        b.third.score1 = null;
        b.third.score2 = null;
        b.third.winner = null;
        b.third.updatedAt = now + 2;
      }
    }
  }

  function renderBracketSlotHtml(pid, score, isWinner, isLoser, placeholder) {
    if (!pid || !state.players[pid]) {
      return `
        <div class="bracket-slot is-tbd">
          <div class="bracket-slot-player"><span>${escapeHtml(placeholder)}</span></div>
          <span class="bracket-slot-score">—</span>
        </div>`;
    }
    const pl = state.players[pid];
    const cls = isWinner ? "is-winner" : isLoser ? "is-loser" : "";
    return `
      <div class="bracket-slot ${cls}" style="--slot-accent:${pl.accent}">
        <div class="bracket-slot-player">
          <img class="pixel-sprite" src="${getTrainerSpriteUrl(pl.avatar)}" width="28" height="28" alt="">
          <span>${escapeHtml(pl.name)}</span>
        </div>
        <span class="bracket-slot-score tabular">${score !== null && score !== undefined ? score : "—"}</span>
      </div>`;
  }

  function getEffectiveBracketPlayers(b) {
    const w1 = b.semi1 && b.semi1.winner ? b.semi1.winner : null;
    const l1 = w1 ? (w1 === b.semi1.p1 ? b.semi1.p2 : b.semi1.p1) : null;
    const w2 = b.semi2 && b.semi2.winner ? b.semi2.winner : null;
    const l2 = w2 ? (w2 === b.semi2.p1 ? b.semi2.p2 : b.semi2.p1) : null;

    return {
      finalP1: (b.final && b.final.p1) || w1 || null,
      finalP2: (b.final && b.final.p2) || w2 || null,
      thirdP1: (b.third && b.third.p1) || l1 || null,
      thirdP2: (b.third && b.third.p2) || l2 || null,
    };
  }

  function renderBracketMatchCard(match, stageKey, placeholder1, placeholder2, effP1, effP2) {
    if (!match) return "";
    const p1 = effP1 !== undefined ? effP1 : match.p1;
    const p2 = effP2 !== undefined ? effP2 : match.p2;
    const done = Boolean(match.winner);
    const ready = Boolean(p1 && p2);
    const stageCls = stageKey === "final" ? "is-final" : stageKey === "third" ? "is-third" : "";
    const pillCls = stageKey === "final" ? "final" : stageKey === "third" ? "third" : "";
    const stageLabel =
      stageKey === "final"
        ? "Gran Final · 1° y 2°"
        : stageKey === "third"
        ? "3er Lugar · 3° y 4°"
        : BRACKET_STAGE_LABELS[stageKey] || stageKey;

    const btnText = done ? "Editar" : ready ? "Anotar resultado" : "Elegir cruce";
    const btnCls = !done && ready ? "btn-gold" : "";

    const deleteBtn =
      stageKey === "third"
        ? `<button type="button" class="btn btn-icon-only" style="min-width:30px;min-height:30px;padding:4px" data-action="delete-match" data-id="${escapeHtml(match.id)}" title="Omitir partido de 3er lugar en esta ronda" aria-label="Omitir partido de 3er lugar">${ICONS.trash}</button>`
        : "";

    return `
      <div class="bracket-match ${stageCls} ${done ? "is-done" : ""}">
        <div class="bracket-match-top">
          <span class="bracket-stage-pill ${pillCls}">${stageLabel}</span>
          <div style="display:flex;align-items:center;gap:6px">
            <button type="button" class="btn ${btnCls} btn-compact" data-action="edit-match" data-id="${escapeHtml(match.id)}">
              ${btnText}
            </button>
            ${deleteBtn}
          </div>
        </div>
        <div class="bracket-slots">
          ${renderBracketSlotHtml(p1, match.score1, done && match.winner === p1, done && match.winner !== p1, placeholder1)}
          ${renderBracketSlotHtml(p2, match.score2, done && match.winner === p2, done && match.winner !== p2, placeholder2)}
        </div>
      </div>`;
  }

  function renderPvpView() {
    const root = document.getElementById("viewPvp");
    if (!root) return;

    const gym = JOHTO_GYMS.find((g) => g.id === ui.selectedPvpGym) || JOHTO_GYMS[0];
    const gymOpts = JOHTO_GYMS.map(
      (g) => `<option value="${g.id}" ${g.id === gym.id ? "selected" : ""}>Medalla ${g.num}: Post-${g.leader} (Cap Nv.${g.cap})</option>`
    ).join("");

    const b = getBracketForGym(gym.id);

    let bracketHtml = "";
    if (b.hasBracket) {
      const eff = getEffectiveBracketPlayers(b);
      const champId = b.final && b.final.winner ? b.final.winner : null;
      const runnerId = champId ? (champId === eff.finalP1 ? eff.finalP2 : eff.finalP1) : null;
      const thirdId = b.third && b.third.winner ? b.third.winner : null;

      let podiumHtml = "";
      if (champId || thirdId) {
        const makePodiumCard = (rankNum, cls, pid, subtitle) => {
          if (!pid || !state.players[pid]) {
            return `
              <div class="podium-item ${cls}">
                <span class="podium-rank">${rankNum}°</span>
                <div>
                  <div style="font-weight:700;font-size:0.86rem;color:var(--color-muted-foreground)">Por definir</div>
                  <div style="font-size:0.74rem;color:var(--color-muted-foreground)">${subtitle}</div>
                </div>
              </div>`;
          }
          const pl = state.players[pid];
          return `
            <div class="podium-item ${cls}">
              <span class="podium-rank">${rankNum}°</span>
              <img class="pixel-sprite" src="${getTrainerSpriteUrl(pl.avatar)}" width="30" height="30" alt="">
              <div style="min-width:0">
                <div style="font-weight:700;font-size:0.9rem;color:${pl.accent};overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(pl.name)}</div>
                <div style="font-size:0.74rem;color:var(--color-muted-foreground)">${subtitle}</div>
              </div>
            </div>`;
        };
        const hasThird = Boolean(b.third);
        podiumHtml = `
          <div class="pvp-podium ${hasThird ? "" : "two-col"}" aria-label="Podio Post-${escapeHtml(gym.leader)}">
            ${makePodiumCard(1, "first", champId, `Campeón Post-${gym.leader}`)}
            ${makePodiumCard(2, "second", runnerId, "Subcampeón")}
            ${hasThird ? makePodiumCard(3, "third", thirdId, "Tercer Lugar") : ""}
          </div>`;
      }

      const thirdSectionHtml = b.third
        ? `<div class="bracket-third-divider"><span>Perdedores de Semis</span></div>
           ${renderBracketMatchCard(b.third, "third", "Perdedor Semifinal 1", "Perdedor Semifinal 2", eff.thirdP1, eff.thirdP2)}`
        : `<div style="display:flex;justify-content:center;margin-top:-4px">
             <button type="button" class="btn btn-compact" style="font-size:0.74rem;opacity:0.78" data-action="add-third-place">
               ${ICONS.plus}
               <span>Agregar partido de 3er Lugar</span>
             </button>
           </div>`;

      bracketHtml = `
        <div class="bracket-arena">
          <div class="bracket-wing">
            <div class="bracket-col-head"><span>Llave Izquierda</span><span>Bo1</span></div>
            ${renderBracketMatchCard(b.semi1, "semi1", "Jugador 1", "Jugador 2")}
          </div>

          <div class="bracket-arm" aria-hidden="true">
            <svg class="bracket-arm-svg" viewBox="0 0 36 24" fill="none">
              <path d="M0 12 H32" stroke="rgba(245,185,66,0.55)" stroke-width="2.2" stroke-linecap="round"/>
              <path d="M27 7 L34 12 L27 17" stroke="#f5b942" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>

          <div class="bracket-center-col">
            <div class="bracket-col-head"><span>Campeonato · Post-${escapeHtml(gym.leader)}</span><span>Ganadores</span></div>
            ${renderBracketMatchCard(b.final, "final", "Ganador Semifinal 1", "Ganador Semifinal 2", eff.finalP1, eff.finalP2)}
            ${thirdSectionHtml}
          </div>

          <div class="bracket-arm" aria-hidden="true">
            <svg class="bracket-arm-svg" viewBox="0 0 36 24" fill="none">
              <path d="M36 12 H4" stroke="rgba(245,185,66,0.55)" stroke-width="2.2" stroke-linecap="round"/>
              <path d="M9 7 L2 12 L9 17" stroke="#f5b942" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>

          <div class="bracket-wing">
            <div class="bracket-col-head"><span>Llave Derecha</span><span>Bo1</span></div>
            ${renderBracketMatchCard(b.semi2, "semi2", "Jugador 3", "Jugador 4")}
          </div>
        </div>
        ${podiumHtml}`;
    } else {
      bracketHtml = `
        <div style="padding:26px 16px;text-align:center;color:var(--color-muted-foreground)">
          <div style="margin-bottom:12px">Todavía no hay llave creada para <strong style="color:var(--color-foreground)">Post-${escapeHtml(gym.leader)}</strong>.</div>
          <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-gold btn-compact" data-action="shuffle-bracket">
              ${ICONS.swords}
              <span>Sortear Semifinales</span>
            </button>
            <button type="button" class="btn btn-compact" data-action="create-empty-bracket">
              ${ICONS.plus}
              <span>Armar Cruces Manual</span>
            </button>
          </div>
        </div>`;
    }

    const extrasHtml = b.extras
      .map((m) => {
        const p1 = state.players[m.p1] || { name: m.p1, avatar: "ethan" };
        const p2 = state.players[m.p2] || { name: m.p2, avatar: "silver" };
        const done = Boolean(m.winner);
        return `
          <div class="match-card ${done ? "completed" : ""}">
            <div class="match-versus">
              <div class="match-side ${m.winner === m.p1 ? "winner" : ""}">
                <img class="pixel-sprite" src="${getTrainerSpriteUrl(p1.avatar)}" width="34" height="34" alt="">
                <span>${escapeHtml(p1.name)}</span>
              </div>
              <div class="match-score">${done ? `${m.score1} - ${m.score2}` : "VS"}</div>
              <div class="match-side right ${m.winner === m.p2 ? "winner" : ""}">
                <span>${escapeHtml(p2.name)}</span>
                <img class="pixel-sprite" src="${getTrainerSpriteUrl(p2.avatar)}" width="34" height="34" alt="">
              </div>
            </div>
            <div style="display:flex;gap:8px">
              <button type="button" class="btn ${done ? "" : "btn-gold"} btn-compact" style="flex:1" data-action="edit-match" data-id="${escapeHtml(m.id)}">
                ${done ? "Editar marcador" : "Anotar resultado"}
              </button>
              <button type="button" class="btn btn-danger btn-icon-only" data-action="delete-match" data-id="${escapeHtml(m.id)}" aria-label="Eliminar pelea ${escapeHtml(p1.name)} contra ${escapeHtml(p2.name)}">
                ${ICONS.trash}
              </button>
            </div>
          </div>`;
      })
      .join("");

    const pvp = computePvpStats();
    const rows = pvp.sorted
      .map((r, i) => {
        const pl = state.players[r.playerId];
        return `
          <tr>
            <td><strong>#${i + 1}</strong></td>
            <td><strong style="color:${pl.accent}">${escapeHtml(pl.name)}</strong></td>
            <td>${r.played}</td>
            <td>${r.wins} - ${r.losses}</td>
            <td>${r.titles > 0 ? `<strong style="color:var(--color-primary-bright)">${r.titles}</strong>` : "0"}</td>
            <td>${r.diff >= 0 ? `+${r.diff}` : r.diff}</td>
            <td><strong style="color:var(--color-primary-bright)">${r.points} pts</strong></td>
          </tr>`;
      })
      .join("");

    root.innerHTML = `
      <section class="panel" style="margin-bottom:20px" aria-labelledby="pvpRoundHeading">
        <div class="panel-header">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            ${gym.id !== "johto_league" ? `<span class="pvp-header-badge" data-badge-gym="${gym.id}">${renderBadgeIcon(gym.id, `Medalla ${gym.badge}`, 24)}</span>` : ""}
            <h2 class="panel-title" id="pvpRoundHeading">${ICONS.swords} <span>Torneo Post-Gimnasio</span></h2>
            <span class="pvp-bonus-life-pill" title="Cada 1° lugar en la Gran Final suma +1 vida automáticamente">1° lugar = +1 vida</span>
            <label for="pvpGymSelect" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Seleccionar ronda de gimnasio</label>
            <select id="pvpGymSelect" class="select-input">${gymOpts}</select>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-ghost-gold btn-compact" data-action="shuffle-bracket">
              ${ICONS.refresh}
              <span>${b.hasBracket ? "Re-sortear Semis" : "Sortear Semis"}</span>
            </button>
            <button type="button" class="btn btn-compact" data-action="new-match">
              ${ICONS.plus}
              <span>Pelea Extra</span>
            </button>
          </div>
        </div>
        ${bracketHtml}
        ${
          extrasHtml
            ? `<div style="margin-top:18px;padding-top:16px;border-top:1px solid var(--color-border)">
                 <div style="font-size:0.74rem;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--color-muted-foreground);margin-bottom:10px">Peleas Extra</div>
                 <div class="matches-grid">${extrasHtml}</div>
               </div>`
            : ""
        }
      </section>

      <section class="panel" aria-labelledby="pvpTableHeading">
        <div class="panel-header">
          <h2 class="panel-title" id="pvpTableHeading">${ICONS.trophy} <span>Tabla General PvP</span></h2>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Jugador</th>
                <th scope="col">PJ</th>
                <th scope="col">G - P</th>
                <th scope="col">Títulos</th>
                <th scope="col">Dif. Pokes</th>
                <th scope="col">Puntos</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>
    `;

    const sel = document.getElementById("pvpGymSelect");
    if (sel) {
      sel.addEventListener("change", (e) => {
        ui.selectedPvpGym = e.target.value;
        renderPvpView();
      });
    }
  }

  function renderEvolutionSection(speciesId, shiny) {
    const evoMap = window.HG_EVOLUTIONS;
    const d = window.HG_DATA;
    const evo = evoMap && evoMap[String(speciesId)];
    if (!evo) return "";

    const stageLabel =
      evo.total === 1
        ? "Etapa única"
        : evo.stage === evo.total
        ? `Etapa final (${evo.stage} de ${evo.total})`
        : `Etapa ${evo.stage} de ${evo.total}`;

    const stageBadgeClass = evo.total === 1 || evo.stage === evo.total ? "alive" : "open";

    // Build compact visual chain only when branches are small enough to display horizontally
    const maxBranch = Math.max(...(evo.stages || []).map((st) => st.length), 1);
    let chainHtml = "";
    if (evo.total > 1 && maxBranch <= 3) {
      chainHtml = `
        <div class="evo-chain-strip" aria-label="Línea evolutiva">
          ${evo.stages
            .map((stageIds, idx) => {
              const colHtml = stageIds
                .map((sid) => {
                  const sp = d.pokemon[sid] || { name: `#${sid}` };
                  const isCur = sid === speciesId;
                  return `
                    <span class="evo-chain-node ${isCur ? "current" : ""}" title="${escapeHtml(sp.name)}">
                      <img class="pixel-sprite" src="${getStaticSpriteUrl(sid, isCur && shiny)}" width="28" height="28" alt="${escapeHtml(sp.name)}">
                      <span>${escapeHtml(sp.name)}</span>
                    </span>`;
                })
                .join("");
              return `${idx > 0 ? `<span class="evo-arrow" aria-hidden="true">→</span>` : ""}<div class="evo-stage-col">${colHtml}</div>`;
            })
            .join("")}
        </div>`;
    }

    let nextHtml = "";
    if (evo.next && evo.next.length > 0) {
      const items = evo.next
        .map((n) => {
          const targetSp = d.pokemon[n.to] || { name: `#${n.to}` };
          return `
            <div class="evo-req-row">
              <span class="evo-req-target">
                <img class="pixel-sprite" src="${getStaticSpriteUrl(n.to, false)}" width="26" height="26" alt="${escapeHtml(targetSp.name)}">
                <span>Evoluciona a <strong>${escapeHtml(targetSp.name)}</strong></span>
              </span>
              <span class="evo-req-pill">${escapeHtml(n.req)}</span>
            </div>`;
        })
        .join("");
      nextHtml = `<div class="evo-req-list">${items}</div>`;
    } else {
      nextHtml = `<div class="evo-final-note">${
        evo.total === 1
          ? "Este Pokémon no tiene evoluciones en HeartGold (Gen 4)."
          : "Ya está en su etapa evolutiva máxima."
      }</div>`;
    }

    return `
      <div class="evo-box">
        <div class="evo-box-head">
          <span class="evo-box-title">EVOLUCIÓN</span>
          <span class="route-status-pill ${stageBadgeClass}">${stageLabel}</span>
        </div>
        ${chainHtml}
        ${nextHtml}
      </div>`;
  }

  function openInspectModal(playerId, uid, openerEl) {
    const p = state.players[playerId];
    const mon = p && (p.pokemon || []).find((m) => m.uid === uid);
    if (!mon) return;

    if (mon.isEgg) {
      const cycles = typeof mon.eggCycles === "number" ? mon.eggCycles : null;
      const steps = cycles !== null ? Math.max(0, cycles * 255) : null;
      const halfSteps = steps !== null ? Math.round(steps / 2) : null;
      document.getElementById("inspectTitle").textContent = `Huevo Pokémon (${p.name})`;
      document.getElementById("inspectBody").innerHTML = `
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px">
          <div class="poke-sprite-wrap" style="width:64px;height:64px;--type-glow:rgba(253,230,138,0.34)">
            <img class="pixel-sprite" src="assets/egg.png?v=2" width="54" height="54" alt="Huevo Pokémon">
          </div>
          <div>
            <div style="font-size:1.08rem;font-weight:700">Huevo Misterioso</div>
            <div style="font-size:0.84rem;color:var(--color-muted-foreground);margin-top:3px">Especie oculta hasta que nazca (sin spoilers)</div>
          </div>
        </div>
        <div class="evo-box" style="margin-bottom:14px">
          <div class="evo-box-head">
            <span class="evo-box-title">ESTADO DEL HUEVO</span>
            ${cycles !== null ? `<span class="route-status-pill ${cycles <= 5 ? "alive" : "open"}">${cycles} ciclo${cycles === 1 ? "" : "s"}</span>` : ""}
          </div>
          <div style="font-size:0.9rem;color:var(--color-foreground);font-style:italic;margin-bottom:8px">“${escapeHtml(getEggStatusPhrase(cycles))}”</div>
          ${
            steps !== null
              ? `<div style="font-size:0.84rem;color:var(--color-muted-foreground);display:grid;gap:4px">
                   <div><strong style="color:var(--color-foreground)">Pasos estimados:</strong> ~${steps.toLocaleString("es-CL")} pasos</div>
                   <div><strong style="color:var(--color-foreground)">Con Cuerpo Llama / Escudo Magma:</strong> ~${halfSteps.toLocaleString("es-CL")} pasos</div>
                 </div>`
              : ""
          }
        </div>
        <div style="font-size:0.86rem;color:var(--color-muted-foreground)">
          ${mon.route ? `<div><strong style="color:var(--color-foreground)">Recibido en:</strong> ${escapeHtml(mon.route)}</div>` : ""}
        </div>
      `;
      openModal("inspectModal", openerEl);
      return;
    }

    const d = window.HG_DATA;
    const sp = d.pokemon[mon.speciesId] || { name: "???" };
    const item = (mon.itemId && d.itemsEs[mon.itemId]) || "Ninguno";
    const nature = typeof mon.natureId === "number" ? d.naturesEs[mon.natureId] : "—";
    const movesHtml = (mon.moves || [])
      .map((m) => {
        const mid = typeof m === "number" ? m : null;
        const mName = mid !== null ? (d.movesEs[mid] || `#${mid}`) : String(m);
        const mv = mid !== null && window.HG_MOVES ? window.HG_MOVES[String(mid)] : null;
        const typeColor = mv && d.typesInfo && d.typesInfo[mv.t] ? d.typesInfo[mv.t].color : "#94a3b8";
        if (mid !== null && mv) {
          return `<button type="button" class="move-chip" data-move-id="${mid}" style="--move-accent:${typeColor}" aria-label="${escapeHtml(mName)}: ${escapeHtml(mv.d)}"><span class="move-type-dot" aria-hidden="true"></span><span class="move-chip-name">${escapeHtml(mName)}</span></button>`;
        }
        return `<span class="move-chip"><span class="move-chip-name">${escapeHtml(mName)}</span></span>`;
      })
      .join("");

    document.getElementById("inspectTitle").textContent = `${cleanNick(mon.nickname)} (${p.name})`;
    document.getElementById("inspectBody").innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px">
        <div class="poke-sprite-wrap" style="width:64px;height:64px;--type-glow:${getPrimaryTypeGlow(mon.speciesId)}">
          <img class="pixel-sprite" src="${getSpriteUrl(mon.speciesId, mon.shiny)}" onerror="this.onerror=null;this.src='${getStaticSpriteUrl(mon.speciesId, mon.shiny)}'" width="56" height="56" alt="${escapeHtml(sp.name)}">
        </div>
        <div>
          <div style="font-size:1.08rem;font-weight:700" class="tabular">#${mon.speciesId} ${escapeHtml(sp.name)} · Nv.${mon.level}</div>
          <div class="poke-tags" style="margin-top:6px">${renderTypeBadges(mon.speciesId)}</div>
        </div>
      </div>
      <div style="font-size:0.9rem;color:var(--color-muted-foreground);display:grid;gap:6px;margin-bottom:14px">
        ${mon.route ? `<div><strong style="color:var(--color-foreground)">Capturado en:</strong> ${escapeHtml(mon.route)}</div>` : ""}
        <div><strong style="color:var(--color-foreground)">Objeto:</strong> ${escapeHtml(item)}</div>
        <div><strong style="color:var(--color-foreground)">Naturaleza:</strong> ${escapeHtml(nature)}</div>
      </div>
      ${renderEvolutionSection(mon.speciesId, mon.shiny)}
      <div style="font-size:0.78rem;font-weight:700;letter-spacing:0.05em;color:var(--color-muted-foreground);margin-bottom:8px">MOVIMIENTOS</div>
      <div class="moves-mini">${movesHtml || `<span class="move-chip">—</span>`}</div>
    `;
    openModal("inspectModal", openerEl);
  }

  function openMatchModal(matchId, openerEl) {
    const existing = matchId ? (state.matches || []).find((m) => m.id === matchId) : null;
    ui.editingMatchId = existing ? existing.id : null;
    const gymId = existing ? existing.milestoneId : ui.selectedPvpGym;
    const gym = JOHTO_GYMS.find((g) => g.id === gymId);
    const titleEl = document.getElementById("matchModalTitle");
    if (titleEl) {
      const stageTxt = existing && existing.stage && BRACKET_STAGE_LABELS[existing.stage]
        ? `${BRACKET_STAGE_LABELS[existing.stage]}${gym ? ` · Post-${gym.leader}` : ""}`
        : `Resultado Pelea${gym ? ` · Post-${gym.leader}` : ""}`;
      titleEl.textContent = stageTxt;
    }
    document.getElementById("matchMilestoneId").value = gymId;

    const errBox = document.getElementById("matchFormError");
    errBox.hidden = true;
    errBox.textContent = "";

    const opts = PLAYER_ORDER.map(
      (pid) => `<option value="${pid}">${escapeHtml(state.players[pid].name)}</option>`
    ).join("");
    const p1 = document.getElementById("matchP1");
    const p2 = document.getElementById("matchP2");
    p1.innerHTML = opts;
    p2.innerHTML = opts;

    let defP1 = existing && existing.p1 ? existing.p1 : null;
    let defP2 = existing && existing.p2 ? existing.p2 : null;
    if (existing && (existing.stage === "final" || existing.stage === "third")) {
      const b = getBracketForGym(gymId);
      const eff = getEffectiveBracketPlayers(b);
      if (existing.stage === "final") {
        defP1 = defP1 || eff.finalP1;
        defP2 = defP2 || eff.finalP2;
      } else {
        defP1 = defP1 || eff.thirdP1;
        defP2 = defP2 || eff.thirdP2;
      }
    }
    p1.value = defP1 || "charlie";
    p2.value = defP2 || (p1.value === "kaqui" ? "charlie" : "kaqui");
    p1.disabled = false;
    p2.disabled = false;

    const pairBtn = document.getElementById("matchSavePairOnlyBtn");
    if (pairBtn) pairBtn.hidden = !existing;

    document.getElementById("matchScore1").value = existing && existing.score1 !== null ? existing.score1 : 2;
    document.getElementById("matchScore2").value = existing && existing.score2 !== null ? existing.score2 : 0;
    openModal("matchModal", openerEl);
  }

  function renderAll() {
    const completed = (state.matches || []).filter((m) => m.winner).length;
    const badge = document.getElementById("navPvpCount");
    if (badge) badge.textContent = String(completed);

    const demoBtn = document.getElementById("demoToggleBtn");
    const demoLbl = document.getElementById("demoToggleLabel");
    if (demoBtn && demoLbl) {
      demoBtn.setAttribute("aria-pressed", String(Boolean(state.isDemo)));
      demoLbl.textContent = state.isDemo ? "Quitar Demo" : "Ver Demo";
    }

    document.querySelectorAll(".nav-tab").forEach((b) => {
      const active = b.dataset.tab === ui.activeTab;
      b.classList.toggle("active", active);
      if (active) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });

    document.getElementById("viewOverview").hidden = ui.activeTab !== "overview";
    document.getElementById("viewMap").hidden = ui.activeTab !== "map";
    document.getElementById("viewGyms").hidden = ui.activeTab !== "gyms";
    document.getElementById("viewTypes").hidden = ui.activeTab !== "types";
    document.getElementById("viewPvp").hidden = ui.activeTab !== "pvp";

    if (ui.activeTab === "overview") renderOverview();
    else if (ui.activeTab === "map") renderMapView();
    else if (ui.activeTab === "gyms") renderGymsView();
    else if (ui.activeTab === "types") renderTypesView();
    else renderPvpView();
  }

  function bindEvents() {
    document.addEventListener("keydown", (e) => {
      trapModalTabKey(e);
      if ((e.key === "Enter" || e.key === " ") && e.target && e.target.closest && e.target.closest("[data-action='select-map-node']")) {
        e.preventDefault();
        const nodeEl = e.target.closest("[data-action='select-map-node']");
        ui.selectedMapNodeId = nodeEl.dataset.node;
        renderMapView();
      }
    });

    document.addEventListener("click", (e) => {
      // Close modal when clicking directly on backdrop scrim
      if (e.target.classList && e.target.classList.contains("modal-backdrop")) {
        closeModal(e.target.id);
        return;
      }

      const tab = e.target.closest(".nav-tab[data-tab]");
      if (tab && tab.dataset.tab) {
        ui.activeTab = tab.dataset.tab;
        renderAll();
        return;
      }

      const close = e.target.closest("[data-close-modal]");
      if (close) {
        closeModal(close.dataset.closeModal);
        return;
      }

      const actEl = e.target.closest("[data-action]");
      if (!actEl) return;
      const act = actEl.dataset.action;

      if (act === "toggle-demo") {
        state = state.isDemo ? createDefaultState() : createDemoState();
        commitState();
      } else if (act === "select-map-player") {
        ui.selectedMapPlayer = actEl.dataset.player;
        ui.selectedMapNodeId = null;
        ui.highlightedGymId = null;
        renderMapView();
      } else if (act === "select-map-region") {
        ui.selectedMapRegion = actEl.dataset.region;
        ui.selectedMapNodeId = null;
        ui.highlightedGymId = null;
        renderMapView();
      } else if (act === "select-map-node") {
        ui.selectedMapNodeId = actEl.dataset.node;
        ui.highlightedGymId = null;
        renderMapView();
      } else if (act === "set-map-filter") {
        ui.mapListFilter = actEl.dataset.filter;
        renderMapView();
      } else if (act === "select-gym-region") {
        ui.selectedGymRegion = actEl.dataset.region;
        renderGymsView();
      } else if (act === "select-gym") {
        ui.selectedGymId = actEl.dataset.gym;
        renderGymsView();
      } else if (act === "open-gym-badge") {
        const g = (window.HG_GYMS_DATA || []).find((x) => x.id === actEl.dataset.gym);
        if (g) {
          ui.selectedGymRegion = g.region;
          ui.selectedGymId = g.id;
          ui.activeTab = "gyms";
          hideBadgeTooltip();
          renderAll();
          window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
        }
      } else if (act === "locate-gym-on-map") {
        ui.selectedMapRegion = actEl.dataset.region || "full";
        ui.selectedMapNodeId = actEl.dataset.node;
        ui.highlightedGymId = actEl.dataset.gym || null;
        ui.activeTab = "map";
        renderAll();
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      } else if (act === "back-to-gym") {
        const g = (window.HG_GYMS_DATA || []).find((x) => x.id === actEl.dataset.gym);
        if (g) {
          ui.selectedGymRegion = g.region;
          ui.selectedGymId = g.id;
        }
        ui.activeTab = "gyms";
        renderAll();
      } else if (act === "dismiss-gym-pin") {
        ui.highlightedGymId = null;
        renderMapView();
      } else if (act === "type-clear-all") {
        ui.typesDefSelected = [];
        ui.typesAtkSelected = null;
        ui.typesPinnedCell = null;
        renderTypesView();
      } else if (act === "type-matrix-col") {
        const t = actEl.dataset.type;
        const cur = [...(ui.typesDefSelected || [])];
        const idx = cur.indexOf(t);
        if (idx !== -1) cur.splice(idx, 1);
        else if (cur.length < 2) cur.push(t);
        else {
          cur.shift();
          cur.push(t);
        }
        ui.typesDefSelected = cur;
        renderTypesView();
      } else if (act === "type-matrix-row") {
        const t = actEl.dataset.type;
        ui.typesAtkSelected = ui.typesAtkSelected === t ? null : t;
        renderTypesView();
      } else if (act === "toggle-failed-route") {
        const pid = actEl.dataset.player;
        const nodeId = actEl.dataset.node;
        if (!pid || !nodeId || !state.players[pid]) return;
        state.failedRoutes = state.failedRoutes || {};
        state.failedRoutesUpdatedAt = state.failedRoutesUpdatedAt || {};
        const cur = Array.isArray(state.failedRoutes[pid]) ? [...state.failedRoutes[pid]] : [];
        const idx = cur.indexOf(nodeId);
        if (idx !== -1) cur.splice(idx, 1);
        else cur.push(nodeId);
        state.failedRoutes[pid] = cur;
        state.failedRoutesUpdatedAt[pid] = Date.now();
        commitState();
      } else if (act === "adjust-life") {
        const pid = actEl.dataset.player;
        const delta = parseInt(actEl.dataset.delta, 10) || 0;
        const pl = state.players[pid];
        if (!pl || !delta) return;
        const lives = getPlayerLives(pl);
        const nextCurrent = lives.current + delta;
        if (nextCurrent < 0 || nextCurrent > lives.maxLives) return;
        state.lifeAdjust = state.lifeAdjust || {};
        state.lifeAdjustUpdatedAt = state.lifeAdjustUpdatedAt || {};
        state.lifeAdjust[pid] = (Number(state.lifeAdjust[pid]) || 0) + delta;
        state.lifeAdjustUpdatedAt[pid] = Date.now();
        commitState();
      } else if (act === "toggle-drawer") {
        const pid = actEl.dataset.player;
        const d = actEl.dataset.drawer;
        ui.expandedDrawer[pid] = ui.expandedDrawer[pid] === d ? null : d;
        renderOverview();
      } else if (act === "inspect-mon") {
        openInspectModal(actEl.dataset.player, actEl.dataset.uid, actEl);
      } else if (act === "copy-showdown") {
        const p = state.players[actEl.dataset.player];
        const party = (p.pokemon || []).filter((m) => m.status === "team").slice(0, 6);
        if (!party.length) {
          showToast(`${p.name} aún no tiene equipo sincronizado.`);
          return;
        }
        navigator.clipboard.writeText(window.HG_SHOWDOWN.exportTeam(party)).then(() => {
          showToast(`Equipo de ${p.name} copiado en formato Showdown.`);
        });
      } else if (act === "open-cloud") {
        const cfg = window.HG_SYNC.loadCloudConfig();
        document.getElementById("cloudUrl").value = cfg.url || "";
        document.getElementById("cloudAnonKey").value = cfg.anonKey || "";
        document.getElementById("cloudRoomId").value = cfg.roomId || "hg-johto-locke";
        document.getElementById("cloudEnabled").checked = Boolean(cfg.enabled);
        openModal("cloudModal", actEl);
      } else if (act === "add-third-place") {
        const gymId = ui.selectedPvpGym;
        const tid = `b_${gymId}_third`;
        const b = getBracketForGym(gymId);
        if (!b.third) {
          const eff = getEffectiveBracketPlayers(b);
          const now = Date.now();
          state.deletedIds = (state.deletedIds || []).filter((id) => id !== tid);
          state.matches.push({
            id: tid,
            milestoneId: gymId,
            stage: "third",
            p1: eff.thirdP1,
            p2: eff.thirdP2,
            score1: null,
            score2: null,
            winner: null,
            createdAt: now,
            updatedAt: now,
          });
          commitState();
        }
      } else if (act === "create-empty-bracket") {
        const gymId = ui.selectedPvpGym;
        createOrResetBracket(gymId, [["berzek", "koke"], ["kaqui", "charlie"]]);
        showToast("Llave armada. Haz clic en cada pelea para elegir los cruces o anotar resultados.");
        commitState();
      } else if (act === "save-match-pair-only") {
        const errBox = document.getElementById("matchFormError");
        const p1 = document.getElementById("matchP1").value;
        const p2 = document.getElementById("matchP2").value;
        if (p1 === p2) {
          errBox.textContent = "Selecciona dos jugadores distintos para el cruce.";
          errBox.className = "form-field full field-error";
          errBox.hidden = false;
          document.getElementById("matchP2").focus();
          return;
        }
        errBox.hidden = true;
        if (ui.editingMatchId) {
          const m = (state.matches || []).find((x) => x.id === ui.editingMatchId);
          if (m) {
            m.p1 = p1;
            m.p2 = p2;
            m.score1 = null;
            m.score2 = null;
            m.winner = null;
            m.updatedAt = Date.now();
            if (m.stage === "semi1" || m.stage === "semi2") {
              syncBracketFinals(m.milestoneId);
            }
          }
        }
        closeModal("matchModal");
        commitState();
      } else if (act === "shuffle-bracket") {
        const gymId = ui.selectedPvpGym;
        const b = getBracketForGym(gymId);
        const anyPlayed = [b.semi1, b.semi2, b.final, b.third].some((m) => m && m.winner);
        if (anyPlayed && !window.confirm("Ya hay resultados anotados en esta llave. ¿Seguro que quieres re-sortear y reiniciar las semifinales?")) {
          return;
        }
        const pool = [...PLAYER_ORDER];
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        createOrResetBracket(gymId, [[pool[0], pool[1]], [pool[2], pool[3]]]);
        showToast("Llave de semifinales sorteada.");
        commitState();
      } else if (act === "new-match") {
        openMatchModal(null, actEl);
      } else if (act === "edit-match") {
        openMatchModal(actEl.dataset.id, actEl);
      } else if (act === "delete-match") {
        const id = actEl.dataset.id;
        state.matches = (state.matches || []).filter((m) => m.id !== id);
        state.deletedIds = [...(state.deletedIds || []), id];
        commitState();
      }
    });

    document.getElementById("matchForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = document.getElementById("matchFormError");
      const gymId = document.getElementById("matchMilestoneId").value;
      const p1 = document.getElementById("matchP1").value;
      const p2 = document.getElementById("matchP2").value;
      const s1 = parseInt(document.getElementById("matchScore1").value, 10) || 0;
      const s2 = parseInt(document.getElementById("matchScore2").value, 10) || 0;

      if (p1 === p2) {
        errBox.textContent = "Selecciona dos jugadores distintos para registrar la pelea.";
        errBox.className = "form-field full field-error";
        errBox.hidden = false;
        document.getElementById("matchP2").focus();
        return;
      }
      if (s1 === s2) {
        errBox.textContent = "El marcador no puede terminar en empate (ej. ingresa 2 a 0).";
        errBox.className = "form-field full field-error";
        errBox.hidden = false;
        document.getElementById("matchScore1").focus();
        return;
      }

      errBox.hidden = true;
      const winner = s1 > s2 ? p1 : p2;
      const now = Date.now();
      if (ui.editingMatchId) {
        const m = (state.matches || []).find((x) => x.id === ui.editingMatchId);
        if (m) {
          m.p1 = p1;
          m.p2 = p2;
          m.score1 = s1;
          m.score2 = s2;
          m.winner = winner;
          m.updatedAt = now;
          if (m.stage === "semi1" || m.stage === "semi2") {
            syncBracketFinals(m.milestoneId);
          }
        }
      } else {
        state.matches.push({
          id: `m_${gymId}_${now}`,
          milestoneId: gymId,
          p1,
          p2,
          score1: s1,
          score2: s2,
          winner,
          createdAt: now,
          updatedAt: now,
        });
      }
      closeModal("matchModal");
      commitState();
    });

    document.getElementById("cloudForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      window.HG_SYNC.saveCloudConfig({
        url: document.getElementById("cloudUrl").value,
        anonKey: document.getElementById("cloudAnonKey").value,
        roomId: document.getElementById("cloudRoomId").value,
        enabled: document.getElementById("cloudEnabled").checked,
      });
      closeModal("cloudModal");
      await commitState();
      showToast("Conexión guardada.");
    });

    if (reducedMotionQuery && reducedMotionQuery.addEventListener) {
      reducedMotionQuery.addEventListener("change", () => renderAll());
    }

    bindBadgeTooltipHandlers();
    bindMoveTooltipHandlers();
  }

  let activeMoveTooltipId = null;

  function hideMoveTooltip() {
    const tip = document.getElementById("moveTooltip");
    activeMoveTooltipId = null;
    if (!tip) return;
    tip.classList.remove("visible");
    tip.setAttribute("aria-hidden", "true");
  }

  function populateMoveTooltip(tip, moveId) {
    const mv = window.HG_MOVES && window.HG_MOVES[String(moveId)];
    const d = window.HG_DATA;
    if (!mv || !d) return false;
    const name = d.movesEs[Number(moveId)] || `#${moveId}`;
    const typeInfo = ACCESSIBLE_TYPES[mv.t] || ACCESSIBLE_TYPES.unknown;
    const typeHex = (d.typesInfo && d.typesInfo[mv.t] && d.typesInfo[mv.t].color) || "#f5b942";
    const catMap = {
      physical: { label: "Físico", cls: "physical" },
      special: { label: "Especial", cls: "special" },
      status: { label: "Estado", cls: "status" },
    };
    const cat = catMap[mv.c] || catMap.status;
    const prioHtml =
      mv.pr && mv.pr !== 0
        ? `<div class="move-stat-box"><div class="move-stat-lbl">Prio</div><div class="move-stat-val" style="color:${mv.pr > 0 ? "#6ee7b7" : "#fbbf24"}">${mv.pr > 0 ? `+${mv.pr}` : mv.pr}</div></div>`
        : "";

    tip.style.setProperty("--move-accent", typeHex);
    tip.innerHTML = `
      <div class="move-tooltip-head">
        <div class="move-tooltip-name">${escapeHtml(name)}</div>
        <div class="move-tooltip-tags">
          <span class="type-dot" style="--type-bg:${typeInfo.bg};--type-fg:${typeInfo.fg};--type-border:${typeInfo.border}">${typeInfo.es}</span>
          <span class="move-cat-pill ${cat.cls}">${cat.label}</span>
        </div>
      </div>
      <div class="move-tooltip-stats">
        <div class="move-stat-box">
          <div class="move-stat-lbl">Potencia</div>
          <div class="move-stat-val">${mv.pw !== null && mv.pw !== undefined ? mv.pw : "—"}</div>
        </div>
        <div class="move-stat-box">
          <div class="move-stat-lbl">Precisión</div>
          <div class="move-stat-val">${mv.ac !== null && mv.ac !== undefined ? `${mv.ac}%` : "—"}</div>
        </div>
        <div class="move-stat-box">
          <div class="move-stat-lbl">PP</div>
          <div class="move-stat-val">${mv.pp !== null && mv.pp !== undefined ? mv.pp : "—"}</div>
        </div>
        ${prioHtml}
      </div>
      <div class="move-tooltip-desc">${escapeHtml(mv.d || "Sin descripción disponible.")}</div>`;
    return true;
  }

  function bindMoveTooltipHandlers() {
    const tip = document.getElementById("moveTooltip");
    if (!tip) return;

    document.addEventListener("mousemove", (e) => {
      const el = e.target && e.target.closest ? e.target.closest("[data-move-id]") : null;
      if (!el) {
        if (activeMoveTooltipId !== null) hideMoveTooltip();
        return;
      }
      const mid = el.dataset.moveId;
      if (activeMoveTooltipId !== mid) {
        if (!populateMoveTooltip(tip, mid)) {
          hideMoveTooltip();
          return;
        }
        activeMoveTooltipId = mid;
        tip.classList.add("visible");
        tip.setAttribute("aria-hidden", "false");
      }
      positionBadgeTooltip(tip, e.clientX, e.clientY);
    });

    document.addEventListener("mouseleave", hideMoveTooltip);
    window.addEventListener("scroll", hideMoveTooltip, { passive: true });
    window.addEventListener("blur", hideMoveTooltip);

    document.addEventListener("focusin", (e) => {
      const el = e.target && e.target.closest ? e.target.closest("[data-move-id]") : null;
      if (!el) return;
      const mid = el.dataset.moveId;
      if (!populateMoveTooltip(tip, mid)) return;
      activeMoveTooltipId = mid;
      tip.classList.add("visible");
      tip.setAttribute("aria-hidden", "false");
      const rect = el.getBoundingClientRect();
      positionBadgeTooltip(tip, rect.left + rect.width / 2, rect.top);
    });

    document.addEventListener("focusout", (e) => {
      if (e.target && e.target.closest && e.target.closest("[data-move-id]")) {
        hideMoveTooltip();
      }
    });
  }

  let activeBadgeTooltipKey = null;

  function hideBadgeTooltip() {
    const tip = document.getElementById("badgeTooltip");
    activeBadgeTooltipKey = null;
    if (!tip) return;
    tip.classList.remove("visible");
    tip.setAttribute("aria-hidden", "true");
  }

  function populateBadgeTooltip(tip, gymId, earnedAttr) {
    const g = (window.HG_GYMS_DATA || []).find((x) => x.id === gymId);
    if (!g) return false;
    const regionLabel = g.region === "kanto" ? "Kanto" : "Johto";
    const statusHtml =
      earnedAttr === "1"
        ? `<span class="badge-tooltip-status earned">✓ Medalla ganada</span>`
        : earnedAttr === "0"
        ? `<span class="badge-tooltip-status">Pendiente</span>`
        : "";
    tip.style.setProperty("--badge-accent", g.color || "#f5b942");
    tip.innerHTML = `
      <div class="badge-tooltip-medal">
        <img src="assets/badges/${escapeHtml(g.id)}.png" width="46" height="46" alt="${escapeHtml(g.badge)}">
      </div>
      <div class="badge-tooltip-info">
        <div class="badge-tooltip-title">${escapeHtml(g.badge)}</div>
        <div class="badge-tooltip-gym">Gimnasio #${g.num} · ${escapeHtml(g.city)}</div>
        <div class="badge-tooltip-meta">Líder: ${escapeHtml(g.leader)} · Cap Nv.${g.cap} · ${regionLabel}</div>
        ${statusHtml}
      </div>`;
    return true;
  }

  function positionBadgeTooltip(tip, clientX, clientY) {
    const pad = 10;
    const offsetX = 16;
    const offsetY = 16;
    const tipW = tip.offsetWidth || 250;
    const tipH = tip.offsetHeight || 86;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = clientX + offsetX;
    if (left + tipW + pad > vw) {
      left = clientX - tipW - offsetX;
    }
    left = Math.max(pad, Math.min(vw - tipW - pad, left));

    let top = clientY - tipH - offsetY;
    if (top < pad) {
      top = clientY + offsetY + 4;
    }
    top = Math.max(pad, Math.min(vh - tipH - pad, top));

    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function bindBadgeTooltipHandlers() {
    const tip = document.getElementById("badgeTooltip");
    if (!tip) return;

    document.addEventListener("mousemove", (e) => {
      const el = e.target && e.target.closest ? e.target.closest("[data-badge-gym]") : null;
      if (!el) {
        if (activeBadgeTooltipKey !== null) hideBadgeTooltip();
        return;
      }
      const gymId = el.dataset.badgeGym;
      const earnedAttr = el.dataset.badgeEarned ?? "";
      const key = `${gymId}|${earnedAttr}`;
      if (activeBadgeTooltipKey !== key) {
        if (!populateBadgeTooltip(tip, gymId, earnedAttr)) {
          hideBadgeTooltip();
          return;
        }
        activeBadgeTooltipKey = key;
        tip.classList.add("visible");
        tip.setAttribute("aria-hidden", "false");
      }
      positionBadgeTooltip(tip, e.clientX, e.clientY);
    });

    document.addEventListener("mouseleave", hideBadgeTooltip);
    window.addEventListener("scroll", hideBadgeTooltip, { passive: true });
    window.addEventListener("blur", hideBadgeTooltip);

    document.addEventListener("focusin", (e) => {
      const el = e.target && e.target.closest ? e.target.closest("[data-badge-gym]") : null;
      if (!el) return;
      const gymId = el.dataset.badgeGym;
      const earnedAttr = el.dataset.badgeEarned ?? "";
      if (!populateBadgeTooltip(tip, gymId, earnedAttr)) return;
      activeBadgeTooltipKey = `${gymId}|${earnedAttr}`;
      tip.classList.add("visible");
      tip.setAttribute("aria-hidden", "false");
      const rect = el.getBoundingClientRect();
      positionBadgeTooltip(tip, rect.left + rect.width / 2, rect.top);
    });

    document.addEventListener("focusout", (e) => {
      if (e.target && e.target.closest && e.target.closest("[data-badge-gym]")) {
        hideBadgeTooltip();
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && document.activeElement && document.activeElement.dataset.action === "open-gym-badge") {
        e.preventDefault();
        document.activeElement.click();
      }
    });
  }

  function init() {
    bindEvents();
    renderAll();
    window.HG_SYNC.startAutoSync(
      () => state,
      (remote) => {
        state = remote;
        renderAll();
      },
      (status, label) => {
        const pill = document.getElementById("syncStatusPill");
        const txt = document.getElementById("syncStatusText");
        if (pill && txt) {
          pill.className = `sync-pill ${status}`;
          txt.textContent = label;
        }
      }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
