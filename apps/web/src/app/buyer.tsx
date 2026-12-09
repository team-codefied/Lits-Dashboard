import { createSignal, For, Show, createResource, Suspense, batch } from 'solid-js';
import { Search, SlidersHorizontal, MapPin, ChevronDown, ArrowRight, List, LayoutGrid, Share2, Phone, Navigation, Globe, MessageSquare, Plus, Minus, Clock, Truck, Wrench, Locate, ShieldCheck, Store, Package, Heart } from 'lucide-solid';
import { navigate, query, back } from '../lib/router';
import { gbp } from '../lib/format';
import { Empty, ErrorBox, Modal, SkeletonList, Spinner, debounced, toast, toastErr, Field } from '../lib/ui';
import { client, origin, originQS, setOrigin, useApi, useMyLocation, user, savedIds } from './state';
import { BellButton, TopBar } from './chrome';
import { CAT_ICON, HeartBtn, OpenPill, ProductCard, ProductImg, Stars, SupplierCard, Avatar } from './cards';
import { usePaged } from './paged';
import { EnquiryModal } from './enquire';
import SupplierMap from './map';

const ArrowLeftIcon = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>;

const Hero = () => {
  const [q, setQ] = createSignal('');
  return (
    <div class="bg-navy-900 px-4 pb-6 pt-5 text-white safe-top" style="background-image:radial-gradient(60% 70% at 90% 20%,#fdb91340,transparent 70%)">
      <div class="flex items-center justify-between">
        <button class="flex items-center gap-2 text-left" onClick={() => navigate('/suppliers')} aria-label="Change location"><MapPin class="fill-brand-500 text-brand-500" size={20} /><span class="font-semibold">{origin().label}</span><ChevronDown size={16} /></button>
        <BellButton dark />
      </div>
      <h1 class="mt-5 text-3xl font-extrabold leading-tight">Everything you need, from <span class="text-brand-500">local suppliers.</span></h1>
      <p class="mt-2 text-slate-200">Find. Compare. Connect.</p>
      <form class="mt-4 flex items-center gap-2 rounded-2xl bg-white p-1.5 text-ink" onSubmit={(e) => { e.preventDefault(); navigate(`/products${q() ? `?q=${encodeURIComponent(q())}` : ''}`); }} role="search">
        <Search size={20} class="ml-3 shrink-0 text-slate-500" /><input class="min-h-11 flex-1 bg-transparent text-sm outline-none" placeholder="Search products, suppliers or brands…" aria-label="Search" value={q()} onInput={(e) => setQ(e.currentTarget.value)} />
        <button type="button" class="grid size-11 place-items-center rounded-xl text-ink" onClick={() => navigate('/products?filters=1')} aria-label="Filters"><SlidersHorizontal size={20} /></button>
      </form>
    </div>
  );
};

