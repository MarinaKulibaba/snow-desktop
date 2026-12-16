import { createRoot } from 'react-dom/client';
import { App, world, game, garlands, events } from './App';
import { createDemoHost } from './demo';
import './style.css';

// In the desktop app the Electron preload provides window.snowAPI; in a browser we fake a desktop.
const demo = !window.snowAPI;
if (demo) document.documentElement.classList.add('is-demo');
const host = window.snowAPI ?? createDemoHost();
createRoot(document.getElementById('root')!).render(<App host={host} demo={demo} />);
if (demo) Object.assign(window, { __w: world, __g: game, __gl: garlands, __e: events });

// demo: let it look like it has been snowing for a while
if (demo) setTimeout(() => {
  for (const s of world.surfs.values()) for (let i = 0; i < s.h.length; i++) s.h[i] = s.max * (s.kind === 'floor' ? 0.35 : 0.5) * (0.8 + Math.random() * 0.4);
}, 400);
