import { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, ChevronDown, Check, Search, Hourglass } from 'lucide-react';

interface CountryZone {
  id: string;
  name: string;
  shortLabel: string;
  timeZone: string;
}

const STORAGE_KEY = 'web_clock_country_v1';

const COUNTRY_ZONES: CountryZone[] = [
  { id: 'local', name: 'Local Time (Auto)', shortLabel: 'Local', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' },
  { id: 'in', name: 'India', shortLabel: 'India', timeZone: 'Asia/Kolkata' },
  { id: 'us-ny', name: 'United States (East)', shortLabel: 'USA (ET)', timeZone: 'America/New_York' },
  { id: 'us-la', name: 'United States (West)', shortLabel: 'USA (PT)', timeZone: 'America/Los_Angeles' },
  { id: 'us-chi', name: 'United States (Central)', shortLabel: 'USA (CT)', timeZone: 'America/Chicago' },
  { id: 'gb', name: 'United Kingdom', shortLabel: 'UK', timeZone: 'Europe/London' },
  { id: 'ae', name: 'UAE (Dubai)', shortLabel: 'UAE', timeZone: 'Asia/Dubai' },
  { id: 'jp', name: 'Japan', shortLabel: 'Japan', timeZone: 'Asia/Tokyo' },
  { id: 'au-syd', name: 'Australia (Sydney)', shortLabel: 'Australia', timeZone: 'Australia/Sydney' },
  { id: 'ca-tor', name: 'Canada (Toronto)', shortLabel: 'Canada', timeZone: 'America/Toronto' },
  { id: 'sg', name: 'Singapore', shortLabel: 'Singapore', timeZone: 'Asia/Singapore' },
  { id: 'de', name: 'Germany', shortLabel: 'Germany', timeZone: 'Europe/Berlin' },
  { id: 'fr', name: 'France', shortLabel: 'France', timeZone: 'Europe/Paris' },
  { id: 'it', name: 'Italy', shortLabel: 'Italy', timeZone: 'Europe/Rome' },
  { id: 'es', name: 'Spain', shortLabel: 'Spain', timeZone: 'Europe/Madrid' },
  { id: 'cn', name: 'China', shortLabel: 'China', timeZone: 'Asia/Shanghai' },
  { id: 'kr', name: 'South Korea', shortLabel: 'S. Korea', timeZone: 'Asia/Seoul' },
  { id: 'pk', name: 'Pakistan', shortLabel: 'Pakistan', timeZone: 'Asia/Karachi' },
  { id: 'bd', name: 'Bangladesh', shortLabel: 'Bangladesh', timeZone: 'Asia/Dhaka' },
  { id: 'np', name: 'Nepal', shortLabel: 'Nepal', timeZone: 'Asia/Kathmandu' },
  { id: 'sa', name: 'Saudi Arabia', shortLabel: 'Saudi Arabia', timeZone: 'Asia/Riyadh' },
  { id: 'id', name: 'Indonesia (Jakarta)', shortLabel: 'Indonesia', timeZone: 'Asia/Jakarta' },
  { id: 'br', name: 'Brazil (São Paulo)', shortLabel: 'Brazil', timeZone: 'America/Sao_Paulo' },
  { id: 'mx', name: 'Mexico', shortLabel: 'Mexico', timeZone: 'America/Mexico_City' },
  { id: 'za', name: 'South Africa', shortLabel: 'S. Africa', timeZone: 'Africa/Johannesburg' },
  { id: 'nz', name: 'New Zealand', shortLabel: 'New Zealand', timeZone: 'Pacific/Auckland' },
  { id: 'ru', name: 'Russia (Moscow)', shortLabel: 'Russia', timeZone: 'Europe/Moscow' },
  { id: 'tr', name: 'Turkey', shortLabel: 'Turkey', timeZone: 'Europe/Istanbul' },
];

const CENTER = 80;
const RIM_RADIUS = 72;
const INNER_HUB_R = 7;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function polar(angleDeg: number, r: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: CENTER + Math.cos(rad) * r,
    y: CENTER + Math.sin(rad) * r,
  };
}

