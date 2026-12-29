/**
 * Guilloche line work: the engraved pattern on official certificates.
 * Curves are computed once at module load.
 */
function rosette(rings: number, lobes: number, inner: number, outer: number, amplitude: number): string[] {
  return Array.from({ length: rings }, (_, k) => {
    const t = k / (rings - 1);
    const base = inner + (outer - inner) * t;
    const phase = t * Math.PI * 2;
    const points = Array.from({ length: 241 }, (_, i) => {
      const a = (i / 240) * Math.PI * 2;
      const r = base + amplitude * Math.sin(lobes * a + phase);
      return `${(200 + r * Math.cos(a)).toFixed(1)} ${(200 + r * Math.sin(a)).toFixed(1)}`;
    });
    return `M${points.join('L')}Z`;
  });
}

function waves(lines: number): string[] {
  return Array.from({ length: lines }, (_, k) => {
    const phase = (k / lines) * Math.PI * 2;
    const points = Array.from({ length: 161 }, (_, i) => {
      const x = i * 5;
      const envelope = 12 + 11 * Math.sin(x / 95);
      return `${x} ${(28 + envelope * Math.sin(x / 34 + phase)).toFixed(1)}`;
    });
    return `M${points.join('L')}`;
  });
}

const ROSETTE = [...rosette(16, 12, 92, 168, 22), ...rosette(9, 8, 34, 66, 13)];
const WAVES = waves(14);

export function GuillocheRosette({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={`guilloche pointer-events-none ${className}`} aria-hidden="true">
      {ROSETTE.map((d, i) => (
        <path key={i} d={d} pathLength={1} style={{ animationDelay: `${i * 35}ms` }} />
      ))}
    </svg>
  );
}

export function GuillocheBand({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 56"
      preserveAspectRatio="xMaxYMid slice"
      className={`guilloche pointer-events-none ${className}`}
      aria-hidden="true"
    >
      {WAVES.map((d, i) => (
        <path key={i} d={d} pathLength={1} style={{ animationDelay: `${i * 40}ms` }} />
      ))}
    </svg>
  );
}
