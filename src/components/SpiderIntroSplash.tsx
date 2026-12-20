import { useEffect, useRef, useState } from 'react';

interface SpiderIntroSplashProps {
  onContinue: () => void;
}

const SPOKE_COUNT = 8;
const RING_RADII = [34, 68, 104, 142];
const SAG_FACTOR = 0.16;

interface Point {
  x: number;
  y: number;
}

interface Segment {
  p0: Point;
  c: Point;
  p1: Point;
  kind: 'spoke' | 'ring';
}

function easeInOutSine(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

function quadPoint(p0: Point, c: Point, p1: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * c.x + t * t * p1.x,
    y: mt * mt * p0.y + 2 * mt * t * c.y + t * t * p1.y,
  };
}

function quadTangent(p0: Point, c: Point, p1: Point, t: number): number {
  const dx = 2 * (1 - t) * (c.x - p0.x) + 2 * t * (p1.x - c.x);
  const dy = 2 * (1 - t) * (c.y - p0.y) + 2 * t * (p1.y - c.y);
  return Math.atan2(dy, dx);
}

// Exact De Casteljau split for mathematically smooth partial quadratic Bézier curves
function drawPartialQuad(
  ctx: CanvasRenderingContext2D,
  p0: Point,
  c: Point,
  p1: Point,
  progress: number
) {
  const t = Math.max(0, Math.min(1, progress));
  if (t <= 0.001) return;
  if (t >= 0.999) {
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.quadraticCurveTo(c.x, c.y, p1.x, p1.y);
    ctx.stroke();
    return;
  }
  const q0 = { x: p0.x + (c.x - p0.x) * t, y: p0.y + (c.y - p0.y) * t };
  const q1 = { x: c.x + (p1.x - c.x) * t, y: c.y + (p1.y - c.y) * t };
  const end = { x: q0.x + (q1.x - q0.x) * t, y: q0.y + (q1.y - q0.y) * t };
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(q0.x, q0.y, end.x, end.y);
  ctx.stroke();
}

interface ChoreographyStep {
  segment?: Segment;
  from: Point;
  to: Point;
  ctrl: Point;
  duration: number;
  drawKind?: 'spoke' | 'ring';
}

