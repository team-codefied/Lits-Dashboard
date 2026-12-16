import { createSignal, For, Show, createResource, Suspense, batch } from 'solid-js';
import { Search, SlidersHorizontal, MapPin, ChevronDown, ArrowRight, List, LayoutGrid, Share2, Phone, Navigation, Globe, MessageSquare, Plus, Minus, Clock, Truck, Wrench, Locate, ShieldCheck, Store, Package, Heart, ChevronRight, BadgeCheck, Box, Palette, Settings, Tag, FileText, ShoppingCart, Bell, Ruler, Zap, Headphones } from 'lucide-solid';
import { navigate, query, back } from '../lib/router';
import { gbp } from '../lib/format';
import { Empty, ErrorBox, Modal, SkeletonList, Spinner, debounced, toast, toastErr, Field } from '../lib/ui';
import { client, origin, originQS, setOrigin, useApi, useMyLocation, user, savedIds } from './state';
import { BackButton, BellButton, TopBar } from './chrome';
import { CAT_ICON, HeartBtn, OpenPill, ProductCard, ProductImg, Stars, SupplierCard, SupplierRow, Avatar, BizLogo, CatTile, MiniProduct, Dist, catPhoto, catIconByName } from './cards';
import Logo from './applogo';
import { usePaged } from './paged';
import { EnquiryModal } from './enquire';
import SupplierMap from './map';

