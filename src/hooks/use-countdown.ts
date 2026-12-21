import { useCallback, useEffect, useState } from 'react';

/**
 * Cuenta regresiva en segundos (spec 03, RF-A7, RF-A8): cuánto falta para poder pedir otro código. `restart` la vuelve
 * a empezar; en 0 se detiene.
 */
export function useCountdown(seconds: number) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const restart = useCallback(() => setLeft(seconds), [seconds]);
  return { left, restart };
}

/** `m:ss`, como en el botón de reenviar. */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
