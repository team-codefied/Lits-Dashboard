import { createSignal, For, Show, createResource, onCleanup, Suspense } from 'solid-js';
import { Search, Send, FileText, Check, X, Bell, LogOut, Lock, User as UserIcon, Briefcase, ShieldCheck, Camera, Star, CheckCheck, ChevronRight, MessageSquare, MoreHorizontal, Building2, CircleCheck, CircleX, Filter, Mail, Phone, ShoppingCart, Heart, Globe, PoundSterling, Pencil } from 'lucide-solid';
import { changePasswordSchema, profileUpdateSchema, quotationSchema, ENQUIRY_STATUSES } from '@lits/shared';
import { navigate, back } from '../lib/router';
import { ago, gbp, dateShort, ROLE_LABEL, STATUS_LABEL } from '../lib/format';
import { Confirm, Empty, ErrorBox, Field, Modal, SkeletonList, Spinner, StatusPill, debounced, toast, toastErr } from '../lib/ui';
import { client, refreshBadges, setUnread, unread, user, isBusinessUser, useApi } from './state';
import { BackButton, BellButton, Row, TopBar } from './chrome';

/** Read-only preference row (the app has one language and currency today). */
const Info = (p: { icon: any; title: string; value: string }) => <div class="flex min-h-14 items-center gap-3 border-b border-line py-3 last:border-0"><span class="grid size-10 place-items-center rounded-xl bg-slate-50 text-ink"><p.icon size={20} /></span><span class="flex-1"><span class="block font-semibold">{p.title}</span><span class="block text-sm text-muted">{p.value}</span></span></div>;
import { Avatar, ProductImg, BizLogo, Stars, Dist } from './cards';
import { usePaged } from './paged';

const TABS = [['ALL', 'All'], ['NEW', 'New'], ['IN_PROGRESS', 'In Progress'], ['REPLIED', 'Replied'], ['COMPLETED', 'Completed'], ['CLOSED', 'Closed']] as const;

