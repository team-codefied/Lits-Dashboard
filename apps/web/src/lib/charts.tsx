import { createSignal, For, Show } from 'solid-js';

/** Responsive SVG area/line chart (no chart library). */
export function AreaChart(p: { data: { label: string; value: number }[]; color?: string; height?: number; fmt?: (n: number) => string }) {
  const W = 600, H = p.height ?? 200, padL = 34, padB = 22, padT = 12;
  const [hover, setHover] = createSignal<number | null>(null);
  const max = () => Math.max(4, ...p.data.map((d) => d.value));
  const niceMax = () => { const m = max(), pow = 10 ** Math.floor(Math.log10(m)); return Math.ceil(m / pow) * pow; };
  const x = (i: number) => padL + (p.data.length <= 1 ? 0 : (i / (p.data.length - 1)) * (W - padL - 8));
  const y = (v: number) => padT + (1 - v / niceMax()) * (H - padT - padB);
  const path = () => p.data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  const color = () => p.color ?? '#fdb913';
  const fmt = p.fmt ?? ((n: number) => String(n));
  return (
    <div class="relative">
      <svg viewBox={`0 0 ${W} ${H}`} class="w-full" role="img" aria-label="Trend chart" onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left) / r.width * W - padL) / ((W - padL - 8) / Math.max(1, p.data.length - 1))); setHover(Math.max(0, Math.min(p.data.length - 1, i))); }}>
        <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={color()} stop-opacity=".35" /><stop offset="1" stop-color={color()} stop-opacity="0" /></linearGradient></defs>
        <For each={[0, 0.25, 0.5, 0.75, 1]}>{(t) => <g><line x1={padL} x2={W - 8} y1={y(niceMax() * t)} y2={y(niceMax() * t)} stroke="#e8ecf2" /><text x={padL - 6} y={y(niceMax() * t) + 4} text-anchor="end" font-size="11" fill="#64748b">{fmt(Math.round(niceMax() * t))}</text></g>}</For>
        <Show when={p.data.length > 1}>
          <path d={`${path()} L${x(p.data.length - 1)},${H - padB} L${x(0)},${H - padB} Z`} fill="url(#ag)" />
          <path d={path()} fill="none" stroke={color()} stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
        </Show>
        <For each={p.data.map((d, i) => ({ d, i })).filter((o) => o.i % Math.max(1, Math.floor(p.data.length / 6)) === 0)}>{(o) => <text x={x(o.i)} y={H - 4} text-anchor="middle" font-size="11" fill="#64748b">{o.d.label}</text>}</For>
        <Show when={hover() !== null}><line x1={x(hover()!)} x2={x(hover()!)} y1={padT} y2={H - padB} stroke="#94a3b8" stroke-dasharray="3 3" /><circle cx={x(hover()!)} cy={y(p.data[hover()!]!.value)} r="5" fill="#fff" stroke={color()} stroke-width="3" /></Show>
      </svg>
      <Show when={hover() !== null}><div class="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-lg" style={{ left: `${(x(hover()!) / W) * 100}%` }}><b>{fmt(p.data[hover()!]!.value)}</b><br /><span class="text-muted">{p.data[hover()!]!.label}</span></div></Show>
    </div>
  );
}

export function Donut(p: { segments: { label: string; value: number; color: string }[]; center?: string; sub?: string; size?: number }) {
  const total = () => p.segments.reduce((a, s) => a + s.value, 0);
  const R = 42, C = 2 * Math.PI * R;
  const arcs = () => { let off = 0; return p.segments.map((s) => { const len = total() ? (s.value / total()) * C : 0; const a = { ...s, len, off }; off += len; return a; }); };
  return (
    <div class="flex items-center gap-4">
      <svg viewBox="0 0 100 100" style={{ width: `${p.size ?? 120}px`, height: `${p.size ?? 120}px` }} role="img" aria-label={p.segments.map((s) => `${s.label} ${s.value}`).join(', ')} class="shrink-0 -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="#eef1f6" stroke-width="14" />
        <For each={arcs()}>{(a) => <circle cx="50" cy="50" r={R} fill="none" stroke={a.color} stroke-width="14" stroke-dasharray={`${a.len} ${C - a.len}`} stroke-dashoffset={-a.off} />}</For>
        <g class="rotate-90" style={{ 'transform-origin': '50px 50px' }}><text x="50" y="52" text-anchor="middle" font-size="16" font-weight="800" fill="#0f172a">{p.center ?? total()}</text><text x="50" y="64" text-anchor="middle" font-size="7" fill="#64748b">{p.sub ?? 'Total'}</text></g>
      </svg>
      <ul class="min-w-0 flex-1 space-y-1.5 text-sm">
        <For each={p.segments}>{(s) => <li class="flex items-center gap-2"><span class="size-2.5 rounded-full" style={{ background: s.color }} /><span class="flex-1 truncate">{s.label}</span><b>{s.value}</b><span class="w-10 text-right text-muted">{total() ? Math.round((s.value / total()) * 100) : 0}%</span></li>}</For>
      </ul>
    </div>
  );
}
