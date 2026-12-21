@echo off
setlocal
rem ============================================================
rem  V13 TRIAL - step 2: start the V13 trial server on this PC.
rem  Always uses C:\FoundryV13Trial as its data folder and port 30013, so it never
rem  touches the live server or any other Foundry install on this PC.
rem  Open http://localhost:30013 in a browser after it starts.
rem  Close this window to stop the trial server.
rem ============================================================

set "TRIAL=C:\FoundryV13Trial"
set "APP=%TRIAL%\app"
if not exist "%APP%\main.js" for /d %%D in ("%TRIAL%\app\FoundryVTT*") do if exist "%%D\main.js" set "APP=%%D"

where node >nul 2>&1 || (
  echo Node.js is not installed. Install the Node.js LTS version from nodejs.org, then run this again.
  pause
  exit /b 1
)

if not exist "%APP%\main.js" (
  echo Can't find main.js under %TRIAL%\app.
  echo Unzip the Foundry V13 "Node.js" download from foundryvtt.com into %TRIAL%\app.
  pause
  exit /b 1
)

if not exist "%TRIAL%\Data\worlds\mf-cpr" (
  echo No trial copy found. Run V13-Trial-1-Download.bat first.
  pause
  exit /b 1
)

echo Starting Foundry V13 TRIAL on http://localhost:30013  (data: %TRIAL%)
node --version
node "%APP%\main.js" --dataPath="%TRIAL%" --port=30013 --noupnp
pause
