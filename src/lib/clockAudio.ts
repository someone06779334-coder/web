let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function unlockClockAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

export function playClockChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [659.25, 880, 1046.5];
  notes.forEach((freq, i) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.0001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.14 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.45);
    } catch {
      // Ignore audio errors when autoplay is blocked
    }
  });
}

export function playClockCrack(heavy = false): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  try {
    const master = createMasterBus(ctx, heavy ? 0.96 : 0.9);

    // 1. Sharp glass impact knock
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(heavy ? 240 : 320, now);
    thud.frequency.exponentialRampToValueAtTime(68, now + 0.085);
    thudGain.gain.setValueAtTime(heavy ? 0.42 : 0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.095);
    thud.connect(thudGain);
    thudGain.connect(master);
    thud.start(now);
    thud.stop(now + 0.11);

    // 2. Loud primary glass fracture snap
    const snapBuf = createNoiseBuffer(ctx, 0.19);
    const mainSnap = ctx.createBufferSource();
    mainSnap.buffer = snapBuf;
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(heavy ? 1850 : 2400, now);
    const mainGain = ctx.createGain();
    mainGain.gain.setValueAtTime(heavy ? 0.72 : 0.52, now);
    mainGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.18 : 0.13));
    mainSnap.connect(hpf);
    hpf.connect(mainGain);
    mainGain.connect(master);
    mainSnap.start(now);

    // 3. Cascading brittle branching crack ticks (sounds like cracks spreading across watch glass)
    const crackOffsets = heavy
      ? [0.028, 0.064, 0.112, 0.165, 0.228, 0.295]
      : [0.032, 0.078, 0.134, 0.198];
    const tickBuf = createNoiseBuffer(ctx, 0.045);
    crackOffsets.forEach((offset, i) => {
      const src = ctx.createBufferSource();
      src.buffer = tickBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400 + (i % 3) * 1450, now + offset);
      bp.Q.setValueAtTime(3.6, now + offset);
      const tGain = ctx.createGain();
      const peak = (heavy ? 0.42 : 0.3) * (1 - i * 0.1);
      tGain.gain.setValueAtTime(Math.max(0.1, peak), now + offset);
      tGain.gain.exponentialRampToValueAtTime(0.0005, now + offset + 0.034);
      src.connect(bp);
      bp.connect(tGain);
      tGain.connect(master);
      src.start(now + offset);
    });

    // 4. Glass crystal stress pings (brittle resonant ring)
    const pingFreqs = heavy ? [2640, 3820, 4690] : [3120, 4480];
    pingFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      const start = now + 0.01 + idx * 0.035;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.56, start + 0.16);
      oGain.gain.setValueAtTime(heavy ? 0.13 : 0.095, start);
      oGain.gain.exponentialRampToValueAtTime(0.0002, start + 0.17);
      osc.connect(oGain);
      oGain.connect(master);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  } catch {
    // Ignore audio errors when autoplay is blocked
  }
}

export function playSpiderFixChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 783.99];
  notes.forEach((freq, i) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.06, now + i * 0.07 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.2);
    } catch {
      // Ignore audio errors
    }
  });
}

let activeWarningNodes: AudioNode[] = [];
let activeWarningTimers: number[] = [];

function createDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 256;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createMasterBus(ctx: AudioContext, targetGain: number): GainNode {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.setValueAtTime(-10, ctx.currentTime);
  comp.knee.setValueAtTime(6, ctx.currentTime);
  comp.ratio.setValueAtTime(8, ctx.currentTime);
  comp.attack.setValueAtTime(0.002, ctx.currentTime);
  comp.release.setValueAtTime(0.14, ctx.currentTime);

  const master = ctx.createGain();
  master.gain.setValueAtTime(targetGain, ctx.currentTime);

  master.connect(comp);
  comp.connect(ctx.destination);
  return master;
}

export function stopSpiderWarning(): void {
  activeWarningTimers.forEach((id) => window.clearTimeout(id));
  activeWarningTimers = [];
  activeWarningNodes.forEach((node) => {
    try {
      if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
        (node as OscillatorNode).stop();
      }
      node.disconnect();
    } catch {
      // Node may already have stopped
    }
  });
  activeWarningNodes = [];
}

