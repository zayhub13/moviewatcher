@echo off
cd /d "%~dp0"
start "" "http://127.0.0.1:4392/"
node --watch server.cjs --desktop
pause
