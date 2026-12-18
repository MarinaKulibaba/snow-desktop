import { useState, type JSX } from 'react';

// The same pill of round buttons as in Magical Christmas Village, bottom-right corner.
// It is faint until the cursor comes near, so it doesn't get in the way of your work.

const I = {
  garland: <path d="M2 5c3 4 7 6 10 6s7-2 10-6l1.4 1.4C20 10.6 16 13 12 13S4 10.6.6 6.4L2 5Zm3 7.6 2 .8-.6 2.4a1.4 1.4 0 1 1-2.6-.6L5 12.6Zm6 2.2h2v2.6a1.4 1.4 0 1 1-2 0v-2.6Zm8-2.2.2 2.6a1.4 1.4 0 1 1-2.6.6l-.6-2.4 2-.8Z" />,
  tree: <path d="M12 2 7 9h3l-4 6h4l-5 6h14l-5-6h4l-4-6h3L12 2Zm-1 19h2v2h-2z" />,
  tractor: <path d="M4 7h7l1 4h4V8h2v3h1a2 2 0 0 1 2 2v3h-1.2a3 3 0 0 0-5.6 0H11a4 4 0 0 0-7.9-.6H2v-4l2-1.4V7Zm2 2v2h4l-.5-2H6Zm1 6a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Zm10.5 1a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM21 17h2v3h-4l2-3Z" />,
  sling: <path d="M6 2a2 2 0 0 1 2 2v3a4 4 0 0 0 3 3.9V20a1 1 0 0 0 2 0v-9.1A4 4 0 0 0 16 7V4a2 2 0 1 1 4 0v3a8 8 0 0 1-5 7.4V20a3 3 0 0 1-6 0v-5.6A8 8 0 0 1 4 7V4a2 2 0 0 1 2-2Z" />,
  shake: <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />,
  gear: <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8 3.5-.1-1.3 2-1.6-2-3.4-2.4.9a8 8 0 0 0-2.2-1.3L15 2h-4l-.4 2.5a8 8 0 0 0-2.2 1.3L6 4.9 4 8.3l2 1.6a8 8 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-.9c.7.5 1.4 1 2.2 1.3L11 22h4l.4-2.5c.8-.3 1.5-.8 2.2-1.3l2.4.9 2-3.4-2-1.6.1-1.3Z" />,
  soundOn: <path d="M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2-3.7v7.4a4.5 4.5 0 0 0 2-3.7Zm-2-8.2v2.1a7 7 0 0 1 0 12.2v2.1a9 9 0 0 0 0-16.4Z" />,
  soundOff: <path d="M4 9v6h4l5 4V5L8 9H4Zm15.3 3 2.6-2.6-1.3-1.3L18 10.7l-2.6-2.6-1.3 1.3 2.6 2.6-2.6 2.6 1.3 1.3 2.6-2.6 2.6 2.6 1.3-1.3-2.6-2.6Z" />,
  reset: <path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7Z" />,
};

function Svg({ d }: { d: JSX.Element }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden>{d}</svg>;
}

export type PanelProps = {
  treeOn: boolean; treeOpen: boolean; tractorOn: boolean; sling: boolean; garland: boolean; sound: boolean;
  level: number; autoTractor: boolean; autoEvents: boolean; fights: boolean; carOn: boolean; catOn: boolean; yetiOn: boolean; volume: number;
  onTree(): void; onGarland(): void; onTractor(): void; onSling(): void; onShake(): void; onSound(): void;
  onLevel(n: number): void; onAutoTractor(b: boolean): void; onAutoEvents(b: boolean): void; onFights(b: boolean): void; onCarOn(b: boolean): void; onCatOn(b: boolean): void; onYetiOn(b: boolean): void; onVolume(v: number): void; onCar(): void; onLumber(): void; onReset(what: 'snow' | 'men' | 'all'): void;
};

