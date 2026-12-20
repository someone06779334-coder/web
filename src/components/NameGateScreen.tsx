import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Loader2, AlertCircle, Eye, EyeOff, X } from 'lucide-react';

export interface WebChatIdentity {
  name: string;
  key: string;
  token: string;
  hasPassword?: boolean;
}

interface NameGateScreenProps {
  onComplete: (identity: WebChatIdentity) => void;
  onClose?: () => void;
  savedNames?: string[];
  clientId?: string;
}

function TopRightCornerWeb() {
  return (
    <svg
      viewBox="0 0 320 260"
      className="pointer-events-none absolute top-0 right-0 h-52 w-64 opacity-60 sm:h-72 sm:w-88"
      aria-hidden="true"
    >
      <g stroke="#B8C2D4" strokeWidth="1.5" fill="none" strokeLinecap="round">
        {/* Radial anchor spokes converging at top-right corner */}
        <line x1="320" y1="0" x2="18" y2="6" />
        <line x1="320" y1="0" x2="88" y2="82" />
        <line x1="320" y1="0" x2="195" y2="162" />
        <line x1="320" y1="0" x2="314" y2="248" />
        {/* Delicate catenary silk arcs */}
        <path d="M 22 4 Q 30 68 100 78 Q 112 138 202 152 Q 214 212 315 224" />
        <path d="M 118 2 Q 128 42 178 48 Q 186 92 246 102 Q 254 144 316 152" />
        <path d="M 212 2 Q 218 24 248 28 Q 254 54 286 60 Q 290 86 318 90" />
      </g>
    </svg>
  );
}

export function NameGateScreen({
  onComplete,
  onClose,
  savedNames = [],
  clientId,
}: NameGateScreenProps) {
  const [authMode, setAuthMode] = useState<'create' | 'signin'>('create');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [missingAccount, setMissingAccount] = useState(false);

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submitAuth = async (targetMode: 'create' | 'signin') => {
    const cleaned = name.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 2) {
      setError('Please enter at least 2 characters for your name.');
      return;
    }
    if (cleaned.length > 24) {
      setError('Name must be 24 characters or fewer.');
      return;
    }
    if (password.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }
    if (password.length > 128) {
      setError('Password must be 128 characters or fewer.');
      return;
    }

    setError('');
    setMissingAccount(false);
    setSubmitting(true);
    try {
      const endpoint = targetMode === 'signin' ? '/api/webchat/login' : '/api/webchat/register';
      const payload =
        targetMode === 'signin'
          ? {
              name: cleaned,
              password,
              ...(clientId ? { clientId } : {}),
            }
          : {
              name: cleaned,
              password,
              ...(clientId ? { clientId } : {}),
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        name?: string;
        key?: string;
        token?: string;
        hasPassword?: boolean;
        code?: string;
        error?: string;
      };
      if (!res.ok || !data.name || !data.key || !data.token) {
        if (targetMode === 'signin' && data.code === 'USER_NOT_FOUND') {
          setMissingAccount(true);
        }
        setError(
          data.error ||
            (targetMode === 'signin'
              ? 'Could not sign in. Please check your name and password.'
              : 'Could not claim that name. Please try another.')
        );
        return;
      }
      onComplete({
        name: data.name,
        key: data.key,
        token: data.token,
        hasPassword: data.hasPassword !== false,
      });
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitAuth(authMode);
  };

  const canSubmit = !submitting && name.trim().length >= 2 && password.length >= 4;

  return (
    <div className="fixed inset-0 z-50 flex h-[100dvh] items-center justify-center overflow-y-auto overflow-x-hidden bg-[#090A0F] px-6 py-8 text-[#E8ECF2]">
      {/* Subtle radial obsidian glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 25% 40%, rgba(255,45,85,0.08) 0%, rgba(9,10,15,0) 60%)',
        }}
        aria-hidden="true"
      />

      {/* Top-right corner spider web */}
      <TopRightCornerWeb />

      <div className="silk-weave-in relative z-10 flex w-full max-w-sm flex-col items-start">
        <form
          onSubmit={handleSubmit}
          className="w-full rounded-2xl border-2 border-[#FF2D55] bg-[#0E1018]/92 p-6 shadow-[0_0_40px_-10px_rgba(255,45,85,0.45),0_20px_60px_-20px_rgba(0,0,0,0.95)] backdrop-blur-md sm:p-7"
        >
          <div className="flex items-start justify-between gap-3">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-[1.75rem]">
              Who is Webbing ?
            </h1>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Mode tabs: Create / Sign in */}
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#090B12] p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('create');
                setError('');
                setMissingAccount(false);
              }}
              className={`cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                authMode === 'create'
                  ? 'bg-[#FF2D55] text-white'
                  : 'text-[#98A2B3] hover:text-white'
              }`}
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setError('');
                setMissingAccount(false);
              }}
              className={`cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                authMode === 'signin'
                  ? 'bg-[#FF2D55] text-white'
                  : 'text-[#98A2B3] hover:text-white'
              }`}
            >
              Sign in
            </button>
          </div>

          {savedNames.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#98A2B3]">Saved:</span>
              {savedNames.map((savedName) => (
                <button
                  key={savedName}
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setName(savedName);
                    setError('');
                    setMissingAccount(false);
                  }}
                  className="cursor-pointer rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[11px] text-[#F5BE6B] transition-colors hover:border-[#FF3B5C]/60 hover:bg-[#1B0D14] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF3B5C]"
                >
                  {savedName}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 space-y-2.5">
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Name"
              aria-label="Enter your unique name"
              autoComplete="username"
              autoFocus={typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches}
              maxLength={24}
              disabled={submitting}
              className="w-full rounded-xl border border-white/25 bg-[#090B12] px-4 py-2.5 text-base font-medium text-[#F8FAFC] placeholder:text-[#7E8799] transition-colors focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
            />

            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={authMode === 'signin' ? 'Password' : 'Create password'}
                  aria-label="Enter password"
                  autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                  maxLength={128}
                  disabled={submitting}
                  className="w-full rounded-xl border border-white/25 bg-[#090B12] py-2.5 pr-10 pl-4 text-base font-medium text-[#F8FAFC] placeholder:text-[#7E8799] transition-colors focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#98A2B3] hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={!canSubmit}
                aria-label={authMode === 'signin' ? 'Sign in to Web' : 'Create Web account'}
                className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl transition-colors ${
                  canSubmit
                    ? 'cursor-pointer bg-[#FF2D55] text-white shadow-[0_0_16px_-2px_rgba(255,45,85,0.7)] hover:bg-[#FF3B5C]'
                    : 'cursor-not-allowed bg-white/10 text-[#6B7280]'
                }`}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="mt-3 space-y-2 rounded-lg border border-[#FF3B5C]/45 bg-[#220B12] px-3 py-2 text-xs text-[#FCA5A5]"
            >
              <div className="flex items-start gap-1.5">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
              {missingAccount && authMode === 'signin' && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setAuthMode('create');
                    void submitAuth('create');
                  }}
                  className="w-full cursor-pointer rounded-lg bg-[#FF2D55] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#FF3B5C] disabled:opacity-60"
                >
                  Create &ldquo;{name.trim()}&rdquo; with this password
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
