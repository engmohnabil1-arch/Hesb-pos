@echo off
chcp 65001 >nul
title تشغيل منظومة حِسبة POS - وضع الكشك المقيد
echo =========================================================
echo    منظومة حِسبة لإدارة نقاط البيع والمطاعم والتجارة
echo    وضع الكاشير المقيد (Kiosk Mode) + طباعة حرارية صامتة
echo =========================================================

set TARGET_URL=http://localhost:3000
if not "%~1"=="" set TARGET_URL=%~1

:: 1. Search for Google Chrome
set BROWSER_PATH=""
if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    set BROWSER_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"
) else if exist "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" (
    set BROWSER_PATH="C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
) else if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
    set BROWSER_PATH="%LocalAppData%\Google\Chrome\Application\chrome.exe"
) else if exist "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" (
    set BROWSER_PATH="C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
) else if exist "C:\Program Files\Microsoft\Edge\Application\msedge.exe" (
    set BROWSER_PATH="C:\Program Files\Microsoft\Edge\Application\msedge.exe"
)

if %BROWSER_PATH%=="" (
    echo [خطأ] لم يتم العثور على Google Chrome أو Microsoft Edge!
    start %TARGET_URL%
    exit /b
)

echo [✓] تم العثور على المتصفح: %BROWSER_PATH%
echo [✓] بدء تشغيل الكاشير بملء الشاشة مع تفعيل الطباعة الصامتة الفورية...

:: Launch in locked Kiosk mode with silent printing
start "" %BROWSER_PATH% ^
  --app="%TARGET_URL%" ^
  --kiosk ^
  --kiosk-printing ^
  --disable-pinch ^
  --overscroll-history-navigation=0 ^
  --disable-features=TranslateUI ^
  --disable-notifications ^
  --no-first-run ^
  --no-default-browser-check

exit
