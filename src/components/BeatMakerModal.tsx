import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Shuffle, Trash2, Volume2, X } from 'lucide-react';

interface BeatMakerModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = 16;
const STORAGE_KEY = 'web_store_beat_maker_v1';

interface TrackMeta {
  id: string;
  label: string;
  color: string;
  activeBg: string;
}

const TRACKS: TrackMeta[] = [
  { id: 'kick', label: 'Kick', color: '#FF3B5C', activeBg: 'bg-[#FF3B5C] border-[#FF7089]' },
  { id: 'snare', label: 'Snare', color: '#E8A33D', activeBg: 'bg-[#E8A33D] border-[#F5BE6B]' },
  { id: 'hat', label: 'Hi-Hat', color: '#38BDF8', activeBg: 'bg-sky-400 border-sky-200' },
  { id: 'clap', label: 'Clap', color: '#A78BFA', activeBg: 'bg-violet-400 border-violet-200' },
  { id: 'tom', label: 'Tom', color: '#34D399', activeBg: 'bg-emerald-400 border-emerald-200' },
  { id: 'rim', label: 'Rim', color: '#FB923C', activeBg: 'bg-orange-400 border-orange-200' },
];

type Pattern = boolean[][];

function emptyPattern(): Pattern {
  return TRACKS.map(() => Array<boolean>(STEPS).fill(false));
}

const PRESETS: Record<string, { bpm: number; grid: number[][] }> = {
  House: {
    bpm: 122,
    grid: [
      [0, 4, 8, 12],
      [4, 12],
      [2, 6, 10, 14, 15],
      [4, 12],
      [14],
      [3, 11],
    ],
  },
  Trap: {
    bpm: 140,
    grid: [
      [0, 6, 10],
      [8],
      [0, 2, 4, 6, 7, 8, 10, 12, 13, 14, 15],
      [4, 12],
      [11],
      [15],
    ],
  },
  'Lo-Fi': {
    bpm: 84,
    grid: [
      [0, 7, 10],
      [4, 12],
      [0, 2, 4, 6, 8, 10, 12, 14],
      [12],
      [14],
      [3, 9],
    ],
  },
  Rock: {
    bpm: 112,
    grid: [
      [0, 3, 6, 8, 10],
      [4, 12],
      [0, 2, 4, 6, 8, 10, 12, 14],
      [],
      [13, 14, 15],
      [4],
    ],
  },
};

function makePresetPattern(name: keyof typeof PRESETS): Pattern {
  const p = emptyPattern();
  PRESETS[name].grid.forEach((steps, row) => {
    steps.forEach((s) => {
      if (row < TRACKS.length && s >= 0 && s < STEPS) p[row][s] = true;
    });
  });
  return p;
}

function triggerDrum(ctx: AudioContext, id: string, vol: number) {
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.01, vol), now);
  master.connect(ctx.destination);

  if (id === 'kick') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    g.gain.setValueAtTime(0.95, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (id === 'snare' || id === 'clap') {
    const len = Math.floor(ctx.sampleRate * (id === 'clap' ? 0.16 : 0.14));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = id === 'clap' ? 'bandpass' : 'highpass';
    filter.frequency.setValueAtTime(id === 'clap' ? 1350 : 950, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(id === 'clap' ? 0.65 : 0.5, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (id === 'clap' ? 0.15 : 0.13));

    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(now);

    if (id === 'snare') {
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
      og.gain.setValueAtTime(0.45, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(og);
      og.connect(master);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  } else if (id === 'hat') {
    const len = Math.floor(ctx.sampleRate * 0.055);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(now);
  } else if (id === 'tom') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.16);
    g.gain.setValueAtTime(0.65, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.24);
  } else if (id === 'rim') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.03);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.045);
  }
}

