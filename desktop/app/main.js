// Snow on the desktop — a transparent, click-through overlay that sits above all windows.
const { app, BrowserWindow, screen, Tray, Menu, nativeImage, globalShortcut, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { watchWindows, readIcons, readDock, getWallpaper, setWallpaper } = require('./watcher');

const ICON_1X = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABIAAAASCAYAAABWzo5XAAABfElEQVR4XqXUvY+OURAF8N9aX6uiEjSisEEoFSJrhUIjkSg2W4laQ+kPEJ1EIxp/AlFoFbYShd1kC2y58VEoRCFEgZzXXLnvI68sTjLJZObMfeaeufMwGVOY7tLxE9swNmH3H9jJhTMR7etn8AkncApby+Inllw4Qd/xL6Tt2A6s4A3Wsb0sfmLJhdP4I/QtNv8y9mEvHuBLWfzEkgtnWD/WUQ47hAUs4ym2FOM+XlQunHB/E38zI+txEN9xEcfKPz3gjNW1U4/j3oB4o3R5jkeDXLipCaZy4gyuYxcu1ehfdcLvKW3e4lZ1Notz+IzzuJluduIho6uk6BtWS4P4R8vP4V8r32LvsIYLvfJzeIYD3RWu4QOjgrtdPJxwUzM2vUwgDy/XbNhf17iKs+W3wiDc1Ex85UewiCc17vZ6H+Nljf/wQPgxRPhodgWvq4M7HeN2xd4XJ9zhk/k5wm5SS/hYK7JtIyvSo1/arMVJzP/L0jb8929kiL/6sf0AuwFEji2+Bp4AAAAASUVORK5CYII=';
const ICON_2X = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACQAAAAkCAYAAADhAJiYAAAEMklEQVR4XtWXWcimYxjHf/YlkX0KKWtEDmQN0ViKOaIcOKCZUg44ECeyi3IkpYSJlBFqsoRyYJmpOZkhibKcyDb2Gdn3pd/r+uv2eN7n+97ndcC/vp6377nu+/pf2/++H/gfY0tgixH8XTNm3SC2GkGkCwP6V5DojgP2rmi3hqkZ094AktFdgB2KydyZcgOdXwP8Ctw4IsQHgFeAUyuYuUgl0ieA34FNwP7A8cARMIm+dWBWdgVOAg4pm+9q7aUVzFzlT933Bb6ojZ8E3gN+A1aVE7ModgJeK7vVwKP1+6XK9NjB+Bt0ZiauBX4qB5bPjF3eEErkjxfZr8r+e+CoDvGpWKjzM7JrgAvKQciIF2tnyaV0G+r3jsA2wOfAZcCDRXR0D4XskZUNnfoXQp8AuzXTkwydVja/AD931h5Q9lMTkdr3IVF/DJwHnFPNfHg5Edq4ecga/ZswaWT7SUjsDeDZeaesL7VmYRnwY5G4o5mcBHdTvdsMXAEcVro0F0ImPSSRSICQiFmR2NFN5AfDpIl9d1WHgYTdL5M2cy/t3qMbbiYxtWZjNekLjeOHi4wl2raaWvs4n0mDNHYqfBrpB8AlDalkabtysKKcq0dn1minl85vxjxZTklPBJ4Ctu9kbBCPNY16w4Cl2ZHE6zAZd8k9PWB/FvBZrbm/zy6sfZ5QadaBZ8/Zla3rgf1KlS2ZTs2W4+/keEbZuIHCaEm1ccJ8usas3VVGCuw7JRtm0L2+lGhq6waOt3XvQuOFap9SSdiR/7Znnz07cvF+3QLkoKo7HJKaQEIZZTePoBmZf3E47blYOzM2bQ85/FWyr4EzqqnFRZViG1jcDDxfI6vzKK3Ke2ezj87WwqS3Ut48TwGWVhndw0P61WrsH0oupuLuisRaXzzQpLdX/b8B3q416wfs72ky9MjwXP3ZJza3Tw9GR9OGFZGDVhqOaU7/q4F9mrJfV5E72u7p+mT1ypKUQ+udfTt0hP0D2Sgq6wb+z9JYog+BvWrVLfW/T4ElHXVvL/sR3UUjiyPz3QjssTSnv4XZ8/RXwX13X/0/6h7FbgOcC27oSe+BqUSkgeMwpC+sd46/B3GfZMx8jolk50DgtpqI9n7jIXpsk52skcDLTQZV8XuBc2GiRaO/09rRbrVDUuqJgnlyQyhR2x9e3hztru542QvxXgxdYd1QJ0r8Q8DKmo4cBa5VW0QaXniMpMm1NYB3K2te3rR179FIb5ze3HWM3E39PEpDx86LvxlVm+wjM+mlbedZx7sPqbdfHRG+54BnyqmfPLmqhpCfRpJ9C7i17Lzo+yk1WK7FIE6iL6bfRj6o+sfzpy27AUjej0jLKVnLZMa80mQiRyMZshnXweSzeFYsBz6q8zHX2LmQ6TE6+yAN3F5NW3Tfe0DvMReDHgxN42Kx0J1qZowVtLHr/hv4A9BzEDLd268rAAAAAElFTkSuQmCC';

let win = null, tray = null;
const state = { mode: 'normal', snow: 2, sound: false, icons: true, autoTractor: true, village: false, prevWallpaper: null };
let windows = [], icons = [], dock = null;
// macOS keeps the desktop picture by path, so copy ours out of the app to a stable place first
function villageFile() {
  const dst = path.join(app.getPath('userData'), 'magical-village.jpg');
  try { if (!fs.existsSync(dst)) fs.copyFileSync(path.join(__dirname, 'wallpaper', 'magical-village.jpg'), dst); } catch (e) { console.error('[wallpaper copy]', e.message); }
  return dst;
}
const SAVED = () => path.join(app.getPath('userData'), 'settings.json');
function loadSettings() { try { Object.assign(state, JSON.parse(fs.readFileSync(SAVED(), 'utf8')), { mode: 'normal' }); } catch { /* first run */ } }
function saveSettings() { try { fs.mkdirSync(path.dirname(SAVED()), { recursive: true }); fs.writeFileSync(SAVED(), JSON.stringify(state)); } catch { /* ignore */ } }

app.setName('Сніг на робочому столі');
if (!app.requestSingleInstanceLock()) app.quit();

function display() { return screen.getPrimaryDisplay(); }

function createOverlay() {
  const d = display();
  win = new BrowserWindow({
    x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
    transparent: true, frame: false, hasShadow: false, resizable: false, movable: false,
    focusable: false, skipTaskbar: true, fullscreenable: false, enableLargerThanScreen: true,
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.setBounds(d.bounds);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.on('did-finish-load', () => {
    send('cmd', 'snow', state.snow);
    send('cmd', 'sound', state.sound);
    send('cmd', 'auto-tractor', state.autoTractor);
    send('cmd', 'houses', state.village);
    send('cmd', 'auto-events', state.autoEvents !== false);
    send('cmd', 'fights', state.fights !== false);
    send('cmd', 'cat-on', state.catOn !== false);
    send('cmd', 'car-on', state.carOn !== false);
    send('cmd', 'yeti-on', state.yetiOn !== false);
  });
}

function send(ch, ...a) { if (win && !win.isDestroyed()) win.webContents.send(ch, ...a); }

function pushDesktop() {
  const d = display();
  const ox = d.bounds.x, oy = d.bounds.y;
  const wa = d.workArea;
  // snow falls to the bottom of the screen and piles on top of the Dock.
  // If macOS did not let us read the Dock, fall back to a snow line along the Dock's top edge.
  const dockAtBottom = wa.y + wa.height < d.bounds.y + d.bounds.height - 2;
  const floorY = dock || !dockAtBottom ? d.bounds.height - 1 : wa.y + wa.height - oy;
  const inScreen = (r) => r.x + r.w > ox && r.x < ox + d.bounds.width && r.y + r.h > oy && r.y < oy + d.bounds.height;
  send('desktop', {
    windows: windows.filter(inScreen).map((r) => ({ ...r, x: r.x - ox, y: r.y - oy })),
    icons: state.icons ? icons.map((r) => ({ ...r, x: r.x - ox, y: r.y - oy })) : [],
    floorY,
    dock: dock && dock.w > 40 ? { ...dock, x: dock.x - ox, y: dock.y - oy } : undefined,
  });
}

function setMode(m) {
  state.mode = m;
  if (!win) return;
  if (m === 'play') {
    win.setIgnoreMouseEvents(false);
    win.setFocusable(true);
    win.focus();
  } else {
    win.setIgnoreMouseEvents(true, { forward: true });
    win.setFocusable(false);
  }
  send('cmd', 'mode', m);
  buildMenu();
}

function buildMenu() {
  const snowItem = (label, v) => ({ label, type: 'radio', checked: state.snow === v, click: () => { state.snow = v; send('cmd', 'snow', v); saveSettings(); } });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: state.mode === 'play' ? 'Закінчити гру  (Esc)' : 'Грати: рогатка, трактор  (⌃⌥S)', click: () => setMode(state.mode === 'play' ? 'normal' : 'play') },
    { label: 'Рогатка', click: () => { setMode('play'); send('cmd', 'sling'); } },
    { label: 'Викликати трактор', click: () => send('cmd', 'tractor') },
    { label: 'Струсити сніг з вікон', click: () => send('cmd', 'shake') },
    { label: 'Повісити гірлянди', click: () => { setMode('play'); send('cmd', 'garland'); } },
    { label: 'Показати / сховати ялинку', click: () => send('cmd', 'tree') },
    { label: 'Покликати машинку', click: () => send('cmd', 'car') },
    { label: 'Покликати лісоруба', click: () => send('cmd', 'lumber') },
    { type: 'separator' },
    { label: 'Снігопад', submenu: [snowItem('Без снігу', 0), snowItem('Легкий', 1), snowItem('Помірний', 2), snowItem('Хуртовина', 3)] },
    { label: 'Трактор прибирає сам', type: 'checkbox', checked: state.autoTractor, click: (i) => { state.autoTractor = i.checked; send('cmd', 'auto-tractor', i.checked); } },
    { label: 'Кіт', type: 'checkbox', checked: state.catOn !== false, click: (i) => { state.catOn = i.checked; send('cmd', 'cat-on', i.checked); saveSettings(); } },
    { label: 'Літаюча машинка', type: 'checkbox', checked: state.carOn !== false, click: (i) => { state.carOn = i.checked; send('cmd', 'car-on', i.checked); saveSettings(); } },
    { label: 'Єті-лісоруб', type: 'checkbox', checked: state.yetiOn !== false, click: (i) => { state.yetiOn = i.checked; send('cmd', 'yeti-on', i.checked); saveSettings(); } },
    { label: 'Машинка та єті приходять самі', type: 'checkbox', checked: state.autoEvents !== false, click: (i) => { state.autoEvents = i.checked; send('cmd', 'auto-events', i.checked); saveSettings(); } },
    { label: 'Сніговики граються в сніжки', type: 'checkbox', checked: state.fights !== false, click: (i) => { state.fights = i.checked; send('cmd', 'fights', i.checked); saveSettings(); } },
    { label: 'Шпалери «Чарівне містечко»', type: 'checkbox', checked: state.village, click: (i) => toggleVillage(i.checked) },
    { label: 'Сніг на папках', type: 'checkbox', checked: state.icons, click: (i) => { state.icons = i.checked; if (!i.checked) icons = []; } },
    { label: 'Звук', type: 'checkbox', checked: state.sound, click: (i) => { state.sound = i.checked; send('cmd', 'sound', i.checked); saveSettings(); } },
    { label: 'Запускати разом із Mac', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, enabled: app.isPackaged, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Прибрати весь сніг', click: () => send('cmd', 'clear') },
    { label: 'Прибрати сніговиків', click: () => send('cmd', 'snowmen-clear') },
    { type: 'separator' },
    { label: 'Вийти', role: 'quit' },
  ]));
}

