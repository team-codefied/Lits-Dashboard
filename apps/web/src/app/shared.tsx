import { createSignal, For, Show, createResource, onCleanup, Suspense } from 'solid-js';
import { Search, Send, FileText, Check, X, Bell, LogOut, Lock, User as UserIcon, Briefcase, ShieldCheck, Camera, Star, CheckCheck, ChevronRight } from 'lucide-solid';
import { changePasswordSchema, profileUpdateSchema, quotationSchema, ENQUIRY_STATUSES } from '@lits/shared';
import { navigate, back } from '../lib/router';
import { ago, gbp, dateShort, ROLE_LABEL, STATUS_LABEL } from '../lib/format';
import { Confirm, Empty, ErrorBox, Field, Modal, SkeletonList, Spinner, StatusPill, debounced, toast, toastErr } from '../lib/ui';
import { client, refreshBadges, setUnread, unread, user, isBusinessUser, useApi } from './state';
import { BellButton, Row, TopBar } from './chrome';
import { Avatar, ProductImg } from './cards';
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
  return (
    <div>
      <header class={`px-4 pb-3 pt-4 safe-top ${biz() && isBusinessUser() ? 'bg-white' : 'bg-navy-900 text-white'}`}>
        <div class="flex items-start justify-between"><div><h1 class="text-3xl font-extrabold">{biz() ? 'Enquiries' : 'Enquiry List'}</h1><p class={biz() && isBusinessUser() ? 'text-muted' : 'text-slate-300'}>{biz() ? 'Manage and respond to buyer enquiries' : 'Track and manage your enquiries'}</p></div><BellButton dark={!(biz() && isBusinessUser())} /></div>
        <Show when={hasBiz() && !isBusinessUser()}><div class="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-white/10 p-1" role="tablist">{(['buyer', 'business'] as const).map((k) => <button role="tab" aria-selected={as() === k} onClick={() => { setAs(k); setStatus('ALL'); }} class={`rounded-lg py-2 text-sm font-bold ${as() === k ? 'bg-brand-500 text-navy-900' : ''}`}>{k === 'buyer' ? 'Sent' : 'Received'}</button>)}</div></Show>
        <div class="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4" role="tablist">
          <For each={TABS}>{([k, l]) => <button role="tab" aria-selected={status() === k} onClick={() => setStatus(k)} class={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold ${status() === k ? 'bg-brand-500 text-navy-900' : biz() && isBusinessUser() ? 'text-slate-600' : 'bg-white/10'}`}>{l} <span class="opacity-70">({counts()[k] ?? 0})</span></button>}</For>
        </div>
        <div class="relative mt-3"><Search size={18} class="absolute left-3.5 top-3.5 text-slate-400" /><input class="input pl-10 text-ink" type="search" placeholder="Search enquiries, suppliers or products…" aria-label="Search enquiries" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} /></div>
      </header>
      <div class="space-y-3 p-4">
        <Show when={!list.error()} fallback={<ErrorBox error={list.error()} retry={list.reload} />}>
          <Show when={list.items().length || !list.loading()} fallback={<SkeletonList />}>
            <Show when={list.items().length} fallback={<Empty title="No enquiries here" text={biz() ? 'New buyer enquiries will appear here.' : 'Find a supplier and send your first enquiry.'} action={!biz() && <button class="btn btn-primary" onClick={() => navigate('/suppliers')}>Browse suppliers</button>} />}>
              <For each={list.items()}>{(e) => (
                <article class="card p-3">
                  <button class="flex w-full gap-3 text-left" onClick={() => navigate(`/enquiries/${e.id}`)}>
                    <ProductImg src={e.product?.imageUrl} alt={e.subject} class="size-20 shrink-0 rounded-xl" />
                    <div class="min-w-0 flex-1"><div class="flex items-start justify-between gap-2"><h3 class="truncate text-lg font-extrabold">{e.subject}</h3><StatusPill status={e.status} /></div>
                      <p class="truncate text-sm text-muted">{biz() ? `${e.customer.name}` : e.product?.subtitle ?? ''}</p>
                      <div class="mt-1 flex items-center justify-between text-sm"><span class="flex items-center gap-2"><Avatar name={biz() ? e.customer.name : e.business.name} size={26} /><b class="truncate">{biz() ? e.customer.name : e.business.name}</b></span><span class="shrink-0 text-xs text-muted">{ago(e.updatedAt)}</span></div></div>
                  </button>
                  <div class="mt-2 flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 text-sm"><span class="line-clamp-2 flex-1 text-slate-600">{e.hasQuote && !biz() ? 'Quotation received — check pricing and details' : e.lastMessage}</span><button class={`btn shrink-0 px-3 py-2 ${biz() && (e.status === 'NEW' || e.status === 'IN_PROGRESS') ? 'bg-brand-100' : 'btn-outline'}`} onClick={() => navigate(`/enquiries/${e.id}`)}>{biz() && (e.status === 'NEW' || e.status === 'IN_PROGRESS') ? 'Reply' : 'View'}</button></div>
                </article>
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
                <For each={e().messages}>{(m: any) => <div class={`flex ${m.mine ? 'justify-end' : ''}`}><div class={`max-w-[85%] rounded-2xl px-4 py-2.5 ${m.mine ? 'rounded-br-md bg-brand-500 text-navy-900' : 'rounded-bl-md bg-slate-100'}`}><p class="whitespace-pre-wrap break-words">{m.body}</p><p class="mt-0.5 text-[11px] opacity-60">{m.sender.name} · {ago(m.createdAt)}</p></div></div>}</For>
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
  return (
    <div><TopBar title="My Profile" subtitle="Manage your account and preferences" right={<button class="btn btn-outline px-3 py-2" onClick={openEdit}>Edit</button>} />
      <Show when={me.error}><ErrorBox error={me.error} retry={refetch} /></Show>
      <Show when={me()} fallback={<Show when={!me.error}><SkeletonList n={2} /></Show>}>
        <div class="space-y-4 px-4 pb-4">
          <section class="card p-4"><div class="flex gap-4"><Avatar name={me().user.name} src={me().user.avatarUrl} size={80} /><div class="min-w-0 flex-1"><div class="flex items-start justify-between gap-2"><h2 class="truncate text-2xl font-extrabold">{me().user.name}</h2><StatusPill status={me().user.status} /></div><span class="pill bg-brand-100">{ROLE_LABEL[me().user.role]}</span><p class="mt-1 truncate text-sm text-slate-600">{me().user.email}</p><p class="text-sm text-slate-600">{me().user.phone ?? 'No phone added'}</p><p class="text-xs text-muted">Member since {dateShort(me().createdAt)}</p></div></div>
            <div class="mt-4 grid grid-cols-4 gap-1 border-t border-line pt-4 text-center">{[['Enquiries', me().stats.enquiries], ['Quotes', me().stats.quotes], ['Orders', me().stats.orders], ['Saved', me().stats.saved]].map(([l, v]) => <div><b class="block text-xl">{v}</b><span class="text-xs text-muted">{l}</span></div>)}</div></section>
          <section class="card px-4"><h3 class="pt-4 text-lg font-extrabold">Account</h3>
            <Row icon={UserIcon} title="Personal Information" sub="Update your name, phone and city" onClick={openEdit} />
            <Show when={me().user.businessId}><Row icon={Briefcase} title="Business Information" sub="Manage your company profile" to="/business-profile" /></Show>
            <Row icon={Bell} title="Notifications" sub={unread() ? `${unread()} unread` : 'View your notifications'} to="/notifications" /></section>
          <section class="card px-4"><h3 class="pt-4 text-lg font-extrabold">Security</h3><Row icon={Lock} title="Change Password" sub="Update your password regularly" onClick={() => { setPf({ currentPassword: '', newPassword: '' }); setErr({}); setPw(true); }} /></section>
          <button class="btn btn-danger w-full py-3.5" onClick={() => setOut(true)}><LogOut size={18} />Log Out</button>
        </div>
      </Show>
      <Modal open={edit()} onClose={() => setEdit(false)} title="Personal information"><form class="space-y-4" onSubmit={save} novalidate><Field label="Full name" error={err().name}><input class="input" value={f().name} onInput={(e) => setF({ ...f(), name: e.currentTarget.value })} /></Field><Field label="Phone" error={err().phone}><input class="input" type="tel" value={f().phone} onInput={(e) => setF({ ...f(), phone: e.currentTarget.value })} /></Field><Field label="City"><input class="input" value={f().city} onInput={(e) => setF({ ...f(), city: e.currentTarget.value })} /></Field><button class="btn btn-primary w-full" disabled={busy()}>{busy() ? <Spinner /> : 'Save changes'}</button></form></Modal>
      <Modal open={pw()} onClose={() => setPw(false)} title="Change password"><form class="space-y-4" onSubmit={changePw} novalidate><Field label="Current password"><input class="input" type="password" autocomplete="current-password" value={pf().currentPassword} onInput={(e) => setPf({ ...pf(), currentPassword: e.currentTarget.value })} /></Field><Field label="New password" error={err().pw} hint="At least 8 characters, with a letter and a number"><input class="input" type="password" autocomplete="new-password" value={pf().newPassword} onInput={(e) => setPf({ ...pf(), newPassword: e.currentTarget.value })} /></Field><button class="btn btn-primary w-full" disabled={busy()}>{busy() ? <Spinner /> : 'Update password'}</button></form></Modal>
      <Confirm open={out()} onClose={() => setOut(false)} title="Log out?" text="You'll need to sign in again to access your account." confirmLabel="Log out" danger onConfirm={logout} />
    </div>
  );
}