export function BeatMakerModal({ open, onClose }: BeatMakerModalProps) {
  const [pattern, setPattern] = useState<Pattern>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { pattern?: Pattern };
        if (Array.isArray(parsed.pattern) && parsed.pattern.length === TRACKS.length) {
          return parsed.pattern;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return makePresetPattern('House');
  });
  const [bpm, setBpm] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { bpm?: number };
        if (typeof parsed.bpm === 'number' && parsed.bpm >= 60 && parsed.bpm <= 180) {
          return parsed.bpm;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return 122;
  });
  const [volume, setVolume] = useState(0.75);
  const [playing, setPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);

  const audioRef = useRef<AudioContext | null>(null);
  const patternRef = useRef(pattern);
  const volumeRef = useRef(volume);
  const stepRef = useRef(0);

  patternRef.current = pattern;
  volumeRef.current = volume;

  const ensureAudio = useCallback(() => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioRef.current) audioRef.current = new AudioCtx();
    if (audioRef.current.state === 'suspended') void audioRef.current.resume();
    return audioRef.current;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ pattern, bpm }));
    } catch {
      // Ignore storage errors
    }
  }, [pattern, bpm]);

  useEffect(() => {
    if (!open) {
      setPlaying(false);
      setCurrentStep(-1);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!playing || !open) return;
    const stepMs = (60 / bpm / 4) * 1000;
    const ctx = ensureAudio();
    stepRef.current = 0;

    const runStep = () => {
      const s = stepRef.current;
      setCurrentStep(s);
      TRACKS.forEach((tr, row) => {
        if (patternRef.current[row]?.[s]) {
          triggerDrum(ctx, tr.id, volumeRef.current);
        }
      });
      stepRef.current = (s + 1) % STEPS;
    };

    runStep();
    const id = window.setInterval(runStep, stepMs);
    return () => window.clearInterval(id);
  }, [playing, bpm, open, ensureAudio]);

  const togglePad = (row: number, col: number) => {
    setPattern((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = !next[row][col];
      if (next[row][col]) {
        triggerDrum(ensureAudio(), TRACKS[row].id, volume);
      }
      return next;
    });
  };

  const loadPreset = (name: keyof typeof PRESETS) => {
    setPattern(makePresetPattern(name));
    setBpm(PRESETS[name].bpm);
  };

  const randomize = () => {
    const next = TRACKS.map((_, row) =>
      Array.from({ length: STEPS }, (__, col) => {
        if (row === 0) return col % 4 === 0 ? Math.random() < 0.78 : Math.random() < 0.14;
        if (row === 1) return col === 4 || col === 12 ? true : Math.random() < 0.1;
        if (row === 2) return Math.random() < 0.45;
        return Math.random() < 0.14;
      })
    );
    setPattern(next);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Beat Maker"
    >
      <div
        className="absolute inset-0 bg-black/72 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="silk-weave-in relative z-10 flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0D0F17] shadow-[0_28px_80px_-20px_rgba(0,0,0,0.95)]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">Beat Maker</h2>
            <p className="text-xs text-[#98A2B3]">16-step drum machine &amp; live beat sequencer</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Beat Maker"
            className="cursor-pointer rounded-lg p-1.5 text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="silk-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-5">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141722] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold ${
                  playing ? 'bg-[#FF2D55] text-white' : 'bg-[#E8A33D] text-[#090A0F] hover:bg-[#F5BE6B]'
                }`}
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                {playing ? 'Stop' : 'Play'}
              </button>
              <button
                type="button"
                onClick={randomize}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:text-white"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Random
              </button>
              <button
                type="button"
                onClick={() => setPattern(emptyPattern())}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:border-[#FF3B5C]/50 hover:text-[#FF859C]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[#98A2B3]">BPM</span>
                <input
                  type="range"
                  min={70}
                  max={170}
                  value={bpm}
                  onChange={(e) => setBpm(Number(e.target.value))}
                  className="w-20 cursor-pointer accent-[#E8A33D]"
                />
                <span className="w-7 font-mono text-[11px] text-[#F8FAFC]">{bpm}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-[#98A2B3]" />
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-16 cursor-pointer accent-cyan-400"
                />
              </div>
            </div>
          </div>

          {/* Preset pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[11px] text-[#667085]">Presets:</span>
            {Object.keys(PRESETS).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => loadPreset(name as keyof typeof PRESETS)}
                className="cursor-pointer rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#E8A33D]/55 hover:text-white"
              >
                {name}
              </button>
            ))}
          </div>

          {/* Sequencer Grid */}
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#090A0F] p-3">
            <div className="min-w-[660px] space-y-2">
              {TRACKS.map((track, row) => (
                <div key={track.id} className="grid grid-cols-[68px_repeat(16,1fr)] items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => triggerDrum(ensureAudio(), track.id, volume)}
                    className="flex cursor-pointer items-center gap-1.5 text-left font-mono text-[11px] font-semibold text-[#E8ECF2] hover:text-white"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: track.color }}
                    />
                    {track.label}
                  </button>
                  {pattern[row].map((active, col) => {
                    const isNow = currentStep === col;
                    const beatDivider = col % 4 === 0 && col > 0 ? 'ml-1' : '';
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => togglePad(row, col)}
                        aria-label={`${track.label} step ${col + 1}`}
                        className={`h-9 cursor-pointer rounded-md border transition-transform ${beatDivider} ${
                          active
                            ? `${track.activeBg} shadow-sm`
                            : col % 4 === 0
                            ? 'border-white/15 bg-[#171B28] hover:border-white/30'
                            : 'border-white/8 bg-[#11141E] hover:border-white/25'
                        } ${isNow ? 'scale-105 ring-2 ring-white/80' : ''}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
