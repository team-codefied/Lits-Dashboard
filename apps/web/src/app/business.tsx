import { createSignal, createEffect, For, Show, createResource, Suspense } from 'solid-js';
import { MessageSquare, FileText, ShoppingCart, BarChart3, Plus, Layers, Package, ChevronRight, ExternalLink, Pencil, Trash2, Archive, Upload, ShieldCheck, Camera, X, Calendar, ChevronDown, BadgeCheck, MapPin, Building2, Box, ArrowUp } from 'lucide-solid';
import { businessUpdateSchema, productInputSchema } from '@lits/shared';
import { navigate } from '../lib/router';
import { ago, gbp, num, STATUS_LABEL } from '../lib/format';
import { Confirm, Empty, ErrorBox, Field, Modal, SkeletonList, Spinner, StatusPill, toast, toastErr } from '../lib/ui';
import { AreaChart, Donut } from '../lib/charts';
import { client, user, useApi } from './state';
import { BellButton, TopBar } from './chrome';
import { Avatar, ProductImg, Stars, BizLogo } from './cards';
import Logo from '../components/Logo';
import { usePaged } from './paged';

const Delta = (p: { v: number; label: string }) => <span class={`flex items-center gap-1 text-sm font-semibold ${p.v >= 0 ? 'text-green-600' : 'text-red-500'}`}>{p.v >= 0 ? '↑' : '↓'} {Math.abs(p.v)}%<span class="font-normal text-muted"> {p.label}</span></span>;

function Kpis(p: { a: any; label: string }) {
  const items = () => [
    { icon: MessageSquare, bg: 'bg-brand-100 text-brand-600', v: num(p.a.totals.enquiries), l: 'New Enquiries', c: p.a.change.enquiries },
    { icon: FileText, bg: 'bg-blue-50 text-blue-600', v: num(p.a.totals.quotesSent), l: 'Quotes Sent', c: p.a.change.quotesSent },
    { icon: ShoppingCart, bg: 'bg-green-50 text-green-600', v: num(p.a.totals.orders), l: 'Orders Received', c: p.a.change.orders },
    { icon: BarChart3, bg: 'bg-purple-50 text-purple-600', v: gbp(p.a.totals.revenue), l: 'Total Revenue', c: p.a.change.revenue },
  ];
  return <div class="grid grid-cols-4 gap-2"><For each={items()}>{(i) => <div class="rounded-2xl border border-slate-100 bg-white p-2.5 shadow-sm"><span class={`grid size-10 place-items-center rounded-full ${i.bg}`}><i.icon size={20} /></span><b class="mt-2 block truncate text-[1.3rem] leading-tight">{i.v}</b><span class="block text-[0.75rem] leading-tight text-slate-500">{i.l}</span><span class={`mt-1.5 flex items-center gap-0.5 text-[0.8125rem] font-semibold ${i.c >= 0 ? 'text-green-600' : 'text-red-500'}`}><ArrowUp size={14} class={i.c >= 0 ? '' : 'rotate-180'} />{i.c >= 0 ? '+' : '−'}{Math.abs(i.c)}%</span><span class="block text-[0.6875rem] text-slate-400">{p.label}</span></div>}</For></div>;
}

