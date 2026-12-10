/**
 * Supplier Analytics (Figma: "LITS Mobile Analytics Dashboard"): KPIs, enquiries trend, enquiry status, conversion rate,
 * top products, top locations, revenue trend and order status, all from GET /business/analytics.
 */
import { createMemo, createResource, createSignal, For, Show } from 'solid-js';
import { MessageSquare, FileText, ShoppingCart, BarChart3, ArrowUp, Calendar, ChevronDown, ChevronRight } from 'lucide-solid';
import { gbp } from '../lib/format';
import { ErrorBox, SkeletonList } from '../lib/ui';
import { client } from './state';
import { TopBar } from './chrome';
import { ProductImg } from './cards';

type Row = { date: string; count: number; quotes: number };
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const pctOf = (v: number, t: number) => (t ? Math.round((v / t) * 100) : 0);
const short = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const long = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** A round axis maximum that splits into 4 even steps. */
const niceMax = (m: number) => { const raw = Math.max(1, m) / 4; const p = 10 ** Math.floor(Math.log10(raw)); const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw)!; return step * 4; };
const money = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n)));

const Change = (p: { v: number; suffix?: string; class?: string }) => (
  <span class={`inline-flex items-center gap-0.5 font-semibold ${p.v >= 0 ? 'text-green-600' : 'text-red-500'} ${p.class ?? ''}`}><ArrowUp size={12} stroke-width={2.6} class={p.v >= 0 ? '' : 'rotate-180'} />{Math.abs(p.v)}{p.suffix ?? '%'}</span>
);
const Card = (p: { id?: string; title?: string; right?: any; class?: string; big?: boolean; children: any }) => (
  <section id={p.id} class={`min-w-0 scroll-mt-28 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm ${p.class ?? ''}`}>
    <Show when={p.title}><div class="mb-2 flex items-start justify-between gap-2"><h2 class={`min-w-0 font-extrabold leading-tight ${p.big ? 'text-[0.95rem]' : 'text-[0.8rem]'}`}>{p.title}</h2>{p.right}</div></Show>
    {p.children}
  </section>
);

/* ---------- charts ---------- */

