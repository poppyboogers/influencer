@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-stream.ps1" -Layout Landscape %*
if errorlevel 1 pause
