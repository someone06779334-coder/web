import { useCallback, useEffect, useState } from 'react';
import { Calculator, Copy, Check, Delete, X } from 'lucide-react';

interface CalculatorPanelProps {
  onClose: () => void;
}

// Safe recursive-descent arithmetic evaluator (no eval / Function)
function evaluateExpression(raw: string): number | null {
  const normalized = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  if (!normalized || !/^[0-9+\-*/().%]+$/.test(normalized)) return null;

  let i = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (i < normalized.length && (normalized[i] === '+' || normalized[i] === '-')) {
      const op = normalized[i++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (i < normalized.length && (normalized[i] === '*' || normalized[i] === '/')) {
      const op = normalized[i++];
      const right = parseFactor();
      if (op === '*') left *= right;
      else {
        if (right === 0) return NaN;
        left /= right;
      }
    }
    return left;
  }

  function parseFactor(): number {
    let sign = 1;
    while (i < normalized.length && (normalized[i] === '+' || normalized[i] === '-')) {
      if (normalized[i++] === '-') sign = -sign;
    }

    let val: number;
    if (normalized[i] === '(') {
      i++;
      val = parseExpression();
      if (normalized[i] === ')') i++;
    } else {
      const start = i;
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) i++;
      if (start === i) return NaN;
      val = Number(normalized.slice(start, i));
    }

    while (i < normalized.length && normalized[i] === '%') {
      i++;
      val /= 100;
    }

    return sign * val;
  }

  try {
    const res = parseExpression();
    if (i !== normalized.length || !Number.isFinite(res)) return null;
    return res;
  } catch {
    return null;
  }
}

