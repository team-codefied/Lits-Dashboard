import { createEffect, createSignal, on, untrack } from 'solid-js';
import { client } from './state';

/** Paginated list loader that resets when the URL builder's dependencies change; supports "load more". */
export function usePaged<T = any>(build: (page: number) => string | null, pageSize = 12) {
  const [items, setItems] = createSignal<T[]>([]);
  const [total, setTotal] = createSignal(0);
  const [loading, setLoading] = createSignal(true);
  const [error, setError] = createSignal<unknown>(null);
  const [extra, setExtra] = createSignal<any>(null);
  let page = 1, seq = 0;

  async function load(reset: boolean) {
    const my = ++seq; if (reset) page = 1;
    const url = untrack(() => build(page));
    if (!url) { setItems([]); setTotal(0); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const r = await client.get(url);
      if (my !== seq) return;
      setItems(reset ? r.items : [...items(), ...r.items]); setTotal(r.total); setExtra(r);
    } catch (e) { if (my === seq) setError(e); } finally { if (my === seq) setLoading(false); }
  }
  createEffect(on(() => build(1), () => load(true)));
  return { items, total, loading, error, extra, more: () => { page++; load(false); }, reload: () => load(true), hasMore: () => items().length < total(), pageSize };
}
