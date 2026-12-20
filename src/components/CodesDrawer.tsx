import { X, Code2, Languages, Gamepad2, Map as MapIcon, EyeOff, Eye, Keyboard, Calculator, BookOpen, Sparkles, UserPen, KeyRound } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface CodeEntry {
  code: string;
  alias?: string;
  description: string;
  icon: ReactNode;
  runText: string;
}

const CODES: CodeEntry[] = [
  {
    code: 'translate',
    description:
      'Opens the Translator with 33 Indian languages (all 22 official + 11 regional) and 23 world languages, auto-detect, swap, live translation, and copy.',
    icon: <Languages className="h-4 w-4 text-[#F5BE6B]" />,
    runText: 'translate',
  },
  {
    code: 'web games',
    alias: 'web game',
    description:
      'Opens the Web Games arcade with 13 games: Draw vs Web (free-draw guessing with scribble check & +25s before drawing), Carrom Board (vs Bot or Friend), Puzzle (Spider, Tiger, Rocket & Castle image puzzles + upload your own photo), Snake & Ladder (vs Bot or Friend), Plinko, Chess, Coin Flip, Silk Catch, Silk Snake, Web Whack, Spider Match, Orb Memory, and Tic-Tac-Toe.',
    icon: <Gamepad2 className="h-4 w-4 text-[#F5BE6B]" />,
    runText: 'web games',
  },
  {
    code: 'map',
    alias: 'world map',
    description:
      'Opens the Spider World Map. Type any place or country, watch the spider spin a web and crawl there (sized to the country), zoom with your scroll wheel, see live temperature, clear location, key highlights, and emergency/helpline numbers.',
    icon: <MapIcon className="h-4 w-4 text-[#F5BE6B]" />,
    runText: 'map',
  },
  {
    code: '/ccl',
    description:
      'Opens the Black & Gold Calculator with live preview, percentages, copy result, and keyboard support.',
    icon: <Calculator className="h-4 w-4 text-[#F5C451]" />,
    runText: '/ccl',
  },
  {
    code: '/quiz',
    description:
      'Opens the timed Quiz with 6 subjects (English Grammar, Hindi, Maths, Science, Superhero, Cartoons), Easy/Medium/Hard difficulty (5, 8, or 10 questions), and color-coded Red (BAD!), Yellow (MID :D), or Green (GOOD!!!) results.',
    icon: <BookOpen className="h-4 w-4 text-[#F5BE6B]" />,
    runText: '/quiz',
  },
  {
    code: 'IMPROVE QUIZ [SUBJECT] AND [SCORE]',
    description:
      'When you score BAD! or MID :D, write this command (for example: IMPROVE QUIZ Science AND 2/5) to get weak-area tips, 3 quick practice questions with answers, and a 5-minute plan to boost your score.',
    icon: <Sparkles className="h-4 w-4 text-[#34D399]" />,
    runText: 'IMPROVE QUIZ Science AND 2/5',
  },
  {
    code: 'hat ne',
    description:
      'Makes the roaming red-and-black spider disappear in a burst of red smoke with a "PUFF!" chat bubble. It stays hidden until you bring it back.',
    icon: <EyeOff className="h-4 w-4 text-[#FF6B85]" />,
    runText: 'hat ne',
  },
  {
    code: 'avi ja',
    description:
      'Brings the roaming spider back onto the screen in a burst of red smoke with a "PUFF!" chat bubble.',
    icon: <Eye className="h-4 w-4 text-[#FF6B85]" />,
    runText: 'avi ja',
  },
  {
    code: '/res name',
    description:
      'Takes you back to the "Who is Webbing ?" page so you can pick a new unique Web chat name.',
    icon: <UserPen className="h-4 w-4 text-[#FF6B85]" />,
    runText: '/res name',
  },
  {
    code: '/res pass',
    description:
      'Opens the Reset Password page where you enter your current password, new password, and revise password.',
    icon: <KeyRound className="h-4 w-4 text-[#FF6B85]" />,
    runText: '/res pass',
  },
];

interface CodesDrawerProps {
  open: boolean;
  onClose: () => void;
  onTryCode: (code: string) => void;
}

export function CodesDrawer({ open, onClose, onTryCode }: CodesDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Web Codes Reference"
    >
      {/* Dimmed backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <aside className="silk-weave-in relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#FF3B5C]/30 bg-[#0D0F17]/98 shadow-[-20px_0_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <Code2 className="h-4 w-4 text-[#F5BE6B]" />
            <h2 className="font-display text-base font-semibold tracking-tight text-[#F8FAFC]">
              All Codes
            </h2>
            <span className="text-xs text-[#8D97A8]">· {CODES.length} codes</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
            aria-label="Close Codes"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="border-b border-white/8 px-5 py-2.5 text-xs text-[#98A2B3]">
          Type any code in the chat box (case doesn&apos;t matter) or tap <strong className="text-[#F5BE6B]">Try</strong> to trigger it right away.
        </p>

        <div className="silk-scroll flex-1 overflow-y-auto px-4 py-3">
          <ul className="space-y-2.5">
            {CODES.map((entry) => (
              <li
                key={entry.code}
                className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#131622]/90 p-3.5 transition-colors hover:border-[#E8A33D]/35"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0B0D14]">
                  {entry.icon}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <code className="rounded-md border border-[#FACC15]/50 bg-[#1B1910] px-2 py-0.5 font-mono text-xs font-semibold text-[#FEF08A]">
                        {entry.code}
                      </code>
                      {entry.alias && (
                        <span className="text-[11px] text-[#7E8799]">
                          or <code className="font-mono text-[#A3AEBF]">{entry.alias}</code>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onTryCode(entry.runText);
                        onClose();
                      }}
                      className="cursor-pointer whitespace-nowrap shrink-0 rounded-md border border-[#FF3B5C]/45 bg-[#200E15] px-2.5 py-1 text-[11px] font-medium text-[#FF99AD] transition-colors hover:border-[#FF3B5C] hover:bg-[#FF2D55] hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C]"
                    >
                      Try
                    </button>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    {entry.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          {/* Keyboard shortcut */}
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/8 bg-[#0B0D14]/80 px-3.5 py-3">
            <Keyboard className="h-4 w-4 shrink-0 text-[#98A2B3]" />
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#98A2B3]">
              <code className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-[#E8ECF2]">
                Ctrl+K
              </code>
              <span>/</span>
              <code className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-[#E8ECF2]">
                Cmd+K
              </code>
              <span>Starts a new chat</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
