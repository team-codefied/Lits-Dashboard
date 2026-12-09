import { createSignal, onCleanup } from 'solid-js';

const read = () => (typeof location === 'undefined' ? '/' : location.hash.replace(/^#/, '') || '/');
const [path, setPath] = createSignal(read());
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => { setPath(read()); window.scrollTo(0, 0); });

export const route = path;
export const navigate = (to: string, replace = false) => { if (replace) location.replace(`#${to}`); else location.hash = to; };
export const back = (fallback = '/') => (history.length > 1 ? history.back() : navigate(fallback));
export const pathOnly = () => path().split('?')[0]!;
export const query = () => new URLSearchParams(path().split('?')[1] ?? '');
/** Match "/products/:id" style patterns. */
export function match(pattern: string, p = pathOnly()): Record<string, string> | null {
  const a = pattern.split('/').filter(Boolean), b = p.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i]!.startsWith(':')) out[a[i]!.slice(1)] = decodeURIComponent(b[i]!);
    else if (a[i] !== b[i]) return null;
  }
  return out;
}
export const setQuery = (params: Record<string, string | undefined>) => {
  const q = new URLSearchParams(path().split('?')[1] ?? '');
  for (const [k, v] of Object.entries(params)) v ? q.set(k, v) : q.delete(k);
  navigate(`${pathOnly()}${q.toString() ? `?${q}` : ''}`, true);
};
export { onCleanup };
