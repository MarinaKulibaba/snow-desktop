import { LAMPS } from './config';

// Living light and air on top of the painted plate: drifting fog around the castle,
// breathing street lamps, and a cold vignette that pulls the eye to the square.

export function Fog() {
  return (
    <div className="fog" aria-hidden>
      <div className="fog__band fog__band--a" />
      <div className="fog__band fog__band--b" />
      <div className="fog__band fog__band--c" />
    </div>
  );
}

export function Lamps() {
  return (
    <>
      {LAMPS.map((l, i) => (
        <div
          key={l.id}
          className="lamp"
          aria-hidden
          style={{
            left: l.x - l.r * 2,
            top: l.y - l.r * 2,
            width: l.r * 4,
            height: l.r * 4,
            animationDelay: `${-i * 1.7}s`,
          }}
        />
      ))}
    </>
  );
}

export function Vignette() {
  return <div className="vignette" aria-hidden />;
}
