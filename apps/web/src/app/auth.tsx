import { createSignal, For, Show, onMount, onCleanup } from 'solid-js';
import { HardHat, Store, Users, Check, ChevronRight, Mail, Lock, Eye, EyeOff, User as UserIcon, Phone, ArrowRight, ArrowLeft, ShieldCheck } from 'lucide-solid';
import { registerSchema, loginSchema, resetPasswordSchema, type AuthTokens } from '@lits/shared';
import Logo from './applogo';
import { navigate, query, back } from '../lib/router';
import { ApiError } from '../lib/api';
import { Field, Spinner, toast, errMsg } from '../lib/ui';
import { client, refreshBadges } from './state';

const roles = [
  { id: 'TRADESPERSON', title: 'Tradesperson', icon: HardHat, text: 'Find local suppliers, products and availability.', points: ['Search local suppliers', 'Compare products', 'Check stock & availability', 'Send enquiries'], img: 'role-tradesperson' },
  { id: 'SUPPLIER', title: 'Supplier', icon: Store, text: 'Grow your business and reach more customers.', points: ['Create your business profile', 'Showcase products', 'Manage enquiries', 'Grow your local customer base'], img: 'role-supplier' },
  { id: 'CUSTOMER', title: 'Customer', icon: Users, text: 'Browse products and find trusted suppliers.', points: ['Discover local suppliers', 'View products and pricing', 'Compare options', 'Contact suppliers easily'], img: 'role-customer' },
] as const;

const DarkBg = (p: { children: any }) => (
  <div class="relative min-h-dvh overflow-hidden bg-navy-950 text-white"><img src="/img/app/warehouse-bg.webp" alt="" class="pointer-events-none absolute inset-0 size-full object-cover opacity-45" /><div class="pointer-events-none absolute inset-0 bg-gradient-to-b from-navy-950/70 via-navy-950/55 to-navy-950/90" /><div class="relative mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 safe-top safe-bottom">{p.children}</div></div>
);

export function Splash() {
  onMount(() => { const t = setTimeout(() => navigate(client.user ? '/' : '/role', true), 1600); onCleanup(() => clearTimeout(t)); });
  return (
    <div class="relative min-h-dvh overflow-hidden bg-navy-950"><img src="/img/app/splash.webp" alt="" class="absolute inset-0 mx-auto size-full max-w-[480px] object-cover" />
      <h1 class="sr-only">LITS – Local Intelligent Trade Search. Find. Compare. Connect. Electrical suppliers, locally. For the trade, by the trade.</h1>
    </div>
  );
}

export function RoleSelect() {
  const [role, setRole] = createSignal<string>('TRADESPERSON');
  return (
    <DarkBg>
      <div class="flex flex-col items-center pt-8"><Logo dark center size={40} />
        <div class="mt-6 flex gap-2" aria-hidden="true"><span class="h-1 w-14 rounded-full bg-brand-500" /><span class="h-1 w-14 rounded-full bg-white/20" /><span class="h-1 w-14 rounded-full bg-white/20" /></div>
        <h1 class="mt-5 text-4xl font-extrabold">Choose your <span class="text-brand-500">role</span></h1><p class="mt-2 text-center text-slate-300">Join the right community and get started with LITS.</p>
      </div>
      <div class="mt-6 space-y-3" role="radiogroup" aria-label="Choose your role">
        <For each={roles}>{(r) => (
          <button role="radio" aria-checked={role() === r.id} onClick={() => setRole(r.id)} class={`relative w-full overflow-hidden rounded-2xl border-2 bg-navy-950/80 p-4 text-left transition ${role() === r.id ? 'border-brand-500' : 'border-white/10'}`}>
            <img src={`/img/app/${r.img}.webp`} alt="" class="role-photo pointer-events-none absolute inset-y-0 right-0 h-full w-[40%] object-cover" />
            <div class="relative flex gap-3 pr-[35%]"><span class="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-navy-900"><r.icon size={24} /></span>
              <div class="min-w-0 flex-1"><h2 class="text-xl font-bold">{r.title}</h2><p class="text-[0.8125rem] leading-snug text-slate-300">{r.text}</p>
                <ul class="mt-2.5 grid gap-1.5 text-[0.78rem] leading-tight">{r.points.map((p) => <li class="flex items-start gap-2"><span class="mt-px grid size-4 shrink-0 place-items-center rounded-full bg-brand-500 text-navy-900"><Check size={11} stroke-width={4} /></span>{p}</li>)}</ul></div></div>
            <span class={`absolute right-3.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full border backdrop-blur-sm ${role() === r.id ? 'border-brand-500 bg-brand-500 text-navy-900' : 'border-white/25 bg-navy-950/60 text-white'}`} aria-hidden="true"><ChevronRight size={20} /></span>
          </button>
        )}</For>
      </div>
      <button class="btn btn-primary mt-6 w-full justify-between py-4 text-base" onClick={() => navigate(`/register?role=${role()}`)}>Continue <ArrowRight /></button>
      <p class="py-6 text-center text-slate-300">Already have an account? <a href="#/login" class="font-bold text-brand-500">Sign In</a></p>
    </DarkBg>
  );
}

