import { Show, For } from 'solid-js';
import { Heart, Star, MapPin, Phone, Package, Store, Cable, Lightbulb, Plug, LayoutGrid, Wrench, HardHat, Zap, Droplets, Fan, ArrowRight, BadgeCheck } from 'lucide-solid';
import { gbp, initials } from '../lib/format';
import { navigate } from '../lib/router';
import { client, refreshBadges, savedIds, user } from './state';
import { toast, toastErr } from '../lib/ui';

export const CAT_ICON: Record<string, any> = { cable: Cable, lightbulb: Lightbulb, plug: Plug, 'layout-grid': LayoutGrid, wrench: Wrench, 'hard-hat': HardHat, zap: Zap, droplets: Droplets, fan: Fan, package: Package };
/** Category photos from the design, keyed by category slug or name. */
const CAT_PHOTO: Record<string, string> = {
  'cables-and-wiring': 'cat-cables', 'Cables & Wiring': 'cat-cables', lighting: 'cat-lighting', Lighting: 'cat-lighting',
  'switches-and-sockets': 'cat-switches', 'Switches & Sockets': 'cat-switches', 'consumer-units': 'cat-consumer-units', 'Consumer Units': 'cat-consumer-units',
  'tools-and-equipment': 'cat-tools', 'Tools & Equipment': 'cat-tools',
};
/** Icon for a category by its name, for categories without a photo. */
export const catIconByName = (n: string) => ({ 'Cables & Wiring': Cable, Lighting: Lightbulb, 'Switches & Sockets': Plug, 'Consumer Units': LayoutGrid, 'Tools & Equipment': Wrench, Safety: HardHat, Switchgear: Zap, Plumbing: Droplets, HVAC: Fan } as Record<string, any>)[n] ?? Package;
export const catPhoto = (key: string) => (CAT_PHOTO[key] ? `/img/app/${CAT_PHOTO[key]}.webp` : null);

/** Category tile: the design's product photo when there is one, otherwise the category icon. */
export function CatTile(p: { name: string; slug?: string; icon?: string; label?: string; size?: 'sm' | 'md'; onClick?: () => void; active?: boolean }) {
  const src = () => catPhoto(p.slug ?? p.name) ?? catPhoto(p.name);
  const Icon = CAT_ICON[p.icon ?? 'package'] ?? Package;
  return (
    <button onClick={p.onClick} aria-pressed={p.active} class={`flex shrink-0 flex-col items-center gap-1.5 text-center text-[0.8125rem] font-medium leading-tight ${p.size === 'md' ? 'w-[4.6rem]' : 'w-[4.1rem]'}`}>
      <span class={`grid w-full place-items-center overflow-hidden rounded-2xl ${p.active ? 'bg-brand-100 ring-2 ring-brand-500' : 'bg-slate-100/80'} ${p.size === 'md' ? 'h-[4.4rem]' : 'h-[3.9rem]'}`}>
        <Show when={src()} fallback={<Icon size={28} class="text-slate-600" />}><img src={src()!} alt="" class="h-full w-full object-contain p-1" loading="lazy" /></Show>
      </span>
      <span class="line-clamp-2">{p.label ?? p.name}</span>
    </button>
  );
}

export function ProductImg(p: { src?: string | null; alt: string; class?: string; icon?: string; contain?: boolean }) {
  const Icon = CAT_ICON[p.icon ?? 'package'] ?? Package;
  return <Show when={p.src} fallback={<div class={`grid place-items-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400 ${p.class ?? ''}`} role="img" aria-label={p.alt}><Icon size={32} /></div>}><img src={p.src!} alt={p.alt} loading="lazy" class={`bg-[#f5f6f7] ${p.contain ? 'object-contain' : 'object-cover'} ${p.class ?? ''}`} /></Show>;
}
export const Avatar = (p: { name: string; src?: string | null; size?: number; class?: string }) => (
  <Show when={p.src} fallback={<span class={`grid shrink-0 place-items-center rounded-full bg-navy-900 font-bold text-white ${p.class ?? ''}`} style={{ width: `${(p.size ?? 40) / 16}rem`, height: `${(p.size ?? 40) / 16}rem`, 'font-size': `${((p.size ?? 40) * 0.36) / 16}rem` }} aria-hidden="true">{initials(p.name)}</span>}>
    <img src={p.src!} alt="" class={`shrink-0 rounded-full object-cover ${p.class ?? ''}`} style={{ width: `${(p.size ?? 40) / 16}rem`, height: `${(p.size ?? 40) / 16}rem` }} />
  </Show>
);
/** Supplier brand mark: its logo on white, or initials when it has none. */
export const BizLogo = (p: { name: string; src?: string | null; w?: number; h?: number; class?: string }) => (
  <Show when={p.src} fallback={<Avatar name={p.name} size={p.h ?? 32} class={p.class} />}>
    <span class={`grid shrink-0 place-items-center overflow-hidden rounded-md bg-white ${p.class ?? ''}`} style={{ width: `${(p.w ?? 64) / 16}rem`, height: `${(p.h ?? 28) / 16}rem` }}><img src={p.src!} alt={`${p.name} logo`} class="max-h-full max-w-full object-contain" /></span>
  </Show>
);
export const Stars = (p: { rating: number; count?: number; class?: string; long?: boolean }) => (
  <span class={`inline-flex items-center gap-1 text-sm ${p.class ?? ''}`}><Star size={15} class="fill-brand-500 text-brand-500" /><span class="font-medium text-slate-700">{p.rating ? p.rating.toFixed(1) : 'New'}</span><Show when={p.count}><span class="text-muted">({p.count}{p.long ? ` review${p.count === 1 ? '' : 's'}` : ''})</span></Show></span>
);
export const Dist = (p: { km?: number | null }) => <Show when={p.km != null}><span class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-slate-600"><span class="size-2 rounded-full bg-green-500" />{p.km} km</span></Show>;
export const OpenPill = (p: { open: { open: boolean; label: string } }) => {
  // "Open · Closes 5:30 PM" — the state in colour, the closing time in grey, as in the design.
  const parts = () => p.open.label.split(' · ');
  return <span class="inline-flex items-center gap-1.5 text-sm"><span class={`size-2.5 rounded-full ${p.open.open ? 'bg-green-500' : 'bg-slate-400'}`} /><span class={p.open.open ? 'font-medium text-green-600' : 'text-slate-500'}>{parts()[0]}</span><Show when={parts()[1]}><span class="text-slate-500">· {parts()[1]}</span></Show></span>;
};