export function Panel(p: PanelProps) {
  const [open, setOpen] = useState<null | 'settings' | 'reset'>(null);
  return (
    <div className={'panel' + (open ? ' panel--open' : '')} data-ui>
      {open === 'settings' && (
        <div className="pop">
          <div className="pop__label">Снігопад</div>
          <div className="seg">
            {['Вимк.', 'Легкий', 'Помірний', 'Хуртовина'].map((l, i) => (
              <button key={i} className={p.level === i ? 'on' : ''} onClick={() => p.onLevel(i)}>{l}</button>
            ))}
          </div>
          <label className="tgl"><input type="checkbox" checked={p.autoTractor} onChange={(e) => p.onAutoTractor(e.target.checked)} /> Трактор приїжджає сам, коли вікно завалило</label>
          <div className="pop__label">Мешканці містечка</div>
          <label className="tgl"><input type="checkbox" checked={p.catOn} onChange={(e) => p.onCatOn(e.target.checked)} /> Кіт</label>
          <label className="tgl"><input type="checkbox" checked={p.carOn} onChange={(e) => p.onCarOn(e.target.checked)} /> Літаюча машинка</label>
          <label className="tgl"><input type="checkbox" checked={p.yetiOn} onChange={(e) => p.onYetiOn(e.target.checked)} /> Єті-лісоруб</label>
          <label className="tgl"><input type="checkbox" checked={p.fights} onChange={(e) => p.onFights(e.target.checked)} /> Сніговики граються в сніжки</label>
          <label className="tgl"><input type="checkbox" checked={p.autoEvents} onChange={(e) => p.onAutoEvents(e.target.checked)} /> Машинка та єті приходять самі</label>
          <div className="pop__label">Гучність</div>
          <input className="vol" type="range" min={0} max={100} value={Math.round(p.volume * 100)} onChange={(e) => p.onVolume(Number(e.target.value) / 100)} />
          <div className="pop__actions">
            <button onClick={p.onCar}>Покликати машинку</button>
            <button onClick={p.onLumber}>Покликати лісоруба</button>
          </div>
        </div>
      )}
      {open === 'reset' && (
        <div className="pop pop--small">
          <p>Що прибрати?</p>
          <div className="pop__actions">
            <button onClick={() => { p.onReset('snow'); setOpen(null); }}>Сніг</button>
            <button onClick={() => { p.onReset('men'); setOpen(null); }}>Сніговиків</button>
            <button className="accent" onClick={() => { p.onReset('all'); setOpen(null); }}>Усе</button>
          </div>
        </div>
      )}
      <div className="pill">
        <button className={'ib' + (p.treeOpen ? ' ib--on' : '')} title={p.treeOn ? 'Прикрасити ялинку' : 'Поставити ялинку'} aria-label="Ялинка" onClick={p.onTree}><Svg d={I.tree} /></button>
        <button className={'ib' + (p.garland ? ' ib--on' : '')} title="Повісити гірлянду" aria-label="Гірлянди" onClick={p.onGarland}><Svg d={I.garland} /></button>
        <button className={'ib' + (p.tractorOn ? ' ib--on' : '')} title="Трактор" aria-label="Трактор" onClick={p.onTractor}><Svg d={I.tractor} /></button>
        <button className={'ib' + (p.sling ? ' ib--on' : '')} title="Рогатка" aria-label="Рогатка" onClick={p.onSling}><Svg d={I.sling} /></button>
        <button className="ib" title="Струсити сніг з вікон" aria-label="Струсити сніг" onClick={p.onShake}><Svg d={I.shake} /></button>
        <span className="pill__sep" />
        <button className={'ib' + (open === 'settings' ? ' ib--on' : '')} title="Налаштування" aria-label="Налаштування" onClick={() => setOpen(open === 'settings' ? null : 'settings')}><Svg d={I.gear} /></button>
        <button className={'ib' + (p.sound ? ' ib--on' : '')} title="Звук" aria-label="Звук" onClick={p.onSound}><Svg d={p.sound ? I.soundOn : I.soundOff} /></button>
        <button className={'ib' + (open === 'reset' ? ' ib--on' : '')} title="Прибрати" aria-label="Прибрати" onClick={() => setOpen(open === 'reset' ? null : 'reset')}><Svg d={I.reset} /></button>
      </div>
    </div>
  );
}
