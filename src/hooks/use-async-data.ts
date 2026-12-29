import { useCallback, useEffect, useEffectEvent, useState } from 'react';

export type AsyncResult<T> =
  | { status: 'loading'; retry: () => void }
  | { status: 'error'; error: Error; retry: () => void }
  | { status: 'success'; data: T; retry: () => void };

type Settled<T> = { token: string; ok: true; data: T } | { token: string; ok: false; error: Error };

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error('Algo deu errado. Tente de novo.');
}

/**
 * Carrega dados assíncronos. Recarrega quando `key` muda ou quando `retry()` é chamado.
 * Enquanto a resposta não for a da chave atual, o estado é `loading` (sem mostrar dado velho de outra chave).
 */
export function useAsyncData<T>(key: string, load: () => Promise<T>): AsyncResult<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const token = `${key}#${attempt}`;

  const run = useEffectEvent(load);

  useEffect(() => {
    let active = true;
    run().then(
      (data) => {
        if (active) setSettled({ token, ok: true, data });
      },
      (error: unknown) => {
        if (active) setSettled({ token, ok: false, error: toError(error) });
      },
    );
    return () => {
      active = false;
    };
  }, [token]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  if (!settled || settled.token !== token) return { status: 'loading', retry };
  if (!settled.ok) return { status: 'error', error: settled.error, retry };
  return { status: 'success', data: settled.data, retry };
}
