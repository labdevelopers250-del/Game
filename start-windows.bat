@echo off
title Snowbound Valley - Local Server
echo Starting Snowbound Valley on http://localhost:8080 ...
echo (For mobile on same Wi-Fi, open http://YOUR-PC-IP:8080)
start "" http://localhost:8080
where python >nul 2>nul
if %errorlevel%==0 (
  cd /d "%~dp0dist"
  python -m http.server 8080 --bind 0.0.0.0
  goto :end
)
where npx >nul 2>nul
if %errorlevel%==0 (
  cd /d "%~dp0dist"
  npx serve -l 8080
  goto :end
)
echo Please install Python 3 or Node.js to start the local server.
pause
:end
