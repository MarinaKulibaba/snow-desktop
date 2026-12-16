// Asks macOS where the windows are, ~8 times a second, without any native module:
// a long-running JavaScript-for-Automation (osascript) process calls CGWindowListCopyWindowInfo.
// Window positions and sizes need no special permission (window titles would, and we don't read them).
const { spawn, execFile } = require('child_process');

const WINDOWS_JXA = `
ObjC.import('CoreGraphics');
ObjC.import('Foundation');
const out = $.NSFileHandle.fileHandleWithStandardOutput;
for (let n = 0; n < 6000; n++) {
  const list = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(1 | 16, 0)));
  const res = [];
  for (const w of list || []) {
    if (w.kCGWindowLayer !== 0) continue;
    const b = w.kCGWindowBounds;
    res.push([w.kCGWindowNumber, w.kCGWindowOwnerPID, b.X, b.Y, b.Width, b.Height, w.kCGWindowAlpha, w.kCGWindowOwnerName || '']);
  }
  out.writeData($.NSString.alloc.initWithUTF8String(JSON.stringify(res) + '\\n').dataUsingEncoding($.NSUTF8StringEncoding));
  delay(0.12);
}
`;

const ICONS_JXA = `
const F = Application('Finder');
let size = 64;
try { size = F.desktop.containerWindow().iconViewOptions().iconSize(); } catch (e) {}
const items = F.desktop.items;
JSON.stringify({ size, names: items.name(), pos: items.desktopPosition() });
`;

const SKIP = new Set(['Window Server', 'Dock', 'Control Center', 'Notification Center', 'Spotlight', 'screencaptureui', 'Electron', 'Сніг на робочому столі']);

function watchWindows(onList) {
  let proc = null, buf = '', stopped = false;
  const start = () => {
    if (stopped) return;
    proc = spawn('osascript', ['-l', 'JavaScript', '-e', WINDOWS_JXA]);
    proc.stdout.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        try {
          const raw = JSON.parse(line);
          onList(raw
            .filter(([, pid, , , w, h, a, owner]) => pid !== process.pid && a > 0 && w > 80 && h > 50 && !SKIP.has(owner))
            .map(([id, , x, y, w, h]) => ({ id: String(id), x, y, w, h })));
        } catch { /* partial line */ }
      }
    });
    proc.on('error', (e) => console.error('[windows] cannot start osascript:', e.message));
    proc.stderr.on('data', (d) => console.error('[windows]', d.toString().trim()));
    // the script ends itself after ~12 minutes (keeps memory flat); start a fresh one
    proc.on('exit', () => setTimeout(start, 2000));
  };
  start();
  return () => { stopped = true; proc && proc.kill(); };
}

// Desktop icons come from Finder (macOS asks once: “allow to control Finder”).
function readIcons(cb) {
  execFile('osascript', ['-l', 'JavaScript', '-e', ICONS_JXA], { timeout: 4000 }, (err, stdout) => {
    if (err) return cb(null, err);
    try {
      const { size, names, pos } = JSON.parse(stdout.trim());
      cb(names.map((n, i) => ({ id: n, x: pos[i][0] - size / 2, y: pos[i][1] - size / 2, w: size, h: size })));
    } catch (e) { cb(null, e); }
  });
}

// The Dock's position and size (macOS asks once for Accessibility access for this).
function readDock(cb) {
  const script = 'tell application "System Events" to tell process "Dock" to get {position, size} of list 1';
  execFile('osascript', ['-e', script], { timeout: 3000 }, (err, stdout) => {
    if (err) return cb(null, err);
    const n = stdout.split(',').map((v) => parseFloat(v));
    if (n.length < 4 || n.some(isNaN)) return cb(null, new Error('dock: ' + stdout));
    cb({ id: 'dock', x: n[0], y: n[1], w: n[2], h: n[3] });
  });
}

// Desktop picture: remember the current one, set ours, or put the old one back.
function getWallpaper(cb) {
  execFile('osascript', ['-e', 'tell application "System Events" to get picture of desktop 1'], { timeout: 4000 }, (err, out) => cb(err ? null : out.trim()));
}
function setWallpaper(file, cb) {
  const safe = file.replace(/"/g, '\\"');
  execFile('osascript', ['-e', `tell application "System Events" to tell every desktop to set picture to POSIX file "${safe}"`], { timeout: 6000 }, (err) => cb && cb(err));
}

module.exports = { watchWindows, readIcons, readDock, getWallpaper, setWallpaper };
