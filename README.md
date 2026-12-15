# HeartGold Randomlocke — Live Dashboard & melonDS Auto-Sync

Zero-manual live web dashboard and portable Windows background watcher (`HGLockeSync.exe`) for a 4-player **Pokémon HeartGold Randomlocke** campaign on **melonDS** featuring **Charlie**, **Kaqui**, **Berzek**, and **Koke** (15 lives each + post-gym PvP scoreboard).

## How It Works (Zero Manual Entry)

1. **Web Dashboard (`index.html`)**: Clean live view with two tabs:
   - **Progreso en Vivo**: Displays each player's 15 lives, Johto badges, active 6-Pokémon party (with live HP bars, level, shiny indicator, and click-to-inspect moves/ability/nature/item), collapsible PC Box & Fallen drawers, and 1-click **Copy Showdown** button.
   - **Peleas Post-Gimnasio**: Per-gym Round Robin / match scoreboard and global PvP standings.
2. **melonDS Auto-Sync Watcher (`watcher/dist/HGLockeSync.exe`)**:
   - Portable standalone Windows executable (no Python required for friends).
   - **Set-and-forget Background Mode**: On Day 1, each player opens `HGLockeSync.exe` once, clicks who they are (`Charlie`, `Kaqui`, `Berzek`, or `Koke`), selects their melonDS `.sav` file, and clicks **`✅ Dejar Activo en 2º Plano y Cerrar`**. It runs invisibly in the background (`--background`) and starts automatically with Windows (`HKCU\...\Run\HGLockeSync`) so they never have to remember to open it again.
   - **Clean Process Removal / Uninstall**: Whenever the campaign pauses or ends, opening `HGLockeSync.exe` and clicking **`🛑 Quitar Proceso y Eliminar Inicio`** immediately kills the background process, deletes the Windows startup entry, and optionally wipes `%APPDATA%\HGLockeSync` so the `.exe` can be deleted cleanly without file-in-use locks.
   - Every time they save in-game (`START → Save`), `HGLockeSync.exe` detects the `.sav` flush, decrypts `SAV4HGSS` / `PK4` blocks, counts any Pokémon placed in **Box 18** (or any box named `MUERTOS` / `RIP` / `DEAD`) as fallen (`-1` life), and pushes their live state to the shared Supabase room automatically.

## Setup for the 4 Friends (GitHub Pages + Free Supabase)

1. Create a free project at [supabase.com](https://supabase.com), open **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
2. Copy your **Project URL** and **anon public key** from *Project Settings → API*.
3. Paste those values into:
   - [`js/config.js`](js/config.js) (for the GitHub Pages web dashboard)
   - [`watcher/dist/sync-config.json`](watcher/dist/sync-config.json) (next to `HGLockeSync.exe`)
4. Zip `HGLockeSync.exe` + `sync-config.json` and share the zip on Discord. Your friends just unzip, pick their nickname, select their `.sav` file, and play melonDS!

## Tests & Rebuilding

```bash
node tests/test_engine.js
node tests/test_sync_and_ui.js
python tests/test_python_watcher.py
watcher\build_exe.bat
```
