import { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeftRight, Check, Copy, Languages, X, AlertCircle } from 'lucide-react';
import { WebWeavingLoader } from './WebWeavingLoader.tsx';

const INDIAN_LANGUAGES = [
  'Assamese',
  'Bengali',
  'Bhojpuri',
  'Bodo',
  'Chhattisgarhi',
  'Dogri',
  'Garhwali',
  'Gujarati',
  'Haryanvi',
  'Hindi',
  'Kannada',
  'Kashmiri',
  'Khasi',
  'Konkani',
  'Kumaoni',
  'Magahi',
  'Maithili',
  'Malayalam',
  'Manipuri (Meitei)',
  'Marathi',
  'Marwari',
  'Mizo',
  'Nepali',
  'Odia (Oriya)',
  'Punjabi',
  'Rajasthani',
  'Sanskrit',
  'Santali',
  'Sindhi',
  'Tamil',
  'Telugu',
  'Tulu',
  'Urdu',
] as const;

const WORLD_LANGUAGES = [
  'Arabic',
  'Chinese (Simplified)',
  'Chinese (Traditional)',
  'Dutch',
  'English',
  'French',
  'German',
  'Greek',
  'Hebrew',
  'Indonesian',
  'Italian',
  'Japanese',
  'Korean',
  'Polish',
  'Portuguese',
  'Russian',
  'Spanish',
  'Swahili',
  'Swedish',
  'Thai',
  'Turkish',
  'Ukrainian',
  'Vietnamese',
] as const;

const ALL_LANGUAGES: readonly string[] = [...WORLD_LANGUAGES, ...INDIAN_LANGUAGES];

interface TranslatorPanelProps {
  onClose: () => void;
  onTranslateActivity?: () => void;
  initialText?: string;
}