/** "07:00" → "7:00 AM", as the design writes opening hours. */
const t12 = (t?: string | null) => { const m = /^(\d{1,2}):(\d{2})/.exec(t ?? ''); if (!m) return t ?? ''; const h = Number(m[1]); return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`; };
const ArrowLeftIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>;

const locate = async () => { const ok = await useMyLocation(); toast(ok ? 'Using your location' : 'Location is off or not allowed — showing suppliers near London', ok ? 'ok' : 'err'); };

const Hero = () => {
  const [q, setQ] = createSignal('');
  return (
    <div class="relative overflow-hidden bg-navy-950 px-4 pb-10 pt-2 text-white safe-top">
      <img src="/img/app/home-hero.webp" alt="" class="hero-photo pointer-events-none absolute right-0 top-0 h-[80%] w-[62%] object-cover object-[30%_15%]" />
      <div class="relative flex items-center justify-between gap-2">
        <Logo dark size={32} />
        <button class="flex min-w-0 items-center gap-1.5 text-left" onClick={() => navigate('/suppliers?view=map')} aria-label="Location: open the supplier map"><MapPin class="shrink-0 fill-brand-500 text-navy-950" size={22} /><span class="truncate font-semibold">{origin().label}</span><ChevronDown size={16} class="shrink-0" /></button>
        <BellButton dark />
      </div>
      <h1 class="relative mt-5 text-[2.2rem] font-extrabold leading-[1.1]">Everything<br />you need, from <span class="whitespace-nowrap text-brand-500">local suppliers</span>.</h1>
      <p class="relative mt-2 text-slate-200">Find. Compare. Connect.</p>
      <form class="relative mt-5 flex items-center gap-2 rounded-2xl bg-white p-1.5 text-ink shadow-lg" onSubmit={(e) => { e.preventDefault(); navigate(`/products${q() ? `?q=${encodeURIComponent(q())}` : ''}`); }} role="search">
        <Search size={21} class="ml-3 shrink-0 text-ink" /><input class="min-h-11 flex-1 bg-transparent text-[0.9375rem] outline-none" placeholder="Search products, suppliers or brands..." aria-label="Search" value={q()} onInput={(e) => setQ(e.currentTarget.value)} />
        <button type="button" class="grid size-11 place-items-center rounded-xl text-ink" onClick={() => navigate('/products?filters=1')} aria-label="Filters"><SlidersHorizontal size={21} /></button>
      </form>
    </div>
  );
};

export function Home() {
  const [cats] = useApi<{ items: any[] }>(() => '/categories');
  const near = usePaged((p) => `/businesses?type=SUPPLIER&pageSize=6&page=${p}&${originQS()}`, 6);
  const feat = usePaged((p) => `/products?featured=true&pageSize=8&page=${p}&${originQS()}`, 8);
  return (
    <div>
      <Hero />
      <div class="relative -mt-5 rounded-t-3xl bg-white px-4 pt-4">
        <div class="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
          <For each={cats()?.items.slice(0, 5)}>{(c) => <CatTile name={c.name} slug={c.slug} icon={c.icon} label={c.name.replace(' & ', ' & ')} onClick={() => navigate(`/products?category=${c.slug}`)} />}</For>
          <button onClick={() => navigate('/products')} class="flex w-[4.1rem] shrink-0 flex-col items-center gap-1.5 text-[0.8125rem] font-medium"><span class="grid h-[3.9rem] w-full place-items-center rounded-2xl bg-slate-100/80"><LayoutGrid size={28} class="fill-navy-900 text-navy-900" /></span>View All</button>
        </div>
        <section class="relative mt-5 overflow-hidden rounded-2xl bg-navy-950 text-white">
          <img src="/img/app/promo.webp" alt="" class="absolute inset-y-0 right-0 h-full w-[52%] object-cover object-left" style="-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 30%);mask-image:linear-gradient(90deg,transparent 0,#000 30%)" />
          <div class="relative max-w-[58%] p-4"><h2 class="text-[1.2rem] font-extrabold leading-tight">Find trusted electrical suppliers near you</h2><p class="mt-1.5 text-[0.8125rem] leading-snug text-slate-200">Compare products, check availability and get in touch directly.</p><button class="btn btn-primary mt-3 whitespace-nowrap px-3.5 text-[0.875rem]" onClick={() => navigate('/suppliers')}>Browse Suppliers <ArrowRight size={17} /></button></div>
          <ul class="absolute bottom-3 right-3 space-y-1.5 rounded-xl bg-navy-950/75 px-2.5 py-2 text-[0.72rem] font-medium leading-none backdrop-blur-sm" aria-label="Why LITS">
            <li class="flex items-center gap-1.5 whitespace-nowrap"><MapPin size={15} class="shrink-0 fill-brand-500 text-navy-950" />Local Suppliers</li>
            <li class="flex items-center gap-1.5 whitespace-nowrap"><Box size={15} class="shrink-0 text-brand-500" />Real-time Availability</li>
            <li class="flex items-center gap-1.5 whitespace-nowrap"><MessageSquare size={15} class="shrink-0 text-brand-500" />Quick Enquiries</li>
          </ul>
        </section>
        <div class="mb-3 mt-6 flex items-center justify-between"><h2 class="text-[1.4rem] font-extrabold">Nearby Suppliers</h2><a href="#/suppliers" class="flex items-center gap-1 font-medium">View All <ChevronRight size={18} /></a></div>
        <Show when={!near.loading() || near.items().length} fallback={<SkeletonList n={1} h="h-72" />}>
          <Show when={!near.error()} fallback={<ErrorBox error={near.error()} retry={near.reload} />}><Show when={near.items().length} fallback={<Empty title="No suppliers yet" text="Local suppliers will appear here as they join LITS." />}><div class="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2"><For each={near.items()}>{(b) => <SupplierCard b={b} compact />}</For></div></Show></Show>
        </Show>
        <div class="mb-3 mt-6 flex items-center justify-between"><h2 class="text-[1.4rem] font-extrabold">Featured Products</h2><a href="#/products" class="flex items-center gap-1 font-medium">View All <ChevronRight size={18} /></a></div>
        <Show when={!feat.loading() || feat.items().length} fallback={<SkeletonList n={1} h="h-40" />}>
          <Show when={feat.items().length} fallback={<Empty title="No products yet" text="Products from local suppliers will appear here." />}><div class="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-4"><For each={feat.items()}>{(p) => <MiniProduct p={p} />}</For></div></Show>
        </Show>
      </div>
    </div>
  );
}

export function Products() {
  const q0 = query();
  const [search, setSearch] = createSignal(q0.get('q') ?? '');
  const [cat, setCat] = createSignal(q0.get('category') ?? '');
  const [brand, setBrand] = createSignal(''); const [minP, setMinP] = createSignal(''); const [maxP, setMaxP] = createSignal('');
  const [sort, setSort] = createSignal('newest'); const [inStock, setInStock] = createSignal(false);
  const [grid, setGrid] = createSignal(true); const [fOpen, setFOpen] = createSignal(q0.get('filters') === '1');
  const dq = debounced(search, 350);
  const [cats] = useApi<{ items: any[] }>(() => '/categories');
  const [brands] = useApi<{ items: string[] }>(() => '/products/brands');
  const list = usePaged((p) => {
    const u = new URLSearchParams({ page: String(p), pageSize: '12', sort: sort(), lat: String(origin().lat), lng: String(origin().lng) });
    if (dq()) u.set('q', dq()); if (cat()) u.set('category', cat()); if (brand()) u.set('brand', brand());
    if (minP()) u.set('minPrice', minP()); if (maxP()) u.set('maxPrice', maxP()); if (inStock()) u.set('inStock', 'true');
    return `/products?${u}`;
  });
  const activeFilters = () => [brand(), minP(), maxP(), inStock() ? 'x' : ''].filter(Boolean).length;
  const reset = () => batch(() => { setBrand(''); setMinP(''); setMaxP(''); setInStock(false); setSort('newest'); });
  return (
    <div>
      <div class="bg-[#f7f8fa] px-4 pb-1 pt-2 safe-top"><div class="flex items-center justify-between"><Logo size={30} /><div class="flex items-center gap-2"><button class="relative grid size-11 place-items-center rounded-full text-ink" onClick={() => navigate('/enquiries')} aria-label="My enquiries"><ShoppingCart size={24} /></button><BellButton plain /></div></div>
        <div class="mt-3 flex items-start justify-between gap-3"><div><h1 class="text-[1.85rem] font-extrabold leading-tight">Browse Products</h1><p class="text-slate-500">Find the right products from trusted suppliers</p></div><button class="btn btn-outline shrink-0 bg-white px-3 py-2" onClick={() => navigate('/suppliers?view=map')}><MapPin size={18} /> Map View</button></div>
        <div class="relative mt-4"><Search size={20} class="absolute left-3.5 top-3.5 text-ink" /><input class="input bg-white pl-11" type="search" placeholder="Search products, suppliers or brands..." aria-label="Search products" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} /></div>
        <div class="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          <button onClick={() => setCat('')} aria-pressed={!cat()} class={`flex w-[4.3rem] shrink-0 flex-col items-center gap-1.5 rounded-2xl border px-1 py-2.5 text-xs font-medium ${!cat() ? 'border-brand-200 bg-brand-100' : 'border-slate-200 bg-white'}`}><LayoutGrid size={24} />All</button>
          <For each={cats()?.items}>{(c) => { const I = CAT_ICON[c.icon] ?? Package; return <button onClick={() => setCat(cat() === c.slug ? '' : c.slug)} aria-pressed={cat() === c.slug} class={`flex w-[4.3rem] shrink-0 flex-col items-center gap-1.5 rounded-2xl border px-1 py-2.5 text-center text-xs font-medium ${cat() === c.slug ? 'border-brand-200 bg-brand-100' : 'border-slate-200 bg-white'}`}><I size={24} stroke-width={1.6} /><span class="line-clamp-1">{c.name.split(' ')[0]}</span></button>; }}</For>
        </div>
        <div class="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 text-sm font-medium">
          <button class="flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5" onClick={locate}><MapPin size={18} />{origin().label === 'London, UK' ? 'Location' : origin().label}<ChevronDown size={16} /></button>
          <label class="relative flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-2"><Tag size={18} /><select class="appearance-none bg-transparent pr-5 outline-none" aria-label="Brand" value={brand()} onChange={(e) => setBrand(e.currentTarget.value)}><option value="">Brand</option><For each={brands()?.items}>{(b) => <option>{b}</option>}</For></select><ChevronDown size={16} class="pointer-events-none absolute right-2" /></label>
          <button class={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2.5 ${minP() || maxP() || inStock() ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white'}`} onClick={() => setFOpen(true)}><Tag size={18} />Price Range<ChevronDown size={16} /></button>
          <label class="relative flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-2"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" /></svg><select class="appearance-none bg-transparent pr-5 outline-none" aria-label="Sort by" value={sort()} onChange={(e) => setSort(e.currentTarget.value)}><option value="newest">Sort by</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="nearest">Nearest</option></select><ChevronDown size={16} class="pointer-events-none absolute right-2" /></label>
        </div>
        <div class="mt-3 flex items-center justify-between"><p class="text-sm text-slate-500" aria-live="polite">{list.loading() && !list.items().length ? 'Searching…' : `${list.total()} product${list.total() === 1 ? '' : 's'} found`}</p>
          <div class="flex gap-1"><button class={`grid size-10 place-items-center rounded-lg ${grid() ? 'bg-brand-100' : ''}`} onClick={() => setGrid(true)} aria-label="Grid view" aria-pressed={grid()}><LayoutGrid size={18} /></button><button class={`grid size-10 place-items-center rounded-lg ${!grid() ? 'bg-brand-100' : ''}`} onClick={() => setGrid(false)} aria-label="List view" aria-pressed={!grid()}><List size={18} /></button></div></div>
      </div>
      <div class="px-4 pb-4">
        <Show when={!list.error()} fallback={<ErrorBox error={list.error()} retry={list.reload} />}>
          <Show when={list.items().length || list.loading()} fallback={<Empty title="No products found" text="Try a different search or clear your filters." action={<button class="btn btn-outline" onClick={() => { setSearch(''); setCat(''); reset(); }}>Clear all</button>} />}>
            <Show when={list.items().length} fallback={<SkeletonList n={3} h="h-48" />}>
              <div class={grid() ? 'grid grid-cols-2 gap-3' : 'space-y-3'}><For each={list.items()}>{(p) => grid() ? <ProductCard p={p} /> : (
                <article class="card flex gap-3 p-3"><ProductImg src={p.imageUrls[0]} alt={p.name} class="size-24 shrink-0 rounded-xl" /><div class="min-w-0 flex-1"><h3 class="truncate font-extrabold">{p.name}</h3><p class="truncate text-xs text-muted">{p.subtitle}</p><p class="mt-1 truncate text-xs"><b>{p.business.name}</b> <Stars rating={p.business.rating} /></p><div class="mt-2 flex items-center justify-between"><b>{gbp(p.price)}<span class="text-xs font-normal text-muted"> /{p.unit}</span></b><button class="btn btn-primary px-3 py-1.5" onClick={() => navigate(`/products/${p.id}`)}>View</button></div></div></article>)}</For></div>
              <Show when={list.hasMore()}><button class="btn btn-outline mt-4 w-full" onClick={list.more} disabled={list.loading()}>{list.loading() ? <Spinner /> : 'Load more'}</button></Show>
            </Show>
          </Show>
        </Show>
      </div>
      <Modal open={fOpen()} onClose={() => setFOpen(false)} title="Price & stock" sheet>
        <div class="space-y-4">
          <Field label="Brand"><select class="input" value={brand()} onChange={(e) => setBrand(e.currentTarget.value)}><option value="">All brands</option><For each={brands()?.items}>{(b) => <option>{b}</option>}</For></select></Field>
          <div class="grid grid-cols-2 gap-3"><Field label="Min price (£)"><input class="input" type="number" min="0" inputmode="decimal" value={minP()} onInput={(e) => setMinP(e.currentTarget.value)} /></Field><Field label="Max price (£)"><input class="input" type="number" min="0" inputmode="decimal" value={maxP()} onInput={(e) => setMaxP(e.currentTarget.value)} /></Field></div>
          <label class="flex items-center gap-3"><input type="checkbox" class="size-5 accent-amber-500" checked={inStock()} onChange={(e) => setInStock(e.currentTarget.checked)} /><span class="font-medium">In stock only</span></label>
          <div class="flex gap-3"><button class="btn btn-outline flex-1" onClick={reset}>Reset</button><button class="btn btn-primary flex-1" onClick={() => setFOpen(false)}>Show results</button></div>
        </div>
      </Modal>
    </div>
  );
}