// 12 sharp hour cusps where two inward-curving silk strings meet at the rim
function buildWebRingPath(outerR: number, sagR: number): string {
  const parts: string[] = [];
  for (let i = 0; i < 12; i++) {
    const startAngle = i * 30;
    const endAngle = (i + 1) * 30;
    const midAngle = startAngle + 15;
    const pStart = polar(startAngle, outerR);
    const pCtrl = polar(midAngle, sagR);
    const pEnd = polar(endAngle, outerR);
    if (i === 0) {
      parts.push(`M ${pStart.x.toFixed(2)} ${pStart.y.toFixed(2)}`);
    }
    parts.push(
      `Q ${pCtrl.x.toFixed(2)} ${pCtrl.y.toFixed(2)} ${pEnd.x.toFixed(2)} ${pEnd.y.toFixed(2)}`
    );
  }
  parts.push('Z');
  return parts.join(' ');
}

const OUTER_WEB_RING = buildWebRingPath(RIM_RADIUS, 52);

const SPOKES = Array.from({ length: 12 }, (_, i) => {
  const angle = i * 30;
  return {
    index: i,
    inner: polar(angle, INNER_HUB_R),
    outer: polar(angle, RIM_RADIUS),
  };
});

function getTimePartsInZone(date: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);

    const lookup = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? '0');

    const rawHour = lookup('hour');
    const hour24 = rawHour === 24 ? 0 : rawHour;
    return {
      year: lookup('year'),
      month: lookup('month'),
      day: lookup('day'),
      hour24,
      minute: lookup('minute'),
      second: lookup('second'),
    };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour24: date.getHours(),
      minute: date.getMinutes(),
      second: date.getSeconds(),
    };
  }
}

