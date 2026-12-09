@echo off
rem Double-click to start the FixZeno server (http://localhost:8000). Keep this window open.
cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" (
  echo First start: installing what the server needs...
  python -m venv .venv
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
)
".venv\Scripts\python.exe" -m uvicorn app.main:app --reload --port 8000
echo.
echo The server has stopped.
pause
