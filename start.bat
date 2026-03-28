@echo off
echo Starting Conference Hub...
echo.

echo [1/2] Starting backend server on port 8080...
echo       (If already running, this will exit cleanly)
start "Backend - Conference Hub" cmd /k "cd /d %~dp0 && node backend/server.cjs"
timeout /t 2 /nobreak >nul

echo [2/2] Starting frontend dev server...
start "Frontend - Conference Hub" cmd /k "cd /d %~dp0 && npm run dev"
timeout /t 3 /nobreak >nul

echo.
echo ✅ Done! Open the URL shown in the "Frontend" window (usually http://localhost:5173)
echo.
pause