function loadSavedCountryId(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && COUNTRY_ZONES.some((c) => c.id === saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'local';
}

function formatCompactTimer(ms: number): string {
  const totalSec = Math.ceil(Math.max(0, ms) / 1000);
  const sec = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const min = totalMin % 60;
  const hr = Math.floor(totalMin / 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return hr > 0 ? `${hr}:${p(min)}:${p(sec)}` : `${p(min)}:${p(sec)}`;
}

interface WebClockProps {
  onOpenHub?: () => void;
  activeTimerMs?: number | null;
  enabledAlarmsCount?: number;
  crackLevel?: 0 | 1 | 2;
  repairFlash?: boolean;
  onHoverStart?: (center: { x: number; y: number }) => void;
  onHoverEnd?: () => void;
}

export function WebClock({
  onOpenHub,
  activeTimerMs = null,
  enabledAlarmsCount = 0,
  crackLevel = 0,
  repairFlash = false,
  onHoverStart,
  onHoverEnd,
}: WebClockProps = {}) {
  const [now, setNow] = useState(() => new Date());
  const [countryId, setCountryId] = useState<string>(() => loadSavedCountryId());
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const clockBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, countryId);
    } catch {
      // Ignore storage errors
    }
  }, [countryId]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const activeZone =
    COUNTRY_ZONES.find((c) => c.id === countryId) ?? COUNTRY_ZONES[0];

  const { year, month, day, hour24, minute, second } = getTimePartsInZone(
    now,
    activeZone.timeZone
  );

  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const ampm = hour24 >= 12 ? 'pm' : 'am';
  const digitalLabel = `${hour12}:${pad2(minute)}${ampm}`;
  const secondsLabel = `${pad2(second)}s`;
  const dateLabel = `${pad2(day)}/${pad2(month)}/${year}`;

  const secondAngle = second * 6;
  const minuteAngle = minute * 6 + second * 0.1;
  const hourAngle = (hour24 % 12) * 30 + minute * 0.5;

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return COUNTRY_ZONES;
    return COUNTRY_ZONES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.shortLabel.toLowerCase().includes(q) ||
        c.timeZone.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div
      ref={wrapperRef}
      className="relative flex shrink-0 flex-col items-center gap-1.5"
      aria-label={`Web clock (${activeZone.name}): ${digitalLabel} ${secondsLabel}, ${dateLabel}`}
    >
      {/* Circular spider-web clock matching sketch — click to open Stopwatch, Alarms & Timer */}
      <button
        ref={clockBtnRef}
        type="button"
        onClick={onOpenHub}
        onPointerEnter={(e) => {
          if (e.pointerType === 'touch' || !onHoverStart || !clockBtnRef.current) return;
          const rect = clockBtnRef.current.getBoundingClientRect();
          onHoverStart({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'touch' || !onHoverEnd) return;
          onHoverEnd();
        }}
        title="Open Stopwatch, Alarms & Timer"
        aria-label={`Open clock tools (${activeZone.name}: ${digitalLabel} ${secondsLabel}, ${dateLabel})`}
        className={`group relative h-32 w-32 cursor-pointer rounded-full bg-[#0C0E16]/90 backdrop-blur-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C] sm:h-40 sm:w-40 ${
          crackLevel === 2
            ? 'clock-warn-tremble shadow-[0_0_54px_-4px_rgba(255,45,85,0.95)]'
            : crackLevel === 1
              ? 'clock-crack-hit shadow-[0_0_46px_-8px_rgba(255,45,85,0.82)]'
              : 'shadow-[0_0_40px_-14px_rgba(255,45,85,0.45)] hover:scale-[1.03] hover:shadow-[0_0_48px_-10px_rgba(255,45,85,0.7)]'
        }`}
      >
        <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden="true">
          {/* Outer circular rim */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RIM_RADIUS}
            fill="none"
            stroke="rgba(241,245,249,0.78)"
            strokeWidth="2.1"
          />

          {/* Radial spokes going from center ring straight to each sharp hour point */}
          <g stroke="rgba(203,213,225,0.5)" strokeWidth="1.05" strokeLinecap="round">
            {SPOKES.map((s) => (
              <line
                key={s.index}
                x1={s.inner.x}
                y1={s.inner.y}
                x2={s.outer.x}
                y2={s.outer.y}
              />
            ))}
          </g>

          {/* 12 sharp hour points formed by intersecting inward-sagging silk strings */}
          <path
            d={OUTER_WEB_RING}
            fill="none"
            stroke="rgba(226,232,240,0.8)"
            strokeWidth="1.2"
            strokeLinejoin="miter"
            strokeMiterlimit={6}
          />

          {/* Hollow/outlined red clock hands matching sketch */}
          {/* Hour hand — shorter, wider hollow red bar */}
          <g transform={`rotate(${hourAngle} ${CENTER} ${CENTER})`}>
            <rect
              x={CENTER - 3}
              y={CENTER - 39}
              width="6"
              height="32.5"
              rx="1"
              fill="rgba(12,14,22,0.55)"
              stroke="#FF2D55"
              strokeWidth="1.9"
            />
          </g>

          {/* Minute hand — longer, sleeker hollow red bar */}
          <g transform={`rotate(${minuteAngle} ${CENTER} ${CENTER})`}>
            <rect
              x={CENTER - 2.2}
              y={CENTER - 55}
              width="4.4"
              height="48.5"
              rx="1"
              fill="rgba(12,14,22,0.55)"
              stroke="#FF2D55"
              strokeWidth="1.75"
            />
          </g>

          {/* Second hand — thin crisp solid red line */}
          <g transform={`rotate(${secondAngle} ${CENTER} ${CENTER})`}>
            <line
              x1={CENTER}
              y1={CENTER - INNER_HUB_R}
              x2={CENTER}
              y2={CENTER - 62}
              stroke="#FF3B5C"
              strokeWidth="1.45"
              strokeLinecap="round"
            />
          </g>

          {/* Center hollow red ring */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={INNER_HUB_R}
            fill="#0C0E16"
            stroke="#FF2D55"
            strokeWidth="2"
          />

          {/* Glass crack fractures shown on hover until the spider repairs them */}
          {crackLevel >= 1 && (
            <g className="pointer-events-none" fill="none" strokeLinecap="round" strokeLinejoin="round">
              {/* Outer crimson crack glow */}
              <path
                pathLength={1}
                d="M80 74 L66 56 L51 44 L36 27 M66 56 L72 34 L63 14 M86 80 L108 66 L128 58 L149 48 M108 66 L118 89 L136 106 M76 86 L62 104 L42 122 L28 134 M62 104 L82 119 L89 144"
                stroke="#FF2D55"
                strokeWidth="3.2"
                opacity="0.55"
                className="crack-line-draw"
              />
              {/* Crisp fractured glass core */}
              <path
                pathLength={1}
                d="M80 74 L66 56 L51 44 L36 27 M66 56 L72 34 L63 14 M86 80 L108 66 L128 58 L149 48 M108 66 L118 89 L136 106 M76 86 L62 104 L42 122 L28 134 M62 104 L82 119 L89 144"
                stroke="#F8FAFC"
                strokeWidth="1.35"
                opacity="0.92"
                className="crack-line-draw"
              />
            </g>
          )}

          {/* Extra deep warning fractures when user hovers too long */}
          {crackLevel >= 2 && (
            <g className="pointer-events-none" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <path
                pathLength={1}
                d="M80 80 L94 42 L106 16 M80 80 L44 82 L14 78 M80 80 L114 116 L130 132 M51 44 L34 62 M118 89 L99 102 M82 119 L62 138"
                stroke="#FF3B5C"
                strokeWidth="3.6"
                opacity="0.72"
                className="crack-line-draw"
              />
              <path
                pathLength={1}
                d="M80 80 L94 42 L106 16 M80 80 L44 82 L14 78 M80 80 L114 116 L130 132 M51 44 L34 62 M118 89 L99 102 M82 119 L62 138"
                stroke="#FFE4EA"
                strokeWidth="1.4"
                className="crack-line-draw"
              />
            </g>
          )}

          {/* Brief silk-seal flash when spider finishes fixing the crack */}
          {repairFlash && (
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RIM_RADIUS}
              fill="none"
              stroke="#FFE4EA"
              strokeWidth="4"
              className="clock-repair-flash"
            />
          )}
        </svg>

        {/* Digital HH:MMam/pm readout with live seconds preview right below it */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[11%] flex flex-col items-center gap-[2px]">
          <span className="rounded-[4px] border border-white/75 bg-[#090A0F]/95 px-1.5 py-[1px] font-mono text-[9.5px] font-bold leading-tight tracking-tight text-[#F8FAFC] tabular-nums shadow-[0_2px_10px_rgba(0,0,0,0.88)] sm:text-[10.5px]">
            {digitalLabel}
          </span>
          <span className="rounded-[3px] border border-[#FF3B5C]/45 bg-[#190910]/92 px-1.5 py-[0.5px] font-mono text-[8.5px] font-semibold leading-tight tracking-wider text-[#FF7A93] tabular-nums shadow-[0_2px_8px_rgba(0,0,0,0.85)] sm:text-[9.5px]">
            {secondsLabel}
          </span>
        </div>
      </button>

      {/* Date/Month/Year readout below clock */}
      <span className="rounded-md border border-white/15 bg-[#0E1018]/90 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold tracking-wider text-[#E8ECF2] tabular-nums shadow-sm sm:text-[11px]">
        {dateLabel}
      </span>

      {/* Polished country / timezone selector button */}
      <button
        type="button"
        onClick={() => {
          setMenuOpen((o) => !o);
          setSearch('');
        }}
        className={`group inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-medium backdrop-blur-md transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C] ${
          menuOpen
            ? 'border-[#FF3B5C]/70 bg-[#1B0D14]/95 text-white shadow-[0_0_22px_-6px_rgba(255,45,85,0.6)]'
            : 'border-[#FF3B5C]/30 bg-[#0E111B]/92 text-[#E2E8F0] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.9)] hover:border-[#FF3B5C]/60 hover:bg-[#15121D]/95 hover:text-white'
        }`}
        aria-expanded={menuOpen}
        aria-haspopup="listbox"
        title="Select country to view its local time"
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-[#FF5C7A] transition-transform duration-200 group-hover:scale-110" />
        <span className="max-w-[96px] truncate font-medium tracking-tight">{activeZone.shortLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#98A2B3] transition-transform duration-200 ${
            menuOpen ? 'rotate-180 text-[#FF7A93]' : 'group-hover:text-white'
          }`}
        />
      </button>

      {/* Quiet live readout when a timer is running or alarms are enabled */}
      {onOpenHub && ((activeTimerMs !== null && activeTimerMs > 0) || enabledAlarmsCount > 0) && (
        <button
          type="button"
          onClick={onOpenHub}
          className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#98A2B3] transition-colors hover:text-[#F8FAFC] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C]"
        >
          {activeTimerMs !== null && activeTimerMs > 0 && (
            <span className="inline-flex items-center gap-1 font-mono text-[#FF8599] tabular-nums">
              <Hourglass className="h-3 w-3" />
              {formatCompactTimer(activeTimerMs)}
            </span>
          )}
          {activeTimerMs !== null && activeTimerMs > 0 && enabledAlarmsCount > 0 && (
            <span aria-hidden="true">·</span>
          )}
          {enabledAlarmsCount > 0 && (
            <span className="tabular-nums">
              {enabledAlarmsCount} {enabledAlarmsCount === 1 ? 'alarm' : 'alarms'}
            </span>
          )}
        </button>
      )}

      {/* Scrollable polished country picker dropdown */}
      {menuOpen && (
        <div
          role="listbox"
          aria-label="Select country time zone"
          className="silk-weave-in absolute top-full left-1/2 z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] -translate-x-1/2 overflow-hidden rounded-2xl border border-[#FF3B5C]/35 bg-[#0C0E16]/98 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.96),0_0_30px_-12px_rgba(255,45,85,0.28)] backdrop-blur-xl"
        >
          <div className="flex items-center gap-2 border-b border-white/10 bg-[#121521]/80 px-3 py-2.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#FF6B85]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search country…"
              autoFocus={typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches}
              className="w-full min-w-0 bg-transparent text-base text-[#F8FAFC] placeholder:text-[#7E8799] focus:outline-none sm:text-xs"
            />
          </div>
          <ul className="silk-scroll max-h-56 overflow-y-auto p-1.5 space-y-0.5">
            {filteredCountries.length === 0 ? (
              <li className="px-3 py-3 text-center text-xs text-[#7E8799]">No country found</li>
            ) : (
              filteredCountries.map((zone) => {
                const selected = zone.id === activeZone.id;
                const zParts = getTimePartsInZone(now, zone.timeZone);
                const zH12 = zParts.hour24 % 12 === 0 ? 12 : zParts.hour24 % 12;
                const zAmPm = zParts.hour24 >= 12 ? 'pm' : 'am';
                const zTime = `${zH12}:${pad2(zParts.minute)}${zAmPm}`;
                return (
                  <li key={zone.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setCountryId(zone.id);
                        setMenuOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C] ${
                        selected
                          ? 'border border-[#FF3B5C]/40 bg-[#FF2D55]/18 font-semibold text-[#FFF1F4]'
                          : 'border border-transparent text-[#CBD5E1] hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2 truncate">
                        <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                          {selected ? (
                            <Check className="h-3.5 w-3.5 text-[#FF6B85]" />
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-white/15" />
                          )}
                        </span>
                        <span className="truncate">{zone.name}</span>
                      </span>
                      <span
                        className={`shrink-0 font-mono text-[10.5px] tabular-nums ${
                          selected ? 'text-[#FF99AD]' : 'text-[#8D97A8]'
                        }`}
                      >
                        {zTime}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