const Steps = (p: { step: 1 | 2 | 3 }) => (
  <ol class="my-6 flex items-center justify-center gap-0" aria-label="Progress">
    <For each={['Role', 'Details', 'Verify']}>{(l, i) => (
      <li class="flex items-center"><div class="flex flex-col items-center gap-1"><span class={`grid size-8 place-items-center rounded-full text-sm font-bold ${i() + 1 <= p.step ? 'bg-brand-500' : 'bg-slate-100 text-slate-500'}`}>{i() + 1 < p.step ? <Check size={16} stroke-width={3} /> : i() + 1}</span><span class={`text-xs ${i() + 1 === p.step ? 'font-bold' : 'text-muted'}`}>{l}</span></div>{i() < 2 && <span class={`mx-2 mb-5 h-0.5 w-14 ${i() + 1 < p.step ? 'bg-brand-500' : 'bg-slate-200'}`} />}</li>
    )}</For>
  </ol>
);

/** Sign-up field as drawn in the design: icon, then the label above the value, in one bordered box. */
const BoxField = (p: { icon: any; label: string; error?: string; hint?: string; children: any }) => (
  <div><label class={`flex items-center gap-3 rounded-2xl border bg-white px-4 py-2.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/25 ${p.error ? 'border-red-400' : 'border-slate-200'}`}><p.icon size={22} class="shrink-0 text-slate-600" stroke-width={1.7} /><span class="min-w-0 flex-1"><span class="block text-[0.8125rem] font-medium text-slate-700">{p.label}</span>{p.children}</span></label>
    <Show when={p.error} fallback={<Show when={p.hint}><p class="mt-1 px-1 text-xs text-muted">{p.hint}</p></Show>}><p class="mt-1 px-1 text-xs font-medium text-red-600" role="alert">{p.error}</p></Show></div>
);
const bare = 'block w-full bg-transparent py-0.5 text-[0.9375rem] outline-none placeholder:text-slate-400';