export function Enquiries() {
  const hasBiz = () => !!user()?.businessId;
  const [as, setAs] = createSignal<'buyer' | 'business'>(isBusinessUser() ? 'business' : 'buyer');
  const [status, setStatus] = createSignal('ALL'); const [search, setSearch] = createSignal('');
  const dq = debounced(search, 350);
  const list = usePaged((p) => `/enquiries?as=${as()}&page=${p}&pageSize=10${status() !== 'ALL' ? `&status=${status()}` : ''}${dq() ? `&q=${encodeURIComponent(dq())}` : ''}`, 10);
  const counts = () => list.extra()?.counts ?? {};
  const biz = () => as() === 'business';
  const light = () => biz() && isBusinessUser();
  const tabs = () => (light() ? TABS.filter(([k]) => k !== 'COMPLETED') : TABS.filter(([k]) => k !== 'CLOSED'));
  const DOT: Record<string, string> = { NEW: 'bg-red-100 text-red-600', IN_PROGRESS: 'bg-blue-100 text-blue-600', REPLIED: 'bg-amber-100 text-amber-600', CLOSED: 'bg-green-100 text-green-700', COMPLETED: 'bg-green-100 text-green-700', ALL: 'bg-brand-500 text-navy-900' };
  // Buyer card footer: what happens next, in the design's words.
  const NEXT: Record<string, [any, string, string]> = {
    NEW: [MessageSquare, 'Enquiry sent', 'Waiting for supplier response'], IN_PROGRESS: [MessageSquare, 'Supplier replied', 'Reviewing quotation'],
    REPLIED: [FileText, 'Quotation received', 'Check pricing and details'], COMPLETED: [CircleCheck, 'Order placed', 'Enquiry completed successfully'], CLOSED: [CircleX, 'Enquiry closed', 'No further action required'],
  };
  return (
    <div>
      <header class={`px-4 pb-3 pt-2 safe-top ${light() ? 'bg-[#f7f8fa]' : 'bg-navy-950 text-white'}`}><BackButton dark={!light()} to={isBusinessUser() ? '/dashboard' : '/home'} class="-ml-2 mb-1" />
        <div class="flex items-start justify-between gap-3"><div><h1 class="text-[1.9rem] font-extrabold leading-tight">{biz() ? 'Enquiries' : 'Enquiry List'}</h1><p class={light() ? 'text-slate-500' : 'text-slate-200'}>{biz() ? 'Manage and respond to buyer enquiries' : 'Track and manage your enquiries'}</p></div><button class={`grid size-12 shrink-0 place-items-center rounded-full ${light() ? 'bg-white shadow-sm' : 'border border-white/15'}`} onClick={() => document.getElementById('enq-search')?.focus()} aria-label="Search enquiries"><Search size={22} /></button></div>
        <Show when={hasBiz() && !isBusinessUser()}><div class="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-white/10 p-1" role="tablist">{(['buyer', 'business'] as const).map((k) => <button role="tab" aria-selected={as() === k} onClick={() => { setAs(k); setStatus('ALL'); }} class={`rounded-lg py-2 text-sm font-bold ${as() === k ? 'bg-brand-500 text-navy-900' : ''}`}>{k === 'buyer' ? 'Sent' : 'Received'}</button>)}</div></Show>
        <div class="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4" role="tablist">
          <For each={tabs()}>{([k, l]) => light()
            ? <button role="tab" aria-selected={status() === k} onClick={() => setStatus(k)} class={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border-b-[3px] px-3.5 py-2.5 text-[0.9375rem] font-medium ${status() === k ? 'border-brand-500 bg-brand-100' : 'border-transparent'}`}>{l}<span class={`grid min-w-6 place-items-center rounded-full px-1.5 text-[0.8125rem] font-bold ${status() === k ? 'bg-brand-500 text-navy-900' : DOT[k]}`}>{counts()[k] ?? 0}</span></button>
            : <button role="tab" aria-selected={status() === k} onClick={() => setStatus(k)} class={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2.5 text-[0.9375rem] font-medium ${status() === k ? 'bg-brand-500 font-bold text-navy-900' : 'border border-white/10 bg-white/5'}`}>{l} ({counts()[k] ?? 0})</button>}</For>
        </div>
        <Show when={!light()}><div class="mt-3 flex gap-2"><div class="relative flex-1"><Search size={20} class="absolute left-3.5 top-3.5 text-ink" /><input id="enq-search" class="input pl-11 text-ink" type="search" placeholder="Search enquiries, suppliers or products..." aria-label="Search enquiries" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} /></div><button class="grid size-12 shrink-0 place-items-center rounded-xl border border-white/15" onClick={() => setStatus('ALL')} aria-label="Show all enquiries"><Filter size={21} /></button></div></Show>
        <Show when={light()}><input id="enq-search" class="input mt-3" type="search" placeholder="Search enquiries, buyers or products..." aria-label="Search enquiries" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} /></Show>
      </header>
      <div class={`space-y-3 p-4 ${light() ? '' : 'relative -mt-2 rounded-t-3xl bg-white'}`}>
        <Show when={!list.error()} fallback={<ErrorBox error={list.error()} retry={list.reload} />}>
          <Show when={list.items().length || !list.loading()} fallback={<SkeletonList />}>
            <Show when={list.items().length} fallback={<Empty title="No enquiries here" text={biz() ? 'New buyer enquiries will appear here.' : 'Find a supplier and send your first enquiry.'} action={!biz() && <button class="btn btn-primary" onClick={() => navigate('/suppliers')}>Browse suppliers</button>} />}>
              <For each={list.items()}>{(e) => (
                <Show when={biz()} fallback={(() => { const [I, t, sub] = NEXT[e.status] ?? NEXT.NEW!; return (
                  <article class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                    <button class="flex w-full gap-3 text-left" onClick={() => navigate(`/enquiries/${e.id}`)}>
                      <ProductImg src={e.product?.imageUrl} alt={e.subject} contain class="h-[5.5rem] w-[6.5rem] shrink-0 rounded-xl" />
                      <div class="min-w-0 flex-1"><div class="flex items-start justify-between gap-2"><h3 class="truncate text-lg font-bold">{e.subject}</h3><StatusPill status={e.status} /></div>
                        <div class="flex items-start justify-between gap-2"><p class="truncate text-slate-500">{e.product?.subtitle ?? ''}</p><span class="shrink-0 text-xs text-slate-500">{ago(e.updatedAt)}</span></div>
                        <div class="mt-1.5 flex items-center gap-2"><BizLogo name={e.business.name} src={e.business.logoUrl} w={58} h={30} class="border border-slate-100" /><div class="min-w-0"><b class="block truncate text-sm">{e.business.name}</b><span class="flex items-center gap-2 text-xs"><Stars rating={e.business.rating} count={e.business.reviewCount} class="!text-xs" /><Dist km={e.business.distanceKm} /></span></div></div></div>
                    </button>
                    <div class="mt-2.5 flex items-center gap-3 rounded-xl bg-slate-50 p-2.5 text-sm"><I size={22} class="shrink-0" /><span class="min-w-0 flex-1"><b class="block font-medium">{t}</b><span class="block truncate text-slate-500">{sub}</span></span><button class="flex shrink-0 items-center gap-1 rounded-lg bg-white px-3 py-2 font-medium shadow-sm" onClick={() => navigate(`/enquiries/${e.id}`)}>View Details <ChevronRight size={16} /></button></div>
                  </article>); })()}>
                  <article class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                    <button class="flex w-full gap-3 text-left" onClick={() => navigate(`/enquiries/${e.id}`)}>
                      <ProductImg src={e.product?.imageUrl} alt={e.subject} contain class="size-[5.5rem] shrink-0 rounded-xl" />
                      <div class="min-w-0 flex-1"><div class="flex items-start justify-between gap-2"><h3 class="truncate text-[1.0625rem] font-bold">{e.subject}</h3><StatusPill status={e.status} /></div>
                        <div class="flex items-center justify-between gap-2"><p class="truncate font-medium text-slate-500">{e.customer.name}</p><span class="flex shrink-0 items-center text-xs text-slate-500">{ago(e.updatedAt)}<ChevronRight size={16} class="text-ink" /></span></div>
                        <p class="flex items-center gap-1.5 truncate text-sm text-slate-500"><Building2 size={15} class="shrink-0" />{e.customer.city ?? 'Buyer'}</p></div>
                    </button>
                    <div class="mt-2 flex items-center gap-2"><p class="line-clamp-2 flex-1 rounded-xl bg-slate-50 p-2.5 text-sm text-slate-600">{e.lastMessage}</p>
                      <button class={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2.5 font-semibold ${e.status === 'NEW' || e.status === 'IN_PROGRESS' ? 'bg-brand-100' : 'border border-slate-200 bg-white'}`} onClick={() => navigate(`/enquiries/${e.id}`)}><MessageSquare size={18} />{e.status === 'NEW' || e.status === 'IN_PROGRESS' ? 'Reply' : 'View'}</button>
                      <button class="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-50" onClick={() => navigate(`/enquiries/${e.id}`)} aria-label="More options"><MoreHorizontal size={20} /></button></div>
                  </article>
                </Show>
              )}</For>
              <Show when={list.hasMore()}><button class="btn btn-outline w-full" onClick={list.more} disabled={list.loading()}>{list.loading() ? <Spinner /> : 'Load more'}</button></Show>
            </Show>
          </Show>
        </Show>
      </div>
    </div>
  );
}

export function EnquiryDetail(p: { id: string }) {
  const [d, { refetch, mutate }] = createResource(() => p.id, (id) => client.get(`/enquiries/${id}`));
  const [body, setBody] = createSignal(''); const [busy, setBusy] = createSignal(false);
  const [qOpen, setQOpen] = createSignal(false); const [amount, setAmount] = createSignal(''); const [note, setNote] = createSignal(''); const [days, setDays] = createSignal('14'); const [qErr, setQErr] = createSignal('');
  const [confirm, setConfirm] = createSignal<null | 'close' | 'accept'>(null);
  const poll = setInterval(() => !document.hidden && !busy() && refetch(), 12000); onCleanup(() => clearInterval(poll));
  let end: HTMLDivElement | undefined;
  const isBiz = () => d()?.viewerRole === 'business';
  const closed = () => d()?.status === 'COMPLETED' || d()?.status === 'CLOSED';
  const openQuote = () => d()?.quotations.find((q: any) => q.status === 'SENT');

  async function act<T>(fn: () => Promise<T>, ok?: string) { setBusy(true); try { await fn(); if (ok) toast(ok); await refetch(); refreshBadges(); setTimeout(() => end?.scrollIntoView({ behavior: 'smooth' }), 100); } catch (e) { toastErr(e); } finally { setBusy(false); } }
  const send = (e: Event) => { e.preventDefault(); if (!body().trim()) return; const b = body(); setBody(''); act(() => client.post(`/enquiries/${p.id}/messages`, { body: b })); };
  const sendQuote = (e: Event) => {
    e.preventDefault();
    const v = quotationSchema.safeParse({ amount: Number(amount()), note: note() || undefined, validDays: Number(days()) });
    if (!v.success) { setQErr(v.error.issues[0]!.path[0] === 'amount' ? 'Enter a valid amount' : 'Check the validity period (1–90 days)'); return; }
    setQErr(''); setQOpen(false); act(() => client.post(`/enquiries/${p.id}/quotations`, v.data), 'Quotation sent'); setAmount(''); setNote('');
  };
  return (
    <Suspense fallback={<SkeletonList n={3} />}>
      <Show when={!d.error} fallback={<><TopBar title="Enquiry" backTo="/enquiries" /><ErrorBox error={d.error} retry={refetch} /></>}>
        <Show when={d()}>{(e) => (
          <div class="flex min-h-dvh flex-col pb-20">
            <TopBar title={e().subject} subtitle={isBiz() ? `From ${e().customer.name}` : e().business.name} backTo="/enquiries" right={<StatusPill status={e().status} />} />
            <div class="flex-1 space-y-4 px-4 pb-4">
              <Show when={e().items.length}><section class="card divide-y divide-line">{e().items.map((i: any) => <button class="flex w-full items-center gap-3 p-3 text-left" onClick={() => navigate(`/products/${i.product.id}`)}><ProductImg src={i.product.imageUrls[0]} alt={i.product.name} class="size-14 shrink-0 rounded-lg" /><span class="min-w-0 flex-1"><b class="block truncate">{i.product.name}</b><span class="text-sm text-muted">{i.product.subtitle}</span></span><span class="text-right"><b>× {i.quantity}</b><span class="block text-sm text-muted">{gbp(i.product.price)}</span></span></button>)}</section></Show>
              <Show when={e().order}><div class="rounded-2xl bg-green-50 p-4 text-green-800"><b>Order placed</b> — {gbp(e().order.total)} · <StatusPill status={e().order.status} /></div></Show>
              <For each={e().quotations}>{(q: any) => (
                <section class={`card p-4 ${q.status === 'SENT' ? 'border-brand-500' : ''}`}><div class="flex items-center justify-between"><span class="flex items-center gap-2 font-bold"><FileText size={18} />Quotation</span><StatusPill status={q.status === 'SENT' ? 'PENDING' : q.status === 'ACCEPTED' ? 'COMPLETED' : 'CLOSED'} /></div>
                  <p class="mt-2 text-3xl font-extrabold">{gbp(q.amount)}</p><p class="text-sm text-muted">{q.note}{q.validUntil && ` · valid until ${dateShort(q.validUntil)}`}</p>
                  <Show when={q.status === 'SENT' && !isBiz()}><div class="mt-3 grid grid-cols-2 gap-2"><button class="btn btn-outline" disabled={busy()} onClick={() => act(() => client.post(`/quotations/${q.id}/respond`, { decision: 'DECLINE' }), 'Quotation declined')}><X size={16} />Decline</button><button class="btn btn-primary" disabled={busy()} onClick={() => setConfirm('accept')}><Check size={16} />Accept &amp; order</button></div></Show>
                </section>)}</For>
              <section aria-label="Messages" aria-live="polite" class="space-y-2">
                <For each={e().messages}>{(m: any) => <div class={`flex ${m.mine ? 'justify-end' : ''}`}><div class={`max-w-[85%] rounded-2xl px-4 py-2.5 ${m.mine ? 'rounded-br-md bg-brand-500 text-navy-900' : 'rounded-bl-md bg-slate-100'}`}><p class="whitespace-pre-wrap break-words">{m.body}</p><p class="mt-0.5 text-[0.6875rem] opacity-60">{m.sender.name} · {ago(m.createdAt)}</p></div></div>}</For>
                <div ref={end} />
              </section>
              <Show when={isBiz() && !closed()}>
                <div class="flex flex-wrap items-center gap-2"><label class="label m-0">Status</label><select class="input w-auto py-2" value={e().status} onChange={(ev) => act(() => client.patch(`/enquiries/${p.id}/status`, { status: ev.currentTarget.value }), 'Status updated')}>{ENQUIRY_STATUSES.map((s) => <option value={s}>{STATUS_LABEL[s]}</option>)}</select><button class="btn btn-dark ml-auto" onClick={() => setQOpen(true)}><FileText size={16} />Send quotation</button></div>
              </Show>
              <Show when={!isBiz() && !closed()}><button class="text-sm font-semibold text-red-600" onClick={() => setConfirm('close')}>Close this enquiry</button></Show>
              <Show when={closed() && !isBiz()}><button class="btn btn-outline w-full" onClick={() => navigate(`/suppliers/${e().business.id}`)}><Star size={16} />Rate this supplier</button></Show>
            </div>
            <Show when={!closed()} fallback={<p class="px-4 pb-4 text-center text-sm text-muted">This enquiry is {STATUS_LABEL[e().status].toLowerCase()}.</p>}>
              <form onSubmit={send} class="fixed bottom-0 left-1/2 z-40 flex w-full max-w-[480px] -translate-x-1/2 gap-2 border-t border-line bg-white p-3 safe-bottom"><input class="input flex-1" placeholder={isBiz() ? 'Reply to customer…' : 'Write a message…'} aria-label="Message" maxlength="2000" value={body()} onInput={(ev) => setBody(ev.currentTarget.value)} /><button class="btn btn-primary px-4" disabled={busy() || !body().trim()} aria-label="Send message"><Send size={18} /></button></form>
            </Show>
            <Modal open={qOpen()} onClose={() => setQOpen(false)} title="Send quotation">
              <form class="space-y-4" onSubmit={sendQuote} novalidate><Field label="Total price (£, ex. VAT)" error={qErr()}><input class="input" inputmode="decimal" value={amount()} onInput={(ev) => setAmount(ev.currentTarget.value)} placeholder="0.00" /></Field><Field label="Valid for (days)"><input class="input" type="number" min="1" max="90" value={days()} onInput={(ev) => setDays(ev.currentTarget.value)} /></Field><Field label="Note (optional)"><textarea class="input" maxlength="1000" value={note()} onInput={(ev) => setNote(ev.currentTarget.value)} placeholder="Delivery, discounts, lead time…" /></Field><button class="btn btn-primary w-full" disabled={busy()}>Send quotation</button></form>
            </Modal>
            <Confirm open={confirm() === 'close'} onClose={() => setConfirm(null)} title="Close enquiry?" text="The supplier will be notified. You can't reopen a closed enquiry." danger confirmLabel="Close enquiry" onConfirm={() => act(() => client.patch(`/enquiries/${p.id}/status`, { status: 'CLOSED' }), 'Enquiry closed')} />
            <Confirm open={confirm() === 'accept'} onClose={() => setConfirm(null)} title="Accept quotation?" text={`This places an order with ${e().business.name} for ${openQuote() ? gbp(openQuote().amount) : 'the quoted amount'}.`} confirmLabel="Accept & order" onConfirm={() => act(() => client.post(`/quotations/${openQuote().id}/respond`, { decision: 'ACCEPT' }), 'Order placed')} />
          </div>
        )}</Show>
      </Show>
    </Suspense>
  );
}

export function Notifications() {
  const list = usePaged((p) => `/notifications?page=${p}&pageSize=20`, 20);
  const open = async (n: any) => {
    if (!n.readAt) { await client.post(`/notifications/${n.id}/read`).catch(() => {}); refreshBadges(); }
    const d = n.data ?? {};
    if (d.enquiryId) navigate(`/enquiries/${d.enquiryId}`); else if (d.orderId) navigate('/orders'); else if (d.productId) navigate(isBusinessUser() ? '/my-products' : `/products/${d.productId}`); else if (d.verificationId) navigate('/business-profile');
    list.reload();
  };
  const readAll = async () => { try { await client.post('/notifications/read-all'); setUnread(0); list.reload(); } catch (e) { toastErr(e); } };
  return (
    <div><TopBar title="Notifications" backTo="/" right={<Show when={unread() > 0}><button class="btn btn-outline px-3 py-2 text-xs" onClick={readAll}><CheckCheck size={15} />Mark all read</button></Show>} />
      <Show when={!list.error()} fallback={<ErrorBox error={list.error()} retry={list.reload} />}>
        <Show when={list.items().length || !list.loading()} fallback={<SkeletonList />}>
          <Show when={list.items().length} fallback={<Empty icon={<Bell />} title="You're all caught up" text="Enquiry replies, quotes and account updates show up here." />}>
            <ul class="divide-y divide-line">{<For each={list.items()}>{(n) => <li><button class={`flex w-full gap-3 px-4 py-3.5 text-left ${n.readAt ? '' : 'bg-brand-50/60'}`} onClick={() => open(n)}><span class={`mt-1.5 size-2.5 shrink-0 rounded-full ${n.readAt ? 'bg-transparent' : 'bg-brand-500'}`} /><span class="min-w-0 flex-1"><b class="block">{n.title}</b><span class="block text-sm text-slate-600">{n.body}</span><span class="text-xs text-muted">{ago(n.createdAt)}</span></span><ChevronRight size={18} class="mt-2 text-slate-300" /></button></li>}</For>}</ul>
            <Show when={list.hasMore()}><div class="p-4"><button class="btn btn-outline w-full" onClick={list.more}>Load more</button></div></Show>
          </Show>
        </Show>
      </Show>
    </div>
  );
}

export function Orders() {
  const as = () => (isBusinessUser() ? 'business' : 'buyer');
  const list = usePaged((p) => `/orders?as=${as()}&page=${p}&pageSize=15`, 15);
  const setStatus = async (id: string, status: string) => { try { await client.patch(`/orders/${id}/status`, { status }); toast('Order updated'); list.reload(); } catch (e) { toastErr(e); } };
  return (
    <div><TopBar title="Orders" subtitle={as() === 'business' ? 'Orders from accepted quotations' : 'Your placed orders'} right={<BellButton />} />
      <div class="space-y-3 p-4">
        <Show when={!list.error()} fallback={<ErrorBox error={list.error()} retry={list.reload} />}>
          <Show when={list.items().length || !list.loading()} fallback={<SkeletonList />}>
            <Show when={list.items().length} fallback={<Empty icon={<FileText />} title="No orders yet" text="Orders are created when a quotation is accepted." />}>
              <For each={list.items()}>{(o) => (
                <article class="card p-4"><div class="flex items-start justify-between"><div><b class="text-lg">{o.enquiry.subject}</b><p class="text-sm text-muted">{as() === 'business' ? `Buyer: ${o.buyer.name}` : o.business.name} · {dateShort(o.createdAt)}</p></div><StatusPill status={o.status} /></div>
                  <p class="mt-2 text-2xl font-extrabold">{gbp(o.total)}</p>
                  <div class="mt-3 flex gap-2"><button class="btn btn-outline flex-1" onClick={() => navigate(`/enquiries/${o.enquiry.id}`)}>View enquiry</button>
                    <Show when={as() === 'business' && o.status !== 'DELIVERED' && o.status !== 'CANCELLED'}><select class="input w-auto flex-1 py-2" aria-label="Update order status" value={o.status} onChange={(e) => setStatus(o.id, e.currentTarget.value)}>{['PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => <option value={s}>{STATUS_LABEL[s]}</option>)}</select></Show></div></article>
              )}</For>
              <Show when={list.hasMore()}><button class="btn btn-outline w-full" onClick={list.more}>Load more</button></Show>
            </Show>
          </Show>
        </Show>
      </div>
    </div>
  );
}

export function Profile() {
  const [me, { refetch }] = useApi<any>(() => '/me');
  const [edit, setEdit] = createSignal(false); const [pw, setPw] = createSignal(false); const [out, setOut] = createSignal(false);
  const [f, setF] = createSignal({ name: '', phone: '', city: '' }); const [err, setErr] = createSignal<Record<string, string>>({}); const [busy, setBusy] = createSignal(false);
  const [pf, setPf] = createSignal({ currentPassword: '', newPassword: '' });
  const openEdit = () => { setF({ name: me()?.user.name ?? '', phone: me()?.user.phone ?? '', city: me()?.city ?? '' }); setErr({}); setEdit(true); };
  async function save(e: Event) {
    e.preventDefault();
    const v = profileUpdateSchema.safeParse({ name: f().name, phone: f().phone || null, city: f().city || null });
    if (!v.success) { const m: Record<string, string> = {}; for (const i of v.error.issues) m[String(i.path[0])] ??= i.message; setErr(m); return; }
    setBusy(true); try { const r = await client.patch('/me', v.data); client.updateUser(r.user); toast('Profile updated'); setEdit(false); refetch(); } catch (e) { toastErr(e); } finally { setBusy(false); }
  }
  async function changePw(e: Event) {
    e.preventDefault(); const v = changePasswordSchema.safeParse(pf());
    if (!v.success) { setErr({ pw: v.error.issues[0]!.message }); return; }
    setBusy(true); setErr({});
    try { await client.post('/me/password', v.data); toast('Password changed — please sign in again'); setPw(false); await client.logout(); navigate('/login'); } catch (e) { setErr({ pw: e instanceof Error ? e.message : 'Failed' }); } finally { setBusy(false); }
  }
  const logout = async () => { await client.logout(); setUnread(0); navigate('/login', true); };
  const [del, setDel] = createSignal(false); const [delPw, setDelPw] = createSignal('');
  const openDelete = () => { setDelPw(''); setErr({}); setDel(true); };
  async function deleteAccount(e: Event) {
    e.preventDefault();
    if (!delPw()) { setErr({ del: 'Enter your password to confirm' }); return; }
    setBusy(true); setErr({});
    try { await client.post('/me/delete', { password: delPw() }); setDel(false); await client.logout(); setUnread(0); toast('Your account has been deleted'); navigate('/role', true); }
    catch (x) { setErr({ del: x instanceof Error ? x.message : 'Failed' }); }
    finally { setBusy(false); }
  }
  return (
    <div class="bg-[#f7f8fa]"><header class="flex items-start justify-between gap-3 px-4 pb-3 pt-5 safe-top"><div><h1 class="text-[1.9rem] font-extrabold leading-tight">My Profile</h1><p class="text-slate-500">Manage your account, business and preferences</p></div><button class="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-medium shadow-sm" onClick={openEdit}><Pencil size={18} />Edit</button></header>
      <Show when={me.error}><ErrorBox error={me.error} retry={refetch} /></Show>
      <Show when={me()} fallback={<Show when={!me.error}><SkeletonList n={2} /></Show>}>
        <div class="space-y-3 px-4 pb-4">
          <section class="rounded-2xl bg-white p-4 shadow-sm"><div class="flex gap-4"><div class="relative shrink-0 self-start"><Avatar name={me().user.name} src={me().user.avatarUrl} size={84} /><span class="absolute -bottom-0.5 -right-1 grid size-8 place-items-center rounded-full border-2 border-white bg-brand-500 text-navy-900" aria-hidden="true"><Camera size={15} /></span></div>
            <div class="min-w-0 flex-1"><div class="flex items-start justify-between gap-2"><h2 class="truncate text-[1.35rem] font-bold">{me().user.name}</h2><span class={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${me().user.status === 'ACTIVE' ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-600'}`}><span class="size-2 rounded-full bg-current" />{me().user.status === 'ACTIVE' ? 'Active' : STATUS_LABEL[me().user.status] ?? me().user.status}</span></div>
              <span class="mt-1 inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-sm"><UserIcon size={14} />{me().user.role === 'CUSTOMER' ? 'Buyer' : ROLE_LABEL[me().user.role]}</span>
              <p class="mt-2 flex items-center gap-2 truncate text-sm text-slate-600"><Mail size={16} class="shrink-0" />{me().user.email}</p><p class="mt-1 flex items-center gap-2 text-sm text-slate-600"><Phone size={16} class="shrink-0" />{me().user.phone ?? 'No phone added'}</p><p class="mt-1 text-xs text-slate-400">Member since {new Date(me().createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</p></div></div>
            <div class="mt-4 grid grid-cols-4 divide-x divide-slate-100">{([['Enquiries', me().stats.enquiries, MessageSquare, 'bg-brand-100 text-brand-600'], ['Quotes', me().stats.quotes, FileText, 'bg-blue-50 text-blue-600'], ['Orders', me().stats.orders, ShoppingCart, 'bg-green-50 text-green-600'], ['Saved', me().stats.saved, Heart, 'bg-red-50 text-red-500']] as const).map(([l, v, I, c]) => <button class="flex items-center justify-center gap-1.5 px-0.5" onClick={() => navigate(l === 'Saved' ? (isBusinessUser() ? '/profile' : '/saved') : l === 'Orders' ? '/orders' : '/enquiries')}><span class={`grid size-9 shrink-0 place-items-center rounded-full ${c}`}><I size={18} /></span><span class="text-left leading-tight"><b class="block text-lg">{v}</b><span class="text-[0.6875rem] text-slate-500">{l}</span></span></button>)}</div></section>
          <section class="rounded-2xl bg-white px-4 shadow-sm"><h3 class="pt-4 text-lg font-bold">Account</h3>
            <Row icon={UserIcon} title="Personal Information" sub="Update your name, email and phone number" onClick={openEdit} />
            <Show when={me().user.businessId}><Row icon={Briefcase} title="Business Information" sub="Manage your company details" to="/business-profile" /></Show>
            <Row icon={ShoppingCart} title="Orders" sub="Track orders from accepted quotations" to="/orders" /></section>
          <section class="rounded-2xl bg-white px-4 shadow-sm"><h3 class="pt-4 text-lg font-bold">Preferences</h3>
            <Row icon={Bell} title="Notifications" sub={unread() ? `${unread()} unread` : 'Manage your notification settings'} to="/notifications" />
            <Info icon={Globe} title="Language" value="English (UK)" />
            <Info icon={PoundSterling} title="Currency" value="GBP (£)" /></section>
          <section class="rounded-2xl bg-white px-4 shadow-sm"><h3 class="pt-4 text-lg font-bold">Security</h3><Row icon={Lock} title="Change Password" sub="Update your password regularly" onClick={() => { setPf({ currentPassword: '', newPassword: '' }); setErr({}); setPw(true); }} /></section>
          <button class="flex w-full items-center justify-center gap-2 rounded-xl bg-red-50 py-3.5 text-lg font-medium text-red-500" onClick={() => setOut(true)}><LogOut size={20} />Log Out</button>
          <button class="w-full py-3 text-sm font-medium text-slate-500 underline underline-offset-4" onClick={openDelete}>Delete account</button>
        </div>
      </Show>
      <Modal open={edit()} onClose={() => setEdit(false)} title="Personal information"><form class="space-y-4" onSubmit={save} novalidate><Field label="Full name" error={err().name}><input class="input" value={f().name} onInput={(e) => setF({ ...f(), name: e.currentTarget.value })} /></Field><Field label="Phone" error={err().phone}><input class="input" type="tel" value={f().phone} onInput={(e) => setF({ ...f(), phone: e.currentTarget.value })} /></Field><Field label="City"><input class="input" value={f().city} onInput={(e) => setF({ ...f(), city: e.currentTarget.value })} /></Field><button class="btn btn-primary w-full" disabled={busy()}>{busy() ? <Spinner /> : 'Save changes'}</button></form></Modal>
      <Modal open={pw()} onClose={() => setPw(false)} title="Change password"><form class="space-y-4" onSubmit={changePw} novalidate><Field label="Current password"><input class="input" type="password" autocomplete="current-password" value={pf().currentPassword} onInput={(e) => setPf({ ...pf(), currentPassword: e.currentTarget.value })} /></Field><Field label="New password" error={err().pw} hint="At least 8 characters, with a letter and a number"><input class="input" type="password" autocomplete="new-password" value={pf().newPassword} onInput={(e) => setPf({ ...pf(), newPassword: e.currentTarget.value })} /></Field><button class="btn btn-primary w-full" disabled={busy()}>{busy() ? <Spinner /> : 'Update password'}</button></form></Modal>
      <Modal open={del()} onClose={() => setDel(false)} title="Delete your account?"><form class="space-y-4" onSubmit={deleteAccount} novalidate>
        <p class="text-sm text-slate-600">This permanently removes your account, enquiries, orders, reviews and uploaded files{isBusinessUser() ? ', and your business profile and products' : ''}. It cannot be undone.</p>
        <Field label="Your password" error={err().del}><input class="input" type="password" autocomplete="current-password" value={delPw()} onInput={(e) => setDelPw(e.currentTarget.value)} /></Field>
        <div class="flex gap-3"><button type="button" class="btn btn-outline flex-1" onClick={() => setDel(false)}>Cancel</button><button class="btn flex-1 bg-red-600 text-white hover:bg-red-700" disabled={busy()}>{busy() ? <Spinner /> : 'Delete forever'}</button></div>
      </form></Modal>
      <Confirm open={out()} onClose={() => setOut(false)} title="Log out?" text="You'll need to sign in again to access your account." confirmLabel="Log out" danger onConfirm={logout} />
    </div>
  );
}