function playHeartbeatThump(
  ctx: AudioContext,
  dest: AudioNode,
  startAt: number,
  freqStart: number,
  volume: number
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqStart, startAt);
  osc.frequency.exponentialRampToValueAtTime(30, startAt + 0.13);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(volume, startAt + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.17);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(startAt);
  osc.stop(startAt + 0.19);
  activeWarningNodes.push(osc, gain);
}

export function playSpiderWarning(): void {
  stopSpiderWarning();
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const duration = 1.48;

  try {
    const master = createMasterBus(ctx, 0.9);
    activeWarningNodes.push(master);

    // 1. Accelerating panicked heartbeat (lub-dub × 3)
    const beatOffsets = [0.02, 0.62, 1.06];
    beatOffsets.forEach((offset, idx) => {
      const vol = 0.28 + idx * 0.1;
      playHeartbeatThump(ctx, master, now + offset, 92 + idx * 8, vol);
      playHeartbeatThump(ctx, master, now + offset + 0.15, 74 + idx * 6, vol * 0.78);
    });

    // 2. Rising detuned bowed-metal tension riser
    const riserFreqs = [138, 146.5, 415, 442];
    riserFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (idx < 2 ? 2.1 : 1.85), now + duration);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(f * 2.2, now);
      filter.frequency.exponentialRampToValueAtTime(f * 5.2, now + duration);
      filter.Q.setValueAtTime(3.2, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(idx < 2 ? 0.08 : 0.045, now + duration - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.08);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.1);
      activeWarningNodes.push(osc, filter, gain);
    });

    // 3. Creepy accelerating spider skittering clicks across the glass
    const noiseBuf = createNoiseBuffer(ctx, 0.045);
    const clickTimes = [0.18, 0.34, 0.48, 0.6, 0.71, 0.8, 0.89, 0.96, 1.03, 1.09, 1.15, 1.2, 1.25, 1.3, 1.35, 1.39];
    clickTimes.forEach((t, i) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hpf = ctx.createBiquadFilter();
      hpf.type = 'bandpass';
      hpf.frequency.setValueAtTime(2200 + (i % 4) * 520, now + t);
      hpf.Q.setValueAtTime(4.5, now + t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.05 + i * 0.008, now + t);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.036);
      src.connect(hpf);
      hpf.connect(gain);
      gain.connect(master);
      src.start(now + t);
      activeWarningNodes.push(src, hpf, gain);
    });

    // Auto-clear references after tension finishes
    const cleanupTimer = window.setTimeout(() => {
      activeWarningNodes = [];
      activeWarningTimers = [];
    }, 1700);
    activeWarningTimers.push(cleanupTimer);
  } catch {
    // Ignore audio errors
  }
}