function TrendChart(p: { rows: Row[]; showQuotes: boolean }) {
  const W = 320, H = 150, L = 22, R = 6, T = 8, B = 20;
  const max = () => niceMax(Math.max(...p.rows.map((r) => Math.max(r.count, p.showQuotes ? r.quotes : 0))));
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, p.rows.length - 1);
  const y = (v: number) => T + (1 - v / max()) * (H - T - B);
  const line = (k: 'count' | 'quotes') => p.rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r[k]).toFixed(1)}`).join('');
  const area = (k: 'count' | 'quotes') => `${line(k)}L${x(p.rows.length - 1)},${H - B}L${x(0)},${H - B}Z`;
  const peak = () => p.rows.reduce((b, r, i) => (r.count > p.rows[b]!.count ? i : b), 0);
  const [sel, setSel] = createSignal<number | null>(null);
  const at = () => sel() ?? peak();
  const pick = (e: PointerEvent) => { const r = (e.currentTarget as SVGElement).getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setSel(Math.max(0, Math.min(p.rows.length - 1, Math.round(((px - L) / (W - L - R)) * (p.rows.length - 1))))); };
  const labels = () => { const n = p.rows.length; return [0, 1, 2, 3, 4, 5].map((k) => Math.round((k * (n - 1)) / 5)); };
  const tip = () => { const i = at(), r = p.rows[i]!; const tx = Math.min(W - R - 74, Math.max(L, x(i) - 37)); return { i, r, tx, ty: Math.max(0, y(r.count) - 34) }; };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="w-full touch-none select-none" onPointerDown={pick} onPointerMove={(e) => e.buttons && pick(e)} role="img" aria-label={`Enquiries per day, peak ${p.rows[peak()]?.count ?? 0} on ${p.rows[peak()] ? long(p.rows[peak()]!.date) : ''}`}>
      <defs><linearGradient id="enqFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fdb913" stop-opacity="0.45" /><stop offset="1" stop-color="#fdb913" stop-opacity="0.03" /></linearGradient></defs>
      <For each={[0, 1, 2, 3, 4]}>{(k) => { const v = (max() / 4) * k; return <g><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#eef0f3" stroke-width="1" /><text x={L - 5} y={y(v) + 3} font-size="8" text-anchor="end" fill="#94a3b8">{Math.round(v)}</text></g>; }}</For>
      <Show when={p.showQuotes}><path d={area('quotes')} fill="#cbd5e1" fill-opacity="0.25" /><path d={line('quotes')} fill="none" stroke="#b6bfcc" stroke-width="1.4" stroke-linejoin="round" /></Show>
      <path d={area('count')} fill="url(#enqFill)" /><path d={line('count')} fill="none" stroke="#fdb913" stroke-width="2" stroke-linejoin="round" />
      <For each={labels()}>{(i, k) => <text x={x(i)} y={H - 6} font-size="8" text-anchor={k() === 0 ? 'start' : k() === labels().length - 1 ? 'end' : 'middle'} fill="#94a3b8">{p.rows[i] ? short(p.rows[i]!.date) : ''}</text>}</For>
      <Show when={p.rows.length}>
        <line x1={x(tip().i)} x2={x(tip().i)} y1={y(tip().r.count)} y2={H - B} stroke="#94a3b8" stroke-dasharray="3 3" />
        <circle cx={x(tip().i)} cy={y(tip().r.count)} r="4" fill="#fff" stroke="#fdb913" stroke-width="2.2" />
        <g transform={`translate(${tip().tx},${tip().ty})`}><rect width="74" height="26" rx="5" fill="#fff" stroke="#e2e8f0" /><text x="37" y="11" font-size="8.5" font-weight="700" text-anchor="middle" fill="#011223">{tip().r.count} Enquiries</text><text x="37" y="21" font-size="7" text-anchor="middle" fill="#64748b">{long(tip().r.date)}</text></g>
      </Show>
    </svg>
  );
}

function Donut(p: { segs: { label: string; value: number; color: string }[]; size?: number; legendClass?: string; stack?: boolean }) {
  const total = () => sum(p.segs.map((s) => s.value));
  const C = 2 * Math.PI * 38;
  const arcs = () => { let off = 0; return p.segs.filter((s) => s.value).map((s) => { const len = (s.value / total()) * C; const a = { ...s, len, off }; off += len; return a; }); };
  return (
    <div class={p.stack ? 'flex flex-col items-center gap-2' : 'flex items-center gap-2'}>
      <svg viewBox="0 0 100 100" class="shrink-0" style={{ width: `${(p.size ?? 96) / 16}rem` }} role="img" aria-label={`${total()} total`}>
        <circle cx="50" cy="50" r="38" fill="none" stroke="#f1f5f9" stroke-width="14" />
        <For each={arcs()}>{(a) => <circle cx="50" cy="50" r="38" fill="none" stroke={a.color} stroke-width="14" stroke-dasharray={`${Math.max(0, a.len - 1.2)} ${C}`} stroke-dashoffset={-a.off} transform="rotate(-90 50 50)" />}</For>
        <text x="50" y="52" text-anchor="middle" font-size="20" font-weight="800" fill="#011223">{total()}</text><text x="50" y="66" text-anchor="middle" font-size="10" fill="#64748b">Total</text>
      </svg>
      <ul class={`min-w-0 space-y-1.5 ${p.stack ? 'w-full' : 'flex-1'} ${p.legendClass ?? 'text-[0.72rem]'}`}>
        <For each={p.segs}>{(s) => <li class="grid grid-cols-[auto_1fr_auto_auto] items-center gap-1.5"><span class="size-2.5 rounded-full" style={{ background: s.color }} /><span class="truncate">{s.label}</span><b class="text-right">{s.value}</b><span class="w-7 text-right text-slate-500">{pctOf(s.value, total())}%</span></li>}</For>
      </ul>
    </div>
  );
}

/* Great Britain and Northern Ireland, simplified (lng, lat). */
const GB: [number, number][] = [[-5, 58.6], [-3, 58.65], [-3.05, 58.4], [-4, 57.9], [-3.6, 57.65], [-1.8, 57.6], [-2.05, 57.15], [-2.5, 56.6], [-2.8, 56.35], [-3.2, 56.05], [-2.5, 56], [-1.6, 55.6], [-1.4, 55], [-1.2, 54.6], [-0.4, 54.4], [-0.1, 54.1], [0.1, 53.6], [0.35, 53.1], [0, 52.9], [0.6, 52.95], [1.7, 52.7], [1.75, 52.45], [1.6, 52], [0.95, 51.8], [0.6, 51.45], [1.4, 51.35], [1, 51], [0.3, 50.8], [-0.8, 50.75], [-1.9, 50.65], [-3, 50.7], [-3.5, 50.4], [-4.2, 50.35], [-5.7, 50.05], [-5, 50.5], [-4.2, 51], [-3, 51.2], [-2.7, 51.5], [-3.2, 51.45], [-4.3, 51.65], [-5.1, 51.75], [-4.2, 52.3], [-4.1, 52.75], [-4.7, 52.8], [-4.3, 53.2], [-3.1, 53.35], [-3, 53.75], [-3.4, 54.1], [-3.6, 54.6], [-3.2, 54.95], [-4.4, 54.75], [-5, 54.85], [-5.15, 55.4], [-4.8, 55.95], [-5.6, 55.4], [-5.6, 56.3], [-6.1, 56.7], [-5.7, 57.3], [-5.8, 57.9]];
const NI: [number, number][] = [[-5.5, 54.65], [-6, 55.25], [-7.3, 55.25], [-8.1, 54.6], [-7.6, 54.15], [-6.3, 54.05], [-5.5, 54.4]];
const CITY: Record<string, [number, number]> = { London: [-0.13, 51.51], Manchester: [-2.24, 53.48], Birmingham: [-1.89, 52.49], Leeds: [-1.55, 53.8], Bristol: [-2.59, 51.45], Glasgow: [-4.25, 55.86], Edinburgh: [-3.19, 55.95], Liverpool: [-2.98, 53.41], Cardiff: [-3.18, 51.48], Newcastle: [-1.61, 54.98], Sheffield: [-1.47, 53.38], Nottingham: [-1.15, 52.95], Belfast: [-5.93, 54.6], Leicester: [-1.13, 52.64], Southampton: [-1.4, 50.9] };
const proj = ([lng, lat]: [number, number]) => [((lng + 8.3) * 0.59 * 10).toFixed(1), ((58.8 - lat) * 10).toFixed(1)];
const poly = (pts: [number, number][]) => pts.map((p, i) => `${i ? 'L' : 'M'}${proj(p).join(',')}`).join('') + 'Z';
const cityKey = (c: string) => Object.keys(CITY).find((k) => c.toLowerCase().includes(k.toLowerCase()));

function UkMap(p: { locs: { city: string; count: number }[] }) {
  const max = () => Math.max(1, ...p.locs.map((l) => l.count));
  return (
    <svg viewBox="0 0 62 92" class="mx-auto h-[5.5rem]" role="img" aria-label="Map of where enquiries come from">
      <path d={poly(GB)} fill="#e2e8f0" stroke="#cbd5e1" stroke-width="0.4" /><path d={poly(NI)} fill="#e2e8f0" stroke="#cbd5e1" stroke-width="0.4" />
      <For each={p.locs.filter((l) => cityKey(l.city))}>{(l) => { const [cx, cy] = proj(CITY[cityKey(l.city)!]!); const r = 1.6 + (l.count / max()) * 2.6; return <g><circle cx={cx} cy={cy} r={r * 1.9} fill="#fdb913" fill-opacity="0.25" /><circle cx={cx} cy={cy} r={r} fill="#fdb913" stroke="#fff" stroke-width="0.6" /></g>; }}</For>
    </svg>
  );
}

function RevenueBars(p: { rows: { date: string; value: number }[] }) {
  const W = 200, H = 96, L = 20, T = 6, B = 14;
  const max = () => niceMax(Math.max(...p.rows.map((r) => r.value)));
  const bw = () => (W - L) / p.rows.length;
  const y = (v: number) => T + (1 - v / max()) * (H - T - B);
  const labels = () => { const n = p.rows.length; return [0, Math.round((n - 1) / 2), n - 1]; };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} class="w-full" role="img" aria-label="Revenue per day">
      <For each={[0, 1, 2]}>{(k) => { const v = (max() / 2) * k; return <g><line x1={L} x2={W} y1={y(v)} y2={y(v)} stroke="#eef0f3" /><text x={L - 3} y={y(v) + 2.5} font-size="7" text-anchor="end" fill="#94a3b8">{money(v)}</text></g>; }}</For>
      <For each={p.rows}>{(r, i) => <rect x={L + i() * bw() + bw() * 0.18} y={y(r.value)} width={bw() * 0.64} height={Math.max(0, H - B - y(r.value))} rx="1" fill="#4ade80" />}</For>
      <For each={labels()}>{(i) => <text x={Math.min(W - 12, Math.max(L + 10, L + i * bw() + bw() / 2))} y={H - 3} font-size="7" text-anchor="middle" fill="#94a3b8">{p.rows[i] ? short(p.rows[i]!.date) : ''}</text>}</For>
    </svg>
  );
}

/* ---------- screen ---------- */

const ENQ = [['NEW', 'New', '#fdb913'], ['IN_PROGRESS', 'In Progress', '#3b82f6'], ['REPLIED', 'Replied', '#22c55e'], ['COMPLETED', 'Completed', '#a855f7'], ['CLOSED', 'Closed', '#cbd5e1']] as const;
const ORD = [['PROCESSING', 'Processing', '#fdb913'], ['SHIPPED', 'Shipped', '#3b82f6'], ['DELIVERED', 'Delivered', '#22c55e'], ['CANCELLED', 'Cancelled', '#ef4444']] as const;
const RANK = ['bg-brand-500', 'bg-slate-400', 'bg-orange-400', 'bg-slate-300'];
const BAR = ['bg-brand-500', 'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-slate-400'];

export function Analytics() {
  const [days, setDays] = createSignal(30);
  const [a, { refetch }] = createResource(days, (d) => client.get(`/business/analytics?days=${d}`));
  const [sec, setSec] = createSignal('Overview');
  const [quotes, setQuotes] = createSignal(true);
  const vs = () => ({ 7: 'vs previous week', 30: 'vs previous month', 90: 'vs previous quarter' } as Record<number, string>)[days()];
  const go = (t: string) => { setSec(t); if (t === 'Overview') window.scrollTo({ top: 0, behavior: 'smooth' }); else document.getElementById(`an-${t.toLowerCase()}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const segs = (list: readonly (readonly [string, string, string])[], groups: { status: string; count: number }[]) =>
    list.map(([k, label, color]) => ({ label, color, value: groups.find((g) => g.status === k)?.count ?? 0 })).filter((s) => s.value || s.label !== 'Completed');
  const topTotal = createMemo(() => sum(a()?.topProducts.map((t: any) => t.enquiries) ?? []));
  const locTotal = createMemo(() => sum(a()?.topLocations.map((t: any) => t.count) ?? []));
  const revTotal = createMemo(() => sum(a()?.revenueTrend.map((r: any) => r.value) ?? []));
  return (
    <div class="bg-[#f7f8fa]">
      <TopBar title="Analytics" subtitle="Track your business performance" backTo="/dashboard" right={
        <label class="relative flex shrink-0 items-center rounded-xl border border-slate-200 bg-white text-[0.75rem] font-semibold"><Calendar size={14} class="pointer-events-none absolute left-2" /><span class="sr-only">Period</span>
          <select class="appearance-none bg-transparent py-2 pl-7 pr-6 outline-none" value={days()} onChange={(e) => setDays(Number(e.currentTarget.value))}><option value="7">Last 7 Days</option><option value="30">Last 30 Days</option><option value="90">Last 90 Days</option></select><ChevronDown size={13} class="pointer-events-none absolute right-1.5" /></label>} />
      <div class="px-4 pb-2 pt-1">
        <div class="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 shadow-sm" role="tablist">{['Overview', 'Enquiries', 'Orders', 'Products', 'Revenue'].map((t) => <button role="tab" aria-selected={sec() === t} onClick={() => go(t)} class={`flex-1 shrink-0 whitespace-nowrap rounded-xl px-1.5 py-2 text-[0.74rem] font-semibold ${sec() === t ? 'bg-brand-100 text-ink' : 'text-slate-500'}`}>{t}</button>)}</div>
      </div>
      <Show when={!a.error} fallback={<ErrorBox error={a.error} retry={refetch} />}>
        <Show when={a()} fallback={<div class="p-4"><SkeletonList n={4} h="h-40" /></div>}>
          <div class="space-y-3 px-4 pb-4 pt-1">
            {/* KPIs */}
            <div class="grid grid-cols-4 gap-2">
              {[
                { icon: MessageSquare, bg: 'bg-brand-100 text-brand-600', v: String(a().totals.enquiries), l: 'Total Enquiries', c: a().change.enquiries },
                { icon: FileText, bg: 'bg-blue-50 text-blue-600', v: String(a().totals.quotesSent), l: 'Quotes Sent', c: a().change.quotesSent },
                { icon: ShoppingCart, bg: 'bg-green-50 text-green-600', v: String(a().totals.orders), l: 'Orders Received', c: a().change.orders },
                { icon: BarChart3, bg: 'bg-purple-50 text-purple-600', v: gbp(a().totals.revenue).replace(/\.\d\d$/, ''), l: 'Total Revenue', c: a().change.revenue },
              ].map((k) => (
                <div class="min-w-0 rounded-2xl border border-slate-100 bg-white p-2 shadow-sm">
                  <span class={`grid size-8 place-items-center rounded-full ${k.bg}`}><k.icon size={16} /></span>
                  <b class="mt-1.5 block truncate text-[1.1rem] leading-tight">{k.v}</b>
                  <span class="block text-[0.66rem] leading-tight text-slate-500">{k.l}</span>
                  <Change v={k.c} class="mt-1 text-[0.7rem]" />
                  <span class="block text-[0.6rem] leading-tight text-slate-400">{vs()}</span>
                </div>
              ))}
            </div>

            {/* Enquiries trend */}
            <Card id="an-enquiries" big title="Enquiries Trend" right={
              <div class="flex items-center gap-2.5 text-[0.68rem] font-medium">
                <span class="flex items-center gap-1"><span class="size-2 rounded-full bg-brand-500" />Enquiries</span>
                <button class={`flex items-center gap-1 ${quotes() ? '' : 'text-slate-400 line-through'}`} onClick={() => setQuotes(!quotes())} aria-pressed={quotes()}><span class="size-2 rounded-full border border-slate-400 bg-slate-200" />Quotes Sent</button>
              </div>}>
              <TrendChart rows={a().trend} showQuotes={quotes()} />
            </Card>

            {/* Status + conversion */}
            <div class="grid grid-cols-[1.6fr_1fr] gap-2.5">
              <Card title="Enquiry Status">
                <Show when={a().enquiryStatus.length} fallback={<p class="text-sm text-muted">No enquiries in this period.</p>}><Donut size={64} segs={segs(ENQ, a().enquiryStatus)} legendClass="text-[0.64rem]" /></Show>
              </Card>
              <Card title="Conversion Rate">
                <svg viewBox="0 0 100 100" class="mx-auto block w-[5.4rem]" role="img" aria-label={`${a().conversionRate}% of enquiries became orders`}>
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#eef0f3" stroke-width="9" />
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#22c55e" stroke-width="9" stroke-linecap="round" stroke-dasharray={`${(Math.min(100, a().conversionRate) / 100) * 264} 264`} transform="rotate(-90 50 50)" />
                  <text x="50" y="52" text-anchor="middle" font-size="20" font-weight="800" fill="#011223">{Math.round(a().conversionRate)}%</text><text x="50" y="66" text-anchor="middle" font-size="8.5" fill="#64748b">Enquiry to Order</text>
                </svg>
                <p class="mt-1 text-center text-[0.62rem] text-slate-500"><Change v={Math.round(a().conversionChange ?? 0)} class="mr-1 rounded-full bg-green-50 px-1.5 py-0.5" />{vs()}</p>
              </Card>
            </div>

            {/* Top products + locations */}
            <div class="grid grid-cols-[1.2fr_1fr] gap-2.5">
              <Card id="an-products" title="Top Products by Enquiries" right={<a href="#/my-products" class="flex shrink-0 items-center text-[0.68rem] font-semibold text-blue-600">View All<ChevronRight size={12} /></a>}>
                <Show when={a().topProducts.length} fallback={<p class="text-sm text-muted">No product enquiries yet.</p>}>
                  <ul class="space-y-2.5"><For each={a().topProducts.slice(0, 4)}>{(t: any, i) => (
                    <li class="flex items-center gap-1.5">
                      <span class={`grid size-4 shrink-0 place-items-center rounded-full text-[0.55rem] font-bold text-white ${RANK[i()] ?? 'bg-slate-300'}`}>{i() + 1}</span>
                      <ProductImg src={t.imageUrl} alt="" contain class="size-8 shrink-0 rounded-md" />
                      <div class="min-w-0 flex-1"><b class="block truncate text-[0.68rem] leading-tight">{t.name}</b><span class="block text-[0.6rem] text-slate-500">{t.enquiries} enquiries</span>
                        <div class="mt-0.5 flex items-center gap-1"><div class="h-1.5 flex-1 rounded-full bg-slate-100"><div class={`h-1.5 rounded-full ${BAR[i()]}`} style={{ width: `${pctOf(t.enquiries, topTotal())}%` }} /></div><span class="text-[0.6rem] text-slate-500">{pctOf(t.enquiries, topTotal())}%</span></div></div>
                    </li>)}</For></ul>
                </Show>
              </Card>
              <Card title="Top Locations">
                <Show when={a().topLocations.length} fallback={<p class="text-sm text-muted">No enquiries yet.</p>}>
                  <UkMap locs={a().topLocations} />
                  <ul class="mt-1.5 space-y-1.5"><For each={a().topLocations}>{(l: any) => (
                    <li class="text-[0.62rem]"><div class="flex items-center gap-1"><span class="flex-1 truncate">{l.city}</span><b>{l.count}</b><span class="w-6 text-right text-slate-500">{pctOf(l.count, locTotal())}%</span></div>
                      <div class="mt-0.5 h-1 rounded-full bg-slate-100"><div class="h-1 rounded-full bg-blue-500" style={{ width: `${pctOf(l.count, locTotal())}%` }} /></div></li>)}</For></ul>
                </Show>
              </Card>
            </div>

            {/* Revenue + order status */}
            <div class="grid grid-cols-[1.2fr_1fr] gap-2.5">
              <Card id="an-revenue" title="Revenue Trend" right={<span class="flex shrink-0 items-center gap-1 text-[0.7rem]"><b>{gbp(revTotal()).replace(/\.\d\d$/, '')}</b><Change v={a().change.revenue} class="rounded-full bg-green-50 px-1.5 py-0.5 text-[0.62rem]" /></span>}>
                <RevenueBars rows={a().revenueTrend} />
              </Card>
              <Card id="an-orders" title="Order Status">
                <Show when={a().orderStatus.length} fallback={<p class="text-sm text-muted">No orders in this period.</p>}><Donut size={76} stack segs={segs(ORD, a().orderStatus)} legendClass="text-[0.64rem]" /></Show>
              </Card>
            </div>
          </div>
        </Show>
      </Show>
    </div>
  );
}
