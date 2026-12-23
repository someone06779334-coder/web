import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

function MoreModalShell({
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
        className={`silk-weave-in relative z-10 flex max-h-[88dvh] w-full ${maxWidth} flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0D0F17] shadow-[0_28px_80px_-20px_rgba(0,0,0,0.95)]`}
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

/* ==================== 1. FLASHCARDS ==================== */

interface Flashcard {
  id: string;
  front: string;
  back: string;
  mastered?: boolean;
}

const FLASHCARDS_KEY = 'web_store_flashcards_v1';

const DEFAULT_CARDS: Flashcard[] = [
  { id: 'c1', front: 'What is the speed of light in vacuum?', back: 'About 299,792 km/s (186,282 mi/s).' },
  { id: 'c2', front: 'What does HTTP stand for?', back: 'HyperText Transfer Protocol.' },
  { id: 'c3', front: 'How many bones are in the adult human body?', back: '206 bones.' },
];

export function FlashcardsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cards, setCards] = useState<Flashcard[]>(() => {
    try {
      const raw = localStorage.getItem(FLASHCARDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_CARDS;
  });
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [frontDraft, setFrontDraft] = useState('');
  const [backDraft, setBackDraft] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(FLASHCARDS_KEY, JSON.stringify(cards));
    } catch {
      // Ignore storage errors
    }
  }, [cards]);

  if (!open) return null;

  const safeIdx = cards.length > 0 ? index % cards.length : 0;
  const active = cards[safeIdx];
  const masteredCount = cards.filter((c) => c.mastered).length;

  const addCard = () => {
    if (!frontDraft.trim() || !backDraft.trim()) return;
    const next = [...cards, { id: `fc-${Date.now()}`, front: frontDraft.trim(), back: backDraft.trim() }];
    setCards(next);
    setIndex(next.length - 1);
    setFlipped(false);
    setFrontDraft('');
    setBackDraft('');
    setAdding(false);
  };

  const shuffleCards = () => {
    setCards((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
    setIndex(0);
    setFlipped(false);
  };

  const toggleMastered = () => {
    if (!active) return;
    setCards((prev) => prev.map((c) => (c.id === active.id ? { ...c, mastered: !c.mastered } : c)));
  };

  const deleteCard = () => {
    if (!active) return;
    setCards((prev) => prev.filter((c) => c.id !== active.id));
    setIndex(0);
    setFlipped(false);
  };

  return (
    <MoreModalShell
      title="Flashcards"
      subtitle={`${cards.length} cards · ${masteredCount} mastered · Saved locally`}
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#E8A33D] px-3 py-1.5 text-xs font-semibold text-[#090A0F] hover:bg-[#F5BE6B]"
          >
            <Plus className="h-3.5 w-3.5" />
            {adding ? 'Cancel' : 'New Card'}
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={shuffleCards}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:text-white"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle
            </button>
          </div>
        </div>

        {adding && (
          <div className="flex flex-col gap-2 rounded-xl border border-white/12 bg-[#141722] p-3">
            <input
              type="text"
              value={frontDraft}
              onChange={(e) => setFrontDraft(e.target.value)}
              placeholder="Question / Front side..."
              className="rounded-lg border border-white/10 bg-[#090A0F] px-3 py-2 text-xs text-white outline-none focus:border-[#E8A33D]"
            />
            <input
              type="text"
              value={backDraft}
              onChange={(e) => setBackDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCard()}
              placeholder="Answer / Back side..."
              className="rounded-lg border border-white/10 bg-[#090A0F] px-3 py-2 text-xs text-white outline-none focus:border-[#E8A33D]"
            />
            <button
              type="button"
              onClick={addCard}
              className="self-end cursor-pointer rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-[#090A0F] hover:bg-emerald-400"
            >
              Save Card
            </button>
          </div>
        )}

        {active ? (
          <>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className={`flex min-h-[200px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border p-6 text-center transition-colors ${
                flipped
                  ? 'border-emerald-400/40 bg-emerald-500/10'
                  : active.mastered
                  ? 'border-[#E8A33D]/40 bg-[#141722]'
                  : 'border-white/12 bg-[#141722] hover:border-white/25'
              }`}
            >
              <span className="mb-2 font-mono text-[10px] uppercase tracking-widest text-[#98A2B3]">
                {flipped ? 'Answer' : 'Question'} · {safeIdx + 1}/{cards.length}
              </span>
              <p className="font-display text-lg font-medium text-[#F8FAFC]">
                {flipped ? active.back : active.front}
              </p>
              <span className="mt-4 text-[11px] text-[#667085]">Click card to flip</span>
            </button>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIndex((i) => (i - 1 + cards.length) % cards.length);
                    setFlipped(false);
                  }}
                  className="cursor-pointer rounded-lg border border-white/12 bg-white/5 p-2 text-[#CBD5E1] hover:text-white"
                  aria-label="Previous card"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIndex((i) => (i + 1) % cards.length);
                    setFlipped(false);
                  }}
                  className="cursor-pointer rounded-lg border border-white/12 bg-white/5 p-2 text-[#CBD5E1] hover:text-white"
                  aria-label="Next card"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleMastered}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    active.mastered
                      ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/12 bg-white/5 text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  {active.mastered ? 'Mastered' : 'Mark Known'}
                </button>
                <button
                  type="button"
                  onClick={deleteCard}
                  className="cursor-pointer rounded-lg border border-white/12 bg-white/5 p-2 text-[#98A2B3] hover:border-[#FF3B5C]/50 hover:text-[#FF859C]"
                  aria-label="Delete card"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-white/10 bg-[#141722] p-8 text-center text-xs text-[#98A2B3]">
            No flashcards yet. Click <strong>New Card</strong> to create one.
          </div>
        )}
      </div>
    </MoreModalShell>
  );
}