export function ProductDetail(p: { id: string }) {
  const [data, { refetch }] = createResource(() => p.id, (id) => client.get(`/products/${id}?${originQS()}`));
  const [qty, setQty] = createSignal(1); const [tab, setTab] = createSignal('Overview'); const [enq, setEnq] = createSignal(false); const [more, setMore] = createSignal(false); const [img, setImg] = createSignal(0);
  // The product photos sit on their own light backdrop; tint the gallery area with that colour so the photo blends
  // into the page (as in the design) instead of showing as a grey box.
  const [tint, setTint] = createSignal<string | null>(null);
  const sample = (el: HTMLImageElement) => { try { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d')!; g.drawImage(el, 2, 2, 1, 1, 0, 0, 1, 1); const [r, gg, b] = g.getImageData(0, 0, 1, 1).data; setTint(`rgb(${r},${gg},${b})`); } catch { setTint(null); } };
  const share = async (name: string) => { const url = location.href; try { if (navigator.share) await navigator.share({ title: name, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch { /* cancelled */ } };
  // The four headline facts shown as tiles (design: Length, Colour, Type, Brand); falls back to whatever specs exist.
  const SPEC_ICON: Record<string, any> = { Length: Box, Colour: Palette, Type: Settings, Brand: Tag, Size: Ruler, Wattage: Zap, Power: Zap, Rating: Zap };
  const tiles = (d: any) => {
    const specs = d.specs as Record<string, string>;
    const pick = ['Length', 'Colour', 'Type'].filter((k) => specs[k]).map((k) => [k, specs[k]!] as const);
    const rest = Object.entries(specs).filter(([k]) => !pick.some(([pk]) => pk === k));
    return [...pick, ...(d.brand ? [['Brand', d.brand] as const] : []), ...rest].slice(0, 4);
  };
  return (
    <Suspense fallback={<SkeletonList n={3} h="h-48" />}>
      <Show when={!data.error} fallback={<><TopBar title="Product" backTo="/products" /><ErrorBox error={data.error} retry={refetch} /></>}>
        <Show when={data()}>{(d) => (
          <div class="bg-[#f7f8fa] pb-6">
            <div class="relative px-4 pb-3 pt-4 safe-top" style={{ background: tint() ? `linear-gradient(${tint()} 0, ${tint()} 82%, #f7f8fa 100%)` : undefined }}>
              <div class="absolute inset-x-4 top-4 z-10 flex items-center justify-between"><button class="grid size-12 place-items-center rounded-full bg-white shadow" onClick={() => back('/products')} aria-label="Back"><ArrowLeftIcon /></button><div class="flex gap-2"><span class="rounded-full bg-white shadow"><HeartBtn kind="productId" id={d().id} plain /></span><button class="grid size-10 place-items-center rounded-full bg-white shadow" onClick={() => share(d().name)} aria-label="Share"><Share2 size={19} /></button></div></div>
              <div class="flex gap-3">
                <Show when={d().imageUrls.length > 1}><div class="mt-16 flex w-[4.3rem] shrink-0 flex-col gap-2">{d().imageUrls.slice(0, 4).map((u: string, i: number) => <button onClick={() => setImg(i)} class={`overflow-hidden rounded-xl border-2 bg-white p-0.5 ${img() === i ? 'border-brand-500' : 'border-slate-200'}`} aria-label={`Image ${i + 1}`} aria-pressed={img() === i}><img src={u} alt="" class="aspect-square w-full rounded-lg object-contain" /></button>)}</div></Show>
                <div class="mt-16 min-w-0 flex-1"><Show when={d().imageUrls.length} fallback={<ProductImg alt={d().name} class="aspect-[4/3] w-full rounded-2xl" />}><img src={d().imageUrls[img()] ?? d().imageUrls[0]} alt={d().name} onLoad={(e) => sample(e.currentTarget)} class="photo-feather block h-auto max-h-[18rem] w-full object-contain" /></Show></div>
              </div>
            </div>
            <div class="px-4">
              <h1 class="mt-2 text-[1.9rem] font-extrabold leading-tight">{d().name}</h1><p class="text-lg text-slate-500">{d().subtitle}</p>
              <div class="mt-1.5 flex items-center justify-between"><Stars rating={d().business.rating} count={d().business.reviewCount} class="text-base" /><span class={`rounded-full px-3 py-1 text-sm font-semibold ${d().inStock ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>● {d().inStock ? 'In Stock' : 'Out of stock'}</span></div>
              <p class="mt-2"><b class="text-[2rem]">{gbp(d().price)}</b> <span class="text-slate-500">(ex. VAT)</span></p>
              <div class="mt-3 grid grid-cols-[auto_1fr] gap-3">
                <div class="flex items-center rounded-xl border border-slate-200 bg-white"><button class="grid size-12 place-items-center" onClick={() => setQty(Math.max(1, qty() - 1))} aria-label="Decrease quantity"><Minus size={20} /></button><input class="h-12 w-12 border-x border-slate-200 bg-transparent text-center text-lg font-bold outline-none" inputmode="numeric" aria-label="Quantity" value={qty()} onInput={(e) => setQty(Math.max(1, Math.min(100000, Number(e.currentTarget.value.replace(/\D/g, '')) || 1)))} /><button class="grid size-12 place-items-center" onClick={() => setQty(qty() + 1)} aria-label="Increase quantity"><Plus size={20} /></button></div>
                <button class="btn btn-primary text-base" onClick={() => setEnq(true)}><ShoppingCart size={21} /> Add to Enquiry</button>
              </div>
              <button class="mt-4 flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 text-left" onClick={() => navigate(`/suppliers/${d().business.id}`)}>
                <Show when={d().business.coverUrl} fallback={<BizLogo name={d().business.name} src={d().business.logoUrl} w={84} h={60} class="border border-slate-100" />}><img src={d().business.coverUrl} alt="" class="h-16 w-24 shrink-0 rounded-lg object-cover" /></Show>
                <div class="min-w-0 flex-1"><p class="flex items-center gap-2 font-bold">{d().business.name}<Show when={d().business.coverUrl && d().business.logoUrl}><BizLogo name={d().business.name} src={d().business.logoUrl} w={52} h={20} /></Show>{d().business.verified && <BadgeCheck size={18} class="fill-brand-500 text-white" />}</p><p class="flex flex-wrap items-center gap-x-1.5 text-sm"><Stars rating={d().business.rating} count={d().business.reviewCount} /> <OpenPill open={d().business.open} /></p><p class="flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} />{d().business.distanceKm != null && `${d().business.distanceKm} km · `}{d().business.city}</p></div><ChevronRight size={20} />
              </button>
              <div class="mt-3 grid grid-cols-4 gap-2 text-center">{tiles(d()).map(([k, v]) => { const I = SPEC_ICON[k] ?? Box; return <div class="flex flex-col items-center rounded-xl bg-white px-1 py-2.5 shadow-sm"><I size={24} stroke-width={1.6} /><b class="mt-1 line-clamp-2 break-words text-[0.8125rem] leading-tight">{v}</b><span class="mt-0.5 text-xs text-slate-500">{k}</span></div>; })}</div>
              <div class="no-scrollbar mt-4 flex justify-between gap-2 overflow-x-auto border-b border-slate-200" role="tablist">{['Overview', 'Specifications', 'Documents', 'Related Products'].map((t) => <button role="tab" aria-selected={tab() === t} class={`shrink-0 whitespace-nowrap border-b-[3px] px-0.5 py-3 text-[0.8rem] font-semibold ${tab() === t ? 'border-brand-500' : 'border-transparent text-slate-500'}`} onClick={() => setTab(t)}>{t}</button>)}</div>
              <Show when={tab() === 'Overview'}><h2 class="mt-4 text-lg font-bold">Product Description</h2><p class={`mt-1 text-slate-600 ${more() ? '' : 'line-clamp-4'}`}>{d().description || 'No description provided.'}</p><Show when={(d().description?.length ?? 0) > 180}><button class="mt-1 flex items-center gap-1 font-medium text-brand-600" onClick={() => setMore(!more())}>{more() ? 'Show less' : 'Read More'} <ChevronDown size={16} class={more() ? 'rotate-180' : ''} /></button></Show></Show>
              <Show when={tab() === 'Overview' || tab() === 'Specifications'}><h2 class="mt-5 text-lg font-bold">Specifications</h2><dl class="mt-1">{Object.entries({ ...(d().specs as Record<string, string>), Brand: d().brand, SKU: d().sku, Category: d().category }).filter(([, v]) => v).map(([k, v]) => <div class="flex justify-between gap-4 border-b border-slate-200 py-2.5"><dt class="shrink-0 text-slate-500">{k}</dt><dd class="min-w-0 break-words text-right">{v}</dd></div>)}</dl></Show>
              <Show when={tab() === 'Documents'}><Empty icon={<FileText />} title="No documents yet" text="Data sheets and certificates will appear here when the supplier uploads them." /></Show>
              <Show when={tab() === 'Related Products'}><Show when={d().related.length} fallback={<Empty title="No related products yet" />}><div class="mt-4 grid grid-cols-2 gap-3"><For each={d().related}>{(r: any) => <ProductCard p={r} />}</For></div></Show></Show>
            </div>
            <EnquiryModal open={enq()} onClose={() => setEnq(false)} business={d().business} items={[{ productId: d().id, name: d().name, subtitle: d().subtitle, price: d().price, quantity: qty() }]} />
          </div>
        )}</Show>
      </Show>
    </Suspense>
  );
}

export function Suppliers() {
  const [view, setView] = createSignal<'map' | 'list' | 'nearby'>((query().get('view') as any) ?? 'map');
  const [search, setSearch] = createSignal(''); const [cat, setCat] = createSignal('');
  const [pick, setPick] = createSignal<any>(null); const [center, setCenter] = createSignal<{ lat: number; lng: number } | null>(null);
  const [locBusy, setLocBusy] = createSignal(false);
  const dq = debounced(search, 350);
  const [cats] = useApi<{ items: any[] }>(() => '/categories');
  const list = usePaged((p) => {
    const u = new URLSearchParams({ page: String(p), pageSize: view() === 'map' ? '50' : '10', lat: String(origin().lat), lng: String(origin().lng) });
    if (view() === 'list') u.set('sort', 'rating');
    if (dq()) u.set('q', dq()); if (cat()) u.set('category', cat());
    return `/businesses?${u}`;
  }, 10);
  const locate = async () => { setLocBusy(true); const ok = await useMyLocation(); setLocBusy(false); toast(ok ? 'Using your location' : 'Location is off or not allowed — showing suppliers near London', ok ? 'ok' : 'err'); };
  const tabs = [['map', 'Suppliers Map', MapPin], ['list', 'List View', List], ['nearby', 'Nearby', Locate]] as const;
  return (
    <div class="min-h-dvh">
      <div class="bg-navy-950 px-4 pb-3 pt-2 text-white safe-top"><BackButton dark to="/home" class="-ml-2 mb-1" />
        <div class="flex items-center justify-between gap-2"><Logo dark size={28} tagline={false} /><button class="flex min-w-0 items-center gap-1.5 font-semibold" onClick={locate} aria-label="Use my location"><MapPin class="shrink-0 fill-brand-500 text-navy-950" size={22} /><span class="truncate">{origin().label}</span><ChevronDown size={16} /></button><button class="grid size-11 place-items-center rounded-full border border-white/15" onClick={() => document.getElementById('supplier-search')?.focus()} aria-label="Search"><Search size={21} /></button></div>
        <div class="mt-3 grid grid-cols-[1.2fr_1fr_1fr] gap-2" role="tablist">{tabs.map(([k, l, I]) => <button role="tab" aria-selected={view() === k} onClick={() => setView(k)} class={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-bold ${view() === k ? 'bg-brand-500 text-navy-900' : 'border border-white/10 bg-white/5'}`}><I size={18} class={view() === k && k === 'map' ? 'fill-navy-900 text-brand-500' : ''} />{l}</button>)}</div>
        <div class="mt-3 flex gap-2"><div class="relative flex-1"><Search size={20} class="absolute left-3.5 top-3.5 text-ink" /><input id="supplier-search" class="input pl-11 text-ink" type="search" placeholder="Search suppliers or products..." aria-label="Search suppliers" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} /></div><button class="relative grid size-12 shrink-0 place-items-center rounded-xl border border-white/15" onClick={() => setCat('')} aria-label="Clear category filter"><SlidersHorizontal size={21} /><Show when={cat()}><span class="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-brand-500 text-[0.6875rem] font-bold text-navy-900">1</span></Show></button></div>
        <div class="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4"><button onClick={() => setCat('')} class={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold ${!cat() ? 'bg-brand-500 text-navy-900' : 'border border-white/10 bg-white/5'}`}>All</button><For each={cats()?.items}>{(c) => <button onClick={() => setCat(cat() === c.slug ? '' : c.slug)} class={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold ${cat() === c.slug ? 'bg-brand-500 text-navy-900' : 'border border-white/10 bg-white/5'}`}>{c.name.replace(' & Wiring', 's').replace('Cabless', 'Cables').replace(' & Sockets', '').replace(' & Equipment', '')}</button>}</For></div>
      </div>
      <Show when={view() === 'map'}>
        <div class="relative h-[48dvh]"><SupplierMap items={list.items()} center={origin()} onSelect={setPick} onMove={setCenter} />
          <button class="btn absolute right-3 top-3 z-[500] bg-white shadow-lg" onClick={() => { const c = center(); if (c) setOrigin({ ...c, label: 'Map area' }); }}><Search size={16} /> Search this area</button>
          <button class="absolute bottom-9 right-3 z-[500] grid size-12 place-items-center rounded-full bg-white shadow-lg" onClick={locate} aria-label="My location">{locBusy() ? <Spinner /> : <Locate size={22} />}</button>
          <Show when={pick()}><button class="absolute bottom-9 left-3 right-20 z-[500] flex items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-xl" onClick={() => navigate(`/suppliers/${pick().id}`)}><BizLogo name={pick().name} src={pick().logoUrl} w={64} h={30} /><span class="flex-1"><b>{pick().name}</b><br /><span class="text-xs text-muted">{pick().distanceKm != null ? `${pick().distanceKm} km away` : pick().city}</span></span><ArrowRight size={18} /></button></Show></div>
      </Show>
      <div class={`relative bg-white px-4 pb-4 pt-4 ${view() === 'map' ? '-mt-5 rounded-t-3xl' : ''}`}>
        <div class="mx-auto -mt-1 mb-3 h-1 w-10 rounded-full bg-slate-300" aria-hidden="true" /><div class="mb-3 flex items-end justify-between"><h2 class="text-[1.4rem] font-extrabold">{view() === 'nearby' ? 'Closest to you' : 'Nearby Suppliers'}</h2><span class="text-slate-500" aria-live="polite">{list.total()} suppliers found</span></div>
        <Show when={!list.error()} fallback={<ErrorBox error={list.error()} retry={list.reload} />}>
          <Show when={list.items().length || !list.loading()} fallback={<SkeletonList h="h-72" n={2} />}>
            <Show when={list.items().length} fallback={<Empty title="No suppliers found" text="Try another search, category or location." />}>
              <div class="space-y-3"><For each={list.items()}>{(b) => <SupplierRow b={b} />}</For></div>
              <Show when={list.hasMore()}><button class="btn btn-outline mt-4 w-full" onClick={list.more} disabled={list.loading()}>{list.loading() ? <Spinner /> : 'Load more'}</button></Show>
            </Show>
          </Show>
        </Show>
      </div>
    </div>
  );
}

export function SupplierProfile(p: { id: string }) {
  const [d, { refetch }] = createResource(() => p.id, (id) => client.get(`/businesses/${id}?${originQS()}`));
  const [tab, setTab] = createSignal('Overview'); const [enq, setEnq] = createSignal(false); const [more, setMore] = createSignal(false);
  const [preset, setPreset] = createSignal<any[] | undefined>(undefined);
  const [reviews, { refetch: refetchRev }] = createResource(() => (tab() === 'Reviews' ? d()?.id : null), (id) => client.get(`/businesses/${id}/reviews`));
  const [rating, setRating] = createSignal(5); const [rtext, setRtext] = createSignal(''); const [rbusy, setRbusy] = createSignal(false);
  async function postReview(e: Event) {
    e.preventDefault(); setRbusy(true);
    try { await client.post(`/businesses/${d().id}/reviews`, { rating: rating(), body: rtext() || undefined }); toast('Thanks for your review'); setRtext(''); refetchRev(); refetch(); } catch (e) { toastErr(e); } finally { setRbusy(false); }
  }
  const share = async (n: string) => { try { if (navigator.share) await navigator.share({ title: n, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast('Link copied'); } } catch { /* cancelled */ } };
  const enquire = (x?: any) => { setPreset(x ? [{ productId: x.id, name: x.name, subtitle: x.subtitle, price: x.price, quantity: 1 }] : undefined); setEnq(true); };
  const tabsL = () => ['Overview', 'Products', `Reviews (${d()?.reviewCount ?? 0})`, 'Gallery'];
  const tabKey = (t: string) => t.split(' ')[0]!;
  const gallery = (b: any) => [b.coverUrl, ...b.products.flatMap((x: any) => x.imageUrls)].filter(Boolean).slice(0, 12);
  return (
    <Suspense fallback={<SkeletonList n={3} h="h-48" />}>
      <Show when={!d.error} fallback={<><TopBar title="Supplier" backTo="/suppliers" /><ErrorBox error={d.error} retry={refetch} /></>}>
        <Show when={d()}>{(b) => (
          <div class="pb-sticky">
            <div class="relative h-60 bg-gradient-to-br from-navy-800 to-navy-950"><Show when={b().coverUrl} fallback={<div class="grid h-full place-items-center"><Show when={b().logoUrl} fallback={<Store size={80} class="text-white/20" />}><img src={b().logoUrl} alt="" class="max-h-20 rounded-lg bg-white object-contain p-2" /></Show></div>}><img src={b().coverUrl} alt={`${b().name} store front`} class="size-full object-cover" /></Show>
              <div class="absolute inset-x-4 top-4 flex justify-between safe-top"><button class="grid size-12 place-items-center rounded-full bg-white shadow" onClick={() => back('/suppliers')} aria-label="Back"><ArrowLeftIcon /></button><div class="flex gap-2"><HeartBtn kind="businessId" id={b().id} dark /><button class="grid size-10 place-items-center rounded-full bg-black/40 text-white" onClick={() => share(b().name)} aria-label="Share"><Share2 size={19} /></button></div></div>
              <Show when={gallery(b()).length > 1}><span class="absolute bottom-8 right-4 rounded-lg bg-black/50 px-2 py-1 text-sm text-white">1/{gallery(b()).length}</span></Show></div>
            <div class="relative -mt-5 rounded-t-3xl bg-white px-4 pt-3">
              <div class="flex gap-3">
                <span class="-mt-10 grid h-[5.2rem] w-[6.2rem] shrink-0 place-items-center overflow-hidden rounded-2xl border border-slate-100 bg-white p-2 shadow-md"><Show when={b().logoUrl} fallback={<Avatar name={b().name} size={64} />}><img src={b().logoUrl} alt={`${b().name} logo`} class="max-h-full max-w-full object-contain" /></Show></span>
                <div class="min-w-0 flex-1 space-y-0.5"><div class="flex items-start justify-between gap-2"><h1 class="flex min-w-0 items-center gap-1.5 text-[1.45rem] font-extrabold leading-tight"><span class="truncate">{b().name}</span>{b().verified && <BadgeCheck size={20} class="shrink-0 fill-brand-500 text-white" aria-label="Verified business" />}</h1><Show when={b().distanceKm != null}><span class="flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[0.8125rem]"><Navigation size={13} />{b().distanceKm} km</span></Show></div><Stars rating={b().rating} count={b().reviewCount} long /><p><OpenPill open={b().open} /></p><p class="flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} class="shrink-0" /><span class="truncate">{b().distanceKm != null && `${b().distanceKm} km · `}{b().city}</span></p></div>
              </div>
              <div class="mt-4 grid grid-cols-4 gap-2 text-sm font-semibold">
                <a href={b().phone ? `tel:${b().phone}` : undefined} class={`flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-slate-100 ${b().phone ? '' : 'pointer-events-none opacity-40'}`}><Phone size={17} class="fill-current" />Call</a>
                <a target="_blank" rel="noopener" href={b().lat != null ? `https://www.openstreetmap.org/directions?to=${b().lat}%2C${b().lng}` : undefined} class={`flex min-h-12 items-center justify-center gap-1 rounded-xl bg-slate-100 text-[0.8125rem] ${b().lat != null ? '' : 'pointer-events-none opacity-40'}`}><Navigation size={16} class="fill-current" />Directions</a>
                <a target="_blank" rel="noopener noreferrer" href={b().website || undefined} class={`flex min-h-12 items-center justify-center gap-1 rounded-xl bg-slate-100 text-[0.8125rem] ${b().website ? '' : 'pointer-events-none opacity-40'}`}><Globe size={16} />Website</a>
                <button class="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-brand-500 text-navy-900" onClick={() => enquire()}><MessageSquare size={17} />Enquire</button>
              </div>
              <div class="no-scrollbar mt-4 flex border-b border-slate-200" role="tablist">{tabsL().map((t) => <button role="tab" aria-selected={tab() === tabKey(t)} class={`flex-auto shrink-0 whitespace-nowrap border-b-[3px] px-1.5 py-3 text-[0.875rem] font-semibold ${tab() === tabKey(t) ? 'border-brand-500 text-ink' : 'border-transparent text-slate-500'}`} onClick={() => setTab(tabKey(t))}>{t}</button>)}</div>
              <Show when={tab() === 'Overview'}>
                <div class="no-scrollbar -mx-4 mt-4 flex gap-2.5 overflow-x-auto px-4 text-[0.8125rem]">
                  <div class="w-[8rem] shrink-0 rounded-xl border border-slate-200 bg-slate-50/60 p-3"><Clock size={22} /><p class="mt-2 font-semibold text-ink">Opening Hours</p><p class="text-slate-500">{b().openDays}<br />{t12(b().opensAt)} – {t12(b().closesAt)}</p></div>
                  <div class="w-[9rem] shrink-0 rounded-xl border border-slate-200 bg-slate-50/60 p-3"><MapPin size={22} /><p class="mt-2 font-semibold text-ink">Address</p><p class="text-slate-500">{[b().addressLine, b().city, b().postcode].filter(Boolean).join(', ') || '—'}</p></div>
                  <div class="w-[8rem] shrink-0 rounded-xl border border-slate-200 bg-slate-50/60 p-3"><Truck size={22} /><p class="mt-2 font-semibold text-ink">Services</p><ul class="text-slate-500"><For each={b().services.slice(0, 3)} fallback={<li>—</li>}>{(x: string) => <li>{x}</li>}</For></ul></div>
                  <div class="w-[8rem] shrink-0 rounded-xl border border-slate-200 bg-slate-50/60 p-3"><Headphones size={22} /><p class="mt-2 font-semibold text-ink">Support</p><ul class="text-slate-500"><li>Technical Advice</li><li>Product Sourcing</li><li>Bulk Orders</li></ul></div>
                </div>
                <Show when={b().categories.length}><div class="mb-2 mt-5 flex items-center justify-between"><h2 class="text-lg font-bold">Product Categories</h2><button class="flex items-center gap-0.5 text-sm font-medium" onClick={() => setTab('Products')}>View All <ChevronRight size={16} /></button></div>
                  <div class="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4">{[...b().categories].sort((x: string, y: string) => Number(!catPhoto(x)) - Number(!catPhoto(y))).map((c: string) => { const I = catIconByName(c); return <button onClick={() => setTab('Products')} class="flex h-[6.6rem] w-[5.6rem] shrink-0 flex-col items-center justify-between rounded-xl bg-slate-50 p-2 text-center text-[0.8125rem]"><Show when={catPhoto(c)} fallback={<span class="grid h-14 w-full place-items-center"><I size={34} stroke-width={1.6} class="text-navy-800" /></span>}><img src={catPhoto(c)!} alt="" class="h-14 w-full object-contain" /></Show><span class="line-clamp-2 leading-tight">{c}</span></button>; })}</div></Show>
                <section class="mt-5 rounded-2xl bg-slate-50 p-4"><h2 class="text-lg font-bold">About {b().name}</h2><p class={`mt-1 text-slate-500 ${more() ? '' : 'line-clamp-4'}`}>{b().description || b().tagline || 'No description yet.'}</p><Show when={(b().description?.length ?? 0) > 180}><button class="mt-1 flex items-center gap-1 font-medium text-brand-600" onClick={() => setMore(!more())}>{more() ? 'Show less' : 'Read More'} <ChevronDown size={16} class={more() ? 'rotate-180' : ''} /></button></Show></section>
                <Show when={b().products.length}><div class="mb-2 mt-5 flex items-center justify-between"><h2 class="text-lg font-bold">Featured Products</h2><button class="flex items-center gap-0.5 text-sm font-medium" onClick={() => setTab('Products')}>View All <ChevronRight size={16} /></button></div><div class="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1"><For each={b().products.slice(0, 8)}>{(x: any) => <MiniProduct p={x} onAdd={() => enquire(x)} />}</For></div></Show>
              </Show>
              <Show when={tab() === 'Products'}><Show when={b().products.length} fallback={<Empty title="No products listed yet" />}><div class="mt-4 grid grid-cols-2 gap-3"><For each={b().products}>{(x: any) => <ProductCard p={{ ...x, business: { ...b(), rating: b().rating, reviewCount: b().reviewCount } }} />}</For></div></Show></Show>
              <Show when={tab() === 'Reviews'}>
                <Show when={user()}><form class="card mt-4 space-y-3 p-3" onSubmit={postReview}><b>Write a review</b><div class="flex gap-1" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((n) => <button type="button" role="radio" aria-checked={rating() === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} class="grid size-10 place-items-center"><svg width="26" height="26" viewBox="0 0 24 24" class={n <= rating() ? 'fill-brand-500 text-brand-500' : 'fill-transparent text-slate-300'} stroke="currentColor" stroke-width="2"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" /></svg></button>)}</div><textarea class="input" placeholder="Share your experience (optional)" maxlength="1000" value={rtext()} onInput={(e) => setRtext(e.currentTarget.value)} /><button class="btn btn-dark w-full" disabled={rbusy()}>{rbusy() ? <Spinner /> : 'Submit review'}</button><p class="text-xs text-muted">You can review a business after sending it an enquiry.</p></form></Show>
                <Show when={reviews()} fallback={<SkeletonList n={2} h="h-16" />}><Show when={reviews()!.items.length} fallback={<Empty title="No reviews yet" />}><ul class="mt-4 divide-y divide-line"><For each={reviews()!.items}>{(r: any) => <li class="py-3"><div class="flex items-center justify-between"><b>{r.author}</b><Stars rating={r.rating} /></div><p class="mt-1 text-slate-600">{r.body}</p></li>}</For></ul></Show></Show>
              </Show>
              <Show when={tab() === 'Gallery'}><Show when={gallery(b()).length} fallback={<Empty title="No photos yet" />}><div class="mt-4 grid grid-cols-2 gap-2">{gallery(b()).map((u: string) => <img src={u} alt="" class="aspect-[4/3] w-full rounded-xl bg-slate-50 object-cover" loading="lazy" />)}</div></Show></Show>
            </div>
            <div class="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 bg-white/95 px-4 pb-3 pt-2 safe-bottom"><button class="btn btn-primary w-full py-4 text-lg" onClick={() => enquire()}><MessageSquare size={22} /> Send Enquiry</button></div>
            <EnquiryModal open={enq()} onClose={() => setEnq(false)} business={b()} items={preset()} choices={preset() ? undefined : b().products} />
          </div>
        )}</Show>
      </Show>
    </Suspense>
  );
}

export function Saved() {
  const [d, { refetch }] = useApi<{ businesses: any[]; products: any[] }>(() => `/me/saved?x=${savedIds().businessIds.length}-${savedIds().productIds.length}&${originQS()}`);
  const [tab, setTab] = createSignal<'suppliers' | 'products'>('suppliers');
  return (
    <div><TopBar title="Saved" subtitle="Your favourite suppliers and products" right={<BellButton />} />
      <div class="px-4"><div class="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" role="tablist">{(['suppliers', 'products'] as const).map((t) => <button role="tab" aria-selected={tab() === t} onClick={() => setTab(t)} class={`rounded-lg py-2.5 text-sm font-bold capitalize ${tab() === t ? 'bg-white shadow' : 'text-muted'}`}>{t} ({t === 'suppliers' ? d()?.businesses.length ?? 0 : d()?.products.length ?? 0})</button>)}</div></div>
      <Show when={d.error}><ErrorBox error={d.error} retry={refetch} /></Show>
      <Show when={d()} fallback={<Show when={!d.error}><SkeletonList /></Show>}>
        <div class="p-4">
          <Show when={tab() === 'suppliers'}><Show when={d()!.businesses.length} fallback={<Empty icon={<Heart />} title="No saved suppliers" text="Tap the heart on a supplier to keep it here." action={<button class="btn btn-primary" onClick={() => navigate('/suppliers')}>Browse suppliers</button>} />}><div class="space-y-3"><For each={d()!.businesses}>{(b) => <SupplierRow b={b} />}</For></div></Show></Show>
          <Show when={tab() === 'products'}><Show when={d()!.products.length} fallback={<Empty icon={<Heart />} title="No saved products" text="Tap the heart on a product to keep it here." action={<button class="btn btn-primary" onClick={() => navigate('/products')}>Browse products</button>} />}><div class="grid grid-cols-2 gap-3"><For each={d()!.products}>{(p) => <ProductCard p={p} />}</For></div></Show></Show>
        </div>
      </Show>
    </div>
  );
}
