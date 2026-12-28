@echo off
cd /d "%~dp0"
echo Anyone on your network can open Jayi without a password.
echo Use only on trusted private Wi-Fi.
pause
node --watch server.cjs --wifi
pause
