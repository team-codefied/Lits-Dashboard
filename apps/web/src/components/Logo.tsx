/** LITS wordmark: bold "LiTS" with a map-pin as the dot of the i. Recreated as SVG/text from the design. */
export default function Logo(props: { dark?: boolean; tagline?: boolean; class?: string; size?: number }) {
  const s = () => props.size ?? 36;
  return (
    <span class={`inline-flex flex-col leading-none ${props.class ?? ''}`} aria-label="LITS">
      <span class="relative inline-flex items-end font-black tracking-tight" style={{ 'font-size': `${s()}px` }}>
        <span class={props.dark ? 'text-white' : 'text-navy-900'}>L</span>
        <span class="relative inline-block">
          <span class={props.dark ? 'text-white' : 'text-navy-900'}>ı</span>
          <svg viewBox="0 0 24 30" class="absolute left-1/2 -translate-x-1/2" style={{ width: `${s() * 0.42}px`, top: `-${s() * 0.2}px` }} aria-hidden="true">
            <path d="M12 0C5.9 0 1 4.8 1 10.8 1 19 12 30 12 30s11-11 11-19.2C23 4.8 18.1 0 12 0Z" fill="#fdb913" />
            <circle cx="12" cy="10.8" r="4" fill={props.dark ? '#0a1730' : '#fff'} />
          </svg>
        </span>
        <span class={props.dark ? 'text-white' : 'text-navy-900'}>TS</span>
      </span>
      {props.tagline !== false && (
        <span class={`mt-0.5 font-semibold ${props.dark ? 'text-white' : 'text-navy-900'}`} style={{ 'font-size': `${Math.max(7, s() * 0.2)}px` }}>
          Local Intelligent <span class="text-brand-500">Trade</span> Search
        </span>
      )}
    </span>
  );
}
