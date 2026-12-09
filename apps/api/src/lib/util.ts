import crypto from 'node:crypto';

export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
export const randomToken = () => crypto.randomBytes(32).toString('base64url');
export const otp6 = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
export const num = (d: unknown) => (d == null ? 0 : Number(d));
export const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'business';

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Is a business open right now (Europe/London)? openDays like "Mon - Sat". */
export function openStatus(b: { openDays: string; opensAt: string; closesAt: string }, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
  const wd = parts.find((p) => p.type === 'weekday')!.value.slice(0, 3);
  const hh = parts.find((p) => p.type === 'hour')!.value, mm = parts.find((p) => p.type === 'minute')!.value;
  const cur = `${hh === '24' ? '00' : hh}:${mm}`;
  const m = b.openDays.match(/(\w{3})\s*-\s*(\w{3})/);
  let dayOpen = true;
  if (m) {
    const a = DAYS.indexOf(m[1]!), z = DAYS.indexOf(m[2]!), d = DAYS.indexOf(wd);
    dayOpen = a <= z ? d >= a && d <= z : d >= a || d <= z;
  }
  const open = dayOpen && cur >= b.opensAt && cur < b.closesAt;
  return { open, closesAt: b.closesAt, label: open ? `Open · Closes ${fmt12(b.closesAt)}` : 'Closed' };
}
function fmt12(t: string) {
  const [h, m] = t.split(':').map(Number) as [number, number];
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}
