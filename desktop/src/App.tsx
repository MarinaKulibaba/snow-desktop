import { useEffect, useRef, useState } from 'react';
import { World } from './world';
import { Game } from './game';
import type { Host } from './host';
import { setSound } from '../../src/audio/ambient';
import { OPTIONS, SnowmanSvg, type Opt } from '../../src/scene/snowmen/parts';
import { manBox, type Look } from './sprites';
import { ORNAMENTS, TOPPERS, OrnamentSvg, TopperSvg } from '../../src/scene/tree/ornaments';
import { sfx } from '../../src/audio/ambient';
import { Panel } from './Panel';
import { Houses, Garlands, GARLAND_COLORS } from './scenery';
import { Events } from './events';

export const world = new World();
export const game = new Game(world);
export const houses = new Houses();
export const garlands = new Garlands();
export const events = new Events(world, game);
world.onGone = (_k, x, y) => events.sendLetter(x, y);

// The little ⊗ that appears over a garland or an ornament under the cursor: click it to remove that one.
type Badge = { kind: 'garland' | 'orn'; i: number; ax: number; ay: number; bx: number; by: number };
let badge: Badge | null = null;
const onBadge = (x: number, y: number) => !!badge && Math.hypot(x - badge.bx, y - badge.by) < 14;
function findBadge(x: number, y: number, above: { x: number; y: number; w: number; h: number }[]): Badge | null {
  // keep the badge while the cursor travels from the strand/ornament up to it
  if (badge && Math.abs(x - badge.bx) < 16 && y > badge.by - 16 && y < badge.ay + 12) return badge;
  if (above.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)) return null;
  const t = game.tree;
  if (t.on) {
    const i = t.ornAt(x, y);
    if (i >= 0) { const p = t.ornPos(t.ornaments[i]); return { kind: 'orn', i, ax: p.hx, ay: p.hy, bx: p.cx, by: p.cy - p.r - 16 }; }
  }
  const g = garlands.near(x, y, innerWidth, innerHeight);
  if (g) return { kind: 'garland', i: g.i, ax: g.x, ay: g.y, bx: g.x, by: g.y - 26 };
  return null;
}
function drawBadge(ctx: CanvasRenderingContext2D) {
  if (!badge) return;
  const { ax, ay, bx, by } = badge;
  // anchor dot on the strand
  if (badge.kind === 'garland') {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1d1b24'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ax, ay, 6, 0, 6.283); ctx.fill(); ctx.stroke();
  }
  // the delete button
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 8;
  ctx.fillStyle = 'rgba(20,24,40,.92)';
  ctx.beginPath(); ctx.arc(bx, by, 12, 0, 6.283); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx, by, 10, 0, 6.283); ctx.stroke();
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx - 4, by - 4); ctx.lineTo(bx + 4, by + 4); ctx.moveTo(bx + 4, by - 4); ctx.lineTo(bx - 4, by + 4); ctx.stroke();
}
game.load();