function triggerHorrorScream(ctx: AudioContext, dest: AudioNode, now: number): void {
  // Drive the vocal scream with mild saturation so it cuts sharply through the mix
  const screamBus = ctx.createGain();
  screamBus.gain.setValueAtTime(0.92, now);

  const vocalDrive = ctx.createWaveShaper();
  vocalDrive.curve = createDistortionCurve(26);
  vocalDrive.oversample = '2x';
  vocalDrive.connect(screamBus);

  // Slapback horror hallway echo for a bone-chilling lingering tail
  const delay = ctx.createDelay(0.6);
  delay.delayTime.setValueAtTime(0.135, now);
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'bandpass';
  delayFilter.frequency.setValueAtTime(1400, now);
  delayFilter.Q.setValueAtTime(0.9, now);
  const feedback = ctx.createGain();
  feedback.gain.setValueAtTime(0.42, now);
  const wetGain = ctx.createGain();
  wetGain.gain.setValueAtTime(0.36, now);

  screamBus.connect(dest);
  screamBus.connect(delay);
  delay.connect(delayFilter);
  delayFilter.connect(feedback);
  feedback.connect(delay);
  delayFilter.connect(wetGain);
  wetGain.connect(dest);

  // Dual glottal oscillators mimicking a terrified high human/banshee scream
  const voiceEnvelope = ctx.createGain();
  voiceEnvelope.gain.setValueAtTime(0.0001, now);
  voiceEnvelope.gain.linearRampToValueAtTime(0.55, now + 0.032);
  voiceEnvelope.gain.setValueAtTime(0.62, now + 0.18);
  voiceEnvelope.gain.linearRampToValueAtTime(0.48, now + 0.62);
  voiceEnvelope.gain.exponentialRampToValueAtTime(0.0006, now + 1.24);

  // Vocal vibrato + frantic voice-crack flutter
  const vibrato = ctx.createOscillator();
  const vibratoGain = ctx.createGain();
  vibrato.type = 'sine';
  vibrato.frequency.setValueAtTime(7.2, now);
  vibratoGain.gain.setValueAtTime(38, now);
  vibrato.connect(vibratoGain);
  vibrato.start(now);
  vibrato.stop(now + 1.3);

  const grit = ctx.createOscillator();
  const gritGain = ctx.createGain();
  grit.type = 'triangle';
  grit.frequency.setValueAtTime(28, now);
  gritGain.gain.setValueAtTime(26, now);
  grit.connect(gritGain);
  grit.start(now);
  grit.stop(now + 1.3);

  [1, 1.018, 2.005].forEach((mult, idx) => {
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = idx === 2 ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(520 * mult, now);
    osc.frequency.exponentialRampToValueAtTime(1090 * mult, now + 0.11);
    osc.frequency.setValueAtTime(1020 * mult, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(1180 * mult, now + 0.44);
    osc.frequency.exponentialRampToValueAtTime(610 * mult, now + 1.22);

    vibratoGain.connect(osc.frequency);
    gritGain.connect(osc.frequency);

    oGain.gain.setValueAtTime(idx === 2 ? 0.22 : 0.48, now);
    osc.connect(oGain);
    oGain.connect(voiceEnvelope);
    osc.start(now);
    osc.stop(now + 1.28);
  });

  // Breathy forced-air vocal cord rasp blended into the scream
  const breathBuf = createNoiseBuffer(ctx, 1.26);
  const breath = ctx.createBufferSource();
  breath.buffer = breathBuf;
  const breathHp = ctx.createBiquadFilter();
  breathHp.type = 'highpass';
  breathHp.frequency.setValueAtTime(1150, now);
  const breathGain = ctx.createGain();
  breathGain.gain.setValueAtTime(0.32, now);
  breath.connect(breathHp);
  breathHp.connect(breathGain);
  breathGain.connect(voiceEnvelope);
  breath.start(now);

  // Parallel vocal formant filters ("EEEEE" -> "AAAAHHHH!")
  const formants = [
    { start: 780, peak: 1020, end: 690, q: 4.2, gain: 0.78 },
    { start: 2150, peak: 2680, end: 1580, q: 5.5, gain: 0.92 },
    { start: 3050, peak: 3480, end: 2450, q: 4.8, gain: 0.54 },
  ];
  formants.forEach((f) => {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(f.start, now);
    bp.frequency.exponentialRampToValueAtTime(f.peak, now + 0.16);
    bp.frequency.exponentialRampToValueAtTime(f.end, now + 1.18);
    bp.Q.setValueAtTime(f.q, now);

    const fGain = ctx.createGain();
    fGain.gain.setValueAtTime(f.gain, now);

    voiceEnvelope.connect(bp);
    bp.connect(fGain);
    fGain.connect(vocalDrive);
  });
}

export function playSpiderJumpscare(): void {
  stopSpiderWarning();
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  try {
    const master = createMasterBus(ctx, 0.98);
    const shaper = ctx.createWaveShaper();
    shaper.curve = createDistortionCurve(38);
    shaper.oversample = '2x';
    shaper.connect(master);

    // 0. Blood-curdling formant-synthesized horror scream
    triggerHorrorScream(ctx, master, now);

    // 1. Massive chest-thumping sub-bass slam (punches twice on impact)
    [0, 0.14].forEach((offset, i) => {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(i === 0 ? 175 : 120, now + offset);
      sub.frequency.exponentialRampToValueAtTime(24, now + offset + 0.56);
      subGain.gain.setValueAtTime(i === 0 ? 0.62 : 0.42, now + offset);
      subGain.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.68);
      sub.connect(subGain);
      subGain.connect(master);
      sub.start(now + offset);
      sub.stop(now + offset + 0.72);
    });

    // 2. Dissonant shrieking horror chord with wild vibrato/FM wobble
    const shriekFreqs = [392, 415.3, 622.25, 880, 1244.5, 1760, 2489];
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sawtooth';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(48, now);
    lfo.connect(lfoGain);
    lfo.start(now);
    lfo.stop(now + 1.15);

    shriekFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f * (1.28 + (idx % 3) * 0.08), now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.58, now + 0.92);
      lfoGain.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(f * 1.45, now);
      filter.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.92);
      filter.Q.setValueAtTime(1.6 + (idx % 3) * 0.6, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.115, now + 0.015);
      gain.gain.setValueAtTime(0.095, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.05);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(shaper);
      osc.start(now);
      osc.stop(now + 1.12);
    });

    // 3. Monstrous guttural rasp / ring-modulated hiss
    const noiseBuf = createNoiseBuffer(ctx, 1.05);
    const roarSrc = ctx.createBufferSource();
    roarSrc.buffer = noiseBuf;
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(1600, now);
    roarFilter.frequency.exponentialRampToValueAtTime(420, now + 0.95);
    roarFilter.Q.setValueAtTime(1.4, now);

    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(0.28, now);
    const modOsc = ctx.createOscillator();
    const modDepth = ctx.createGain();
    modOsc.type = 'sawtooth';
    modOsc.frequency.setValueAtTime(42, now);
    modDepth.gain.setValueAtTime(0.24, now);
    modOsc.connect(modDepth);
    modDepth.connect(modGain.gain);
    modOsc.start(now);
    modOsc.stop(now + 1.02);

    const roarEnv = ctx.createGain();
    roarEnv.gain.setValueAtTime(0.001, now);
    roarEnv.gain.linearRampToValueAtTime(0.45, now + 0.02);
    roarEnv.gain.exponentialRampToValueAtTime(0.0008, now + 0.96);

    roarSrc.connect(roarFilter);
    roarFilter.connect(modGain);
    modGain.connect(roarEnv);
    roarEnv.connect(shaper);
    roarSrc.start(now);

    // 4. Piercing glass shatter + venomous fang snaps
    const snapBuf = createNoiseBuffer(ctx, 0.11);
    [0.0, 0.19, 0.34, 0.52].forEach((t, idx) => {
      const snap = ctx.createBufferSource();
      snap.buffer = snapBuf;
      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.setValueAtTime(idx === 0 ? 2200 : 1700 + idx * 350, now + t);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(idx === 0 ? 0.42 : 0.24, now + t);
      sGain.gain.exponentialRampToValueAtTime(0.0005, now + t + 0.095);
      snap.connect(hpf);
      hpf.connect(sGain);
      sGain.connect(master);
      snap.start(now + t);
    });

    // 5. Eerie hollow after-drone tail
    const tail = ctx.createOscillator();
    const tailFilter = ctx.createBiquadFilter();
    const tailGain = ctx.createGain();
    tail.type = 'sawtooth';
    tail.frequency.setValueAtTime(98, now + 0.2);
    tail.frequency.exponentialRampToValueAtTime(52, now + 1.48);
    tailFilter.type = 'lowpass';
    tailFilter.frequency.setValueAtTime(280, now + 0.2);
    tailGain.gain.setValueAtTime(0.0001, now + 0.2);
    tailGain.gain.linearRampToValueAtTime(0.14, now + 0.36);
    tailGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.48);
    tail.connect(tailFilter);
    tailFilter.connect(tailGain);
    tailGain.connect(master);
    tail.start(now + 0.2);
    tail.stop(now + 1.52);
  } catch {
    // Ignore audio errors when autoplay is blocked
  }
}
