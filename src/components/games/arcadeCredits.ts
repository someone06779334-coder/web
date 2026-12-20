import { useState, useEffect, useCallback } from 'react';

const CREDITS_KEY = 'web_games_credits_v1';
const CREDITS_EVENT = 'web_games_credits_change';
const DEFAULT_CREDITS = 1000;

export function readArcadeCredits(): number {
  try {
    const raw = localStorage.getItem(CREDITS_KEY);
    if (raw === null) return DEFAULT_CREDITS;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : DEFAULT_CREDITS;
  } catch {
    return DEFAULT_CREDITS;
  }
}

export function writeArcadeCredits(next: number): number {
  const safe = Math.max(0, Math.floor(next));
  try {
    localStorage.setItem(CREDITS_KEY, String(safe));
    window.dispatchEvent(new CustomEvent<number>(CREDITS_EVENT, { detail: safe }));
  } catch {
    // Ignore storage errors
  }
  return safe;
}

export function useArcadeCredits() {
  const [credits, setCredits] = useState<number>(() => readArcadeCredits());

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === 'number') setCredits(detail);
      else setCredits(readArcadeCredits());
    };
    window.addEventListener(CREDITS_EVENT, onChange);
    return () => window.removeEventListener(CREDITS_EVENT, onChange);
  }, []);

  const updateCredits = useCallback((deltaOrFn: number | ((prev: number) => number)) => {
    setCredits((prev) => {
      const next = typeof deltaOrFn === 'function' ? deltaOrFn(prev) : prev + deltaOrFn;
      return writeArcadeCredits(next);
    });
  }, []);

  const refill = useCallback(() => {
    setCredits(writeArcadeCredits(DEFAULT_CREDITS));
  }, []);

  return { credits, updateCredits, refill };
}
