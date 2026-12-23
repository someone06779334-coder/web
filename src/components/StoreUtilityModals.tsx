import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  Pause,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
  CloudRain,
  X,
} from 'lucide-react';
import { playClockChime } from '../lib/clockAudio.ts';

function ModalShell({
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
        className="absolute inset-0 bg-black/70 backdrop-blur-[3px]"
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

/* ==================== 1. SILK NOTES ==================== */

interface NoteItem {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  updatedAt: number;
}

const NOTES_KEY = 'web_silk_notes_v1';

function loadNotes(): NoteItem[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) {
      return [
        {
          id: 'welcome',
          title: 'Welcome to Silk Notes',
          body: 'Capture quick thoughts, ideas, or code snippets. Everything saves automatically in your browser.',
          pinned: true,
          updatedAt: Date.now(),
        },
      ];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function SilkNotesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [notes, setNotes] = useState<NoteItem[]>(() => loadNotes());
  const [selectedId, setSelectedId] = useState<string | null>(() => loadNotes()[0]?.id ?? null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch {
      // Ignore quota errors
    }
  }, [notes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...notes]
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q)
      )
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [notes, search]);

  if (!open) return null;

  const activeNote = notes.find((n) => n.id === selectedId) ?? filtered[0] ?? null;

  const handleCreate = () => {
    const next: NoteItem = {
      id: `note-${Date.now().toString(36)}`,
      title: 'Untitled note',
      body: '',
      pinned: false,
      updatedAt: Date.now(),
    };
    setNotes((prev) => [next, ...prev]);
    setSelectedId(next.id);
  };

  const updateNote = (id: string, patch: Partial<NoteItem>) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n))
    );
  };

  const deleteNote = (id: string) => {
    setNotes((prev) => {
      const rest = prev.filter((n) => n.id !== id);
      if (selectedId === id) setSelectedId(rest[0]?.id ?? null);
      return rest;
    });
  };

  return (
    <ModalShell
      title="Silk Notes"
      subtitle="Saved automatically in your browser"
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="grid min-h-[380px] grid-cols-1 gap-4 sm:grid-cols-[220px_1fr]">
        {/* Sidebar */}
        <div className="flex flex-col gap-2.5 border-b border-white/10 pb-3 sm:border-r sm:border-b-0 sm:pr-4 sm:pb-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full rounded-lg border border-white/12 bg-[#090A0F] py-1.5 pr-2 pl-8 text-xs text-white placeholder-[#667085] focus:border-[#E8A33D]/55 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleCreate}
              aria-label="New note"
              className="cursor-pointer rounded-lg bg-[#E8A33D] p-1.5 text-[#090A0F] hover:bg-[#F5BE6B]"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="flex max-h-[260px] flex-col gap-1 overflow-y-auto pr-0.5 sm:max-h-[330px]">
            {filtered.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setSelectedId(n.id)}
                className={`cursor-pointer rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  activeNote?.id === n.id
                    ? 'border-[#E8A33D]/45 bg-[#E8A33D]/12 text-white'
                    : 'border-transparent bg-white/[0.02] text-[#CBD5E1] hover:bg-white/6'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-semibold">
                    {n.title || 'Untitled note'}
                  </span>
                  {n.pinned && <Pin className="h-3 w-3 shrink-0 text-[#F5BE6B]" />}
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[#98A2B3]">
                  {n.body || 'Empty note'}
                </p>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="py-6 text-center text-xs text-[#667085]">No notes yet.</p>
            )}
          </div>
        </div>

        {/* Editor */}
        {activeNote ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={activeNote.title}
                onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                placeholder="Note title"
                className="flex-1 bg-transparent font-display text-lg font-semibold text-[#F8FAFC] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => updateNote(activeNote.id, { pinned: !activeNote.pinned })}
                title={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                className={`cursor-pointer rounded-lg border p-1.5 transition-colors ${
                  activeNote.pinned
                    ? 'border-[#E8A33D]/45 bg-[#E8A33D]/15 text-[#F5BE6B]'
                    : 'border-white/12 bg-white/5 text-[#98A2B3] hover:text-white'
                }`}
              >
                <Pin className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => deleteNote(activeNote.id)}
                title="Delete note"
                className="cursor-pointer rounded-lg border border-white/12 bg-white/5 p-1.5 text-[#98A2B3] hover:border-[#FF3B5C]/50 hover:text-[#FF859C]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <textarea
              value={activeNote.body}
              onChange={(e) => updateNote(activeNote.id, { body: e.target.value })}
              placeholder="Write your note..."
              className="min-h-[290px] w-full flex-1 resize-none rounded-xl border border-white/10 bg-[#090A0F] p-3.5 text-sm leading-relaxed text-[#E8ECF2] placeholder-[#667085] focus:border-[#E8A33D]/45 focus:outline-none"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm text-[#98A2B3]">Create your first note to get started.</p>
            <button
              type="button"
              onClick={handleCreate}
              className="cursor-pointer rounded-lg bg-[#E8A33D] px-4 py-2 text-xs font-semibold text-[#090A0F] hover:bg-[#F5BE6B]"
            >
              New note
            </button>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

/* ==================== 2. SOUND STUDIO ==================== */

type ChannelId = 'rain' | 'wind' | 'fire' | 'space';

export function SoundStudioModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [levels, setLevels] = useState<Record<ChannelId, number>>({
    rain: 0.45,
    wind: 0.25,
    fire: 0.3,
    space: 0.2,
  });

  const audioRef = useRef<{
    ctx: AudioContext;
    master: GainNode;
    gains: Record<ChannelId, GainNode>;
  } | null>(null);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.ctx.close().catch(() => {});
      audioRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopAudio();
      setPlaying(false);
    }
    return () => stopAudio();
  }, [open]);

  useEffect(() => {
    if (!audioRef.current) return;
    const { ctx, master, gains } = audioRef.current;
    master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.08);
    (Object.keys(levels) as ChannelId[]).forEach((ch) => {
      gains[ch].gain.setTargetAtTime(levels[ch], ctx.currentTime, 0.08);
    });
  }, [levels, muted]);

  const togglePlay = () => {
    if (playing) {
      stopAudio();
      setPlaying(false);
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);

    const bufferLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferLen; i++) data[i] = Math.random() * 2 - 1;

    const makeNoiseLayer = (type: BiquadFilterType, freq: number, q: number, gainVal: number) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = gainVal;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start();
      return gain;
    };

    const rain = makeNoiseLayer('bandpass', 1450, 0.65, levels.rain);
    const wind = makeNoiseLayer('lowpass', 380, 1.4, levels.wind);
    const fire = makeNoiseLayer('bandpass', 620, 2.2, levels.fire);

    const droneOsc = ctx.createOscillator();
    droneOsc.type = 'sine';
    droneOsc.frequency.value = 65.4;
    const droneOsc2 = ctx.createOscillator();
    droneOsc2.type = 'triangle';
    droneOsc2.frequency.value = 98;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 180;
    const space = ctx.createGain();
    space.gain.value = levels.space;
    droneOsc.connect(droneFilter);
    droneOsc2.connect(droneFilter);
    droneFilter.connect(space);
    space.connect(master);
    droneOsc.start();
    droneOsc2.start();

    audioRef.current = {
      ctx,
      master,
      gains: { rain, wind, fire, space },
    };
    setPlaying(true);
  };

  if (!open) return null;

  const channels: { id: ChannelId; label: string; icon: React.ReactNode; color: string }[] = [
    { id: 'rain', label: 'Midnight Rain', icon: <CloudRain className="h-4 w-4 text-cyan-300" />, color: 'accent-cyan-400' },
    { id: 'wind', label: 'Soft Wind', icon: <Wind className="h-4 w-4 text-slate-300" />, color: 'accent-slate-300' },
    { id: 'fire', label: 'Warm Hearth', icon: <Flame className="h-4 w-4 text-amber-300" />, color: 'accent-amber-400' },
    { id: 'space', label: 'Deep Hum', icon: <Sparkles className="h-4 w-4 text-violet-300" />, color: 'accent-violet-400' },
  ];

  return (
    <ModalShell
      title="Sound Studio"
      subtitle="Blend procedural ambient focus sounds"
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141722] p-4">
          <button
            type="button"
            onClick={togglePlay}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors ${
              playing
                ? 'bg-[#FF2D55] text-white hover:bg-[#FF3B5C]'
                : 'bg-[#E8A33D] text-[#090A0F] hover:bg-[#F5BE6B]'
            }`}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            {playing ? 'Stop Mix' : 'Play Mix'}
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-2 text-xs font-medium text-[#E8ECF2] hover:bg-white/10"
          >
            {muted ? <VolumeX className="h-4 w-4 text-[#FF6B86]" /> : <Volume2 className="h-4 w-4" />}
            {muted ? 'Muted' : 'Audio On'}
          </button>
        </div>

        <div className="flex flex-col gap-3.5">
          {channels.map((ch) => (
            <div key={ch.id} className="rounded-xl border border-white/10 bg-[#11131A] p-3.5">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-[#F8FAFC]">
                  {ch.icon}
                  {ch.label}
                </span>
                <span className="font-mono text-[#98A2B3]">{Math.round(levels[ch.id] * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={levels[ch.id]}
                onChange={(e) =>
                  setLevels((prev) => ({ ...prev, [ch.id]: Number(e.target.value) }))
                }
                className={`h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 ${ch.color}`}
              />
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
}

/* ==================== 3. FOCUS TIMER ==================== */

const FOCUS_MODES = [
  { id: 'focus', label: 'Focus', minutes: 25, color: '#E8A33D' },
  { id: 'short', label: 'Short Break', minutes: 5, color: '#34D399' },
  { id: 'long', label: 'Long Break', minutes: 15, color: '#60A5FA' },
] as const;

export function FocusTimerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [modeIdx, setModeIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_MODES[0].minutes * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);

  const mode = FOCUS_MODES[modeIdx];
  const totalSeconds = mode.minutes * 60;

  useEffect(() => {
    if (!running || !open) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          playClockChime();
          setRunning(false);
          if (modeIdx === 0) setSessions((s) => s + 1);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, open, modeIdx]);

  if (!open) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const pct = totalSeconds > 0 ? secondsLeft / totalSeconds : 0;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;

  const selectMode = (idx: number) => {
    setModeIdx(idx);
    setRunning(false);
    setSecondsLeft(FOCUS_MODES[idx].minutes * 60);
  };

  return (
    <ModalShell
      title="Focus Timer"
      subtitle={`${sessions} focus session${sessions === 1 ? '' : 's'} completed`}
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <div className="flex flex-col items-center gap-6">
        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#11131A] p-1">
          {FOCUS_MODES.map((m, idx) => (
            <button
              key={m.id}
              type="button"
              onClick={() => selectMode(idx)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                modeIdx === idx
                  ? 'bg-white/14 text-white'
                  : 'text-[#98A2B3] hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="relative flex h-52 w-52 items-center justify-center">
          <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
            <circle cx="100" cy="100" r={radius} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="10" />
            <circle
              cx="100"
              cy="100"
              r={radius}
              fill="none"
              stroke={mode.color}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - pct)}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="font-mono text-4xl font-semibold tracking-tight text-[#F8FAFC]">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
            <span className="mt-1 text-xs uppercase tracking-widest text-[#98A2B3]">
              {mode.label}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (secondsLeft === 0) setSecondsLeft(totalSeconds);
              setRunning((r) => !r);
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#E8A33D] px-6 py-2.5 text-sm font-semibold text-[#090A0F] hover:bg-[#F5BE6B]"
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            {running ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(totalSeconds);
            }}
            aria-label="Reset timer"
            className="cursor-pointer rounded-xl border border-white/15 bg-white/6 p-2.5 text-[#E8ECF2] hover:bg-white/12"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ==================== 4. PALETTE LAB ==================== */

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => {
    const k = (n + hue / 30) % 12;
    const color = lig - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export function PaletteLabModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [hue, setHue] = useState(348);
  const [harmony, setHarmony] = useState<'analogous' | 'triadic' | 'complementary'>('analogous');
  const [copied, setCopied] = useState<string | null>(null);

  const colors = useMemo(() => {
    if (harmony === 'triadic') {
      return [
        hslToHex(hue, 78, 52),
        hslToHex(hue + 120, 74, 54),
        hslToHex(hue + 240, 72, 56),
        hslToHex(hue, 40, 18),
        hslToHex(hue + 120, 82, 76),
      ];
    }
    if (harmony === 'complementary') {
      return [
        hslToHex(hue, 80, 50),
        hslToHex(hue, 65, 32),
        hslToHex(hue + 180, 78, 52),
        hslToHex(hue + 180, 62, 72),
        hslToHex(hue, 22, 12),
      ];
    }
    return [
      hslToHex(hue - 28, 76, 48),
      hslToHex(hue, 82, 54),
      hslToHex(hue + 28, 78, 56),
      hslToHex(hue + 56, 72, 62),
      hslToHex(hue, 32, 14),
    ];
  }, [hue, harmony]);

  if (!open) return null;

  const gradientCss = `linear-gradient(135deg, ${colors[0]}, ${colors[1]}, ${colors[2]})`;

  const copyText = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(label);
    window.setTimeout(() => setCopied((prev) => (prev === label ? null : prev)), 1400);
  };

  return (
    <ModalShell
      title="Palette Lab"
      subtitle="Generate color harmonies & CSS gradients"
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <div className="flex flex-col gap-5">
        <div
          className="flex h-28 w-full items-end justify-end rounded-xl border border-white/12 p-3"
          style={{ background: gradientCss }}
        >
          <button
            type="button"
            onClick={() => copyText(`background: ${gradientCss};`, 'grad')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-black/55 px-3 py-1.5 text-xs font-medium text-white hover:bg-black/75"
          >
            {copied === 'grad' ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
            {copied === 'grad' ? 'Copied CSS' : 'Copy Gradient'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(['analogous', 'triadic', 'complementary'] as const).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHarmony(h)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  harmony === h
                    ? 'bg-[#E8A33D] text-[#090A0F]'
                    : 'border border-white/12 bg-white/5 text-[#CBD5E1] hover:text-white'
                }`}
              >
                {h}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setHue(Math.floor(Math.random() * 360))}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#E8ECF2] hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Randomize
          </button>
        </div>

        <div>
          <div className="mb-1.5 flex justify-between text-xs text-[#98A2B3]">
            <span>Base Hue</span>
            <span className="font-mono">{hue}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={359}
            value={hue}
            onChange={(e) => setHue(Number(e.target.value))}
            className="h-2.5 w-full cursor-pointer appearance-none rounded-full"
            style={{
              background:
                'linear-gradient(90deg, #ff3b5c, #f59e0b, #facc15, #22c55e, #06b6d4, #6366f1, #ec4899, #ff3b5c)',
            }}
          />
        </div>

        <div className="grid grid-cols-5 gap-2">
          {colors.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => copyText(hex, hex)}
              className="group cursor-pointer overflow-hidden rounded-xl border border-white/12 bg-[#11131A] transition-transform hover:-translate-y-0.5"
            >
              <div className="h-16 w-full" style={{ backgroundColor: hex }} />
              <div className="flex items-center justify-center gap-1 py-2 font-mono text-[10px] text-[#E8ECF2]">
                {copied === hex ? <Check className="h-3 w-3 text-emerald-300" /> : hex}
              </div>
            </button>
          ))}
        </div>
      </div>
    </ModalShell>
  );
}
