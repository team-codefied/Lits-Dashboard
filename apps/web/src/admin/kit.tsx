import { createEffect, createResource, createSignal, For, type JSX, Show } from 'solid-js';
import { ChevronLeft, ChevronRight, Search } from 'lucide-solid';
import { createClient } from '../lib/api';
import { debounced, ErrorBox } from '../lib/ui';
import type { SessionUser } from '@lits/shared';

/** The admin console has its own session, separate from the mobile app. */
export const client = createClient('lits.admin.session');
export const [admin, setAdmin] = createSignal<SessionUser | null>(client.user);
client.onChange((u) => setAdmin(u));

/** Server-paginated list with search + filters, refetchable. */
export function useList<T = any>(path: string, filters: () => Record<string, string | undefined> = () => ({}), pageSize = 10) {
  const [q, setQ] = createSignal('');
  const [page, setPage] = createSignal(1);
  const dq = debounced(q, 300);
  createEffect(() => { dq(); JSON.stringify(filters()); setPage(1); });
  const url = () => {
    const sp = new URLSearchParams({ page: String(page()), pageSize: String(pageSize) });
    if (dq()) sp.set('q', dq());
    for (const [k, v] of Object.entries(filters())) if (v) sp.set(k, v);
    return `${path}?${sp}`;
  };
  const [data, { refetch }] = createResource(url, (u) => client.get<any>(u));
  return { q, setQ, page, setPage, data, refetch, pageSize };
}

export function SearchBox(p: { value: string; onInput: (v: string) => void; placeholder?: string }) {
  return (
    <div class="relative w-full sm:w-72">
      <Search size={16} class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input class="input !h-10 !pl-9" type="search" placeholder={p.placeholder ?? 'Search…'} value={p.value} onInput={(e) => p.onInput(e.currentTarget.value)} aria-label="Search" />
    </div>
  );
}

export function Tabs(p: { value: string; onChange: (v: string) => void; items: { key: string; label: string; count?: number }[] }) {
  return (
    <div class="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1" role="tablist">
      <For each={p.items}>{(t) => (
        <button role="tab" aria-selected={p.value === t.key} onClick={() => p.onChange(t.key)}
          class={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${p.value === t.key ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-navy-900'}`}>
          {t.label}<Show when={t.count !== undefined}><span class="ml-1.5 text-xs text-slate-400">{t.count}</span></Show>
        </button>
      )}</For>
    </div>
  );
}

export function Select(p: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string }) {
  return (
    <select class="input !h-10 !w-auto !pr-8" aria-label={p.label} value={p.value} onChange={(e) => p.onChange(e.currentTarget.value)}>
      <For each={p.options}>{([v, l]) => <option value={v}>{l}</option>}</For>
    </select>
  );
}

export function Pager(p: { page: number; pageSize: number; total: number; onPage: (n: number) => void }) {
  const pages = () => Math.max(1, Math.ceil(p.total / p.pageSize));
  return (
    <div class="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
      <span>{p.total === 0 ? 'No results' : `${(p.page - 1) * p.pageSize + 1}–${Math.min(p.page * p.pageSize, p.total)} of ${p.total}`}</span>
      <div class="flex items-center gap-1">
        <button class="grid size-8 place-items-center rounded-lg border border-slate-200 disabled:opacity-40" disabled={p.page <= 1} onClick={() => p.onPage(p.page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
        <span class="px-2 font-semibold text-navy-900">{p.page} / {pages()}</span>
        <button class="grid size-8 place-items-center rounded-lg border border-slate-200 disabled:opacity-40" disabled={p.page >= pages()} onClick={() => p.onPage(p.page + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
      </div>
    </div>
  );
}

export function Panel(p: { title?: string; action?: JSX.Element; children: JSX.Element; class?: string; pad?: boolean }) {
  return (
    <section class={`rounded-2xl border border-slate-200 bg-white ${p.class ?? ''}`}>
      <Show when={p.title}><header class="flex items-center justify-between gap-3 px-5 pt-4"><h2 class="font-extrabold text-navy-900">{p.title}</h2>{p.action}</header></Show>
      <div class={p.pad === false ? '' : 'p-5'}>{p.children}</div>
    </section>
  );
}

export function PageHead(p: { title: string; sub?: string; right?: JSX.Element }) {
  return (
    <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><h1 class="text-2xl font-extrabold text-navy-900">{p.title}</h1><Show when={p.sub}><p class="text-sm text-slate-500">{p.sub}</p></Show></div>
      {p.right}
    </div>
  );
}

/** Responsive table: scrolls horizontally on small screens. */
export function Table(p: { head: string[]; loading: boolean; error: unknown; retry: () => void; empty: string; rows: JSX.Element; count: number }) {
  return (
    <Show when={!p.error} fallback={<ErrorBox error={p.error} retry={p.retry} />}>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[640px] text-left text-sm">
          <thead class="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400"><tr><For each={p.head}>{(h) => <th class="px-4 py-3 font-semibold">{h}</th>}</For></tr></thead>
          <tbody class="divide-y divide-slate-100">{p.rows}</tbody>
        </table>
        <Show when={p.loading && p.count === 0}><div class="space-y-2 p-4"><For each={[1, 2, 3, 4]}>{() => <div class="skeleton h-10" />}</For></div></Show>
        <Show when={!p.loading && p.count === 0}><p class="px-4 py-10 text-center text-slate-500">{p.empty}</p></Show>
      </div>
    </Show>
  );
}

export const Td = (p: { children?: JSX.Element; class?: string }) => <td class={`px-4 py-3 align-middle ${p.class ?? ''}`}>{p.children}</td>;
