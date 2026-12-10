import { createResource, createSignal, type Resource } from 'solid-js';
import { createClient } from '../lib/api';
import type { SessionUser } from '@lits/shared';

export const client = createClient('lits.app.session');
export const [user, setUser] = createSignal<SessionUser | null>(client.user);
client.onChange((u) => setUser(u));

export const isBusinessUser = () => user()?.role === 'SUPPLIER' || user()?.role === 'RETAILER';
export const isBuyerUser = () => user()?.role === 'CUSTOMER' || user()?.role === 'TRADESPERSON';

/* Search origin for distance (defaults to central London; "Use my location" sets real coordinates). */
export const [origin, setOrigin] = createSignal<{ lat: number; lng: number; label: string }>({ lat: 51.5074, lng: -0.1278, label: 'London, UK' });
export const originQS = () => `lat=${origin().lat}&lng=${origin().lng}`;
export function useMyLocation(): Promise<boolean> {
  return new Promise((res) => {
    if (!('geolocation' in navigator)) return res(false);
    navigator.geolocation.getCurrentPosition(
      (p) => { setOrigin({ lat: p.coords.latitude, lng: p.coords.longitude, label: 'Near me' }); res(true); },
      () => res(false), { timeout: 8000 },
    );
  });
}

/* Unread notification count + saved ids, refreshed on demand. */
export const [unread, setUnread] = createSignal(0);
/** Enquiries needing attention: new ones for a business, supplier replies for a buyer (badge on the Enquiries tab). */
export const [enqBadge, setEnqBadge] = createSignal(0);
export const [savedIds, setSavedIds] = createSignal<{ businessIds: string[]; productIds: string[] }>({ businessIds: [], productIds: [] });
export async function refreshBadges() {
  if (!client.user) return;
  try {
    const biz = isBusinessUser();
    const [n, s, e] = await Promise.all([client.get('/notifications?pageSize=1'), client.get('/me/saved/ids'), client.get(`/enquiries?as=${biz ? 'business' : 'buyer'}&pageSize=1`).catch(() => null)]);
    setUnread(n.unreadCount); setSavedIds(s); setEnqBadge(e?.counts?.[biz ? 'NEW' : 'REPLIED'] ?? 0);
  } catch { /* non-critical */ }
}

export function useApi<T = any>(path: () => string | null): [Resource<T | undefined>, { refetch: () => any }] {
  const [data, { refetch }] = createResource(path, (p) => client.get<T>(p));
  return [data, { refetch }];
}