export function Home() {
  const [cats] = useApi<{ items: any[] }>(() => '/categories');
  const near = usePaged((p) => `/businesses?pageSize=6&page=${p}&${originQS()}`, 6);
  const feat = usePaged((p) => `/products?featured=true&pageSize=8&page=${p}&${originQS()}`, 8);
  return (
    <div>
      <Hero />
      <div class="-mt-3 rounded-t-3xl bg-white px-4 pt-4">
        <div class="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
          <For each={cats()?.items.slice(0, 5)}>{(c) => { const I = CAT_ICON[c.icon] ?? Package; return <button onClick={() => navigate(`/products?category=${c.slug}`)} class="flex w-20 shrink-0 flex-col items-center gap-1.5 text-center text-xs font-medium"><span class="grid size-16 place-items-center rounded-2xl bg-slate-100"><I size={28} class="text-slate-600" /></span>{c.name}</button>; }}</For>
          <button onClick={() => navigate('/products')} class="flex w-20 shrink-0 flex-col items-center gap-1.5 text-xs font-medium"><span class="grid size-16 place-items-center rounded-2xl bg-slate-100"><LayoutGrid size={26} /></span>View All</button>
        </div>
        <section class="mt-5 overflow-hidden rounded-2xl bg-navy-900 p-5 text-white"><h2 class="max-w-[14rem] text-xl font-extrabold">Find trusted electrical suppliers near you</h2><p class="mt-1 max-w-[14rem] text-sm text-slate-300">Compare products, check availability and get in touch directly.</p><button class="btn btn-primary mt-4" onClick={() => navigate('/suppliers')}>Browse Suppliers <ArrowRight size={16} /></button></section>
        <div class="mb-3 mt-6 flex items-center justify-between"><h2 class="text-xl font-extrabold">Nearby Suppliers</h2><a href="#/suppliers" class="flex items-center text-sm font-semibold">View All <ArrowRight size={14} /></a></div>
        <Show when={!near.loading() || near.items().length} fallback={<SkeletonList n={1} h="h-72" />}>
          <Show when={!near.error()} fallback={<ErrorBox error={near.error()} retry={near.reload} />}><div class="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2"><For each={near.items()}>{(b) => <SupplierCard b={b} compact />}</For></div></Show>
        </Show>
        <div class="mb-3 mt-6 flex items-center justify-between"><h2 class="text-xl font-extrabold">Featured Products</h2><a href="#/products" class="flex items-center text-sm font-semibold">View All <ArrowRight size={14} /></a></div>
        <Show when={!feat.loading() || feat.items().length} fallback={<SkeletonList n={1} h="h-56" />}>
          <div class="grid grid-cols-2 gap-3 pb-4"><For each={feat.items().slice(0, 4)}>{(p) => <ProductCard p={p} />}</For></div>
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
      <div class="px-4 pb-1 pt-4 safe-top"><div class="flex items-center justify-between"><img src="/favicon.svg" alt="" class="size-9" /><BellButton /></div>
        <div class="mt-3 flex items-start justify-between gap-3"><div><h1 class="text-3xl font-extrabold">Browse Products</h1><p class="text-muted">Find the right products from trusted suppliers</p></div><button class="btn btn-outline shrink-0 px-3 py-2" onClick={() => navigate('/suppliers?view=map')}><MapPin size={16} /> Map View</button></div>
        <div class="relative mt-4"><Search size={18} class="absolute left-3.5 top-3.5 text-slate-400" /><input class="input pl-10" type="search" placeholder="Search products, suppliers or brands…" aria-label="Search products" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} /></div>
        <div class="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          <button onClick={() => setCat('')} aria-pressed={!cat()} class={`flex w-20 shrink-0 flex-col items-center gap-1 rounded-2xl border p-2.5 text-xs font-medium ${!cat() ? 'border-brand-200 bg-brand-100' : 'border-line'}`}><LayoutGrid size={22} />All</button>
          <For each={cats()?.items}>{(c) => { const I = CAT_ICON[c.icon] ?? Package; return <button onClick={() => setCat(cat() === c.slug ? '' : c.slug)} aria-pressed={cat() === c.slug} class={`flex w-20 shrink-0 flex-col items-center gap-1 rounded-2xl border p-2.5 text-center text-xs font-medium ${cat() === c.slug ? 'border-brand-200 bg-brand-100' : 'border-line'}`}><I size={22} /><span class="line-clamp-1">{c.name.split(' ')[0]}</span></button>; }}</For>
        </div>
        <div class="mt-2 flex items-center gap-2">
          <button class="btn btn-outline px-3 py-2" onClick={() => setFOpen(true)}><SlidersHorizontal size={16} /> Filters{activeFilters() ? ` (${activeFilters()})` : ''}</button>
          <label class="relative flex-1"><span class="sr-only">Sort by</span><select class="input appearance-none py-2 pr-8" value={sort()} onChange={(e) => setSort(e.currentTarget.value)}><option value="newest">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="nearest">Nearest</option></select></label>
        </div>
        <div class="mt-3 flex items-center justify-between"><p class="text-sm text-muted" aria-live="polite">{list.loading() && !list.items().length ? 'Searching…' : `${list.total()} product${list.total() === 1 ? '' : 's'} found`}</p>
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
      <Modal open={fOpen()} onClose={() => setFOpen(false)} title="Filters" sheet>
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
  const [qty, setQty] = createSignal(1); const [tab, setTab] = createSignal('Overview'); const [enq, setEnq] = createSignal(false); const [more, setMore] = createSignal(false);
  const share = async (name: string) => { const url = location.href; try { if (navigator.share) await navigator.share({ title: name, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch { /* cancelled */ } };
  return (
    <Suspense fallback={<SkeletonList n={3} h="h-48" />}>
      <Show when={!data.error} fallback={<><TopBar title="Product" backTo="/products" /><ErrorBox error={data.error} retry={refetch} /></>}>
        <Show when={data()}>{(d) => (
          <div class="pb-6">
            <div class="relative bg-gradient-to-b from-slate-100 to-white px-4 pt-4 safe-top">
              <div class="flex items-center justify-between"><button class="grid size-11 place-items-center rounded-full bg-white shadow" onClick={() => back('/products')} aria-label="Back"><ArrowLeftIcon /></button><div class="flex gap-2"><HeartBtn kind="productId" id={d().id} /><button class="grid size-10 place-items-center rounded-full bg-white/90 shadow-sm" onClick={() => share(d().name)} aria-label="Share"><Share2 size={19} /></button></div></div>
              <ProductImg src={d().imageUrls[0]} alt={d().name} class="mx-auto mt-2 aspect-[4/3] w-full max-w-sm rounded-2xl" />
            </div>
            <div class="px-4">
              <h1 class="mt-3 text-3xl font-extrabold">{d().name}</h1><p class="text-lg text-muted">{d().subtitle}</p>
              <div class="mt-2 flex items-center justify-between"><Stars rating={d().business.rating} count={d().business.reviewCount} /><span class={`pill ${d().inStock ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>● {d().inStock ? 'In Stock' : 'Out of stock'}</span></div>
              <p class="mt-2"><b class="text-3xl">{gbp(d().price)}</b> <span class="text-muted">(ex. VAT) per {d().unit}</span></p>
              <div class="mt-3 grid grid-cols-[auto_1fr] gap-3">
                <div class="flex items-center rounded-xl border border-line"><button class="grid size-12 place-items-center" onClick={() => setQty(Math.max(1, qty() - 1))} aria-label="Decrease quantity"><Minus size={18} /></button><input class="w-12 bg-transparent text-center font-bold outline-none" inputmode="numeric" aria-label="Quantity" value={qty()} onInput={(e) => setQty(Math.max(1, Math.min(100000, Number(e.currentTarget.value.replace(/\D/g, '')) || 1)))} /><button class="grid size-12 place-items-center" onClick={() => setQty(qty() + 1)} aria-label="Increase quantity"><Plus size={18} /></button></div>
                <button class="btn btn-primary text-base" onClick={() => setEnq(true)}><MessageSquare size={18} /> Add to Enquiry</button>
              </div>
              <button class="card mt-4 flex w-full items-center gap-3 p-3 text-left" onClick={() => navigate(`/suppliers/${d().business.id}`)}>
                <Avatar name={d().business.name} size={56} /><div class="min-w-0 flex-1"><p class="flex items-center gap-1 font-extrabold">{d().business.name}{d().business.verified && <ShieldCheck size={16} class="text-brand-500" />}</p><p class="text-sm"><Stars rating={d().business.rating} count={d().business.reviewCount} /> · <OpenPill open={d().business.open} /></p><p class="text-sm text-muted">{d().business.distanceKm != null && `${d().business.distanceKm} km · `}{d().business.city}</p></div><ArrowRight size={18} />
              </button>
              <div class="mt-4 grid grid-cols-4 gap-2 text-center text-xs">{Object.entries(d().specs as Record<string, string>).slice(0, 4).map(([k, v]) => <div class="rounded-xl bg-slate-50 p-2"><b class="block truncate text-sm">{v}</b><span class="text-muted">{k}</span></div>)}</div>
              <div class="mt-4 flex border-b border-line" role="tablist">{['Overview', 'Specifications', 'Related Products'].map((t) => <button role="tab" aria-selected={tab() === t} class={`flex-1 border-b-2 py-3 text-sm font-semibold ${tab() === t ? 'border-brand-500' : 'border-transparent text-muted'}`} onClick={() => setTab(t)}>{t}</button>)}</div>
              <Show when={tab() === 'Overview'}><h2 class="mt-4 text-lg font-extrabold">Product Description</h2><p class={`mt-1 text-slate-600 ${more() ? '' : 'line-clamp-4'}`}>{d().description || 'No description provided.'}</p><Show when={(d().description?.length ?? 0) > 180}><button class="mt-1 font-semibold text-brand-600" onClick={() => setMore(!more())}>{more() ? 'Show less' : 'Read More'}</button></Show></Show>
              <Show when={tab() !== 'Related Products'}><h2 class="mt-5 text-lg font-extrabold">Specifications</h2><dl class="mt-1">{[['SKU', d().sku], ['Brand', d().brand], ['Category', d().category], ...Object.entries(d().specs as Record<string, string>)].filter(([, v]) => v).map(([k, v]) => <div class="flex justify-between border-b border-line py-2.5"><dt class="text-muted">{k}</dt><dd class="font-medium">{v}</dd></div>)}</dl></Show>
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
  const [view, setView] = createSignal<'map' | 'list' | 'nearby'>((query().get('view') as any) ?? 'list');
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
  const locate = async () => { setLocBusy(true); const ok = await useMyLocation(); setLocBusy(false); toast(ok ? 'Using your location' : 'Location unavailable — showing London', ok ? 'ok' : 'err'); };
  const tabs = [['map', 'Suppliers Map', MapPin], ['list', 'List View', List], ['nearby', 'Nearby', Locate]] as const;
  return (
    <div class="min-h-dvh">
      <div class="bg-navy-900 px-4 pb-3 pt-4 text-white safe-top">
        <div class="flex items-center justify-between"><button class="flex items-center gap-2 font-semibold" onClick={locate} aria-label="Use my location"><MapPin class="fill-brand-500 text-brand-500" size={20} />{origin().label}<ChevronDown size={16} /></button><BellButton dark /></div>
        <div class="mt-3 grid grid-cols-3 gap-2" role="tablist">{tabs.map(([k, l, I]) => <button role="tab" aria-selected={view() === k} onClick={() => setView(k)} class={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-bold ${view() === k ? 'bg-brand-500 text-navy-900' : 'bg-white/10'}`}><I size={16} />{l}</button>)}</div>
        <div class="relative mt-3"><Search size={18} class="absolute left-3.5 top-3.5 text-slate-400" /><input class="input pl-10 text-ink" type="search" placeholder="Search suppliers or products…" aria-label="Search suppliers" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} /></div>
        <div class="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4"><button onClick={() => setCat('')} class={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${!cat() ? 'bg-brand-500 text-navy-900' : 'bg-white/10'}`}>All</button><For each={cats()?.items}>{(c) => <button onClick={() => setCat(cat() === c.slug ? '' : c.slug)} class={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${cat() === c.slug ? 'bg-brand-500 text-navy-900' : 'bg-white/10'}`}>{c.name}</button>}</For></div>
      </div>
      <Show when={view() === 'map'}>
        <div class="relative h-[45dvh]"><SupplierMap items={list.items()} center={origin()} onSelect={setPick} onMove={setCenter} />
          <button class="btn absolute right-3 top-3 z-[500] bg-white shadow-lg" onClick={() => { const c = center(); if (c) setOrigin({ ...c, label: 'Map area' }); }}><Search size={16} /> Search this area</button>
          <button class="absolute bottom-3 right-3 z-[500] grid size-12 place-items-center rounded-full bg-white shadow-lg" onClick={locate} aria-label="My location">{locBusy() ? <Spinner /> : <Locate size={22} />}</button>
          <Show when={pick()}><button class="absolute bottom-3 left-3 right-20 z-[500] flex items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-xl" onClick={() => navigate(`/suppliers/${pick().id}`)}><Avatar name={pick().name} size={40} /><span class="flex-1"><b>{pick().name}</b><br /><span class="text-xs text-muted">{pick().distanceKm != null ? `${pick().distanceKm} km away` : pick().city}</span></span><ArrowRight size={18} /></button></Show></div>
      </Show>
      <div class="px-4 pb-4 pt-4">
        <div class="mb-3 flex items-end justify-between"><h2 class="text-xl font-extrabold">{view() === 'nearby' ? 'Closest to you' : 'Nearby Suppliers'}</h2><span class="text-sm text-muted" aria-live="polite">{list.total()} suppliers found</span></div>
        <Show when={!list.error()} fallback={<ErrorBox error={list.error()} retry={list.reload} />}>
          <Show when={list.items().length || !list.loading()} fallback={<SkeletonList h="h-72" n={2} />}>
            <Show when={list.items().length} fallback={<Empty title="No suppliers found" text="Try another search, category or location." />}>
              <div class="space-y-3"><For each={list.items()}>{(b) => <SupplierCard b={b} />}</For></div>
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
  const [reviews, { refetch: refetchRev }] = createResource(() => (tab() === 'Reviews' ? d()?.id : null), (id) => client.get(`/businesses/${id}/reviews`));
  const [rating, setRating] = createSignal(5); const [rtext, setRtext] = createSignal(''); const [rbusy, setRbusy] = createSignal(false);
  async function postReview(e: Event) {
    e.preventDefault(); setRbusy(true);
    try { await client.post(`/businesses/${d().id}/reviews`, { rating: rating(), body: rtext() || undefined }); toast('Thanks for your review'); setRtext(''); refetchRev(); refetch(); } catch (e) { toastErr(e); } finally { setRbusy(false); }
  }
  const share = async (n: string) => { try { if (navigator.share) await navigator.share({ title: n, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast('Link copied'); } } catch { /* cancelled */ } };
  const tabsL = () => ['Overview', 'Products', `Reviews (${d()?.reviewCount ?? 0})`];
  const tabKey = (t: string) => t.split(' ')[0]!;
  return (
    <Suspense fallback={<SkeletonList n={3} h="h-48" />}>
      <Show when={!d.error} fallback={<><TopBar title="Supplier" backTo="/suppliers" /><ErrorBox error={d.error} retry={refetch} /></>}>
        <Show when={d()}>{(b) => (
          <div class="pb-28">
            <div class="relative h-56 bg-gradient-to-br from-navy-800 to-navy-700"><Show when={b().coverUrl}><img src={b().coverUrl} alt="" class="size-full object-cover" /></Show><Show when={!b().coverUrl}><div class="grid h-full place-items-center text-white/20"><Store size={80} /></div></Show>
              <div class="absolute inset-x-4 top-4 flex justify-between safe-top"><button class="grid size-11 place-items-center rounded-full bg-white shadow" onClick={() => back('/suppliers')} aria-label="Back"><ArrowLeftIcon /></button><div class="flex gap-2"><HeartBtn kind="businessId" id={b().id} dark /><button class="grid size-10 place-items-center rounded-full bg-black/40 text-white" onClick={() => share(b().name)} aria-label="Share"><Share2 size={19} /></button></div></div></div>
            <div class="-mt-6 rounded-t-3xl bg-white px-4 pt-4">
              <div class="flex gap-3"><Avatar name={b().name} size={72} class="-mt-10 border-4 border-white shadow" /><div class="min-w-0 flex-1"><h1 class="flex items-center gap-1.5 text-2xl font-extrabold">{b().name}{b().verified && <ShieldCheck size={20} class="text-brand-500" aria-label="Verified business" />}</h1><Stars rating={b().rating} count={b().reviewCount} /><p><OpenPill open={b().open} /></p><p class="flex items-center gap-1 text-sm text-muted"><MapPin size={14} />{b().distanceKm != null && `${b().distanceKm} km · `}{b().city}</p></div></div>
              <div class="mt-4 grid grid-cols-4 gap-2 text-sm font-semibold">
                <a href={b().phone ? `tel:${b().phone}` : undefined} class={`btn btn-outline flex-col gap-1 px-1 py-2 ${b().phone ? '' : 'pointer-events-none opacity-40'}`}><Phone size={18} />Call</a>
                <a target="_blank" rel="noopener" href={b().lat != null ? `https://www.openstreetmap.org/directions?to=${b().lat}%2C${b().lng}` : undefined} class={`btn btn-outline flex-col gap-1 px-1 py-2 ${b().lat != null ? '' : 'pointer-events-none opacity-40'}`}><Navigation size={18} />Directions</a>
                <a target="_blank" rel="noopener noreferrer" href={b().website || undefined} class={`btn btn-outline flex-col gap-1 px-1 py-2 ${b().website ? '' : 'pointer-events-none opacity-40'}`}><Globe size={18} />Website</a>
                <button class="btn btn-primary flex-col gap-1 px-1 py-2" onClick={() => setEnq(true)}><MessageSquare size={18} />Enquire</button>
              </div>
              <div class="mt-4 flex border-b border-line" role="tablist">{tabsL().map((t) => <button role="tab" aria-selected={tab() === tabKey(t)} class={`flex-1 border-b-2 py-3 text-sm font-semibold ${tab() === tabKey(t) ? 'border-brand-500' : 'border-transparent text-muted'}`} onClick={() => setTab(tabKey(t))}>{t}</button>)}</div>
              <Show when={tab() === 'Overview'}>
                <div class="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div class="rounded-xl bg-slate-50 p-3"><Clock size={20} /><b class="mt-1 block">Opening Hours</b><span class="text-muted">{b().openDays}<br />{b().opensAt} – {b().closesAt}</span></div>
                  <div class="rounded-xl bg-slate-50 p-3"><MapPin size={20} /><b class="mt-1 block">Address</b><span class="text-muted">{[b().addressLine, b().city, b().postcode].filter(Boolean).join(', ') || '—'}</span></div>
                  <div class="rounded-xl bg-slate-50 p-3"><Truck size={20} /><b class="mt-1 block">Services</b><span class="text-muted">{b().services.join(' · ') || '—'}</span></div>
                  <div class="rounded-xl bg-slate-50 p-3"><Wrench size={20} /><b class="mt-1 block">Phone</b><span class="text-muted">{b().phone ?? '—'}</span></div>
                </div>
                <Show when={b().categories.length}><h2 class="mt-5 text-lg font-extrabold">Product Categories</h2><div class="mt-2 flex flex-wrap gap-2">{b().categories.map((c: string) => <span class="rounded-full bg-slate-100 px-3 py-1.5 text-sm">{c}</span>)}</div></Show>
                <h2 class="mt-5 text-lg font-extrabold">About {b().name}</h2><p class={`mt-1 text-slate-600 ${more() ? '' : 'line-clamp-4'}`}>{b().description || b().tagline || 'No description yet.'}</p><Show when={(b().description?.length ?? 0) > 180}><button class="font-semibold text-brand-600" onClick={() => setMore(!more())}>{more() ? 'Show less' : 'Read More'}</button></Show>
                <Show when={b().products.length}><div class="mb-2 mt-5 flex items-center justify-between"><h2 class="text-lg font-extrabold">Featured Products</h2><button class="text-sm font-semibold" onClick={() => setTab('Products')}>View All →</button></div><div class="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4"><For each={b().products.slice(0, 6)}>{(x: any) => <button class="card w-40 shrink-0 p-2 text-left" onClick={() => navigate(`/products/${x.id}`)}><ProductImg src={x.imageUrls[0]} alt={x.name} class="h-24 w-full rounded-lg" /><b class="mt-1 block truncate text-sm">{x.name}</b><span class="block truncate text-xs text-muted">{x.subtitle}</span><b>{gbp(x.price)}</b></button>}</For></div></Show>
              </Show>
              <Show when={tab() === 'Products'}><Show when={b().products.length} fallback={<Empty title="No products listed yet" />}><div class="mt-4 grid grid-cols-2 gap-3"><For each={b().products}>{(x: any) => <ProductCard p={x} />}</For></div></Show></Show>
              <Show when={tab() === 'Reviews'}>
                <Show when={user()}><form class="card mt-4 space-y-3 p-3" onSubmit={postReview}><b>Write a review</b><div class="flex gap-1" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((n) => <button type="button" role="radio" aria-checked={rating() === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} class="grid size-10 place-items-center"><svg width="26" height="26" viewBox="0 0 24 24" class={n <= rating() ? 'fill-brand-500 text-brand-500' : 'fill-transparent text-slate-300'} stroke="currentColor" stroke-width="2"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" /></svg></button>)}</div><textarea class="input" placeholder="Share your experience (optional)" maxlength="1000" value={rtext()} onInput={(e) => setRtext(e.currentTarget.value)} /><button class="btn btn-dark w-full" disabled={rbusy()}>{rbusy() ? <Spinner /> : 'Submit review'}</button><p class="text-xs text-muted">You can review a business after sending it an enquiry.</p></form></Show>
                <Show when={reviews()} fallback={<SkeletonList n={2} h="h-16" />}><Show when={reviews()!.items.length} fallback={<Empty title="No reviews yet" />}><ul class="mt-4 divide-y divide-line"><For each={reviews()!.items}>{(r: any) => <li class="py-3"><div class="flex items-center justify-between"><b>{r.author}</b><Stars rating={r.rating} /></div><p class="mt-1 text-slate-600">{r.body}</p></li>}</For></ul></Show></Show>
              </Show>
            </div>
            <div class="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-line bg-white p-3 safe-bottom"><button class="btn btn-primary w-full py-4 text-base" onClick={() => setEnq(true)}><MessageSquare size={20} /> Send Enquiry</button></div>
            <EnquiryModal open={enq()} onClose={() => setEnq(false)} business={b()} choices={b().products} />
          </div>
        )}</Show>
      </Show>
    </Suspense>
  );
}

export function Saved() {
  const [d, { refetch }] = useApi<{ businesses: any[]; products: any[] }>(() => `/me/saved?x=${savedIds().businessIds.length}-${savedIds().productIds.length}`);
  const [tab, setTab] = createSignal<'suppliers' | 'products'>('suppliers');
  return (
    <div><TopBar title="Saved" subtitle="Your favourite suppliers and products" right={<BellButton />} />
      <div class="px-4"><div class="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" role="tablist">{(['suppliers', 'products'] as const).map((t) => <button role="tab" aria-selected={tab() === t} onClick={() => setTab(t)} class={`rounded-lg py-2.5 text-sm font-bold capitalize ${tab() === t ? 'bg-white shadow' : 'text-muted'}`}>{t} ({t === 'suppliers' ? d()?.businesses.length ?? 0 : d()?.products.length ?? 0})</button>)}</div></div>
      <Show when={d.error}><ErrorBox error={d.error} retry={refetch} /></Show>
      <Show when={d()} fallback={<Show when={!d.error}><SkeletonList /></Show>}>
        <div class="p-4">
          <Show when={tab() === 'suppliers'}><Show when={d()!.businesses.length} fallback={<Empty icon={<Heart />} title="No saved suppliers" text="Tap the heart on a supplier to keep it here." action={<button class="btn btn-primary" onClick={() => navigate('/suppliers')}>Browse suppliers</button>} />}><div class="space-y-3"><For each={d()!.businesses}>{(b) => <SupplierCard b={b} />}</For></div></Show></Show>
          <Show when={tab() === 'products'}><Show when={d()!.products.length} fallback={<Empty icon={<Heart />} title="No saved products" text="Tap the heart on a product to keep it here." action={<button class="btn btn-primary" onClick={() => navigate('/products')}>Browse products</button>} />}><div class="grid grid-cols-2 gap-3"><For each={d()!.products}>{(p) => <ProductCard p={p} />}</For></div></Show></Show>
        </div>
      </Show>
    </div>
  );
}
