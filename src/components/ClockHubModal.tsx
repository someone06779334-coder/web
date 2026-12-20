import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  X,
  Timer,
  AlarmClock,
  Hourglass,
  Play,
  Pause,
  RotateCcw,
  Flag,
  Plus,
  Trash2,
  Bell,
  Check,
  Volume2,
} from 'lucide-react';
import { playClockChime } from '../lib/clockAudio.ts';

export type ClockTab = 'stopwatch' | 'alarms' | 'timer';

export interface AlarmItem {
  id: string;
  time: string; // "HH:MM" 24-hour
  label: string;
  days: number[]; // 0=Sun..6=Sat; empty means ring once
  enabled: boolean;
  lastTriggeredKey?: string; // "YYYY-MM-DD HH:MM"
}

export interface ReminderItem {
  id: string;
  title: string;
  dueAt: number; // ms epoch
  done: boolean;
  notified?: boolean;
}

export interface ClockTimerState {
  durationSec: number;
  remainingMs: number;
  running: boolean;
  endAt: number | null;
  label: string;
}

export const ALARMS_STORAGE_KEY = 'web_clock_alarms_v1';
export const REMINDERS_STORAGE_KEY = 'web_clock_reminders_v1';

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function loadAlarms(): AlarmItem[] {
  try {
    const raw = localStorage.getItem(ALARMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAlarms(items: AlarmItem[]): void {
  try {
    localStorage.setItem(ALARMS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export function loadReminders(): ReminderItem[] {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReminders(items: ReminderItem[]): void {
  try {
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

function makeClockId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function formatStopwatch(ms: number): string {
  const totalCs = Math.floor(Math.max(0, ms) / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const min = totalMin % 60;
  const hr = Math.floor(totalMin / 60);
  const p = (n: number) => String(n).padStart(2, '0');
  if (hr > 0) return `${p(hr)}:${p(min)}:${p(sec)}.${p(cs)}`;
  return `${p(min)}:${p(sec)}.${p(cs)}`;
}

function formatTimer(ms: number): string {
  const totalSec = Math.ceil(Math.max(0, ms) / 1000);
  const sec = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const min = totalMin % 60;
  const hr = Math.floor(totalMin / 60);
  const p = (n: number) => String(n).padStart(2, '0');
  if (hr > 0) return `${p(hr)}:${p(min)}:${p(sec)}`;
  return `${p(min)}:${p(sec)}`;
}

function formatAlarmDisplay(hhmm: string): { main: string; ampm: string } {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return { main: hhmm, ampm: '' };
  const ampm = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { main: `${h12}:${String(m).padStart(2, '0')}`, ampm };
}

function formatReminderTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

function defaultDateTimeLocal(offsetMin = 30): string {
  const d = new Date(Date.now() + offsetMin * 60_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

interface LapEntry {
  index: number;
  splitMs: number;
  totalMs: number;
}

interface ClockHubModalProps {
  open: boolean;
  onClose: () => void;
  alarms: AlarmItem[];
  onAlarmsChange: (next: AlarmItem[]) => void;
  reminders: ReminderItem[];
  onRemindersChange: (next: ReminderItem[]) => void;
  timer: ClockTimerState;
  onTimerChange: (next: ClockTimerState) => void;
}

export function ClockHubModal({
  open,
  onClose,
  alarms,
  onAlarmsChange,
  reminders,
  onRemindersChange,
  timer,
  onTimerChange,
}: ClockHubModalProps) {
  const [tab, setTab] = useState<ClockTab>('stopwatch');

  // ── Stopwatch state ──
  const [swRunning, setSwRunning] = useState(false);
  const [swElapsedMs, setSwElapsedMs] = useState(0);
  const [laps, setLaps] = useState<LapEntry[]>([]);
  const swStartRef = useRef<number>(0);
  const swBaseRef = useRef<number>(0);

  // ── Alarm form state ──
  const [alarmTime, setAlarmTime] = useState('07:00');
  const [alarmLabel, setAlarmLabel] = useState('');
  const [alarmDays, setAlarmDays] = useState<number[]>([]);

  // ── Timer input state ──
  const [tHours, setTHours] = useState('0');
  const [tMinutes, setTMinutes] = useState('5');
  const [tSeconds, setTSeconds] = useState('0');
  const [tLabel, setTLabel] = useState('');

  // ── Reminder form state ──
  const [remTitle, setRemTitle] = useState('');
  const [remWhen, setRemWhen] = useState(() => defaultDateTimeLocal(30));

  // Smooth stopwatch animation loop
  useEffect(() => {
    if (!swRunning) return;
    let rafId = 0;
    const tick = () => {
      setSwElapsedMs(swBaseRef.current + (performance.now() - swStartRef.current));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [swRunning]);

  // Escape closes modal; Space toggles stopwatch when not typing in an input
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.code === 'Space' && tab === 'stopwatch') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') return;
        e.preventDefault();
        toggleStopwatch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose, tab, swRunning]);

  const toggleStopwatch = () => {
    if (swRunning) {
      swBaseRef.current = swBaseRef.current + (performance.now() - swStartRef.current);
      setSwElapsedMs(swBaseRef.current);
      setSwRunning(false);
    } else {
      swStartRef.current = performance.now();
      setSwRunning(true);
    }
  };

  const resetStopwatch = () => {
    setSwRunning(false);
    swBaseRef.current = 0;
    setSwElapsedMs(0);
    setLaps([]);
  };

  const recordLap = () => {
    if (!swRunning && swElapsedMs === 0) return;
    const totalMs = swRunning
      ? swBaseRef.current + (performance.now() - swStartRef.current)
      : swElapsedMs;
    const prevTotal = laps.length > 0 ? laps[0].totalMs : 0;
    const splitMs = Math.max(0, totalMs - prevTotal);
    setLaps((prev) => [{ index: prev.length + 1, splitMs, totalMs }, ...prev]);
  };

  // Alarm handlers
  const handleAddAlarm = (e: FormEvent) => {
    e.preventDefault();
    if (!alarmTime) return;
    const item: AlarmItem = {
      id: makeClockId(),
      time: alarmTime,
      label: alarmLabel.trim() || 'Alarm',
      days: [...alarmDays].sort(),
      enabled: true,
    };
    onAlarmsChange([item, ...alarms]);
    setAlarmLabel('');
    setAlarmDays([]);
  };

  const toggleAlarmDay = (d: number) => {
    setAlarmDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const toggleAlarm = (id: string) => {
    onAlarmsChange(
      alarms.map((a) =>
        a.id === id ? { ...a, enabled: !a.enabled, lastTriggeredKey: undefined } : a
      )
    );
  };

  const deleteAlarm = (id: string) => {
    onAlarmsChange(alarms.filter((a) => a.id !== id));
  };

  // Timer handlers
  const startPresetTimer = (totalSec: number, label = '') => {
    const safeSec = Math.max(1, totalSec);
    onTimerChange({
      durationSec: safeSec,
      remainingMs: safeSec * 1000,
      running: true,
      endAt: Date.now() + safeSec * 1000,
      label: label.trim() || 'Timer',
    });
  };

  const handleCustomTimerStart = (e: FormEvent) => {
    e.preventDefault();
    const h = Math.max(0, Math.min(99, Number(tHours) || 0));
    const m = Math.max(0, Math.min(59, Number(tMinutes) || 0));
    const s = Math.max(0, Math.min(59, Number(tSeconds) || 0));
    const totalSec = h * 3600 + m * 60 + s;
    if (totalSec <= 0) return;
    startPresetTimer(totalSec, tLabel);
  };

  const toggleTimerRunning = () => {
    if (timer.running) {
      const rem = timer.endAt ? Math.max(0, timer.endAt - Date.now()) : timer.remainingMs;
      onTimerChange({ ...timer, running: false, endAt: null, remainingMs: rem });
    } else if (timer.remainingMs > 0) {
      onTimerChange({ ...timer, running: true, endAt: Date.now() + timer.remainingMs });
    }
  };

  const addMinuteToTimer = () => {
    const nextDur = timer.durationSec + 60;
    const nextRem = timer.remainingMs + 60_000;
    onTimerChange({
      ...timer,
      durationSec: nextDur,
      remainingMs: nextRem,
      endAt: timer.running && timer.endAt ? timer.endAt + 60_000 : timer.endAt,
    });
  };

  const resetTimer = () => {
    onTimerChange({
      durationSec: timer.durationSec,
      remainingMs: 0,
      running: false,
      endAt: null,
      label: timer.label,
    });
  };

  // Reminder handlers
  const handleAddReminder = (e: FormEvent) => {
    e.preventDefault();
    const title = remTitle.trim();
    if (!title) return;
    const parsed = new Date(remWhen).getTime();
    const dueAt = Number.isFinite(parsed) ? parsed : Date.now() + 30 * 60_000;
    const item: ReminderItem = {
      id: makeClockId(),
      title,
      dueAt,
      done: false,
      notified: false,
    };
    onRemindersChange([item, ...reminders].sort((a, b) => a.dueAt - b.dueAt));
    setRemTitle('');
    setRemWhen(defaultDateTimeLocal(30));
  };

  const addQuickReminder = (offsetMin: number) => {
    setRemWhen(defaultDateTimeLocal(offsetMin));
  };

  const toggleReminderDone = (id: string) => {
    onRemindersChange(
      reminders.map((r) => (r.id === id ? { ...r, done: !r.done } : r))
    );
  };

  const deleteReminder = (id: string) => {
    onRemindersChange(reminders.filter((r) => r.id !== id));
  };

  if (!open) return null;

  const timerActive = timer.running || timer.remainingMs > 0;
  const timerProgress =
    timer.durationSec > 0
      ? Math.max(0, Math.min(1, timer.remainingMs / (timer.durationSec * 1000)))
      : 0;
  const ringR = 64;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - timerProgress);

  let fastestSplit = Infinity;
  let slowestSplit = -1;
  if (laps.length >= 2) {
    for (const l of laps) {
      if (l.splitMs < fastestSplit) fastestSplit = l.splitMs;
      if (l.splitMs > slowestSplit) slowestSplit = l.splitMs;
    }
  }

  const enabledAlarmCount = alarms.filter((a) => a.enabled).length;
  const pendingReminderCount = reminders.filter((r) => !r.done).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/72 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Clock tools: Stopwatch, Alarms, Timer and Reminders"
    >
      <div
        className="absolute inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="silk-weave-in relative z-10 flex h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#FF3B5C]/40 bg-[#0C0E16]/98 shadow-[0_24px_70px_-14px_rgba(0,0,0,0.96),0_0_40px_-14px_rgba(255,45,85,0.35)] sm:h-auto sm:max-h-[88vh] sm:rounded-2xl">
        {/* Corner decorative spider web */}
        <svg
          viewBox="0 0 180 120"
          className="pointer-events-none absolute top-0 right-0 h-24 w-36 opacity-35"
          aria-hidden="true"
        >
          <g stroke="#B8C2D4" strokeWidth="1.2" fill="none">
            <line x1="180" y1="0" x2="40" y2="4" />
            <line x1="180" y1="0" x2="88" y2="54" />
            <line x1="180" y1="0" x2="145" y2="96" />
            <path d="M 60 2 Q 74 36 106 44 Q 116 74 152 82" />
            <path d="M 118 2 Q 124 20 144 24 Q 150 40 172 44" />
          </g>
        </svg>

        {/* Header */}
        <div className="relative flex shrink-0 items-center justify-between border-b border-white/10 px-5 pt-4 pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-[#F8FAFC]">
              Web Clock
            </h2>
            <p className="text-xs text-[#98A2B3]">Stopwatch, alarms, timer &amp; reminders</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={playClockChime}
              title="Test alert sound"
              aria-label="Test alert sound"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-[#98A2B3] transition-colors hover:border-[#FF3B5C]/50 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C]"
            >
              <Volume2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Web Clock"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 3-tab selector */}
        <div
          className="relative grid shrink-0 grid-cols-3 gap-1 border-b border-white/10 bg-[#090B12]/70 p-2"
          role="tablist"
          aria-label="Clock features"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'stopwatch'}
            onClick={() => setTab('stopwatch')}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C] sm:text-sm ${
              tab === 'stopwatch'
                ? 'bg-[#FF2D55] text-white shadow-[0_0_16px_-4px_rgba(255,45,85,0.75)]'
                : 'text-[#98A2B3] hover:bg-white/6 hover:text-white'
            }`}
          >
            <Timer className="h-3.5 w-3.5 shrink-0" />
            <span>Stopwatch</span>
            {swRunning && (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-label="Running" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'alarms'}
            onClick={() => setTab('alarms')}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C] sm:text-sm ${
              tab === 'alarms'
                ? 'bg-[#FF2D55] text-white shadow-[0_0_16px_-4px_rgba(255,45,85,0.75)]'
                : 'text-[#98A2B3] hover:bg-white/6 hover:text-white'
            }`}
          >
            <AlarmClock className="h-3.5 w-3.5 shrink-0" />
            <span>Alarms</span>
            {enabledAlarmCount > 0 && (
              <span className="font-mono text-[10px] opacity-85 tabular-nums">
                {enabledAlarmCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'timer'}
            onClick={() => setTab('timer')}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C] sm:text-sm ${
              tab === 'timer'
                ? 'bg-[#FF2D55] text-white shadow-[0_0_16px_-4px_rgba(255,45,85,0.75)]'
                : 'text-[#98A2B3] hover:bg-white/6 hover:text-white'
            }`}
          >
            <Hourglass className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">Timer</span>
            <span className="hidden sm:inline">Timer / Reminders</span>
            {(timer.running || pendingReminderCount > 0) && (
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  timer.running ? 'bg-emerald-300' : 'bg-[#F5BE6B]'
                }`}
                aria-label={timer.running ? 'Timer running' : `${pendingReminderCount} reminders pending`}
              />
            )}
          </button>
        </div>

        {/* Tab body */}
        <div className="silk-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* ── STOPWATCH ── */}
          {tab === 'stopwatch' && (
            <div className="flex flex-col items-center">
              <div className="flex h-44 w-44 flex-col items-center justify-center rounded-full border-2 border-[#FF3B5C]/40 bg-[#090B12]/90 shadow-[0_0_50px_-16px_rgba(255,45,85,0.45)] sm:h-48 sm:w-48">
                <span className="font-mono text-3xl font-bold tracking-tight text-[#F8FAFC] tabular-nums sm:text-4xl">
                  {formatStopwatch(swElapsedMs)}
                </span>
                <span className="mt-1 text-[11px] font-medium uppercase tracking-widest text-[#FF7A93]">
                  {swRunning ? 'Running' : swElapsedMs > 0 ? 'Paused' : 'Ready'}
                </span>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={recordLap}
                  disabled={!swRunning && swElapsedMs === 0}
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/6 px-4 text-sm font-medium text-[#E2E8F0] transition-colors hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Flag className="h-4 w-4" />
                  <span>Lap</span>
                </button>
                <button
                  type="button"
                  onClick={toggleStopwatch}
                  className="inline-flex h-11 min-w-[116px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FF2D55] px-5 text-sm font-semibold text-white shadow-[0_0_20px_-4px_rgba(255,45,85,0.7)] transition-colors hover:bg-[#FF3B5C]"
                >
                  {swRunning ? (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      <span>{swElapsedMs > 0 ? 'Resume' : 'Start'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={resetStopwatch}
                  disabled={swElapsedMs === 0 && laps.length === 0}
                  className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/6 px-4 text-sm font-medium text-[#E2E8F0] transition-colors hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Reset</span>
                </button>
              </div>

              {laps.length > 0 && (
                <div className="mt-6 w-full rounded-xl border border-white/10 bg-[#090B12]/70">
                  <div className="grid grid-cols-3 border-b border-white/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#7E8799]">
                    <span>Lap</span>
                    <span className="text-center">Split</span>
                    <span className="text-right">Total</span>
                  </div>
                  <ul className="silk-scroll max-h-44 divide-y divide-white/6 overflow-y-auto">
                    {laps.map((lap) => {
                      const isFast = laps.length >= 2 && lap.splitMs === fastestSplit;
                      const isSlow = laps.length >= 2 && lap.splitMs === slowestSplit;
                      return (
                        <li
                          key={lap.index}
                          className="grid grid-cols-3 px-4 py-2 font-mono text-xs tabular-nums"
                        >
                          <span
                            className={
                              isFast
                                ? 'font-semibold text-emerald-400'
                                : isSlow
                                  ? 'font-semibold text-[#FF6B85]'
                                  : 'text-[#CBD5E1]'
                            }
                          >
                            #{String(lap.index).padStart(2, '0')}
                          </span>
                          <span
                            className={`text-center ${
                              isFast
                                ? 'text-emerald-300'
                                : isSlow
                                  ? 'text-[#FF99AD]'
                                  : 'text-[#E2E8F0]'
                            }`}
                          >
                            {formatStopwatch(lap.splitMs)}
                          </span>
                          <span className="text-right text-[#98A2B3]">
                            {formatStopwatch(lap.totalMs)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ── ALARMS ── */}
          {tab === 'alarms' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddAlarm}
                className="space-y-3 rounded-2xl border border-white/12 bg-[#111420]/90 p-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="alarm-time-input"
                      className="mb-1 block text-xs font-medium text-[#CBD5E1]"
                    >
                      Time
                    </label>
                    <input
                      id="alarm-time-input"
                      type="time"
                      value={alarmTime}
                      onChange={(e) => setAlarmTime(e.target.value)}
                      required
                      className="w-full rounded-xl border border-white/18 bg-[#090B12] px-3 py-2 text-base font-semibold text-[#F8FAFC] [color-scheme:dark] focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="alarm-label-input"
                      className="mb-1 block text-xs font-medium text-[#CBD5E1]"
                    >
                      Label
                    </label>
                    <input
                      id="alarm-label-input"
                      type="text"
                      value={alarmLabel}
                      onChange={(e) => setAlarmLabel(e.target.value)}
                      placeholder="Wake up, study…"
                      maxLength={40}
                      className="w-full rounded-xl border border-white/18 bg-[#090B12] px-3 py-2 text-base text-[#F8FAFC] placeholder:text-[#6B7280] focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {DAY_LABELS.map((lbl, idx) => {
                      const active = alarmDays.includes(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleAlarmDay(idx)}
                          className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C] ${
                            active
                              ? 'border-[#FF3B5C] bg-[#FF2D55] text-white'
                              : 'border-white/12 bg-[#090B12] text-[#98A2B3] hover:text-white'
                          }`}
                          title={['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][idx]}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="submit"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FF2D55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF3B5C]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add alarm</span>
                  </button>
                </div>
              </form>

              {alarms.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#7E8799]">
                  No alarms set yet. Add one above — it rings with sound even if you close this window.
                </p>
              ) : (
                <ul className="space-y-2">
                  {alarms.map((a) => {
                    const fmt = formatAlarmDisplay(a.time);
                    const repeatText =
                      a.days.length === 0
                        ? 'Once'
                        : a.days.length === 7
                          ? 'Every day'
                          : a.days
                              .map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d])
                              .join(', ');
                    return (
                      <li
                        key={a.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                          a.enabled
                            ? 'border-[#FF3B5C]/35 bg-[#121522]/95'
                            : 'border-white/8 bg-[#0B0D14]/80 opacity-65'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-1 font-mono tabular-nums">
                            <span className="text-xl font-bold text-[#F8FAFC]">{fmt.main}</span>
                            <span className="text-xs font-semibold uppercase text-[#FF7A93]">
                              {fmt.ampm}
                            </span>
                          </div>
                          <p className="truncate text-xs text-[#98A2B3]">
                            {a.label} · {repeatText}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={a.enabled}
                            onClick={() => toggleAlarm(a.id)}
                            aria-label={a.enabled ? `Turn ${a.label} alarm off` : `Turn ${a.label} alarm on`}
                            className={`relative h-6 w-11 cursor-pointer rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C] ${
                              a.enabled ? 'bg-[#FF2D55]' : 'bg-white/15'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                                a.enabled ? 'left-[22px]' : 'left-0.5'
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteAlarm(a.id)}
                            aria-label="Delete alarm"
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] hover:bg-white/10 hover:text-[#FF6B85]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* ── TIMER / REMINDERS ── */}
          {tab === 'timer' && (
            <div className="space-y-6">
              {/* Countdown Timer */}
              <section className="rounded-2xl border border-white/12 bg-[#111420]/90 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-[#F8FAFC]">
                    <Hourglass className="h-4 w-4 text-[#FF5C7A]" />
                    <span>Countdown Timer</span>
                  </h3>
                  {timerActive && (
                    <span className="truncate text-xs text-[#F5BE6B]">{timer.label}</span>
                  )}
                </div>

                {timerActive ? (
                  <div className="flex flex-col items-center py-2">
                    <div className="relative flex h-40 w-40 items-center justify-center">
                      <svg className="h-full w-full -rotate-90" viewBox="0 0 150 150" aria-hidden="true">
                        <circle
                          cx="75"
                          cy="75"
                          r={ringR}
                          fill="none"
                          stroke="rgba(255,255,255,0.1)"
                          strokeWidth="7"
                        />
                        <circle
                          cx="75"
                          cy="75"
                          r={ringR}
                          fill="none"
                          stroke="#FF2D55"
                          strokeWidth="7"
                          strokeLinecap="round"
                          strokeDasharray={ringCirc}
                          strokeDashoffset={ringOffset}
                          className="transition-[stroke-dashoffset] duration-200"
                        />
                      </svg>
                      <span className="absolute font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">
                        {formatTimer(timer.remainingMs)}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={addMinuteToTimer}
                        className="cursor-pointer rounded-xl border border-white/15 bg-white/6 px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-white/12"
                      >
                        +1m
                      </button>
                      <button
                        type="button"
                        onClick={toggleTimerRunning}
                        className="inline-flex min-w-[104px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FF2D55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF3B5C]"
                      >
                        {timer.running ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" />
                            <span>Resume</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={resetTimer}
                        className="cursor-pointer rounded-xl border border-white/15 bg-white/6 px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-white/12"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleCustomTimerStart} className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '1m', sec: 60 },
                        { label: '5m', sec: 300 },
                        { label: '10m', sec: 600 },
                        { label: '15m', sec: 900 },
                        { label: '30m', sec: 1800 },
                        { label: '1h', sec: 3600 },
                      ].map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => startPresetTimer(p.sec, tLabel || `${p.label} timer`)}
                          className="cursor-pointer rounded-lg border border-[#FF3B5C]/30 bg-[#1B0D14]/80 px-2.5 py-1 font-mono text-xs font-semibold text-[#FFE4EA] hover:border-[#FF3B5C] hover:bg-[#FF2D55]"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label htmlFor="timer-hrs" className="mb-1 block text-[11px] text-[#98A2B3]">
                          Hrs
                        </label>
                        <input
                          id="timer-hrs"
                          type="number"
                          min="0"
                          max="99"
                          value={tHours}
                          onChange={(e) => setTHours(e.target.value)}
                          className="w-full rounded-xl border border-white/16 bg-[#090B12] px-2.5 py-2 text-center font-mono text-base text-[#F8FAFC] tabular-nums focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="timer-min" className="mb-1 block text-[11px] text-[#98A2B3]">
                          Min
                        </label>
                        <input
                          id="timer-min"
                          type="number"
                          min="0"
                          max="59"
                          value={tMinutes}
                          onChange={(e) => setTMinutes(e.target.value)}
                          className="w-full rounded-xl border border-white/16 bg-[#090B12] px-2.5 py-2 text-center font-mono text-base text-[#F8FAFC] tabular-nums focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="timer-sec" className="mb-1 block text-[11px] text-[#98A2B3]">
                          Sec
                        </label>
                        <input
                          id="timer-sec"
                          type="number"
                          min="0"
                          max="59"
                          value={tSeconds}
                          onChange={(e) => setTSeconds(e.target.value)}
                          className="w-full rounded-xl border border-white/16 bg-[#090B12] px-2.5 py-2 text-center font-mono text-base text-[#F8FAFC] tabular-nums focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={tLabel}
                        onChange={(e) => setTLabel(e.target.value)}
                        placeholder="Timer label (optional)"
                        maxLength={40}
                        className="min-w-0 flex-1 rounded-xl border border-white/16 bg-[#090B12] px-3 py-2 text-base text-[#F8FAFC] placeholder:text-[#6B7280] focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                      />
                      <button
                        type="submit"
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#FF2D55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF3B5C]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Start</span>
                      </button>
                    </div>
                  </form>
                )}
              </section>

              {/* Reminders */}
              <section className="space-y-3 rounded-2xl border border-white/12 bg-[#111420]/90 p-4">
                <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold text-[#F8FAFC]">
                  <Bell className="h-4 w-4 text-[#F5BE6B]" />
                  <span>Reminders</span>
                </h3>

                <form onSubmit={handleAddReminder} className="space-y-2.5">
                  <input
                    type="text"
                    value={remTitle}
                    onChange={(e) => setRemTitle(e.target.value)}
                    placeholder="Remind me to…"
                    maxLength={80}
                    className="w-full rounded-xl border border-white/16 bg-[#090B12] px-3 py-2 text-base text-[#F8FAFC] placeholder:text-[#6B7280] focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: '+5m', min: 5 },
                      { label: '+15m', min: 15 },
                      { label: '+30m', min: 30 },
                      { label: '+1h', min: 60 },
                    ].map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => addQuickReminder(q.min)}
                        className="cursor-pointer rounded-md border border-white/12 bg-[#090B12] px-2 py-0.5 font-mono text-[11px] text-[#CBD5E1] hover:border-[#F5BE6B]/60 hover:text-white"
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="datetime-local"
                      aria-label="Reminder date and time"
                      value={remWhen}
                      onChange={(e) => setRemWhen(e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-white/16 bg-[#090B12] px-3 py-2 text-base text-[#F8FAFC] [color-scheme:dark] focus:border-[#FF3B5C] focus:outline-none sm:text-xs"
                    />
                    <button
                      type="submit"
                      disabled={!remTitle.trim()}
                      className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FF2D55] px-4 py-2 text-xs font-semibold text-white hover:bg-[#FF3B5C] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </form>

                {reminders.length === 0 ? (
                  <p className="py-3 text-center text-xs text-[#7E8799]">
                    No reminders yet. Add one with a quick chip or date &amp; time.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {reminders.map((r) => {
                      const overdue = !r.done && r.dueAt <= Date.now();
                      return (
                        <li
                          key={r.id}
                          className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 ${
                            r.done
                              ? 'border-white/8 bg-[#090B12]/60 opacity-55'
                              : overdue
                                ? 'border-[#FF3B5C]/45 bg-[#200C13]/75'
                                : 'border-white/10 bg-[#0B0E17]/85'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleReminderDone(r.id)}
                            aria-label={r.done ? 'Mark not done' : 'Mark done'}
                            className={`flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors ${
                              r.done
                                ? 'border-emerald-400 bg-emerald-500 text-white'
                                : 'border-white/25 hover:border-[#FF3B5C]'
                            }`}
                          >
                            {r.done && <Check className="h-3 w-3" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-sm font-medium ${
                                r.done ? 'line-through text-[#7E8799]' : 'text-[#F8FAFC]'
                              }`}
                            >
                              {r.title}
                            </p>
                            <p className="font-mono text-[10.5px] text-[#98A2B3]">
                              {formatReminderTime(r.dueAt)}
                              {overdue ? ' · Due' : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteReminder(r.id)}
                            aria-label="Delete reminder"
                            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] hover:bg-white/10 hover:text-[#FF6B85]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