export function Dashboard() {
  const [a, { refetch }] = useApi<any>(() => '/business/analytics?days=7');
  const [biz] = useApi<any>(() => '/business/me');
  const [tab, setTab] = createSignal('Recent Enquiries');
  const enq = usePaged((p) => (tab() === 'Recent Enquiries' ? `/enquiries?as=business&pageSize=5&page=${p}` : null), 5);
  const ord = usePaged((p) => (tab() === 'Recent Orders' ? `/orders?as=business&pageSize=5&page=${p}` : null), 5);
  const rev = usePaged((p) => (tab() === 'Reviews' && biz() ? `/businesses/${biz().id}/reviews?pageSize=5&page=${p}` : null), 5);
  return (
    <div>
      <header class="flex items-center justify-between gap-2 px-4 pb-2 pt-4 safe-top"><Logo size={30} tagline={false} /><div class="flex items-center gap-2"><BellButton plain /><button class="flex items-center gap-2 rounded-full py-1 pl-1 pr-2" onClick={() => navigate('/business-profile')} aria-label="Business profile"><Show when={biz()?.logoUrl} fallback={<Avatar name={biz()?.name ?? 'B'} size={42} />}><span class="grid size-11 place-items-center overflow-hidden rounded-full bg-navy-800 p-1"><img src={biz().logoUrl} alt="" class="max-h-full object-contain" /></span></Show><span class="max-w-[7rem] truncate font-medium">{biz()?.name}</span><ChevronDown size={18} /></button></div></header>
      <Show when={biz()} fallback={<SkeletonList n={1} h="h-32" />}>
        <section class="mx-4 mt-2 grid grid-cols-[1fr_44%] items-center gap-3"><div class="min-w-0"><p class="text-slate-500">Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 18 ? 'Afternoon' : 'Evening'},</p><h1 class="flex items-center gap-1.5 text-[1.8rem] font-extrabold leading-tight">{biz().name}{biz().verified && <BadgeCheck class="shrink-0 fill-brand-500 text-white" size={26} aria-label="Verified" />}</h1><p class="text-slate-500">{biz().tagline ?? (user()?.role === 'RETAILER' ? 'Retailer' : 'Electrical Wholesaler & Supplier')}</p><p class="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-600"><span class="flex items-center gap-1"><MapPin size={15} />{biz().city}</span><span class={`flex items-center gap-1.5 ${biz().verified ? 'text-green-600' : 'text-amber-600'}`}><span class="size-2 rounded-full bg-current" />{biz().verified ? 'Active Supplier' : 'Verification pending'}</span></p></div>
          <button class="relative h-28 overflow-hidden rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950" onClick={() => navigate(`/suppliers/${biz().id}`)} aria-label="View store"><Show when={biz().coverUrl}><img src={biz().coverUrl} alt="" class="size-full object-cover" /></Show><span class="absolute bottom-2 right-2 flex items-center gap-1 rounded-lg bg-black/60 px-2 py-1 text-xs font-medium text-white">View Store <ExternalLink size={12} /></span></button></section>
      </Show>
      <div class="p-4">
        <Show when={a()} fallback={<Show when={!a.error} fallback={<ErrorBox error={a.error} retry={refetch} />}><SkeletonList n={2} h="h-32" /></Show>}><Kpis a={a()} label="vs last week" /></Show>
        <div class="mb-2 mt-5 flex items-center justify-between"><h2 class="text-[1.4rem] font-extrabold">Quick Actions</h2><a href="#/analytics" class="flex items-center gap-0.5 font-medium">Analytics <ChevronRight size={18} /></a></div>
        <div class="grid grid-cols-4 gap-2 text-[0.8125rem] font-medium">{[[Box, 'Add Product', '/my-products?new=1', 'bg-brand-100 border-brand-100'], [Layers, 'Manage Stock', '/my-products', 'bg-slate-50 border-slate-100'], [MessageSquare, 'View Enquiries', '/enquiries', 'bg-slate-50 border-slate-100'], [FileText, 'View Orders', '/orders', 'bg-slate-50 border-slate-100']].map(([I, l, to, bg]: any, i: number) => <button class={`flex flex-col items-start gap-2 rounded-2xl border p-3 text-left leading-tight ${bg}`} onClick={() => navigate(to)}><span class={i === 0 ? 'grid size-9 place-items-center rounded-full bg-brand-500' : ''}><I size={i === 0 ? 20 : 24} /></span><span class="flex items-end gap-0.5">{l}<ChevronRight size={14} class="shrink-0" /></span></button>)}</div>
        <div class="no-scrollbar mt-5 flex gap-6 overflow-x-auto border-b border-line" role="tablist">{['Recent Enquiries', 'Recent Orders', 'Top Products', 'Reviews'].map((t) => <button role="tab" aria-selected={tab() === t} onClick={() => setTab(t)} class={`shrink-0 border-b-[3px] pb-3 pt-1 text-[0.9375rem] font-semibold ${tab() === t ? 'border-brand-500' : 'border-transparent text-slate-500'}`}>{t}</button>)}</div>
        <Show when={tab() === 'Recent Enquiries'}><Show when={enq.items().length || !enq.loading()} fallback={<SkeletonList />}><Show when={enq.items().length} fallback={<Empty title="No enquiries yet" />}><ul>{<For each={enq.items()}>{(e) => <li class="mt-2"><button class="flex w-full items-center gap-3 rounded-2xl border border-slate-100 bg-white p-2 text-left shadow-sm" onClick={() => navigate(`/enquiries/${e.id}`)}><ProductImg src={e.product?.imageUrl} alt={e.subject} contain class="h-[4.6rem] w-[5.4rem] shrink-0 rounded-xl" /><span class="min-w-0 flex-1"><b class="block truncate text-[1rem]">{e.subject}</b><span class="block text-sm text-slate-500">By {e.customer.name}</span><Show when={e.customer.city}><span class="flex items-center gap-1 text-sm text-slate-500"><Building2 size={14} />{e.customer.city}</span></Show></span><span class="text-right"><StatusPill status={e.status} /><span class="block text-xs text-muted">{ago(e.updatedAt)}</span></span><ChevronRight size={16} class="text-slate-300" /></button></li>}</For>}</ul></Show></Show></Show>
        <Show when={tab() === 'Recent Orders'}><Show when={ord.items().length || !ord.loading()} fallback={<SkeletonList />}><Show when={ord.items().length} fallback={<Empty title="No orders yet" />}><ul><For each={ord.items()}>{(o) => <li class="flex items-center justify-between border-b border-line py-3"><span><b>{o.enquiry.subject}</b><span class="block text-sm text-muted">{o.buyer.name} · {ago(o.createdAt)}</span></span><span class="text-right"><b>{gbp(o.total)}</b><span class="block"><StatusPill status={o.status} /></span></span></li>}</For></ul></Show></Show></Show>
        <Show when={tab() === 'Top Products'}><Show when={a()?.topProducts.length} fallback={<Empty title="No product enquiries yet" />}><ul><For each={a()!.topProducts}>{(t: any, i) => <li class="flex items-center gap-3 border-b border-line py-3"><span class="grid size-7 place-items-center rounded-full bg-brand-100 text-sm font-bold">{i() + 1}</span><ProductImg src={t.imageUrl} alt={t.name} class="size-12 rounded-lg" /><b class="flex-1 truncate">{t.name}</b><span class="text-sm text-muted">{t.enquiries} enquiries</span></li>}</For></ul></Show></Show>
        <Show when={tab() === 'Reviews'}><Show when={rev.items().length || !rev.loading()} fallback={<SkeletonList />}><Show when={rev.items().length} fallback={<Empty title="No reviews yet" />}><ul><For each={rev.items()}>{(r) => <li class="border-b border-line py-3"><div class="flex justify-between"><b>{r.author}</b><Stars rating={r.rating} /></div><p class="text-slate-600">{r.body}</p></li>}</For></ul></Show></Show></Show>
      </div>
    </div>
  );
}

