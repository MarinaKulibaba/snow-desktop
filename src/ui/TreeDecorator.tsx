import { setState, useScene } from '../state/store';
import { setUi, useUi } from '../state/ui';
import { ORNAMENTS, TOPPERS, OrnamentSvg, TopperSvg } from '../scene/tree/ornaments';
import { startOrnamentDrag, hangSomewhere } from '../scene/tree/drag';
import { sfx } from '../audio/ambient';

const LIGHTS = [
  { id: 'warm', label: 'Теплі', c: ['#ffd68c'] },
  { id: 'multi', label: 'Кольорові', c: ['#ff6060', '#ffd666', '#6fd3ff', '#8cff9e'] },
  { id: 'blue', label: 'Крижані', c: ['#a6dcff', '#e8f6ff'] },
  { id: 'red', label: 'Червоно-золоті', c: ['#ff4d4d', '#ffc857'] },
];

// Decorating the tree: drag an ornament onto a branch (or tap it to hang it somewhere free).
// On the tree, drag an ornament to move it, or drag it off the tree to take it down.

export function TreeDecorator() {
  const open = useUi((u) => u.panel === 'tree');
  const topper = useScene((s) => s.topper);
  const color = useScene((s) => s.treeColor);
  const on = useScene((s) => s.treeLights);
  const twinkle = useScene((s) => s.treeTwinkle);
  const count = useScene((s) => s.ornaments.length);
  if (!open) return null;

  return (
    <aside className="editor" aria-label="Прикрашаємо ялинку" onPointerDown={(e) => e.stopPropagation()}>
      <header className="editor__head">
        <h2>Прикрашаємо ялинку</h2>
        <button type="button" className="ib ib--sm" aria-label="Закрити" onClick={() => setUi({ panel: null })}>
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
        </button>
      </header>
      <p className="editor__lead">Перетягни прикрасу на гілку. Щоб зняти — стягни її з ялинки.</p>

      <div className="editor__body">
        <section>
          <h3>Прикраси · {count}</h3>
          <div className="tiles tiles--5">
            {ORNAMENTS.map((o) => (
              <button
                key={o.id}
                type="button"
                className="tile tile--drag"
                title={o.label}
                aria-label={`${o.label}: перетягни на ялинку або натисни`}
                onPointerDown={(e) => {
                  const sx = e.clientX, sy = e.clientY;
                  // short tap = hang somewhere; movement = drag
                  const t = e.currentTarget;
                  const move = (ev: PointerEvent) => {
                    if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) {
                      cleanup();
                      startOrnamentDrag(ev.clientX, ev.clientY, o.id);
                    }
                  };
                  const up = () => { cleanup(); hangSomewhere(o.id); };
                  const cleanup = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
                  window.addEventListener('pointermove', move);
                  window.addEventListener('pointerup', up);
                  t.blur();
                }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hangSomewhere(o.id); } }}
              >
                <svg viewBox="-34 -16 68 68" aria-hidden><OrnamentSvg type={o.id} /></svg>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3>Верхівка</h3>
          <div className="tiles">
            {TOPPERS.map((t) => (
              <button key={t.id} type="button" className={'tile' + (topper === t.id ? ' on' : '')} aria-pressed={topper === t.id} onClick={() => { setState({ topper: t.id }); sfx('click'); }}>
                <svg viewBox="-70 -70 140 140" aria-hidden>
                  {t.id === 'none' ? <path d="M-30 -30 30 30 M30 -30 -30 30" stroke="rgba(255,255,255,.4)" strokeWidth="8" strokeLinecap="round" /> : <TopperSvg type={t.id} />}
                </svg>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3>Гірлянда на ялинці</h3>
          <div className="swatches">
            {LIGHTS.map((l) => (
              <button key={l.id} type="button" className={'swatch' + (color === l.id ? ' on' : '')} aria-pressed={color === l.id} onClick={() => { setState({ treeColor: l.id, treeLights: true }); sfx('on'); }}>
                <span className="swatch__dots">{l.c.map((c, i) => <i key={i} style={{ background: c, boxShadow: `0 0 8px ${c}` }} />)}</span>
                {l.label}
              </button>
            ))}
          </div>
          <div className="toggles">
            <label className="toggle">
              <input type="checkbox" checked={on} onChange={(e) => { setState({ treeLights: e.target.checked }); sfx(e.target.checked ? 'on' : 'off'); }} />
              <span>Світіння</span>
            </label>
            <label className="toggle">
              <input type="checkbox" checked={twinkle} onChange={(e) => setState({ treeTwinkle: e.target.checked })} />
              <span>Мерехтіння</span>
            </label>
          </div>
        </section>
      </div>

      <footer className="editor__foot">
        <button type="button" className="btn" disabled={!count} onClick={() => { setState({ ornaments: [] }); sfx('off'); }}>Зняти всі</button>
        <span className="hint" />
        <button type="button" className="btn btn--accent" onClick={() => setUi({ panel: null })}>Готово</button>
      </footer>
    </aside>
  );
}
