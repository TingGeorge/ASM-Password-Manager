@echo off
setlocal

set "TARGET=%~1"
set "IRVINE_DIR=C:\Irvine"
set "VSDEVCMD=%ProgramFiles(x86)%\Microsoft Visual Studio\2022\BuildTools\Common7\Tools\VsDevCmd.bat"

if "%TARGET%"=="" goto :usage

set "ASM_FILE=%TARGET%.asm"
set "OBJ_FILE=%TARGET%.obj"
set "EXE_FILE=%TARGET%.exe"

if not exist "%ASM_FILE%" goto :missing_source
if not exist "%IRVINE_DIR%\Irvine32.inc" goto :missing_include
if not exist "%IRVINE_DIR%\Irvine32.lib" goto :missing_lib

where ml.exe >nul 2>nul
if errorlevel 1 goto :load_tools
goto :check_link

:load_tools
if not exist "%VSDEVCMD%" goto :missing_tools
call "%VSDEVCMD%" -arch=x86 -host_arch=x64 >nul

:check_link
where ml.exe >nul 2>nul
if errorlevel 1 goto :missing_ml
where link.exe >nul 2>nul
if errorlevel 1 goto :missing_link

echo ==== Assembling %ASM_FILE% ====
ml /c /coff /Zi /I"%IRVINE_DIR%" /Fo"%OBJ_FILE%" "%ASM_FILE%"
if errorlevel 1 goto :asm_failed

echo.
echo ==== Linking %OBJ_FILE% ====
link /DEBUG /SUBSYSTEM:CONSOLE /MACHINE:X86 /LIBPATH:"%IRVINE_DIR%" /OUT:"%EXE_FILE%" "%OBJ_FILE%" Irvine32.lib Kernel32.lib User32.lib
if errorlevel 1 goto :link_failed

echo.
echo [SUCCESS] Build completed.
echo Output files:
echo   %OBJ_FILE%
echo   %EXE_FILE%
echo Run it with:
echo   .\%EXE_FILE%
exit /b 0

:usage
echo Usage: build folder\filename without .asm
exit /b 1

:missing_source
echo [ERROR] Source file not found: %ASM_FILE%
exit /b 1

:missing_include
echo [ERROR] Irvine include file not found: %IRVINE_DIR%\Irvine32.inc
exit /b 1

:missing_lib
echo [ERROR] Irvine library not found: %IRVINE_DIR%\Irvine32.lib
exit /b 1

:missing_tools
echo [ERROR] Visual Studio Build Tools were not found.
echo Install the C++ build tools, or open a Developer Command Prompt.
exit /b 1

:missing_ml
echo [ERROR] ml.exe was not found.
echo Install the Visual Studio C++ build tools, or open a Developer Command Prompt.
exit /b 1

:missing_link
echo [ERROR] link.exe was not found.
echo Install the Visual Studio C++ build tools, or open a Developer Command Prompt.
exit /b 1

:asm_failed
echo.
echo [ERROR] Assemble failed. Check the messages above.
exit /b 1

:link_failed
echo.
echo [ERROR] Link failed. Check the messages above.
exit /b 1
