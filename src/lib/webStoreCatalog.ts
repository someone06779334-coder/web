export type StoreAppId =
  | 'web-chat'
  | '3d-view'
  | 'silk-notes'
  | 'sound-studio'
  | 'palette-lab'
  | 'focus-timer'
  | 'sketch-pad'
  | 'todo-list'
  | 'habit-tracker'
  | 'unit-converter'
  | 'password-gen'
  | 'dice-coin'
  | 'flashcards'
  | 'piano-synth'
  | 'stopwatch'
  | 'markdown-lab'
  | 'breathing'
  | 'spin-wheel'
  | 'web-games'
  | 'beat-maker'
  | 'pixel-art'
  | 'reaction-test'
  | 'water-tracker'
  | 'typing-test'
  | 'text-lab'
  | 'morse-code'
  | 'translator'
  | 'calculator'
  | 'quiz';

export type StoreCategory = 'all' | 'installed' | 'communication' | 'creative' | 'productivity' | 'tools';

export interface StoreAppMeta {
  id: StoreAppId;
  name: string;
  tagline: string;
  description: string;
  category: Exclude<StoreCategory, 'all' | 'installed'>;
  version: string;
  sizeLabel: string;
  accent: 'crimson' | 'gold' | 'cyan' | 'emerald' | 'violet';
  featured?: boolean;
  defaultInstalled?: boolean;
  badge?: string;
}

export const WEB_STORE_STORAGE_KEY = 'web_store_installed_apps_v1';

