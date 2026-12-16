import { useEffect, useRef, useState } from 'react';
import { resetState, setState, useScene, type SnowLevel } from '../state/store';
import { setSound } from '../audio/ambient';
import { setUi, useUi } from '../state/ui';
import { callTractor, stopTractor, tractor } from '../scene/Tractor';
import * as G from '../scene/ground/ground';

// A small pill in the corner: settings, sound, reset, fullscreen.
// It fades back when idle so it never competes with the scene.

const Icon = {
  gear: (
    <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8 3.5-.1-1.3 2-1.6-2-3.4-2.4.9a8 8 0 0 0-2.2-1.3L15 2h-4l-.4 2.5a8 8 0 0 0-2.2 1.3L6 4.9 4 8.3l2 1.6a8 8 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-.9c.7.5 1.4 1 2.2 1.3L11 22h4l.4-2.5c.8-.3 1.5-.8 2.2-1.3l2.4.9 2-3.4-2-1.6.1-1.3Z" />
  ),
  soundOn: (
    <path d="M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2-3.7v7.4a4.5 4.5 0 0 0 2-3.7Zm-2-8.2v2.1a7 7 0 0 1 0 12.2v2.1a9 9 0 0 0 0-16.4Z" />
  ),
  soundOff: (
    <path d="M4 9v6h4l5 4V5L8 9H4Zm12.3 3 2.6-2.6-1.3-1.3L15 10.7l-2.6-2.6-1.3 1.3 2.6 2.6-2.6 2.6 1.3 1.3 2.6-2.6 2.6 2.6 1.3-1.3-2.6-2.6Z" transform="translate(3 0)" />
  ),
  reset: (
    <path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7Z" />
  ),
  full: <path d="M4 4h6v2H6v4H4V4Zm10 0h6v6h-2V6h-4V4ZM4 14h2v4h4v2H4v-6Zm14 0h2v6h-6v-2h4v-4Z" />,
  tree: <path d="M12 2 7 9h3l-4 6h4l-5 6h14l-5-6h4l-4-6h3L12 2Zm-1 19h2v2h-2z" />,
  garland: <path d="M2 5c3 4 7 6 10 6s7-2 10-6l1.4 1.4C20 10.6 16 13 12 13S4 10.6.6 6.4L2 5Zm3 7.6 2 .8-.6 2.4a1.4 1.4 0 1 1-2.6-.6L5 12.6Zm6 2.2h2v2.6a1.4 1.4 0 1 1-2 0v-2.6Zm8-2.2.2 2.6a1.4 1.4 0 1 1-2.6.6l-.6-2.4 2-.8Z" />,
  tractor: <path d="M4 7h7l1 4h4V8h2v3h1a2 2 0 0 1 2 2v3h-1.2a3 3 0 0 0-5.6 0H11a4 4 0 0 0-7.9-.6H2v-4l2-1.4V7Zm2 2v2h4l-.5-2H6Zm1 6a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Zm10.5 1a2 2 0 1 1 0 4 2 2 0 0 1 0-4ZM21 17h2v3h-4l2-3Z" />,
  sling: <path d="M6 2a2 2 0 0 1 2 2v3a4 4 0 0 0 3 3.9V20a1 1 0 0 0 2 0v-9.1A4 4 0 0 0 16 7V4a2 2 0 1 1 4 0v3a8 8 0 0 1-5 7.4V20a3 3 0 0 1-6 0v-5.6A8 8 0 0 1 4 7V4a2 2 0 0 1 2-2Z" />,
  exitFull: <path d="M8 4h2v6H4V8h4V4Zm6 0h2v4h4v2h-6V4ZM4 14h6v6H8v-4H4v-2Zm10 0h6v2h-4v4h-2v-6Z" />,
};

const SNOW: { v: SnowLevel; l: string }[] = [
  { v: 0, l: 'Вимк.' },
  { v: 1, l: 'Легкий' },
  { v: 2, l: 'Помірний' },
  { v: 3, l: 'Хуртовина' },
];

function Svg({ d }: { d: JSX.Element }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden>
      {d}
    </svg>
  );
}

