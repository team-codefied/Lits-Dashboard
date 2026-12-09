import { Show, For } from 'solid-js';
import { Heart, Star, MapPin, Phone, Package, Store, Cable, Lightbulb, Plug, LayoutGrid, Wrench, HardHat, Zap, Droplets, Fan } from 'lucide-solid';
import { gbp, initials } from '../lib/format';
import { navigate } from '../lib/router';
import { client, refreshBadges, savedIds, user } from './state';
import { toast, toastErr } from '../lib/ui';

export const CAT_ICON: Record<string, any> = { cable: Cable, lightbulb: Lightbulb, plug: Plug, 'layout-grid': LayoutGrid, wrench: Wrench, 'hard-hat': HardHat, zap: Zap, droplets: Droplets, fan: Fan, package: Package };

export function ProductImg(p: { src?: string | null; alt: string; class?: string; icon?: string }) {
  const Icon = CAT_ICON[p.icon ?? 'package'] ?? Package;
  return <Show when={p.src} fallback={<div class={`grid place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400 ${p.class ?? ''}`} role="img" aria-label={p.alt}><Icon size={32} /></div>}><img src={p.src!} alt={p.alt} loading="lazy" class={`object-cover ${p.class ?? ''}`} /></Show>;
}
export const Avatar = (p: { name: string; src?: string | null; size?: number; class?: string }) => (
  <Show when={p.src} fallback={<span class={`grid shrink-0 place-items-center rounded-full bg-navy-900 font-bold text-white ${p.class ?? ''}`} style={{ width: `${p.size ?? 40}px`, height: `${p.size ?? 40}px`, 'font-size': `${(p.size ?? 40) * 0.36}px` }} aria-hidden="true">{initials(p.name)}</span>}>
    <img src={p.src!} alt="" class={`shrink-0 rounded-full object-cover ${p.class ?? ''}`} style={{ width: `${p.size ?? 40}px`, height: `${p.size ?? 40}px` }} />
  </Show>
);
export const Stars = (p: { rating: number; count?: number }) => (
  <span class="inline-flex items-center gap-1 text-sm"><Star size={14} class="fill-brand-500 text-brand-500" /><b>{p.rating ? p.rating.toFixed(1) : 'New'}</b><Show when={p.count}><span class="text-muted">({p.count})</span></Show></span>
);
export const OpenPill = (p: { open: { open: boolean; label: string } }) => <span class={`inline-flex items-center gap-1.5 text-sm font-medium ${p.open.open ? 'text-green-600' : 'text-slate-500'}`}><span class="size-2 rounded-full bg-current" />{p.open.label}</span>;

export async function toggleSave(body: { businessId?: string; productId?: string }) {
  if (!user()) { navigate('/login'); return; }
  try { const r = await client.post('/me/saved', body); await refreshBadges(); toast(r.saved ? 'Saved' : 'Removed from saved'); } catch (e) { toastErr(e); }
}
export const HeartBtn = (p: { kind: 'businessId' | 'productId'; id: string; dark?: boolean }) => {
  const on = () => (p.kind === 'businessId' ? savedIds().businessIds : savedIds().productIds).includes(p.id);
  return <button onClick={(e) => { e.stopPropagation(); toggleSave({ [p.kind]: p.id }); }} class={`grid size-10 place-items-center rounded-full ${p.dark ? 'bg-black/40 text-white' : 'bg-white/90 text-ink shadow-sm'}`} aria-pressed={on()} aria-label={on() ? 'Remove from saved' : 'Save'}><Heart size={19} class={on() ? 'fill-red-500 text-red-500' : ''} /></button>;
};

export function SupplierCard(p: { b: any; compact?: boolean }) {
  const b = p.b;
  return (
    <article class={`card overflow-hidden ${p.compact ? 'w-72 shrink-0' : ''}`}>
      <div class="relative h-32 bg-gradient-to-br from-navy-800 to-navy-700">
        <Show when={b.coverUrl} fallback={<div class="grid h-full place-items-center text-white/30"><Store size={44} /></div>}><img src={b.coverUrl} alt="" class="size-full object-cover" /></Show>
        <div class="absolute right-2 top-2"><HeartBtn kind="businessId" id={b.id} /></div>
      </div>
      <div class="space-y-1.5 p-3">
        <h3 class="truncate text-lg font-extrabold">{b.name}</h3>
        <div class="flex items-center gap-2"><Stars rating={b.rating} count={b.reviewCount} /></div>
        <OpenPill open={b.open} />
        <p class="flex items-center gap-1 text-sm text-muted"><MapPin size={14} />{b.distanceKm != null ? `${b.distanceKm} km · ` : ''}{b.city ?? 'UK'}</p>
        <Show when={b.categories?.length}><div class="flex flex-wrap gap-1.5 pt-1"><For each={b.categories.slice(0, 3)}>{(c: string) => <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{c}</span>}</For><Show when={b.categories.length > 3}><span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs">+{b.categories.length - 3}</span></Show></div></Show>
        <div class="grid grid-cols-[auto_1fr] gap-2 pt-2">
          <a href={b.phone ? `tel:${b.phone}` : undefined} class={`btn btn-outline ${b.phone ? '' : 'pointer-events-none opacity-50'}`} aria-label={`Call ${b.name}`}><Phone size={16} />Call</a>
          <button class="btn btn-primary" onClick={() => navigate(`/suppliers/${b.id}`)}>View Profile</button>
        </div>
      </div>
    </article>
  );
}

export function ProductCard(p: { p: any; icon?: string }) {
  const x = p.p;
  return (
    <article class="card flex flex-col overflow-hidden" >
      <div class="relative"><ProductImg src={x.imageUrls?.[0]} alt={x.name} icon={p.icon} class="h-32 w-full" /><div class="absolute right-2 top-2"><HeartBtn kind="productId" id={x.id} /></div></div>
      <div class="flex flex-1 flex-col gap-1 p-3">
        <h3 class="font-extrabold leading-tight">{x.name}</h3>
        <p class="truncate text-xs text-muted">{x.subtitle}</p>
        <div class="flex items-center gap-1.5 text-xs"><b class="truncate">{x.business.name}</b><span class={x.inStock ? 'text-green-600' : 'text-red-500'}>● {x.inStock ? 'In stock' : 'Out of stock'}</span></div>
        <p class="flex items-center gap-1 text-xs text-muted"><Stars rating={x.business.rating} count={x.business.reviewCount} />{x.business.distanceKm != null && <>· {x.business.distanceKm} km</>}</p>
        <div class="mt-auto flex items-end justify-between gap-2 pt-2"><p><b class="text-lg">{gbp(x.price)}</b> <span class="text-xs text-muted">per {x.unit}</span></p></div>
        <button class="btn btn-primary w-full py-2" onClick={() => navigate(`/products/${x.id}`)}>View Details</button>
      </div>
    </article>
  );
}
