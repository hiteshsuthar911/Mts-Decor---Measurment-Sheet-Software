@echo off
:: ========================================================================
::            MTS DECOR — WINDOWS UNINSTALL & CLEANUP UTILITY
:: ========================================================================
title MTS Decor — Uninstaller
cls
echo ========================================================================
echo                 MTS DECOR — SOFTWARE UNINSTALLER
echo ========================================================================
echo.
echo  This tool will uninstall MTS Decor and remove program shortcuts.
echo.

:: 1. Terminate any running MTS Decor processes
echo  [1/3] Closing any running instances of MTS Decor...
taskkill /f /im "MTS Decor.exe" >nul 2>&1
timeout /t 1 /nobreak >nul

:: 2. Locate official uninstaller
echo  [2/3] Searching for installed uninstaller...

set "UNINST="
if exist "%LOCALAPPDATA%\Programs\mts-decor-software\Uninstall MTS Decor.exe" (
    set "UNINST=%LOCALAPPDATA%\Programs\mts-decor-software\Uninstall MTS Decor.exe"
) else if exist "%ProgramFiles%\MTS Decor\Uninstall MTS Decor.exe" (
    set "UNINST=%ProgramFiles%\MTS Decor\Uninstall MTS Decor.exe"
) else if exist "%ProgramFiles(x86)%\MTS Decor\Uninstall MTS Decor.exe" (
    set "UNINST=%ProgramFiles(x86)%\MTS Decor\Uninstall MTS Decor.exe"
) else if exist "%LOCALAPPDATA%\mts-decor-software\Uninstall MTS Decor.exe" (
    set "UNINST=%LOCALAPPDATA%\mts-decor-software\Uninstall MTS Decor.exe"
)

if defined UNINST (
    echo  Found official uninstaller:
    echo  "%UNINST%"
    echo.
    echo  Launching Windows Uninstallation Wizard...
    start "" /wait "%UNINST%"
    echo.
    echo  [3/3] Official uninstallation completed.
) else (
    echo.
    echo  [!] Official uninstaller was not found in default directories.
    echo      Attempting deep cleanup of application folders...
    echo.
    if exist "%LOCALAPPDATA%\Programs\mts-decor-software" (
        rmdir /s /q "%LOCALAPPDATA%\Programs\mts-decor-software"
        echo  - Removed: %LOCALAPPDATA%\Programs\mts-decor-software
    )
    if exist "%ProgramFiles%\MTS Decor" (
        rmdir /s /q "%ProgramFiles%\MTS Decor"
        echo  - Removed: %ProgramFiles%\MTS Decor
    )
    if exist "%APPDATA%\Microsoft\Windows\Start Menu\Programs\MTS Decor.lnk" (
        del /f /q "%APPDATA%\Microsoft\Windows\Start Menu\Programs\MTS Decor.lnk"
        echo  - Removed Start Menu Shortcut
    )
    if exist "%USERPROFILE%\Desktop\MTS Decor.lnk" (
        del /f /q "%USERPROFILE%\Desktop\MTS Decor.lnk"
        echo  - Removed Desktop Shortcut
    )
    if exist "%PUBLIC%\Desktop\MTS Decor.lnk" (
        del /f /q "%PUBLIC%\Desktop\MTS Decor.lnk"
        echo  - Removed Public Desktop Shortcut
    )
    echo  [3/3] Manual cleanup completed.
)

echo.
echo ========================================================================
echo  MTS Decor has been successfully uninstalled from this computer.
echo ========================================================================
echo.
pause