/* ==================== 2. MINI SYNTH ==================== */

const WHITE_KEYS = [
  { note: 'C', semi: 0, key: 'a' },
  { note: 'D', semi: 2, key: 's' },
  { note: 'E', semi: 4, key: 'd' },
  { note: 'F', semi: 5, key: 'f' },
  { note: 'G', semi: 7, key: 'g' },
  { note: 'A', semi: 9, key: 'h' },
  { note: 'B', semi: 11, key: 'j' },
  { note: 'C2', semi: 12, key: 'k' },
  { note: 'D2', semi: 14, key: 'l' },
  { note: 'E2', semi: 16, key: ';' },
];

const BLACK_KEYS = [
  { note: 'C#', semi: 1, key: 'w', afterIdx: 0 },
  { note: 'D#', semi: 3, key: 'e', afterIdx: 1 },
  { note: 'F#', semi: 6, key: 't', afterIdx: 3 },
  { note: 'G#', semi: 8, key: 'y', afterIdx: 4 },
  { note: 'A#', semi: 10, key: 'u', afterIdx: 5 },
  { note: 'C#2', semi: 13, key: 'o', afterIdx: 7 },
  { note: 'D#2', semi: 15, key: 'p', afterIdx: 8 },
];

export function PianoSynthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ctxRef = useRef<AudioContext | null>(null);
  const [wave, setWave] = useState<OscillatorType>('triangle');
  const [octave, setOctave] = useState(4);
  const [activeNote, setActiveNote] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const recStartRef = useRef(0);
  const [seq, setSeq] = useState<{ semi: number; t: number }[]>([]);

  const playSemi = (semi: number, record = true) => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') void ctx.resume();

    const midi = (octave + 1) * 12 + semi;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.58);

    setActiveNote(semi);
    window.setTimeout(() => setActiveNote((curr) => (curr === semi ? null : curr)), 160);

    if (record && recording) {
      setSeq((prev) => [...prev, { semi, t: performance.now() - recStartRef.current }]);
    }
  };

  useEffect(() => {
    if (!open) return;
    const map = new Map<string, number>();
    WHITE_KEYS.forEach((k) => map.set(k.key, k.semi));
    BLACK_KEYS.forEach((k) => map.set(k.key, k.semi));
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey) return;
      const semi = map.get(e.key.toLowerCase());
      if (semi !== undefined) playSemi(semi);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const playRecording = () => {
    seq.forEach((ev) => {
      window.setTimeout(() => playSemi(ev.semi, false), ev.t);
    });
  };

  if (!open) return null;

  return (
    <MoreModalShell
      title="Mini Synth"
      subtitle="Play with clicks or keys A–L (sharps W, E, T, Y, U, O, P)"
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#141722] p-2.5">
          <div className="flex items-center gap-1">
            {(['sine', 'triangle', 'sawtooth', 'square'] as OscillatorType[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWave(w)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${
                  wave === w ? 'bg-violet-500 text-white' : 'text-[#98A2B3] hover:bg-white/8 hover:text-white'
                }`}
              >
                {w === 'sawtooth' ? 'Saw' : w}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-[#98A2B3]">Oct {octave}</span>
            <button
              type="button"
              onClick={() => setOctave((o) => Math.max(2, o - 1))}
              className="cursor-pointer rounded border border-white/12 px-2 py-0.5 text-xs text-[#CBD5E1]"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => setOctave((o) => Math.min(6, o + 1))}
              className="cursor-pointer rounded border border-white/12 px-2 py-0.5 text-xs text-[#CBD5E1]"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => {
                if (!recording) {
                  setSeq([]);
                  recStartRef.current = performance.now();
                }
                setRecording((r) => !r);
              }}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold ${
                recording ? 'bg-[#FF2D55] text-white' : 'border border-white/12 bg-white/5 text-[#CBD5E1]'
              }`}
            >
              {recording ? 'Stop Rec' : 'Record'}
            </button>
            <button
              type="button"
              disabled={seq.length === 0}
              onClick={playRecording}
              className="cursor-pointer rounded-lg bg-[#E8A33D] px-2.5 py-1 text-xs font-semibold text-[#090A0F] disabled:opacity-40"
            >
              Play ({seq.length})
            </button>
          </div>
        </div>

        <div className="relative h-44 w-full select-none overflow-hidden rounded-xl border border-white/15 bg-[#090A0F] p-1">
          <div className="flex h-full w-full gap-1">
            {WHITE_KEYS.map((wk) => (
              <button
                key={wk.semi}
                type="button"
                onPointerDown={() => playSemi(wk.semi)}
                className={`flex h-full flex-1 cursor-pointer flex-col items-center justify-end rounded-b-lg border pb-2 transition-colors ${
                  activeNote === wk.semi
                    ? 'border-[#E8A33D] bg-[#F5BE6B] text-[#090A0F]'
                    : 'border-white/15 bg-[#F1F5F9] text-[#475569] hover:bg-white'
                }`}
              >
                <span className="font-mono text-[10px] font-bold">{wk.note.replace('2', '')}</span>
                <span className="font-mono text-[9px] uppercase opacity-60">{wk.key}</span>
              </button>
            ))}
          </div>
          {BLACK_KEYS.map((bk) => {
            const leftPct = ((bk.afterIdx + 1) / WHITE_KEYS.length) * 100;
            return (
              <button
                key={bk.semi}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  playSemi(bk.semi);
                }}
                style={{ left: `${leftPct}%`, width: `${(1 / WHITE_KEYS.length) * 62}%` }}
                className={`absolute top-1 z-10 flex h-[56%] -translate-x-1/2 cursor-pointer flex-col items-center justify-end rounded-b-md border pb-1.5 shadow-lg ${
                  activeNote === bk.semi
                    ? 'border-violet-300 bg-violet-500 text-white'
                    : 'border-white/10 bg-[#11131C] text-[#98A2B3] hover:bg-[#1E2230]'
                }`}
              >
                <span className="font-mono text-[9px] uppercase">{bk.key}</span>
              </button>
            );
          })}
        </div>
      </div>
    </MoreModalShell>
  );
}

