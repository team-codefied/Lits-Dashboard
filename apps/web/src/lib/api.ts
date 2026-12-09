import { API } from './config';
import type { SessionUser } from '@lits/shared';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) { super(message); }
}

interface Stored { accessToken: string; refreshToken: string; user: SessionUser }

/** Create an API client with its own persisted session (the app and admin use separate storage keys). */
export function createClient(storageKey: string) {
  let session: Stored | null = null;
  const listeners = new Set<(u: SessionUser | null) => void>();
  try { session = JSON.parse(localStorage.getItem(storageKey) ?? 'null'); } catch { session = null; }
  const emit = () => listeners.forEach((l) => l(session?.user ?? null));
  const save = (s: Stored | null) => { session = s; try { s ? localStorage.setItem(storageKey, JSON.stringify(s)) : localStorage.removeItem(storageKey); } catch { /* storage unavailable */ } emit(); };

  let refreshing: Promise<boolean> | null = null;
  async function refresh(): Promise<boolean> {
    if (!session) return false;
    refreshing ??= (async () => {
      try {
        const r = await fetch(`${API}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: session!.refreshToken }) });
        if (!r.ok) { save(null); return false; }
        save(await r.json()); return true;
      } catch { return false; } finally { refreshing = null; }
    })();
    return refreshing;
  }

  async function request<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (session) headers.Authorization = `Bearer ${session.accessToken}`;
    let res: Response;
    try {
      res = await fetch(`${API}${path}`, { method, headers, body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined });
    } catch { throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection and try again.'); }
    if (res.status === 401 && retry && session && (await refresh())) return request<T>(method, path, body, false);
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'ERROR', data?.error?.message ?? 'Request failed', data?.error?.fields);
    return data as T;
  }

  return {
    get: <T = any>(p: string) => request<T>('GET', p),
    post: <T = any>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}),
    patch: <T = any>(p: string, b?: unknown) => request<T>('PATCH', p, b ?? {}),
    del: <T = any>(p: string) => request<T>('DELETE', p),
    upload: <T = any>(p: string, f: File) => { const fd = new FormData(); fd.append('file', f); return request<T>('POST', p, fd); },
    /** Fetch a protected file as an object URL (for private documents). */
    async blobUrl(path: string) {
      const go = () => fetch(`${API}${path}`, { headers: session ? { Authorization: `Bearer ${session.accessToken}` } : {} });
      let r = await go();
      if (r.status === 401 && (await refresh())) r = await go();
      if (!r.ok) throw new ApiError(r.status, 'ERROR', 'Could not load file');
      return URL.createObjectURL(await r.blob());
    },
    setSession: (s: Stored) => save(s),
    updateUser: (u: SessionUser) => session && save({ ...session, user: u }),
    async logout() {
      const rt = session?.refreshToken; save(null);
      if (rt) fetch(`${API}/auth/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) }).catch(() => {});
    },
    get user() { return session?.user ?? null; },
    get token() { return session?.accessToken ?? null; },
    onChange(fn: (u: SessionUser | null) => void) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
export type Client = ReturnType<typeof createClient>;
