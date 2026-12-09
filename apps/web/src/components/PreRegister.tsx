import { createSignal, Show } from 'solid-js';
import { Mail, ArrowRight, CheckCircle2 } from 'lucide-solid';
import { API } from '../lib/config';

/** Working email capture: POST /pre-register -> stored in PostgreSQL. */
export default function PreRegister(props: { audience?: 'customer' | 'tradesperson'; compact?: boolean; id?: string }) {
  const [email, setEmail] = createSignal('');
  const [state, setState] = createSignal<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [msg, setMsg] = createSignal('');

  async function submit(e: Event) {
    e.preventDefault();
    setState('loading'); setMsg('');
    try {
      const res = await fetch(`${API}/pre-register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email(), audience: props.audience ?? 'customer' }) });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        setMsg(j?.error?.fields?.email ? 'Please enter a valid email address' : (j?.error?.message ?? 'Something went wrong'));
        setState('error'); return;
      }
      setState('done');
    } catch {
      setMsg('Could not reach the server. Please try again.'); setState('error');
    }
  }

  return (
    <Show when={state() !== 'done'} fallback={<p class="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 font-semibold text-brand-400" role="status"><CheckCircle2 size={20} /> You're on the list! We'll be in touch with launch updates.</p>}>
      <form onSubmit={submit} class="w-full" novalidate>
        <div class={`flex items-center rounded-full bg-white shadow-sm ${props.compact ? 'p-1' : 'p-1.5'}`}>
          <label class="flex min-w-0 flex-1 items-center gap-3 pl-4 text-slate-600 sm:pl-6">
            <Mail size={20} aria-hidden="true" class="shrink-0" />
            <span class="sr-only">Email address</span>
            <input type="email" required value={email()} onInput={(e) => setEmail(e.currentTarget.value)} placeholder="Enter your email address" autocomplete="email"
              class={`w-full min-w-0 bg-transparent text-navy-900 outline-none placeholder:text-slate-500 ${props.compact ? 'h-10 text-[15px]' : 'h-12 text-base'}`} aria-invalid={state() === 'error'} />
          </label>
          <button type="submit" disabled={state() === 'loading'} aria-label={props.compact ? 'Pre-register' : undefined}
            class={`inline-flex shrink-0 items-center justify-center gap-2 bg-brand-500 font-bold text-navy-900 transition hover:bg-brand-400 ${props.compact ? 'size-10 rounded-xl' : 'h-12 rounded-full px-5 text-base sm:h-14 sm:px-7 sm:text-lg'}`}>
            {state() === 'loading' ? (props.compact ? '…' : 'Sending…') : props.compact ? null : <span class="hidden sm:inline">Pre-Register Now</span>}
            {state() !== 'loading' && <ArrowRight size={20} aria-hidden="true" />}
          </button>
        </div>
        <Show when={state() === 'error'}><p class="mt-2 text-sm font-medium text-red-300" role="alert">{msg()}</p></Show>
      </form>
    </Show>
  );
}
