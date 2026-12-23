import { useEffect, useState, type FormEvent } from 'react';
import { UserPen, X, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { WebChatIdentity } from './NameGateScreen.tsx';

interface NameResetScreenProps {
  identity: WebChatIdentity;
  onClose: () => void;
  onUpdated: (updated: WebChatIdentity, oldName: string) => void;
}

function TopRightCornerWeb() {
  return (
    <svg
      viewBox="0 0 320 260"
      className="pointer-events-none absolute top-0 right-0 h-52 w-64 opacity-60 sm:h-72 sm:w-88"
      aria-hidden="true"
    >
      <g stroke="#B8C2D4" strokeWidth="1.5" fill="none" strokeLinecap="round">
        <line x1="320" y1="0" x2="18" y2="6" />
        <line x1="320" y1="0" x2="88" y2="82" />
        <line x1="320" y1="0" x2="195" y2="162" />
        <line x1="320" y1="0" x2="314" y2="248" />
        <path d="M 22 4 Q 30 68 100 78 Q 112 138 202 152 Q 214 212 315 224" />
        <path d="M 118 2 Q 128 42 178 48 Q 186 92 246 102 Q 254 144 316 152" />
        <path d="M 212 2 Q 218 24 248 28 Q 254 54 286 60 Q 290 86 318 90" />
      </g>
    </svg>
  );
}

const NAME_RE = /^[A-Za-z0-9 _.-]+$/;

export function NameResetScreen({ identity, onClose, onUpdated }: NameResetScreenProps) {
  const [newName, setNewName] = useState(identity.name);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const cleaned = newName.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (cleaned.length > 24) {
      setError('Name must be 24 characters or fewer.');
      return;
    }
    if (!NAME_RE.test(cleaned)) {
      setError('Use only letters, numbers, spaces, dots, dashes, or underscores.');
      return;
    }
    if (cleaned === identity.name) {
      setError('Please enter a different name than your current one.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/webchat/change-name', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${identity.token}`,
        },
        body: JSON.stringify({ newName: cleaned }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        name?: string;
        key?: string;
        email?: string;
        googleName?: string;
        isGoogle?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.name || !data.key) {
        setError(data.error || 'Could not change name. Please try again.');
        return;
      }

      const oldName = identity.name;
      const updatedIdentity: WebChatIdentity = {
        ...identity,
        name: data.name,
        key: data.key,
        ...(typeof data.email === 'string' && data.email ? { email: data.email } : {}),
        ...(typeof data.googleName === 'string' && data.googleName
          ? { googleName: data.googleName }
          : {}),
        ...(typeof data.isGoogle === 'boolean' ? { isGoogle: data.isGoogle } : {}),
      };

      setSuccess(true);
      onUpdated(updatedIdentity, oldName);
      window.setTimeout(() => {
        onClose();
      }, 900);
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[55] flex h-[100dvh] items-center justify-center overflow-y-auto overflow-x-hidden bg-[#090A0F] px-6 py-8 text-[#E8ECF2]"
      role="dialog"
      aria-modal="true"
      aria-label="Reset name"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 25% 40%, rgba(255,45,85,0.08) 0%, rgba(9,10,15,0) 60%)',
        }}
        aria-hidden="true"
      />

      <TopRightCornerWeb />

      <div className="silk-weave-in relative z-10 flex w-full max-w-sm flex-col">
        <form
          onSubmit={handleSubmit}
          className="w-full rounded-2xl border-2 border-[#FF2D55] bg-[#0E1018]/94 p-6 shadow-[0_0_40px_-10px_rgba(255,45,85,0.45),0_20px_60px_-20px_rgba(0,0,0,0.95)] backdrop-blur-md sm:p-7"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
                <UserPen className="h-5 w-5 text-[#FF3B5C]" />
                <span>Reset Name</span>
              </h1>
              <p className="mt-1 font-mono text-xs text-[#F5BE6B]">Current: {identity.name}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close reset name"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5">
            <label
              htmlFor="res-name-input"
              className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
            >
              New name
            </label>
            <input
              id="res-name-input"
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your new name"
              autoComplete="nickname"
              autoFocus={typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches}
              maxLength={24}
              disabled={submitting || success}
              className="w-full rounded-xl border border-white/25 bg-[#090B12] px-4 py-2.5 text-base font-medium text-[#F8FAFC] placeholder:text-[#6B7280] transition-colors focus:border-[#FF3B5C] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
            />
            <p className="mt-1.5 text-[11px] text-[#98A2B3]">
              2–24 characters. Your account and chats stay intact.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="mt-3.5 flex items-start gap-1.5 rounded-lg border border-[#FF3B5C]/45 bg-[#220B12] px-3 py-2 text-xs text-[#FCA5A5]"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              aria-live="polite"
              className="mt-3.5 flex items-center gap-2 rounded-lg border border-emerald-400/45 bg-emerald-950/50 px-3 py-2 text-xs font-medium text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Name updated!</span>
            </div>
          )}

          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="flex-1 cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || success || newName.trim().length < 2}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FF2D55] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_16px_-2px_rgba(255,45,85,0.65)] transition-colors hover:bg-[#FF3B5C] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save name'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
