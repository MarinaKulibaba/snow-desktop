# Snow Desktop · Magical Christmas Village

Зимова магія для робочого столу Mac: сніг лягає на вікна, папки й Док, трактор його прибирає,
сніговиків можна ліпити мишкою, на шпалерах-містечку світяться вікна будинків і стоїть ялинка.

- `desktop/` — програма для Mac (Electron): прозорий шар поверх екрана, кліки проходять крізь нього.
- `src/` — вебверсія Magical Christmas Village (React + TypeScript + Vite).

## Завантажити
Сторінка **Releases** → `Snow-Desktop-arm64.dmg` (Apple M) або `Snow-Desktop-x64.dmg` (Intel).
Збирається автоматично на GitHub Actions після кожного push у `main`.

## Розробка
    npm install
    npm run dev            # вебверсія містечка
    npm run desktop:build  # сторінка для програми → desktop/app/renderer
    cd desktop/app && npm install && npm start
