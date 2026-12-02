@echo off
setlocal
if /i "%~1"=="--install" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-mcode.ps1"
  exit /b
)
call "%~dp0bin\mcode.cmd" %*
exit /b %ERRORLEVEL%
