interface WebWeavingLoaderProps {
  label: string;
  size?: number;
}

// 8 radial anchor spokes from center (32, 32) outward with slight organic rhythm
const SPOKES: Array<{ x2: number; y2: number; delay: string }> = Array.from(
  { length: 8 },
  (_, i) => {
    const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const len = 26;
    return {
      x2: Number((32 + Math.cos(angle) * len).toFixed(2)),
      y2: Number((32 + Math.sin(angle) * len).toFixed(2)),
      delay: `${(i * 0.045).toFixed(3)}s`,
    };
  }
);

// Build a catenary orb-web ring path with authentic inward silk sag
function buildCatenaryRing(radius: number, sagFactor = 0.14): string {
  const cx = 32;
  const cy = 32;
  const count = 8;
  let d = '';
  for (let i = 0; i < count; i++) {
    const a1 = (i / count) * Math.PI * 2 - Math.PI / 2;
    const a2 = ((i + 1) / count) * Math.PI * 2 - Math.PI / 2;
    const x1 = cx + Math.cos(a1) * radius;
    const y1 = cy + Math.sin(a1) * radius;
    const x2 = cx + Math.cos(a2) * radius;
    const y2 = cy + Math.sin(a2) * radius;
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const qx = mx + (cx - mx) * sagFactor;
    const qy = my + (cy - my) * sagFactor;
    if (i === 0) {
      d += `M ${x1.toFixed(2)} ${y1.toFixed(2)}`;
    }
    d += ` Q ${qx.toFixed(2)} ${qy.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }
  return d;
}

const INNER_RING = buildCatenaryRing(10.5, 0.16);
const MID_RING = buildCatenaryRing(17.5, 0.15);
const OUTER_RING = buildCatenaryRing(24.5, 0.14);

const DEWDROPS: Array<{ x: number; y: number; r: number; delay: string }> = [
  { x: 32, y: 14.5, r: 1.35, delay: '0.18s' },
  { x: 44.4, y: 19.6, r: 1.15, delay: '0.28s' },
  { x: 49.5, y: 32, r: 1.35, delay: '0.38s' },
  { x: 44.4, y: 44.4, r: 1.15, delay: '0.48s' },
  { x: 32, y: 49.5, r: 1.35, delay: '0.58s' },
  { x: 19.6, y: 44.4, r: 1.15, delay: '0.68s' },
  { x: 14.5, y: 32, r: 1.35, delay: '0.78s' },
  { x: 19.6, y: 19.6, r: 1.15, delay: '0.88s' },
];

export function WebWeavingLoader({ label, size = 56 }: WebWeavingLoaderProps) {
  return (
    <div
      className="flex items-center gap-4 py-1"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Faint guide anchor web so geometry reads immediately on frame 1 */}
          <g stroke="rgba(214,220,229,0.12)" strokeWidth="0.75">
            {SPOKES.map((s, idx) => (
              <line key={`bg-s-${idx}`} x1="32" y1="32" x2={s.x2} y2={s.y2} />
            ))}
            <path d={OUTER_RING} />
          </g>

          {/* Phase 1: Radial anchor spokes shooting outward from hub */}
          <g stroke="#D6DCE5" strokeWidth="1.05" strokeLinecap="round">
            {SPOKES.map((s, idx) => (
              <line
                key={`s-${idx}`}
                x1="32"
                y1="32"
                x2={s.x2}
                y2={s.y2}
                pathLength={1}
                className="web-weave-spoke"
                style={{ animationDelay: s.delay }}
              />
            ))}
          </g>

          {/* Phase 2: Inner capture spiral */}
          <path
            d={INNER_RING}
            pathLength={1}
            stroke="#E8A33D"
            strokeWidth="1.25"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="web-weave-inner"
          />

          {/* Phase 3: Middle silver-silk spiral */}
          <path
            d={MID_RING}
            pathLength={1}
            stroke="#D6DCE5"
            strokeWidth="1.1"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="web-weave-inner"
            style={{ animationDelay: '0.16s' }}
          />

          {/* Phase 4: Outer glowing amber-gold capture ring */}
          <path
            d={OUTER_RING}
            pathLength={1}
            stroke="#F5BE6B"
            strokeWidth="1.2"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="web-weave-outer"
          />

          {/* Tiny dewdrop beads forming at silk junctions */}
          {DEWDROPS.map((d, idx) => (
            <circle
              key={`dew-${idx}`}
              cx={d.x}
              cy={d.y}
              r={d.r}
              fill={idx % 2 === 0 ? '#F5BE6B' : '#E8ECF2'}
              className="web-weave-dew"
              style={{ animationDelay: d.delay }}
            />
          ))}

          {/* Orbiting silk spinner tip tracing the web */}
          <g className="web-weave-spinner">
            <circle cx="32" cy="14.5" r="2.2" fill="#F5BE6B" />
            <circle cx="32" cy="14.5" r="4.5" fill="rgba(232,163,61,0.22)" />
          </g>

          {/* Central hub anchor knot */}
          <circle cx="32" cy="32" r="2.6" fill="#E8A33D" />
          <circle cx="32" cy="32" r="5" stroke="rgba(232,163,61,0.35)" strokeWidth="0.9" />
        </svg>
      </div>

      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-sm font-medium text-[#E2E7EF]">
          <span>{label}</span>
          <span className="silk-caret" aria-hidden="true" />
        </div>
        <p className="mt-0.5 text-xs text-[#8D97A8]">Spinning answer threads</p>
      </div>
    </div>
  );
}
