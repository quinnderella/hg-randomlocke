@echo off
cd /d "%~dp0"
python -m PyInstaller --noconfirm --clean --onefile --windowed ^
  --name HGLockeSync ^
  --add-data "..\js\gamedata.js;." ^
  hg_locke_sync_app.py
copy /Y sync-config.json dist\sync-config.json >nul
echo Built dist\HGLockeSync.exe successfully.