export function Analytics() {
  const [days, setDays] = createSignal(30);
  const [a, { refetch }] = createResource(days, (d) => client.get(`/business/analytics?days=${d}`));
  const [sec, setSec] = createSignal('Overview');
  const go = (t: string) => { setSec(t); document.getElementById(`an-${t.toLowerCase()}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const COL: Record<string, string> = { NEW: '#fdb913', IN_PROGRESS: '#3b82f6', REPLIED: '#22c55e', COMPLETED: '#a855f7', CLOSED: '#cbd5e1', PROCESSING: '#fdb913', SHIPPED: '#3b82f6', DELIVERED: '#22c55e', CANCELLED: '#ef4444' };
  return (
    <div><TopBar title="Analytics" subtitle="Track your business performance" backTo="/dashboard" right={<label class="relative"><Calendar size={16} class="pointer-events-none absolute left-3 top-3.5" /><span class="sr-only">Period</span><select class="input w-auto pl-9 py-2 font-semibold" value={days()} onChange={(e) => setDays(Number(e.currentTarget.value))}><option value="7">Last 7 Days</option><option value="30">Last 30 Days</option><option value="90">Last 90 Days</option></select></label>} />
      <Show when={!a.error} fallback={<ErrorBox error={a.error} retry={refetch} />}>
        <Show when={a()} fallback={<SkeletonList n={4} h="h-40" />}>
          <div class="space-y-3 p-4">
            <div class="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4" role="tablist">{['Overview', 'Enquiries', 'Orders', 'Products'].map((t) => <button role="tab" aria-selected={sec() === t} onClick={() => go(t)} class={`shrink-0 rounded-xl px-5 py-2.5 text-[0.9375rem] font-medium ${sec() === t ? 'bg-brand-100' : 'text-slate-500'}`}>{t}</button>)}</div>
            <div id="an-overview" class="scroll-mt-24"><Kpis a={a()} label="vs previous period" /></div>
            <section id="an-enquiries" class="card scroll-mt-24 p-4"><h2 class="font-extrabold">Enquiries Trend</h2><AreaChart data={a().trend.map((t: any) => ({ label: new Date(t.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), value: t.count }))} /></section>
            <div class="grid grid-cols-[1.5fr_1fr] gap-3">
              <section class="card min-w-0 p-3.5"><h2 class="mb-3 font-extrabold">Enquiry Status</h2><Show when={a().enquiryStatus.length} fallback={<p class="text-sm text-muted">No enquiries in this period.</p>}><Donut segments={a().enquiryStatus.map((s: any) => ({ label: STATUS_LABEL[s.status], value: s.count, color: COL[s.status] }))} /></Show></section>
              <section class="card flex min-w-0 flex-col items-center p-3.5 text-center"><h2 class="self-start font-extrabold">Conversion Rate</h2>
                <svg viewBox="0 0 100 100" class="mt-2 size-28" role="img" aria-label={`${a().conversionRate}% of enquiries became orders`}><circle cx="50" cy="50" r="42" fill="none" stroke="#eef0f3" stroke-width="8" /><circle cx="50" cy="50" r="42" fill="none" stroke="#22c55e" stroke-width="8" stroke-linecap="round" stroke-dasharray={`${(Math.min(100, a().conversionRate) / 100) * 264} 264`} transform="rotate(-90 50 50)" /><text x="50" y="50" text-anchor="middle" font-size="20" font-weight="800" fill="#011223">{a().conversionRate}%</text><text x="50" y="66" text-anchor="middle" font-size="8.5" fill="#64748b">Enquiry to Order</text></svg></section>
            </div>
            <section id="an-products" class="card scroll-mt-24 p-4"><h2 class="mb-3 font-extrabold">Top Products by Enquiries</h2><Show when={a().topProducts.length} fallback={<p class="text-sm text-muted">No product enquiries yet.</p>}>{(() => { const max = Math.max(...a().topProducts.map((t: any) => t.enquiries)); return <ul class="space-y-3"><For each={a().topProducts}>{(t: any, i) => <li class="flex items-center gap-3"><span class={`grid size-7 place-items-center rounded-full text-xs font-bold text-white ${['bg-brand-500', 'bg-slate-400', 'bg-orange-400', 'bg-slate-300'][i()] ?? 'bg-slate-300'}`}>{i() + 1}</span><ProductImg src={t.imageUrl} alt="" contain class="size-11 shrink-0 rounded-lg" /><div class="min-w-0 flex-1"><div class="flex justify-between text-sm"><b class="truncate">{t.name}</b><span class="text-muted">{t.enquiries}</span></div><div class="mt-1 h-2 rounded-full bg-slate-100"><div class={`h-2 rounded-full ${['bg-brand-500', 'bg-blue-500', 'bg-green-500', 'bg-purple-500'][i()] ?? 'bg-slate-400'}`} style={{ width: `${(t.enquiries / max) * 100}%` }} /></div></div></li>}</For></ul>; })()}</Show></section>
            <section id="an-orders" class="card scroll-mt-24 p-4"><h2 class="mb-3 font-extrabold">Order Status</h2><Show when={a().orderStatus.length} fallback={<p class="text-sm text-muted">No orders in this period.</p>}><Donut segments={a().orderStatus.map((s: any) => ({ label: STATUS_LABEL[s.status], value: s.count, color: COL[s.status] }))} /></Show></section>
          </div>
        </Show>
      </Show>
    </div>
  );
}

type PForm = { id?: string; name: string; subtitle: string; description: string; sku: string; brand: string; categoryId: string; price: string; unit: string; stock: string; imageUrls: string[]; featured: boolean; specs: string };
const blank: PForm = { name: '', subtitle: '', description: '', sku: '', brand: '', categoryId: '', price: '', unit: 'piece', stock: '0', imageUrls: [], featured: false, specs: '' };

export function MyProducts() {
  const [status, setStatus] = createSignal(''); const [search, setSearch] = createSignal('');
  const list = usePaged((p) => `/business/products?page=${p}&pageSize=12${status() ? `&status=${status()}` : ''}${search() ? `&q=${encodeURIComponent(search())}` : ''}`, 12);
  const [cats] = useApi<{ items: any[] }>(() => '/categories');
  const [form, setForm] = createSignal<PForm | null>(location.hash.includes('new=1') ? { ...blank } : null);
  const [errs, setErrs] = createSignal<Record<string, string>>({}); const [busy, setBusy] = createSignal(false); const [up, setUp] = createSignal(false);
  const [del, setDel] = createSignal<any>(null);
  const set = (k: keyof PForm, v: any) => setForm({ ...form()!, [k]: v });

  const edit = (p: any) => { setErrs({}); setForm({ id: p.id, name: p.name, subtitle: p.subtitle ?? '', description: p.description ?? '', sku: p.sku, brand: p.brand ?? '', categoryId: p.categoryId, price: String(p.price), unit: p.unit, stock: String(p.stock), imageUrls: p.imageUrls, featured: p.featured, specs: Object.entries(p.specs ?? {}).map(([k, v]) => `${k}: ${v}`).join('\n') }); };
  async function upload(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0]; if (!file) return;
    setUp(true); try { const r = await client.upload('/uploads?purpose=image', file); set('imageUrls', [...form()!.imageUrls, r.url].slice(0, 8)); } catch (e) { toastErr(e); } finally { setUp(false); (e.currentTarget as HTMLInputElement).value = ''; }
  }
  async function save(e: Event) {
    e.preventDefault(); const f = form()!;
    const specs: Record<string, string> = {}; for (const line of f.specs.split('\n')) { const i = line.indexOf(':'); if (i > 0) specs[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
    const payload = { name: f.name, subtitle: f.subtitle || null, description: f.description || null, sku: f.sku, brand: f.brand || null, categoryId: f.categoryId, price: Number(f.price), unit: f.unit || 'piece', stock: Math.floor(Number(f.stock)), specs, imageUrls: f.imageUrls, featured: f.featured };
    const v = productInputSchema.safeParse(payload);
    if (!v.success) { const m: Record<string, string> = {}; for (const i of v.error.issues) m[String(i.path[0])] ??= i.message; setErrs(m); return; }
    setBusy(true); setErrs({});
    try {
      if (f.id) await client.patch(`/business/products/${f.id}`, v.data); else { const r = await client.post('/business/products', v.data); if (r.status === 'PENDING') toast('Product submitted for approval'); }
      if (f.id) toast('Product updated'); setForm(null); list.reload();
    } catch (e: any) { if (e.fields) setErrs(e.fields); else if (e.code === 'SKU_TAKEN') setErrs({ sku: e.message }); else toastErr(e); } finally { setBusy(false); }
  }
  const archive = async (p: any) => { try { await client.patch(`/business/products/${p.id}`, { status: p.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED' }); toast(p.status === 'ARCHIVED' ? 'Product restored' : 'Product archived'); list.reload(); } catch (e) { toastErr(e); } };
  const remove = async () => { try { await client.del(`/business/products/${del().id}`); toast('Product deleted'); list.reload(); } catch (e) { toastErr(e); } };
  const E = (k: string) => errs()[k];

  return (
    <div>
      <TopBar title="Products" subtitle="Manage your listings and stock" right={<button class="btn btn-primary px-3 py-2" onClick={() => { setErrs({}); setForm({ ...blank, categoryId: cats()?.items[0]?.id ?? '' }); }}><Plus size={18} />Add</button>} />
      <div class="space-y-3 px-4">
        <input class="input" type="search" placeholder="Search by name or SKU…" aria-label="Search products" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} />
        <div class="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">{[['', 'All'], ['ACTIVE', 'Active'], ['PENDING', 'Pending'], ['REJECTED', 'Rejected'], ['ARCHIVED', 'Archived']].map(([k, l]) => <button onClick={() => setStatus(k!)} class={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold ${status() === k ? 'bg-brand-500' : 'bg-slate-100'}`}>{l}</button>)}</div>
        <Show when={!list.error()} fallback={<ErrorBox error={list.error()} retry={list.reload} />}>
          <Show when={list.items().length || !list.loading()} fallback={<SkeletonList />}>
            <Show when={list.items().length} fallback={<Empty icon={<Package />} title="No products yet" text="Add your first product to appear in search." action={<button class="btn btn-primary" onClick={() => setForm({ ...blank, categoryId: cats()?.items[0]?.id ?? '' })}>Add product</button>} />}>
              <For each={list.items()}>{(p) => (
                <article class="card flex gap-3 p-3"><ProductImg src={p.imageUrls[0]} alt={p.name} class="size-20 shrink-0 rounded-xl" /><div class="min-w-0 flex-1"><div class="flex items-start justify-between gap-2"><b class="truncate">{p.name}</b><StatusPill status={p.status} /></div><p class="truncate text-xs text-muted">SKU {p.sku} · {p.category}</p><p class="mt-1 flex items-center justify-between"><b>{gbp(p.price)}<span class="text-xs font-normal text-muted"> /{p.unit}</span></b><span class={`text-sm font-semibold ${p.stock === 0 ? 'text-red-500' : p.stock < 10 ? 'text-amber-600' : 'text-green-600'}`}>{p.stock === 0 ? 'Out of stock' : `${p.stock} in stock`}</span></p>
                  <div class="mt-2 flex gap-2"><button class="btn btn-outline px-3 py-1.5 text-xs" onClick={() => edit(p)}><Pencil size={14} />Edit</button><button class="btn btn-outline px-3 py-1.5 text-xs" onClick={() => archive(p)} disabled={p.status === 'PENDING' || p.status === 'REJECTED'}><Archive size={14} />{p.status === 'ARCHIVED' ? 'Restore' : 'Archive'}</button><button class="btn btn-danger ml-auto px-3 py-1.5" onClick={() => setDel(p)} aria-label={`Delete ${p.name}`}><Trash2 size={14} /></button></div></div></article>
              )}</For>
              <Show when={list.hasMore()}><button class="btn btn-outline w-full" onClick={list.more}>Load more</button></Show>
            </Show>
          </Show>
        </Show>
      </div>
      <Modal open={!!form()} onClose={() => setForm(null)} title={form()?.id ? 'Edit product' : 'Add product'}>
        <Show when={form()}><form class="space-y-3" onSubmit={save} novalidate>
          <Field label="Product name" error={E('name')}><input class="input" value={form()!.name} onInput={(e) => set('name', e.currentTarget.value)} /></Field>
          <Field label="Subtitle (size, variant…)" error={E('subtitle')}><input class="input" value={form()!.subtitle} onInput={(e) => set('subtitle', e.currentTarget.value)} placeholder="2.5mm – 100m | Grey" /></Field>
          <div class="grid grid-cols-2 gap-3"><Field label="SKU" error={E('sku')}><input class="input" value={form()!.sku} onInput={(e) => set('sku', e.currentTarget.value)} /></Field><Field label="Brand" error={E('brand')}><input class="input" value={form()!.brand} onInput={(e) => set('brand', e.currentTarget.value)} /></Field></div>
          <Field label="Category" error={E('categoryId')}><select class="input" value={form()!.categoryId} onChange={(e) => set('categoryId', e.currentTarget.value)}><option value="">Select…</option><For each={cats()?.items}>{(c) => <option value={c.id}>{c.name}</option>}</For></select></Field>
          <div class="grid grid-cols-3 gap-3"><Field label="Price (£)" error={E('price')}><input class="input" inputmode="decimal" value={form()!.price} onInput={(e) => set('price', e.currentTarget.value)} /></Field><Field label="Unit" error={E('unit')}><input class="input" value={form()!.unit} onInput={(e) => set('unit', e.currentTarget.value)} /></Field><Field label="Stock" error={E('stock')}><input class="input" inputmode="numeric" value={form()!.stock} onInput={(e) => set('stock', e.currentTarget.value)} /></Field></div>
          <Field label="Description" error={E('description')}><textarea class="input min-h-24" value={form()!.description} onInput={(e) => set('description', e.currentTarget.value)} /></Field>
          <Field label="Specifications (one “Name: value” per line)"><textarea class="input min-h-20 font-mono text-xs" value={form()!.specs} onInput={(e) => set('specs', e.currentTarget.value)} placeholder={'Size: 2.5mm\nLength: 100m'} /></Field>
          <div><span class="label">Images (JPG/PNG/WebP, max 5MB)</span><div class="flex flex-wrap gap-2"><For each={form()!.imageUrls}>{(u, i) => <div class="relative"><img src={u} alt="" class="size-16 rounded-lg object-cover" /><button type="button" class="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-red-600 text-white" aria-label="Remove image" onClick={() => set('imageUrls', form()!.imageUrls.filter((_, j) => j !== i()))}><X size={12} /></button></div>}</For>
            <label class="grid size-16 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-line text-slate-400">{up() ? <Spinner /> : <Camera size={22} />}<input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" onChange={upload} disabled={up()} aria-label="Upload image" /></label></div></div>
          <label class="flex items-center gap-2 text-sm"><input type="checkbox" class="size-4 accent-amber-500" checked={form()!.featured} onChange={(e) => set('featured', e.currentTarget.checked)} />Feature this product</label>
          <button class="btn btn-primary w-full" disabled={busy()}>{busy() ? <Spinner /> : form()!.id ? 'Save changes' : 'Create product'}</button>
        </form></Show>
      </Modal>
      <Confirm open={!!del()} onClose={() => setDel(null)} title="Delete product?" text={`“${del()?.name}” will be permanently removed. This can't be undone.`} danger confirmLabel="Delete" onConfirm={remove} />
    </div>
  );
}