export function TranslatorPanel({
  onClose,
  onTranslateActivity,
  initialText = '',
}: TranslatorPanelProps) {
  const [sourceLang, setSourceLang] = useState<string>('Auto-detect');
  const [targetLang, setTargetLang] = useState<string>('Spanish');
  const [sourceText, setSourceText] = useState<string>(initialText);
  const [translatedText, setTranslatedText] = useState<string>('');
  const [detectedLang, setDetectedLang] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const sourceInputRef = useRef<HTMLTextAreaElement | null>(null);

  const runTranslate = useCallback(
    async (textToTranslate: string, fromLang: string, toLang: string) => {
      const trimmed = textToTranslate.trim();
      if (!trimmed) {
        abortRef.current?.abort();
        setTranslatedText('');
        setDetectedLang(null);
        setError(null);
        setIsLoading(false);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);
      onTranslateActivity?.();

      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: trimmed,
            sourceLang: fromLang,
            targetLang: toLang,
          }),
          signal: controller.signal,
        });

        const data = (await res.json()) as {
          translation?: string;
          detectedLanguage?: string;
          error?: string;
        };

        if (!res.ok) {
          setError(data?.error || `Translation failed (${res.status}).`);
          return;
        }

        if (typeof data.translation === 'string') {
          setTranslatedText(data.translation);
          setDetectedLang(
            fromLang === 'Auto-detect' && data.detectedLanguage ? data.detectedLanguage : null
          );
        } else {
          setError('No translation was returned. Please try again.');
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Network error. Please try again.');
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsLoading(false);
        }
      }
    },
    [onTranslateActivity]
  );

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  // Debounced auto-translate when source text or language selections change
  useEffect(() => {
    if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    const trimmed = sourceText.trim();
    if (!trimmed) {
      abortRef.current?.abort();
      setTranslatedText('');
      setDetectedLang(null);
      setError(null);
      setIsLoading(false);
      return;
    }

    debounceRef.current = window.setTimeout(() => {
      void runTranslate(sourceText, sourceLang, targetLang);
    }, 520);

    return () => {
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    };
  }, [sourceText, sourceLang, targetLang, runTranslate]);

  const handleSwap = () => {
    const resolvedSource = sourceLang === 'Auto-detect' ? detectedLang : sourceLang;
    if (!resolvedSource || !ALL_LANGUAGES.includes(resolvedSource)) {
      return;
    }
    const nextSource = targetLang;
    const nextTarget = resolvedSource;
    setSourceLang(nextSource);
    setTargetLang(nextTarget);
    if (translatedText.trim()) {
      setSourceText(translatedText);
      setTranslatedText('');
    }
    setDetectedLang(null);
  };

  const handleCopy = async () => {
    if (!translatedText) return;
    try {
      await navigator.clipboard.writeText(translatedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures in restricted iframes
    }
  };

  const handleManualTranslate = () => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    void runTranslate(sourceText, sourceLang, targetLang);
  };

  const canSwap =
    sourceLang !== 'Auto-detect' || Boolean(detectedLang && ALL_LANGUAGES.includes(detectedLang));

  return (
    <section
      aria-label="Language Translator"
      className="silk-weave-in relative mb-3 w-full overflow-hidden rounded-2xl border border-[#E8A33D]/38 bg-[#0E1019]/94 shadow-[0_24px_64px_-22px_rgba(0,0,0,0.88),0_0_26px_-10px_rgba(232,163,61,0.28)] backdrop-blur-md"
    >
      {/* Subtle golden silk edge shimmer while translating */}
      {isLoading && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] overflow-hidden bg-white/5"
          aria-hidden="true"
        >
          <div className="silk-edge-glide h-full w-2/5 bg-gradient-to-r from-transparent via-[#F5BE6B] to-transparent" />
        </div>
      )}

      {/* Header bar */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Languages className="h-4 w-4 text-[#F5BE6B]" />
          <span className="font-display text-sm font-semibold tracking-tight text-[#F8FAFC]">
            Translator
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#98A2B3] transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
          aria-label="Close translator"
          title="Close translator"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Language selector bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/8 bg-[#0A0C12]/65 px-4 py-2.5">
        <select
          aria-label="Source language"
          value={sourceLang}
          onChange={(e) => {
            setSourceLang(e.target.value);
            setDetectedLang(null);
          }}
          className="min-w-[140px] flex-1 cursor-pointer rounded-lg border border-white/14 bg-[#141722] px-2.5 py-1.5 text-xs font-medium text-[#E8ECF2] transition-colors hover:border-[#E8A33D]/45 focus:border-[#E8A33D]/70 focus:outline-none"
        >
          {/** Source options grouped for easy scanning */}
          <option value="Auto-detect" className="bg-[#11131A] text-[#E8ECF2]">
            Auto-detect
          </option>
          <optgroup label="Indian Languages" className="bg-[#11131A] text-[#F5BE6B]">
            {INDIAN_LANGUAGES.map((lang) => (
              <option key={lang} value={lang} className="bg-[#11131A] text-[#E8ECF2]">
                {lang}
              </option>
            ))}
          </optgroup>
          <optgroup label="World Languages" className="bg-[#11131A] text-[#F5BE6B]">
            {WORLD_LANGUAGES.map((lang) => (
              <option key={lang} value={lang} className="bg-[#11131A] text-[#E8ECF2]">
                {lang}
              </option>
            ))}
          </optgroup>
        </select>

        <button
          type="button"
          onClick={handleSwap}
          disabled={!canSwap}
          aria-label="Swap languages"
          title={canSwap ? 'Swap languages' : 'Select or detect a source language first'}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D] ${
            canSwap
              ? 'cursor-pointer border-white/14 bg-[#141722] text-[#F5BE6B] hover:border-[#E8A33D]/55 hover:bg-[#1A1E2D]'
              : 'cursor-not-allowed border-white/8 bg-[#10121B] text-[#555E70]'
          }`}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
        </button>

        <select
          aria-label="Target language"
          value={targetLang}
          onChange={(e) => setTargetLang(e.target.value)}
          className="min-w-[140px] flex-1 cursor-pointer rounded-lg border border-white/14 bg-[#141722] px-2.5 py-1.5 text-xs font-medium text-[#E8ECF2] transition-colors hover:border-[#E8A33D]/45 focus:border-[#E8A33D]/70 focus:outline-none"
        >
          <optgroup label="Indian Languages" className="bg-[#11131A] text-[#F5BE6B]">
            {INDIAN_LANGUAGES.map((lang) => (
              <option key={lang} value={lang} className="bg-[#11131A] text-[#E8ECF2]">
                {lang}
              </option>
            ))}
          </optgroup>
          <optgroup label="World Languages" className="bg-[#11131A] text-[#F5BE6B]">
            {WORLD_LANGUAGES.map((lang) => (
              <option key={lang} value={lang} className="bg-[#11131A] text-[#E8ECF2]">
                {lang}
              </option>
            ))}
          </optgroup>
        </select>
      </div>

      {/* Side-by-side input and translation panes */}
      <div className="grid grid-cols-1 divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0">
        {/* Source input */}
        <div className="flex flex-col p-3.5">
          <textarea
            ref={sourceInputRef}
            rows={3}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handleManualTranslate();
              }
            }}
            placeholder="Type or paste text to translate…"
            aria-label="Text to translate"
            className="silk-scroll silk-text-glow min-h-[88px] w-full flex-1 resize-none bg-transparent text-[0.93rem] leading-relaxed caret-[#FF2D55] focus:outline-none"
          />

          <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 text-xs text-[#8D97A8]">
            <span className="font-mono tabular-nums">
              {sourceText.length}/8000
              {detectedLang ? ` · Detected ${detectedLang}` : ''}
            </span>

            <div className="flex items-center gap-2">
              {sourceText && (
                <button
                  type="button"
                  onClick={() => {
                    setSourceText('');
                    setTranslatedText('');
                    setDetectedLang(null);
                    setError(null);
                    sourceInputRef.current?.focus();
                  }}
                  className="cursor-pointer whitespace-nowrap shrink-0 text-[#98A2B3] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D]"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={handleManualTranslate}
                disabled={!sourceText.trim() || isLoading}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5BE6B] ${
                  sourceText.trim() && !isLoading
                    ? 'cursor-pointer bg-[#E8A33D] text-[#090A0F] hover:bg-[#F5BE6B]'
                    : 'cursor-not-allowed bg-white/8 text-[#636C7E]'
                }`}
              >
                {isLoading ? 'Translating…' : 'Translate'}
              </button>
            </div>
          </div>
        </div>

        {/* Translation output */}
        <div className="flex flex-col bg-[#0B0D14]/65 p-3.5">
          <div className="silk-scroll min-h-[88px] flex-1 overflow-y-auto text-[0.93rem] leading-relaxed">
            {error ? (
              <div className="flex items-start gap-2 text-sm text-[#FCA5A5]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{error}</p>
              </div>
            ) : isLoading && !translatedText ? (
              <div className="py-1">
                <WebWeavingLoader label={`Translating to ${targetLang}…`} />
              </div>
            ) : translatedText ? (
              <p className="silk-text-glow whitespace-pre-wrap break-words">{translatedText}</p>
            ) : (
              <p className="text-[#6F788A]">Translation will appear here…</p>
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 text-xs text-[#8D97A8]">
            <span>{targetLang}</span>

            <button
              type="button"
              onClick={handleCopy}
              disabled={!translatedText}
              className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E8A33D] ${
                translatedText
                  ? 'cursor-pointer text-[#98A2B3] hover:text-white'
                  : 'cursor-not-allowed text-[#555E70]'
              }`}
              aria-label={copied ? 'Translation copied' : 'Copy translation'}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#E8A33D]" />
                  <span className="text-[#F5BE6B]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