const PwInput = (p: { value: string; onInput: (v: string) => void; autocomplete?: string; placeholder?: string }) => {
  const [show, setShow] = createSignal(false);
  return <div class="relative"><Lock size={18} class="absolute left-3.5 top-3.5 text-slate-400" /><input class="input pl-10 pr-11" type={show() ? 'text' : 'password'} value={p.value} onInput={(e) => p.onInput(e.currentTarget.value)} autocomplete={p.autocomplete ?? 'current-password'} placeholder={p.placeholder ?? 'Password'} /><button type="button" class="absolute right-1 top-1 grid size-10 place-items-center text-slate-500" onClick={() => setShow(!show())} aria-label={show() ? 'Hide password' : 'Show password'}>{show() ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>;
};

/** Password input without its own box, for BoxField. */
const PwBare = (p: { value: string; onInput: (v: string) => void }) => {
  const [show, setShow] = createSignal(false);
  return <span class="flex items-center"><input class={bare} type={show() ? 'text' : 'password'} value={p.value} onInput={(e) => p.onInput(e.currentTarget.value)} autocomplete="new-password" placeholder="••••••••" /><button type="button" class="-my-2 -mr-2 grid size-10 shrink-0 place-items-center text-slate-500" onClick={(e) => { e.preventDefault(); setShow(!show()); }} aria-label={show() ? 'Hide password' : 'Show password'}>{show() ? <EyeOff size={20} /> : <Eye size={20} />}</button></span>;
};

export function Register() {
  const initialRole = query().get('role');
  const [role, setRole] = createSignal<string>(['TRADESPERSON', 'SUPPLIER', 'CUSTOMER', 'RETAILER'].includes(initialRole ?? '') ? initialRole! : 'CUSTOMER');
  const [f, setF] = createSignal({ name: '', email: '', phone: '', password: '', businessName: '' });
  const [errs, setErrs] = createSignal<Record<string, string>>({});
  const [busy, setBusy] = createSignal(false);
  const set = (k: string) => (v: string) => setF({ ...f(), [k]: v });
  const needsBiz = () => role() === 'SUPPLIER' || role() === 'RETAILER' || role() === 'TRADESPERSON';

  async function submit(e: Event) {
    e.preventDefault();
    const payload = { role: role(), name: f().name, email: f().email, password: f().password, phone: f().phone || undefined, businessName: f().businessName || undefined };
    const v = registerSchema.safeParse(payload);
    if (!v.success) { const m: Record<string, string> = {}; for (const i of v.error.issues) m[String(i.path[0])] ??= i.message; setErrs(m); return; }
    setErrs({}); setBusy(true);
    try {
      const r = await client.post('/auth/register', v.data);
      sessionStorage.setItem('lits.devcode', r.devCode ?? '');
      navigate(`/verify?email=${encodeURIComponent(r.email)}`);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrs(err.fields); else setErrs({ _: errMsg(err) });
    } finally { setBusy(false); }
  }

  return (
    <div class="mx-auto min-h-dvh max-w-[480px] bg-white px-5 pb-10 safe-top">
      <button class="mt-4 grid size-11 place-items-center rounded-full hover:bg-slate-100" onClick={() => back('/role')} aria-label="Back"><ArrowLeft /></button>
      <div class="text-center"><h1 class="text-3xl font-extrabold">Create your account</h1><p class="mt-1 text-slate-600">Let's get your details set up</p></div>
      <Steps step={2} />
      <p class="-mt-2 mb-4 text-center text-sm text-slate-600">Signing up as <b class="text-ink">{({ CUSTOMER: 'Customer', TRADESPERSON: 'Tradesperson', SUPPLIER: 'Supplier', RETAILER: 'Retailer' } as Record<string, string>)[role()]}</b> · <a href="#/role" class="font-semibold text-brand-600">Change</a></p>
      <form onSubmit={submit} class="space-y-3.5" novalidate>
        <BoxField icon={UserIcon} label="Full Name" error={errs().name}><input class={bare} value={f().name} onInput={(e) => set('name')(e.currentTarget.value)} placeholder="John Smith" autocomplete="name" /></BoxField>
        <Show when={needsBiz()}><BoxField icon={Store} label={role() === 'TRADESPERSON' ? 'Business / Trading Name' : 'Business Name'} error={errs().businessName}><input class={bare} value={f().businessName} onInput={(e) => set('businessName')(e.currentTarget.value)} placeholder="Carter Electrical Ltd" autocomplete="organization" /></BoxField></Show>
        <BoxField icon={Mail} label="Email Address" error={errs().email}><input class={bare} type="email" value={f().email} onInput={(e) => set('email')(e.currentTarget.value)} placeholder="john.smith@example.com" autocomplete="email" inputmode="email" /></BoxField>
        <BoxField icon={Phone} label="Phone Number" error={errs().phone}><span class="flex items-center gap-2"><span class="flex shrink-0 items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 text-sm" aria-label="United Kingdom">🇬🇧</span><input class={bare} type="tel" value={f().phone} onInput={(e) => set('phone')(e.currentTarget.value)} placeholder="+44 7123 456789" autocomplete="tel" /></span></BoxField>
        <BoxField icon={Lock} label="Password" error={errs().password} hint="At least 8 characters, with a letter and a number"><PwBare value={f().password} onInput={set('password')} /></BoxField>
        <div class="flex gap-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600"><Lock size={18} class="mt-0.5 shrink-0 text-navy-700" />Your data is secure and will only be used for your LITS account.</div>
        <Show when={errs()._}><p class="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{errs()._}</p></Show>
        <button class="btn btn-primary w-full justify-between py-4 text-base" disabled={busy()}>{busy() ? <Spinner /> : <>Continue <ArrowRight /></>}</button>
      </form>
      <p class="mt-5 text-center text-sm">Already have an account? <a href="#/login" class="font-bold text-brand-600">Sign In</a></p>
    </div>
  );
}

export function Verify() {
  const email = () => query().get('email') ?? '';
  const [digits, setDigits] = createSignal<string[]>(Array(6).fill(''));
  const [devCode, setDevCode] = createSignal(sessionStorage.getItem('lits.devcode') ?? '');
  const [busy, setBusy] = createSignal(false);
  const [err, setErr] = createSignal('');
  const [cool, setCool] = createSignal(30);
  const refs: HTMLInputElement[] = [];
  const t = setInterval(() => setCool((c) => Math.max(0, c - 1)), 1000); onCleanup(() => clearInterval(t));

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, '');
    if (d.length > 1) { const arr = d.slice(0, 6).split(''); setDigits([...arr, ...Array(6 - arr.length).fill('')]); refs[Math.min(arr.length, 5)]?.focus(); return; }
    const n = [...digits()]; n[i] = d; setDigits(n); if (d && i < 5) refs[i + 1]?.focus();
  };
  async function verify(e?: Event) {
    e?.preventDefault(); const code = digits().join('');
    if (code.length !== 6) { setErr('Enter the 6-digit code'); return; }
    setBusy(true); setErr('');
    try { const r = await client.post<AuthTokens>('/auth/verify-otp', { email: email(), code }); client.setSession(r); await refreshBadges(); sessionStorage.removeItem('lits.devcode'); navigate('/', true); }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  }
  async function resend() {
    try { const r = await client.post('/auth/resend-otp', { email: email() }); setDevCode(r.devCode ?? ''); setCool(30); toast('A new code has been sent'); } catch (e) { setErr(errMsg(e)); }
  }
  return (
    <div class="mx-auto min-h-dvh max-w-[480px] bg-white px-5 pb-10 safe-top">
      <button class="mt-4 grid size-11 place-items-center rounded-full hover:bg-slate-100" onClick={() => back('/role')} aria-label="Back"><ArrowLeft /></button>
      <div class="mt-2 flex justify-center"><Logo center size={44} /></div>
      <img src="/img/app/verify-mail.webp" alt="" class="mx-auto my-4 h-36 w-auto" />
      <h1 class="text-center text-3xl font-extrabold">Verify your email</h1>
      <p class="mt-2 text-center text-slate-600">We've sent a 6-digit code to<br /><b>{email()}</b></p>
      <form onSubmit={verify} class="mt-6">
        <div class="flex justify-center gap-2" role="group" aria-label="Verification code">
          <For each={digits()}>{(d, i) => <input ref={(el) => (refs[i()] = el)} value={d} inputmode="numeric" autocomplete={i() === 0 ? 'one-time-code' : 'off'} maxlength="6" aria-label={`Digit ${i() + 1}`} class={`size-12 rounded-xl border text-center text-xl font-bold outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 ${d ? 'border-brand-500' : 'border-line'}`} onInput={(e) => setDigit(i(), e.currentTarget.value)} onKeyDown={(e) => e.key === 'Backspace' && !digits()[i()] && i() > 0 && refs[i() - 1]?.focus()} />}</For>
        </div>
        <Show when={err()}><p class="mt-3 text-center text-sm font-medium text-red-600" role="alert">{err()}</p></Show>
        <p class="mt-4 text-center text-sm">Didn't receive the code? <Show when={cool() === 0} fallback={<span class="text-brand-600">Resend in 0:{String(cool()).padStart(2, '0')}</span>}><button type="button" class="font-bold text-brand-600" onClick={resend}>Resend</button></Show></p>
        <Show when={devCode()}><p class="mx-auto mt-4 max-w-xs rounded-xl border border-dashed border-amber-400 bg-amber-50 p-3 text-center text-xs text-amber-900">Development mode: email delivery is not configured (EMAIL_PROVIDER=console). Your code is <b class="text-base">{devCode()}</b></p></Show>
        <button class="btn btn-primary mt-6 w-full justify-between py-4 text-base" disabled={busy()}>{busy() ? <Spinner /> : <>Verify &amp; Continue <ArrowRight /></>}</button>
      </form>
      <p class="mt-5 flex items-center justify-center gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600"><ShieldCheck size={18} />This helps us keep your account secure.</p>
    </div>
  );
}

