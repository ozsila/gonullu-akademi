@echo off
REM Gonullu Akademi - tek tikla baslatma (Windows)
REM Bu dosya client ve server klasorleriyle AYNI klasorde olmalidir.
cd /d "%~dp0"
if not exist "server\package.json" (
  echo HATA: Bu dosyayi client ve server klasorlerinin bulundugu klasore koyun.
  pause
  exit /b 1
)
start "Gonullu Akademi - Sunucu" cmd /k "cd server && npm run dev"
start "Gonullu Akademi - Site" cmd /k "cd client && npm run dev"
echo Baslatiliyor, tarayici birazdan acilacak...
timeout /t 8 /nobreak >nul
start "" http://localhost:5173