export async function toggleSave(body: { businessId?: string; productId?: string }) {
  if (!user()) { navigate('/login'); return; }
  try { const r = await client.post('/me/saved', body); await refreshBadges(); toast(r.saved ? 'Saved' : 'Removed from saved'); } catch (e) { toastErr(e); }
}
export const HeartBtn = (p: { kind: 'businessId' | 'productId'; id: string; dark?: boolean; plain?: boolean }) => {
  const on = () => (p.kind === 'businessId' ? savedIds().businessIds : savedIds().productIds).includes(p.id);
  return <button onClick={(e) => { e.stopPropagation(); toggleSave({ [p.kind]: p.id }); }} class={`grid size-10 place-items-center rounded-full ${p.plain ? 'text-ink' : p.dark ? 'bg-black/40 text-white' : 'bg-white/90 text-ink shadow-sm'}`} aria-pressed={on()} aria-label={on() ? 'Remove from saved' : 'Save'}><Heart size={21} class={on() ? 'fill-red-500 text-red-500' : ''} /></button>;
};

const Chips = (p: { cats: string[]; max?: number }) => (
  <Show when={p.cats?.length}><div class="flex min-w-0 flex-nowrap gap-1.5 overflow-hidden whitespace-nowrap"><For each={p.cats.slice(0, p.max ?? 3)}>{(c) => <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{c.replace(' & Wiring', '').replace(' & Equipment', '').replace(' & Sockets', '')}</span>}</For><Show when={p.cats.length > (p.max ?? 3)}><span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs">+{p.cats.length - (p.max ?? 3)}</span></Show></div></Show>
);
const Cover = (p: { b: any; class: string }) => (
  <Show when={p.b.coverUrl} fallback={<div class={`grid place-items-center bg-gradient-to-br from-navy-800 to-navy-950 ${p.class}`}><Show when={p.b.logoUrl} fallback={<Store size={40} class="text-white/30" />}><img src={p.b.logoUrl} alt="" class="max-h-[45%] max-w-[70%] rounded-md bg-white object-contain p-1.5" /></Show></div>}>
    <img src={p.b.coverUrl} alt={`${p.b.name} store front`} class={`object-cover ${p.class}`} loading="lazy" />
  </Show>
);

/** Home carousel card: store photo, rating, opening state, distance, categories, Call + View Profile. */
export function SupplierCard(p: { b: any; compact?: boolean }) {
  const b = p.b;
  return (
    <article class={`flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm ${p.compact ? 'w-[17.5rem] shrink-0' : ''}`}>
      <div class="relative"><Cover b={b} class="h-32 w-full" /><div class="absolute right-2 top-2"><HeartBtn kind="businessId" id={b.id} dark /></div></div>
      <div class="flex flex-1 flex-col gap-1.5 p-3.5">
        <h3 class="flex min-w-0 items-center gap-1 text-lg font-bold"><span class="truncate">{b.name}</span><Show when={b.verified}><BadgeCheck size={17} class="shrink-0 fill-brand-500 text-white" aria-label="Verified" /></Show></h3>
        <Stars rating={b.rating} count={b.reviewCount} class="text-base" />
        <p><OpenPill open={b.open} /></p>
        <p class="flex items-center gap-1.5 text-sm text-slate-600"><MapPin size={15} />{b.distanceKm != null ? `${b.distanceKm} km · ` : ''}{b.city ?? 'UK'}</p>
        <div class="pt-0.5"><Chips cats={b.categories} max={2} /></div>
        <div class="mt-auto grid grid-cols-[auto_1fr] gap-2 pt-1.5">
          <a href={b.phone ? `tel:${b.phone}` : undefined} class={`btn btn-outline px-5 ${b.phone ? '' : 'pointer-events-none opacity-50'}`} aria-label={`Call ${b.name}`}><Phone size={17} class="fill-current" />Call</a>
          <button class="btn btn-primary" onClick={() => navigate(`/suppliers/${b.id}`)}>View Profile</button>
        </div>
      </div>
    </article>
  );
}