function buildChoreography(): {
  steps: ChoreographyStep[];
  spokeSegments: Segment[];
  ringSegments: Segment[];
  totalDuration: number;
} {
  const spokeSegments: Segment[] = [];
  const ringSegments: Segment[] = [];
  const steps: ChoreographyStep[] = [];
  const maxR = RING_RADII[RING_RADII.length - 1];
  const angles = Array.from(
    { length: SPOKE_COUNT },
    (_, i) => (i / SPOKE_COUNT) * Math.PI * 2 - Math.PI / 2
  );

  // Build radial spoke segments + continuous out-and-back spider steps (no teleport snaps!)
  for (let i = 0; i < SPOKE_COUNT; i++) {
    const a = angles[i];
    const p0 = { x: 0, y: 0 };
    const p1 = { x: Math.cos(a) * maxR, y: Math.sin(a) * maxR };
    const c = { x: p1.x * 0.5, y: p1.y * 0.5 };
    const seg: Segment = { p0, c, p1, kind: 'spoke' };
    spokeSegments.push(seg);

    // Crawl outward laying the spoke
    steps.push({ segment: seg, from: p0, to: p1, ctrl: c, duration: 0.44, drawKind: 'spoke' });

    // Smoothly return inward along the spoke to hub (except after last spoke, glide straight to ring 1 start)
    if (i < SPOKE_COUNT - 1) {
      steps.push({ from: p1, to: p0, ctrl: c, duration: 0.24 });
    } else {
      const r0 = RING_RADII[0];
      const ringStart = { x: Math.cos(angles[0]) * r0, y: Math.sin(angles[0]) * r0 };
      const arcMid = {
        x: Math.cos(angles[0] - 0.55) * (maxR * 0.58),
        y: Math.sin(angles[0] - 0.55) * (maxR * 0.58),
      };
      steps.push({ from: p1, to: ringStart, ctrl: arcMid, duration: 0.46 });
    }
  }

  // Build catenary orb-web rings with silky step-outs between rings
  let segCursor = 0;
  for (let rIdx = 0; rIdx < RING_RADII.length; rIdx++) {
    const r = RING_RADII[rIdx];
    const sag = SAG_FACTOR + (RING_RADII.length - rIdx) * 0.015;
    for (let i = 0; i < SPOKE_COUNT; i++) {
      const a1 = angles[i];
      const a2 = angles[(i + 1) % SPOKE_COUNT];
      const p0 = { x: Math.cos(a1) * r, y: Math.sin(a1) * r };
      const p1 = { x: Math.cos(a2) * r, y: Math.sin(a2) * r };
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const c = { x: mx * (1 - sag), y: my * (1 - sag) };
      const seg: Segment = { p0, c, p1, kind: 'ring' };
      ringSegments.push(seg);

      steps.push({ segment: seg, from: p0, to: p1, ctrl: c, duration: 0.34, drawKind: 'ring' });
      segCursor++;
    }

    // Smooth step outward along spoke 0 to the next ring radius
    if (rIdx < RING_RADII.length - 1) {
      const nextR = RING_RADII[rIdx + 1];
      const a0 = angles[0];
      const from = { x: Math.cos(a0) * r, y: Math.sin(a0) * r };
      const to = { x: Math.cos(a0) * nextR, y: Math.sin(a0) * nextR };
      steps.push({
        from,
        to,
        ctrl: { x: (from.x + to.x) * 0.5, y: (from.y + to.y) * 0.5 },
        duration: 0.22,
      });
    }
  }

  // Final smooth glide back to the center perch
  if (segCursor > 0) {
    const lastRing = ringSegments[ringSegments.length - 1];
    steps.push({
      from: lastRing.p1,
      to: { x: 0, y: 0 },
      ctrl: { x: lastRing.p1.x * 0.45, y: lastRing.p1.y * 0.45 },
      duration: 0.9,
    });
  }

  const totalDuration = steps.reduce((sum, s) => sum + s.duration, 0);
  return { steps, spokeSegments, ringSegments, totalDuration };
}