const SOCIAL: [string, any][] = [
  ['Google', <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>],
  ['Apple', <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#111" d="M16.4 12.7c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.3-.1 1.7-.8 3.3-.8 1.5 0 2 .8 3.3.8 1.4 0 2.2-1.2 3-2.5a10 10 0 0 0 1.4-2.8c-.1 0-2.7-1-2.7-4.2zM13.9 5c.7-.8 1.2-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z"/></svg>],
  ['Microsoft', <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#F25022" d="M1 1h10.5v10.5H1z"/><path fill="#7FBA00" d="M12.5 1H23v10.5H12.5z"/><path fill="#00A4EF" d="M1 12.5h10.5V23H1z"/><path fill="#FFB900" d="M12.5 12.5H23V23H12.5z"/></svg>],
];

export function Login() {
  const [email, setEmail] = createSignal(''); const [pw, setPw] = createSignal('');
  const [err, setErr] = createSignal(''); const [busy, setBusy] = createSignal(false);
  async function submit(e: Event) {
    e.preventDefault();
    const v = loginSchema.safeParse({ email: email(), password: pw() });
    if (!v.success) { setErr('Enter a valid email and your password'); return; }
    setBusy(true); setErr('');
    try { const r = await client.post<AuthTokens>('/auth/login', v.data); client.setSession(r); await refreshBadges(); navigate('/', true); }
    catch (e) {
      if (e instanceof ApiError && e.code === 'EMAIL_NOT_VERIFIED') { const r = await client.post('/auth/resend-otp', { email: email() }).catch(() => ({})); sessionStorage.setItem('lits.devcode', (r as any).devCode ?? ''); navigate(`/verify?email=${encodeURIComponent(email())}`); return; }
      setErr(errMsg(e));
    } finally { setBusy(false); }
  }
  return (
    <DarkBg>
      <div class="relative -mx-5 flex flex-col items-center px-5 pb-8 pt-12"><img src="/img/app/login-hero.webp" alt="" class="pointer-events-none absolute inset-x-0 bottom-0 h-[78%] w-full object-cover object-top opacity-90" /><div class="pointer-events-none absolute inset-0 bg-gradient-to-b from-navy-950 via-navy-950/30 to-navy-950/80" />
        <Logo dark center size={56} class="relative" /><div class="h-36" /><h1 class="relative text-3xl font-extrabold">Welcome Back</h1><p class="relative mt-1 text-slate-200">Sign in to continue to LITS</p></div>
      <form onSubmit={submit} class="-mx-5 flex-1 space-y-3 rounded-t-3xl bg-white px-5 pb-8 pt-6 text-ink" novalidate>
        <div class="relative"><Mail size={18} class="absolute left-3.5 top-3.5 text-slate-400" /><input class="input pl-10" type="email" placeholder="Email address" aria-label="Email address" value={email()} onInput={(e) => setEmail(e.currentTarget.value)} autocomplete="email" inputmode="email" /></div>
        <PwInput value={pw()} onInput={setPw} />
        <div class="text-right"><a href="#/forgot" class="text-sm font-semibold">Forgot password?</a></div>
        <Show when={err()}><p class="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{err()}</p></Show>
        <button class="btn btn-primary w-full py-4 text-base" disabled={busy()}>{busy() ? <Spinner /> : 'Sign In'}</button>
        <div class="flex items-center gap-3 py-2 text-sm text-muted"><span class="h-px flex-1 bg-line" />or continue with<span class="h-px flex-1 bg-line" /></div>
        <div class="grid grid-cols-3 gap-3">{SOCIAL.map(([n, mark]) => <button type="button" onClick={() => toast(`Sign in with ${n} is coming soon`)} class="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 py-3 text-sm font-medium text-slate-700">{mark}{n}</button>)}</div>
        <p class="pt-3 text-center text-sm">Don't have an account? <a href="#/role" class="font-bold text-brand-600">Sign Up</a></p>
      </form>
    </DarkBg>
  );
}

export function Forgot() {
  const [step, setStep] = createSignal<1 | 2>(1);
  const [email, setEmail] = createSignal(''); const [code, setCode] = createSignal(''); const [pw, setPw] = createSignal('');
  const [dev, setDev] = createSignal(''); const [err, setErr] = createSignal(''); const [busy, setBusy] = createSignal(false);
  async function send(e: Event) {
    e.preventDefault(); setBusy(true); setErr('');
    try { const r = await client.post('/auth/forgot-password', { email: email() }); setDev(r.devCode ?? ''); setStep(2); } catch (e) { setErr(e instanceof ApiError && e.fields?.email ? 'Enter a valid email' : errMsg(e)); } finally { setBusy(false); }
  }
  async function reset(e: Event) {
    e.preventDefault();
    const v = resetPasswordSchema.safeParse({ email: email(), code: code(), newPassword: pw() });
    if (!v.success) { setErr(v.error.issues[0]!.message); return; }
    setBusy(true); setErr('');
    try { await client.post('/auth/reset-password', v.data); toast('Password updated. Please sign in.'); navigate('/login', true); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  }
  return (
    <div class="mx-auto min-h-dvh max-w-[480px] bg-white px-5 pb-10 safe-top">
      <button class="mt-4 grid size-11 place-items-center rounded-full hover:bg-slate-100" onClick={() => back('/login')} aria-label="Back"><ArrowLeft /></button>
      <h1 class="mt-4 text-3xl font-extrabold">Reset password</h1>
      <Show when={step() === 1} fallback={
        <form onSubmit={reset} class="mt-6 space-y-4" novalidate>
          <p class="text-slate-600">Enter the 6-digit code sent to <b>{email()}</b> and choose a new password.</p>
          <Show when={dev()}><p class="rounded-xl border border-dashed border-amber-400 bg-amber-50 p-3 text-xs text-amber-900">Development mode (no email provider): code <b>{dev()}</b></p></Show>
          <Field label="Code"><input class="input tracking-[.4em]" inputmode="numeric" maxlength="6" value={code()} onInput={(e) => setCode(e.currentTarget.value)} autocomplete="one-time-code" /></Field>
          <Field label="New password"><PwInput value={pw()} onInput={setPw} autocomplete="new-password" placeholder="New password" /></Field>
          <Show when={err()}><p class="text-sm font-medium text-red-600" role="alert">{err()}</p></Show>
          <button class="btn btn-primary w-full py-4" disabled={busy()}>{busy() ? <Spinner /> : 'Update password'}</button>
        </form>}>
        <form onSubmit={send} class="mt-6 space-y-4" novalidate>
          <p class="text-slate-600">Enter your account email and we'll send you a code.</p>
          <Field label="Email address"><input class="input" type="email" value={email()} onInput={(e) => setEmail(e.currentTarget.value)} autocomplete="email" /></Field>
          <Show when={err()}><p class="text-sm font-medium text-red-600" role="alert">{err()}</p></Show>
          <button class="btn btn-primary w-full py-4" disabled={busy()}>{busy() ? <Spinner /> : 'Send code'}</button>
        </form>
      </Show>
    </div>
  );
}
