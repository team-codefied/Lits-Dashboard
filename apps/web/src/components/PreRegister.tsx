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
        <div class="flex flex-col gap-2 rounded-2xl bg-white p-1.5 sm:flex-row sm:items-center">
          <label class="flex flex-1 items-center gap-2 px-3 text-slate-500">
            <Mail size={18} aria-hidden="true" />
            <span class="sr-only">Email address</span>
            <input type="email" required value={email()} onInput={(e) => setEmail(e.currentTarget.value)} placeholder="Enter your email address" autocomplete="email"
              class="w-full min-h-11 bg-transparent text-sm text-ink outline-none placeholder:text-slate-400" aria-invalid={state() === 'error'} />
          </label>
          <button type="submit" disabled={state() === 'loading'} class="btn btn-primary whitespace-nowrap">
            {state() === 'loading' ? 'Sending…' : props.compact ? '' : 'Pre-Register Now'} <ArrowRight size={16} aria-label={props.compact ? 'Pre-register' : undefined} />
          </button>
        </div>
        <Show when={state() === 'error'}><p class="mt-2 text-sm font-medium text-red-300" role="alert">{msg()}</p></Show>
      </form>
    </Show>
  );
}