function drawRedSpider(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
  scale: number,
  gaitPhase: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(scale, scale);

  // Soft crimson glow behind spider
  const aura = ctx.createRadialGradient(-2, 0, 2, -2, 0, 44);
  aura.addColorStop(0, 'rgba(255, 45, 85, 0.34)');
  aura.addColorStop(0.55, 'rgba(190, 18, 60, 0.13)');
  aura.addColorStop(1, 'rgba(9, 10, 15, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(-2, 0, 44, 0, Math.PI * 2);
  ctx.fill();

  // 8 articulated bright-red spider legs with smooth alternating stepping
  const legSpecs = [
    { bx: 5, by: -5, kdx: 10, kdy: -14, fdx: 22, fdy: -20, phase: 0 },
    { bx: 2, by: -6, kdx: 2, kdy: -18, fdx: 10, fdy: -28, phase: Math.PI },
    { bx: -2, by: -6, kdx: -8, kdy: -18, fdx: -16, fdy: -27, phase: 0.4 },
    { bx: -5, by: -5, kdx: -16, kdy: -14, fdx: -26, fdy: -22, phase: Math.PI + 0.4 },
  ];

  ctx.strokeStyle = '#FF2D55';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const side of [-1, 1]) {
    for (const leg of legSpecs) {
      const swing = Math.sin(gaitPhase + leg.phase) * 3.4 * side;
      const lift = Math.max(0, Math.cos(gaitPhase + leg.phase)) * 2.2;
      const kx = leg.bx + leg.kdx + swing * 0.38;
      const ky = side * (Math.abs(leg.kdy) + lift);
      const fx = leg.bx + leg.fdx + swing;
      const fy = side * (Math.abs(leg.fdy) + lift * 0.35);
      ctx.beginPath();
      ctx.moveTo(leg.bx, side * Math.abs(leg.by));
      ctx.quadraticCurveTo(kx, ky, fx, fy);
      ctx.stroke();
    }
  }

  // Glossy red abdomen (matching the user's sketch)
  ctx.beginPath();
  ctx.ellipse(-9, 0, 12.5, 9.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#E11D48';
  ctx.fill();
  ctx.strokeStyle = '#FF6B85';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Crisp black hourglass X mark on the red abdomen
  ctx.strokeStyle = '#090A0F';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14.5, -5.2);
  ctx.lineTo(-4.5, 5.2);
  ctx.moveTo(-14.5, 5.2);
  ctx.lineTo(-4.5, -5.2);
  ctx.stroke();

  // Red cephalothorax (head)
  ctx.beginPath();
  ctx.ellipse(8, 0, 7.2, 6.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#F43F5E';
  ctx.fill();
  ctx.strokeStyle = '#090A0F';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#090A0F';
  ctx.beginPath();
  ctx.arc(12.2, -2.4, 1.5, 0, Math.PI * 2);
  ctx.arc(12.2, 2.4, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFE4E6';
  ctx.beginPath();
  ctx.arc(12.7, -2.8, 0.55, 0, Math.PI * 2);
  ctx.arc(12.7, 2, 0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function SpiderIntroSplash({ onContinue }: SpiderIntroSplashProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [exiting, setExiting] = useState(false);
  const exitingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  const handleDismiss = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      onContinue();
    }, 460);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { steps, spokeSegments, ringSegments, totalDuration } = buildChoreography();

    // Precompute cumulative start times for O(1)-simple lookup
    const stepStarts: number[] = [];
    let acc = 0;
    for (const s of steps) {
      stepStarts.push(acc);
      acc += s.duration;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let firstNow: number | null = null;
    let lastNow: number | null = null;
    let gaitPhase = 0;
    let smoothedHeading = -Math.PI * 0.5;
    let lastX = 0;
    let lastY = 0;

    function render(now: number) {
      if (!ctx) return;
      if (firstNow === null) firstNow = now;
      if (lastNow === null) lastNow = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const elapsed = Math.max(0, (now - firstNow) / 1000);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const webScale = Math.min(1.2, Math.max(0.72, Math.min(width, height) / 470));
      const cx = width * 0.5;
      const cy = height * 0.44;

      // Soft crimson & silver atmospheric glow behind the web
      const breath = 0.5 + 0.5 * Math.sin(elapsed * 1.4);
      const bgGlow = ctx.createRadialGradient(cx, cy, 12, cx, cy, (255 + breath * 14) * webScale);
      bgGlow.addColorStop(0, `rgba(255, 45, 85, ${0.13 + breath * 0.04})`);
      bgGlow.addColorStop(0.46, 'rgba(148, 163, 184, 0.055)');
      bgGlow.addColorStop(1, 'rgba(9, 10, 15, 0)');
      ctx.fillStyle = bgGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, 270 * webScale, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(webScale, webScale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Faint silk blueprint guides
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.055)';
      ctx.lineWidth = 1;
      for (const s of spokeSegments) {
        ctx.beginPath();
        ctx.moveTo(s.p0.x, s.p0.y);
        ctx.lineTo(s.p1.x, s.p1.y);
        ctx.stroke();
      }

      // Find current step along continuous choreography
      let activeIdx = steps.length - 1;
      let rawT = 1;
      const finished = elapsed >= totalDuration;

      if (!finished) {
        for (let i = 0; i < steps.length; i++) {
          if (elapsed < stepStarts[i] + steps[i].duration) {
            activeIdx = i;
            rawT = (elapsed - stepStarts[i]) / steps[i].duration;
            break;
          }
        }
      }

      // Draw all completed segments cleanly
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.82)';
      ctx.lineWidth = 2;
      for (let i = 0; i < (finished ? steps.length : activeIdx); i++) {
        const s = steps[i];
        if (s.segment && s.drawKind === 'spoke') {
          drawPartialQuad(ctx, s.segment.p0, s.segment.c, s.segment.p1, 1);
        }
      }

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.88)';
      ctx.lineWidth = 1.9;
      for (let i = 0; i < (finished ? steps.length : activeIdx); i++) {
        const s = steps[i];
        if (s.segment && s.drawKind === 'ring') {
          drawPartialQuad(ctx, s.segment.p0, s.segment.c, s.segment.p1, 1);
        }
      }

      // Dewdrop shimmer beads on completed ring junctions
      const completedRings = finished
        ? ringSegments.length
        : steps.slice(0, activeIdx).filter((s) => s.drawKind === 'ring').length;
      for (let i = 0; i < completedRings; i++) {
        if (i % 2 === 0) {
          const s = ringSegments[i];
          const twinkle = finished ? 0.42 + 0.46 * Math.sin(elapsed * 2.2 + i * 0.9) : 0.72;
          ctx.fillStyle = `rgba(248, 250, 252, ${twinkle})`;
          ctx.beginPath();
          ctx.arc(s.p0.x, s.p0.y, 1.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Active segment silk trail + spider position/heading
      let targetX = 0;
      let targetY = 0;
      let targetHeading = -Math.PI * 0.62 + Math.sin(elapsed * 0.65) * 0.08;
      let gaitSpeed = 1.1;

      if (!finished) {
        const curStep = steps[activeIdx];
        // Smooth ease for travel & exact Bézier trail behind spinneret
        const easedT =
          curStep.drawKind === 'ring' ? easeInOutSine(rawT) : easeOutCubic(rawT);

        if (curStep.segment) {
          ctx.strokeStyle =
            curStep.drawKind === 'spoke'
              ? 'rgba(203, 213, 225, 0.9)'
              : 'rgba(241, 245, 249, 0.95)';
          ctx.lineWidth = curStep.drawKind === 'spoke' ? 2 : 1.9;
          drawPartialQuad(ctx, curStep.segment.p0, curStep.segment.c, curStep.segment.p1, easedT);
        }

        const pos = quadPoint(curStep.from, curStep.ctrl, curStep.to, easedT);
        targetX = pos.x;
        targetY = pos.y;
        targetHeading = quadTangent(curStep.from, curStep.ctrl, curStep.to, Math.min(0.98, Math.max(0.02, easedT)));

        const moveSpeed = Math.hypot(targetX - lastX, targetY - lastY) / dt;
        gaitSpeed = Math.max(1.2, Math.min(6.4, moveSpeed * 0.052));
      } else {
        targetX = Math.sin(elapsed * 0.72) * 3.2;
        targetY = Math.cos(elapsed * 0.92) * 2.8;
      }

      lastX = targetX;
      lastY = targetY;

      // Exponentially smoothed heading rotation (eliminates sharp 45° corner snaps!)
      const turnAlpha = 1 - Math.exp(-9 * dt);
      smoothedHeading = lerpAngle(smoothedHeading, targetHeading, turnAlpha);

      // Soft silk glow bead at the spider's spinneret while actively weaving
      if (!finished && steps[activeIdx].segment) {
        ctx.fillStyle = 'rgba(255, 195, 210, 0.65)';
        ctx.beginPath();
        ctx.arc(
          targetX - Math.cos(smoothedHeading) * 14,
          targetY - Math.sin(smoothedHeading) * 14,
          2.2,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Smoothly accumulate leg gait phase
      gaitPhase += dt * gaitSpeed;

      drawRedSpider(ctx, targetX, targetY, smoothedHeading, 1.05, gaitPhase);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    }

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleDismiss}
      aria-label="Click anywhere to continue to Web"
      className={`fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-end bg-[#090A0F] pb-[16vh] select-none transition-opacity duration-500 ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 h-full w-full"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col items-center gap-2 text-center">
        <p className="silk-text-glow motion-safe:animate-pulse font-display text-lg font-semibold tracking-wide sm:text-xl">
          Click anywhere to continue
        </p>
      </div>
    </div>
  );
}
