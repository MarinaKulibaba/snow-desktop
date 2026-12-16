import { useState } from 'react';
import { setState, useScene, type SnowmanSpec } from '../state/store';
import { setUi, useUi } from '../state/ui';
import { OPTIONS, SnowmanSvg, DEFAULT_LOOK, type Opt } from '../scene/snowmen/parts';
import { meltSnowman } from '../scene/snowmen/Snowmen';
import { sfx } from '../audio/ambient';

// Dressing room for the selected snowman. Every change shows on the snowman at once.

type Key = 'hat' | 'eyes' | 'nose' | 'mouth' | 'buttons' | 'arms' | 'scarf';
const TABS: { id: string; label: string; groups: { key: Key; title?: string }[] }[] = [
  { id: 'hat', label: 'Шапка', groups: [{ key: 'hat' }] },
  { id: 'face', label: 'Обличчя', groups: [{ key: 'eyes', title: 'Очі' }, { key: 'nose', title: 'Ніс' }, { key: 'mouth', title: 'Усмішка' }] },
  { id: 'body', label: 'Тіло', groups: [{ key: 'buttons', title: 'Ґудзики' }, { key: 'arms', title: 'Руки й аксесуари' }] },
  { id: 'clothes', label: 'Одяг', groups: [{ key: 'scarf' }] },
];

const MINI = [44, 34, 26];
const HEAD_VB = '-78 -236 156 132';
const FULL_VB = '-100 -232 200 236';

export function SnowmanEditor() {
  const id = useUi((u) => (typeof u.panel === 'object' && u.panel ? u.panel.snowman : null));
  const m = useScene((s) => s.snowmen.find((o) => o.id === id));
  const [tab, setTab] = useState('hat');
  if (!id || !m) return null;

  const patch = (p: Partial<SnowmanSpec>) => {
    setState((s) => ({ snowmen: s.snowmen.map((o) => (o.id === id ? { ...o, ...p } : o)) }));
    sfx('click');
  };
  const current = TABS.find((t) => t.id === tab)!;
  const headOnly = tab === 'hat' || tab === 'face';

  return (
    <aside className="editor" aria-label="Сніговик" onPointerDown={(e) => e.stopPropagation()}>
      <header className="editor__head">
        <h2>{m.balls.length < 2 ? 'Додай ще кулю' : 'Красень!'}</h2>
        <button type="button" className="ib ib--sm" aria-label="Повернути початковий вигляд" title="Як було" onClick={() => patch(DEFAULT_LOOK)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7Z" /></svg>
        </button>
        <button type="button" className="ib ib--sm" aria-label="Закрити" onClick={() => setUi({ panel: null })}>
          <svg viewBox="0 0 24 24" width="18" height="18"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
        </button>
      </header>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="editor__body">
        {tab === 'body' && (
          <div className="sizes">
            <span>Кулі: {m.balls.length} з 3</span>
            <button type="button" className="btn" onClick={() => patch({ balls: m.balls.map((r) => Math.max(26, r * 0.9)) })}>Менший</button>
            <button type="button" className="btn" onClick={() => patch({ balls: m.balls.map((r) => Math.min(170, r * 1.1)) })}>Більший</button>
            {m.balls.length < 3 && (
              <button type="button" className="btn" onClick={() => patch({ balls: [...m.balls, m.balls[m.balls.length - 1] * 0.82], ...(m.balls.length === 1 ? DEFAULT_LOOK : {}) })}>+ Куля</button>
            )}
            {m.balls.length > 1 && (
              <button type="button" className="btn" onClick={() => patch({ balls: m.balls.slice(0, -1) })}>− Куля</button>
            )}
          </div>
        )}
        {current.groups.map((g) => (
          <section key={g.key}>
            {g.title && <h3>{g.title}</h3>}
            <div className="tiles">
              {(OPTIONS[g.key] as Opt[]).map((o) => {
                const spec = { ...DEFAULT_LOOK, ...pick(m), balls: MINI, [g.key]: o.id };
                return (
                  <button
                    key={o.id}
                    type="button"
                    className={'tile' + (m[g.key] === o.id ? ' on' : '')}
                    aria-pressed={m[g.key] === o.id}
                    onClick={() => patch({ [g.key]: o.id } as Partial<SnowmanSpec>)}
                  >
                    <svg viewBox={headOnly ? HEAD_VB : FULL_VB} aria-hidden>
                      <SnowmanSvg s={spec} shadow={false} />
                    </svg>
                    <span>{o.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <footer className="editor__foot">
        <button type="button" className="btn" onClick={() => meltSnowman(m.id)}>Розтопити</button>
        <span className="hint">Перетягни сніговика, щоб переставити</span>
        <button type="button" className="btn btn--accent" onClick={() => setUi({ panel: null })}>Готово</button>
      </footer>
    </aside>
  );
}

function pick(m: SnowmanSpec) {
  const { hat, eyes, nose, mouth, buttons, arms, scarf } = m;
  return { hat, eyes, nose, mouth, buttons, arms, scarf };
}
