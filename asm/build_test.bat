@echo off
call "%ProgramFiles(x86)%\Microsoft Visual Studio\2022\BuildTools\Common7\Tools\VsDevCmd.bat" -arch=x86 -host_arch=x64 >nul
ml /c /coff /Zi /I"C:\Irvine" /Fo"pb2.obj" "password_backend.asm"
if errorlevel 1 exit /b 1
link /DEBUG /SUBSYSTEM:CONSOLE /MACHINE:X86 /LIBPATH:"C:\Irvine" /OUT:"pb2.exe" "pb2.obj" Irvine32.lib Kernel32.lib User32.lib
