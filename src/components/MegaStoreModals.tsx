import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Droplets,
  Eraser,
  FlipHorizontal2,
  Grid3X3,
  Keyboard,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
  X,
  Zap,
} from 'lucide-react';

function MegaModalShell({
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-2xl',
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-black/72 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`silk-weave-in relative z-10 flex max-h-[90dvh] w-full ${maxWidth} flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0D0F17] shadow-[0_28px_80px_-20px_rgba(0,0,0,0.95)]`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">{title}</h2>
            <p className="text-xs text-[#98A2B3]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="cursor-pointer rounded-lg p-1.5 text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
        <div className="silk-scroll min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

/* ==================== 1. PIXEL ART ==================== */

const PIXEL_SIZE = 16;
const PIXEL_KEY = 'web_store_pixel_art_v1';
const PIXEL_COLORS = [
  '#FF3B5C',
  '#F5BE6B',
  '#38BDF8',
  '#34D399',
  '#A78BFA',
  '#FB923C',
  '#F8FAFC',
  '#111827',
];

function emptyGrid(): string[] {
  return Array<string>(PIXEL_SIZE * PIXEL_SIZE).fill('');
}

export function PixelArtModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [grid, setGrid] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PIXEL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === PIXEL_SIZE * PIXEL_SIZE) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return emptyGrid();
  });
  const [color, setColor] = useState(PIXEL_COLORS[0]);
  const [eraser, setEraser] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const paintingRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(PIXEL_KEY, JSON.stringify(grid));
    } catch {
      // Ignore storage errors
    }
  }, [grid]);

  const paintCell = (idx: number) => {
    const r = Math.floor(idx / PIXEL_SIZE);
    const c = idx % PIXEL_SIZE;
    const val = eraser ? '' : color;
    setGrid((prev) => {
      const next = [...prev];
      next[idx] = val;
      if (mirror) {
        const mc = PIXEL_SIZE - 1 - c;
        next[r * PIXEL_SIZE + mc] = val;
      }
      return next;
    });
  };

  const exportPng = () => {
    const scale = 24;
    const canvas = document.createElement('canvas');
    canvas.width = PIXEL_SIZE * scale;
    canvas.height = PIXEL_SIZE * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#090A0F';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    grid.forEach((cell, idx) => {
      if (!cell) return;
      const r = Math.floor(idx / PIXEL_SIZE);
      const c = idx % PIXEL_SIZE;
      ctx.fillStyle = cell;
      ctx.fillRect(c * scale, r * scale, scale, scale);
    });
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `web-pixel-${Date.now()}.png`;
    a.click();
  };

  if (!open) return null;

  return (
    <MegaModalShell title="Pixel Art" subtitle="16×16 retro sprite canvas · Auto-saved locally" onClose={onClose} maxWidth="max-w-lg">
      <div className="flex flex-col items-center gap-3.5">
        <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141722] p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {PIXEL_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  setEraser(false);
                }}
                className={`h-5.5 w-5.5 cursor-pointer rounded border-2 ${
                  !eraser && color === c ? 'scale-110 border-white' : 'border-white/20'
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Color ${c}`}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(e) => {
                setColor(e.target.value);
                setEraser(false);
              }}
              className="h-5.5 w-5.5 cursor-pointer rounded border border-white/20 bg-transparent p-0"
              title="Custom color"
            />
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEraser((v) => !v)}
              title="Eraser"
              className={`cursor-pointer rounded-lg border p-1.5 ${
                eraser ? 'border-[#E8A33D] bg-[#E8A33D]/20 text-[#F5BE6B]' : 'border-white/12 bg-white/5 text-[#CBD5E1]'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMirror((v) => !v)}
              title="Mirror horizontally"
              className={`cursor-pointer rounded-lg border p-1.5 ${
                mirror ? 'border-violet-400 bg-violet-500/20 text-violet-200' : 'border-white/12 bg-white/5 text-[#CBD5E1]'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              title="Toggle grid"
              className={`cursor-pointer rounded-lg border p-1.5 ${
                showGrid ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-white/12 bg-white/5 text-[#CBD5E1]'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setGrid(emptyGrid())}
              title="Clear"
              className="cursor-pointer rounded-lg border border-white/12 bg-white/5 p-1.5 text-[#CBD5E1] hover:text-[#FF859C]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={exportPng}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#E8A33D] px-2.5 py-1.5 text-xs font-semibold text-[#090A0F]"
            >
              <Download className="h-3.5 w-3.5" />
              PNG
            </button>
          </div>
        </div>

        <div
          className="grid aspect-square w-full max-w-[360px] touch-none select-none overflow-hidden rounded-xl border border-white/15 bg-[#090A0F]"
          style={{ gridTemplateColumns: `repeat(${PIXEL_SIZE}, 1fr)` }}
          onPointerUp={() => { paintingRef.current = false; }}
          onPointerLeave={() => { paintingRef.current = false; }}
        >
          {grid.map((cell, idx) => (
            <div
              key={idx}
              onPointerDown={() => {
                paintingRef.current = true;
                paintCell(idx);
              }}
              onPointerEnter={() => {
                if (paintingRef.current) paintCell(idx);
              }}
              className={showGrid ? 'border-[0.5px] border-white/[0.06]' : ''}
              style={{ backgroundColor: cell || 'transparent' }}
            />
          ))}
        </div>
      </div>
    </MegaModalShell>
  );
}

/* ==================== 2. REACTION TEST ==================== */

export function ReactionTestModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [phase, setPhase] = useState<'idle' | 'wait' | 'go' | 'early' | 'done'>('idle');
  const [ms, setMs] = useState<number | null>(null);
  const [runs, setRuns] = useState<number[]>([]);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handlePadClick = () => {
    if (phase === 'idle' || phase === 'early' || phase === 'done') {
      setPhase('wait');
      const delay = 1400 + Math.random() * 2800;
      timerRef.current = window.setTimeout(() => {
        startRef.current = performance.now();
        setPhase('go');
      }, delay);
    } else if (phase === 'wait') {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      setPhase('early');
    } else if (phase === 'go') {
      const elapsed = Math.max(1, Math.round(performance.now() - startRef.current));
      setMs(elapsed);
      setRuns((prev) => [elapsed, ...prev].slice(0, 6));
      setPhase('done');
    }
  };

  if (!open) return null;

  const best = runs.length > 0 ? Math.min(...runs) : null;
  const avg = runs.length > 0 ? Math.round(runs.reduce((a, b) => a + b, 0) / runs.length) : null;
  const rank =
    ms === null
      ? ''
      : ms < 190
      ? 'Spider Reflexes!'
      : ms < 240
      ? 'Lightning Fast'
      : ms < 300
      ? 'Sharp'
      : ms < 380
      ? 'Solid'
      : 'Keep Practicing';

  const padStyle =
    phase === 'wait'
      ? 'border-[#FF3B5C]/70 bg-[#FF2D55]/25 text-[#FFE4EA]'
      : phase === 'go'
      ? 'border-emerald-300 bg-emerald-500 text-[#04110B]'
      : phase === 'early'
      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
      : 'border-white/15 bg-[#141722] text-[#F8FAFC] hover:border-[#E8A33D]/55';

  return (
    <MegaModalShell title="Reaction Test" subtitle="Measure your reflex speed in milliseconds" onClose={onClose} maxWidth="max-w-lg">
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onPointerDown={handlePadClick}
          className={`flex h-56 w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-6 text-center transition-colors ${padStyle}`}
        >
          <Zap className="mb-2 h-8 w-8" />
          {phase === 'idle' && (
            <>
              <p className="font-display text-xl font-bold">Tap to Start</p>
              <p className="mt-1 text-xs opacity-75">Wait for green, then tap as fast as you can</p>
            </>
          )}
          {phase === 'wait' && <p className="font-display text-xl font-bold">Wait for green…</p>}
          {phase === 'go' && <p className="font-display text-3xl font-extrabold">TAP NOW!</p>}
          {phase === 'early' && (
            <>
              <p className="font-display text-xl font-bold">Too early!</p>
              <p className="mt-1 text-xs opacity-80">Tap to try again</p>
            </>
          )}
          {phase === 'done' && (
            <>
              <p className="font-mono text-4xl font-bold">{ms} ms</p>
              <p className="mt-1 text-xs font-semibold text-[#F5BE6B]">{rank}</p>
              <p className="mt-2 text-[11px] opacity-70">Tap to go again</p>
            </>
          )}
        </button>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2.5">
            <div className="font-mono text-[10px] uppercase text-[#98A2B3]">Best</div>
            <div className="font-mono text-base font-semibold text-emerald-300">{best ? `${best}ms` : '—'}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2.5">
            <div className="font-mono text-[10px] uppercase text-[#98A2B3]">Average</div>
            <div className="font-mono text-base font-semibold text-[#F8FAFC]">{avg ? `${avg}ms` : '—'}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2.5">
            <div className="font-mono text-[10px] uppercase text-[#98A2B3]">Runs</div>
            <div className="font-mono text-base font-semibold text-[#F5BE6B]">{runs.length}</div>
          </div>
        </div>
      </div>
    </MegaModalShell>
  );
}

/* ==================== 3. WATER TRACKER ==================== */

const WATER_KEY = 'web_store_water_v1';

export function WaterTrackerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [state, setState] = useState<{ date: string; ml: number; goal: number }>(() => {
    try {
      const raw = localStorage.getItem(WATER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { date?: string; ml?: number; goal?: number };
        if (parsed.date === today && typeof parsed.ml === 'number') {
          return { date: today, ml: parsed.ml, goal: typeof parsed.goal === 'number' ? parsed.goal : 2000 };
        }
      }
    } catch {
      // Ignore storage errors
    }
    return { date: today, ml: 0, goal: 2000 };
  });

  useEffect(() => {
    try {
      localStorage.setItem(WATER_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state]);

  if (!open) return null;

  const pct = Math.min(100, Math.round((state.ml / Math.max(250, state.goal)) * 100));
  const r = 68;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct / 100);

  return (
    <MegaModalShell title="Water Tracker" subtitle="Stay hydrated · Resets fresh each day" onClose={onClose} maxWidth="max-w-md">
      <div className="flex flex-col items-center gap-5">
        <div className="relative flex h-44 w-44 items-center justify-center">
          <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
            <circle cx="80" cy="80" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="12" />
            <circle
              cx="80"
              cy="80"
              r={r}
              fill="none"
              stroke={pct >= 100 ? '#34D399' : '#38BDF8'}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute flex flex-col items-center text-center">
            <Droplets className={`mb-0.5 h-5 w-5 ${pct >= 100 ? 'text-emerald-300' : 'text-sky-300'}`} />
            <span className="font-mono text-2xl font-bold text-[#F8FAFC]">{state.ml}</span>
            <span className="text-[11px] text-[#98A2B3]">/ {state.goal} ml ({pct}%)</span>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          {[150, 250, 500].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setState((s) => ({ ...s, ml: s.ml + amt }))}
              className="cursor-pointer rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-semibold text-[#06131D] hover:bg-sky-300"
            >
              +{amt} ml
            </button>
          ))}
          <button
            type="button"
            onClick={() => setState((s) => ({ ...s, ml: Math.max(0, s.ml - 250) }))}
            className="cursor-pointer rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-xs text-[#CBD5E1] hover:text-white"
          >
            -250
          </button>
          <button
            type="button"
            onClick={() => setState((s) => ({ ...s, ml: 0 }))}
            className="cursor-pointer rounded-xl border border-white/12 bg-white/5 p-2 text-[#98A2B3] hover:text-white"
            aria-label="Reset today"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <div className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#141722] px-3.5 py-2.5 text-xs">
          <span className="text-[#98A2B3]">Daily goal (ml)</span>
          <input
            type="number"
            min={500}
            max={6000}
            step={250}
            value={state.goal}
            onChange={(e) => setState((s) => ({ ...s, goal: Math.max(500, Number(e.target.value) || 2000) }))}
            className="w-20 rounded border border-white/15 bg-[#090A0F] px-2 py-1 text-right font-mono text-white outline-none"
          />
        </div>
      </div>
    </MegaModalShell>
  );
}

/* ==================== 4. TEXT LAB ==================== */

export function TextLabModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('Type or paste anything here to count words and transform it instantly.');
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    const sentences = trimmed ? trimmed.split(/[.!?]+/).filter(Boolean).length : 0;
    const readSec = Math.round((words / 220) * 60);
    return { words, chars, sentences, readSec };
  }, [text]);

  if (!open) return null;

  const transform = (fn: (s: string) => string) => setText((t) => fn(t));

  return (
    <MegaModalShell title="Text Lab" subtitle="Live stats & quick text transformations" onClose={onClose} maxWidth="max-w-2xl">
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2">
            <div className="font-mono text-[10px] text-[#98A2B3]">WORDS</div>
            <div className="font-mono text-base font-bold text-[#F8FAFC]">{stats.words}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2">
            <div className="font-mono text-[10px] text-[#98A2B3]">CHARS</div>
            <div className="font-mono text-base font-bold text-[#F8FAFC]">{stats.chars}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2">
            <div className="font-mono text-[10px] text-[#98A2B3]">SENTENCES</div>
            <div className="font-mono text-base font-bold text-[#F8FAFC]">{stats.sentences}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2">
            <div className="font-mono text-[10px] text-[#98A2B3]">READ TIME</div>
            <div className="font-mono text-base font-bold text-emerald-300">{stats.readSec}s</div>
          </div>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="min-h-[170px] w-full rounded-xl border border-white/12 bg-[#090A0F] p-3 text-sm text-[#F8FAFC] outline-none focus:border-emerald-400/60"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => transform((s) => s.toUpperCase())} className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#CBD5E1] hover:text-white">UPPER</button>
            <button type="button" onClick={() => transform((s) => s.toLowerCase())} className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#CBD5E1] hover:text-white">lower</button>
            <button
              type="button"
              onClick={() => transform((s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()))}
              className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#CBD5E1] hover:text-white"
            >
              Title Case
            </button>
            <button type="button" onClick={() => transform((s) => s.split('').reverse().join(''))} className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#CBD5E1] hover:text-white">Reverse</button>
            <button type="button" onClick={() => transform((s) => s.replace(/[ \t]+/g, ' ').trim())} className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#CBD5E1] hover:text-white">Clean Spaces</button>
            <button type="button" onClick={() => transform((s) => Array.from(new Set(s.split('\n'))).join('\n'))} className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#CBD5E1] hover:text-white">Dedup Lines</button>
          </div>

          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(text);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#E8A33D] px-3 py-1.5 text-xs font-semibold text-[#090A0F]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </MegaModalShell>
  );
}

/* ==================== 5. TYPING SPEED ==================== */

const TYPING_PROMPTS = [
  'The quick brown fox jumps over the lazy dog while humming a catchy tune.',
  'Great ideas grow faster when you write them down and test them right away.',
  'Spiders weave intricate silk webs strong enough to catch the morning breeze.',
  'Every pixel on the screen responds instantly to the rhythm of your keyboard.',
];
const BEST_WPM_KEY = 'web_store_best_wpm_v1';

export function TypingTestModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [promptIdx, setPromptIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [startAt, setStartAt] = useState<number | null>(null);
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  const [bestWpm, setBestWpm] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(BEST_WPM_KEY) || 0);
    } catch {
      return 0;
    }
  });

  const target = TYPING_PROMPTS[promptIdx];
  const isDone = typed.length >= target.length && finishedAt !== null;

  const stats = useMemo(() => {
    let correct = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === target[i]) correct++;
    }
    const acc = typed.length > 0 ? Math.round((correct / typed.length) * 100) : 100;
    const elapsedMin = startAt ? Math.max(0.01, ((finishedAt ?? Date.now()) - startAt) / 60000) : 0;
    const wpm = elapsedMin > 0 ? Math.round(correct / 5 / elapsedMin) : 0;
    return { acc, wpm };
  }, [typed, target, startAt, finishedAt]);

  const handleChange = (val: string) => {
    if (isDone) return;
    if (!startAt && val.length > 0) setStartAt(Date.now());
    setTyped(val.slice(0, target.length));
    if (val.length >= target.length) {
      const now = Date.now();
      setFinishedAt(now);
      const mins = Math.max(0.01, (now - (startAt ?? now)) / 60000);
      let correct = 0;
      for (let i = 0; i < target.length; i++) if (val[i] === target[i]) correct++;
      const wpm = Math.round(correct / 5 / mins);
      if (wpm > bestWpm) {
        setBestWpm(wpm);
        try {
          localStorage.setItem(BEST_WPM_KEY, String(wpm));
        } catch {
          // Ignore
        }
      }
    }
  };

  const reset = (nextPrompt = false) => {
    setTyped('');
    setStartAt(null);
    setFinishedAt(null);
    if (nextPrompt) setPromptIdx((i) => (i + 1) % TYPING_PROMPTS.length);
  };

  if (!open) return null;

  return (
    <MegaModalShell title="Typing Speed" subtitle="Live WPM & accuracy trainer" onClose={onClose} maxWidth="max-w-2xl">
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2.5">
            <div className="font-mono text-[10px] text-[#98A2B3]">WPM</div>
            <div className="font-mono text-xl font-bold text-[#F5BE6B]">{stats.wpm}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2.5">
            <div className="font-mono text-[10px] text-[#98A2B3]">ACCURACY</div>
            <div className="font-mono text-xl font-bold text-emerald-300">{stats.acc}%</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141722] p-2.5">
            <div className="font-mono text-[10px] text-[#98A2B3]">BEST</div>
            <div className="font-mono text-xl font-bold text-cyan-300">{bestWpm || '—'}</div>
          </div>
        </div>

        <div className="rounded-xl border border-white/12 bg-[#11131A] p-4 font-mono text-sm leading-relaxed">
          {target.split('').map((ch, i) => {
            const cls =
              i >= typed.length
                ? 'text-[#667085]'
                : typed[i] === ch
                ? 'text-emerald-300'
                : 'bg-[#FF2D55]/30 text-[#FF9CB0]';
            return (
              <span key={i} className={cls}>
                {ch}
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Keyboard className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              autoFocus
              value={typed}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="Start typing the sentence above..."
              className="w-full rounded-xl border border-white/15 bg-[#090A0F] py-2.5 pr-3 pl-9 font-mono text-sm text-white outline-none focus:border-[#E8A33D]"
            />
          </div>
          <button
            type="button"
            onClick={() => reset(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#E8A33D] px-3.5 py-2.5 text-xs font-semibold text-[#090A0F]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isDone ? 'Next' : 'New'}
          </button>
        </div>
      </div>
    </MegaModalShell>
  );
}

/* ==================== 6. MORSE LAB ==================== */

const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', ' ': '/',
};
const REVERSE_MORSE: Record<string, string> = {};
Object.entries(MORSE_MAP).forEach(([k, v]) => { REVERSE_MORSE[v] = k; });

export function MorseCodeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('HELLO WEB');
  const [morse, setMorse] = useState('.... . .-.. .-.. --- / .-- . -...');
  const [playing, setPlaying] = useState(false);
  const [lampOn, setLampOn] = useState(false);
  const stopRef = useRef(false);

  const handleText = (val: string) => {
    setText(val);
    setMorse(
      val
        .toUpperCase()
        .split('')
        .map((ch) => MORSE_MAP[ch] ?? '')
        .filter(Boolean)
        .join(' ')
    );
  };

  const handleMorse = (val: string) => {
    setMorse(val);
    setText(
      val
        .trim()
        .split(/\s+/)
        .map((code) => (code === '/' ? ' ' : REVERSE_MORSE[code] ?? ''))
        .join('')
    );
  };

  const stopPlay = () => {
    stopRef.current = true;
    setPlaying(false);
    setLampOn(false);
  };

  const playMorse = async () => {
    if (playing) {
      stopPlay();
      return;
    }
    stopRef.current = false;
    setPlaying(true);
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const unit = 85;
    const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

    const beep = (durMs: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, ctx.currentTime);
      g.gain.setValueAtTime(0.18, ctx.currentTime);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durMs / 1000);
    };

    for (const ch of morse) {
      if (stopRef.current) break;
      if (ch === '.') {
        setLampOn(true);
        beep(unit);
        await sleep(unit);
        setLampOn(false);
        await sleep(unit);
      } else if (ch === '-') {
        setLampOn(true);
        beep(unit * 3);
        await sleep(unit * 3);
        setLampOn(false);
        await sleep(unit);
      } else if (ch === '/') {
        await sleep(unit * 4);
      } else {
        await sleep(unit * 2);
      }
    }
    setPlaying(false);
    setLampOn(false);
    void ctx.close();
  };

  useEffect(() => {
    if (!open) stopPlay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <MegaModalShell title="Morse Lab" subtitle="Translate Text ↔ Morse & play audio signal lamp" onClose={onClose} maxWidth="max-w-lg">
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#141722] px-4 py-3">
          <div className="flex items-center gap-3">
            <div
              className={`h-7 w-7 rounded-full border transition-all ${
                lampOn
                  ? 'border-violet-200 bg-violet-400 shadow-[0_0_24px_rgba(167,139,250,0.95)]'
                  : 'border-white/20 bg-[#090A0F]'
              }`}
            />
            <span className="text-xs font-medium text-[#CBD5E1]">{playing ? 'Transmitting…' : 'Signal lamp ready'}</span>
          </div>
          <button
            type="button"
            onClick={() => void playMorse()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-400"
          >
            {playing ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            {playing ? 'Stop' : 'Play Beeps'}
            <Volume2 className="h-3.5 w-3.5 opacity-80" />
          </button>
        </div>

        <label className="text-[11px] font-medium text-[#98A2B3]">
          Text
          <input
            type="text"
            value={text}
            onChange={(e) => handleText(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/12 bg-[#090A0F] px-3 py-2 text-sm text-white outline-none focus:border-violet-400"
          />
        </label>

        <label className="text-[11px] font-medium text-[#98A2B3]">
          Morse Code (dots `.`, dashes `-`, `/` between words)
          <textarea
            value={morse}
            onChange={(e) => handleMorse(e.target.value)}
            className="mt-1 min-h-[100px] w-full rounded-xl border border-white/12 bg-[#090A0F] p-3 font-mono text-sm text-violet-200 outline-none focus:border-violet-400"
          />
        </label>
      </div>
    </MegaModalShell>
  );
}
