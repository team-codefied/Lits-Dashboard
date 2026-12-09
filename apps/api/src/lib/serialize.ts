import { haversineKm, num, openStatus } from './util.js';

type Biz = {
  id: string; slug: string; name: string; type: string; tagline: string | null; city: string | null; addressLine?: string | null; postcode?: string | null;
  logoUrl: string | null; coverUrl: string | null; ratingAvg: number; ratingCount: number; verification: string; suspended?: boolean;
  lat: number | null; lng: number | null; openDays: string; opensAt: string; closesAt: string; services?: string[];
  categories?: { id: string; name: string; slug: string }[];
};
export type Origin = { lat: number; lng: number } | null;

export function distanceKm(b: { lat: number | null; lng: number | null }, o: Origin) {
  if (!o || b.lat == null || b.lng == null) return null;
  return Math.round(haversineKm(o.lat, o.lng, b.lat, b.lng) * 10) / 10;
}

export function bizCard(b: Biz, o: Origin = null) {
  return {
    id: b.id, slug: b.slug, name: b.name, type: b.type, tagline: b.tagline, city: b.city, addressLine: b.addressLine ?? null, postcode: b.postcode ?? null,
    logoUrl: b.logoUrl, coverUrl: b.coverUrl, rating: Math.round(b.ratingAvg * 10) / 10, reviewCount: b.ratingCount,
    verified: b.verification === 'VERIFIED', lat: b.lat, lng: b.lng, distanceKm: distanceKm(b, o),
    open: openStatus(b), categories: (b.categories ?? []).map((c) => c.name), services: b.services ?? [],
  };
}

type Prod = {
  id: string; name: string; subtitle: string | null; sku: string; brand: string | null; price: unknown; unit: string; stock: number;
  status: string; imageUrls: string[]; featured: boolean; categoryId: string; createdAt: Date; description?: string | null; specs?: unknown;
  business: Biz; category?: { id: string; name: string; slug: string };
};
export function productCard(p: Prod, o: Origin = null) {
  return {
    id: p.id, name: p.name, subtitle: p.subtitle, sku: p.sku, brand: p.brand, price: num(p.price), unit: p.unit, stock: p.stock,
    inStock: p.stock > 0, status: p.status, imageUrls: p.imageUrls, featured: p.featured, categoryId: p.categoryId, category: p.category?.name,
    business: { id: p.business.id, name: p.business.name, logoUrl: p.business.logoUrl, rating: Math.round(p.business.ratingAvg * 10) / 10, reviewCount: p.business.ratingCount, verified: p.business.verification === 'VERIFIED', city: p.business.city, distanceKm: distanceKm(p.business, o), open: openStatus(p.business) },
  };
}
export function productDetail(p: Prod, o: Origin = null) {
  return { ...productCard(p, o), description: p.description, specs: p.specs ?? {}, createdAt: p.createdAt };
}

export function originFrom(q: { lat?: string; lng?: string }): Origin {
  const lat = Number(q.lat), lng = Number(q.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && q.lat !== undefined && q.lng !== undefined ? { lat, lng } : null;
}
