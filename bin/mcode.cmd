@echo off
rem mcode - open Moundshroud Code, the coding agent, in any terminal.
rem This is only a signpost: the program itself is lib\moundshroud-code.js in the folder above.
rem Anything you type after mcode is passed straight through, e.g.   mcode --dir C:\work\site
setlocal
set "APP=%~dp0.."
if not exist "%APP%\lib\moundshroud-code.js" (
  echo mcode: Moundshroud is not where this launcher expects it - looked in "%APP%\lib"
  exit /b 1
)
set "NODE=node"
where node >nul 2>nul || (
  set "NODE=%ProgramFiles%\nodejs\node.exe"
  if not exist "%ProgramFiles%\nodejs\node.exe" (
    >&2 echo mcode requires Node.js 22 or later. Install an LTS release from https://nodejs.org/.
    exit /b 1
  )
)
rem Uncomment the next line to debug input issues:
rem set "MS_DEBUG_INPUT=1"
if not defined MOUNDSHROUD_CODE_DATA_DIR set "MOUNDSHROUD_CODE_DATA_DIR=%APP%\data"
"%NODE%" "%APP%\bin\mcode.js" %*
exit /b %ERRORLEVEL%
