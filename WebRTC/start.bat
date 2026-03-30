@echo off
echo ========================================
echo   MeetNow - WebRTC Video Conferencing
echo ========================================
echo.
echo Starting Backend Server (Port 5000)...
start "Backend - MeetNow" cmd /k "cd /d %~dp0backend && node server.js"

echo Waiting for backend to start...
timeout /t 3 /nobreak > nul

echo Starting Frontend (Port 3000)...
start "Frontend - MeetNow" cmd /k "cd /d %~dp0frontend && npm start"

echo.
echo ========================================
echo   Both servers are starting!
echo   Backend:  http://localhost:5000
echo   Frontend: http://localhost:3000
echo ========================================
echo.
echo Press any key to exit this window...
pause > nul
