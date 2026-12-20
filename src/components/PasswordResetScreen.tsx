import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, X, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { WebChatIdentity } from './NameGateScreen.tsx';

interface PasswordResetScreenProps {
  identity: WebChatIdentity;
  onClose: () => void;
  onUpdated: (updated: WebChatIdentity) => void;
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

export function PasswordResetScreen({
  identity,
  onClose,
  onUpdated,
}: PasswordResetScreenProps) {
  const needsCurrent = identity.hasPassword !== false;
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [revisePassword, setRevisePassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showRevise, setShowRevise] = useState(false);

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

    if (needsCurrent && !currentPassword) {
      setError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 4) {
      setError('New password must be at least 4 characters.');
      return;
    }
    if (newPassword.length > 128) {
      setError('New password must be 128 characters or fewer.');
      return;
    }
    if (newPassword !== revisePassword) {
      setError('New password and revise password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/webchat/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${identity.token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          revisePassword,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        name?: string;
        key?: string;
        token?: string;
        hasPassword?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setError(data.error || 'Could not update password. Please try again.');
        return;
      }

      const updatedIdentity: WebChatIdentity = {
        name: data.name || identity.name,
        key: data.key || identity.key,
        token: data.token,
        hasPassword: true,
      };
      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setRevisePassword('');
      onUpdated(updatedIdentity);
      window.setTimeout(() => {
        onClose();
      }, 950);
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex h-[100dvh] items-center justify-center overflow-y-auto overflow-x-hidden bg-[#090A0F] px-6 py-8 text-[#E8ECF2]"
      role="dialog"
      aria-modal="true"
      aria-label="Reset password"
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
                <Lock className="h-5 w-5 text-[#FF3B5C]" />
                <span>Reset Password</span>
              </h1>
              <p className="mt-1 font-mono text-xs text-[#F5BE6B]">{identity.name}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close reset password"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 space-y-3.5">
            {/* Current password */}
            <div>
              <label
                htmlFor="res-pass-current"
                className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
              >
                Current password
              </label>
              <div className="relative">
                <input
                  id="res-pass-current"
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder={needsCurrent ? 'Enter current password' : 'Not set yet (optional)'}
                  autoComplete="current-password"
                  autoFocus={
                    needsCurrent &&
                    typeof window !== 'undefined' &&
                    window.matchMedia('(pointer: fine)').matches
                  }
                  disabled={submitting || success || !needsCurrent}
                  className="w-full rounded-xl border border-white/25 bg-[#090B12] py-2.5 pr-10 pl-4 text-base font-medium text-[#F8FAFC] placeholder:text-[#6B7280] transition-colors focus:border-[#FF3B5C] focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
                />
                {needsCurrent && (
                  <button
                    type="button"
                    onClick={() => setShowCurrent((s) => !s)}
                    aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                    className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#98A2B3] hover:text-white"
                  >
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                )}
              </div>
              {!needsCurrent && (
                <p className="mt-1 text-[11px] text-[#98A2B3]">
                  This account doesn&apos;t have a password yet. Create one below.
                </p>
              )}
            </div>

            {/* New password */}
            <div>
              <label
                htmlFor="res-pass-new"
                className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
              >
                New password
              </label>
              <div className="relative">
                <input
                  id="res-pass-new"
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  autoFocus={
                    !needsCurrent &&
                    typeof window !== 'undefined' &&
                    window.matchMedia('(pointer: fine)').matches
                  }
                  maxLength={128}
                  disabled={submitting || success}
                  className="w-full rounded-xl border border-white/25 bg-[#090B12] py-2.5 pr-10 pl-4 text-base font-medium text-[#F8FAFC] placeholder:text-[#6B7280] transition-colors focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((s) => !s)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#98A2B3] hover:text-white"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Revise password */}
            <div>
              <label
                htmlFor="res-pass-revise"
                className="mb-1.5 block text-xs font-medium text-[#CBD5E1]"
              >
                Revise password
              </label>
              <div className="relative">
                <input
                  id="res-pass-revise"
                  type={showRevise ? 'text' : 'password'}
                  value={revisePassword}
                  onChange={(e) => {
                    setRevisePassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  maxLength={128}
                  disabled={submitting || success}
                  className="w-full rounded-xl border border-white/25 bg-[#090B12] py-2.5 pr-10 pl-4 text-base font-medium text-[#F8FAFC] placeholder:text-[#6B7280] transition-colors focus:border-[#FF3B5C] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowRevise((s) => !s)}
                  aria-label={showRevise ? 'Hide revise password' : 'Show revise password'}
                  className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#98A2B3] hover:text-white"
                >
                  {showRevise ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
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
              <span>Password updated!</span>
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
              disabled={submitting || success}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FF2D55] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_16px_-2px_rgba(255,45,85,0.65)] transition-colors hover:bg-[#FF3B5C] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
