@echo off
setlocal
cd /d "%~dp0"
if not exist ".env" (
  echo Copy .env.example to .env and configure MySQL before starting.
  pause
  exit /b 1
)
if not exist "node_modules\mysql2" (
  call npm.cmd install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo Open http://localhost:3000 after "Lux Drive is ready" appears.
call npm.cmd start
if errorlevel 1 pause
