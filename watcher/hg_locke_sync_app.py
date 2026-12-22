"""
HGLockeSync — Lightweight Windows background watcher for melonDS (.sav).
Supports:
  1. Headless background mode (--background) with single-instance Win32 mutex
     and Windows HKCU Startup registration so players configure once on Day 1
     and never need to open the window again.
  2. One-click "Stop Process & Remove from Startup" button so players can
     cleanly kill the background watcher and remove all traces when done playing.
"""

from __future__ import annotations

import ctypes
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import tkinter as tk
import urllib.request
import winreg
from pathlib import Path
from tkinter import filedialog, messagebox
from typing import Any

from melonds_ram import MelonDSLiveReader
from sav_sync import (
    PLAYER_DEFAULTS,
    load_embedded_gamedata,
    parse_hgss_save,
    push_player_to_supabase,
)

APP_VERSION = "1.2.2"
APP_TITLE = f"HGLockeSync · melonDS · v{APP_VERSION}"
DEFAULT_UPDATE_MANIFEST_URL = "https://quinnderella.github.io/hg-randomlocke/version.json"
RUN_REG_PATH = r"Software\Microsoft\Windows\CurrentVersion\Run"
RUN_REG_NAME = "HGLockeSync"
MUTEX_NAME = "Local\\HGLockeSyncBackgroundWatcherMutex"

PLAYERS = [
    ("charlie", "Charlie"),
    ("kaqui", "Kaqui"),
    ("berzek", "Berzek"),
    ("koke", "Koke"),
]


def get_bundle_dir() -> Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)
    return Path(__file__).resolve().parent.parent / "js"


def get_exe_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def get_launch_command(background: bool = False) -> list[str]:
    if getattr(sys, "frozen", False):
        cmd = [str(Path(sys.executable).resolve())]
    else:
        pyw = Path(sys.executable).with_name("pythonw.exe")
        interp = str(pyw if pyw.exists() else Path(sys.executable))
        cmd = [interp, str(Path(__file__).resolve())]
    if background:
        cmd.append("--background")
    return cmd


def get_appdata_dir() -> Path:
    appdata = os.environ.get("APPDATA")
    base = Path(appdata) / "HGLockeSync" if appdata else Path.home() / ".hglockesync"
    base.mkdir(parents=True, exist_ok=True)
    return base


def get_user_config_path() -> Path:
    return get_appdata_dir() / "settings.json"


def get_pid_file_path() -> Path:
    return get_appdata_dir() / "background.pid"


def get_stop_flag_path() -> Path:
    return get_appdata_dir() / "stop.flag"


# ============================
# WINDOWS STARTUP & PROCESS MANAGEMENT
# ============================

def is_startup_registered() -> bool:
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_REG_PATH, 0, winreg.KEY_READ) as key:
            val, _ = winreg.QueryValueEx(key, RUN_REG_NAME)
            return bool(val)
    except FileNotFoundError:
        return False
    except OSError:
        return False


def set_startup_registered(enable: bool) -> None:
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_REG_PATH, 0, winreg.KEY_SET_VALUE) as key:
            if enable:
                cmd_parts = get_launch_command(background=True)
                reg_cmd = " ".join(f'"{p}"' for p in cmd_parts)
                winreg.SetValueEx(key, RUN_REG_NAME, 0, winreg.REG_SZ, reg_cmd)
            else:
                try:
                    winreg.DeleteValue(key, RUN_REG_NAME)
                except FileNotFoundError:
                    pass
    except OSError:
        pass


def is_pid_alive(pid: int) -> bool:
    if pid <= 0 or pid == os.getpid():
        return False
    PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
    STILL_ACTIVE = 259
    handle = ctypes.windll.kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not handle:
        return False
    try:
        exit_code = ctypes.c_ulong()
        if ctypes.windll.kernel32.GetExitCodeProcess(handle, ctypes.byref(exit_code)):
            return exit_code.value == STILL_ACTIVE
        return False
    finally:
        ctypes.windll.kernel32.CloseHandle(handle)


def get_running_background_pid() -> int | None:
    pid_file = get_pid_file_path()
    if not pid_file.exists():
        return None
    try:
        pid = int(pid_file.read_text(encoding="utf-8").strip())
        if is_pid_alive(pid):
            return pid
    except Exception:
        pass
    return None


def _clean_child_env() -> dict[str, str]:
    """Return a clean environment so a spawned PyInstaller --onefile child
    extracts into its own temp dir and never locks the parent's _MEI folder."""
    env = os.environ.copy()
    for var in ("_MEIPASS2", "_PYI_APPLICATION_HOME_DIR", "_PYI_ARCHIVE_FILE", "_PYI_PARENT_PROCESS_LEVEL"):
        env.pop(var, None)
    env["PYINSTALLER_RESET_ENVIRONMENT"] = "1"
    return env


def spawn_background_watcher() -> None:
    stop_flag = get_stop_flag_path()
    if stop_flag.exists():
        try:
            stop_flag.unlink()
        except OSError:
            pass

    if get_running_background_pid() is not None:
        return

    CREATE_NO_WINDOW = 0x08000000
    DETACHED_PROCESS = 0x00000008
    CREATE_NEW_PROCESS_GROUP = 0x00000200
    cmd = get_launch_command(background=True)
    subprocess.Popen(
        cmd,
        cwd=str(get_exe_dir()),
        env=_clean_child_env(),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=CREATE_NO_WINDOW | DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP,
        close_fds=True,
    )


