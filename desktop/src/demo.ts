import type { DesktopInfo, Host } from './host';

// A pretend macOS desktop for trying the overlay in a browser: draggable windows,
// folders on the desktop and a Dock. It feeds the same window rectangles the real app gets.

const APPS = [
  { title: 'Нотатки', color: '#fff8dc', dock: '#ffc443', body: '<h3 contenteditable="true">Список на свята</h3><ul class="todo"><li>Ялинка</li><li>Подарунки</li><li>Мандарини</li><li>Листівки друзям</li></ul><div class="note" contenteditable="true" data-ph="Напиши щось…"></div>' },
  { title: 'Figma — Magical Village', color: '#2c2c2c', dock: '#a96bff', body: '<div class="fig"><i></i><i></i><i></i><i></i></div>', dark: true },
  { title: 'Музика', color: '#1d1b26', dock: '#ff8ad8', body: '<div class="mus"><div class="cover"></div><div class="meta"><b>Winter Lights</b><span>Cozy Evening</span><div class="eq"><i></i><i></i><i></i><i></i><i></i></div></div><button class="play" aria-label="Грати">▶</button></div>', dark: true },
];
const GRADS = ['linear-gradient(135deg,#3b5bdb,#c2255c)', 'linear-gradient(135deg,#f59f00,#e8590c)', 'linear-gradient(135deg,#2f9e44,#1098ad)', 'linear-gradient(135deg,#7048e8,#e64980)', 'linear-gradient(135deg,#fab005,#40c057)', '#495057'];

