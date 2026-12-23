import { useEffect, useRef } from 'react';

export interface SpiderRepairTarget {
  x: number;
  y: number;
  seq: number;
}

interface RedBlackSpiderProps {
  /** True while Web is loading or streaming an answer */
  isActive: boolean;
  /** Incremented whenever a new question is sent to trigger an active crawl */
  pulseSignal: number;
  /** Manually hide the spider ("hat ne") or show it again ("avi ja") with a red smoke PUFF */
  hidden?: boolean;
  /** Target viewport coordinates to sprint to and repair (cracked clock) */
  repairTarget?: SpiderRepairTarget | null;
  /** Called once the spider finishes stitching the clock crack */
  onRepairComplete?: () => void;
  /** True when user hovers too long on the clock (spider gets angry before jumpscare) */
  angryMode?: boolean;
}

export function RedBlackSpider({
  isActive,
  pulseSignal,
  hidden = false,
  repairTarget = null,
  onRepairComplete,
  angryMode = false,
}: RedBlackSpiderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(isActive);
  const hiddenPropRef = useRef(hidden);
  const repairTargetRef = useRef<SpiderRepairTarget | null>(repairTarget);
  const onRepairCompleteRef = useRef(onRepairComplete);
  const angryRef = useRef(angryMode);
  const activeTimerRef = useRef(0);
  const lastPulseRef = useRef(pulseSignal);

  activeRef.current = isActive;
  hiddenPropRef.current = hidden;
  repairTargetRef.current = repairTarget;
  onRepairCompleteRef.current = onRepairComplete;
  angryRef.current = angryMode;

  useEffect(() => {
    if (pulseSignal !== lastPulseRef.current) {
      lastPulseRef.current = pulseSignal;
      // Guarantee 3.2 seconds of active crawling even on ultra-fast replies
      activeTimerRef.current = 3.2;
    }
  }, [pulseSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      // Clamp current perch inside visible viewport after any resize
      const padX = Math.max(56, Math.min(100, width * 0.1));
      const padTop = 98;
      const padBottom = Math.max(120, height * 0.18);
      spotX = Math.max(padX, Math.min(width - padX, spotX));
      spotY = Math.max(padTop, Math.min(height - padBottom, spotY));
    }

    // Reliable dt-based 5-6 second vanish & random respawn state
    let spotX = Math.max(90, Math.min(width - 72, width * 0.84));
    let spotY = Math.min(220, Math.max(126, height * 0.25));
    let spotHeading = Math.PI * 0.5;
    let teleportTimer = 0;
    let teleportInterval = 5 + Math.random(); // strictly 5.0 - 6.0 seconds
    let spawnState: 'visible' | 'fading_out' | 'hidden' | 'fading_in' = 'visible';
    let wasHiddenProp = hiddenPropRef.current;
    if (wasHiddenProp) {
      spawnState = 'hidden';
    }
    let hiddenTimer = 0;
    let spawnAlpha = wasHiddenProp ? 0 : 1;
    let lastSpiderX = spotX;
    let lastSpiderY = spotY;
    let ripples: Array<{ x: number; y: number; r: number; alpha: number; color: string }> = [];
    let smokePuffs: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      maxR: number;
      life: number;
      maxLife: number;
      hue: string;
    }> = [];
    let puffBubbles: Array<{
      x: number;
      y: number;
      life: number;
      maxLife: number;
      tilt: number;
      label: string;
    }> = [];
    let repairSparks: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
      size: number;
      color: string;
    }> = [];

    let lastRepairSeq = 0;
    let repairState: 'idle' | 'running' | 'fixing' | 'returning' = 'idle';
    let repairX = spotX;
    let repairY = spotY;
    let repairHeading = spotHeading;
    let fixTimer = 0;
    let sparkAccum = 0;
    let repairCallbackFired = false;

    function triggerSmokePuff(px: number, py: number, label = 'PUFF!') {
      ripples.push({ x: px, y: py, r: 8, alpha: 0.92, color: '255, 45, 85' });
      ripples.push({ x: px, y: py, r: 18, alpha: 0.55, color: '255, 110, 140' });

      const palette = [
        '255, 36, 76',
        '225, 29, 72',
        '190, 18, 60',
        '255, 92, 120',
        '136, 19, 55',
      ];
      const count = 24;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = 28 + Math.random() * 92;
        const maxR = 26 + Math.random() * 34;
        smokePuffs.push({
          x: px + (Math.random() - 0.5) * 18,
          y: py + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18 - Math.random() * 24,
          r: 8 + Math.random() * 10,
          maxR,
          life: 0,
          maxLife: 0.72 + Math.random() * 0.52,
          hue: palette[Math.floor(Math.random() * palette.length)],
        });
      }

      // Clamp bubble nicely inside viewport so it never clips off-screen
      const bx = Math.max(76, Math.min(width - 76, px));
      const by = Math.max(106, Math.min(height - 96, py - 46));
      puffBubbles.push({
        x: bx,
        y: by,
        life: 0,
        maxLife: 1.15,
        tilt: (Math.random() - 0.5) * 0.16,
        label,
      });
    }

    function drawPuffBubble(b: {
      x: number;
      y: number;
      life: number;
      maxLife: number;
      tilt: number;
      label: string;
    }) {
      if (!ctx) return;
      const t = b.life / b.maxLife;
      // Elastic pop-in scale then gentle fade-out drift
      const pop =
        t < 0.16
          ? 0.2 + (t / 0.16) * 0.96
          : t < 0.26
            ? 1.16 - ((t - 0.16) / 0.1) * 0.16
            : 1 + (t - 0.26) * 0.08;
      const alpha = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
      const floatY = b.y - t * 28;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(b.x, floatY);
      ctx.rotate(b.tilt);
      ctx.scale(pop, pop);

      const bw = 96;
      const bh = 42;
      const br = 18;

      // Crimson glow behind chat bubble
      ctx.shadowColor = 'rgba(255, 45, 85, 0.72)';
      ctx.shadowBlur = 18;

      // Rounded comic chat bubble path with tail pointing downward
      ctx.beginPath();
      ctx.moveTo(-bw / 2 + br, -bh / 2);
      ctx.lineTo(bw / 2 - br, -bh / 2);
      ctx.quadraticCurveTo(bw / 2, -bh / 2, bw / 2, -bh / 2 + br);
      ctx.lineTo(bw / 2, bh / 2 - br);
      ctx.quadraticCurveTo(bw / 2, bh / 2, bw / 2 - br, bh / 2);
      ctx.lineTo(10, bh / 2);
      ctx.lineTo(0, bh / 2 + 12);
      ctx.lineTo(-9, bh / 2);
      ctx.lineTo(-bw / 2 + br, bh / 2);
      ctx.quadraticCurveTo(-bw / 2, bh / 2, -bw / 2, bh / 2 - br);
      ctx.lineTo(-bw / 2, -bh / 2 + br);
      ctx.quadraticCurveTo(-bw / 2, -bh / 2, -bw / 2 + br, -bh / 2);
      ctx.closePath();

      ctx.fillStyle = '#1D0A11';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#FF2D55';
      ctx.stroke();

      // Inner bright highlight rim
      ctx.font = '800 18px "Outfit", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFF1F4';
      ctx.shadowColor = 'rgba(255, 45, 85, 0.9)';
      ctx.shadowBlur = 10;
      ctx.fillText(b.label, 0, 1);

      ctx.restore();
    }

    resize();
    window.addEventListener('resize', resize);

    function pickRandomSpot() {
      const padX = Math.max(58, Math.min(115, width * 0.11));
      const padTop = 100; // safely below header bar
      const padBottom = Math.max(128, height * 0.19); // safely above bottom composer
      const minX = padX;
      const maxX = Math.max(minX + 30, width - padX);
      const minY = padTop;
      const maxY = Math.max(minY + 30, height - padBottom);

      const minDist = Math.min(width, height) * 0.3;
      let nx = spotX;
      let ny = spotY;
      for (let attempt = 0; attempt < 12; attempt++) {
        const cx = minX + Math.random() * (maxX - minX);
        const cy = minY + Math.random() * (maxY - minY);
        nx = cx;
        ny = cy;
        if (Math.hypot(cx - spotX, cy - spotY) >= minDist) {
          break;
        }
      }

      spotX = nx;
      spotY = ny;
      // Vary spider orientation slightly each spawn so every appearance feels alive
      spotHeading = Math.PI * 0.5 + (Math.random() - 0.5) * 1.15;
    }

    function drawSpiderBody(
      x: number,
      y: number,
      heading: number,
      scale: number,
      gaitPhase: number,
      glowBoost: number
    ) {
      if (!ctx) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(heading);
      ctx.scale(scale, scale);

      // Soft crimson aura so the glossy black body pops clearly on dark obsidian
      const aura = ctx.createRadialGradient(-4, 0, 2, -4, 0, 58);
      aura.addColorStop(0, `rgba(255, 29, 72, ${0.32 + glowBoost * 0.24})`);
      aura.addColorStop(0.5, `rgba(190, 18, 60, ${0.14 + glowBoost * 0.1})`);
      aura.addColorStop(1, 'rgba(9, 10, 15, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(-4, 0, 58, 0, Math.PI * 2);
      ctx.fill();

      // 8 articulated legs (4 per side) with alternating tetrapod stepping gait
      const legSpecs = [
        { ax: 7, ay: -5, ang: -0.74, f: 20, t: 21, c: 13, p: 0 },
        { ax: 4, ay: -6, ang: -1.26, f: 17, t: 18, c: 11, p: Math.PI },
        { ax: 0.5, ay: -6, ang: -1.86, f: 16, t: 16, c: 10, p: 0 },
        { ax: -2.5, ay: -5, ang: -2.42, f: 19, t: 21, c: 13, p: Math.PI },
      ];

      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < legSpecs.length; i++) {
          const l = legSpecs[i];
          const phase = gaitPhase + l.p + (side === 1 ? Math.PI : 0);
          const swing = Math.sin(phase) * (0.07 + glowBoost * 0.18);
          const bend = Math.cos(phase) * (0.04 + glowBoost * 0.1);

          const sx = l.ax;
          const sy = l.ay * side;

          const a1 = (l.ang + swing) * (side === -1 ? 1 : -1);
          const k1x = sx + Math.cos(a1) * l.f;
          const k1y = sy + Math.sin(a1) * l.f;

          const a2 = a1 + (0.48 + bend) * (side === -1 ? -1 : 1);
          const k2x = k1x + Math.cos(a2) * l.t;
          const k2y = k1y + Math.sin(a2) * l.t;

          const a3 = a2 + (0.44 - bend * 0.5) * (side === -1 ? -1 : 1);
          const tx = k2x + Math.cos(a3) * l.c;
          const ty = k2y + Math.sin(a3) * l.c;

          // Bold crimson outer outline so legs read clearly against dark web
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(k1x, k1y);
          ctx.lineTo(k2x, k2y);
          ctx.lineTo(tx, ty);
          ctx.strokeStyle = `rgba(255, 45, 85, ${0.84 + glowBoost * 0.16})`;
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();

          // Glossy jet-black inner leg core
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(k1x, k1y);
          ctx.lineTo(k2x, k2y);
          ctx.lineTo(tx, ty);
          ctx.strokeStyle = '#07080C';
          ctx.lineWidth = 2.1;
          ctx.stroke();

          // Bright crimson knee & ankle joints
          ctx.beginPath();
          ctx.arc(k1x, k1y, 1.85, 0, Math.PI * 2);
          ctx.arc(k2x, k2y, 1.35, 0, Math.PI * 2);
          ctx.fillStyle = '#FF3B5C';
          ctx.fill();
        }
      }

      // Red-tipped pedipalps
      ctx.strokeStyle = '#FF2D55';
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(11.5, -3.4);
      ctx.lineTo(17.5, -4.8);
      ctx.moveTo(11.5, 3.4);
      ctx.lineTo(17.5, 4.8);
      ctx.stroke();

      // Abdomen (jet black with crimson rim & vivid red hourglass)
      ctx.beginPath();
      ctx.ellipse(-15.5, 0, 15.5, 11.8, 0, 0, Math.PI * 2);
      const abdGrad = ctx.createRadialGradient(-19, -3.5, 2, -15.5, 0, 17);
      abdGrad.addColorStop(0, '#22242F');
      abdGrad.addColorStop(0.55, '#07080C');
      abdGrad.addColorStop(1, '#5C0A1E');
      ctx.fillStyle = abdGrad;
      ctx.fill();
      ctx.strokeStyle = '#FF2D55';
      ctx.lineWidth = 1.75;
      ctx.stroke();

      // Iconic glowing crimson hourglass
      ctx.fillStyle = '#FF2D55';
      ctx.beginPath();
      ctx.moveTo(-22.5, -5);
      ctx.lineTo(-15.5, -1.2);
      ctx.lineTo(-9, -5);
      ctx.lineTo(-9, 5);
      ctx.lineTo(-15.5, 1.2);
      ctx.lineTo(-22.5, 5);
      ctx.closePath();
      ctx.fill();

      // Specular highlight inside hourglass
      ctx.fillStyle = '#FF8FA3';
      ctx.beginPath();
      ctx.ellipse(-15.5, 0, 1.8, 1.25, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cephalothorax (sleek black head-body with crimson edge)
      ctx.beginPath();
      ctx.ellipse(4.5, 0, 9.2, 7.2, 0, 0, Math.PI * 2);
      const headGrad = ctx.createRadialGradient(6.5, -2.5, 1, 4.5, 0, 10);
      headGrad.addColorStop(0, '#2C2E3C');
      headGrad.addColorStop(0.65, '#07080C');
      headGrad.addColorStop(1, '#5C0A1E');
      ctx.fillStyle = headGrad;
      ctx.fill();
      ctx.strokeStyle = '#FF2D55';
      ctx.lineWidth = 1.45;
      ctx.stroke();

      // Gleaming ruby-red eyes
      ctx.fillStyle = '#FF5C77';
      ctx.beginPath();
      ctx.arc(11.2, -2.4, 1.65, 0, Math.PI * 2);
      ctx.arc(11.2, 2.4, 1.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    let rafId = 0;
    let lastTime = 0;
    let elapsed = 0;
    let patrolBlend = 0;
    let patrolAngle = 0;

    function renderFrame(now: number) {
      if (!ctx) return;
      if (lastTime === 0) lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (activeTimerRef.current > 0) {
        activeTimerRef.current = Math.max(0, activeTimerRef.current - dt);
      }
      const isPatrolling = activeRef.current || activeTimerRef.current > 0;

      // Detect manual hide ("hat ne") / show ("avi ja") toggle and burst red smoke + PUFF bubble
      const hiddenNow = hiddenPropRef.current;
      if (hiddenNow !== wasHiddenProp) {
        wasHiddenProp = hiddenNow;
        if (hiddenNow) {
          triggerSmokePuff(lastSpiderX, lastSpiderY, 'PUFF!');
          spawnAlpha = 0;
          spawnState = 'hidden';
          teleportTimer = 0;
        } else {
          pickRandomSpot();
          triggerSmokePuff(spotX, spotY, 'PUFF!');
          spawnAlpha = 0.08;
          spawnState = 'fading_in';
          teleportTimer = 0;
        }
      }

      // Check for a new clock-repair target
      const rTarget = repairTargetRef.current;
      const isAngry = angryRef.current;
      if (rTarget && rTarget.seq !== lastRepairSeq) {
        lastRepairSeq = rTarget.seq;
        repairCallbackFired = false;
        fixTimer = 0;
        sparkAccum = 0;
        repairState = 'running';
        if (spawnAlpha < 0.35 || hiddenNow) {
          // Enter quickly from nearest side above the clock so the sprint is dramatic
          repairX = rTarget.x + (rTarget.x > width * 0.5 ? -220 : 220);
          repairY = Math.max(82, rTarget.y - 120);
          spawnAlpha = 1;
          spawnState = 'visible';
          ripples.push({ x: repairX, y: repairY, r: 6, alpha: 0.9, color: '255, 45, 85' });
        } else {
          repairX = lastSpiderX;
          repairY = lastSpiderY;
        }
        teleportTimer = 0;
        hiddenTimer = 0;
      }

      if (!rTarget && repairState !== 'idle' && repairState !== 'returning') {
        repairState = 'returning';
        fixTimer = 0;
      }

      // Clean dt-based 5-6 second vanish and random respawn cycle (paused while repairing or angry)
      if (repairState !== 'idle' || isAngry) {
        spawnState = 'visible';
        spawnAlpha += (1 - spawnAlpha) * Math.min(1, dt * 12);
        hiddenTimer = 0;
        teleportTimer = 0;
      } else if (hiddenNow) {
        spawnState = 'hidden';
        spawnAlpha = 0;
        hiddenTimer = 0;
        teleportTimer = 0;
      } else if (isPatrolling) {
        spawnState = 'visible';
        spawnAlpha += (1 - spawnAlpha) * Math.min(1, dt * 8);
        hiddenTimer = 0;
        teleportTimer = 0;
      } else {
        if (spawnState === 'visible') {
          teleportTimer += dt;
          if (teleportTimer >= teleportInterval) {
            teleportTimer = 0;
            spawnState = 'fading_out';
            ripples.push({ x: spotX, y: spotY, r: 8, alpha: 0.85, color: '255, 45, 85' });
          }
        } else if (spawnState === 'fading_out') {
          spawnAlpha -= dt * 2.8;
          if (spawnAlpha <= 0) {
            spawnAlpha = 0;
            spawnState = 'hidden';
            hiddenTimer = 0.34;
          }
        } else if (spawnState === 'hidden') {
          hiddenTimer -= dt;
          if (hiddenTimer <= 0) {
            pickRandomSpot();
            ripples.push({ x: spotX, y: spotY, r: 6, alpha: 0.92, color: '255, 92, 119' });
            ripples.push({ x: spotX, y: spotY, r: 18, alpha: 0.48, color: '214, 222, 234' });
            spawnState = 'fading_in';
          }
        } else if (spawnState === 'fading_in') {
          spawnAlpha += dt * 2.6;
          if (spawnAlpha >= 1) {
            spawnAlpha = 1;
            spawnState = 'visible';
            teleportInterval = 5 + Math.random(); // next spawn strictly in 5-6s
          }
        }
      }

      const targetBlend = isPatrolling && repairState === 'idle' ? 1 : 0;
      patrolBlend += (targetBlend - patrolBlend) * Math.min(1, dt * (isPatrolling ? 5 : 2.2));
      if (isPatrolling && repairState === 'idle') {
        patrolAngle += dt * 1.45;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Draw expanding crimson dissolve/spawn ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * 135;
        rp.alpha -= dt * 1.25;
        if (rp.alpha <= 0.01) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Compute position: repair sprint/fixing/angry, idle perch, or patrol across web
      let x = 0;
      let y = 0;
      let heading = spotHeading;
      let gaitSpeed = 2.4 + patrolBlend * 12;
      let glowBoost = patrolBlend;

      if (repairState !== 'idle') {
        if (repairState === 'running' && rTarget) {
          const dx = rTarget.x - repairX;
          const dy = rTarget.y - repairY;
          const dist = Math.hypot(dx, dy);
          const speed = Math.max(540, dist * 4.4);
          if (dist <= 12) {
            repairX = rTarget.x;
            repairY = rTarget.y;
            repairState = 'fixing';
            fixTimer = 0;
            ripples.push({ x: repairX, y: repairY, r: 12, alpha: 0.85, color: '245, 190, 107' });
          } else {
            repairX += (dx / dist) * Math.min(dist, speed * dt);
            repairY += (dy / dist) * Math.min(dist, speed * dt);
            repairHeading = Math.atan2(dy, dx);
          }
          x = repairX;
          y = repairY;
          heading = repairHeading;
          gaitSpeed = 26;
          glowBoost = 1;
        } else if (repairState === 'fixing' && rTarget) {
          fixTimer += dt;
          if (isAngry) {
            // Stop stitching and glare aggressively straight up from the clock face
            x = rTarget.x + (Math.random() - 0.5) * 4.5;
            y = rTarget.y + (Math.random() - 0.5) * 4.5;
            repairX = rTarget.x;
            repairY = rTarget.y;
            heading = Math.PI * 0.5 + (Math.random() - 0.5) * 0.14;
            gaitSpeed = 30;
            glowBoost = 1.65;
          } else {
            const orbit = fixTimer * 10.5;
            const orbitR = 16 + Math.sin(fixTimer * 18) * 6;
            x = rTarget.x + Math.cos(orbit) * orbitR;
            y = rTarget.y + Math.sin(orbit) * orbitR;
            repairX = x;
            repairY = y;
            heading = orbit + Math.PI * 0.5;
            gaitSpeed = 24;
            glowBoost = 1.15;

            // Emit silk & amber repair sparks while stitching the cracks
            sparkAccum += dt;
            if (sparkAccum >= 0.045) {
              sparkAccum = 0;
              for (let k = 0; k < 2; k++) {
                const a = Math.random() * Math.PI * 2;
                const sp = 28 + Math.random() * 68;
                repairSparks.push({
                  x,
                  y,
                  vx: Math.cos(a) * sp,
                  vy: Math.sin(a) * sp,
                  life: 0,
                  maxLife: 0.34 + Math.random() * 0.24,
                  size: 1.8 + Math.random() * 2.2,
                  color: k === 0 ? '248, 250, 252' : '255, 76, 108',
                });
              }
            }

            if (fixTimer >= 1.15 && !repairCallbackFired) {
              repairCallbackFired = true;
              onRepairCompleteRef.current?.();
              ripples.push({ x: rTarget.x, y: rTarget.y, r: 10, alpha: 0.9, color: '248, 250, 252' });
              if (!angryRef.current) {
                repairState = 'returning';
              }
            }
          }
        } else {
          // Return smoothly to current safe perch (or vanish if hidden via "hat ne")
          const dx = spotX - repairX;
          const dy = spotY - repairY;
          const dist = Math.hypot(dx, dy);
          const speed = Math.max(300, dist * 3.1);
          if (dist <= 10) {
            repairX = spotX;
            repairY = spotY;
            repairState = 'idle';
            if (hiddenNow) {
              spawnState = 'hidden';
              spawnAlpha = 0;
            }
          } else {
            repairX += (dx / dist) * Math.min(dist, speed * dt);
            repairY += (dy / dist) * Math.min(dist, speed * dt);
            repairHeading = Math.atan2(dy, dx);
          }
          x = repairX;
          y = repairY;
          heading = repairHeading;
          gaitSpeed = 19;
          glowBoost = 0.7;
        }
      } else {
        const perchX = spotX + Math.sin(elapsed * 0.95) * 5;
        const perchY = spotY + Math.sin(elapsed * 1.35) * 6;

        const centerX = width * 0.5;
        const centerY = height * 0.48;
        const rx = Math.max(90, Math.min(width * 0.36, 360));
        const ry = Math.max(80, Math.min(height * 0.28, 220));
        const patrolX = centerX + Math.cos(patrolAngle - 0.5) * rx;
        const patrolY = centerY + Math.sin(patrolAngle * 1.5 - 0.4) * ry;

        x = perchX + (patrolX - perchX) * patrolBlend;
        y = perchY + (patrolY - perchY) * patrolBlend;

        const nextAngle = patrolAngle + 0.06;
        const nx = centerX + Math.cos(nextAngle - 0.5) * rx;
        const ny = centerY + Math.sin(nextAngle * 1.5 - 0.4) * ry;
        const crawlHeading = Math.atan2(ny - patrolY, nx - patrolX);
        const calmHeading = spotHeading + Math.sin(elapsed * 0.95) * 0.06;

        let diff = crawlHeading - calmHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        heading = calmHeading + diff * patrolBlend;
      }

      lastSpiderX = x;
      lastSpiderY = y;

      // Draw silk repair sparks
      for (let i = repairSparks.length - 1; i >= 0; i--) {
        const sp = repairSparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          repairSparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.08, dt);
        sp.vy *= Math.pow(0.08, dt);
        const alpha = 1 - sp.life / sp.maxLife;
        ctx.fillStyle = `rgba(${sp.color}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }

      if (spawnAlpha > 0.01) {
        // Silk dragline from the top edge directly to the spider
        const anchorX = repairState !== 'idle' ? x : x + (spotX - x) * (1 - patrolBlend);
        const lineGrad = ctx.createLinearGradient(anchorX, 56, x, y);
        lineGrad.addColorStop(0, 'rgba(214, 222, 234, 0.08)');
        lineGrad.addColorStop(0.68, `rgba(214, 222, 234, ${(0.34 + glowBoost * 0.22) * spawnAlpha})`);
        lineGrad.addColorStop(1, `rgba(255, 45, 85, ${(0.5 + glowBoost * 0.36) * spawnAlpha})`);
        ctx.beginPath();
        ctx.moveTo(anchorX, 56);
        ctx.quadraticCurveTo(
          (anchorX + x) * 0.5 + Math.sin(elapsed * 2.1) * 10 * Math.min(1, glowBoost),
          (56 + y) * 0.5,
          x,
          y
        );
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 1.25;
        ctx.stroke();

        const baseScale = width >= 768 ? 1.18 : 0.9;
        const popScale = 0.58 + spawnAlpha * 0.42;
        const angryScale = isAngry && repairState === 'fixing' ? 1.28 : 1;
        const scale = baseScale * popScale * (0.95 + Math.min(0.32, glowBoost * 0.22)) * angryScale;
        const gaitPhase = elapsed * gaitSpeed;

        ctx.globalAlpha = (width < 640 ? 0.88 : 0.98) * spawnAlpha;
        drawSpiderBody(x, y, heading, scale, gaitPhase, Math.min(1.4, glowBoost));
        ctx.globalAlpha = 1;
      }

      // Draw billowing crimson smoke clouds on top of the spider for dramatic reveal/vanish
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const p = smokePuffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          smokePuffs.splice(i, 1);
          continue;
        }
        const t = p.life / p.maxLife;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.22, dt);
        p.vy *= Math.pow(0.28, dt);
        p.vy -= 14 * dt; // gently billow upward
        p.r += (p.maxR - p.r) * Math.min(1, dt * 4.5);

        const alpha = (1 - t) * (1 - t) * 0.66;
        const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r);
        grad.addColorStop(0, `rgba(${p.hue}, ${alpha})`);
        grad.addColorStop(0.58, `rgba(${p.hue}, ${alpha * 0.52})`);
        grad.addColorStop(1, `rgba(${p.hue}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw comic "PUFF!" chat bubbles popping out of the smoke
      for (let i = puffBubbles.length - 1; i >= 0; i--) {
        const b = puffBubbles[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          puffBubbles.splice(i, 1);
          continue;
        }
        drawPuffBubble(b);
      }

      rafId = requestAnimationFrame(renderFrame);
    }

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[15] h-full w-full"
      aria-hidden="true"
    />
  );
}