def stop_background_watcher() -> bool:
    """Signals and terminates any running background watcher process."""
    stop_flag = get_stop_flag_path()
    try:
        stop_flag.write_text("stop", encoding="utf-8")
    except OSError:
        pass

    pid = get_running_background_pid()
    stopped = False
    if pid is not None:
        # Give cooperative loop 400ms to exit cleanly first
        for _ in range(4):
            time.sleep(0.1)
            if not is_pid_alive(pid):
                stopped = True
                break
        if not stopped and is_pid_alive(pid):
            PROCESS_TERMINATE = 0x0001
            handle = ctypes.windll.kernel32.OpenProcess(PROCESS_TERMINATE, False, pid)
            if handle:
                ctypes.windll.kernel32.TerminateProcess(handle, 0)
                ctypes.windll.kernel32.CloseHandle(handle)
                stopped = True

    pid_file = get_pid_file_path()
    if pid_file.exists():
        try:
            pid_file.unlink()
        except OSError:
            pass
    return stopped


# ============================
# SETTINGS & SYNC HELPERS
# ============================

def load_initial_settings() -> dict[str, Any]:
    defaults: dict[str, Any] = {
        "playerId": "",
        "playerConfirmed": False,
        "savPath": "",
        "box18IsDead": True,
        "liveRamEnabled": True,
        "backgroundEnabled": True,
        "supabaseUrl": "",
        "supabaseAnonKey": "",
        "roomId": "hg-johto-locke",
        "updateManifestUrl": DEFAULT_UPDATE_MANIFEST_URL,
    }

    portable_cfg = get_exe_dir() / "sync-config.json"
    if portable_cfg.exists():
        try:
            data = json.loads(portable_cfg.read_text(encoding="utf-8"))
            defaults.update({k: v for k, v in data.items() if v is not None})
        except Exception:
            pass

    user_cfg = get_user_config_path()
    if user_cfg.exists():
        try:
            data = json.loads(user_cfg.read_text(encoding="utf-8"))
            for k, v in data.items():
                if v not in (None, "") or k in ("savPath", "box18IsDead", "liveRamEnabled", "backgroundEnabled", "playerConfirmed"):
                    defaults[k] = v
            # Auto-migrate existing v1.0/v1.1 configs that already saved a valid playerId
            if "playerConfirmed" not in data and defaults.get("playerId") in PLAYER_DEFAULTS:
                defaults["playerConfirmed"] = True
        except Exception:
            pass

    return defaults


def save_user_settings(cfg: dict[str, Any]) -> None:
    get_user_config_path().write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")


def try_write_local_bridge(player_id: str, parsed: dict[str, Any]) -> bool:
    candidates = [
        get_exe_dir().parent.parent / "js" / "live-local.js",
        get_exe_dir().parent / "js" / "live-local.js",
        get_exe_dir() / "js" / "live-local.js",
    ]
    for target in candidates:
        if target.parent.exists() and (target.parent / "app.js").exists():
            now_ms = int(time.time() * 1000)
            state: dict[str, Any] = {
                "version": 2,
                "isDemo": False,
                "resetEpoch": 1000,
                "settingsUpdatedAt": 1000,
                "settings": {"maxLives": 10},
                "players": {},
                "matches": [],
                "feed": [],
                "deletedIds": [],
            }
            if target.exists():
                raw = target.read_text(encoding="utf-8")
                prefix = "window.HG_LOCAL_BRIDGE = "
                if prefix in raw:
                    try:
                        body = raw.split(prefix, 1)[1].strip().rstrip(";")
                        prev = json.loads(body)
                        if isinstance(prev, dict) and isinstance(prev.get("players"), dict):
                            state = prev
                    except Exception:
                        pass

            p_meta = PLAYER_DEFAULTS[player_id]
            state.setdefault("players", {})[player_id] = {
                "id": player_id,
                "name": p_meta["name"],
                "avatar": p_meta["avatar"],
                "accent": p_meta["accent"],
                "playTime": parsed["playTime"],
                "badges": parsed["badges"],
                "pokemon": parsed["allPokemon"],
                "lastSyncAt": now_ms,
                "updatedAt": now_ms,
            }
            js = "window.HG_LOCAL_BRIDGE = " + json.dumps(state, ensure_ascii=False) + ";\n"
            target.write_text(js, encoding="utf-8")
            return True
    return False


def compute_snapshot_fingerprint(parsed: dict[str, Any]) -> str:
    """Stable content hash of badges + all Pokemon (excludes playTime churn)."""
    canonical = {
        "badges": parsed.get("badges", []),
        "pokemon": [
            (
                m.get("pid"),
                m.get("speciesId"),
                m.get("isEgg"),
                m.get("eggCycles"),
                m.get("nickname"),
                m.get("level"),
                m.get("hpCurrent"),
                m.get("hpMax"),
                m.get("status"),
                m.get("itemId"),
                m.get("moves"),
                m.get("route"),
                m.get("shiny"),
            )
            for m in parsed.get("allPokemon", [])
        ],
    }
    return hashlib.sha256(json.dumps(canonical, ensure_ascii=False, separators=(",", ":")).encode("utf-8")).hexdigest()


# ============================
# HEADLESS BACKGROUND DAEMON (--background)
# ============================

