@echo off
setlocal
rem Keep Qt WebEngine outside project folders whose names contain non-ASCII characters.
set "VENV=%LOCALAPPDATA%\E57Viewer\venv"
set "PY=%VENV%\Scripts\python.exe"
if exist "%PY%" goto dependencies
py -3.11 -m venv "%VENV%"
if errorlevel 1 (
    echo Install 64-bit Python 3.11 with the Windows Python launcher enabled.
    goto failed
)
:dependencies
if not exist "%VENV%\twinstudio-laz.ready" (
    "%PY%" -m pip install -r "%~dp0requirements.txt"
    if errorlevel 1 goto failed
    type nul > "%VENV%\twinstudio-laz.ready"
)
if "%~1"=="" (
    "%PY%" "%~dp0viewer.py"
) else (
    "%PY%" "%~dp0viewer.py" %*
)
if errorlevel 1 goto failed
exit /b 0
:failed
pause
exit /b 1
