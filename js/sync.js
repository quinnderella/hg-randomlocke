/**
 * LocalStorage + Supabase REST conflict-free state synchronization engine.
 * Merges concurrent updates per player timestamp and entity IDs so 4 friends
 * editing simultaneously never overwrite each other's teams or matches.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "hg_randomlocke_state_v1";
  const CLOUD_CFG_KEY = "hg_randomlocke_cloud_cfg_v1";

  let pollTimer = null;
  let isSyncing = false;
  let onRemoteUpdateCb = null;
  let onStatusChangeCb = null;

  function loadCloudConfig() {
    // Check URL hash/query params for magic invite link first
    try {
      const params = new URLSearchParams(window.location.search);
      const sbUrl = params.get("sb_url");
      const sbKey = params.get("sb_key");
      const room = params.get("room");
      if (sbUrl && sbKey && room) {
        const cfg = {
          url: sbUrl.replace(/\/+$/, ""),
          anonKey: sbKey.trim(),
          roomId: room.trim(),
          enabled: true,
        };
        localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cfg));
        // Clean query string without reloading so URL stays tidy (keep room badge)
        if (window.history && window.history.replaceState && window.location.protocol !== "file:") {
          const cleanUrl = window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
        }
        return cfg;
      }
    } catch (_) {
      // Ignore URL parsing issues
    }

    try {
      const raw = localStorage.getItem(CLOUD_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.anonKey) return parsed;
      }
    } catch (_) {}

    if (window.HG_PRECONFIG && window.HG_PRECONFIG.url && window.HG_PRECONFIG.anonKey) {
      return {
        url: window.HG_PRECONFIG.url.replace(/\/+$/, ""),
        anonKey: window.HG_PRECONFIG.anonKey,
        roomId: window.HG_PRECONFIG.roomId || "hg-johto-locke",
        enabled: true,
      };
    }

    return { url: "", anonKey: "", roomId: "hg-johto-locke", enabled: false };
  }

  function saveCloudConfig(cfg) {
    const clean = {
      url: String(cfg.url || "").trim().replace(/\/+$/, ""),
      anonKey: String(cfg.anonKey || "").trim(),
      roomId: String(cfg.roomId || "hg-johto-locke").trim() || "hg-johto-locke",
      enabled: Boolean(cfg.enabled && cfg.url && cfg.anonKey),
    };
    localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(clean));
    return clean;
  }

  function buildInviteLink(baseHref) {
    const cfg = loadCloudConfig();
    if (!cfg.url || !cfg.anonKey) return "";
    const base = (baseHref || window.location.href).split("?")[0].split("#")[0];
    const params = new URLSearchParams({
      sb_url: cfg.url,
      sb_key: cfg.anonKey,
      room: cfg.roomId,
    });
    return `${base}?${params.toString()}`;
  }

  function isUntouchedEmptyState(st) {
    if (!st || !st.players) return true;
    if ((st.matches || []).length > 0 || (st.feed || []).length > 0) return false;
    if (Object.values(st.lifeAdjust || {}).some((v) => Number(v) !== 0)) return false;
    if (Object.values(st.failedRoutes || {}).some((arr) => Array.isArray(arr) && arr.length > 0)) return false;
    return Object.values(st.players).every(
      (p) =>
        p &&
        (p.pokemon || []).length === 0 &&
        (p.badges || []).length === 0 &&
        !p.lastSyncAt
    );
  }

  function mergeStates(local, remote) {
    if (!remote || !remote.players) return local;
    if (!local || !local.players) return remote;
    if (local.isDemo) return local;
    if (remote.isDemo) return local;

    // A fresh device (e.g. phone) with an empty unsynced shell must ALWAYS accept live remote data
    if (isUntouchedEmptyState(local) && !isUntouchedEmptyState(remote)) {
      return remote;
    }

    // If one side did a full reset more recently, honor the reset epoch
    const localReset = local.resetEpoch || 0;
    const remoteReset = remote.resetEpoch || 0;
    if (remoteReset > localReset) return remote;
    if (localReset > remoteReset) return local;

    const merged = JSON.parse(JSON.stringify(local));

    // Merge top-level settings by settingsUpdatedAt
    if ((remote.settingsUpdatedAt || 0) > (local.settingsUpdatedAt || 0)) {
      merged.settings = JSON.parse(JSON.stringify(remote.settings));
      merged.settingsUpdatedAt = remote.settingsUpdatedAt;
    }

    // Merge deleted tombstones
    const tombstones = new Set([...(local.deletedIds || []), ...(remote.deletedIds || [])]);
    merged.deletedIds = Array.from(tombstones).slice(-500);

    // Merge each player independently by player.updatedAt
    const allPlayerIds = new Set([
      ...Object.keys(local.players || {}),
      ...Object.keys(remote.players || {}),
    ]);
    merged.players = {};
    for (const pid of allPlayerIds) {
      const lp = local.players[pid];
      const rp = remote.players[pid];
      if (lp && rp) {
        merged.players[pid] = (rp.updatedAt || 0) > (lp.updatedAt || 0) ? rp : lp;
      } else {
        merged.players[pid] = rp || lp;
      }
    }

    // Merge manual life adjustments independently per player (survives .sav / ROM resets)
    merged.lifeAdjust = Object.assign({}, local.lifeAdjust || {});
    merged.lifeAdjustUpdatedAt = Object.assign({}, local.lifeAdjustUpdatedAt || {});
    const adjustPids = new Set([
      ...Object.keys(local.lifeAdjust || {}),
      ...Object.keys(remote.lifeAdjust || {}),
    ]);
    for (const pid of adjustPids) {
      const lt = (local.lifeAdjustUpdatedAt && local.lifeAdjustUpdatedAt[pid]) || 0;
      const rt = (remote.lifeAdjustUpdatedAt && remote.lifeAdjustUpdatedAt[pid]) || 0;
      if (rt > lt) {
        merged.lifeAdjust[pid] = remote.lifeAdjust[pid];
        merged.lifeAdjustUpdatedAt[pid] = rt;
      }
    }

    // Merge failed encounter routes per player (survives .sav syncs)
    merged.failedRoutes = Object.assign({}, local.failedRoutes || {});
    merged.failedRoutesUpdatedAt = Object.assign({}, local.failedRoutesUpdatedAt || {});
    const failPids = new Set([
      ...Object.keys(local.failedRoutes || {}),
      ...Object.keys(remote.failedRoutes || {}),
    ]);
    for (const pid of failPids) {
      const lt = (local.failedRoutesUpdatedAt && local.failedRoutesUpdatedAt[pid]) || 0;
      const rt = (remote.failedRoutesUpdatedAt && remote.failedRoutesUpdatedAt[pid]) || 0;
      if (rt > lt) {
        merged.failedRoutes[pid] = Array.isArray(remote.failedRoutes[pid]) ? [...remote.failedRoutes[pid]] : [];
        merged.failedRoutesUpdatedAt[pid] = rt;
      }
    }

    // Merge PvP matches by match.id and match.updatedAt
    const matchMap = new Map();
    for (const m of [...(local.matches || []), ...(remote.matches || [])]) {
      if (!m || !m.id || tombstones.has(m.id)) continue;
      const existing = matchMap.get(m.id);
      if (!existing || (m.updatedAt || 0) >= (existing.updatedAt || 0)) {
        matchMap.set(m.id, m);
      }
    }
    merged.matches = Array.from(matchMap.values()).sort(
      (a, b) => (a.createdAt || 0) - (b.createdAt || 0)
    );

    // Merge activity feed by event.id
    const feedMap = new Map();
    for (const ev of [...(local.feed || []), ...(remote.feed || [])]) {
      if (!ev || !ev.id || tombstones.has(ev.id)) continue;
      feedMap.set(ev.id, ev);
    }
    merged.feed = Array.from(feedMap.values())
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .slice(0, 120);

    return merged;
  }

  function loadLocalState(defaultFactory) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.players) return parsed;
      }
    } catch (_) {}
    const initial = defaultFactory();
    saveLocalState(initial);
    return initial;
  }

  function saveLocalState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function emitStatus(status, detail) {
    if (typeof onStatusChangeCb === "function") {
      onStatusChangeCb(status, detail || "");
    }
  }

  function buildSupabaseHeaders(apiKey, extra) {
    const key = String(apiKey || "").trim();
    const headers = Object.assign({ apikey: key }, extra || {});
    // Legacy JWT anon keys require Bearer header; new sb_publishable_ keys must only use apikey
    if (key.startsWith("eyJ")) {
      headers.Authorization = `Bearer ${key}`;
    }
    return headers;
  }

  async function fetchRemoteRoom(cfg) {
    const endpoint = `${cfg.url}/rest/v1/locke_rooms?room_id=eq.${encodeURIComponent(
      cfg.roomId
    )}&select=room_id,state,updated_at`;
    const res = await fetch(endpoint, {
      method: "GET",
      headers: buildSupabaseHeaders(cfg.anonKey, { Accept: "application/json" }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`HTTP ${res.status}: ${txt.slice(0, 140)}`);
    }
    const rows = await res.json();
    return rows && rows[0] ? rows[0].state : null;
  }

  async function upsertRemoteRoom(cfg, state) {
    const endpoint = `${cfg.url}/rest/v1/locke_rooms`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: buildSupabaseHeaders(cfg.anonKey, {
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify({
        room_id: cfg.roomId,
        state,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`HTTP ${res.status}: ${txt.slice(0, 140)}`);
    }
  }

  async function pushAndMerge(currentState) {
    saveLocalState(currentState);
    if (currentState && currentState.isDemo) {
      emitStatus("local", "Vista Demo (sin subir)");
      return currentState;
    }
    const cfg = loadCloudConfig();
    if (!cfg.enabled || !cfg.url || !cfg.anonKey) {
      emitStatus("local", "Modo Local");
      return currentState;
    }

    if (isSyncing) return currentState;
    isSyncing = true;
    emitStatus("syncing", "Sincronizando...");
    try {
      const remote = await fetchRemoteRoom(cfg);
      // Never push an empty untouched shell over an existing remote room
      const merged = remote ? mergeStates(currentState, remote) : currentState;
      if (!isUntouchedEmptyState(merged)) {
        await upsertRemoteRoom(cfg, merged);
      }
      saveLocalState(merged);
      emitStatus("online", `En Vivo · ${cfg.roomId}`);
      isSyncing = false;
      return merged;
    } catch (err) {
      isSyncing = false;
      emitStatus("error", err.message || "Error de conexión");
      return currentState;
    }
  }

  async function pullAndMerge(getCurrentState) {
    const cfg = loadCloudConfig();
    if (!cfg.enabled || !cfg.url || !cfg.anonKey) {
      emitStatus("local", "Modo Local");
      return;
    }
    if (isSyncing) return;
    isSyncing = true;
    try {
      const remote = await fetchRemoteRoom(cfg);
      isSyncing = false;
      emitStatus("online", `En Vivo · ${cfg.roomId}`);
      if (remote && typeof onRemoteUpdateCb === "function") {
        const local = getCurrentState();
        const merged = mergeStates(local, remote);
        if (JSON.stringify(merged) !== JSON.stringify(local)) {
          saveLocalState(merged);
          onRemoteUpdateCb(merged);
        }
      } else if (!remote) {
        // Initialize remote room with current local state
        await upsertRemoteRoom(cfg, getCurrentState());
      }
    } catch (err) {
      isSyncing = false;
      emitStatus("error", err.message || "Error de red");
    }
  }

  function startAutoSync(getCurrentState, onRemoteUpdate, onStatusChange) {
    onRemoteUpdateCb = onRemoteUpdate;
    onStatusChangeCb = onStatusChange;

    if (pollTimer) clearInterval(pollTimer);
    const cfg = loadCloudConfig();
    if (!cfg.enabled) {
      emitStatus("local", "Modo Local");
    } else {
      pullAndMerge(getCurrentState);
    }

    pollTimer = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      const currentCfg = loadCloudConfig();
      if (currentCfg.enabled) {
        pullAndMerge(getCurrentState);
      } else {
        // Poll local bridge script (js/live-local.js) written by HGLockeSync.exe in local test mode
        const oldScript = document.getElementById("hgLocalBridgeScript");
        if (oldScript) oldScript.remove();
        const s = document.createElement("script");
        s.id = "hgLocalBridgeScript";
        s.src = `js/live-local.js?t=${Date.now()}`;
        s.onload = () => {
          if (window.HG_LOCAL_BRIDGE && typeof onRemoteUpdateCb === "function") {
            const local = getCurrentState();
            const merged = mergeStates(local, window.HG_LOCAL_BRIDGE);
            if (JSON.stringify(merged) !== JSON.stringify(local)) {
              saveLocalState(merged);
              onRemoteUpdateCb(merged);
              emitStatus("online", "melonDS Local · En Vivo");
            }
          }
        };
        document.head.appendChild(s);
      }
    }, 3500);

    window.addEventListener("storage", (ev) => {
      if (ev.key === STORAGE_KEY && ev.newValue && typeof onRemoteUpdateCb === "function") {
        try {
          onRemoteUpdateCb(JSON.parse(ev.newValue));
        } catch (_) {}
      }
    });
  }

  window.HG_SYNC = {
    loadCloudConfig,
    saveCloudConfig,
    buildInviteLink,
    loadLocalState,
    saveLocalState,
    pushAndMerge,
    pullAndMerge,
    mergeStates,
    startAutoSync,
  };
})();
