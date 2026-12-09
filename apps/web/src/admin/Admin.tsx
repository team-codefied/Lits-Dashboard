import { createSignal, For, Match, Show, Switch, onCleanup, onMount } from 'solid-js';
import { Bell, Boxes, Building2, FolderTree, LayoutDashboard, LogOut, Menu, MessageSquare, Receipt, ScrollText, ShieldCheck, Star, Users as UsersIcon, X, Mail } from 'lucide-solid';
import type { AuthTokens } from '@lits/shared';
import { loginSchema } from '@lits/shared';
import { pathOnly } from '../lib/router';
import { Field, Spinner, Toaster, toastErr } from '../lib/ui';
import Logo from '../components/Logo';
import { admin, client } from './kit';
import { Audit, Broadcast, Businesses, Categories, Dashboard, Enquiries, Orders, PreRegistrations, Products, Reviews, Users, Verifications } from './pages';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/users', label: 'Users', icon: UsersIcon },
  { to: '/verifications', label: 'Verification', icon: ShieldCheck },
  { to: '/businesses', label: 'Businesses', icon: Building2 },
  { to: '/products', label: 'Listings', icon: Boxes },
  { to: '/enquiries', label: 'Enquiries', icon: MessageSquare },
  { to: '/orders', label: 'Orders', icon: Receipt },
  { to: '/categories', label: 'Categories', icon: FolderTree },
  { to: '/reviews', label: 'Reviews', icon: Star },
  { to: '/broadcast', label: 'Broadcast', icon: Bell },
  { to: '/pre-registrations', label: 'Pre-registrations', icon: Mail },
  { to: '/audit', label: 'Audit log', icon: ScrollText },
];

function Login() {
  const [email, setEmail] = createSignal(''), [password, setPassword] = createSignal(''), [busy, setBusy] = createSignal(false), [err, setErr] = createSignal('');
  async function submit(e: Event) {
    e.preventDefault(); setErr('');
    const v = loginSchema.safeParse({ email: email(), password: password() });
    if (!v.success) { setErr('Enter a valid email and password.'); return; }
    setBusy(true);
    try {
      const r = await client.post<AuthTokens>('/auth/login', v.data);
      if (r.user.role !== 'ADMIN') { setErr('This console is for LITS administrators only.'); return; }
      client.setSession(r);
      location.hash = '#/dashboard';
    } catch (x: any) { setErr(x?.message ?? 'Sign-in failed'); } finally { setBusy(false); }
  }
  return (
    <div class="grid min-h-dvh place-items-center bg-navy-950 p-4">
      <form onSubmit={submit} class="w-full max-w-sm space-y-4 rounded-3xl bg-white p-7 shadow-2xl" novalidate>
        <div class="flex justify-center rounded-2xl bg-navy-950 py-4"><Logo dark /></div>
        <div class="text-center"><h1 class="text-xl font-extrabold text-navy-900">Admin sign in</h1><p class="text-sm text-slate-500">Restricted to LITS administrators</p></div>
        <Field label="Email"><input class="input" type="email" autocomplete="username" value={email()} onInput={(e) => setEmail(e.currentTarget.value)} /></Field>
        <Field label="Password"><input class="input" type="password" autocomplete="current-password" value={password()} onInput={(e) => setPassword(e.currentTarget.value)} /></Field>
        <Show when={err()}><p class="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{err()}</p></Show>
        <button class="btn btn-primary w-full" disabled={busy()}>{busy() ? <Spinner /> : 'Sign in'}</button>
      </form>
    </div>
  );
}

export default function Admin() {
  const [path, setPath] = createSignal(pathOnly());
  const [open, setOpen] = createSignal(false);
  onMount(() => {
    if (!location.hash) location.hash = '#/dashboard';
    const h = () => { setPath(pathOnly()); setOpen(false); };
    window.addEventListener('hashchange', h); onCleanup(() => window.removeEventListener('hashchange', h)); h();
  });
  const active = () => NAV.find((n) => path().startsWith(n.to));
  const Sidebar = () => (
    <nav class="flex h-full flex-col bg-navy-950 text-slate-300" aria-label="Admin">
      <div class="flex h-16 items-center px-5"><Logo dark /></div>
      <ul class="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        <For each={NAV}>{(n) => <li><a href={`#${n.to}`} aria-current={active()?.to === n.to ? 'page' : undefined} class={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active()?.to === n.to ? 'bg-brand-400 text-navy-950' : 'hover:bg-white/10 hover:text-white'}`}><n.icon size={18} />{n.label}</a></li>}</For>
      </ul>
      <div class="border-t border-white/10 p-4 text-xs"><div class="truncate font-semibold text-white">{admin()?.name}</div><div class="truncate text-slate-400">{admin()?.email}</div>
        <button class="mt-3 flex items-center gap-2 font-semibold text-slate-300 hover:text-white" onClick={() => { client.logout(); location.hash = '#/login'; }}><LogOut size={15} />Sign out</button></div>
    </nav>
  );
  return (
    <>
      <Toaster />
      <Show when={admin()?.role === 'ADMIN'} fallback={<Login />}>
        <div class="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
          <aside class="sticky top-0 hidden h-dvh lg:block"><Sidebar /></aside>
          <Show when={open()}><div class="fixed inset-0 z-50 lg:hidden"><div class="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} /><div class="absolute inset-y-0 left-0 w-72"><Sidebar /></div></div></Show>
          <div class="min-w-0">
            <header class="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
              <button class="grid size-10 place-items-center rounded-lg hover:bg-slate-100" aria-label={open() ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open())}>{open() ? <X size={20} /> : <Menu size={20} />}</button>
              <span class="font-extrabold text-navy-900">{active()?.label ?? 'Admin'}</span>
            </header>
            <main class="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
              <Switch fallback={<Dashboard />}>
                <Match when={path() === '/users'}><Users /></Match>
                <Match when={path() === '/verifications'}><Verifications /></Match>
                <Match when={path() === '/businesses'}><Businesses /></Match>
                <Match when={path() === '/products'}><Products /></Match>
                <Match when={path() === '/enquiries'}><Enquiries /></Match>
                <Match when={path() === '/orders'}><Orders /></Match>
                <Match when={path() === '/categories'}><Categories /></Match>
                <Match when={path() === '/reviews'}><Reviews /></Match>
                <Match when={path() === '/broadcast'}><Broadcast /></Match>
                <Match when={path() === '/pre-registrations'}><PreRegistrations /></Match>
                <Match when={path() === '/audit'}><Audit /></Match>
              </Switch>
            </main>
          </div>
        </div>
      </Show>
    </>
  );
}