export function createDemoHost(): Host {
  const root = document.createElement('div');
  root.className = 'demo';
  root.innerHTML = `
    <div class="demo__bar"><b></b><span>Finder</span><span>Файл</span><span>Правка</span><button data-act="new">+ Нове вікно</button><em class="demo__clock"></em></div>
    <div class="demo__icons"></div>
    <div class="demo__dock"><i style="background:#4a8cff" title="Finder"></i>${APPS.map((a, k) => `<i style="background:${a.dock}" data-app="${k}" title="${a.title}"></i>`).join('')}<i style="background:#37c35b"></i></div>`;
  document.body.prepend(root);

  const icons = root.querySelector('.demo__icons')!;
  ['Проєкти', 'Референси', 'Скріншоти', 'Портфоліо'].forEach((n) => {
    const el = document.createElement('div');
    el.className = 'demo__icon';
    el.dataset.name = n;
    el.innerHTML = `<div class="folder"></div><span>${n}</span>`;
    icons.appendChild(el);
  });

  let z = 10, n = 0;
  const wins: HTMLElement[] = [];
  const open = (i: number, x: number, y: number, w: number, h: number) => {
    const a = APPS[i % APPS.length];
    const el = document.createElement('div');
    el.className = 'demo__win' + (a.dark ? ' demo__win--dark' : '');
    el.dataset.id = 'd' + n++;
    el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:${++z};background:${a.color}`;
    el.dataset.app = String(i % APPS.length);
    el.innerHTML = `<div class="demo__title"><span class="c r" data-close title="Закрити"></span><span class="c y" data-min title="Згорнути"></span><span class="c g" data-max title="На весь екран"></span><em>${a.title}</em></div><div class="demo__body">${a.body}</div><span class="demo__grip" data-grip></span>`;
    root.appendChild(el);
    wins.push(el);
    wire(el);
    el.addEventListener('mousedown', () => { el.style.zIndex = String(++z); });
    el.querySelector('[data-close]')!.addEventListener('click', (e) => { e.stopPropagation(); el.remove(); wins.splice(wins.indexOf(el), 1); });
    const title = el.querySelector('.demo__title') as HTMLElement;
    title.addEventListener('dblclick', () => (el.querySelector('[data-max]') as HTMLElement).click());
    title.addEventListener('mousedown', (e) => {
      if ((e.target as Element).classList.contains('c')) return;
      const sx = e.clientX - el.offsetLeft, sy = e.clientY - el.offsetTop;
      const mv = (ev: MouseEvent) => { el.style.left = ev.clientX - sx + 'px'; el.style.top = Math.max(26, ev.clientY - sy) + 'px'; };
      const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); };
      addEventListener('mousemove', mv); addEventListener('mouseup', up);
    });
  };
  const W = innerWidth, H = innerHeight;
  const ww = (f: number, min: number) => Math.min(W - 40, Math.max(min, W * f));
  // keep the middle of the square free: that's where the big tree stands
  open(0, W * 0.03, H * 0.14, ww(0.2, 240), ww(0.26, 220));
  open(1, W * 0.62, H * 0.1, ww(0.26, 320), H * 0.36);
  open(2, W * 0.04, H * 0.6, ww(0.22, 280), Math.max(160, H * 0.18));

  // ---- make the pretend apps actually do something ----
  function wire(el: HTMLElement) {
    // minimise into the Dock / restore
    el.querySelector('[data-min]')!.addEventListener('click', (e) => {
      e.stopPropagation();
      el.classList.add('demo__win--min');
      setTimeout(() => { el.style.display = 'none'; el.classList.remove('demo__win--min'); }, 280);
    });
    // zoom to fill the screen / back
    el.querySelector('[data-max]')!.addEventListener('click', (e) => {
      e.stopPropagation();
      if (el.dataset.prev) { el.style.cssText = el.dataset.prev; delete el.dataset.prev; return; }
      el.dataset.prev = el.style.cssText;
      const dock = (root.querySelector('.demo__dock') as HTMLElement).getBoundingClientRect().top;
      Object.assign(el.style, { left: '0px', top: '26px', width: innerWidth + 'px', height: dock - 34 + 'px', zIndex: String(++z) });
    });
    // resize from the bottom-right corner
    el.querySelector('[data-grip]')!.addEventListener('mousedown', (e) => {
      e.stopPropagation(); e.preventDefault();
      const me = e as MouseEvent, sw = el.offsetWidth, sh = el.offsetHeight;
      const mv = (ev: MouseEvent) => { el.style.width = Math.max(220, sw + ev.clientX - me.clientX) + 'px'; el.style.height = Math.max(140, sh + ev.clientY - me.clientY) + 'px'; };
      const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); };
      addEventListener('mousemove', mv); addEventListener('mouseup', up);
    });
    // notes: tick the list
    el.querySelectorAll('.todo li').forEach((li) => li.addEventListener('click', () => li.classList.toggle('ticked')));
    // figma: click a frame to change it
    el.querySelectorAll('.fig i').forEach((f, k) => {
      let n = k;
      f.addEventListener('click', () => { n = (n + 1) % GRADS.length; (f as HTMLElement).style.background = GRADS[n]; });
    });
    // music: a little tune with Web Audio
    const play = el.querySelector('.play') as HTMLButtonElement | null;
    if (play) {
      let timer = 0, ctx: AudioContext | null = null;
      const tune = [659, 784, 880, 784, 659, 587, 659, 523, 587, 659, 784, 659];
      play.addEventListener('click', () => {
        const on = !el.classList.contains('playing');
        el.classList.toggle('playing', on);
        play.textContent = on ? '❚❚' : '▶';
        if (!on) { clearInterval(timer); return; }
        ctx = ctx || new AudioContext();
        let k = 0;
        const note = () => {
          const t = ctx!.currentTime, o = ctx!.createOscillator(), g = ctx!.createGain();
          o.type = 'triangle'; o.frequency.value = tune[k++ % tune.length];
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
          o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + 0.55);
        };
        note(); timer = window.setInterval(note, 420);
      });
    }
  }
  // Dock icons open / bring back their window
  root.querySelector('.demo__dock')!.addEventListener('click', (e) => {
    const k = (e.target as HTMLElement).dataset.app;
    if (k === undefined) return;
    const el = wins.find((w) => w.dataset.app === k);
    if (el) { el.style.display = ''; el.style.zIndex = String(++z); }
    else open(+k, 80 + Math.random() * (innerWidth - 560), 80 + Math.random() * (innerHeight - 460), 360, 260);
  });

  let cmd: (c: string, a?: unknown) => void = () => {};
  let play = false;
  root.querySelector('.demo__bar')!.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).dataset.act;
    if (act === 'new') open(n, 60 + Math.random() * (innerWidth - 500), 80 + Math.random() * (innerHeight - 420), 320 + Math.random() * 160, 220 + Math.random() * 120);
    if (act === 'play') { play = !play; cmd('mode', play ? 'play' : 'normal'); setPE(play); }
    if (act === 'tractor') cmd('tractor');
    if (act === 'shake') cmd('shake');
  });

  const clock = root.querySelector('.demo__clock')!;
  setInterval(() => { clock.textContent = new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }); }, 1000);

  const canvas = () => document.querySelector('canvas.world') as HTMLCanvasElement | null;
  const setPE = (b: boolean) => { const c = canvas(); if (c) c.style.pointerEvents = b ? 'auto' : 'none'; };

  return {
    onDesktop(cb) {
      const send = () => {
        const sorted = [...wins].filter((el) => el.style.display !== 'none').sort((a, b) => +b.style.zIndex - +a.style.zIndex);
        const d: DesktopInfo = {
          windows: sorted.map((el) => { const r = el.getBoundingClientRect(); return { id: el.dataset.id!, x: r.x, y: r.y, w: r.width, h: r.height }; }),
          icons: [...root.querySelectorAll<HTMLElement>('.demo__icon .folder')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.parentElement!.dataset.name!, x: r.x, y: r.y, w: r.width, h: r.height }; }),
          floorY: innerHeight - 1,
          dock: (() => { const r = (root.querySelector('.demo__dock') as HTMLElement).getBoundingClientRect(); return { id: 'dock', x: r.x, y: r.y, w: r.width, h: r.height }; })(),
        };
        cb(d);
      };
      send();
      setInterval(send, 50);
    },
    onCmd(cb) { cmd = cb; },
    setInteractive(b) { if (!play) setPE(b); },
    setMode(m) { play = m === 'play'; setPE(play); },
  };
}
