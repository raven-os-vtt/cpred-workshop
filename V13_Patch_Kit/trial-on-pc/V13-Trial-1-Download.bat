@echo off
setlocal
rem ============================================================
rem  V13 TRIAL - step 1: download the live world from the server to this PC.
rem  Only READS from the server. Nothing on the server is changed.
rem  Before running: on the server, run script 0 in the V12 world, then go back to
rem  Setup (no world running) so the world's database files are closed while copying.
rem ============================================================

set "TRIAL=C:\FoundryV13Trial"
set "HOST=YOUR-SERVER-ADDRESS"  &REM public copy: the real address is only in the package Paul gets
set "PORT=22"
set "REMOTE=/home/ubuntu/foundryuserdata"

if exist "%TRIAL%\Data\worlds\mf-cpr" (
  echo A trial copy already exists in %TRIAL%.
  echo To start over, delete %TRIAL%\Data yourself first, then run this again.
  pause
  exit /b 1
)

where scp >nul 2>&1 || (
  echo This PC has no "scp" command. Use Cyberduck or WinSCP instead:
  echo   copy %REMOTE%/Data                     to  %TRIAL%\Data
  echo   copy %REMOTE%/Config/license.json      to  %TRIAL%\Config\license.json
  pause
  exit /b 1
)

set /p "SSHUSER=Server login name (the SFTP/SSH user, e.g. ubuntu): "
if "%SSHUSER%"=="" set "SSHUSER=ubuntu"

echo.
echo Is the server on the Setup screen, with no world running? 
pause

mkdir "%TRIAL%\Config" 2>nul
mkdir "%TRIAL%\app" 2>nul

echo Downloading %REMOTE%/Data (about 13-17 GB). This can take a while.
echo You will be asked for the server password (typed here, not shown).
scp -r -P %PORT% "%SSHUSER%@%HOST%:%REMOTE%/Data" "%TRIAL%\"
if errorlevel 1 (
  echo.
  echo Download failed. Check the login name, password and port, or use Cyberduck/WinSCP as above.
  pause
  exit /b 1
)

echo Copying the Foundry license file...
scp -P %PORT% "%SSHUSER%@%HOST%:%REMOTE%/Config/license.json" "%TRIAL%\Config\license.json"

echo.
echo Done. Trial data is in %TRIAL%. Nothing on the server was changed.
echo Next: unzip the Foundry V13 "Node.js" download into %TRIAL%\app, then run V13-Trial-2-Start.bat.
pause
