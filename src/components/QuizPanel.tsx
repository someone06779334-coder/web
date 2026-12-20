import { useCallback, useEffect, useState } from 'react';
import {
  X,
  Clock,
  ChevronDown,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { WebWeavingLoader } from './WebWeavingLoader.tsx';

type Difficulty = 'easy' | 'medium' | 'hard';
type Phase = 'setup' | 'loading' | 'active' | 'result';

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const SUBJECTS = [
  'English Grammar',
  'Hindi',
  'Maths',
  'Science',
  'Superhero',
  'Cartoons',
];

const DIFFICULTY_META: Record<
  Difficulty,
  { label: string; questions: number; minutes: number }
> = {
  easy: { label: 'EASY', questions: 5, minutes: 5 },
  medium: { label: 'MEDIUM', questions: 8, minutes: 7 },
  hard: { label: 'HARD', questions: 10, minutes: 10 },
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function CornerWebDecor() {
  return (
    <svg
      viewBox="0 0 180 180"
      className="pointer-events-none absolute top-0 right-0 h-36 w-36 opacity-45 sm:h-44 sm:w-44"
      aria-hidden="true"
    >
      <g stroke="#94A3B8" strokeWidth="1.2" fill="none" strokeLinecap="round">
        {/* Radial spokes */}
        <line x1="180" y1="0" x2="10" y2="28" />
        <line x1="180" y1="0" x2="30" y2="85" />
        <line x1="180" y1="0" x2="78" y2="132" />
        <line x1="180" y1="0" x2="132" y2="162" />
        <line x1="180" y1="0" x2="168" y2="176" />
        {/* Catenary silk arcs */}
        <path d="M 128 8 Q 134 26 122 36 Q 138 42 146 54 Q 158 52 164 62 Q 170 60 176 66" />
        <path d="M 86 15 Q 98 48 80 62 Q 108 72 118 96 Q 138 92 146 112 Q 158 110 172 122" />
        <path d="M 40 23 Q 58 66 36 86 Q 74 100 88 130 Q 116 126 128 152 Q 146 148 166 164" />
      </g>
    </svg>
  );
}

interface QuizPanelProps {
  onClose: () => void;
  onImproveScore: (subject: string, scoreLabel: string) => void;
}

export function QuizPanel({ onClose, onImproveScore }: QuizPanelProps) {
  const [phase, setPhase] = useState<Phase>('setup');
  const [subject, setSubject] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [timeLeft, setTimeLeft] = useState(300);
  const [error, setError] = useState('');
  const [showReview, setShowReview] = useState(false);

  const meta = DIFFICULTY_META[difficulty];

  const handleSubmitQuiz = useCallback(() => {
    setPhase('result');
  }, []);

  // Countdown timer during active quiz
  useEffect(() => {
    if (phase !== 'active') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Auto-submit when timer expires
  useEffect(() => {
    if (phase === 'active' && timeLeft === 0) {
      handleSubmitQuiz();
    }
  }, [phase, timeLeft, handleSubmitQuiz]);

  const startQuiz = async () => {
    if (!subject) {
      setError('Please select a subject first.');
      return;
    }
    setError('');
    setAnswers({});
    setShowReview(false);
    setPhase('loading');

    try {
      const res = await fetch('/api/quiz-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, difficulty }),
      });

      const data = (await res.json()) as {
        questions?: QuizQuestion[];
        error?: string;
      };

      if (!res.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error(data.error || 'Could not start the quiz. Please try again.');
      }

      setQuestions(data.questions);
      setTimeLeft(meta.minutes * 60);
      setPhase('active');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quiz.');
      setPhase('setup');
    }
  };

  const resetToSetup = () => {
    setPhase('setup');
    setQuestions([]);
    setAnswers({});
    setError('');
    setShowReview(false);
  };

  const correctCount = questions.reduce(
    (sum, q, idx) => sum + (answers[idx] === q.correctIndex ? 1 : 0),
    0
  );
  const totalCount = questions.length;
  const ratio = totalCount > 0 ? correctCount / totalCount : 0;
  const tier: 'bad' | 'mid' | 'good' =
    ratio <= 0.4 ? 'bad' : ratio <= 0.7 ? 'mid' : 'good';
  const scoreLabel = `${correctCount}/${totalCount}`;
  const answeredCount = Object.keys(answers).length;

  return (
    <section
      aria-label="Web Quiz"
      className="silk-weave-in relative mb-3 w-full overflow-hidden rounded-2xl border border-[#E8A33D]/40 bg-[#0D0F18]/96 shadow-[0_24px_64px_-22px_rgba(0,0,0,0.9),0_0_26px_-10px_rgba(232,163,61,0.28)] backdrop-blur-md"
    >
      {/* Top header bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <BookOpen className="h-4 w-4 text-[#F5BE6B]" />
            <span className="font-display text-sm font-semibold tracking-tight text-[#F8FAFC]">
              /Quiz
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#F5BE6B]">
            <Clock className="h-3.5 w-3.5" />
            <span>
              TIMER:{' '}
              {phase === 'active'
                ? formatClock(timeLeft)
                : `${meta.minutes} MINS`}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {phase === 'active' && (
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#CBD5E1]">
              {subject} · {meta.label}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
            aria-label="Close Quiz"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* PANEL 1 & 2: Setup — Select Subject + Difficulty (EASY / MEDIUM / HARD) */}
      {phase === 'setup' && (
        <div className="relative p-5">
          <CornerWebDecor />

          <div className="relative z-10 space-y-5">
            {/* Difficulty row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-base font-semibold text-[#F8FAFC]">
                  Choose Difficulty
                </p>
                <p className="text-xs text-[#98A2B3]">
                  More the difficulty, more the questions ({meta.questions} questions · {meta.minutes} mins)
                </p>
              </div>

              <div className="flex items-center gap-1 rounded-xl border border-white/12 bg-[#090B11] p-1">
                {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => {
                  const active = difficulty === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setDifficulty(level)}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                        active
                          ? level === 'easy'
                            ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50'
                            : level === 'medium'
                              ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50'
                              : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/50'
                          : 'text-[#8D97A8] hover:text-white'
                      }`}
                    >
                      {DIFFICULTY_META[level].label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subject dropdown matching sketch */}
            <div className="max-w-sm">
              <label
                htmlFor="quiz-subject-select"
                className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
              >
                Quiz: select subject
              </label>
              <div className="relative">
                <select
                  id="quiz-subject-select"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full cursor-pointer appearance-none rounded-xl border-2 border-sky-400/65 bg-[#121622] px-3.5 py-2.5 pr-10 text-sm font-medium text-[#F8FAFC] outline-none transition-colors focus:border-sky-300"
                >
                  <option value="" className="bg-[#0F131E] text-[#98A2B3]">
                    select subject
                  </option>
                  {SUBJECTS.map((subj) => (
                    <option key={subj} value={subj} className="bg-[#0F131E] text-[#F8FAFC]">
                      {subj}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-sky-300" />
              </div>
            </div>

            {/* Quick subject chips too for effortless one-tap selection */}
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((subj) => {
                const active = subject === subj;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => {
                      setSubject(subj);
                      if (error) setError('');
                    }}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                      active
                        ? 'border-[#FACC15] bg-[#1F1C10] font-semibold text-[#FEF08A]'
                        : 'border-white/10 bg-[#12151F] text-[#A3AEBF] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="flex items-center gap-1.5 rounded-lg border border-[#FF3B5C]/45 bg-[#1B0B11] px-3 py-2 text-xs text-[#FCA5A5]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void startQuiz()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#FACC15]/80 bg-[#FACC15] px-5 py-2 text-sm font-semibold text-[#0B0C12] transition-colors hover:bg-[#FDE047]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Start Quiz</span>
            </button>
          </div>
        </div>
      )}

      {/* Loading state */}
      {phase === 'loading' && (
        <div className="relative flex min-h-[220px] flex-col items-center justify-center px-6 py-10">
          <CornerWebDecor />
          <WebWeavingLoader
            label={`Preparing ${meta.questions} ${subject} questions (${meta.label})…`}
            size={68}
          />
        </div>
      )}

      {/* PANEL 3: Active Quiz with corner spider web + numbered Q.1..Q.N */}
      {phase === 'active' && (
        <div className="relative">
          <CornerWebDecor />

          <div className="silk-scroll relative z-10 max-h-[52vh] space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
            {questions.map((q, qIdx) => {
              const selected = answers[qIdx];
              return (
                <div
                  key={qIdx}
                  className="rounded-xl border border-white/10 bg-[#121521]/92 p-3.5"
                >
                  <p className="text-sm font-medium leading-snug text-[#F8FAFC]">
                    <span className="mr-1.5 font-mono font-bold text-[#F5BE6B]">
                      Q.{qIdx + 1}
                    </span>
                    {q.question}
                  </p>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = selected === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                          }
                          className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs leading-snug transition-colors ${
                            isPicked
                              ? 'border-[#FACC15] bg-[#221E0F] font-medium text-[#FEF08A]'
                              : 'border-white/10 bg-[#0A0C12] text-[#CBD5E1] hover:border-white/30 hover:text-white'
                          }`}
                        >
                          <span className="font-mono font-bold text-[#F5BE6B]">
                            {OPTION_LETTERS[optIdx]}:
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0A0C12]/85 px-4 py-3 sm:px-5">
            <span className="font-mono text-xs text-[#98A2B3] tabular-nums">
              Answered: <strong className="text-[#F8FAFC]">{answeredCount}/{totalCount}</strong>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetToSetup}
                className="cursor-pointer rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#98A2B3] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitQuiz}
                className="cursor-pointer rounded-xl border border-[#FF3B5C]/70 bg-[#FF2D55] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF3B5C]"
              >
                Submit Quiz ({answeredCount}/{totalCount})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PANEL 4: Red (BAD!), Yellow (MID :D), or Green (GOOD!!!) result card matching sketch */}
      {phase === 'result' && (
        <div className="p-4 sm:p-5">
          <div
            className={`rounded-2xl border-2 px-5 py-6 text-center shadow-lg ${
              tier === 'bad'
                ? 'border-red-400 bg-red-600/92 text-white shadow-[0_0_32px_-10px_rgba(239,68,68,0.65)]'
                : tier === 'mid'
                  ? 'border-yellow-300 bg-yellow-400/95 text-[#111827] shadow-[0_0_32px_-10px_rgba(250,204,21,0.65)]'
                  : 'border-emerald-300 bg-emerald-600/95 text-white shadow-[0_0_32px_-10px_rgba(16,185,129,0.65)]'
            }`}
          >
            <p className="font-mono text-2xl font-bold tabular-nums">
              {scoreLabel}
            </p>
            <h3 className="mt-1 font-display text-4xl font-extrabold tracking-tight">
              {tier === 'bad'
                ? 'BAD!'
                : tier === 'mid'
                  ? 'MID :D'
                  : 'GOOD!!!'}
            </h3>

            {tier !== 'good' ? (
              <>
                <p className="mt-2 font-display text-lg font-bold tracking-wide uppercase">
                  COULD DO BETTER
                </p>
                <p className="mt-1.5 font-mono text-xs font-semibold opacity-95">
                  WRITE: IMPROVE QUIZ {subject.toUpperCase()} AND {scoreLabel}
                </p>

                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onImproveScore(subject, scoreLabel)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow transition-transform active:scale-95 ${
                      tier === 'bad'
                        ? 'bg-white text-red-700 hover:bg-red-50'
                        : 'bg-[#111827] text-yellow-300 hover:bg-[#1F2937]'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Improve My Score</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetToSetup}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                      tier === 'bad'
                        ? 'border-white/55 text-white hover:bg-white/15'
                        : 'border-[#111827]/40 text-[#111827] hover:bg-black/10'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>New Quiz</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm font-medium text-emerald-50">
                  Awesome work on {subject} ({meta.label})!
                </p>
                <button
                  type="button"
                  onClick={resetToSetup}
                  className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-emerald-800 shadow transition-colors hover:bg-emerald-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Try Another Quiz</span>
                </button>
              </>
            )}
          </div>

          {/* Toggleable answer review */}
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setShowReview((r) => !r)}
              className="cursor-pointer text-xs font-medium text-[#F5BE6B] hover:underline"
            >
              {showReview ? 'Hide Answer Review' : 'Show Answer Review'}
            </button>
          </div>

          {showReview && (
            <div className="silk-scroll mt-3 max-h-[34vh] space-y-2.5 overflow-y-auto pr-1">
              {questions.map((q, qIdx) => {
                const picked = answers[qIdx];
                const isRight = picked === q.correctIndex;
                return (
                  <div
                    key={qIdx}
                    className={`rounded-xl border p-3 text-xs ${
                      isRight
                        ? 'border-emerald-500/35 bg-emerald-950/35'
                        : 'border-rose-500/35 bg-rose-950/35'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {isRight ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[#F8FAFC]">
                          Q.{qIdx + 1} {q.question}
                        </p>
                        <p className="mt-1 text-[#CBD5E1]">
                          Correct:{' '}
                          <strong className="text-emerald-300">
                            {OPTION_LETTERS[q.correctIndex]}: {q.options[q.correctIndex]}
                          </strong>
                          {!isRight && picked !== undefined && (
                            <span className="ml-2 text-rose-300">
                              (You picked {OPTION_LETTERS[picked]})
                            </span>
                          )}
                          {picked === undefined && (
                            <span className="ml-2 text-[#98A2B3]">(Not answered)</span>
                          )}
                        </p>
                        {q.explanation && (
                          <p className="mt-1 text-[#98A2B3]">{q.explanation}</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
