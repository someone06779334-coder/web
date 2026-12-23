import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Coins,
  Copy,
  Dices,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
export { SketchPadModal } from './SketchPadModal';

function ExtraModalShell({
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

/* SketchPadModal is now in ./SketchPadModal.tsx and re-exported above */

/* ==================== 2. TASK BOARD ==================== */

type TaskPriority = 'low' | 'med' | 'high';
interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  priority: TaskPriority;
}

const TODOS_KEY = 'web_store_todos_v1';

function loadTodos(): TodoItem[] {
  try {
    const raw = localStorage.getItem(TODOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function TodoListModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [items, setItems] = useState<TodoItem[]>(() => loadTodos());
  const [draft, setDraft] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('med');
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');

  useEffect(() => {
    try {
      localStorage.setItem(TODOS_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items]);

  if (!open) return null;

  const visible = items.filter((t) => {
    if (filter === 'active') return !t.done;
    if (filter === 'done') return t.done;
    return true;
  });

  const addTask = () => {
    const text = draft.trim();
    if (!text) return;
    setItems((prev) => [{ id: `t-${Date.now().toString(36)}`, text, done: false, priority }, ...prev]);
    setDraft('');
  };

  const priorityBadge: Record<TaskPriority, string> = {
    high: 'border-[#FF3B5C]/40 bg-[#FF2D55]/15 text-[#FF99AD]',
    med: 'border-[#E8A33D]/40 bg-[#E8A33D]/15 text-[#F5BE6B]',
    low: 'border-emerald-400/30 bg-emerald-500/12 text-emerald-300',
  };

  return (
    <ExtraModalShell
      title="Task Board"
      subtitle={`${items.filter((i) => !i.done).length} active · saved automatically`}
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col gap-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addTask();
            }}
            placeholder="Add a task..."
            className="flex-1 rounded-xl border border-white/12 bg-[#090A0F] px-3.5 py-2 text-sm text-white placeholder-[#667085] focus:border-[#E8A33D]/55 focus:outline-none"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="rounded-xl border border-white/12 bg-[#141722] px-2.5 text-xs font-medium text-[#E8ECF2] focus:outline-none"
          >
            <option value="low">Low</option>
            <option value="med">Med</option>
            <option value="high">High</option>
          </select>
          <button
            type="button"
            onClick={addTask}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#E8A33D] px-3.5 text-xs font-semibold text-[#090A0F] hover:bg-[#F5BE6B]"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {(['all', 'active', 'done'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${
                  filter === f
                    ? 'bg-white/15 text-white'
                    : 'text-[#98A2B3] hover:bg-white/6 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          {items.some((i) => i.done) && (
            <button
              type="button"
              onClick={() => setItems((prev) => prev.filter((i) => !i.done))}
              className="cursor-pointer text-xs text-[#98A2B3] hover:text-[#FF859C]"
            >
              Clear done
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {visible.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#667085]">No tasks here yet.</p>
          ) : (
            visible.map((t) => (
              <div
                key={t.id}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#141722] px-3 py-2.5"
              >
                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))
                  }
                  className={`flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors ${
                    t.done
                      ? 'border-emerald-400 bg-emerald-500 text-[#090A0F]'
                      : 'border-white/25 hover:border-[#E8A33D]'
                  }`}
                >
                  {t.done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </button>
                <span
                  className={`flex-1 text-sm ${
                    t.done ? 'text-[#667085] line-through' : 'text-[#F8FAFC]'
                  }`}
                >
                  {t.text}
                </span>
                <span
                  className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] uppercase ${priorityBadge[t.priority]}`}
                >
                  {t.priority}
                </span>
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
                  className="cursor-pointer p-1 text-[#667085] hover:text-[#FF859C]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </ExtraModalShell>
  );
}

/* ==================== 3. HABIT TRACKER ==================== */

interface HabitItem {
  id: string;
  name: string;
  days: boolean[];
}

const HABITS_KEY = 'web_store_habits_v1';
const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function loadHabits(): HabitItem[] {
  try {
    const raw = localStorage.getItem(HABITS_KEY);
    if (!raw) {
      return [
        { id: 'h1', name: 'Drink water', days: [true, true, false, false, false, false, false] },
        { id: 'h2', name: 'Read 15 min', days: [true, false, true, false, false, false, false] },
      ];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function HabitTrackerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [habits, setHabits] = useState<HabitItem[]>(() => loadHabits());
  const [draft, setDraft] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(HABITS_KEY, JSON.stringify(habits));
    } catch {
      // Ignore quota errors
    }
  }, [habits]);

  if (!open) return null;

  const totalChecks = habits.reduce((acc, h) => acc + h.days.filter(Boolean).length, 0);
  const maxChecks = Math.max(1, habits.length * 7);
  const pct = Math.round((totalChecks / maxChecks) * 100);

  const addHabit = () => {
    const name = draft.trim();
    if (!name) return;
    setHabits((prev) => [
      ...prev,
      { id: `h-${Date.now().toString(36)}`, name, days: Array(7).fill(false) },
    ]);
    setDraft('');
  };

  return (
    <ExtraModalShell
      title="Habit Tracker"
      subtitle={`Weekly completion: ${habits.length ? pct : 0}%`}
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <div className="flex flex-col gap-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addHabit();
            }}
            placeholder="Add a daily habit..."
            className="flex-1 rounded-xl border border-white/12 bg-[#090A0F] px-3.5 py-2 text-sm text-white placeholder-[#667085] focus:border-emerald-400/55 focus:outline-none"
          />
          <button
            type="button"
            onClick={addHabit}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-500 px-3.5 text-xs font-semibold text-[#090A0F] hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${habits.length ? pct : 0}%` }}
          />
        </div>

        <div className="flex flex-col gap-2.5">
          {habits.map((h) => {
            const count = h.days.filter(Boolean).length;
            return (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141722] px-3.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#F8FAFC]">{h.name}</p>
                  <p className="font-mono text-[11px] text-emerald-300">{count}/7 days</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {h.days.map((done, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        setHabits((prev) =>
                          prev.map((x) =>
                            x.id === h.id
                              ? { ...x, days: x.days.map((d, di) => (di === i ? !d : d)) }
                              : x
                          )
                        )
                      }
                      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border font-mono text-[11px] font-semibold transition-colors ${
                        done
                          ? 'border-emerald-400 bg-emerald-500 text-[#090A0F]'
                          : 'border-white/15 bg-white/5 text-[#98A2B3] hover:text-white'
                      }`}
                    >
                      {DAY_LABELS[i]}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setHabits((prev) => prev.filter((x) => x.id !== h.id))}
                    className="ml-1 cursor-pointer p-1 text-[#667085] hover:text-[#FF859C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {habits.length === 0 && (
            <p className="py-8 text-center text-xs text-[#667085]">No habits yet.</p>
          )}
        </div>
      </div>
    </ExtraModalShell>
  );
}

/* ==================== 4. UNIT CONVERTER ==================== */

type ConvCategory = 'length' | 'weight' | 'temp' | 'data';

const UNITS: Record<Exclude<ConvCategory, 'temp'>, Record<string, number>> = {
  length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, ft: 0.3048, in: 0.0254 },
  weight: { kg: 1, g: 0.001, lb: 0.453592, oz: 0.0283495, t: 1000 },
  data: { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 },
};

const TEMP_UNITS = ['C', 'F', 'K'];

export function UnitConverterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cat, setCat] = useState<ConvCategory>('length');
  const [value, setValue] = useState('1');
  const [fromUnit, setFromUnit] = useState('km');
  const [toUnit, setToUnit] = useState('mi');
  const [copied, setCopied] = useState(false);

  const unitList = cat === 'temp' ? TEMP_UNITS : Object.keys(UNITS[cat]);

  const result = useMemo(() => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    let out = n;
    if (cat === 'temp') {
      const c = fromUnit === 'C' ? n : fromUnit === 'F' ? ((n - 32) * 5) / 9 : n - 273.15;
      out = toUnit === 'C' ? c : toUnit === 'F' ? (c * 9) / 5 + 32 : c + 273.15;
    } else {
      const table = UNITS[cat];
      const base = n * (table[fromUnit] ?? 1);
      out = base / (table[toUnit] ?? 1);
    }
    return Number(out.toPrecision(7)).toString();
  }, [cat, value, fromUnit, toUnit]);

  if (!open) return null;

  const switchCat = (next: ConvCategory) => {
    setCat(next);
    const list = next === 'temp' ? TEMP_UNITS : Object.keys(UNITS[next]);
    setFromUnit(list[0]);
    setToUnit(list[1] ?? list[0]);
  };

  return (
    <ExtraModalShell
      title="Unit Converter"
      subtitle="Instant length, weight, temperature & data"
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5">
          {(['length', 'weight', 'temp', 'data'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => switchCat(c)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                cat === c
                  ? 'bg-[#E8A33D] text-[#090A0F]'
                  : 'border border-white/12 bg-white/5 text-[#CBD5E1] hover:text-white'
              }`}
            >
              {c === 'temp' ? 'Temperature' : c}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
          <div className="flex flex-col gap-1.5">
            <input
              type="number"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="rounded-xl border border-white/12 bg-[#090A0F] px-3 py-2 font-mono text-base text-white focus:border-[#E8A33D]/55 focus:outline-none"
            />
            <select
              value={fromUnit}
              onChange={(e) => setFromUnit(e.target.value)}
              className="rounded-lg border border-white/12 bg-[#141722] px-2.5 py-1.5 text-xs font-medium text-[#E8ECF2]"
            >
              {unitList.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setFromUnit(toUnit);
              setToUnit(fromUnit);
            }}
            aria-label="Swap units"
            className="cursor-pointer rounded-xl border border-white/12 bg-white/6 p-2.5 text-[#CBD5E1] hover:bg-white/12 hover:text-white"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between rounded-xl border border-white/12 bg-[#141722] px-3 py-2">
              <span className="truncate font-mono text-base font-semibold text-[#F5BE6B]">
                {result}
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(result).catch(() => {});
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1200);
                }}
                className="cursor-pointer text-[#98A2B3] hover:text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <select
              value={toUnit}
              onChange={(e) => setToUnit(e.target.value)}
              className="rounded-lg border border-white/12 bg-[#141722] px-2.5 py-1.5 text-xs font-medium text-[#E8ECF2]"
            >
              {unitList.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </ExtraModalShell>
  );
}

/* ==================== 5. PASSWORD GEN ==================== */

function generateStrongPassword(len: number, upper: boolean, lower: boolean, nums: boolean, syms: boolean): string {
  let pool = '';
  if (upper) pool += 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  if (lower) pool += 'abcdefghijkmnopqrstuvwxyz';
  if (nums) pool += '23456789';
  if (syms) pool += '!@#$%^&*_-+=?';
  if (!pool) pool = 'abcdefghijkmnopqrstuvwxyz23456789';
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += pool[buf[i] % pool.length];
  }
  return out;
}

export function PasswordGenModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [length, setLength] = useState(16);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [nums, setNums] = useState(true);
  const [syms, setSyms] = useState(true);
  const [password, setPassword] = useState(() => generateStrongPassword(16, true, true, true, true));
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const regenerate = (l = length, u = upper, lo = lower, n = nums, s = syms) => {
    setPassword(generateStrongPassword(l, u, lo, n, s));
    setCopied(false);
  };

  const strength =
    (length >= 16 ? 2 : length >= 12 ? 1 : 0) +
    Number(upper) +
    Number(lower) +
    Number(nums) +
    Number(syms);
  const strengthLabel = strength >= 5 ? 'Strong' : strength >= 3 ? 'Good' : 'Weak';
  const strengthColor = strength >= 5 ? 'bg-emerald-400' : strength >= 3 ? 'bg-[#E8A33D]' : 'bg-[#FF3B5C]';

  return (
    <ExtraModalShell
      title="Password Gen"
      subtitle="Cryptographically random password builder"
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#090A0F] px-3.5 py-3">
          <span className="min-w-0 flex-1 break-all font-mono text-sm font-semibold text-[#F8FAFC]">
            {password}
          </span>
          <button
            type="button"
            onClick={() => regenerate()}
            aria-label="Regenerate"
            className="cursor-pointer rounded-lg border border-white/12 bg-white/5 p-2 text-[#CBD5E1] hover:text-white"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(password).catch(() => {});
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1400);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#E8A33D] px-3 py-2 text-xs font-semibold text-[#090A0F] hover:bg-[#F5BE6B]"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-300" />
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all ${strengthColor}`}
              style={{ width: `${Math.min(100, (strength / 6) * 100)}%` }}
            />
          </div>
          <span className="font-mono text-xs text-[#CBD5E1]">{strengthLabel}</span>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs text-[#98A2B3]">
            <span>Length</span>
            <span className="font-mono">{length}</span>
          </div>
          <input
            type="range"
            min={8}
            max={32}
            value={length}
            onChange={(e) => {
              const next = Number(e.target.value);
              setLength(next);
              regenerate(next, upper, lower, nums, syms);
            }}
            className="w-full cursor-pointer accent-[#E8A33D]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            { label: 'Uppercase (A-Z)', val: upper, set: (v: boolean) => { setUpper(v); regenerate(length, v, lower, nums, syms); } },
            { label: 'Lowercase (a-z)', val: lower, set: (v: boolean) => { setLower(v); regenerate(length, upper, v, nums, syms); } },
            { label: 'Numbers (2-9)', val: nums, set: (v: boolean) => { setNums(v); regenerate(length, upper, lower, v, syms); } },
            { label: 'Symbols (!@#)', val: syms, set: (v: boolean) => { setSyms(v); regenerate(length, upper, lower, nums, v); } },
          ].map((opt) => (
            <label
              key={opt.label}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#141722] px-3 py-2 text-xs text-[#E8ECF2]"
            >
              <input
                type="checkbox"
                checked={opt.val}
                onChange={(e) => opt.set(e.target.checked)}
                className="accent-[#E8A33D]"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>
    </ExtraModalShell>
  );
}

/* ==================== 6. DICE & COIN ==================== */

export function DiceCoinModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [sides, setSides] = useState(6);
  const [count, setCount] = useState(2);
  const [rolls, setRolls] = useState<number[]>([3, 6]);
  const [coin, setCoin] = useState<'HEADS' | 'TAILS'>('HEADS');
  const [decision, setDecision] = useState<string>('Roll or flip!');

  if (!open) return null;

  const rollDice = () => {
    const next = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
    setRolls(next);
  };

  const flipCoin = () => {
    setCoin(Math.random() < 0.5 ? 'HEADS' : 'TAILS');
  };

  const pickDecision = () => {
    const choices = ['YES!', 'NO', 'MAYBE', 'TRY AGAIN', 'DEFINITELY'];
    setDecision(choices[Math.floor(Math.random() * choices.length)]);
  };

  const total = rolls.reduce((a, b) => a + b, 0);

  return (
    <ExtraModalShell
      title="Dice & Coin"
      subtitle="Multi-dice roller, coin flip & quick picker"
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col gap-4">
        {/* Dice */}
        <div className="rounded-xl border border-white/10 bg-[#141722] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-white">
              <Dices className="h-4 w-4 text-violet-300" />
              Dice Roller
            </span>
            <div className="flex items-center gap-1.5">
              {[4, 6, 8, 12, 20].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSides(d)}
                  className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    sides === d ? 'bg-violet-500 text-white' : 'bg-white/6 text-[#98A2B3] hover:text-white'
                  }`}
                >
                  D{d}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3 flex items-center justify-center gap-2.5">
            {rolls.map((val, i) => (
              <div
                key={i}
                className="flex h-14 w-14 items-center justify-center rounded-xl border border-violet-400/40 bg-[#090A0F] font-mono text-xl font-bold text-[#F8FAFC]"
              >
                {val}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-[#98A2B3]">
              <span>Dice:</span>
              {[1, 2, 3, 4].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCount(c)}
                  className={`cursor-pointer rounded px-2 py-0.5 font-mono ${
                    count === c ? 'bg-white/15 text-white' : 'bg-white/5 text-[#98A2B3]'
                  }`}
                >
                  {c}
                </button>
              ))}
              <span className="ml-2 font-mono text-[#F5BE6B]">Total: {total}</span>
            </div>
            <button
              type="button"
              onClick={rollDice}
              className="cursor-pointer rounded-lg bg-[#E8A33D] px-4 py-1.5 text-xs font-semibold text-[#090A0F] hover:bg-[#F5BE6B]"
            >
              Roll
            </button>
          </div>
        </div>

        {/* Coin & Decision */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col items-center gap-3 rounded-xl border border-white/10 bg-[#141722] p-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#E8A33D] bg-[#241B0D] font-display text-xs font-bold text-[#F5BE6B]">
              {coin}
            </div>
            <button
              type="button"
              onClick={flipCoin}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/18"
            >
              <Coins className="h-3.5 w-3.5" />
              Flip Coin
            </button>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141722] p-4 text-center">
            <span className="my-auto font-display text-base font-bold text-[#FF99AD]">
              {decision}
            </span>
            <button
              type="button"
              onClick={pickDecision}
              className="cursor-pointer rounded-lg bg-[#FF2D55] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#FF3B5C]"
            >
              Quick Pick
            </button>
          </div>
        </div>
      </div>
    </ExtraModalShell>
  );
}
