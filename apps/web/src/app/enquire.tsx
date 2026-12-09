import { createSignal, For, Show } from 'solid-js';
import { Modal, Field, Spinner, toast, toastErr } from '../lib/ui';
import { navigate } from '../lib/router';
import { client, user } from './state';
import { enquiryCreateSchema } from '@lits/shared';
import { gbp } from '../lib/format';

export type EnqItem = { productId: string; name: string; subtitle?: string | null; price?: number; quantity: number };

/** Create an enquiry: message + optional product lines. Saved in PostgreSQL via POST /enquiries. */
export function EnquiryModal(p: { open: boolean; onClose: () => void; business: { id: string; name: string }; items?: EnqItem[]; choices?: any[] }) {
  const [msg, setMsg] = createSignal('');
  const [sel, setSel] = createSignal<Record<string, number>>({});
  const [busy, setBusy] = createSignal(false);
  const [err, setErr] = createSignal('');

  const lines = (): EnqItem[] => [
    ...(p.items ?? []),
    ...(p.choices ?? []).filter((c) => sel()[c.id] && !(p.items ?? []).some((i) => i.productId === c.id)).map((c) => ({ productId: c.id, name: c.name, subtitle: c.subtitle, price: c.price, quantity: sel()[c.id]! })),
  ];

  async function send(e: Event) {
    e.preventDefault();
    if (!user()) { toast('Please sign in to send an enquiry', 'err'); navigate('/login'); return; }
    const v = enquiryCreateSchema.safeParse({ businessId: p.business.id, message: msg(), items: lines().map((l) => ({ productId: l.productId, quantity: l.quantity })) });
    if (!v.success) { setErr(v.error.issues[0]!.path[0] === 'message' ? 'Please write a short message (at least 2 characters)' : v.error.issues[0]!.message); return; }
    setBusy(true); setErr('');
    try { const r = await client.post('/enquiries', v.data); toast('Enquiry sent'); p.onClose(); setMsg(''); navigate(`/enquiries/${r.id}`); }
    catch (e) { toastErr(e); } finally { setBusy(false); }
  }
  return (
    <Modal open={p.open} onClose={p.onClose} title={`Enquire with ${p.business.name}`}>
      <form onSubmit={send} class="space-y-4" novalidate>
        <Show when={(p.items?.length ?? 0) > 0}>
          <ul class="divide-y divide-line rounded-xl border border-line">{p.items!.map((i) => <li class="flex items-center justify-between gap-3 p-3 text-sm"><span class="min-w-0"><b class="block truncate">{i.name}</b><span class="text-muted">{i.subtitle}</span></span><span class="shrink-0 font-semibold">× {i.quantity}</span></li>)}</ul>
        </Show>
        <Show when={(p.choices?.length ?? 0) > 0}>
          <fieldset><legend class="label">Add products (optional)</legend>
            <ul class="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-line p-2">
              <For each={p.choices}>{(c) => (
                <li class="flex items-center gap-2 text-sm"><label class="flex flex-1 items-center gap-2"><input type="checkbox" class="size-4 accent-amber-500" checked={!!sel()[c.id]} onChange={(e) => setSel({ ...sel(), [c.id]: e.currentTarget.checked ? 1 : 0 })} /><span class="flex-1 truncate">{c.name} <span class="text-muted">{gbp(c.price)}</span></span></label>
                  <Show when={sel()[c.id]}><input type="number" min="1" max="100000" class="input w-20 py-1.5" aria-label={`Quantity for ${c.name}`} value={sel()[c.id]} onInput={(e) => setSel({ ...sel(), [c.id]: Math.max(1, Number(e.currentTarget.value) || 1) })} /></Show></li>)}</For>
            </ul></fieldset>
        </Show>
        <Field label="Your message" error={err()}><textarea class="input min-h-28" maxlength="2000" value={msg()} onInput={(e) => setMsg(e.currentTarget.value)} placeholder="Tell the supplier what you need, quantities and when you need it…" /></Field>
        <button class="btn btn-primary w-full py-3.5" disabled={busy()}>{busy() ? <Spinner /> : 'Send Enquiry'}</button>
      </form>
    </Modal>
  );
}
