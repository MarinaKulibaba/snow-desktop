import { useCallback, useEffect, useRef, useState } from 'react';
import { Stage, World } from './scene/Stage';
import { Background } from './scene/Background';
import { Fog, Lamps, Vignette } from './scene/Atmosphere';
import { Windows } from './scene/Windows';
import { ChristmasTree } from './scene/ChristmasTree';
import { SnowParticles } from './scene/SnowParticles';
import { ControlPanel } from './ui/ControlPanel';
import { GroundSnow } from './scene/ground/GroundSnow';
import { Tractor } from './scene/Tractor';
import { Snowmen } from './scene/snowmen/Snowmen';
import { Garlands, GarlandTool } from './scene/garlands/Garlands';
import { SnowmanEditor } from './ui/SnowmanEditor';
import { TreeDecorator } from './ui/TreeDecorator';
import { DragGhost } from './scene/tree/drag';
import { setUi } from './state/ui';
import { Slingshot } from './ui/Slingshot';
import { getState } from './state/store';
import { setSound } from './audio/ambient';
import { watchPerformance } from './state/perf';

// Layer order (back → front):
//   World "back":  painted plate · fog · lamp glow · interactive windows
//   Canvas:        far snow
//   World "front": Christmas tree (separate sprite)        ← decorations go here in Phase 2
//   Canvas:        near snow + bokeh
//   Screen:        vignette · control panel · toasts

export default function App() {
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef(0);

  const showToast = useCallback((s: string) => {
    setToast(s);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => watchPerformance(), []);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setUi({ panel: null, mode: 'play' }); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  // Sound was on last time: browsers need one gesture before audio can start.
  useEffect(() => {
    if (!getState().sound) return;
    const go = () => setSound(true, getState().volume);
    window.addEventListener('pointerdown', go, { once: true });
    window.addEventListener('keydown', go, { once: true });
    return () => {
      window.removeEventListener('pointerdown', go);
      window.removeEventListener('keydown', go);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let seen = false;
    try { seen = localStorage.getItem('magical-village:hint') === '1'; } catch { /* ignore */ }
    if (seen) return;
    const t = window.setTimeout(() => {
      showToast('Затисни мишку на снігу й покатай — виліпиш кулю для сніговика. Ялинку прикрашає клік по ній');
      try { localStorage.setItem('magical-village:hint', '1'); } catch { /* ignore */ }
    }, 1400);
    return () => window.clearTimeout(t);
  }, [ready, showToast]);

  return (
    <Stage>
      <World name="back">
        <Background onReady={onReady} />
        <Fog />
        <Lamps />
        <GroundSnow />
        <Windows />
        <Garlands />
      </World>
      <SnowParticles layer="back" />
      <World name="front">
        <Snowmen />
        <ChristmasTree />
        <Tractor />
      </World>
      <SnowParticles layer="front" />
      <Vignette />
      <div className={'curtain' + (ready ? ' curtain--up' : '')} aria-hidden />
      <GarlandTool />
      <Slingshot />
      <ControlPanel onToast={showToast} />
      <SnowmanEditor />
      <TreeDecorator />
      <DragGhost />
      <div className={'toast' + (toast ? ' toast--show' : '')} role="status" aria-live="polite">
        {toast}
      </div>
    </Stage>
  );
}