def run_headless_background_daemon() -> None:
    ERROR_ALREADY_EXISTS = 183
    mutex = ctypes.windll.kernel32.CreateMutexW(None, False, MUTEX_NAME)
    if not mutex or ctypes.windll.kernel32.GetLastError() == ERROR_ALREADY_EXISTS:
        return

    stop_flag = get_stop_flag_path()
    if stop_flag.exists():
        try:
            stop_flag.unlink()
        except OSError:
            pass

    pid_file = get_pid_file_path()
    pid_file.write_text(str(os.getpid()), encoding="utf-8")

    gamedata = load_embedded_gamedata(get_bundle_dir())
    ram_reader = MelonDSLiveReader()
    last_mtime = 0.0
    last_sav_hash: str | None = None
    last_fp: str | None = None
    last_push_ts = 0.0
    last_player: str | None = None

    try:
        while True:
            if stop_flag.exists():
                break

            cfg = load_initial_settings()
            if not cfg.get("backgroundEnabled", True):
                break

            sav_str = str(cfg.get("savPath") or "").strip()
            player_id = str(cfg.get("playerId") or "").strip()
            player_confirmed = bool(cfg.get("playerConfirmed", False))
            box18_dead = bool(cfg.get("box18IsDead", True))
            live_ram = bool(cfg.get("liveRamEnabled", True))

            if not player_confirmed or player_id not in PLAYER_DEFAULTS:
                for _ in range(15):
                    if stop_flag.exists():
                        return
                    time.sleep(0.1)
                continue
            if player_id != last_player:
                last_sav_hash = None
                last_fp = None
                last_mtime = 0.0
                last_player = player_id

            parsed: dict[str, Any] | None = None
            from_ram = False

            # 1) Primary: live melonDS RAM (instant updates without saving)
            if live_ram:
                try:
                    parsed = ram_reader.read_live_save(gamedata, box18_is_dead=box18_dead)
                    if parsed is not None:
                        from_ram = True
                except Exception:
                    parsed = None

            # 2) Fallback: .sav file watcher when melonDS is closed or on title screen
            if not from_ram and sav_str:
                p = Path(sav_str)
                if p.exists() and p.is_file():
                    try:
                        mtime = p.stat().st_mtime
                        if mtime != last_mtime:
                            time.sleep(0.45)
                            raw = p.read_bytes()
                            digest = hashlib.sha256(raw).hexdigest()
                            last_mtime = p.stat().st_mtime
                            if digest != last_sav_hash:
                                parsed = parse_hgss_save(raw, gamedata, box18_is_dead=box18_dead)
                                last_sav_hash = digest
                    except Exception:
                        parsed = None

            if parsed is not None:
                try:
                    fp = compute_snapshot_fingerprint(parsed)
                    now_ts = time.time()
                    if fp != last_fp and (now_ts - last_push_ts >= 2.0 or not from_ram):
                        try_write_local_bridge(player_id, parsed)
                        sb_url = str(cfg.get("supabaseUrl") or "").strip()
                        sb_key = str(cfg.get("supabaseAnonKey") or "").strip()
                        room_id = str(cfg.get("roomId") or "hg-johto-locke").strip()
                        if sb_url and sb_key:
                            push_player_to_supabase(sb_url, sb_key, room_id, player_id, parsed)
                        last_fp = fp
                        last_push_ts = now_ts
                except Exception:
                    pass

            for _ in range(15):
                if stop_flag.exists():
                    return
                time.sleep(0.1)
    finally:
        if pid_file.exists():
            try:
                if pid_file.read_text(encoding="utf-8").strip() == str(os.getpid()):
                    pid_file.unlink()
            except Exception:
                pass
        ctypes.windll.kernel32.CloseHandle(mutex)


# ============================
# SELF-UPDATER (ATOMIC WINDOWS SWAP)
# ============================

def parse_semver(version_str: str) -> tuple[int, ...]:
    nums: list[int] = []
    for part in str(version_str or "0").strip().lstrip("vV").split("."):
        digits = "".join(ch for ch in part if ch.isdigit())
        nums.append(int(digits) if digits else 0)
    return tuple(nums) if nums else (0,)


def is_newer_version(remote_ver: str, local_ver: str = APP_VERSION) -> bool:
    r = parse_semver(remote_ver)
    l = parse_semver(local_ver)
    max_len = max(len(r), len(l))
    r_pad = r + (0,) * (max_len - len(r))
    l_pad = l + (0,) * (max_len - len(l))
    return r_pad > l_pad


