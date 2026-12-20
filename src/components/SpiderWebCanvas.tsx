import { useEffect, useRef } from 'react';

interface SpiderWebCanvasProps {
  /** Number incremented to trigger an inward/outward silk tremor pulse */
  pulseSignal: number;
  /** Throttled signal incremented as streamed tokens flow out */
  tokenPulse?: number;
  /** True while Web is actively streaming an answer */
  isStreaming: boolean;
  /** Soften center contrast when reading dense conversation text */
  dimCenter: boolean;
  /** Slightly brighter framing on the empty landing screen */
  isLanding: boolean;
}

interface PulseWave {
  radius: number;
  maxRadius: number;
  speed: number;
  alpha: number;
  direction: 'in' | 'out';
  color: string;
}

interface Dewdrop {
  spokeIdx: number;
  ringIdx: number;
  size: number;
  glintPhase: number;
}

export function SpiderWebCanvas({
  pulseSignal,
  tokenPulse = 0,
  isStreaming,
  dimCenter,
  isLanding,
}: SpiderWebCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseWavesRef = useRef<PulseWave[]>([]);
  const lastPulseRef = useRef(0);
  const lastTokenPulseRef = useRef(0);
  const propsRef = useRef({ isStreaming, dimCenter, isLanding });
  propsRef.current = { isStreaming, dimCenter, isLanding };

  useEffect(() => {
    if (pulseSignal > lastPulseRef.current) {
      lastPulseRef.current = pulseSignal;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const maxR = Math.hypot(w, h) * 0.6;
      pulseWavesRef.current.push({
        radius: maxR * 0.72,
        maxRadius: maxR,
        speed: -Math.max(520, maxR * 0.95),
        alpha: 0.78,
        direction: 'in',
        color: '#E8A33D',
      });
    }
  }, [pulseSignal]);

  useEffect(() => {
    if (tokenPulse > lastTokenPulseRef.current) {
      lastTokenPulseRef.current = tokenPulse;
      if (pulseWavesRef.current.length > 5) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const maxR = Math.hypot(w, h) * 0.56;
      pulseWavesRef.current.push({
        radius: 16,
        maxRadius: maxR,
        speed: Math.max(320, maxR * 0.58),
        alpha: 0.34,
        direction: 'out',
        color: '#F5BE6B',
      });
    }
  }, [tokenPulse]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = false;

    const SPOKES = 18;
    const RINGS = 13;

    // Deterministic organic angular offsets so the web looks naturally woven
    const angleOffsets = Array.from({ length: SPOKES }, (_, i) => {
      return Math.sin(i * 2.39996) * 0.032 + Math.cos(i * 1.13) * 0.014;
    });

    // Deterministic subtle radial ring spacing (tighter near hub, wider outward)
    const ringRatios = Array.from({ length: RINGS }, (_, r) => {
      const t = (r + 1) / RINGS;
      return 0.085 + Math.pow(t, 1.38) * 0.915;
    });

    // Sparse delicate dewdrops along silk junctions
    const dewdrops: Dewdrop[] = [];
    for (let i = 0; i < 42; i++) {
      const spokeIdx = (i * 7 + 3) % SPOKES;
      const ringIdx = 1 + ((i * 5 + 2) % (RINGS - 2));
      dewdrops.push({
        spokeIdx,
        ringIdx,
        size: 1 + (i % 3) * 0.55,
        glintPhase: i * 1.17,
      });
    }

    // Spring-displaced junction grid for tactile cursor plucking
    const dispX = new Float32Array(SPOKES * RINGS);
    const dispY = new Float32Array(SPOKES * RINGS);
    const velX = new Float32Array(SPOKES * RINGS);
    const velY = new Float32Array(SPOKES * RINGS);

    const pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      active: false,
    };

    let width = 0;
    let height = 0;
    let centerX = 0;
    let centerY = 0;
    let maxRadius = 0;
    let dpr = 1;
    let streamWaveTimer = 0;

    function resize() {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      centerX = width * 0.5;
      centerY = propsRef.current.isLanding ? height * 0.44 : height * 0.48;
      maxRadius = Math.hypot(width, height) * 0.62;
    }

    resize();
    window.addEventListener('resize', resize);

    function onPointerMove(e: PointerEvent) {
      if (prefersReducedMotion) return;
      const dx = pointer.active ? e.clientX - pointer.x : 0;
      const dy = pointer.active ? e.clientY - pointer.y : 0;
      pointer.vx = Math.max(-40, Math.min(40, dx));
      pointer.vy = Math.max(-40, Math.min(40, dy));
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }

    function onPointerLeave() {
      pointer.active = false;
      pointer.x = -9999;
      pointer.y = -9999;
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let processingIntensity = 0;
    let webRotation = 0;

    // Luminous silk droplets that race along spokes while processing an answer
    const tracers = Array.from({ length: 12 }, (_, i) => ({
      spokeIdx: Math.floor((i * SPOKES) / 12),
      progress: (i * 0.27) % 1,
      speed: 0.38 + (i % 4) * 0.11,
      dir: i % 2 === 0 ? -1 : 1, // alternating inward to hub & outward to edges
    }));

    function renderFrame(now: number) {
      if (!ctx) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const { isStreaming: streaming, dimCenter: dim, isLanding: landing } = propsRef.current;

      // Smoothly ease between calm idle drift (0) and active moving web (1)
      const targetIntensity = streaming && !prefersReducedMotion ? 1 : 0;
      const easeRate = targetIntensity > processingIntensity ? 3.8 : 2.2;
      processingIntensity += (targetIntensity - processingIntensity) * Math.min(1, dt * easeRate);

      // Rotate the entire spider web smoothly when processing
      if (!prefersReducedMotion) {
        const angularSpeed = 0.012 + processingIntensity * 0.16;
        webRotation += angularSpeed * dt;
      }

      // Smoothly shift hub vertically between landing state and active chat
      const targetCenterY = landing ? height * 0.44 : height * 0.48;
      centerY += (targetCenterY - centerY) * Math.min(1, dt * 6);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Ambient twilight depth halo around the hub (brightens warmly while processing)
      const halo = ctx.createRadialGradient(
        centerX,
        centerY,
        0,
        centerX,
        centerY,
        maxRadius * (0.65 + processingIntensity * 0.12)
      );
      halo.addColorStop(
        0,
        processingIntensity > 0.02
          ? `rgba(232, 163, 61, ${0.065 + processingIntensity * 0.13})`
          : landing
            ? 'rgba(232, 163, 61, 0.065)'
            : 'rgba(180, 194, 218, 0.045)'
      );
      halo.addColorStop(0.45, `rgba(28, 34, 48, ${0.08 + processingIntensity * 0.06})`);
      halo.addColorStop(1, 'rgba(9, 10, 15, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);

      // Emit frequent expanding silk waves while processing
      if (streaming && !prefersReducedMotion) {
        streamWaveTimer += dt;
        if (streamWaveTimer >= 0.48) {
          streamWaveTimer = 0;
          pulseWavesRef.current.push({
            radius: 18,
            maxRadius: maxRadius * 0.85,
            speed: Math.max(290, maxRadius * 0.5),
            alpha: 0.58,
            direction: 'out',
            color: '#E8A33D',
          });
        }
      } else {
        streamWaveTimer = 0.42;
      }

      // Update active waves
      const activeWaves = pulseWavesRef.current;
      for (let i = activeWaves.length - 1; i >= 0; i--) {
        const wave = activeWaves[i];
        wave.radius += wave.speed * dt;
        if (wave.direction === 'in') {
          wave.alpha -= dt * 0.75;
          if (wave.radius <= 12 || wave.alpha <= 0.01) {
            activeWaves.splice(i, 1);
            activeWaves.push({
              radius: 14,
              maxRadius: maxRadius * 0.65,
              speed: Math.max(320, maxRadius * 0.54),
              alpha: 0.55,
              direction: 'out',
              color: '#F5BE6B',
            });
          }
        } else {
          wave.alpha -= dt * 0.42;
          if (wave.radius >= wave.maxRadius || wave.alpha <= 0.01) {
            activeWaves.splice(i, 1);
          }
        }
      }

      // Precompute junction coordinates with rotation, rippling waves, and spring physics
      const px = new Float32Array(SPOKES * RINGS);
      const py = new Float32Array(SPOKES * RINGS);
      const idleBreath = prefersReducedMotion ? 0 : Math.sin(elapsed * 0.55) * 0.006;
      const activeBreath = prefersReducedMotion
        ? 0
        : Math.sin(elapsed * 2.6) * 0.022 * processingIntensity;

      for (let s = 0; s < SPOKES; s++) {
        const sway = prefersReducedMotion
          ? 0
          : Math.sin(elapsed * 2.1 + s * 0.7) * 0.014 * processingIntensity;
        const baseAngle =
          (s / SPOKES) * Math.PI * 2 + angleOffsets[s] - Math.PI / 2 + webRotation + sway;
        const cosA = Math.cos(baseAngle);
        const sinA = Math.sin(baseAngle);

        for (let r = 0; r < RINGS; r++) {
          const idx = s * RINGS + r;
          // Traveling harmonic ripple radiating from the hub along the web rings
          const ringWave = prefersReducedMotion
            ? 0
            : Math.sin(elapsed * 4.4 - r * 0.82 + s * 0.35) * 0.026 * processingIntensity;
          const dist = maxRadius * ringRatios[r] * (1 + idleBreath + activeBreath + ringWave);
          const bx = centerX + cosA * dist;
          const by = centerY + sinA * dist;

          if (!prefersReducedMotion) {
            // Spring back to rest
            const k = 28;
            const damping = 0.86;
            velX[idx] = (velX[idx] - dispX[idx] * k * dt) * damping;
            velY[idx] = (velY[idx] - dispY[idx] * k * dt) * damping;

            // Gentle pointer pluck deflection
            if (pointer.active) {
              const mdx = bx + dispX[idx] - pointer.x;
              const mdy = by + dispY[idx] - pointer.y;
              const mDist = Math.hypot(mdx, mdy);
              const influenceR = 135;
              if (mDist < influenceR && mDist > 1) {
                const factor = (1 - mDist / influenceR) * (1 - mDist / influenceR);
                velX[idx] += (pointer.vx * 0.65 + (mdx / mDist) * 18) * factor * dt * 16;
                velY[idx] += (pointer.vy * 0.65 + (mdy / mDist) * 18) * factor * dt * 16;
              }
            }

            dispX[idx] += velX[idx] * dt * 10;
            dispY[idx] += velY[idx] * dt * 10;

            const mag = Math.hypot(dispX[idx], dispY[idx]);
            if (mag > 18) {
              const scale = 18 / mag;
              dispX[idx] *= scale;
              dispY[idx] *= scale;
            }
          }

          px[idx] = bx + dispX[idx];
          py[idx] = by + dispY[idx];
        }
      }

      // Base silk opacity lifts smoothly while processing so the moving web reads unmistakably
      const radialAlphaBase =
        (landing ? 0.19 : dim ? 0.115 : 0.16) + processingIntensity * 0.13;
      const spiralAlphaBase =
        (landing ? 0.16 : dim ? 0.095 : 0.135) + processingIntensity * 0.11;

      // 1. Draw radial anchor spokes
      for (let s = 0; s < SPOKES; s++) {
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        for (let r = 0; r < RINGS; r++) {
          const idx = s * RINGS + r;
          ctx.lineTo(px[idx], py[idx]);
        }
        const spokeAmber = processingIntensity > 0.05 && s % 3 === 0;
        ctx.strokeStyle = spokeAmber
          ? `rgba(232, 163, 61, ${radialAlphaBase * (0.68 + processingIntensity * 0.38)})`
          : `rgba(214, 222, 234, ${radialAlphaBase})`;
        ctx.lineWidth = s % 3 === 0 ? 1.1 + processingIntensity * 0.45 : 0.72 + processingIntensity * 0.2;
        ctx.stroke();
      }

      // 2. Draw concentric capture spirals with authentic catenary sag toward center
      for (let r = 0; r < RINGS; r++) {
        const ringFade = 0.58 + (r / RINGS) * 0.48;
        ctx.beginPath();
        for (let s = 0; s < SPOKES; s++) {
          const nextS = (s + 1) % SPOKES;
          const idxA = s * RINGS + r;
          const idxB = nextS * RINGS + r;
          const ax = px[idxA];
          const ay = py[idxA];
          const bx = px[idxB];
          const by = py[idxB];

          // Slight animated tension sag while processing
          const dynamicSag =
            prefersReducedMotion
              ? 0
              : Math.sin(elapsed * 3.8 - r * 0.7 + s) * 0.032 * processingIntensity;
          const sag = 0.095 + (r % 2) * 0.018 + dynamicSag;
          const mx = (ax + bx) * 0.5;
          const my = (ay + by) * 0.5;
          const cx = mx + (centerX - mx) * sag;
          const cy = my + (centerY - my) * sag;

          if (s === 0) {
            ctx.moveTo(ax, ay);
          }
          ctx.quadraticCurveTo(cx, cy, bx, by);
        }
        ctx.closePath();

        // Highlight wave intersection glow along rings
        let waveBoost = 0;
        const ringDist = maxRadius * ringRatios[r];
        for (let w = 0; w < activeWaves.length; w++) {
          const wave = activeWaves[w];
          const delta = Math.abs(ringDist - wave.radius);
          if (delta < 80) {
            waveBoost = Math.max(waveBoost, (1 - delta / 80) * wave.alpha);
          }
        }

        if (waveBoost > 0.02) {
          ctx.strokeStyle = `rgba(232, 163, 61, ${Math.min(0.75, spiralAlphaBase + waveBoost * 0.58)})`;
          ctx.lineWidth = 0.9 + waveBoost * 1.25;
        } else {
          ctx.strokeStyle = `rgba(214, 222, 234, ${spiralAlphaBase * ringFade})`;
          ctx.lineWidth = r < 2 ? 0.85 : 0.72;
        }
        ctx.stroke();
      }

      // 3. Draw luminous silk tremor waves
      for (let w = 0; w < activeWaves.length; w++) {
        const wave = activeWaves[w];
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.max(0, wave.radius), 0, Math.PI * 2);
        ctx.strokeStyle =
          wave.color === '#F5BE6B'
            ? `rgba(245, 190, 107, ${wave.alpha * 0.28})`
            : `rgba(232, 163, 61, ${wave.alpha * 0.34})`;
        ctx.lineWidth = 1.35;
        ctx.stroke();
      }

      // 4. Racing amber signal tracers flowing along radial spokes while processing
      if (processingIntensity > 0.04 && !prefersReducedMotion) {
        for (let i = 0; i < tracers.length; i++) {
          const tr = tracers[i];
          tr.progress += tr.speed * tr.dir * dt;
          if (tr.progress > 1) tr.progress -= 1;
          if (tr.progress < 0) tr.progress += 1;

          const s = tr.spokeIdx;
          const tailOffset = tr.dir > 0 ? -0.14 : 0.14;
          const pHead = Math.max(0, Math.min(1, tr.progress));
          const pTail = Math.max(0, Math.min(1, tr.progress + tailOffset));

          const outerIdx = s * RINGS + (RINGS - 1);
          const ox = px[outerIdx] - centerX;
          const oy = py[outerIdx] - centerY;

          const hx = centerX + ox * pHead;
          const hy = centerY + oy * pHead;
          const tx = centerX + ox * pTail;
          const ty = centerY + oy * pTail;

          const grad = ctx.createLinearGradient(tx, ty, hx, hy);
          grad.addColorStop(0, 'rgba(245, 190, 107, 0)');
          grad.addColorStop(1, `rgba(245, 190, 107, ${0.78 * processingIntensity})`);

          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(hx, hy);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(hx, hy, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 224, 166, ${0.9 * processingIntensity})`;
          ctx.fill();
        }
      }

      // 5. Subtle dewdrops shimmering at silk intersections
      for (let i = 0; i < dewdrops.length; i++) {
        const d = dewdrops[i];
        const idx = d.spokeIdx * RINGS + d.ringIdx;
        const x = px[idx];
        const y = py[idx];
        const glint = prefersReducedMotion
          ? 0.45
          : 0.25 +
            0.55 *
              (0.5 + 0.5 * Math.sin(elapsed * (1.1 + processingIntensity * 2.2) + d.glintPhase));

        const alpha = (landing ? 0.42 : dim ? 0.2 : 0.32) * glint + processingIntensity * 0.28;
        ctx.beginPath();
        ctx.arc(x, y, d.size + processingIntensity * 0.45, 0, Math.PI * 2);
        ctx.fillStyle =
          i % 5 === 0 || processingIntensity > 0.35
            ? `rgba(245, 190, 107, ${Math.min(0.88, alpha * 1.15)})`
            : `rgba(236, 242, 250, ${Math.min(0.85, alpha)})`;
        ctx.fill();
      }

      // 6. Center silk hub rings (counter-rotating while processing)
      if (landing || processingIntensity > 0.04) {
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(elapsed * (0.4 + processingIntensity * 1.6));
        ctx.beginPath();
        ctx.arc(0, 0, 14 + processingIntensity * 10, 0, Math.PI * 1.25);
        ctx.strokeStyle = `rgba(232, 163, 61, ${0.22 + processingIntensity * 0.5})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        if (processingIntensity > 0.05) {
          ctx.save();
          ctx.translate(centerX, centerY);
          ctx.rotate(-elapsed * 1.15);
          ctx.beginPath();
          ctx.arc(0, 0, 36 + Math.sin(elapsed * 3) * 4, 0, Math.PI * 0.8);
          ctx.strokeStyle = `rgba(214, 222, 234, ${0.38 * processingIntensity})`;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    }

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      aria-hidden="true"
    />
  );
}
