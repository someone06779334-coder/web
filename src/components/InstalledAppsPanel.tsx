import {
  ArrowLeftRight,
  Box,
  Calculator,
  CalendarCheck2,
  CheckSquare,
  Dices,
  Disc3,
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
  LayoutGrid,
  MessageCircle,
  Music,
  Palette,
  PenTool,
  Play,
  Radio,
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
import { STORE_APPS, type StoreAppId, type StoreAppMeta } from '../lib/webStoreCatalog.ts';

interface InstalledAppsPanelProps {
  installedIds: StoreAppId[];
  onOpenApp: (id: StoreAppId) => void;
  onDeleteApp: (id: StoreAppId) => void;
  onOpenStore: () => void;
  onClose: () => void;
}

const ACCENT_ICON_STYLES: Record<StoreAppMeta['accent'], string> = {
  cyan: 'border-cyan-400/30 bg-cyan-500/15 text-cyan-300',
  crimson: 'border-[#FF3B5C]/30 bg-[#FF2D55]/15 text-[#FF6B86]',
  gold: 'border-[#E8A33D]/30 bg-[#E8A33D]/15 text-[#F5BE6B]',
  emerald: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300',
  violet: 'border-violet-400/30 bg-violet-500/15 text-violet-300',
};

function AppIcon({ id }: { id: StoreAppId }) {
  const cls = 'h-4 w-4';
  switch (id) {
    case '3d-view':
      return <Box className={cls} />;
    case 'web-chat':
      return <MessageCircle className={cls} />;
    case 'silk-notes':
      return <StickyNote className={cls} />;
    case 'sound-studio':
      return <Volume2 className={cls} />;
    case 'focus-timer':
      return <Timer className={cls} />;
    case 'palette-lab':
      return <Palette className={cls} />;
    case 'sketch-pad':
      return <PenTool className={cls} />;
    case 'todo-list':
      return <CheckSquare className={cls} />;
    case 'habit-tracker':
      return <CalendarCheck2 className={cls} />;
    case 'unit-converter':
      return <ArrowLeftRight className={cls} />;
    case 'password-gen':
      return <KeyRound className={cls} />;
    case 'dice-coin':
      return <Dices className={cls} />;
    case 'flashcards':
      return <Layers className={cls} />;
    case 'piano-synth':
      return <Music className={cls} />;
    case 'stopwatch':
      return <Watch className={cls} />;
    case 'markdown-lab':
      return <FileText className={cls} />;
    case 'breathing':
      return <Wind className={cls} />;
    case 'spin-wheel':
      return <Disc3 className={cls} />;
    case 'web-games':
      return <Gamepad2 className={cls} />;
    case 'beat-maker':
      return <Drum className={cls} />;
    case 'pixel-art':
      return <Grid2X2 className={cls} />;
    case 'reaction-test':
      return <Zap className={cls} />;
    case 'water-tracker':
      return <Droplets className={cls} />;
    case 'text-lab':
      return <Type className={cls} />;
    case 'typing-test':
      return <Keyboard className={cls} />;
    case 'morse-code':
      return <Radio className={cls} />;
    case 'translator':
      return <Languages className={cls} />;
    case 'calculator':
      return <Calculator className={cls} />;
    case 'quiz':
      return <HelpCircle className={cls} />;
  }
}

export function InstalledAppsPanel({
  installedIds,
  onOpenApp,
  onDeleteApp,
  onOpenStore,
  onClose,
}: InstalledAppsPanelProps) {
  const installedSet = new Set(installedIds);
  const apps = STORE_APPS.filter((a) => installedSet.has(a.id));

  return (
    <section
      className="silk-weave-in mb-3 overflow-hidden rounded-2xl border border-white/12 bg-[#10121B]/95 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.88)] backdrop-blur-md"
      aria-label="Installed Apps"
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E8A33D]/35 bg-[#E8A33D]/15 text-[#F5BE6B]">
            <LayoutGrid className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold leading-tight text-[#F8FAFC]">
              Installed Apps
            </h3>
            <p className="text-[11px] text-[#98A2B3]">
              {apps.length} app{apps.length === 1 ? '' : 's'} ready to launch
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenStore}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#E8A33D]/45 hover:text-[#F5BE6B]"
          >
            <Store className="h-3.5 w-3.5" />
            Web Store
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Installed Apps"
            className="cursor-pointer rounded-lg p-1 text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="p-3.5">
        {apps.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
            <Store className="h-8 w-8 text-[#475467]" />
            <div>
              <p className="text-sm font-medium text-[#E8ECF2]">No apps installed yet</p>
              <p className="mt-0.5 text-xs text-[#98A2B3]">
                Visit the Web Store to install 3D View, Web chat, and more.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenStore}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#E8A33D] px-4 py-2 text-xs font-semibold text-[#090A0F] hover:bg-[#F5BE6B]"
            >
              <Store className="h-3.5 w-3.5" />
              Open Web Store
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {apps.map((app) => (
              <div
                key={app.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141722]/90 px-3 py-2.5 transition-colors hover:border-white/20"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${ACCENT_ICON_STYLES[app.accent]}`}
                  >
                    <AppIcon id={app.id} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-[#F8FAFC]">
                      {app.name}
                    </p>
                    <p className="truncate text-[11px] text-[#98A2B3]">{app.tagline}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenApp(app.id)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#E8A33D] px-3 py-1.5 text-xs font-semibold text-[#090A0F] transition-colors hover:bg-[#F5BE6B]"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteApp(app.id)}
                    title={`Delete ${app.name}`}
                    aria-label={`Delete ${app.name}`}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#FF3B5C]/55 hover:bg-[#FF2D55]/18 hover:text-[#FF99AD]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