def fetch_update_manifest(manifest_url: str) -> dict[str, Any]:
    url = (manifest_url or DEFAULT_UPDATE_MANIFEST_URL).strip()
    sep = "&" if "?" in url else "?"
    bust_url = f"{url}{sep}t={int(time.time())}"
    req = urllib.request.Request(
        bust_url,
        headers={"User-Agent": f"HGLockeSync/{APP_VERSION}", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download_and_launch_updater(download_url: str, expected_sha256: str | None = None) -> Path:
    if not getattr(sys, "frozen", False):
        raise RuntimeError("La auto-actualización funciona en la versión compilada (.exe).")

    target_exe = Path(sys.executable).resolve()
    staged_exe = target_exe.with_name(f"{target_exe.name}.new")

    req = urllib.request.Request(
        download_url,
        headers={"User-Agent": f"HGLockeSync/{APP_VERSION}"},
    )
    hasher = hashlib.sha256()
    total_bytes = 0
    first_chunk = b""

    with urllib.request.urlopen(req, timeout=60) as resp, staged_exe.open("wb") as out:
        while True:
            chunk = resp.read(65536)
            if not chunk:
                break
            if not first_chunk:
                first_chunk = chunk[:2]
            hasher.update(chunk)
            out.write(chunk)
            total_bytes += len(chunk)

    if total_bytes < 500_000 or first_chunk != b"MZ":
        staged_exe.unlink(missing_ok=True)
        raise RuntimeError("El archivo descargado no parece un ejecutable válido de Windows.")

    if expected_sha256 and hasher.hexdigest().lower() != expected_sha256.strip().lower():
        staged_exe.unlink(missing_ok=True)
        raise RuntimeError("La verificación SHA-256 del ejecutable descargado no coincide.")

    stop_background_watcher()

    bat_path = Path(tempfile.gettempdir()) / f"hglockesync_update_{os.getpid()}.bat"
    bat_content = (
        "@echo off\r\n"
        "setlocal\r\n"
        f'set "TARGET={target_exe}"\r\n'
        f'set "SOURCE={staged_exe}"\r\n'
        "set /a TRIES=0\r\n"
        ":retry\r\n"
        "timeout /t 1 /nobreak >nul\r\n"
        'move /Y "%SOURCE%" "%TARGET%" >nul 2>&1\r\n'
        "if errorlevel 1 (\r\n"
        "  set /a TRIES+=1\r\n"
        "  if %TRIES% LSS 20 goto retry\r\n"
        "  exit /b 1\r\n"
        ")\r\n"
        'start "" "%TARGET%"\r\n'
        'del "%~f0"\r\n'
    )
    bat_path.write_text(bat_content, encoding="utf-8")

    creation_flags = 0x08000000 | 0x00000008  # CREATE_NO_WINDOW | DETACHED_PROCESS
    subprocess.Popen(
        ["cmd.exe", "/c", str(bat_path)],
        cwd=str(target_exe.parent),
        env=_clean_child_env(),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=creation_flags,
        close_fds=True,
    )
    return staged_exe


# ============================
# CONFIGURATION GUI
# ============================

class HGLockeSyncApp:
    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title(APP_TITLE)
        self.root.geometry("485x540")
        self.root.minsize(465, 515)
        self.root.configure(bg="#0b101b")

        self.gamedata = load_embedded_gamedata(get_bundle_dir())
        self.ram_reader = MelonDSLiveReader()
        self.cfg = load_initial_settings()

        raw_pid = str(self.cfg.get("playerId") or "").strip()
        if raw_pid not in PLAYER_DEFAULTS:
            raw_pid = ""
        self.confirmed_player: str = raw_pid if (raw_pid and bool(self.cfg.get("playerConfirmed", False))) else ""
        self.player_var = tk.StringVar(value=raw_pid)
        self.sav_var = tk.StringVar(value=self.cfg.get("savPath", ""))
        self.box18_var = tk.BooleanVar(value=bool(self.cfg.get("box18IsDead", True)))
        self.live_ram_var = tk.BooleanVar(value=bool(self.cfg.get("liveRamEnabled", True)))

        self.url_var = tk.StringVar(value=self.cfg.get("supabaseUrl", ""))
        self.key_var = tk.StringVar(value=self.cfg.get("supabaseAnonKey", ""))
        self.room_var = tk.StringVar(value=self.cfg.get("roomId", "hg-johto-locke"))

        self.bg_badge_var = tk.StringVar(value="")
        init_status = (
            f"Listo como {PLAYER_DEFAULTS[self.confirmed_player]['name']}. Detectando melonDS o .sav..."
            if self.confirmed_player
            else "⚠️ Paso 1: elige TU nombre arriba y presiona 'Confirmar y Sync' (aún no sube nada)."
        )
        self.status_var = tk.StringVar(value=init_status)
        self.summary_var = tk.StringVar(value="Esperando partida...")
        self.update_btn_var = tk.StringVar(value="⬆️ Buscar Update")
        self.pending_update: dict[str, Any] | None = None
        self.update_busy = False
        self.cloud_visible = False

        self.last_hash: str | None = None
        self.last_fp: str | None = None
        self.last_push_ts: float = 0.0
        self.last_mtime: float = 0.0
        self.stop_event = threading.Event()

        self._build_ui()
        self._refresh_bg_status_badge()
        self.root.protocol("WM_DELETE_WINDOW", self._on_close)

        self.worker = threading.Thread(target=self._preview_watch_loop, daemon=True)
        self.worker.start()

        # Silent update check on open
        threading.Thread(target=self._check_update_worker, args=(True,), daemon=True).start()

    def _build_ui(self) -> None:
        bg = "#0b101b"
        card = "#131c2e"
        gold = "#f5b942"
        fg = "#f1f5f9"
        muted = "#94a3b8"

        header = tk.Frame(self.root, bg=bg, padx=18, pady=12)
        header.pack(fill="x")
        title_row = tk.Frame(header, bg=bg)
        title_row.pack(fill="x")
        tk.Label(
            title_row,
            text="⚡ HeartGold Randomlocke · Auto-Sync",
            bg=bg,
            fg=gold,
            font=("Segoe UI", 12, "bold"),
        ).pack(side="left")
        tk.Label(
            title_row,
            text=f"v{APP_VERSION}",
            bg="#1e293b",
            fg="#cbd5e1",
            font=("Consolas", 8, "bold"),
            padx=7,
            pady=2,
        ).pack(side="right")
        tk.Label(
            header,
            text="Configúralo una sola vez y déjalo en 2º plano. Cuando terminen la campaña, puedes quitar el proceso con un clic.",
            bg=bg,
            fg=muted,
            font=("Segoe UI", 8),
            wraplength=445,
            justify="left",
        ).pack(anchor="w", pady=(2, 0))

        # 1. Player Selector
        p_frame = tk.Frame(self.root, bg=card, padx=14, pady=10, highlightthickness=1, highlightbackground="#23304a")
        p_frame.pack(fill="x", padx=18, pady=(0, 8))
        tk.Label(p_frame, text="1. ¿QUIÉN ERES?", bg=card, fg=muted, font=("Segoe UI", 8, "bold")).pack(anchor="w")

        btn_row = tk.Frame(p_frame, bg=card)
        btn_row.pack(fill="x", pady=(6, 0))
        for pid, pname in PLAYERS:
            rb = tk.Radiobutton(
                btn_row,
                text=pname,
                variable=self.player_var,
                value=pid,
                command=self._on_player_clicked,
                indicatoron=False,
                bg="#0b111d",
                fg=fg,
                selectcolor=gold,
                activebackground=gold,
                activeforeground="#111827",
                font=("Segoe UI", 9, "bold"),
                padx=12,
                pady=5,
                bd=0,
                cursor="hand2",
            )
            rb.pack(side="left", expand=True, fill="x", padx=3)
        self._radio_row = btn_row
        self._refresh_radio_colors()

        # 2. .sav File Selector
        s_frame = tk.Frame(self.root, bg=card, padx=14, pady=10, highlightthickness=1, highlightbackground="#23304a")
        s_frame.pack(fill="x", padx=18, pady=(0, 8))
        tk.Label(s_frame, text="2. ARCHIVO .SAV DE MELONDS", bg=card, fg=muted, font=("Segoe UI", 8, "bold")).pack(anchor="w")

        path_row = tk.Frame(s_frame, bg=card)
        path_row.pack(fill="x", pady=(5, 5))
        tk.Entry(
            path_row,
            textvariable=self.sav_var,
            bg="#0b111d",
            fg=fg,
            insertbackground=fg,
            relief="flat",
            font=("Consolas", 8),
        ).pack(side="left", fill="x", expand=True, ipady=5, padx=(0, 8))
        tk.Button(
            path_row,
            text="Buscar .sav...",
            command=self._browse_sav,
            bg=gold,
            fg="#111827",
            activebackground="#ffd166",
            relief="flat",
            font=("Segoe UI", 8, "bold"),
            padx=10,
            pady=4,
            cursor="hand2",
        ).pack(side="right")

        tk.Checkbutton(
            s_frame,
            text="⚡ Leer RAM de melonDS en vivo (actualiza al instante sin guardar)",
            variable=self.live_ram_var,
            command=self._on_rule_changed,
            bg=card,
            fg="#6ee7b7",
            selectcolor="#0b111d",
            activebackground=card,
            activeforeground="#6ee7b7",
            font=("Segoe UI", 8, "bold"),
        ).pack(anchor="w")

        tk.Checkbutton(
            s_frame,
            text="Caja 18 del PC (o cajas MUERTOS / RIP) = Cementerio (-1 vida)",
            variable=self.box18_var,
            command=self._on_rule_changed,
            bg=card,
            fg=muted,
            selectcolor="#0b111d",
            activebackground=card,
            activeforeground=fg,
            font=("Segoe UI", 8),
        ).pack(anchor="w")

        # 3. Background Process & Startup Control Card
        bg_frame = tk.Frame(self.root, bg=card, padx=14, pady=10, highlightthickness=1, highlightbackground="#23304a")
        bg_frame.pack(fill="x", padx=18, pady=(0, 8))
        tk.Label(bg_frame, text="3. PROCESO EN SEGUNDO PLANO (WINDOWS)", bg=card, fg=muted, font=("Segoe UI", 8, "bold")).pack(anchor="w")
        self.bg_badge_lbl = tk.Label(bg_frame, textvariable=self.bg_badge_var, bg=card, fg="#6ee7b7", font=("Segoe UI", 8, "bold"))
        self.bg_badge_lbl.pack(anchor="w", pady=(3, 6))

        bg_btns = tk.Frame(bg_frame, bg=card)
        bg_btns.pack(fill="x")
        tk.Button(
            bg_btns,
            text="✅ Dejar Activo en 2º Plano y Cerrar",
            command=self._enable_background_and_close,
            bg="#10b981",
            fg="#052e16",
            activebackground="#34d399",
            relief="flat",
            font=("Segoe UI", 8, "bold"),
            padx=10,
            pady=5,
            cursor="hand2",
        ).pack(side="left", expand=True, fill="x", padx=(0, 5))

        tk.Button(
            bg_btns,
            text="🛑 Quitar Proceso y Eliminar Inicio",
            command=self._remove_process_and_startup,
            bg="#7f1d1d",
            fg="#fecaca",
            activebackground="#991b1b",
            relief="flat",
            font=("Segoe UI", 8, "bold"),
            padx=10,
            pady=5,
            cursor="hand2",
        ).pack(side="right", expand=True, fill="x", padx=(5, 0))

        # Live Sync Preview Card
        st_frame = tk.Frame(self.root, bg="#0f172a", padx=14, pady=10, highlightthickness=1, highlightbackground=gold)
        st_frame.pack(fill="x", padx=18, pady=(0, 8))
        tk.Label(
            st_frame,
            textvariable=self.status_var,
            bg="#0f172a",
            fg="#6ee7b7",
            font=("Segoe UI", 8, "bold"),
            wraplength=420,
            justify="left",
        ).pack(anchor="w")
        tk.Label(
            st_frame,
            textvariable=self.summary_var,
            bg="#0f172a",
            fg=fg,
            font=("Segoe UI", 8),
            wraplength=420,
            justify="left",
        ).pack(anchor="w", pady=(3, 0))

        # Bottom Actions
        bot = tk.Frame(self.root, bg=bg, padx=18)
        bot.pack(fill="x")
        tk.Button(
            bot,
            text="🔄 Confirmar y Sync",
            command=self._confirm_and_sync,
            bg="#1e293b",
            fg=fg,
            relief="flat",
            font=("Segoe UI", 8, "bold"),
            padx=9,
            pady=4,
            cursor="hand2",
        ).pack(side="left")
        self.update_btn = tk.Button(
            bot,
            textvariable=self.update_btn_var,
            command=self._on_update_clicked,
            bg="#1e293b",
            fg="#93c5fd",
            relief="flat",
            font=("Segoe UI", 8, "bold"),
            padx=9,
            pady=4,
            cursor="hand2",
        )
        self.update_btn.pack(side="left", padx=(6, 0))
        tk.Button(
            bot,
            text="☁️ Supabase",
            command=self._toggle_cloud_panel,
            bg="#1e293b",
            fg=gold,
            relief="flat",
            font=("Segoe UI", 8, "bold"),
            padx=9,
            pady=4,
            cursor="hand2",
        ).pack(side="right")

        # Collapsible Cloud Config
        self.cloud_frame = tk.Frame(self.root, bg=card, padx=14, pady=10, highlightthickness=1, highlightbackground="#23304a")
        tk.Label(self.cloud_frame, text="Supabase URL:", bg=card, fg=muted, font=("Segoe UI", 8)).grid(row=0, column=0, sticky="w")
        tk.Entry(self.cloud_frame, textvariable=self.url_var, bg="#0b111d", fg=fg, relief="flat", width=38).grid(row=0, column=1, padx=6, pady=2, sticky="ew")
        tk.Label(self.cloud_frame, text="Anon Key:", bg=card, fg=muted, font=("Segoe UI", 8)).grid(row=1, column=0, sticky="w")
        tk.Entry(self.cloud_frame, textvariable=self.key_var, bg="#0b111d", fg=fg, relief="flat", width=38).grid(row=1, column=1, padx=6, pady=2, sticky="ew")
        tk.Label(self.cloud_frame, text="Sala:", bg=card, fg=muted, font=("Segoe UI", 8)).grid(row=2, column=0, sticky="w")
        tk.Entry(self.cloud_frame, textvariable=self.room_var, bg="#0b111d", fg=fg, relief="flat", width=20).grid(row=2, column=1, padx=6, pady=2, sticky="w")
        tk.Button(
            self.cloud_frame,
            text="Guardar Nube",
            command=self._save_cloud_and_sync,
            bg=gold,
            fg="#111827",
            relief="flat",
            font=("Segoe UI", 8, "bold"),
            padx=8,
            pady=3,
        ).grid(row=2, column=1, sticky="e", padx=6)
        self.cloud_frame.columnconfigure(1, weight=1)

    def _refresh_radio_colors(self) -> None:
        cur = self.player_var.get()
        for child in self._radio_row.winfo_children():
            if isinstance(child, tk.Radiobutton):
                val = child.cget("value")
                child.configure(fg="#111827" if val == cur else "#f1f5f9")

    def _refresh_bg_status_badge(self) -> None:
        pid = get_running_background_pid()
        reg = is_startup_registered()
        if pid and reg:
            self.bg_badge_var.set(f"🟢 Activo en 2º plano (PID {pid}) · Inicia solo con Windows")
            self.bg_badge_lbl.configure(fg="#6ee7b7")
        elif pid:
            self.bg_badge_var.set(f"🟢 Activo en 2º plano (PID {pid}) · Sin inicio con Windows")
            self.bg_badge_lbl.configure(fg="#ffd166")
        elif reg:
            self.bg_badge_var.set("🟡 Registrado al iniciar Windows (se activará al cerrar)")
            self.bg_badge_lbl.configure(fg="#ffd166")
        else:
            self.bg_badge_var.set("⚪ Detenido · No hay ningún proceso corriendo en 2º plano")
            self.bg_badge_lbl.configure(fg="#94a3b8")

    def _enable_background_and_close(self) -> None:
        pid = self.player_var.get().strip()
        if pid not in PLAYER_DEFAULTS:
            messagebox.showwarning(APP_TITLE, "Primero elige quién eres arriba (Charlie, Kaqui, Berzek o Koke).")
            return
        sav = self.sav_var.get().strip()
        if not self.live_ram_var.get() and (not sav or not Path(sav).exists()):
            messagebox.showwarning(APP_TITLE, "Activa la lectura en vivo de melonDS o selecciona tu archivo .sav.")
            return
        self.confirmed_player = pid
        self.cfg["backgroundEnabled"] = True
        self._save_current_cfg(background_enabled=True, player_confirmed=True)
        set_startup_registered(True)
        spawn_background_watcher()
        self.stop_event.set()
        self.root.destroy()

    def _remove_process_and_startup(self) -> None:
        self._save_current_cfg(background_enabled=False)
        set_startup_registered(False)
        stop_background_watcher()
        self._refresh_bg_status_badge()
        self.status_var.set("🛑 Proceso en segundo plano detenido y eliminado del inicio de Windows.")

        wipe = messagebox.askyesno(
            APP_TITLE,
            "Se detuvo el proceso en segundo plano y se quitó del inicio de Windows.\n"
            "Ya no queda nada corriendo en tu PC.\n\n"
            "¿Quieres borrar también tu configuración guardada y cerrar la ventana (listo para borrar el .exe)?",
        )
        if wipe:
            try:
                appdata = get_appdata_dir()
                for item in appdata.iterdir():
                    item.unlink(missing_ok=True)
                appdata.rmdir()
            except Exception:
                pass
            self.stop_event.set()
            self.root.destroy()

    def _toggle_cloud_panel(self) -> None:
        self.cloud_visible = not self.cloud_visible
        if self.cloud_visible:
            self.root.geometry("485x655")
            self.cloud_frame.pack(fill="x", padx=18, pady=(8, 10))
        else:
            self.cloud_frame.pack_forget()
            self.root.geometry("485x540")

    def _browse_sav(self) -> None:
        chosen = filedialog.askopenfilename(
            title="Selecciona tu archivo .sav de Pokémon HeartGold (melonDS)",
            filetypes=[("Partida melonDS / NDS", "*.sav *.dsv"), ("Todos los archivos", "*.*")],
        )
        if chosen:
            self.sav_var.set(chosen)
            self._save_current_cfg()
            if self.confirmed_player:
                self._force_sync()

    def _on_player_clicked(self) -> None:
        new_pid = self.player_var.get().strip()
        if self.confirmed_player and new_pid != self.confirmed_player:
            old_name = PLAYER_DEFAULTS[self.confirmed_player]["name"]
            new_name = PLAYER_DEFAULTS[new_pid]["name"]
            ok = messagebox.askyesno(
                APP_TITLE,
                f"⚠️ Estabas sincronizando como {old_name}.\n\n"
                f"¿Seguro que quieres cambiar a {new_name}?\n"
                f"Solo cambia esto si realmente eres {new_name}: si eliges el nombre de un amigo "
                f"sobreescribirás su partida en la página.",
            )
            if not ok:
                self.player_var.set(self.confirmed_player)
                self._refresh_radio_colors()
                return
            self.confirmed_player = ""
        self._refresh_radio_colors()
        self._save_current_cfg(player_confirmed=bool(self.confirmed_player))
        if not self.confirmed_player and new_pid in PLAYER_DEFAULTS:
            p_label = PLAYER_DEFAULTS[new_pid]["name"]
            self.status_var.set(f"⚠️ Seleccionaste {p_label} (sin subir aún). Presiona 'Confirmar y Sync' o 'Dejar Activo en 2º Plano'.")

    def _on_rule_changed(self) -> None:
        self._save_current_cfg()
        if self.confirmed_player:
            self._force_sync()

    def _confirm_and_sync(self) -> None:
        pid = self.player_var.get().strip()
        if pid not in PLAYER_DEFAULTS:
            messagebox.showwarning(APP_TITLE, "Primero elige quién eres arriba (Charlie, Kaqui, Berzek o Koke).")
            return
        self.confirmed_player = pid
        self._save_current_cfg(player_confirmed=True)
        self._force_sync()

    def _save_cloud_and_sync(self) -> None:
        self._save_current_cfg()
        if self.confirmed_player:
            self._force_sync()
        messagebox.showinfo(APP_TITLE, "Configuración de nube guardada.")

    def _save_current_cfg(self, background_enabled: bool | None = None, player_confirmed: bool | None = None) -> None:
        if background_enabled is None:
            background_enabled = bool(self.cfg.get("backgroundEnabled", True))
        if player_confirmed is None:
            player_confirmed = bool(self.confirmed_player and self.confirmed_player == self.player_var.get().strip())
        self.cfg = {
            "playerId": self.player_var.get().strip(),
            "playerConfirmed": bool(player_confirmed),
            "savPath": self.sav_var.get().strip(),
            "box18IsDead": self.box18_var.get(),
            "liveRamEnabled": self.live_ram_var.get(),
            "backgroundEnabled": background_enabled,
            "supabaseUrl": self.url_var.get().strip(),
            "supabaseAnonKey": self.key_var.get().strip(),
            "roomId": self.room_var.get().strip() or "hg-johto-locke",
            "updateManifestUrl": self.cfg.get("updateManifestUrl") or DEFAULT_UPDATE_MANIFEST_URL,
        }
        save_user_settings(self.cfg)

    def _on_update_clicked(self) -> None:
        if self.update_busy:
            return
        if self.pending_update:
            self._prompt_and_install_update(self.pending_update)
        else:
            self.update_busy = True
            self.update_btn_var.set("⏳ Buscando...")
            threading.Thread(target=self._check_update_worker, args=(False,), daemon=True).start()

    def _check_update_worker(self, silent: bool) -> None:
        manifest_url = self.cfg.get("updateManifestUrl") or DEFAULT_UPDATE_MANIFEST_URL
        try:
            manifest = fetch_update_manifest(manifest_url)
            remote_ver = str(manifest.get("version") or "").strip()
            dl_url = str(manifest.get("downloadUrl") or "").strip()
            if remote_ver and dl_url and is_newer_version(remote_ver, APP_VERSION):
                self.pending_update = manifest
                def _show_available() -> None:
                    self.update_busy = False
                    self.update_btn_var.set(f"⬆️ Actualizar a v{remote_ver}")
                    self.update_btn.configure(bg="#f5b942", fg="#111827")
                    if not silent:
                        self._prompt_and_install_update(manifest)
                    else:
                        self.status_var.set(f"✨ Nueva versión v{remote_ver} disponible — haz clic en Actualizar.")
                self.root.after(0, _show_available)
            else:
                def _up_to_date() -> None:
                    self.update_busy = False
                    self.update_btn_var.set("⬆️ Buscar Update")
                    if not silent:
                        messagebox.showinfo(
                            APP_TITLE,
                            f"Ya tienes la última versión instalada (v{APP_VERSION}).",
                        )
                self.root.after(0, _up_to_date)
        except Exception as exc:
            def _on_err() -> None:
                self.update_busy = False
                self.update_btn_var.set("⬆️ Buscar Update")
                if not silent:
                    messagebox.showwarning(
                        APP_TITLE,
                        f"No se pudo revisar actualizaciones ahora:\n{exc}",
                    )
            self.root.after(0, _on_err)

    def _prompt_and_install_update(self, manifest: dict[str, Any]) -> None:
        remote_ver = str(manifest.get("version") or "")
        notes = str(manifest.get("notes") or "Mejoras y correcciones de sincronización.")
        dl_url = str(manifest.get("downloadUrl") or "")
        sha256 = manifest.get("sha256")

        confirm = messagebox.askyesno(
            APP_TITLE,
            f"Hay una nueva versión disponible: v{remote_ver} (actual: v{APP_VERSION}).\n\n"
            f"Cambios:\n{notes}\n\n"
            "¿Descargar y actualizar ahora?\n"
            "(Se mantendrán intactos tu jugador, tu archivo .sav y la conexión a Supabase.)",
        )
        if not confirm:
            return

        self.update_busy = True
        self.update_btn_var.set("⬇️ Descargando...")
        self.status_var.set(f"⬇️ Descargando v{remote_ver}...")

        def _install() -> None:
            try:
                self._save_current_cfg()
                download_and_launch_updater(dl_url, expected_sha256=sha256)
                def _finish_exit() -> None:
                    self.stop_event.set()
                    self.root.destroy()
                self.root.after(0, _finish_exit)
            except Exception as exc:
                def _fail() -> None:
                    self.update_busy = False
                    self.update_btn_var.set(f"⬆️ Actualizar a v{remote_ver}")
                    self.status_var.set(f"⚠️ Error al actualizar: {exc}")
                    messagebox.showerror(APP_TITLE, f"No se pudo completar la actualización:\n{exc}")
                self.root.after(0, _fail)

        threading.Thread(target=_install, daemon=True).start()

    def _force_sync(self) -> None:
        self.last_hash = None
        self.last_fp = None
        self.last_push_ts = 0.0
        self.last_mtime = 0.0

    def _preview_watch_loop(self) -> None:
        while not self.stop_event.is_set():
            parsed: dict[str, Any] | None = None
            src_label = ".sav"
            from_ram = False

            if self.live_ram_var.get():
                try:
                    parsed = self.ram_reader.read_live_save(self.gamedata, box18_is_dead=self.box18_var.get())
                    if parsed is not None:
                        from_ram = True
                        src_label = parsed.get("source", "RAM")
                except Exception:
                    parsed = None

            if not from_ram:
                sav_path_str = self.sav_var.get().strip()
                if sav_path_str:
                    p = Path(sav_path_str)
                    if p.exists() and p.is_file():
                        try:
                            mtime = p.stat().st_mtime
                            if mtime != self.last_mtime:
                                time.sleep(0.45)
                                raw = p.read_bytes()
                                digest = hashlib.sha256(raw).hexdigest()
                                self.last_mtime = p.stat().st_mtime
                                if digest != self.last_hash:
                                    parsed = parse_hgss_save(raw, self.gamedata, box18_is_dead=self.box18_var.get())
                                    self.last_hash = digest
                        except Exception as exc:
                            self.root.after(0, lambda msg=str(exc): self.status_var.set(f"⚠️ Error leyendo .sav: {msg}"))
                    else:
                        self.root.after(0, lambda: self.status_var.set("⚠️ No se encuentra el archivo .sav seleccionado."))

            if parsed is not None:
                try:
                    fp = compute_snapshot_fingerprint(parsed)
                    now_ts = time.time()
                    if not self.confirmed_player or self.confirmed_player != self.player_var.get().strip():
                        # Show local preview only — NEVER push until the player explicitly confirms who they are!
                        lives_left = max(0, 10 - len(parsed["dead"]))
                        team_names = ", ".join("🥚 Huevo" if m.get("isEgg") else f"{m['nickname']} (Nv.{m['level']})" for m in parsed["party"]) or "Sin equipo"
                        sel = self.player_var.get().strip()
                        hint = (
                            f"⚠️ Vista previa local ({src_label}) · Presiona 'Confirmar y Sync' como {PLAYER_DEFAULTS[sel]['name']} para subir."
                            if sel in PLAYER_DEFAULTS
                            else f"⚠️ Vista previa local ({src_label}) · Elige tu nombre arriba antes de sincronizar."
                        )
                        self.root.after(0, lambda h=hint: self.status_var.set(h))
                        self.root.after(
                            0,
                            lambda ll=lives_left, b=len(parsed["badges"]), bx=len(parsed["box"]), dd=len(parsed["dead"]), tn=team_names: self.summary_var.set(
                                f"❤️ {ll}/10 vidas · 🏅 {b} medallas · 📦 {bx} caja · 🪦 {dd} caídos\n"
                                f"Equipo: {tn}"
                            ),
                        )
                    elif fp != self.last_fp and (now_ts - self.last_push_ts >= 2.0 or not from_ram):
                        self._publish_parsed(parsed, fp, src_label)
                except Exception as exc:
                    self.root.after(0, lambda msg=str(exc): self.status_var.set(f"⚠️ Error sincronizando: {msg}"))

            self.root.after(0, self._refresh_bg_status_badge)
            time.sleep(1.5)

    def _publish_parsed(self, parsed: dict[str, Any], fp: str, src_label: str) -> None:
        player_id = self.player_var.get()
        lives_left = max(0, 10 - len(parsed["dead"]))
        team_names = ", ".join("🥚 Huevo" if m.get("isEgg") else f"{m['nickname']} (Nv.{m['level']})" for m in parsed["party"]) or "Sin equipo"

        sb_url = self.url_var.get().strip()
        sb_key = self.key_var.get().strip()
        room_id = self.room_var.get().strip() or "hg-johto-locke"

        wrote_local = try_write_local_bridge(player_id, parsed)
        if sb_url and sb_key:
            push_player_to_supabase(sb_url, sb_key, room_id, player_id, parsed)
            mode_str = f"{src_label} → {room_id}"
        elif wrote_local:
            mode_str = f"{src_label} (Local)"
        else:
            mode_str = src_label

        self.last_fp = fp
        self.last_push_ts = time.time()
        now_hms = time.strftime("%H:%M:%S")
        p_label = PLAYER_DEFAULTS[player_id]["name"]
        self.root.after(0, lambda: self.status_var.set(f"🟢 En vivo {now_hms} como {p_label} · {mode_str}"))
        self.root.after(
            0,
            lambda: self.summary_var.set(
                f"❤️ {lives_left}/10 vidas · 🏅 {len(parsed['badges'])} medallas · 📦 {len(parsed['box'])} caja · 🪦 {len(parsed['dead'])} caídos\n"
                f"Equipo: {team_names}"
            ),
        )

    def _on_close(self) -> None:
        if get_user_config_path().exists():
            self._save_current_cfg()
            if self.cfg.get("backgroundEnabled") and is_startup_registered():
                spawn_background_watcher()
        self.stop_event.set()
        self.root.destroy()


def main() -> None:
    if "--background" in sys.argv:
        run_headless_background_daemon()
        return

    root = tk.Tk()
    HGLockeSyncApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()
