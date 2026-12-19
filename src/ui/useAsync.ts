import { useEffect, useState } from 'react';

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | null; loading: boolean } {
  const [st, set] = useState<{ data: T | null; loading: boolean }>({ data: null, loading: true });
  useEffect(() => { let on = true; set({ data: null, loading: true }); fn().then((data) => on && set({ data, loading: false })); return () => { on = false; }; // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return st;
}
