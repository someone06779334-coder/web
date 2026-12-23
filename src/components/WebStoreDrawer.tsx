import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Box,
  Calculator,
  CalendarCheck2,
  Check,
  CheckSquare,
  Dices,
  Disc3,
  Download,
  Droplets,
  Drum,
  FileText,
  Gamepad2,
  Grid2X2,
  HelpCircle,
  KeyRound,
  Keyboard,
  Languages,
  Layers,
  Loader2,
  MessageCircle,
  Music,
  Palette,
  PenTool,
  Play,
  Radio,
  Search,
  StickyNote,
  Store,
  Timer,
  Trash2,
  Type,
  Volume2,
  Watch,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  STORE_APPS,
  type StoreAppId,
  type StoreAppMeta,
  type StoreCategory,
} from '../lib/webStoreCatalog.ts';

interface WebStoreDrawerProps {
  open: boolean;
  installedIds: StoreAppId[];
  onClose: () => void;
  onInstall: (id: StoreAppId) => void;
  onUninstall: (id: StoreAppId) => void;
  onOpenApp: (id: StoreAppId) => void;
}

const CATEGORIES: { id: StoreCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'installed', label: 'Installed' },
  { id: 'creative', label: '3D & Creative' },
  { id: 'communication', label: 'Chat' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'tools', label: 'Tools' },
];

const ACCENT_STYLES: Record<
  StoreAppMeta['accent'],
  { iconBg: string; iconText: string; ring: string; badge: string }
> = {
  cyan: {
    iconBg: 'bg-cyan-500/15',
    iconText: 'text-cyan-300',
    ring: 'border-cyan-400/25',
    badge: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/30',
  },
  crimson: {
    iconBg: 'bg-[#FF2D55]/15',
    iconText: 'text-[#FF6B86]',
    ring: 'border-[#FF3B5C]/30',
    badge: 'bg-[#FF2D55]/15 text-[#FFB3C1] border-[#FF3B5C]/30',
  },
  gold: {
    iconBg: 'bg-[#E8A33D]/15',
    iconText: 'text-[#F5BE6B]',
    ring: 'border-[#E8A33D]/30',
    badge: 'bg-[#E8A33D]/15 text-[#F8D090] border-[#E8A33D]/30',
  },
  emerald: {
    iconBg: 'bg-emerald-500/15',
    iconText: 'text-emerald-300',
    ring: 'border-emerald-400/25',
    badge: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30',
  },
  violet: {
    iconBg: 'bg-violet-500/15',
    iconText: 'text-violet-300',
    ring: 'border-violet-400/25',
    badge: 'bg-violet-500/15 text-violet-200 border-violet-400/30',
  },
};

function renderAppIcon(id: StoreAppId, className = 'h-5 w-5') {
  switch (id) {
    case '3d-view':
      return <Box className={className} />;
    case 'web-chat':
      return <MessageCircle className={className} />;
    case 'silk-notes':
      return <StickyNote className={className} />;
    case 'sound-studio':
      return <Volume2 className={className} />;
    case 'focus-timer':
      return <Timer className={className} />;
    case 'palette-lab':
      return <Palette className={className} />;
    case 'sketch-pad':
      return <PenTool className={className} />;
    case 'todo-list':
      return <CheckSquare className={className} />;
    case 'habit-tracker':
      return <CalendarCheck2 className={className} />;
    case 'unit-converter':
      return <ArrowLeftRight className={className} />;
    case 'password-gen':
      return <KeyRound className={className} />;
    case 'dice-coin':
      return <Dices className={className} />;
    case 'flashcards':
      return <Layers className={className} />;
    case 'piano-synth':
      return <Music className={className} />;
    case 'stopwatch':
      return <Watch className={className} />;
    case 'markdown-lab':
      return <FileText className={className} />;
    case 'breathing':
      return <Wind className={className} />;
    case 'spin-wheel':
      return <Disc3 className={className} />;
    case 'web-games':
      return <Gamepad2 className={className} />;
    case 'beat-maker':
      return <Drum className={className} />;
    case 'pixel-art':
      return <Grid2X2 className={className} />;
    case 'reaction-test':
      return <Zap className={className} />;
    case 'water-tracker':
      return <Droplets className={className} />;
    case 'text-lab':
      return <Type className={className} />;
    case 'typing-test':
      return <Keyboard className={className} />;
    case 'morse-code':
      return <Radio className={className} />;
    case 'translator':
      return <Languages className={className} />;
    case 'calculator':
      return <Calculator className={className} />;
    case 'quiz':
      return <HelpCircle className={className} />;
  }
}

