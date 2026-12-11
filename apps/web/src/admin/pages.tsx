import { createResource, createSignal, For, Show } from 'solid-js';
import { Check, ExternalLink, FileText, Pencil, Plus, ShieldCheck, Trash2, X } from 'lucide-solid';
import { AreaChart, Donut } from '../lib/charts';
import { ago, dateShort, gbp, initials, num, ROLE_LABEL } from '../lib/format';
import { Confirm, Field, Modal, Spinner, StatusPill, toast, toastErr, ErrorBox } from '../lib/ui';
import { client, PageHead, Pager, Panel, SearchBox, Select, Table, Tabs, Td, useList } from './kit';

const Person = (p: { name: string; sub?: string | null }) => (
  <div class="flex items-center gap-3"><span class="grid size-9 shrink-0 place-items-center rounded-full bg-navy-900 text-xs font-bold text-brand-400">{initials(p.name)}</span><div class="min-w-0"><div class="truncate font-semibold text-navy-900">{p.name}</div><Show when={p.sub}><div class="truncate text-xs text-slate-500">{p.sub}</div></Show></div></div>
);
const Chip = (p: { children: any }) => <span class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{p.children}</span>;
const Btn = (p: { onClick: () => void; children: any; kind?: 'ok' | 'bad' | 'plain'; disabled?: boolean; title?: string }) => (
  <button title={p.title} disabled={p.disabled} onClick={p.onClick} class={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition disabled:opacity-50 ${p.kind === 'ok' ? 'bg-green-50 text-green-700 hover:bg-green-100' : p.kind === 'bad' ? 'bg-red-50 text-red-700 hover:bg-red-100' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{p.children}</button>
);

/* ------------------------------ Dashboard ------------------------------ */
export function Dashboard() {
  const [days, setDays] = createSignal('30');
  const [s, { refetch }] = createResource(days, (d) => client.get<any>(`/admin/stats?days=${d}`));
  const Delta = (p: { v: number }) => <span class={`text-xs font-bold ${p.v >= 0 ? 'text-green-600' : 'text-red-600'}`}>{p.v >= 0 ? '↑' : '↓'} {Math.abs(p.v)}%</span>;
  const COLORS: Record<string, string> = { TRADESPERSON: '#fdb913', SUPPLIER: '#0a1730', RETAILER: '#3b82f6', CUSTOMER: '#22c55e' };
  return (
    <>
      <PageHead title="Dashboard" sub="Live platform metrics from the database" right={<Select label="Period" value={days()} onChange={setDays} options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']]} />} />
      <Show when={!s.error} fallback={<ErrorBox error={s.error} retry={refetch} />}>
        <Show when={s()} fallback={<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><For each={[1, 2, 3, 4]}>{() => <div class="skeleton h-28" />}</For></div>}>{(d) => (
          <div class="space-y-5">
            <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Total users" value={num(d().users.total)} delta={d().users.change} />
              <Stat label="Listings" value={num(d().listings)} />
              <Stat label="Enquiries" value={num(d().enquiries)} sub={`${d().pending.newEnquiries} awaiting reply`} />
              <Stat label={`Revenue (${days()}d)`} value={gbp(d().revenue.total)} delta={d().revenue.change} sub={`${d().orders} orders all-time`} />
            </div>
            <div class="grid gap-5 lg:grid-cols-3">
              <Panel title="New sign-ups" class="lg:col-span-2"><AreaChart data={d().signupTrend.map((x: any) => ({ label: x.date.slice(5), value: x.count }))} /></Panel>
              <Panel title="Users by role">
                <Donut size={110} segments={Object.entries(d().byRole).map(([k, v]: any) => ({ label: ROLE_LABEL[k] ?? k, value: v.count, color: COLORS[k] ?? '#94a3b8' }))} />
                <ul class="mt-4 space-y-1 text-xs text-slate-500"><For each={Object.entries(d().byRole)}>{([k, v]: any) => <li class="flex justify-between"><span>{ROLE_LABEL[k]} growth</span><span class={v.change >= 0 ? 'font-bold text-green-600' : 'font-bold text-red-600'}>{v.change >= 0 ? '+' : ''}{v.change}%</span></li>}</For></ul>
              </Panel>
            </div>
            <div class="grid gap-5 lg:grid-cols-3">
              <Panel title="Needs attention">
                <ul class="space-y-2 text-sm">
                  <li class="flex justify-between"><a href="#/verifications" class="font-semibold hover:underline">Verifications pending</a><b>{d().pending.verifications}</b></li>
                  <li class="flex justify-between"><a href="#/products" class="font-semibold hover:underline">Listings awaiting approval</a><b>{d().pending.products}</b></li>
                  <li class="flex justify-between"><a href="#/enquiries" class="font-semibold hover:underline">New enquiries</a><b>{d().pending.newEnquiries}</b></li>
                </ul>
              </Panel>
              <Panel title="Recent sign-ups" class="lg:col-span-2" pad={false}>
                <ul class="divide-y divide-slate-100 px-5 pb-2 pt-3"><For each={d().recentUsers}>{(u: any) => <li class="flex items-center justify-between gap-3 py-2.5"><Person name={u.name} sub={u.company ?? u.email} /><div class="flex items-center gap-2"><Chip>{ROLE_LABEL[u.role]}</Chip><span class="hidden text-xs text-slate-400 sm:inline">{ago(u.createdAt)}</span></div></li>}</For></ul>
              </Panel>
            </div>
            <Panel title="Recent admin activity" pad={false}>
              <Show when={d().recentActivity.length} fallback={<p class="p-5 text-sm text-slate-500">No admin actions recorded yet.</p>}>
                <ul class="divide-y divide-slate-100 px-5 pb-2 pt-3 text-sm"><For each={d().recentActivity}>{(a: any) => <li class="flex justify-between py-2"><span><b class="font-semibold">{a.action}</b> <span class="text-slate-400">on {a.entity}</span></span><span class="text-xs text-slate-400">{ago(a.createdAt)}</span></li>}</For></ul>
              </Show>
            </Panel>
          </div>
        )}</Show>
      </Show>
    </>
  );
}
const Stat = (p: { label: string; value: string; delta?: number; sub?: string }) => (
  <div class="rounded-2xl border border-slate-200 bg-white p-5"><div class="text-sm font-semibold text-slate-500">{p.label}</div><div class="mt-1 text-3xl font-extrabold text-navy-900">{p.value}</div><div class="mt-1 flex items-center gap-2 text-xs text-slate-400"><Show when={p.delta !== undefined}><span class={`font-bold ${p.delta! >= 0 ? 'text-green-600' : 'text-red-600'}`}>{p.delta! >= 0 ? '↑' : '↓'} {Math.abs(p.delta!)}%</span><span>vs previous period</span></Show><Show when={p.sub}><span>{p.sub}</span></Show></div></div>
);

/* ------------------------------ Users ------------------------------ */
export function Users() {
  const [role, setRole] = createSignal(''), [status, setStatus] = createSignal('');
  const L = useList('/admin/users', () => ({ role: role(), status: status() }));
  const [target, setTarget] = createSignal<any>(null), [delTarget, setDelTarget] = createSignal<any>(null);
  async function deleteUser(u: any) { try { await client.del(`/admin/users/${u.id}`); toast(`${u.name} deleted`); L.refetch(); } catch (e) { toastErr(e); } }
  async function setUserStatus(u: any, st: string) { try { await client.patch(`/admin/users/${u.id}`, { status: st }); toast(`${u.name} ${st === 'ACTIVE' ? 'reactivated' : 'blocked'}`); L.refetch(); } catch (e) { toastErr(e); } }
  return (
    <>
      <PageHead title="Users" sub="Every account on the platform" />
      <Panel pad={false}>
        <div class="flex flex-wrap items-center gap-3 p-4"><SearchBox value={L.q()} onInput={L.setQ} placeholder="Search name, email or company" />
          <Select label="Role" value={role()} onChange={setRole} options={[['', 'All roles'], ['CUSTOMER', 'Customers'], ['TRADESPERSON', 'Tradespeople'], ['SUPPLIER', 'Suppliers'], ['RETAILER', 'Retailers'], ['ADMIN', 'Admins']]} />
          <Select label="Status" value={status()} onChange={setStatus} options={[['', 'All statuses'], ['ACTIVE', 'Active'], ['PENDING', 'Unverified'], ['BLOCKED', 'Blocked'], ['SUSPENDED', 'Suspended']]} /></div>
        <Table head={['User', 'Role', 'Status', 'Business', 'Joined', '']} loading={L.data.loading} error={L.data.error} retry={L.refetch} count={L.data()?.items.length ?? 0} empty="No users match these filters."
          rows={<For each={L.data()?.items}>{(u: any) => (
            <tr><Td><Person name={u.name} sub={u.email} /></Td><Td><Chip>{ROLE_LABEL[u.role]}</Chip></Td><Td><StatusPill status={u.status} /></Td>
              <Td>{u.business ? <span>{u.business.name}<Show when={u.business.verification === 'VERIFIED'}><ShieldCheck size={14} class="ml-1 inline text-green-600" /></Show></span> : <span class="text-slate-400">—</span>}</Td>
              <Td class="whitespace-nowrap text-slate-500">{dateShort(u.createdAt)}</Td>
              <Td class="text-right"><Show when={u.role !== 'ADMIN'}><div class="flex justify-end gap-2">{u.status === 'BLOCKED' || u.status === 'SUSPENDED' ? <Btn kind="ok" onClick={() => setUserStatus(u, 'ACTIVE')}>Unblock</Btn> : <Btn kind="bad" onClick={() => setTarget(u)}>Block</Btn>}<Btn kind="bad" onClick={() => setDelTarget(u)}>Delete</Btn></div></Show></Td></tr>
          )}</For>} />
        <Pager page={L.page()} pageSize={L.pageSize} total={L.data()?.total ?? 0} onPage={L.setPage} />
      </Panel>
      <Confirm open={!!target()} title="Block this user?" text={`${target()?.name} will be signed out everywhere and unable to log in until unblocked.`} confirmLabel="Block user" danger onConfirm={() => setUserStatus(target(), 'BLOCKED')} onClose={() => setTarget(null)} />
      <Confirm open={!!delTarget()} title="Delete this user permanently?" text={`${delTarget()?.name} (${delTarget()?.email}) and everything linked to the account (business, products, enquiries, messages, orders and uploaded files) will be deleted. This cannot be undone.`} confirmLabel="Delete permanently" danger onConfirm={() => deleteUser(delTarget())} onClose={() => setDelTarget(null)} />
    </>
  );
}

/* ------------------------------ Verifications ------------------------------ */
export function Verifications() {
  const [status, setStatus] = createSignal('');
  const L = useList('/admin/verifications', () => ({ status: status() }), 8);
  const [decide, setDecide] = createSignal<{ v: any; decision: string } | null>(null);
  const [note, setNote] = createSignal(''); const [busy, setBusy] = createSignal(false);
  const c = () => L.data()?.counts ?? {};
  async function openDoc(assetId: string) { try { window.open(await client.blobUrl(`/files/${assetId}`), '_blank', 'noopener'); } catch (e) { toastErr(e); } }
  async function submit() {
    const d = decide(); if (!d) return; setBusy(true);
    try { await client.post(`/admin/verifications/${d.v.id}/decision`, { decision: d.decision, note: note().trim() || undefined }); toast('Decision recorded and user notified'); setDecide(null); setNote(''); L.refetch(); } catch (e) { toastErr(e); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHead title="Verification queue" sub="Review business documents before granting the Verified badge" />
      <div class="mb-4 flex flex-wrap items-center gap-3"><Tabs value={status()} onChange={setStatus} items={[{ key: '', label: 'All', count: c().ALL }, { key: 'PENDING', label: 'Pending', count: c().PENDING ?? 0 }, { key: 'UNDER_REVIEW', label: 'Under review', count: c().UNDER_REVIEW ?? 0 }, { key: 'VERIFIED', label: 'Verified', count: c().VERIFIED ?? 0 }, { key: 'REJECTED', label: 'Rejected', count: c().REJECTED ?? 0 }, { key: 'RESUBMISSION', label: 'Resubmission', count: c().RESUBMISSION ?? 0 }]} /><SearchBox value={L.q()} onInput={L.setQ} placeholder="Search applicant" /></div>
      <Panel pad={false}>
        <Show when={L.data()?.items.length} fallback={<p class="px-5 py-12 text-center text-slate-500">{L.data.loading ? 'Loading…' : 'Nothing in this queue.'}</p>}>
          <ul class="divide-y divide-slate-100"><For each={L.data()?.items}>{(v: any) => (
            <li class="flex flex-col gap-3 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div class="min-w-0 space-y-1"><Person name={v.user.business?.name ?? v.user.name} sub={`${v.user.name} · ${v.user.email}`} />
                <div class="flex flex-wrap items-center gap-2 pl-12 text-xs text-slate-500"><Chip>{ROLE_LABEL[v.user.role]}</Chip><span>{v.type}</span><span>· submitted {ago(v.submittedAt)}</span><Show when={v.reviewNote}><span class="italic">“{v.reviewNote}”</span></Show></div>
                <div class="flex flex-wrap gap-2 pl-12 pt-1"><For each={v.documents} fallback={<span class="text-xs text-slate-400">No documents attached</span>}>{(d: any) => <button class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-navy-900 hover:bg-slate-50" onClick={() => openDoc(d.assetId)}><FileText size={13} />{d.label || d.filename}<ExternalLink size={11} /></button>}</For></div></div>
              <div class="flex shrink-0 items-center gap-2"><StatusPill status={v.status} />
                <Btn kind="ok" onClick={() => setDecide({ v, decision: 'VERIFIED' })}><Check size={14} />Approve</Btn>
                <Btn kind="plain" onClick={() => setDecide({ v, decision: 'RESUBMISSION' })}>Request resubmission</Btn>
                <Btn kind="bad" onClick={() => setDecide({ v, decision: 'REJECTED' })}><X size={14} />Reject</Btn></div>
            </li>)}</For></ul>
        </Show>
        <Pager page={L.page()} pageSize={L.pageSize} total={L.data()?.total ?? 0} onPage={L.setPage} />
      </Panel>
      <Modal open={!!decide()} onClose={() => setDecide(null)} title={decide()?.decision === 'VERIFIED' ? 'Approve verification' : decide()?.decision === 'REJECTED' ? 'Reject verification' : 'Request resubmission'}>
        <Field label="Note to applicant (optional)"><textarea class="input !h-24 py-2" maxLength={500} value={note()} onInput={(e) => setNote(e.currentTarget.value)} /></Field>
        <button class="btn btn-primary mt-4 w-full" disabled={busy()} onClick={submit}>{busy() ? <Spinner /> : 'Confirm decision'}</button>
      </Modal>
    </>
  );
}

/* ------------------------------ Businesses ------------------------------ */
export function Businesses() {
  const [type, setType] = createSignal('');
  const L = useList('/admin/businesses', () => ({ type: type() }));
  async function toggle(b: any) { try { await client.patch(`/admin/businesses/${b.id}`, { suspended: !b.suspended }); toast(b.suspended ? 'Business restored' : 'Business suspended and hidden from search'); L.refetch(); } catch (e) { toastErr(e); } }
  return (
    <>
      <PageHead title="Businesses" sub="Suppliers, retailers and tradespeople with a public profile" />
      <Panel pad={false}>
        <div class="flex flex-wrap items-center gap-3 p-4"><SearchBox value={L.q()} onInput={L.setQ} placeholder="Search name or city" /><Select label="Type" value={type()} onChange={setType} options={[['', 'All types'], ['SUPPLIER', 'Suppliers'], ['RETAILER', 'Retailers'], ['TRADESPERSON', 'Tradespeople']]} /></div>
        <Table head={['Business', 'Type', 'Verification', 'Listings', 'Enquiries', 'Rating', '']} loading={L.data.loading} error={L.data.error} retry={L.refetch} count={L.data()?.items.length ?? 0} empty="No businesses found."
          rows={<For each={L.data()?.items}>{(b: any) => <tr><Td><Person name={b.name} sub={`${b.city ?? '—'} · ${b.owner.email}`} /></Td><Td><Chip>{ROLE_LABEL[b.type]}</Chip></Td><Td><Show when={b.suspended} fallback={<StatusPill status={b.verification} />}><StatusPill status="SUSPENDED" /></Show></Td><Td>{b.products}</Td><Td>{b.enquiries}</Td><Td>{b.rating ? Number(b.rating).toFixed(1) : '—'}</Td><Td class="text-right"><Btn kind={b.suspended ? 'ok' : 'bad'} onClick={() => toggle(b)}>{b.suspended ? 'Restore' : 'Suspend'}</Btn></Td></tr>}</For>} />
        <Pager page={L.page()} pageSize={L.pageSize} total={L.data()?.total ?? 0} onPage={L.setPage} />
      </Panel>
    </>
  );
}

/* ------------------------------ Listings ------------------------------ */
export function Products() {
  const [status, setStatus] = createSignal('');
  const L = useList('/admin/products', () => ({ status: status() }));
  const c = () => L.data()?.counts ?? {};
  async function set(p: any, st: string) { try { await client.patch(`/admin/products/${p.id}/status`, { status: st }); toast(`Listing ${st.toLowerCase()}`); L.refetch(); } catch (e) { toastErr(e); } }
  return (
    <>
      <PageHead title="Listings" sub="Approve, reject or archive supplier products" />
      <div class="mb-4 flex flex-wrap items-center gap-3"><Tabs value={status()} onChange={setStatus} items={[{ key: '', label: 'All', count: c().ALL }, { key: 'ACTIVE', label: 'Active', count: c().ACTIVE }, { key: 'PENDING', label: 'Pending', count: c().PENDING }, { key: 'REJECTED', label: 'Rejected', count: c().REJECTED }, { key: 'ARCHIVED', label: 'Archived', count: c().ARCHIVED }]} /><SearchBox value={L.q()} onInput={L.setQ} placeholder="Search name, SKU or brand" /></div>
      <Panel pad={false}>
        <Table head={['Product', 'Supplier', 'Category', 'Price', 'Stock', 'Status', '']} loading={L.data.loading} error={L.data.error} retry={L.refetch} count={L.data()?.items.length ?? 0} empty="No listings in this view."
          rows={<For each={L.data()?.items}>{(p: any) => <tr><Td><div class="font-semibold text-navy-900">{p.name}</div><div class="text-xs text-slate-500">{p.sku ?? '—'}{p.brand ? ` · ${p.brand}` : ''}</div></Td><Td>{p.business.name}</Td><Td>{p.category}</Td><Td class="whitespace-nowrap">{gbp(p.price)}</Td><Td>{p.stock === 0 ? <span class="font-bold text-red-600">Out</span> : p.stock}</Td><Td><StatusPill status={p.status} /></Td>
            <Td class="whitespace-nowrap text-right"><div class="flex justify-end gap-1.5"><Show when={p.status !== 'ACTIVE'}><Btn kind="ok" onClick={() => set(p, 'ACTIVE')}>Approve</Btn></Show><Show when={p.status === 'PENDING'}><Btn kind="bad" onClick={() => set(p, 'REJECTED')}>Reject</Btn></Show><Show when={p.status === 'ACTIVE'}><Btn onClick={() => set(p, 'ARCHIVED')}>Archive</Btn></Show></div></Td></tr>}</For>} />
        <Pager page={L.page()} pageSize={L.pageSize} total={L.data()?.total ?? 0} onPage={L.setPage} />
      </Panel>
    </>
  );
}

/* ------------------------------ Enquiries ------------------------------ */
export function Enquiries() {
  const [status, setStatus] = createSignal('');
  const L = useList('/admin/enquiries', () => ({ status: status() }));
  const c = () => L.data()?.counts ?? {};
  return (
    <>
      <PageHead title="Enquiries & leads" sub="Read-only oversight of buyer–supplier conversations" />
      <div class="mb-4 flex flex-wrap items-center gap-3"><Tabs value={status()} onChange={setStatus} items={[{ key: '', label: 'All', count: c().ALL }, { key: 'NEW', label: 'New', count: c().NEW ?? 0 }, { key: 'IN_PROGRESS', label: 'In progress', count: c().IN_PROGRESS ?? 0 }, { key: 'REPLIED', label: 'Replied', count: c().REPLIED ?? 0 }, { key: 'COMPLETED', label: 'Completed', count: c().COMPLETED ?? 0 }, { key: 'CLOSED', label: 'Closed', count: c().CLOSED ?? 0 }]} /><SearchBox value={L.q()} onInput={L.setQ} placeholder="Search subject, customer or business" /></div>
      <Panel pad={false}>
        <Table head={['Subject', 'Customer', 'Business', 'Quote', 'Status', 'Created']} loading={L.data.loading} error={L.data.error} retry={L.refetch} count={L.data()?.items.length ?? 0} empty="No enquiries."
          rows={<For each={L.data()?.items}>{(e: any) => <tr><Td class="font-semibold text-navy-900">{e.subject}</Td><Td>{e.customer.name}<div class="text-xs text-slate-500">{e.customer.email}</div></Td><Td>{e.business.name}</Td><Td>{e.estimatedValue !== null ? gbp(e.estimatedValue) : <span class="text-slate-400">—</span>}</Td><Td><StatusPill status={e.status} /></Td><Td class="whitespace-nowrap text-slate-500">{ago(e.createdAt)}</Td></tr>}</For>} />
        <Pager page={L.page()} pageSize={L.pageSize} total={L.data()?.total ?? 0} onPage={L.setPage} />
      </Panel>
    </>
  );
}

/* ------------------------------ Orders ------------------------------ */
export function Orders() {
  const L = useList('/admin/orders');
  return (
    <>
      <PageHead title="Orders" sub="Created when a customer accepts a quotation" right={<div class="rounded-xl bg-white px-4 py-2 text-sm ring-1 ring-slate-200">Total revenue <b class="ml-1 text-navy-900">{gbp(L.data()?.revenue ?? 0)}</b></div>} />
      <Panel pad={false}>
        <Table head={['Order', 'Buyer', 'Supplier', 'Total', 'Status', 'Placed']} loading={L.data.loading} error={L.data.error} retry={L.refetch} count={L.data()?.items.length ?? 0} empty="No orders yet."
          rows={<For each={L.data()?.items}>{(o: any) => <tr><Td class="font-mono text-xs">{o.id.slice(-8).toUpperCase()}</Td><Td>{o.buyer}</Td><Td>{o.business}</Td><Td class="font-semibold">{gbp(o.total)}</Td><Td><StatusPill status={o.status} /></Td><Td class="text-slate-500">{dateShort(o.createdAt)}</Td></tr>}</For>} />
        <Pager page={L.page()} pageSize={L.pageSize} total={L.data()?.total ?? 0} onPage={L.setPage} />
      </Panel>
    </>
  );
}

/* ------------------------------ Categories ------------------------------ */
export function Categories() {
  const [data, { refetch }] = createResource(() => client.get<any>('/categories'));
  const [edit, setEdit] = createSignal<{ id?: string; name: string; icon: string } | null>(null);
  const [del, setDel] = createSignal<any>(null); const [busy, setBusy] = createSignal(false);
  async function save() {
    const e = edit(); if (!e) return; setBusy(true);
    try { e.id ? await client.patch(`/admin/categories/${e.id}`, { name: e.name, icon: e.icon }) : await client.post('/admin/categories', { name: e.name, icon: e.icon || 'package' }); toast('Category saved'); setEdit(null); refetch(); } catch (x) { toastErr(x); } finally { setBusy(false); }
  }
  async function remove(c: any) { try { await client.del(`/admin/categories/${c.id}`); toast('Category deleted'); refetch(); } catch (e) { toastErr(e); } }
  return (
    <>
      <PageHead title="Categories" sub="Used for product listings and supplier discovery" right={<button class="btn btn-primary !h-10" onClick={() => setEdit({ name: '', icon: 'package' })}><Plus size={16} />Add category</button>} />
      <Panel pad={false}>
        <Table head={['Name', 'Slug', 'Icon', '']} loading={data.loading} error={data.error} retry={refetch} count={data()?.items.length ?? 0} empty="No categories."
          rows={<For each={data()?.items}>{(c: any) => <tr><Td class="font-semibold text-navy-900">{c.name}</Td><Td class="text-slate-500">{c.slug}</Td><Td><Chip>{c.icon}</Chip></Td><Td class="text-right"><div class="flex justify-end gap-1.5"><Btn onClick={() => setEdit({ id: c.id, name: c.name, icon: c.icon })}><Pencil size={13} />Edit</Btn><Btn kind="bad" onClick={() => setDel(c)}><Trash2 size={13} /></Btn></div></Td></tr>}</For>} />
      </Panel>
      <Modal open={!!edit()} onClose={() => setEdit(null)} title={edit()?.id ? 'Edit category' : 'New category'}>
        <div class="space-y-3"><Field label="Name"><input class="input" value={edit()?.name ?? ''} onInput={(e) => setEdit({ ...edit()!, name: e.currentTarget.value })} /></Field><Field label="Icon key" hint="Lucide-style key, e.g. zap, lightbulb, wrench"><input class="input" value={edit()?.icon ?? ''} onInput={(e) => setEdit({ ...edit()!, icon: e.currentTarget.value })} /></Field></div>
        <button class="btn btn-primary mt-4 w-full" disabled={busy() || (edit()?.name.trim().length ?? 0) < 2} onClick={save}>{busy() ? <Spinner /> : 'Save'}</button>
      </Modal>
      <Confirm open={!!del()} title="Delete category?" text={`“${del()?.name}” will be removed. Categories that still have products can't be deleted.`} confirmLabel="Delete" danger onConfirm={() => remove(del())} onClose={() => setDel(null)} />
    </>
  );
}

/* ------------------------------ Reviews ------------------------------ */
export function Reviews() {
  const L = useList('/admin/reviews'); const [del, setDel] = createSignal<any>(null);
  async function remove(r: any) { try { await client.del(`/admin/reviews/${r.id}`); toast('Review removed'); L.refetch(); } catch (e) { toastErr(e); } }
  return (
    <>
      <PageHead title="Reviews" sub="Moderate customer reviews. Removing one recalculates the supplier's rating." />
      <Panel pad={false}>
        <Table head={['Business', 'Author', 'Rating', 'Review', 'Date', '']} loading={L.data.loading} error={L.data.error} retry={L.refetch} count={L.data()?.items.length ?? 0} empty="No reviews."
          rows={<For each={L.data()?.items}>{(r: any) => <tr><Td class="font-semibold text-navy-900">{r.business}</Td><Td>{r.author}</Td><Td class="whitespace-nowrap text-amber-500">{'★'.repeat(r.rating)}<span class="text-slate-300">{'★'.repeat(5 - r.rating)}</span></Td><Td class="max-w-xs truncate text-slate-600">{r.body || '—'}</Td><Td class="whitespace-nowrap text-slate-500">{dateShort(r.createdAt)}</Td><Td class="text-right"><Btn kind="bad" onClick={() => setDel(r)}><Trash2 size={13} />Remove</Btn></Td></tr>}</For>} />
        <Pager page={L.page()} pageSize={L.pageSize} total={L.data()?.total ?? 0} onPage={L.setPage} />
      </Panel>
      <Confirm open={!!del()} title="Remove review?" text="This permanently deletes the review and updates the business rating." confirmLabel="Remove" danger onConfirm={() => remove(del())} onClose={() => setDel(null)} />
    </>
  );
}

/* ------------------------------ Broadcast ------------------------------ */
export function Broadcast() {
  const [role, setRole] = createSignal(''), [title, setTitle] = createSignal(''), [body, setBody] = createSignal(''), [busy, setBusy] = createSignal(false);
  async function send(e: Event) {
    e.preventDefault(); setBusy(true);
    try { const r = await client.post<{ recipients: number }>('/admin/notifications', { role: role() || undefined, title: title(), body: body() || undefined }); toast(`Sent to ${r.recipients} users`); setTitle(''); setBody(''); } catch (x) { toastErr(x); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHead title="Broadcast" sub="Send an in-app notification to a group of active users" />
      <Panel class="max-w-xl"><form class="space-y-4" onSubmit={send}>
        <Field label="Audience"><select class="input" value={role()} onChange={(e) => setRole(e.currentTarget.value)}><option value="">Everyone (active users)</option><option value="CUSTOMER">Customers</option><option value="TRADESPERSON">Tradespeople</option><option value="SUPPLIER">Suppliers</option><option value="RETAILER">Retailers</option></select></Field>
        <Field label="Title"><input class="input" required minLength={2} maxLength={80} value={title()} onInput={(e) => setTitle(e.currentTarget.value)} /></Field>
        <Field label="Message (optional)"><textarea class="input !h-24 py-2" maxLength={300} value={body()} onInput={(e) => setBody(e.currentTarget.value)} /></Field>
        <button class="btn btn-primary" disabled={busy() || title().trim().length < 2}>{busy() ? <Spinner /> : 'Send notification'}</button>
        <p class="text-xs text-slate-500">Delivered in-app only. Push and email delivery need provider credentials (see Known Limitations).</p>
      </form></Panel>
    </>
  );
}

/* ------------------------------ Audit & pre-registrations ------------------------------ */
export function Audit() {
  const L = useList('/admin/audit', () => ({}), 15);
  return (
    <>
      <PageHead title="Audit log" sub="Every privileged admin action is recorded" />
      <Panel pad={false}>
        <Table head={['When', 'Action', 'Entity', 'Entity ID', 'Admin']} loading={L.data.loading} error={L.data.error} retry={L.refetch} count={L.data()?.items.length ?? 0} empty="No actions recorded yet."
          rows={<For each={L.data()?.items}>{(a: any) => <tr><Td class="whitespace-nowrap text-slate-500">{new Date(a.createdAt).toLocaleString('en-GB')}</Td><Td class="font-semibold text-navy-900">{a.action}</Td><Td>{a.entity}</Td><Td class="font-mono text-xs text-slate-500">{a.entityId?.slice(-8) ?? '—'}</Td><Td class="font-mono text-xs text-slate-500">{a.actorId?.slice(-8) ?? '—'}</Td></tr>}</For>} />
        <Pager page={L.page()} pageSize={L.pageSize} total={L.data()?.total ?? 0} onPage={L.setPage} />
      </Panel>
    </>
  );
}
export function PreRegistrations() {
  const L = useList('/admin/pre-registrations', () => ({}), 15);
  return (
    <>
      <PageHead title="Pre-registrations" sub="Sign-ups from the public website" />
      <Panel pad={false}>
        <Table head={['Email', 'Interested as', 'Date']} loading={L.data.loading} error={L.data.error} retry={L.refetch} count={L.data()?.items.length ?? 0} empty="No pre-registrations yet."
          rows={<For each={L.data()?.items}>{(r: any) => <tr><Td class="font-semibold text-navy-900">{r.email}</Td><Td><Chip>{r.audience}</Chip></Td><Td class="text-slate-500">{dateShort(r.createdAt)}</Td></tr>}</For>} />
        <Pager page={L.page()} pageSize={L.pageSize} total={L.data()?.total ?? 0} onPage={L.setPage} />
      </Panel>
    </>
  );
}