function formatNumber(n: number): string {
  const rounded = Math.round(n * 1e10) / 1e10;
  if (Object.is(rounded, -0)) return '0';
  if (Math.abs(rounded) >= 1e12 || (Math.abs(rounded) > 0 && Math.abs(rounded) < 1e-9)) {
    return rounded.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return String(rounded);
}

const OPERATORS = ['+', '−', '×', '÷'];

export function CalculatorPanel({ onClose }: CalculatorPanelProps) {
  const [expr, setExpr] = useState('');
  const [display, setDisplay] = useState('0');
  const [lastExpr, setLastExpr] = useState('');
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleClear = useCallback(() => {
    setExpr('');
    setDisplay('0');
    setLastExpr('');
    setJustEvaluated(false);
    setError(false);
  }, []);

  const handleBackspace = useCallback(() => {
    setError(false);
    if (justEvaluated) {
      handleClear();
      return;
    }
    setExpr((prev) => {
      const next = prev.slice(0, -1);
      setDisplay(next || '0');
      return next;
    });
  }, [justEvaluated, handleClear]);

  const handleDigit = useCallback(
    (d: string) => {
      setError(false);
      if (justEvaluated) {
        const next = d === '.' ? '0.' : d;
        setExpr(next);
        setDisplay(next);
        setJustEvaluated(false);
        return;
      }
      setExpr((prev) => {
        if (d === '.') {
          const segments = prev.split(/[+\−×÷()]/);
          if (segments[segments.length - 1]?.includes('.')) return prev;
          const next = !prev || /[+\−×÷(]$/.test(prev) ? `${prev}0.` : `${prev}.`;
          setDisplay(next);
          return next;
        }
        const next = prev === '0' ? d : prev + d;
        setDisplay(next);
        return next;
      });
    },
    [justEvaluated]
  );

  const handleOperator = useCallback(
    (op: string) => {
      setError(false);
      setJustEvaluated(false);
      setExpr((prev) => {
        const base = prev || (display !== '0' && display !== 'Error' ? display : '0');
        const next = OPERATORS.includes(base.slice(-1))
          ? `${base.slice(0, -1)}${op}`
          : `${base}${op}`;
        setDisplay(next);
        return next;
      });
    },
    [display]
  );

  const handlePercent = useCallback(() => {
    setError(false);
    setJustEvaluated(false);
    setExpr((prev) => {
      if (!prev || /[+\−×÷(]$/.test(prev)) return prev;
      const next = `${prev}%`;
      setDisplay(next);
      return next;
    });
  }, []);

  const handleToggleSign = useCallback(() => {
    setError(false);
    const val = evaluateExpression(expr || display);
    if (val === null) return;
    const formatted = formatNumber(-val);
    setExpr(formatted);
    setDisplay(formatted);
    setJustEvaluated(false);
  }, [expr, display]);

  const handleEquals = useCallback(() => {
    const target = expr.trim();
    if (!target) return;
    const cleaned = OPERATORS.includes(target.slice(-1)) ? target.slice(0, -1) : target;
    const val = evaluateExpression(cleaned);
    if (val === null) {
      setError(true);
      setDisplay('Error');
      return;
    }
    const formatted = formatNumber(val);
    setLastExpr(`${cleaned} =`);
    setExpr(formatted);
    setDisplay(formatted);
    setJustEvaluated(true);
    setError(false);
  }, [expr]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(display);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      // ignore clipboard errors
    }
  };

  // Optional keyboard support when the chat input is not focused
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) return;
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === '.') {
        handleDigit('.');
      } else if (e.key === '+') {
        handleOperator('+');
      } else if (e.key === '-') {
        handleOperator('−');
      } else if (e.key === '*') {
        handleOperator('×');
      } else if (e.key === '/') {
        e.preventDefault();
        handleOperator('÷');
      } else if (e.key === '%') {
        handlePercent();
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape') {
        handleClear();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleDigit, handleOperator, handlePercent, handleEquals, handleBackspace, handleClear]);

  // Live preview when expression is partially complete
  const livePreview =
    !justEvaluated && expr && /[+\−×÷%]/.test(expr)
      ? (() => {
          const cleaned = OPERATORS.includes(expr.slice(-1)) ? expr.slice(0, -1) : expr;
          const v = evaluateExpression(cleaned);
          return v !== null ? formatNumber(v) : null;
        })()
      : null;

  return (
    <section
      aria-label="Black and Gold Calculator"
      className="silk-weave-in relative mb-3 mx-auto w-full max-w-sm overflow-hidden rounded-2xl border border-[#E8A33D]/55 bg-[#060608]/98 shadow-[0_24px_64px_-18px_rgba(0,0,0,0.95),0_0_32px_-12px_rgba(245,196,81,0.42)] backdrop-blur-md"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#E8A33D]/25 bg-gradient-to-r from-[#0D0B06] via-[#141008] to-[#0D0B06] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#F5C451]" />
          <span className="font-display text-sm font-semibold tracking-tight text-[#F5C451]">
            Calculator
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#BFA15F] transition-colors hover:bg-[#F5C451]/15 hover:text-[#FFE08A] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F5C451]"
          aria-label="Close Calculator"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Black & Gold Display */}
      <div className="border-b border-[#E8A33D]/20 bg-[#050507] px-4 pt-3 pb-3">
        <div className="flex min-h-[18px] items-center justify-between gap-2 text-xs font-mono text-[#BFA15F]/80">
          <span className="truncate">{lastExpr || '\u00A0'}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-[#BFA15F] transition-colors hover:bg-[#F5C451]/15 hover:text-[#FFE08A]"
            title="Copy result"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        <div
          className={`mt-1 truncate text-right font-mono text-3xl font-bold tracking-tight tabular-nums ${
            error
              ? 'text-[#FF6B85]'
              : 'text-[#F5C451] drop-shadow-[0_0_12px_rgba(245,196,81,0.35)]'
          }`}
        >
          {display}
        </div>

        <div className="min-h-[18px] text-right font-mono text-xs text-[#A38B4D] tabular-nums">
          {livePreview !== null ? `= ${livePreview}` : '\u00A0'}
        </div>
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-4 gap-2 bg-[#08080A] p-3">
        <button
          type="button"
          onClick={handleClear}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#E8A33D]/40 bg-[#1B150A] font-display text-sm font-semibold text-[#FFE08A] transition-all hover:bg-[#2A200E] active:scale-95"
        >
          AC
        </button>
        <button
          type="button"
          onClick={handleToggleSign}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#E8A33D]/30 bg-[#14110B] font-mono text-base font-medium text-[#E8C56E] transition-all hover:bg-[#221C10] active:scale-95"
        >
          ±
        </button>
        <button
          type="button"
          onClick={handlePercent}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#E8A33D]/30 bg-[#14110B] font-mono text-base font-medium text-[#E8C56E] transition-all hover:bg-[#221C10] active:scale-95"
        >
          %
        </button>
        <button
          type="button"
          onClick={() => handleOperator('÷')}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#F5C451]/60 bg-gradient-to-b from-[#3A2B0E] to-[#231A08] font-mono text-xl font-semibold text-[#FFD97D] transition-all hover:from-[#4C3812] hover:to-[#2F230B] active:scale-95"
        >
          ÷
        </button>

        {['7', '8', '9'].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => handleDigit(n)}
            className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#E8A33D]/20 bg-[#11100D] font-mono text-lg font-medium text-[#FAF0D7] transition-all hover:border-[#E8A33D]/55 hover:bg-[#1A1710] active:scale-95"
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('×')}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#F5C451]/60 bg-gradient-to-b from-[#3A2B0E] to-[#231A08] font-mono text-xl font-semibold text-[#FFD97D] transition-all hover:from-[#4C3812] hover:to-[#2F230B] active:scale-95"
        >
          ×
        </button>

        {['4', '5', '6'].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => handleDigit(n)}
            className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#E8A33D]/20 bg-[#11100D] font-mono text-lg font-medium text-[#FAF0D7] transition-all hover:border-[#E8A33D]/55 hover:bg-[#1A1710] active:scale-95"
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('−')}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#F5C451]/60 bg-gradient-to-b from-[#3A2B0E] to-[#231A08] font-mono text-xl font-semibold text-[#FFD97D] transition-all hover:from-[#4C3812] hover:to-[#2F230B] active:scale-95"
        >
          −
        </button>

        {['1', '2', '3'].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => handleDigit(n)}
            className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#E8A33D]/20 bg-[#11100D] font-mono text-lg font-medium text-[#FAF0D7] transition-all hover:border-[#E8A33D]/55 hover:bg-[#1A1710] active:scale-95"
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('+')}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#F5C451]/60 bg-gradient-to-b from-[#3A2B0E] to-[#231A08] font-mono text-xl font-semibold text-[#FFD97D] transition-all hover:from-[#4C3812] hover:to-[#2F230B] active:scale-95"
        >
          +
        </button>

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#E8A33D]/20 bg-[#11100D] font-mono text-lg font-medium text-[#FAF0D7] transition-all hover:border-[#E8A33D]/55 hover:bg-[#1A1710] active:scale-95"
        >
          0
        </button>
        <button
          type="button"
          onClick={() => handleDigit('.')}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#E8A33D]/20 bg-[#11100D] font-mono text-xl font-medium text-[#FAF0D7] transition-all hover:border-[#E8A33D]/55 hover:bg-[#1A1710] active:scale-95"
        >
          .
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Backspace"
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#E8A33D]/30 bg-[#14110B] text-[#E8C56E] transition-all hover:bg-[#221C10] active:scale-95"
        >
          <Delete className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleEquals}
          className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-[#FFE08A] bg-gradient-to-b from-[#F5C451] to-[#C98E1F] font-mono text-2xl font-bold text-[#090806] shadow-[0_0_18px_-4px_rgba(245,196,81,0.65)] transition-all hover:from-[#FFD76E] hover:to-[#DDA22C] active:scale-95"
        >
          =
        </button>
      </div>
    </section>
  );
}
