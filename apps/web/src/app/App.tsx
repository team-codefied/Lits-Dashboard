import { createEffect, Match, onMount, Switch, Show } from 'solid-js';
import { match, navigate, pathOnly, route } from '../lib/router';
import { Toaster } from '../lib/ui';
import { client, isBusinessUser, refreshBadges, user } from './state';
import { Shell } from './chrome';
import { Forgot, Login, Register, RoleSelect, Splash, Verify } from './auth';
import { Home, ProductDetail, Products, Saved, SupplierProfile, Suppliers } from './buyer';
import { EnquiryDetail, Enquiries, Notifications, Orders, Profile } from './shared';
import { BusinessProfile, Dashboard, MyProducts } from './business';
import { Analytics } from './analytics';
import { Learn } from './learn';

const AUTH_PAGES = ['/splash', '/role', '/register', '/verify', '/login', '/forgot'];
const NEEDS_LOGIN = ['/enquiries', '/saved', '/profile', '/notifications', '/orders', '/dashboard', '/my-products', '/analytics', '/business-profile', '/learn'];
const BUSINESS_ONLY = ['/dashboard', '/my-products', '/analytics', '/business-profile', '/learn'];
const BUYER_ONLY = ['/home', '/products', '/suppliers', '/saved'];

export default function App() {
  onMount(() => { if (!location.hash) navigate('/splash', true); refreshBadges(); });

  // Route guards (UI only — the API enforces the real permissions).
  createEffect(() => {
    const p = pathOnly(), u = user();
    if (p === '/' ) { navigate(u ? (isBusinessUser() ? '/dashboard' : '/home') : '/splash', true); return; }
    if (!u && NEEDS_LOGIN.some((x) => p.startsWith(x))) navigate('/login', true);
    else if (u && AUTH_PAGES.includes(p) && p !== '/splash') navigate(isBusinessUser() ? '/dashboard' : '/home', true);
    else if (u?.role === 'ADMIN') { client.logout(); navigate('/login', true); }
    else if (u && isBusinessUser() && (BUYER_ONLY.some((x) => p.startsWith(x)) || p.startsWith('/suppliers/') )) { if (!p.startsWith('/products/') && !p.startsWith('/suppliers/')) navigate('/dashboard', true); }
    else if (u && !isBusinessUser() && BUSINESS_ONLY.some((x) => p.startsWith(x)) && !(p === '/business-profile' && u.businessId)) navigate('/home', true);
  });

  const p = () => pathOnly();
  const bare = () => AUTH_PAGES.includes(p());
  const id = (pattern: string) => match(pattern)?.id;
  return (
    <>
      <Toaster />
      <Switch fallback={<Shell><div class="p-8 text-center"><h1 class="text-2xl font-extrabold">Page not found</h1><a href="#/" class="btn btn-primary mt-4">Go home</a></div></Shell>}>
        <Match when={p() === '/splash'}><Splash /></Match>
        <Match when={p() === '/role'}><RoleSelect /></Match>
        <Match when={p() === '/register'}><Register /></Match>
        <Match when={p() === '/verify'}><Verify /></Match>
        <Match when={p() === '/login'}><Login /></Match>
        <Match when={p() === '/forgot'}><Forgot /></Match>
        <Match when={!bare() && p() !== '/'}>
          <Shell nav={!id('/enquiries/:id') && !id('/suppliers/:id')}>
            <Switch fallback={<div class="p-8 text-center"><h1 class="text-2xl font-extrabold">Page not found</h1><a href="#/" class="btn btn-primary mt-4">Go home</a></div>}>
              <Match when={p() === '/home'}><Home /></Match>
              <Match when={p() === '/products'}><Products /></Match>
              <Match when={id('/products/:id')}>{(i) => <Show when={i()} keyed>{(x) => <ProductDetail id={x} />}</Show>}</Match>
              <Match when={p() === '/suppliers'}><Suppliers /></Match>
              <Match when={id('/suppliers/:id')}><Show when={id('/suppliers/:id')} keyed>{(x) => <SupplierProfile id={x} />}</Show></Match>
              <Match when={p() === '/enquiries'}><Enquiries /></Match>
              <Match when={id('/enquiries/:id')}><Show when={id('/enquiries/:id')} keyed>{(x) => <EnquiryDetail id={x} />}</Show></Match>
              <Match when={p() === '/saved'}><Saved /></Match>
              <Match when={p() === '/profile'}><Profile /></Match>
              <Match when={p() === '/notifications'}><Notifications /></Match>
              <Match when={p() === '/orders'}><Orders /></Match>
              <Match when={p() === '/dashboard'}><Dashboard /></Match>
              <Match when={p() === '/my-products'}><MyProducts /></Match>
              <Match when={p() === '/analytics'}><Analytics /></Match>
              <Match when={p() === '/business-profile'}><BusinessProfile /></Match>
              <Match when={p() === '/learn'}><Learn /></Match>
            </Switch>
          </Shell>
        </Match>
      </Switch>
    </>
  );
}
void route;