export function ControlPanel({ onToast }: { onToast: (s: string) => void }) {
  const snow = useScene((s) => s.snow);
  const wind = useScene((s) => s.wind);
  const sound = useScene((s) => s.sound);
  const volume = useScene((s) => s.volume);
  const limit = useScene((s) => s.snowmanLimit);
  const [open, setOpen] = useState<null | 'settings' | 'reset'>(null);
  const [isFull, setIsFull] = useState(!!document.fullscreenElement);
  const canFull = !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
  const root = useRef<HTMLDivElement>(null);
  const panel = useUi((u) => u.panel);
  const mode = useUi((u) => u.mode);
  const [, tick] = useState(0);

  // close popovers on outside click / Escape
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(null);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    const fs = () => setIsFull(!!document.fullscreenElement);
    window.addEventListener('pointerdown', down);
    window.addEventListener('keydown', key);
    document.addEventListener('fullscreenchange', fs);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', fs);
    };
  }, []);

  const toggleSound = () => {
    setState({ sound: !sound });
    setSound(!sound, volume);
  };

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      onToast('Браузер не дозволив повноекранний режим тут — натисни F11');
    }
  };

  return (
    <div className={'panel' + (open ? ' panel--open' : '')} ref={root}>
      {open === 'settings' && (
        <div className="pop" role="dialog" aria-label="Налаштування">
          <div className="pop__row">
            <span className="pop__label">Снігопад</span>
            <div className="seg" role="radiogroup" aria-label="Інтенсивність снігопаду">
              {SNOW.map((o) => (
                <button
                  key={o.v}
                  type="button"
                  role="radio"
                  aria-checked={snow === o.v}
                  className={snow === o.v ? 'on' : ''}
                  onClick={() => setState({ snow: o.v })}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
          <label className="pop__row">
            <span className="pop__label">Трактор прибирає сніговиків, коли їх більше ніж {limit}</span>
            <input type="range" min={1} max={8} step={1} value={limit} onChange={(e) => setState({ snowmanLimit: +e.target.value })} />
          </label>
          <label className="pop__row">
            <span className="pop__label">Вітер</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={wind}
              onChange={(e) => setState({ wind: +e.target.value })}
            />
          </label>
          <label className="pop__row">
            <span className="pop__label">Гучність</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => {
                setState({ volume: +e.target.value });
                setSound(sound, +e.target.value);
              }}
            />
          </label>
        </div>
      )}

      {open === 'reset' && (
        <div className="pop pop--small" role="dialog" aria-label="Скинути декор">
          <p>Прибрати сніговиків, прикраси й гірлянди та повернути сцену до початкового стану?</p>
          <div className="pop__actions">
            <button type="button" className="btn" onClick={() => setOpen(null)}>
              Ні
            </button>
            <button
              type="button"
              className="btn btn--accent"
              onClick={() => {
                resetState();
                G.init(true);
                setUi({ panel: null, mode: 'play' });
                setOpen(null);
                onToast('Сцену скинуто');
              }}
            >
              Скинути
            </button>
          </div>
        </div>
      )}

      <div className="pill">
        <button
          type="button"
          className={'ib' + (panel === 'tree' ? ' ib--on' : '')}
          aria-label="Прикрасити ялинку"
          title="Прикрасити ялинку"
          onClick={() => { setUi({ panel: panel === 'tree' ? null : 'tree', mode: 'play' }); setOpen(null); }}
        >
          <Svg d={Icon.tree} />
        </button>
        <button
          type="button"
          className={'ib' + (mode === 'garland' ? ' ib--on' : '')}
          aria-label="Вішати гірлянди"
          title="Гірлянди"
          aria-pressed={mode === 'garland'}
          onClick={() => { setUi({ mode: mode === 'garland' ? 'play' : 'garland', panel: null }); setOpen(null); }}
        >
          <Svg d={Icon.garland} />
        </button>
        <button
          type="button"
          className={'ib' + (tractor.moving ? ' ib--on' : '')}
          aria-label={tractor.moving ? 'Зупинити трактор' : 'Викликати трактор'}
          title="Трактор"
          onClick={() => { tractor.moving ? stopTractor() : callTractor(); tick((n) => n + 1); }}
        >
          <Svg d={Icon.tractor} />
        </button>
        <button
          type="button"
          className={'ib' + (mode === 'sling' ? ' ib--on' : '')}
          aria-label="Рогатка"
          title="Рогатка"
          aria-pressed={mode === 'sling'}
          onClick={() => { setUi({ mode: mode === 'sling' ? 'play' : 'sling', panel: null }); setOpen(null); }}
        >
          <Svg d={Icon.sling} />
        </button>
        <span className="pill__sep" />
        <button
          type="button"
          className={'ib' + (open === 'settings' ? ' ib--on' : '')}
          aria-label="Налаштування"
          aria-expanded={open === 'settings'}
          title="Налаштування"
          onClick={() => setOpen(open === 'settings' ? null : 'settings')}
        >
          <Svg d={Icon.gear} />
        </button>
        <button
          type="button"
          className={'ib' + (sound ? ' ib--on' : '')}
          aria-label={sound ? 'Вимкнути звук' : 'Увімкнути звук'}
          aria-pressed={sound}
          title="Звук"
          onClick={toggleSound}
        >
          <Svg d={sound ? Icon.soundOn : Icon.soundOff} />
        </button>
        <button
          type="button"
          className={'ib' + (open === 'reset' ? ' ib--on' : '')}
          aria-label="Скинути декор"
          title="Скинути декор"
          onClick={() => setOpen(open === 'reset' ? null : 'reset')}
        >
          <Svg d={Icon.reset} />
        </button>
        {canFull && (
          <button
            type="button"
            className="ib"
            aria-label={isFull ? 'Вийти з повноекранного режиму' : 'Повноекранний режим'}
            title="Повний екран"
            onClick={toggleFull}
          >
            <Svg d={isFull ? Icon.exitFull : Icon.full} />
          </button>
        )}
      </div>
    </div>
  );
}
