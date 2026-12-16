import { useEffect, useState } from 'react';
import { SCENE_H, SCENE_W } from './config';

// Progressive background: tiny blurred preview → 1760px → full 3520px (loaded when the browser is idle).
const TINY = './assets/village-plate-tiny.webp';
const MID = './assets/village-plate-1760.webp';
const FULL = './assets/village-plate.webp';

function load(src: string) {
  return new Promise<string>((res, rej) => {
    const i = new Image();
    i.onload = () => res(src);
    i.onerror = rej;
    i.src = src;
  });
}

export function Background({ onReady }: { onReady: () => void }) {
  const [src, setSrc] = useState(TINY);

  useEffect(() => {
    let alive = true;
    load(MID)
      .then((s) => {
        if (!alive) return;
        setSrc(s);
        onReady();
        const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 800));
        idle(() => load(FULL).then((f) => alive && setSrc(f)).catch(() => {}));
      })
      .catch(() => onReady());
    return () => {
      alive = false;
    };
  }, [onReady]);

  return (
    <img
      className={'plate' + (src === TINY ? ' plate--tiny' : '')}
      src={src}
      width={SCENE_W}
      height={SCENE_H}
      alt=""
      draggable={false}
    />
  );
}
