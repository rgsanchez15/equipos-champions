@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Falta Node.js. Descargalo de https://nodejs.org ^(boton LTS^), instalalo y vuelve a abrir este archivo.
  pause
  exit /b 1
)
node -e "process.exit(+process.versions.node.split('.')[0] < 24)"
if errorlevel 1 (
  echo Tu Node.js es antiguo. Instala la version LTS de https://nodejs.org y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist node_modules call npm install
rem si no hay internet, se usan los ultimos datos descargados
node scripts/datos.mjs --si-hace-falta
call npm start
pause
