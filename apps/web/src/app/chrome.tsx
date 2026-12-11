import { For, Show, type JSX } from 'solid-js';
import { Home, LayoutGrid, Store, MessageSquare, Heart, User, BarChart3, Package, FileText, Bell, ArrowLeft, ChevronRight } from 'lucide-solid';
import { match, navigate, pathOnly, back } from '../lib/router';
import { enqBadge, isBusinessUser, unread, user } from './state';

type Tab = { to: string; label: string; icon: any; badge?: () => number };
const buyerTabs = (): Tab[] => [
  { to: '/home', label: 'Home', icon: Home }, { to: '/products', label: 'Products', icon: LayoutGrid }, { to: '/suppliers', label: 'Suppliers', icon: Store },
  { to: '/enquiries', label: 'Enquiries', icon: MessageSquare, badge: enqBadge }, { to: '/saved', label: 'Saved', icon: Heart }, { to: '/profile', label: 'Profile', icon: User },
];
// Supplier nav: the designs' Home (dashboard), Products, Enquiries, Analytics, Orders and Profile.
const bizTabs = (): Tab[] => [
  { to: '/dashboard', label: 'Home', icon: Home }, { to: '/my-products', label: 'Products', icon: Package }, { to: '/enquiries', label: 'Enquiries', icon: MessageSquare, badge: enqBadge },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 }, { to: '/orders', label: 'Orders', icon: FileText }, { to: '/profile', label: 'Profile', icon: User },
];

export function BottomNav() {
  const tabs = () => (user()?.role === 'SUPPLIER' || user()?.role === 'RETAILER' ? bizTabs() : buyerTabs());
  return (
    <nav class="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 rounded-t-3xl border-t border-slate-100 bg-white/95 px-1.5 pb-2 pt-2.5 shadow-[0_-6px_24px_rgba(1,18,35,0.06)] backdrop-blur safe-bottom" aria-label="Primary">
      <ul class="flex items-stretch justify-between pb-1">
        <For each={tabs()}>{(t) => {
          const active = () => pathOnly().startsWith(t.to);
          return (
            <li class="flex-1">
              <a href={`#${t.to}`} aria-current={active() ? 'page' : undefined} class={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 font-semibold ${tabs().length > 6 ? 'text-[0.62rem]' : 'text-[0.6875rem]'}`}>
                <span class={`grid h-9 place-items-center rounded-full transition ${tabs().length > 6 ? 'w-11' : 'w-14'} ${active() ? 'bg-[#fdd56a] text-navy-950' : 'text-ink'}`}><t.icon size={tabs().length > 6 ? 21 : 23} stroke-width={active() ? 2.4 : 1.8} /></span>
                <span class={active() ? 'font-bold text-ink' : 'font-medium text-slate-700'}>{t.label}</span>
                <Show when={t.badge && t.badge() > 0}><span class="absolute right-[18%] top-0 grid min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[0.625rem] font-bold text-white">{t.badge!()}</span></Show>
              </a>
            </li>
          );
        }}</For>
      </ul>
    </nav>
  );
}

/** Round back button used on every screen (white or dark backgrounds). */
export function BackButton(props: { to?: string; dark?: boolean; class?: string }) {
  return (
    <button onClick={() => back(props.to ?? '/')} class={`grid size-11 shrink-0 place-items-center rounded-full ${props.dark ? 'bg-white/10 text-white hover:bg-white/20' : 'text-ink hover:bg-slate-100'} ${props.class ?? ''}`} aria-label="Go back"><ArrowLeft size={22} /></button>
  );
}

// Screens whose own header has no back arrow get one from the shell. TopBar screens (and the two home screens) are handled elsewhere.
const NO_ROW = ['/home', '/dashboard'];
const showRow = () => { const p = pathOnly(); return !NO_ROW.includes(p) && !!(p === '/products' || p === '/profile'); };

export function Shell(props: { children: JSX.Element; nav?: boolean }) {
  return (
    <div class="min-h-dvh bg-slate-200/60">
      <div class={`relative mx-auto min-h-dvh max-w-[480px] overflow-x-hidden bg-white shadow-xl break-words ${props.nav !== false ? 'pb-nav' : ''}`}>
        <Show when={showRow()}><div class="flex items-center bg-[#f7f8fa] px-2 pt-2 safe-top"><BackButton to={isBusinessUser() ? '/dashboard' : '/home'} /></div></Show>
        <div class={showRow() ? 'has-back-row' : ''}>{props.children}</div>
      </div>
      <Show when={props.nav !== false}><BottomNav /></Show>
    </div>
  );
}

export function BellButton(props: { dark?: boolean; plain?: boolean }) {
  return (
    <button onClick={() => navigate('/notifications')} class={`relative grid size-11 place-items-center rounded-full ${props.dark ? 'bg-white/10 text-white' : props.plain ? 'text-ink' : 'bg-white text-ink shadow-sm border border-line'}`} aria-label={`Notifications${unread() ? `, ${unread()} unread` : ''}`}>
      <Bell size={props.plain ? 24 : 21} />
      <Show when={unread() > 0}><span class="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[0.625rem] font-bold text-white">{unread() > 99 ? '99+' : unread()}</span></Show>
    </button>
  );
}

export function TopBar(props: { title: string; subtitle?: string; backTo?: string; right?: JSX.Element; dark?: boolean; noBack?: boolean }) {
  return (
    <header class={`sticky top-0 z-30 flex items-center gap-3 px-4 pb-3 pt-4 safe-top ${props.dark ? 'bg-navy-900 text-white' : 'bg-white/95 backdrop-blur'}`}>
      <Show when={!props.noBack}><BackButton to={props.backTo ?? '/'} dark={props.dark} /></Show>
      <div class="min-w-0 flex-1"><h1 class="truncate text-2xl font-extrabold leading-tight">{props.title}</h1><Show when={props.subtitle}><p class={`line-clamp-2 text-sm leading-snug ${props.dark ? 'text-slate-300' : 'text-muted'}`}>{props.subtitle}</p></Show></div>
      {props.right}
    </header>
  );
}

export const Row = (p: { icon: any; title: string; sub?: string; to?: string; onClick?: () => void; danger?: boolean }) => (
  <button onClick={() => (p.onClick ? p.onClick() : p.to && navigate(p.to))} class="flex w-full min-h-14 items-center gap-3 border-b border-line py-3 text-left last:border-0">
    <span class={`grid size-10 place-items-center rounded-xl ${p.danger ? 'bg-red-50 text-red-600' : 'bg-slate-50 text-ink'}`}><p.icon size={20} /></span>
    <span class="min-w-0 flex-1"><span class="block font-semibold">{p.title}</span><Show when={p.sub}><span class="block truncate text-sm text-muted">{p.sub}</span></Show></span>
    <ChevronRight size={18} class="text-slate-400" />
  </button>
);
