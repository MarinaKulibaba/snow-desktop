#!/bin/bash
# Подвійний клік — і на екрані йде сніг. Перший запуск завантажує Electron (~100 МБ), це хвилина-дві.
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v npm >/dev/null 2>&1; then
  osascript -e 'display dialog "Для запуску потрібен Node.js. Зараз відкриється nodejs.org — завантаж версію LTS, встанови й запусти цей файл ще раз." buttons {"OK"} default button 1 with title "Сніг на робочому столі"'
  open "https://nodejs.org/uk/download"
  exit 1
fi
if [ ! -d node_modules/electron ]; then
  echo "Перший запуск: завантажую Electron…"
  npm install --no-audit --no-fund || { echo "Не вдалося встановити. Перевір інтернет і спробуй ще раз."; read -n 1; exit 1; }
fi
nohup npm start >/dev/null 2>&1 &
echo "Готово! Шукай сніжинку в рядку меню зверху. Це вікно можна закрити."
sleep 2
osascript -e 'tell application "Terminal" to close (every window whose name contains "Запустити сніг")' >/dev/null 2>&1 &