export function App({ host, demo }: { host: Host; demo?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'normal' | 'play'>('normal');
  const [sling, setSling] = useState(false);
  const [tool, setTool] = useState<'sling' | 'garland' | null>(null);
  const [gColor, setGColor] = useState(garlands.color);
  const [sel, setSel] = useState<string | null>(null);
  const [level, setLevel] = useState(2);
  const [sound, setSnd] = useState(false);
  const [vol, setVolState] = useState(() => { try { return Number(localStorage.getItem('snow-desktop:vol') ?? 0.5); } catch { return 0.5; } });
  const volRef = useRef(vol); volRef.current = vol;
  const sndRef = useRef(sound); sndRef.current = sound;
  const setVol = (v: number) => { v = Math.max(0, Math.min(1, v)); setVolState(v); try { localStorage.setItem('snow-desktop:vol', String(v)); } catch {} setSound(sndRef.current && v > 0, v); };
  // Reduce Motion: no surprise visitors, the cat mostly naps
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => { if (mq.matches) { events.auto = false; } events.calm = mq.matches; tick((n) => n + 1); };
    apply(); mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  const [auto, setAuto] = useState(true);
  const [floor, setFloor] = useState(innerHeight);
  const [, tick] = useState(0);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const selRef = useRef(sel);
  selRef.current = sel;
  const toolRef = useRef(tool);
  toolRef.current = tool;

  useEffect(() => {
    game.onSelect = (id) => setSel(id);
    game.onChange = () => tick((n) => n + 1);
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    // the wallpaper layer (house windows, garlands, tree) sits behind real windows:
    // drawn on its own canvas, with every window, icon and the Dock cut out of it
    const back = document.createElement('canvas');
    const bctx = back.getContext('2d')!;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      back.width = cv.width; back.height = cv.height;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      world.resize(innerWidth, innerHeight);
    };
    resize();
    addEventListener('resize', resize);

    host.onDesktop((d) => { world.setDesktop(d); setFloor((f) => (Math.abs(f - d.floorY) > 1 ? d.floorY : f)); });
    host.onCmd((c, a) => {
      if (c === 'mode') setMode(a as 'normal' | 'play');
      if (c === 'tractor') game.callTractor();
      if (c === 'shake') world.shakeAll();
      if (c === 'clear') { world.clearAll(); }
      if (c === 'snowmen-clear') game.removeAll();
      if (c === 'snow') { world.level = a as number; world.fillFlakes(false); setLevel(a as number); }
      if (c === 'sound') { setSound(!!a, volRef.current); setSnd(!!a); }
      if (c === 'auto-tractor') { game.autoTractor = !!a; setAuto(!!a); }
      if (c === 'sling') { setMode('play'); setSling(true); setTool('sling'); }
      if (c === 'houses') { houses.enabled = !!a; }
      if (c === 'car') events.startCar();
      if (c === 'car-on') { events.carOn = !!a; tick((n) => n + 1); }
      if (c === 'cat-on') { events.catOn = !!a; tick((n) => n + 1); }
      if (c === 'yeti-on') { events.yetiOn = !!a; tick((n) => n + 1); }
      if (c === 'volume') { setVol(Number(a)); }
      if (c === 'lumber') events.startLumber();
      if (c === 'auto-events') { events.auto = !!a; tick((n) => n + 1); }
      if (c === 'fights') { events.fights = !!a; tick((n) => n + 1); }
      if (c === 'garland') { setMode('play'); setTool('garland'); setSling(false); }
      if (c === 'tree') { game.tree.on = !game.tree.on; if (game.tree.on) { game.tree.key = null; game.tree.y = -game.tree.h; } game.tree.save(); tick((n) => n + 1); }
    });

    // pointer: the window lets clicks through unless the cursor is over something of ours
    let interactive = false;
    const setI = (b: boolean) => { if (b !== interactive) { interactive = b; host.setInteractive(b); } };
    const overUI = (e: MouseEvent) => !!(e.target as Element)?.closest?.('[data-ui]');
    const onMove = (e: MouseEvent) => {
      const m = world.mouse, now = performance.now();
      const dt = Math.max(8, now - m.t) / 1000;
      m.vx = (e.clientX - m.x) / dt; m.vy = (e.clientY - m.y) / dt;
      m.x = e.clientX; m.y = e.clientY; m.t = now;
      game.move(e.clientX, e.clientY);
      garlands.drag(e.clientX, e.clientY);
      if (overUI(e) === false && events.giftAt(e.clientX, e.clientY) >= 0) { document.body.style.cursor = 'pointer'; setI(true); return; }
      if (modeRef.current === 'play') return;
      const above = [...world.info.windows, ...world.info.icons, ...(world.info.dock ? [world.info.dock] : [])];
      badge = overUI(e) || game.drag || game.roll ? null : findBadge(e.clientX, e.clientY, above);
      if (badge) { houses.hover = null; document.body.style.cursor = onBadge(e.clientX, e.clientY) ? 'pointer' : ''; setI(true); return; }
      const hz = overUI(e) || game.wantsPointer(e.clientX, e.clientY) ? null : houses.at(e.clientX, e.clientY, innerWidth, innerHeight, above);
      houses.hover = hz;
      document.body.style.cursor = hz ? 'pointer' : '';
      setI(overUI(e) || game.wantsPointer(e.clientX, e.clientY) || !!hz);
    };
    const onDown = (e: MouseEvent) => {
      if (overUI(e)) return;
      const gi = events.giftAt(e.clientX, e.clientY);
      if (gi >= 0) { events.removeGift(gi); return; }
      if (badge && onBadge(e.clientX, e.clientY)) {
        if (badge.kind === 'garland') garlands.remove(badge.i); else game.tree.removeOrn(badge.i);
        sfx('off'); badge = null; return;
      }
      if (toolRef.current === 'garland') { garlands.start(e.clientX, e.clientY); return; }
      const used = game.down(e.clientX, e.clientY);
      if (!used && houses.hover) { houses.toggle(houses.hover); sfx(houses.off.has(houses.hover) ? 'off' : 'on'); return; }
      if (!used && selRef.current) setSel(null);
    };
    const onUp = (e: MouseEvent) => {
      if (garlands.draft) { const r = garlands.finish(innerWidth, innerHeight); if (r !== 'none') sfx(r === 'added' ? 'on' : 'off'); return; }
      game.up(e.clientX, e.clientY);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSel(null); host.setMode('normal'); setMode('normal'); } };
    addEventListener('mousemove', onMove);
    addEventListener('mousedown', onDown);
    addEventListener('mouseup', onUp);
    addEventListener('keydown', onKey);

    let raf = 0, last = performance.now(), acc = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      world.step(dt, now / 1000);
      game.step(dt);
      events.step(dt);
      acc += dt;
      if (acc > 1 / 30) { acc = 0; world.relax(); }
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const W = innerWidth, H = innerHeight, info = world.info;
      bctx.clearRect(0, 0, W, H);
      houses.draw(bctx, now, W, H);
      garlands.draw(bctx, now, W, H);
      game.tree.draw(bctx, now, world);
      events.drawBack(bctx, now, W, H);
      bctx.globalCompositeOperation = 'destination-out';
      bctx.fillStyle = '#000';
      for (const r of info.windows) { bctx.beginPath(); bctx.roundRect(r.x, r.y, r.w, r.h, 10); bctx.fill(); }
      for (const r of info.icons) bctx.fillRect(r.x - 6, r.y - 6, r.w + 12, r.h + 30);
      if (info.dock) { bctx.beginPath(); bctx.roundRect(info.dock.x, info.dock.y, info.dock.w, info.dock.h, 18); bctx.fill(); }
      bctx.globalCompositeOperation = 'source-over';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(back, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      world.drawPiles(ctx);
      game.draw(ctx, now);
      events.drawFront(ctx, now);
      world.drawSnow(ctx);
      drawBadge(ctx);
    };
    raf = requestAnimationFrame(frame);
    const onVis = () => { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(frame); } };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      removeEventListener('mousemove', onMove);
      removeEventListener('mousedown', onDown);
      removeEventListener('mouseup', onUp);
      removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [host]);

  useEffect(() => { game.sling = mode === 'play' && sling; }, [mode, sling]);
  useEffect(() => { if (mode === 'normal') { setSling(false); setTool(null); garlands.draft = null; } }, [mode]);

  const man = sel && sel !== '__tree' ? game.men.find((m) => m.id === sel) : null;
  const exit = () => { host.setMode('normal'); setMode('normal'); };

  return (
    <>
      <canvas ref={ref} className={'world' + (mode === 'play' ? ' world--play' : '')} />
      {mode === 'play' && (
        <div className="done" data-ui>
          {tool === 'garland' ? (
            <>
              <span>Протягни від одного кінця до іншого · клік по гірлянді знімає її</span>
              {Object.entries(GARLAND_COLORS).map(([k, v]) => (
                <button key={k} className={'sw' + (gColor === k ? ' on' : '')} onClick={() => { garlands.color = k; setGColor(k); }}>
                  {v.c.slice(0, 4).map((c, i) => <i key={i} style={{ background: c, boxShadow: `0 0 6px ${c}` }} />)} {v.label}
                </button>
              ))}
            </>
          ) : (
            <span>{sling ? 'Потягни сніжку на рогатці й відпусти' : 'Режим гри'}</span>
          )}
          <button onClick={exit}>Готово</button>
        </div>
      )}
      <div style={{ position: 'fixed', right: 18, bottom: Math.max(14, innerHeight - floor + 14), zIndex: 1002 }}>
        <Panel
          treeOn={game.tree.on} treeOpen={sel === '__tree'} tractorOn={!!game.tractor} sling={mode === 'play' && sling} garland={mode === 'play' && tool === 'garland'}
          sound={sound} level={level} autoTractor={auto} autoEvents={events.auto} fights={events.fights}
          onAutoEvents={(b) => { events.auto = b; tick((n) => n + 1); }}
          onFights={(b) => { events.fights = b; tick((n) => n + 1); }}
          carOn={events.carOn} catOn={events.catOn} yetiOn={events.yetiOn} volume={vol}
          onCarOn={(b) => { events.carOn = b; tick((n) => n + 1); }}
          onCatOn={(b) => { events.catOn = b; tick((n) => n + 1); }}
          onYetiOn={(b) => { events.yetiOn = b; tick((n) => n + 1); }}
          onVolume={setVol}
          onCar={() => events.startCar()}
          onLumber={() => events.startLumber()}
          onTree={() => {
            const t = game.tree;
            if (!t.on) { t.on = true; t.key = null; t.y = -t.h; t.vy = 0; t.save(); sfx('on'); setSel(null); }
            else setSel(sel === '__tree' ? null : '__tree');
            tick((n) => n + 1);
          }}
          onTractor={() => { if (game.tractor) game.tractor = null; else game.callTractor(); tick((n) => n + 1); }}
          onSling={() => {
            if (mode === 'play' && sling) exit();
            else { host.setMode('play'); setMode('play'); setSling(true); setTool('sling'); setSel(null); }
          }}
          onGarland={() => {
            if (mode === 'play' && tool === 'garland') exit();
            else { host.setMode('play'); setMode('play'); setSling(false); setTool('garland'); setSel(null); }
          }}
          onShake={() => world.shakeAll()}
          onSound={() => { setSound(!sound, vol); setSnd(!sound); }}
          onLevel={(i) => { world.level = i; world.fillFlakes(false); setLevel(i); }}
          onAutoTractor={(b) => { game.autoTractor = b; setAuto(b); }}
          onReset={(w) => { if (w !== 'men') world.clearAll(); if (w !== 'snow') game.removeAll(); if (w === 'all') { garlands.clear(); houses.off.clear(); localStorage.removeItem('snow-desktop:houses-off'); } tick((n) => n + 1); }}
        />
      </div>
      {man && <Editor key={man.id} id={man.id} onClose={() => setSel(null)} />}
      {sel === '__tree' && <TreeEditor onClose={() => setSel(null)} />}
      {demo && <DemoHint />}
    </>
  );
}