/* ==================== 3. STOPWATCH ==================== */

function formatMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const centis = Math.floor((ms % 1000) / 10);
  const hrs = Math.floor(mins / 60);
  const m = mins % 60;
  const prefix = hrs > 0 ? `${String(hrs).padStart(2, '0')}:` : '';
  return `${prefix}${String(m).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function StopwatchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [laps, setLaps] = useState<{ id: number; total: number; split: number }[]>([]);
  const baseTimeRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    if (!running) {
      cancelAnimationFrame(rafRef.current);
      return;
    }
    baseTimeRef.current = performance.now() - elapsed;
    const tick = () => {
      setElapsed(performance.now() - baseTimeRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const addLap = () => {
    const prevTotal = laps[0]?.total ?? 0;
    setLaps((prev) => [{ id: prev.length + 1, total: elapsed, split: elapsed - prevTotal }, ...prev]);
  };

  const reset = () => {
    setRunning(false);
    setElapsed(0);
    setLaps([]);
  };

  const splits = laps.map((l) => l.split);
  const best = splits.length >= 2 ? Math.min(...splits) : -1;
  const worst = splits.length >= 2 ? Math.max(...splits) : -1;

  if (!open) return null;

  return (
    <MoreModalShell title="Stopwatch" subtitle="Millisecond precision & lap splits" onClose={onClose} maxWidth="max-w-md">
      <div className="flex flex-col items-center gap-5">
        <div className="w-full rounded-2xl border border-white/10 bg-[#141722] py-8 text-center">
          <div className="font-mono text-4xl font-semibold tracking-tight text-[#F8FAFC] sm:text-5xl">
            {formatMs(elapsed)}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold ${
              running ? 'bg-[#FF2D55] text-white' : 'bg-[#E8A33D] text-[#090A0F]'
            }`}
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            {running ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            disabled={elapsed === 0}
            onClick={addLap}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-4 py-2.5 text-sm font-medium text-[#E8ECF2] disabled:opacity-40"
          >
            <Flag className="h-4 w-4" />
            Lap
          </button>
          <button
            type="button"
            onClick={reset}
            className="cursor-pointer rounded-xl border border-white/12 bg-white/5 p-2.5 text-[#CBD5E1] hover:text-white"
            aria-label="Reset stopwatch"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        {laps.length > 0 && (
          <div className="max-h-48 w-full overflow-y-auto rounded-xl border border-white/10 bg-[#11131A]">
            {laps.map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between border-b border-white/6 px-3.5 py-2 font-mono text-xs last:border-b-0"
              >
                <span className="text-[#98A2B3]">Lap {l.id}</span>
                <span
                  className={
                    l.split === best
                      ? 'font-semibold text-emerald-300'
                      : l.split === worst
                      ? 'text-[#FF859C]'
                      : 'text-[#E8ECF2]'
                  }
                >
                  +{formatMs(l.split)}
                </span>
                <span className="text-[#98A2B3]">{formatMs(l.total)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </MoreModalShell>
  );
}

/* ==================== 4. MARKDOWN LAB ==================== */

const MD_STORAGE_KEY = 'web_store_markdown_lab_v1';
const DEFAULT_MD = `# Welcome to Markdown Lab

Write **bold**, *italic*, \`inline code\`, or lists with live preview.

- Instant preview
- Word & read-time counter
- Auto-saved locally

> Tip: Copy anytime with one click!
`;

export function MarkdownLabModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [md, setMd] = useState(() => {
    try {
      return localStorage.getItem(MD_STORAGE_KEY) || DEFAULT_MD;
    } catch {
      return DEFAULT_MD;
    }
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(MD_STORAGE_KEY, md);
    } catch {
      // Ignore quota errors
    }
  }, [md]);

  const stats = useMemo(() => {
    const words = md.trim() ? md.trim().split(/\s+/).length : 0;
    const readMin = Math.max(1, Math.ceil(words / 200));
    return { words, chars: md.length, readMin };
  }, [md]);

  if (!open) return null;

  return (
    <MoreModalShell
      title="Markdown Lab"
      subtitle={`${stats.words} words · ${stats.chars} chars · ~${stats.readMin} min read`}
      onClose={onClose}
      maxWidth="max-w-4xl"
    >
      <div className="flex flex-col gap-3">
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(md);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#E8A33D] px-3 py-1.5 text-xs font-semibold text-[#090A0F]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy MD'}
          </button>
          <button
            type="button"
            onClick={() => setMd('')}
            className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs text-[#CBD5E1] hover:text-white"
          >
            Clear
          </button>
        </div>

        <div className="grid min-h-[340px] grid-cols-1 gap-3 md:grid-cols-2">
          <textarea
            value={md}
            onChange={(e) => setMd(e.target.value)}
            placeholder="Write Markdown..."
            className="min-h-[260px] w-full resize-none rounded-xl border border-white/12 bg-[#090A0F] p-3.5 font-mono text-xs leading-relaxed text-[#E8ECF2] outline-none focus:border-[#E8A33D]/60"
          />
          <div className="prose prose-invert prose-sm max-w-none overflow-y-auto rounded-xl border border-white/12 bg-[#141722] p-4">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{md}</ReactMarkdown>
          </div>
        </div>
      </div>
    </MoreModalShell>
  );
}

/* ==================== 5. BREATHE ==================== */

const BREATH_PATTERNS = {
  box: { label: 'Box 4-4-4-4', steps: [{ phase: 'Inhale', sec: 4 }, { phase: 'Hold', sec: 4 }, { phase: 'Exhale', sec: 4 }, { phase: 'Hold', sec: 4 }] },
  sleep: { label: '4-7-8 Calm', steps: [{ phase: 'Inhale', sec: 4 }, { phase: 'Hold', sec: 7 }, { phase: 'Exhale', sec: 8 }] },
  energy: { label: 'Energy 4-2-4', steps: [{ phase: 'Inhale', sec: 4 }, { phase: 'Hold', sec: 2 }, { phase: 'Exhale', sec: 4 }] },
};

export function BreathingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [patternKey, setPatternKey] = useState<keyof typeof BREATH_PATTERNS>('box');
  const [running, setRunning] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [remaining, setRemaining] = useState(4);
  const [cycles, setCycles] = useState(0);

  const pattern = BREATH_PATTERNS[patternKey];
  const currentStep = pattern.steps[stepIdx % pattern.steps.length];

  useEffect(() => {
    if (!running || !open) return;
    const id = window.setInterval(() => {
      setRemaining((r) => {
        if (r > 1) return r - 1;
        setStepIdx((prev) => {
          const next = (prev + 1) % pattern.steps.length;
          if (next === 0) setCycles((c) => c + 1);
          setRemaining(pattern.steps[next].sec);
          return next;
        });
        return 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, open, pattern.steps]);

  const selectPattern = (k: keyof typeof BREATH_PATTERNS) => {
    setPatternKey(k);
    setRunning(false);
    setStepIdx(0);
    setRemaining(BREATH_PATTERNS[k].steps[0].sec);
    setCycles(0);
  };

  if (!open) return null;

  const isExpanded = running && (currentStep.phase === 'Inhale' || currentStep.phase === 'Hold');

  return (
    <MoreModalShell title="Breathe" subtitle="Guided pacing orb for calm & focus" onClose={onClose} maxWidth="max-w-md">
      <div className="flex flex-col items-center gap-6">
        <div className="flex flex-wrap justify-center gap-1.5">
          {(Object.keys(BREATH_PATTERNS) as (keyof typeof BREATH_PATTERNS)[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => selectPattern(k)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium ${
                patternKey === k ? 'bg-cyan-400 text-[#090A0F]' : 'border border-white/12 bg-white/5 text-[#CBD5E1]'
              }`}
            >
              {BREATH_PATTERNS[k].label}
            </button>
          ))}
        </div>

        <div className="relative flex h-52 w-52 items-center justify-center">
          <div
            className="absolute inset-0 rounded-full border border-cyan-400/35 bg-cyan-500/15 transition-transform duration-1000 ease-in-out"
            style={{ transform: `scale(${isExpanded ? 1.0 : 0.62})` }}
          />
          <div className="relative z-10 flex flex-col items-center text-center">
            <span className="font-display text-lg font-semibold text-[#F8FAFC]">
              {running ? currentStep.phase : 'Ready'}
            </span>
            <span className="font-mono text-3xl font-bold text-cyan-300">{remaining}</span>
            <span className="mt-1 text-[11px] text-[#98A2B3]">{cycles} cycles</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-6 py-2.5 text-sm font-semibold ${
            running ? 'bg-white/12 text-white' : 'bg-cyan-400 text-[#090A0F]'
          }`}
        >
          {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
          {running ? 'Pause' : 'Begin'}
        </button>
      </div>
    </MoreModalShell>
  );
}

/* ==================== 6. SPIN WHEEL ==================== */

const WHEEL_STORAGE_KEY = 'web_store_spin_wheel_v1';
const WHEEL_COLORS = ['#FF3B5C', '#E8A33D', '#38BDF8', '#34D399', '#A78BFA', '#FB923C', '#F472B6', '#22D3EE'];

const WHEEL_PRESETS: { label: string; items: string[] }[] = [
  { label: 'Food', items: ['Pizza', 'Burgers', 'Tacos', 'Ramen', 'Sushi', 'Pasta'] },
  { label: 'Yes / No', items: ['Yes', 'No', 'Maybe', 'Definitely', 'Try Later', 'Ask Again'] },
  { label: 'Fun', items: ['Watch Movie', 'Play Games', 'Draw Sketch', 'Go Walk', 'Read Book', 'Listen Music'] },
  { label: 'Colors', items: ['Crimson', 'Gold', 'Cyan', 'Emerald', 'Violet', 'Sunset'] },
];

function playWheelTick(muted: boolean, final = false) {
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = final ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(final ? 587 : 680, ctx.currentTime);
    if (final) {
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    }
    gain.gain.setValueAtTime(final ? 0.16 : 0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (final ? 0.35 : 0.045));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (final ? 0.38 : 0.05));
    window.setTimeout(() => void ctx.close(), 450);
  } catch {
    // Ignore audio errors
  }
}

export function SpinWheelModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WHEEL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length >= 2) {
          return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
        }
      }
    } catch {
      // Ignore storage errors
    }
    return WHEEL_PRESETS[0].items;
  });
  const [draft, setDraft] = useState('');
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [muted, setMuted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef(0);
  const lastWedgeRef = useRef(-1);

  useEffect(() => {
    try {
      localStorage.setItem(WHEEL_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items]);

  // Draw wheel on canvas
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 12;

    ctx.clearRect(0, 0, size, size);

    const n = Math.max(1, items.length);
    const slice = (Math.PI * 2) / n;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    for (let i = 0; i < n; i++) {
      const start = i * slice;
      const end = start + slice;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, start, end);
      ctx.closePath();
      ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#090A0F';
      ctx.stroke();

      // Label text
      ctx.save();
      ctx.rotate(start + slice / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#090A0F';
      ctx.font = `700 ${n > 10 ? 13 : 15}px ui-sans-serif, system-ui, sans-serif`;
      const label = (items[i] || '').slice(0, 14);
      ctx.fillText(label, r - 16, 0);
      ctx.restore();
    }
    ctx.restore();

    // Outer rim ring
    ctx.beginPath();
    ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(248,250,252,0.22)';
    ctx.stroke();

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#0D0F17';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#E8A33D';
    ctx.stroke();
  }, [open, items, angle]);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const spin = () => {
    if (spinning || items.length < 2) return;
    setWinner(null);
    setSpinning(true);
    const startAngle = angle;
    const extraTurns = 5 + Math.random() * 4;
    const targetAngle = startAngle + extraTurns * Math.PI * 2 + Math.random() * Math.PI * 2;
    const duration = 3800 + Math.random() * 700;
    const t0 = performance.now();
    lastWedgeRef.current = -1;

    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      const cur = startAngle + (targetAngle - startAngle) * eased;
      setAngle(cur);

      const n = items.length;
      const slice = (Math.PI * 2) / n;
      // Pointer is at the top (-PI/2)
      const norm = ((-Math.PI / 2 - cur) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const wedge = Math.floor(norm / slice) % n;
      if (wedge !== lastWedgeRef.current) {
        lastWedgeRef.current = wedge;
        if (p < 0.98) playWheelTick(muted, false);
      }

      if (p < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        setSpinning(false);
        const pick = items[wedge];
        setWinner(pick);
        setHistory((prev) => [pick, ...prev].slice(0, 8));
        playWheelTick(muted, true);
      }
    };
    rafRef.current = requestAnimationFrame(frame);
  };

  const addItem = () => {
    const val = draft.trim();
    if (!val) return;
    setItems((prev) => [...prev, val].slice(0, 20));
    setDraft('');
  };

  if (!open) return null;

  return (
    <MoreModalShell
      title="Spin Wheel"
      subtitle="Add your own options and spin to decide"
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_260px]">
        {/* Wheel Column */}
        <div className="flex flex-col items-center gap-3">
          <div className="relative flex items-center justify-center">
            {/* Top pointer triangle */}
            <div
              className="pointer-events-none absolute -top-2 left-1/2 z-20 h-0 w-0 -translate-x-1/2 border-x-[11px] border-t-[20px] border-x-transparent border-t-[#F5BE6B] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
              aria-hidden="true"
            />
            <canvas
              ref={canvasRef}
              width={320}
              height={320}
              className="h-[280px] w-[280px] sm:h-[310px] sm:w-[310px]"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={spinning || items.length < 2}
              onClick={spin}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#E8A33D] px-6 py-2.5 text-sm font-bold text-[#090A0F] shadow-lg transition-transform hover:scale-105 hover:bg-[#F5BE6B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {spinning ? 'Spinning...' : 'Spin!'}
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              title={muted ? 'Unmute sound' : 'Mute sound'}
              className="cursor-pointer rounded-xl border border-white/12 bg-white/5 p-2.5 text-[#CBD5E1] hover:text-white"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          {winner && (
            <div className="silk-weave-in w-full max-w-xs rounded-xl border border-[#E8A33D]/55 bg-[#E8A33D]/15 px-4 py-2.5 text-center">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#F5BE6B]">
                Winner
              </div>
              <div className="font-display text-lg font-bold text-[#F8FAFC]">{winner}</div>
            </div>
          )}
        </div>

        {/* Controls Column */}
        <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#141722] p-3">
          <div className="flex flex-wrap gap-1">
            {WHEEL_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={spinning}
                onClick={() => {
                  setItems(p.items);
                  setWinner(null);
                }}
                className="cursor-pointer rounded-md border border-white/12 bg-white/5 px-2 py-1 text-[10px] font-medium text-[#CBD5E1] hover:border-[#E8A33D]/50 hover:text-white disabled:opacity-40"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addItem()}
              placeholder="Add option..."
              className="min-w-0 flex-1 rounded-lg border border-white/12 bg-[#090A0F] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#E8A33D]"
            />
            <button
              type="button"
              onClick={addItem}
              className="cursor-pointer rounded-lg bg-[#E8A33D] px-2.5 py-1.5 text-xs font-semibold text-[#090A0F]"
              aria-label="Add option"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="silk-scroll flex max-h-48 flex-col gap-1 overflow-y-auto pr-0.5">
            {items.map((item, idx) => (
              <div
                key={`${item}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#0D0F17] px-2.5 py-1.5 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: WHEEL_COLORS[idx % WHEEL_COLORS.length] }}
                  />
                  <span className="truncate text-[#E8ECF2]">{item}</span>
                </div>
                <button
                  type="button"
                  disabled={items.length <= 2 || spinning}
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="cursor-pointer text-[#667085] hover:text-[#FF859C] disabled:opacity-25"
                  aria-label={`Remove ${item}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {history.length > 0 && (
            <div className="border-t border-white/10 pt-2">
              <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-[#98A2B3]">
                Recent
              </div>
              <div className="flex flex-wrap gap-1">
                {history.map((h, i) => (
                  <span
                    key={`${h}-${i}`}
                    className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-[#CBD5E1]"
                  >
                    {h}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </MoreModalShell>
  );
}