export const STORE_APPS: StoreAppMeta[] = [
  {
    id: '3d-view',
    name: '3D View',
    tagline: 'Search & view any 3D model live',
    description:
      'Search anything to generate and inspect it in 3D, or explore built-in models—Widow Mech, Celestial Orrery, and Obsidian Prism—with studio lighting and camera presets.',
    category: 'creative',
    version: '2.5',
    sizeLabel: '1.8 MB',
    accent: 'cyan',
    featured: true,
    badge: '3D',
  },
  {
    id: 'web-chat',
    name: 'Web chat',
    tagline: 'Instant messaging by unique 6-digit UID',
    description:
      'No sign-in required. Every user gets a unique 6-digit UID code—share yours or enter a friend’s UID to chat live in real time.',
    category: 'communication',
    version: '3.0',
    sizeLabel: '820 KB',
    accent: 'crimson',
    featured: true,
    defaultInstalled: true,
    badge: 'Live',
  },
  {
    id: 'sketch-pad',
    name: 'Sketch Pad',
    tagline: 'Pro drawing studio with glow, shapes & symmetry',
    description:
      'Draw with brush, neon glow, spray, shapes, fill bucket, eyedropper, text, mirror symmetry, grid guides, undo/redo, image import, auto-save, and PNG export.',
    category: 'creative',
    version: '2.0',
    sizeLabel: '640 KB',
    accent: 'cyan',
    featured: true,
    badge: 'Pro',
  },
  {
    id: 'silk-notes',
    name: 'Silk Notes',
    tagline: 'Pinned scratchpad & quick Markdown notes',
    description:
      'Capture ideas, snippets, and reminders in a fast distraction-free note board that saves locally right in your browser.',
    category: 'productivity',
    version: '1.4',
    sizeLabel: '340 KB',
    accent: 'gold',
    featured: true,
  },
  {
    id: 'todo-list',
    name: 'Task Board',
    tagline: 'Prioritized daily to-do checklist',
    description:
      'Organize tasks with Low, Medium, and High priority tags, filter active vs. completed items, and save everything automatically.',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '310 KB',
    accent: 'gold',
    badge: 'New',
  },
  {
    id: 'habit-tracker',
    name: 'Habit Tracker',
    tagline: '7-day streaks & daily progress rings',
    description:
      'Build consistent routines by tracking your daily habits across a clean 7-day grid with instant streak counts and progress.',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '280 KB',
    accent: 'emerald',
    badge: 'New',
  },
  {
    id: 'sound-studio',
    name: 'Sound Studio',
    tagline: 'Procedural rain, wind, fire & space mixer',
    description:
      'Blend cozy ambient focus sounds synthesized directly with Web Audio—no streaming, zero lag, and full individual volume mixing.',
    category: 'creative',
    version: '1.2',
    sizeLabel: '410 KB',
    accent: 'violet',
  },
  {
    id: 'focus-timer',
    name: 'Focus Timer',
    tagline: 'Visual Pomodoro & deep-work sessions',
    description:
      'Stay locked in with a clean circular focus and break timer, session tracking, and soft chime alerts when each sprint completes.',
    category: 'productivity',
    version: '1.3',
    sizeLabel: '260 KB',
    accent: 'emerald',
  },
  {
    id: 'palette-lab',
    name: 'Palette Lab',
    tagline: 'Color harmony & gradient generator',
    description:
      'Generate balanced color palettes and copy-ready CSS gradients from any base color with one-click hex copying.',
    category: 'creative',
    version: '1.1',
    sizeLabel: '290 KB',
    accent: 'cyan',
  },
  {
    id: 'dice-coin',
    name: 'Dice & Coin',
    tagline: 'Multi-dice roller, coin flip & picker',
    description:
      'Roll D4 to D20 dice (up to 4 at once), flip a coin, or pick Yes/No/Maybe instantly for games and quick decisions.',
    category: 'creative',
    version: '1.0',
    sizeLabel: '240 KB',
    accent: 'violet',
    badge: 'New',
  },
  {
    id: 'unit-converter',
    name: 'Unit Converter',
    tagline: 'Length, weight, temp, speed & data',
    description:
      'Convert everyday and tech measurements instantly with swap, live precision output, and one-click copy.',
    category: 'tools',
    version: '1.0',
    sizeLabel: '220 KB',
    accent: 'cyan',
    badge: 'New',
  },
  {
    id: 'password-gen',
    name: 'Password Gen',
    tagline: 'Strong random password generator',
    description:
      'Create cryptographically strong passwords with custom length, character toggles, live strength bar, and one-click copy.',
    category: 'tools',
    version: '1.0',
    sizeLabel: '190 KB',
    accent: 'crimson',
  },
  {
    id: 'piano-synth',
    name: 'Mini Synth',
    tagline: 'Playable 2-octave Web Audio keyboard',
    description:
      'Play melodies with mouse, touch, or computer keys using Sine, Triangle, Saw, and Square oscillators with octave shift and quick note recording.',
    category: 'creative',
    version: '1.0',
    sizeLabel: '390 KB',
    accent: 'violet',
    badge: 'New',
  },
  {
    id: 'breathing',
    name: 'Breathe',
    tagline: 'Guided calm breathing animations',
    description:
      'Unwind with Box (4-4-4-4), 4-7-8 Sleep, and Energy breathing patterns guided by an animated visual pacing orb.',
    category: 'creative',
    version: '1.0',
    sizeLabel: '180 KB',
    accent: 'cyan',
    badge: 'New',
  },
  {
    id: 'flashcards',
    name: 'Flashcards',
    tagline: 'Flip-card study decks saved locally',
    description:
      'Create custom Q&A flashcards, flip cards to test yourself, shuffle your deck, and track mastered cards.',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '300 KB',
    accent: 'gold',
    badge: 'New',
  },
  {
    id: 'markdown-lab',
    name: 'Markdown Lab',
    tagline: 'Live split-pane Markdown editor & preview',
    description:
      'Write clean Markdown with instant live preview, word count, read-time stats, templates, and one-click copy.',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '350 KB',
    accent: 'emerald',
    badge: 'New',
  },
  {
    id: 'stopwatch',
    name: 'Stopwatch',
    tagline: 'Millisecond timer with lap splits',
    description:
      'Track laps with millisecond precision, highlight your fastest and slowest splits, or switch to a quick countdown.',
    category: 'tools',
    version: '1.0',
    sizeLabel: '200 KB',
    accent: 'cyan',
    badge: 'New',
  },
  {
    id: 'spin-wheel',
    name: 'Spin Wheel',
    tagline: 'Custom decision wheel with sound & presets',
    description:
      'Add your own choices, load quick presets (Food, Movies, Activities), and spin a smooth animated wheel with realistic click sounds and winner history.',
    category: 'creative',
    version: '1.0',
    sizeLabel: '260 KB',
    accent: 'gold',
    badge: 'New',
  },
  {
    id: 'web-games',
    name: 'Web Games',
    tagline: 'Arcade classics & quick mini-games',
    description:
      'Launch Web’s built-in arcade hub with Snake, Chess, Tic-Tac-Toe, Tetris, Flappy Spider, and more.',
    category: 'tools',
    version: '4.0',
    sizeLabel: '1.2 MB',
    accent: 'crimson',
  },
  {
    id: 'beat-maker',
    name: 'Beat Maker',
    tagline: '16-step drum machine & beat sequencer',
    description:
      'Tap glowing pads to build rhythms with Kick, Snare, Hi-Hat, Clap, Tom, and Rim drums, live BPM slider, and House, Trap, Lo-Fi, and Rock presets.',
    category: 'creative',
    version: '1.0',
    sizeLabel: '420 KB',
    accent: 'crimson',
    badge: 'New',
  },
  {
    id: 'pixel-art',
    name: 'Pixel Art',
    tagline: '16×16 retro sprite editor & PNG export',
    description:
      'Paint pixel art sprites with custom colors, eraser, mirror mode, optional grid, auto-save, and crisp scaled PNG export.',
    category: 'creative',
    version: '1.0',
    sizeLabel: '330 KB',
    accent: 'cyan',
    badge: 'New',
  },
  {
    id: 'reaction-test',
    name: 'Reaction Test',
    tagline: 'Test your reflex speed in milliseconds',
    description:
      'Tap the moment the screen flashes green. Tracks your best reflex time, recent runs, average score, and reflex rank.',
    category: 'creative',
    version: '1.0',
    sizeLabel: '180 KB',
    accent: 'crimson',
    badge: 'New',
  },
  {
    id: 'water-tracker',
    name: 'Water Tracker',
    tagline: 'Daily hydration ring & quick-log cups',
    description:
      'Log glasses of water with one tap toward your custom daily goal, complete with a glowing progress ring saved locally.',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '210 KB',
    accent: 'cyan',
    badge: 'New',
  },
  {
    id: 'text-lab',
    name: 'Text Lab',
    tagline: 'Word stats & instant case/text tools',
    description:
      'Inspect word, character, sentence, and read-time stats while transforming text to UPPER, lower, Title Case, reversed, or deduplicated.',
    category: 'productivity',
    version: '1.0',
    sizeLabel: '200 KB',
    accent: 'emerald',
    badge: 'New',
  },
  {
    id: 'typing-test',
    name: 'Typing Speed',
    tagline: 'Live WPM & accuracy typing trainer',
    description:
      'Race through curated sentences with real-time green/red character feedback, live WPM, accuracy %, and personal best tracking.',
    category: 'tools',
    version: '1.0',
    sizeLabel: '240 KB',
    accent: 'gold',
    badge: 'New',
  },
  {
    id: 'morse-code',
    name: 'Morse Lab',
    tagline: 'Text ↔ Morse translator with audio lamp',
    description:
      'Convert text to Morse code and back instantly, then play authentic dot-dash Web Audio tones alongside a flashing signal lamp.',
    category: 'tools',
    version: '1.0',
    sizeLabel: '220 KB',
    accent: 'violet',
    badge: 'New',
  },
  {
    id: 'translator',
    name: 'Translator',
    tagline: 'Fast multi-language text translation',
    description:
      'Translate phrases across languages instantly in an overlay panel without leaving your thread.',
    category: 'tools',
    version: '1.6',
    sizeLabel: '460 KB',
    accent: 'emerald',
  },
  {
    id: 'calculator',
    name: 'Calculator',
    tagline: 'Scientific & quick expression math',
    description:
      'Crunch numbers, percentages, powers, and expressions in a sleek obsidian calculator panel.',
    category: 'tools',
    version: '1.5',
    sizeLabel: '210 KB',
    accent: 'gold',
  },
  {
    id: 'quiz',
    name: 'Quiz Arena',
    tagline: 'Timed trivia challenges & score tracking',
    description:
      'Test your knowledge across subjects with instant scoring and improvement coaching.',
    category: 'tools',
    version: '1.8',
    sizeLabel: '390 KB',
    accent: 'violet',
  },
];

export const DEFAULT_INSTALLED_IDS: StoreAppId[] = STORE_APPS.filter(
  (app) => app.defaultInstalled
).map((app) => app.id);

export function loadInstalledStoreApps(): StoreAppId[] {
  try {
    const raw = localStorage.getItem(WEB_STORE_STORAGE_KEY);
    if (!raw) return DEFAULT_INSTALLED_IDS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_INSTALLED_IDS;
    const validIds = new Set(STORE_APPS.map((a) => a.id));
    return parsed.filter((id): id is StoreAppId => typeof id === 'string' && validIds.has(id as StoreAppId));
  } catch {
    return DEFAULT_INSTALLED_IDS;
  }
}

export function saveInstalledStoreApps(ids: StoreAppId[]): void {
  try {
    localStorage.setItem(WEB_STORE_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}