export function BusinessProfile() {
  const [b, { refetch }] = useApi<any>(() => '/business/me');
  const [cats] = useApi<{ items: any[] }>(() => '/categories');
  const [ver, { refetch: refetchVer }] = useApi<{ items: any[] }>(() => '/me/verification');
  const [f, setF] = createSignal<any>(null); const [busy, setBusy] = createSignal(false); const [errs, setErrs] = createSignal<Record<string, string>>({}); const [docUp, setDocUp] = createSignal(false);
  createEffect(() => { if (b() && !f()) setF({ name: b().name, tagline: b().tagline ?? '', description: b().description ?? '', addressLine: b().addressLine ?? '', city: b().city ?? '', postcode: b().postcode ?? '', lat: b().lat ?? '', lng: b().lng ?? '', phone: b().phone ?? '', website: b().website ?? '', openDays: b().openDays, opensAt: b().opensAt, closesAt: b().closesAt, services: b().services.join(', '), categoryIds: b().categoryIds, logoUrl: b().logoUrl ?? '', coverUrl: b().coverUrl ?? '' }); });
  const init = () => f();
  const set = (k: string, v: any) => setF({ ...f(), [k]: v });
  const nn = (s: string) => (s === '' ? null : s);
  async function save(e: Event) {
    e.preventDefault(); const x = f();
    const v = businessUpdateSchema.safeParse({ name: x.name, tagline: nn(x.tagline), description: nn(x.description), addressLine: nn(x.addressLine), city: nn(x.city), postcode: nn(x.postcode), lat: x.lat === '' ? null : Number(x.lat), lng: x.lng === '' ? null : Number(x.lng), phone: nn(x.phone), website: nn(x.website), openDays: x.openDays, opensAt: x.opensAt, closesAt: x.closesAt, services: x.services.split(',').map((s: string) => s.trim()).filter(Boolean), categoryIds: x.categoryIds, logoUrl: nn(x.logoUrl), coverUrl: nn(x.coverUrl) });
    if (!v.success) { const m: Record<string, string> = {}; for (const i of v.error.issues) m[String(i.path[0])] ??= i.message; setErrs(m); toast('Please fix the highlighted fields', 'err'); return; }
    setBusy(true); setErrs({}); try { await client.patch('/business/me', v.data); toast('Business profile saved'); refetch(); } catch (e) { toastErr(e); } finally { setBusy(false); }
  }
  async function imgUp(field: 'logoUrl' | 'coverUrl', e: Event) { const file = (e.currentTarget as HTMLInputElement).files?.[0]; if (!file) return; try { const r = await client.upload('/uploads?purpose=image', file); set(field, r.url); toast('Image uploaded — remember to save'); } catch (e) { toastErr(e); } }
  async function docs(e: Event) {
    const files = Array.from((e.currentTarget as HTMLInputElement).files ?? []); if (!files.length) return;
    setDocUp(true);
    try { const uploaded = []; for (const file of files.slice(0, 5)) { const r = await client.upload('/uploads?purpose=document', file); uploaded.push({ assetId: r.id, label: file.name.slice(0, 70) }); } await client.post('/me/verification', { type: 'Business Verification', documents: uploaded }); toast('Documents submitted for review'); refetch(); refetchVer(); }
    catch (e) { toastErr(e); } finally { setDocUp(false); }
  }
  const E = (k: string) => errs()[k];
  return (
    <div><TopBar title="Business profile" subtitle="Shown to customers across LITS" backTo="/profile" />
      <Show when={!b.error} fallback={<ErrorBox error={b.error} retry={refetch} />}>
        <Show when={init()} fallback={<SkeletonList n={4} />}>
          <form class="space-y-4 p-4" onSubmit={save} novalidate>
            <section class="card flex items-center justify-between p-4"><div><b>Verification</b><p class="text-sm text-muted">Verified businesses get a badge and instant product listing.</p></div><StatusPill status={b().verification} /></section>
            <section class="card space-y-3 p-4"><h2 class="font-extrabold">Verification documents</h2><p class="text-sm text-muted">Upload ID, proof of address or trade certification (JPG, PNG, WebP or PDF, max 5MB each). Only you and LITS admins can view them.</p>
              <label class="btn btn-outline w-full cursor-pointer">{docUp() ? <Spinner /> : <><Upload size={18} />Upload documents</>}<input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" class="sr-only" onChange={docs} disabled={docUp() || b().verification === 'VERIFIED'} /></label>
              <Show when={ver()?.items.length}><ul class="text-sm">{ver()!.items.map((v) => <li class="flex justify-between border-t border-line py-2"><span>{v.type} · {v.documents.length} file(s)</span><StatusPill status={v.status} /></li>)}</ul></Show></section>
            <section class="card space-y-3 p-4"><h2 class="font-extrabold">Basics</h2>
              <Field label="Business name" error={E('name')}><input class="input" value={f().name} onInput={(e) => set('name', e.currentTarget.value)} /></Field>
              <Field label="Tagline" error={E('tagline')}><input class="input" value={f().tagline} onInput={(e) => set('tagline', e.currentTarget.value)} /></Field>
              <Field label="About" error={E('description')}><textarea class="input min-h-24" value={f().description} onInput={(e) => set('description', e.currentTarget.value)} /></Field>
              <div class="grid grid-cols-2 gap-3"><div><span class="label">Logo</span><label class="grid h-24 cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed border-line text-slate-400"><Show when={f().logoUrl} fallback={<Camera />}><img src={f().logoUrl} alt="Logo" class="size-full object-cover" /></Show><input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" onChange={(e) => imgUp('logoUrl', e)} aria-label="Upload logo" /></label></div><div><span class="label">Cover</span><label class="grid h-24 cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed border-line text-slate-400"><Show when={f().coverUrl} fallback={<Camera />}><img src={f().coverUrl} alt="Cover" class="size-full object-cover" /></Show><input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" onChange={(e) => imgUp('coverUrl', e)} aria-label="Upload cover" /></label></div></div></section>
            <section class="card space-y-3 p-4"><h2 class="font-extrabold">Location & contact</h2>
              <Field label="Address" error={E('addressLine')}><input class="input" value={f().addressLine} onInput={(e) => set('addressLine', e.currentTarget.value)} /></Field>
              <div class="grid grid-cols-2 gap-3"><Field label="City"><input class="input" value={f().city} onInput={(e) => set('city', e.currentTarget.value)} /></Field><Field label="Postcode"><input class="input" value={f().postcode} onInput={(e) => set('postcode', e.currentTarget.value)} /></Field></div>
              <div class="grid grid-cols-2 gap-3"><Field label="Latitude" error={E('lat')} hint="For map & distance"><input class="input" inputmode="decimal" value={f().lat} onInput={(e) => set('lat', e.currentTarget.value)} /></Field><Field label="Longitude" error={E('lng')}><input class="input" inputmode="decimal" value={f().lng} onInput={(e) => set('lng', e.currentTarget.value)} /></Field></div>
              <button type="button" class="btn btn-outline w-full" onClick={() => navigator.geolocation?.getCurrentPosition((p) => { set('lat', p.coords.latitude.toFixed(5)); set('lng', p.coords.longitude.toFixed(5)); toast('Coordinates set from your location'); }, () => toast('Location unavailable', 'err'))}>Use my current location</button>
              <div class="grid grid-cols-2 gap-3"><Field label="Phone" error={E('phone')}><input class="input" type="tel" value={f().phone} onInput={(e) => set('phone', e.currentTarget.value)} /></Field><Field label="Website" error={E('website')}><input class="input" inputmode="url" value={f().website} onInput={(e) => set('website', e.currentTarget.value)} placeholder="https://" /></Field></div></section>
            <section class="card space-y-3 p-4"><h2 class="font-extrabold">Hours & services</h2>
              <div class="grid grid-cols-3 gap-3"><Field label="Days"><input class="input" value={f().openDays} onInput={(e) => set('openDays', e.currentTarget.value)} placeholder="Mon - Sat" /></Field><Field label="Opens" error={E('opensAt')}><input class="input" type="time" value={f().opensAt} onInput={(e) => set('opensAt', e.currentTarget.value)} /></Field><Field label="Closes" error={E('closesAt')}><input class="input" type="time" value={f().closesAt} onInput={(e) => set('closesAt', e.currentTarget.value)} /></Field></div>
              <Field label="Services (comma separated)"><input class="input" value={f().services} onInput={(e) => set('services', e.currentTarget.value)} placeholder="Click & Collect, Local Delivery" /></Field>
              <fieldset><legend class="label">Categories you supply</legend><div class="flex flex-wrap gap-2"><For each={cats()?.items}>{(c) => <label class={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${f().categoryIds.includes(c.id) ? 'border-brand-500 bg-brand-100 font-semibold' : 'border-line'}`}><input type="checkbox" class="sr-only" checked={f().categoryIds.includes(c.id)} onChange={(e) => set('categoryIds', e.currentTarget.checked ? [...f().categoryIds, c.id] : f().categoryIds.filter((x: string) => x !== c.id))} />{c.name}</label>}</For></div></fieldset></section>
            <button class="btn btn-primary w-full py-4" disabled={busy()}>{busy() ? <Spinner /> : 'Save business profile'}</button>
          </form>
        </Show>
      </Show>
    </div>
  );
}
