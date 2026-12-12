import { createSignal, For, type JSX, Show, onCleanup, onMount, createEffect, createMemo, untrack } from 'solid-js';
import { X, Loader2, Inbox } from 'lucide-solid';
import { STATUS_LABEL, STATUS_STYLE } from './format';
import { ApiError } from './api';

/* ---- Toasts ---- */
const [toasts, setToasts] = createSignal<{ id: number; msg: string; kind: 'ok' | 'err' }[]>([]);
let tid = 0;
export function toast(msg: string, kind: 'ok' | 'err' = 'ok') {
  const id = ++tid; setToasts((t) => [...t, { id, msg, kind }]);
  setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
}
export const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong');
export const toastErr = (e: unknown) => toast(errMsg(e), 'err');
export function Toaster() {
  return (
    <div class="toast-zone pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      <For each={toasts()}>{(t) => <div class={`pointer-events-auto max-w-sm rounded-xl px-4 py-3 text-sm font-semibold shadow-lg ${t.kind === 'ok' ? 'bg-navy-900 text-white' : 'bg-red-600 text-white'}`}>{t.msg}</div>}</For>
    </div>
  );
}

/* ---- Primitives ---- */
export const Spinner = (p: { class?: string }) => <Loader2 class={`animate-spin ${p.class ?? ''}`} size={20} aria-label="Loading" />;
export const StatusPill = (p: { status: string; dot?: boolean }) => (
  <span class={`pill ${STATUS_STYLE[p.status] ?? 'bg-slate-100 text-slate-600'}`}>{p.dot !== false && <span class="size-1.5 rounded-full bg-current" />}{STATUS_LABEL[p.status] ?? p.status}</span>
);
export function Empty(p: { title: string; text?: string; action?: JSX.Element; icon?: JSX.Element }) {
  return <div class="flex flex-col items-center px-6 py-14 text-center"><div class="mb-3 grid size-14 place-items-center rounded-full bg-slate-100 text-slate-400">{p.icon ?? <Inbox />}</div><h3 class="font-bold">{p.title}</h3><Show when={p.text}><p class="mt-1 max-w-xs text-sm text-muted">{p.text}</p></Show><div class="mt-4">{p.action}</div></div>;
}
export const ErrorBox = (p: { error: unknown; retry?: () => void }) => (
  <div class="m-4 rounded-xl bg-red-50 p-4 text-sm text-red-700" role="alert">{errMsg(p.error)}<Show when={p.retry}><button class="ml-2 font-bold underline" onClick={p.retry}>Retry</button></Show></div>
);
export const SkeletonList = (p: { n?: number; h?: string }) => <div class="space-y-3 p-4"><For each={Array.from({ length: p.n ?? 4 })}>{() => <div class={`skeleton ${p.h ?? 'h-24'}`} />}</For></div>;

export function Field(p: { label: string; error?: string; children: JSX.Element; hint?: string }) {
  return <label class="block"><span class="label">{p.label}</span>{p.children}<Show when={p.hint && !p.error}><span class="mt-1 block text-xs text-muted">{p.hint}</span></Show><Show when={p.error}><span class="mt-1 block text-xs font-medium text-red-600" role="alert">{p.error}</span></Show></label>;
}

/** Modal / bottom-sheet with focus management and body scroll lock. */
export function Modal(p: { open: boolean; onClose: () => void; title: string; children: JSX.Element; sheet?: boolean }) {
  let ref: HTMLDivElement | undefined;
  // Only react to the dialog opening or closing. `open` is often derived from form state (e.g. !!form()), and
  // re-running this on every keystroke would move focus to the dialog and close the phone's keyboard.
  const open = createMemo(() => !!p.open);
  createEffect(() => {
    if (!open()) return;
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && p.onClose();
    window.addEventListener('keydown', onKey); queueMicrotask(() => untrack(() => ref?.focus()));
    onCleanup(() => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); });
  });
  return (
    <Show when={open()}>
      <div class="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 sm:items-center" onClick={(e) => e.target === e.currentTarget && p.onClose()}>
        <div ref={ref} tabindex="-1" role="dialog" aria-modal="true" aria-label={p.title} class="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl outline-none sm:rounded-3xl">
          <div class="mb-4 flex items-center justify-between"><h2 class="text-lg font-extrabold">{p.title}</h2><button class="grid size-10 place-items-center rounded-full hover:bg-slate-100" onClick={p.onClose} aria-label="Close"><X size={20} /></button></div>
          {p.children}
        </div>
      </div>
    </Show>
  );
}

export function Confirm(p: { open: boolean; title: string; text: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return <Modal open={p.open} onClose={p.onClose} title={p.title}><p class="text-sm text-slate-600">{p.text}</p><div class="mt-5 flex gap-3"><button class="btn btn-outline flex-1" onClick={p.onClose}>Cancel</button><button class={`btn flex-1 ${p.danger ? 'bg-red-600 text-white hover:bg-red-700' : 'btn-primary'}`} onClick={() => { p.onConfirm(); p.onClose(); }}>{p.confirmLabel ?? 'Confirm'}</button></div></Modal>;
}

/** Debounced value helper for search inputs. */
export function debounced<T>(get: () => T, ms = 300) {
  const [v, setV] = createSignal(get()); let t: number;
  createEffect(() => { const x = get(); clearTimeout(t); t = window.setTimeout(() => setV(() => x), ms); });
  onCleanup(() => clearTimeout(t));
  return v;
}
export { onMount };
