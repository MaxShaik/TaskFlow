@echo off
cd /d "%~dp0"
if not exist .env (echo Run SETUP.cmd first. & pause & exit /b 1)
echo Open http://localhost:3000 after the server starts.
call npm.cmd start
pause