// ---------- dressing room for one snowman, opens next to it ----------
type Key = keyof Look;
const TABS: { label: string; keys: { k: Key; t?: string }[] }[] = [
  { label: 'Шапка', keys: [{ k: 'hat' }] },
  { label: 'Обличчя', keys: [{ k: 'eyes', t: 'Очі' }, { k: 'nose', t: 'Ніс' }, { k: 'mouth', t: 'Усмішка' }] },
  { label: 'Тіло', keys: [{ k: 'buttons', t: 'Ґудзики' }, { k: 'arms', t: 'Руки' }] },
  { label: 'Одяг', keys: [{ k: 'scarf' }] },
];

function Editor({ id, onClose }: { id: string; onClose: () => void }) {
  const [tab, setTab] = useState(0);
  const [, force] = useState(0);
  const m = game.men.find((o) => o.id === id);
  if (!m) return null;
  const set = (k: Key, v: string) => { m.look = { ...m.look, [k]: v }; game.save(); force((n) => n + 1); };
  const b = manBox(m.balls);
  const W = 330;
  const left = Math.max(8, Math.min(innerWidth - W - 8, m.x + b.w * 0.25));
  const top = Math.max(8, Math.min(innerHeight - 420, m.y - b.ay - 40));
  const headOnly = tab < 2;
  return (
    <div className="ed" data-ui style={{ left, top, width: W }}>
      <div className="ed__head">
        <b>{m.balls.length < 3 ? 'Докачай ще кулю' : 'Красень!'}</b>
        <button className="x" aria-label="Закрити" onClick={onClose}>×</button>
      </div>
      <div className="ed__tabs">
        {TABS.map((t, i) => <button key={i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{t.label}</button>)}
      </div>
      <div className="ed__body">
        {TABS[tab].keys.map(({ k, t }) => (
          <div key={k}>
            {t && <div className="ed__t">{t}</div>}
            <div className="ed__grid">
              {(OPTIONS[k] as Opt[]).map((o) => (
                <button key={o.id} className={m.look[k] === o.id ? 'on' : ''} onClick={() => set(k, o.id)}>
                  <svg viewBox={headOnly ? '-78 -236 156 132' : '-100 -232 200 236'}><SnowmanSvg s={{ ...m.look, balls: [44, 34, 26], [k]: o.id }} shadow={false} /></svg>
                  <span>{o.label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="ed__foot">
        <button onClick={() => { game.breakMan(m, 0, 0); onClose(); }}>Розтопити</button>
        <span>Тягни сніговика, щоб перенести на інше вікно</span>
      </div>
    </div>
  );
}

function DemoHint() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="hint" data-ui>
      <b>Демо робочого столу</b>
      <p>«Нотатки», «Figma» й «Музика» — несправжні вікна: браузер не бачить твоїх програм, тож тут їх імітую. У програмі для Mac сніг лягає на твої справжні вікна.</p><p>Тягни вікна за заголовок, закривай червоною кнопкою — сніг осипається. Затисни мишку на заметі й покатай — виліпиш сніговика. Клік по вікнах будинків і по ялинці гасить і вмикає світло. Прикраси — кнопка ялинки на панелі, гірлянди — кнопка поруч.</p>
      <button onClick={() => setOpen(false)}>Зрозуміло</button>
    </div>
  );
}

// ---------- decorating the desktop tree ----------
function TreeEditor({ onClose }: { onClose: () => void }) {
  const [, force] = useState(0);
  const t = game.tree;
  const W = 320;
  const left = Math.max(8, Math.min(innerWidth - W - 8, t.x - t.w / 2 - W - 12 < 8 ? t.x + t.w / 2 + 12 : t.x - t.w / 2 - W - 12));
  const top = Math.max(8, Math.min(innerHeight - 430, t.y - t.h));
  const upd = () => { t.save(); force((n) => n + 1); };
  return (
    <div className="ed" data-ui style={{ left, top, width: W }}>
      <div className="ed__head">
        <b>Ялинка</b>
        <button className="x" aria-label="Закрити" onClick={onClose}>×</button>
      </div>
      <div className="ed__body">
        <div className="ed__t">Натисни прикрасу — вона повисне на гілці · {t.ornaments.length}</div>
        <div className="ed__grid ed__grid--5">
          {ORNAMENTS.map((o) => (
            <button key={o.id} title={o.label} onClick={() => { if (t.hang(o.id)) sfx('pop'); upd(); }}>
              <svg viewBox="-34 -16 68 68"><OrnamentSvg type={o.id} /></svg>
            </button>
          ))}
        </div>
        <div className="ed__t">Верхівка</div>
        <div className="ed__grid">
          {TOPPERS.map((o) => (
            <button key={o.id} className={t.topper === o.id ? 'on' : ''} onClick={() => { t.topper = o.id; upd(); }}>
              <svg viewBox="-70 -70 140 140">{o.id === 'none' ? <path d="M-30 -30 30 30 M30 -30 -30 30" stroke="rgba(255,255,255,.4)" strokeWidth="8" /> : <TopperSvg type={o.id} />}</svg>
              <span>{o.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="ed__foot">
        <button onClick={() => { t.lightsOn = !t.lightsOn; upd(); }}>{t.lightsOn ? 'Вимкнути вогники' : 'Увімкнути вогники'}</button>
        <button onClick={() => { t.ornaments = []; upd(); }}>Зняти прикраси</button>
        <button onClick={() => { t.on = false; t.save(); onClose(); }}>Сховати</button>
      </div>
      <div className="ed__note">Клік по ялинці вмикає й вимикає вогники</div>
    </div>
  );
}
