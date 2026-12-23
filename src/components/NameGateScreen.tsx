import { useEffect, useState } from 'react';
import { Loader2, AlertCircle, X } from 'lucide-react';
import { googleSignIn, friendlyGoogleAuthError } from '../lib/googleAuth.ts';

export interface WebChatIdentity {
  name: string;
  key: string;
  token: string;
  uid?: string;
  email?: string;
  googleName?: string;
  isGoogle?: boolean;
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

function GoogleLogoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function NameGateScreen({
  onComplete,
  onClose,
  clientId,
}: NameGateScreenProps) {
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleGoogleSignIn = async () => {
    if (googleLoading) return;
    setError('');
    setGoogleLoading(true);
    try {
      const { accessToken } = await googleSignIn();
      const res = await fetch('/api/webchat/google', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(clientId ? { clientId } : {}),
      });
      const data = (await res.json()) as {
        name?: string;
        key?: string;
        token?: string;
        email?: string;
        googleName?: string;
        isGoogle?: boolean;
        error?: string;
      };
      if (!res.ok || !data.name || !data.key || !data.token) {
        setError(data.error || 'Could not sign in with Google. Please try again.');
        return;
      }
      onComplete({
        name: data.name,
        key: data.key,
        token: data.token,
        ...(data.email ? { email: data.email } : {}),
        ...(data.googleName ? { googleName: data.googleName } : {}),
        isGoogle: true,
      });
    } catch (err) {
      setError(friendlyGoogleAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[55] flex h-[100dvh] items-center justify-center overflow-y-auto overflow-x-hidden bg-[#090A0F] px-6 py-8 text-[#E8ECF2]">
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
        <div className="w-full rounded-2xl border-2 border-[#FF2D55] bg-[#0E1018]/92 p-6 shadow-[0_0_40px_-10px_rgba(255,45,85,0.45),0_20px_60px_-20px_rgba(0,0,0,0.95)] backdrop-blur-md sm:p-7">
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

          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={googleLoading}
            aria-label="Continue with Google"
            className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[#DADCE0] bg-white px-4 py-3 text-sm font-medium text-[#1F1F1F] shadow-sm transition-colors hover:bg-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B5C] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {googleLoading ? (
              <Loader2 className="h-[18px] w-[18px] animate-spin text-[#4285F4]" />
            ) : (
              <GoogleLogoIcon />
            )}
            <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
          </button>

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
        </div>
      </div>
    </div>
  );
}