// Our village wallpaper: its house windows light up and go dark when clicked.
function toggleVillage(on) {
  state.village = on;
  if (on) {
    getWallpaper((prev) => {
      const file = villageFile();
      if (prev && prev !== file) state.prevWallpaper = prev;
      setWallpaper(file, (err) => { if (err) console.error('[wallpaper]', String(err).slice(0, 200)); });
      saveSettings();
    });
  } else if (state.prevWallpaper) {
    setWallpaper(state.prevWallpaper);
  }
  send('cmd', 'houses', on);
  saveSettings();
  buildMenu();
}

function createTray() {
  const img = nativeImage.createFromDataURL(ICON_1X);
  img.addRepresentation({ scaleFactor: 2, dataURL: ICON_2X });
  img.setTemplateImage(true);
  tray = new Tray(img);
  tray.setToolTip('Сніг на робочому столі');
  buildMenu();
}

app.whenReady().then(() => {
  loadSettings();
  if (app.dock) app.dock.hide();
  createOverlay();
  createTray();

  watchWindows((list) => { windows = list; pushDesktop(); });
  const icTick = () => {
    if (!state.icons) return;
    readIcons((list, err) => {
      if (list) icons = list;
      else if (err) console.error('[icons]', String(err).slice(0, 200));
    });
  };
  icTick();
  setInterval(icTick, 3000);
  let dockFails = 0;
  const dkTick = () => {
    if (dockFails > 3) return; // no Accessibility access: keep the fallback snow line
    readDock((r, err) => {
      if (r) { dock = r; dockFails = 0; } else { dockFails++; dock = null; if (err) console.error('[dock]', String(err).slice(0, 160)); }
    });
  };
  dkTick();
  setInterval(dkTick, 4000);

  ipcMain.on('interactive', (_e, b) => {
    if (state.mode === 'play' || !win) return;
    win.setIgnoreMouseEvents(!b, { forward: true });
  });
  ipcMain.on('mode', (_e, m) => setMode(m));

  if (!state.welcomed) {
    state.welcomed = true;
    saveSettings();
    if (app.isPackaged) {
      toggleVillage(true);
      app.setLoginItemSettings({ openAtLogin: true });
    }
    const { Notification } = require('electron');
    if (Notification.isSupported()) new Notification({ title: 'Сніг на робочому столі', body: 'Сніжинка в рядку меню зверху — там усе керування. Панель із кнопками — знизу праворуч.' }).show();
  }

  globalShortcut.register('Control+Alt+S', () => setMode(state.mode === 'play' ? 'normal' : 'play'));

  const refit = () => { if (win) win.setBounds(display().bounds); pushDesktop(); };
  screen.on('display-metrics-changed', refit);
  screen.on('display-added', refit);
  screen.on('display-removed', refit);
});

// smoke test on a build machine (no macOS): fake windows, screenshot, quit
if (process.env.SNOW_SMOKE) {
  app.whenReady().then(() => {
    win.webContents.on('console-message', (_e, level, msg) => { if (level >= 2) console.log('[renderer]', msg); });
    setTimeout(() => { windows = [{ id: '1', x: 200, y: 200, w: 500, h: 300 }, { id: '2', x: 600, y: 380, w: 400, h: 250 }]; pushDesktop(); }, 500);
    setTimeout(async () => {
      const img = await win.webContents.capturePage();
      require('fs').writeFileSync(process.env.SNOW_SMOKE, img.toPNG());
      const ok = await win.webContents.executeJavaScript('!!window.snowAPI && document.querySelectorAll("canvas").length');
      console.log('SMOKE canvas+api:', ok);
      app.exit(0);
    }, 6000);
  });
}

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', (e) => e.preventDefault());
