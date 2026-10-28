@echo off
chcp 65001 >nul
title بناء حزمة تثبيت ويندوز (Hesba-Setup.exe)
echo =========================================================
echo    بناء وتوليد ملف التثبيت التنفيذي لمنظومة حِسبة POS
echo =========================================================

echo [1/3] تنصيب الحزم البرمجية...
call npm install

echo [2/3] بناء ملفات الويب والواجهة (Vite Production Build)...
call npm run build

echo [3/3] تحزيم البرنامج وتوليد ملف التثبيت بواسطة Electron Builder...
npx electron-builder --win nsis --config electron-builder.json

echo =========================================================
echo [✓] اكتمل البناء بنجاح!
echo ستجد ملف التثبيت في المجلد: dist-electron\Hesba-Setup.exe
echo =========================================================
pause