export function WebStoreDrawer({
  open,
  installedIds,
  onClose,
  onInstall,
  onUninstall,
  onOpenApp,
}: WebStoreDrawerProps) {
  const [category, setCategory] = useState<StoreCategory>('all');
  const [query, setQuery] = useState('');
  const [installingId, setInstallingId] = useState<StoreAppId | null>(null);
  const installTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (installTimerRef.current !== null) {
        window.clearTimeout(installTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const installedSet = useMemo(() => new Set(installedIds), [installedIds]);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STORE_APPS.filter((app) => {
      if (category === 'installed' && !installedSet.has(app.id)) return false;
      if (
        category !== 'all' &&
        category !== 'installed' &&
        app.category !== category
      ) {
        return false;
      }
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.tagline.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q)
      );
    });
  }, [category, query, installedSet]);

  if (!open) return null;

  const handleInstallClick = (id: StoreAppId) => {
    if (installingId || installedSet.has(id)) return;
    setInstallingId(id);
    if (installTimerRef.current !== null) {
      window.clearTimeout(installTimerRef.current);
    }
    installTimerRef.current = window.setTimeout(() => {
      onInstall(id);
      setInstallingId(null);
      installTimerRef.current = null;
    }, 420);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Web Store"
    >
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="silk-weave-in relative z-10 flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0D0F17] shadow-[0_28px_80px_-20px_rgba(0,0,0,0.95)]">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8A33D]/35 bg-[#E8A33D]/12 text-[#F5BE6B]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold leading-tight text-[#F8FAFC]">
                Web Store
              </h2>
              <p className="text-xs text-[#98A2B3]">
                {installedIds.length} installed · Install or remove apps anytime
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Web Store"
            className="cursor-pointer rounded-lg p-1.5 text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search + Category Filter Bar */}
        <div className="flex shrink-0 flex-col gap-3 border-b border-white/8 bg-[#11131A]/75 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search apps..."
              className="w-full rounded-lg border border-white/12 bg-[#090A0F] py-1.5 pr-3 pl-9 text-sm text-[#F8FAFC] placeholder-[#667085] transition-colors focus:border-[#E8A33D]/55 focus:outline-none"
            />
          </div>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`cursor-pointer shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#E8A33D] text-[#090A0F]'
                      : 'border border-white/10 bg-white/[0.03] text-[#CBD5E1] hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {cat.label}
                  {cat.id === 'installed' ? ` (${installedIds.length})` : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* App Catalog Grid */}
        <div className="silk-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {filteredApps.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Store className="mb-3 h-9 w-9 text-[#475467]" />
              <p className="font-display text-sm font-medium text-[#E8ECF2]">
                No matching apps found
              </p>
              <p className="mt-1 text-xs text-[#98A2B3]">
                Try a different search or switch categories.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredApps.map((app) => {
                const isInstalled = installedSet.has(app.id);
                const isInstalling = installingId === app.id;
                const style = ACCENT_STYLES[app.accent];

                return (
                  <div
                    key={app.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                      isInstalled
                        ? 'border-white/18 bg-[#141722]'
                        : 'border-white/10 bg-[#11131A] hover:border-white/20'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl border ${style.iconBg} ${style.iconText} ${style.ring}`}
                        >
                          {renderAppIcon(app.id)}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {app.badge && (
                            <span
                              className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${style.badge}`}
                            >
                              {app.badge}
                            </span>
                          )}
                          {isInstalled && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                              <Check className="h-3 w-3" />
                              Installed
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="mt-3 font-display text-base font-semibold text-[#F8FAFC]">
                        {app.name}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-[#CBD5E1]">
                        {app.tagline}
                      </p>
                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#98A2B3]">
                        {app.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/8 pt-3">
                      <span className="font-mono text-[11px] text-[#667085]">
                        v{app.version} · {app.sizeLabel}
                      </span>

                      {isInstalled ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenApp(app.id)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#E8A33D] px-3 py-1.5 text-xs font-semibold text-[#090A0F] transition-colors hover:bg-[#F5BE6B]"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onUninstall(app.id)}
                            title={`Uninstall ${app.name}`}
                            aria-label={`Uninstall ${app.name}`}
                            className="cursor-pointer rounded-lg border border-white/12 bg-white/[0.04] p-1.5 text-[#98A2B3] transition-colors hover:border-[#FF3B5C]/50 hover:bg-[#FF2D55]/15 hover:text-[#FF859C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isInstalling}
                          onClick={() => handleInstallClick(app.id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#E8A33D]/55 hover:bg-[#E8A33D]/18 hover:text-[#F5BE6B] disabled:cursor-wait disabled:opacity-75"
                        >
                          {isInstalling ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Installing...
                            </>
                          ) : (
                            <>
                              <Download className="h-3.5 w-3.5" />
                              Install
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