/** Supplier list row (map / list view): photo left, details, heart and View on the right. */
export function SupplierRow(p: { b: any }) {
  const b = p.b;
  return (
    <article class="relative flex gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
      <button class="shrink-0" onClick={() => navigate(`/suppliers/${b.id}`)} aria-label={`Open ${b.name}`}><Cover b={b} class="h-[5.6rem] w-[6.4rem] rounded-xl" /></button>
      <div class="min-w-0 flex-1 space-y-0.5 pr-1">
        <h3 class="truncate pr-9 text-[1.0625rem] font-bold">{b.name}</h3>
        <div class="flex items-center gap-2"><Show when={b.logoUrl}><BizLogo name={b.name} src={b.logoUrl} w={52} h={20} class="border border-slate-100" /></Show><Stars rating={b.rating} count={b.reviewCount} /></div>
        <p><OpenPill open={b.open} /></p>
        <p class="flex items-center gap-1 truncate text-sm text-slate-600"><MapPin size={14} class="shrink-0" />{b.distanceKm != null ? `${b.distanceKm} km · ` : ''}{b.city ?? 'UK'}</p>
        <div class="flex items-center gap-2 pt-1"><div class="min-w-0 flex-1"><Chips cats={b.categories} max={1} /></div><button class="btn btn-primary shrink-0 px-3.5 py-2" onClick={() => navigate(`/suppliers/${b.id}`)}>View <ArrowRight size={16} /></button></div>
      </div>
      <div class="absolute right-1.5 top-1.5"><HeartBtn kind="businessId" id={b.id} plain /></div>
    </article>
  );
}

/** Product grid card: photo, name, variant, supplier logo + rating + distance, price per unit, View Details. */
export function ProductCard(p: { p: any; icon?: string }) {
  const x = p.p;
  return (
    <article class="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
      <div class="relative"><ProductImg src={x.imageUrls?.[0]} alt={x.name} icon={p.icon} contain class="aspect-[4/3] w-full rounded-xl" /><div class="absolute right-1 top-1"><HeartBtn kind="productId" id={x.id} plain /></div></div>
      <div class="flex flex-1 flex-col gap-0.5 px-1 pb-1 pt-2">
        <h3 class="truncate text-[0.9375rem] font-bold leading-tight">{x.name}</h3>
        <p class="truncate text-xs text-slate-500">{x.subtitle}</p>
        <div class="mt-1.5 flex items-center gap-2"><BizLogo name={x.business.name} src={x.business.logoUrl} w={40} h={22} /><div class="min-w-0 flex-1"><p class="truncate text-xs font-semibold">{x.business.name}</p><p class="flex flex-wrap items-center gap-x-1.5 text-xs"><Stars rating={x.business.rating} count={x.business.reviewCount} class="!text-xs" /><Dist km={x.business.distanceKm} /></p></div></div>
        <p class="mt-auto whitespace-nowrap pt-2 leading-none"><b class="text-[1.05rem]">{gbp(x.price)}</b> <span class="text-[0.7rem] text-slate-500">per {x.unit}</span></p>
        <button class="mt-2 w-full rounded-lg bg-brand-500 py-2 text-[0.8125rem] font-bold text-navy-900" onClick={() => navigate(`/products/${x.id}`)}>View Details</button>
      </div>
    </article>
  );
}

/** Small product tile used in horizontal rows (home "Featured Products", supplier "Featured Products"). */
export function MiniProduct(p: { p: any; onAdd?: () => void }) {
  const x = p.p;
  return (
    <article class="relative w-[9.6rem] shrink-0 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
      <button class="block w-full text-left" onClick={() => navigate(`/products/${x.id}`)}>
        <ProductImg src={x.imageUrls?.[0]} alt={x.name} contain class="h-20 w-full rounded-lg" />
        <b class="mt-1.5 block truncate text-sm">{x.name}</b><span class="block truncate text-xs text-slate-500">{x.subtitle}</span>
      </button>
      <div class="mt-1 flex items-center justify-between"><b>{gbp(x.price)}</b><Show when={p.onAdd}><button class="grid size-8 place-items-center rounded-full bg-[#fde700] text-navy-900" onClick={p.onAdd} aria-label={`Add ${x.name} to enquiry`}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg></button></Show></div>
      <div class="absolute right-1 top-1"><HeartBtn kind="productId" id={x.id} plain /></div>
    </article>
  );
}
