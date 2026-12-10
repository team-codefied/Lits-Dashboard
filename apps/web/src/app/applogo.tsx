/**
 * The app's LITS logo, as drawn in the mobile designs: the wordmark with the tagline set as real text under it
 * ("Local Intelligent Trade Search", Trade in yellow), wider than the wordmark and readable at phone sizes.
 * `size` keeps the old Logo's scale (the wordmark is about 1.1 × size tall).
 */
export default function Logo(props: { dark?: boolean; tagline?: boolean; center?: boolean; class?: string; size?: number }) {
  const h = () => (props.size ?? 36) * 1.1; // wordmark height in px at a 16px root
  return (
    <span class={`inline-flex shrink-0 flex-col ${props.center ? "items-center" : "items-start"} ${props.class ?? ''}`} role="img" aria-label="LITS – Local Intelligent Trade Search">
      <img src={props.dark ? '/img/logo-mark-light.png' : '/img/logo-mark.png'} alt="" class="block w-auto" style={{ height: `${h() / 16}rem` }} />
      {props.tagline !== false && (
        <span class={`mt-[0.15em] whitespace-nowrap font-medium leading-none tracking-[0.01em] ${props.dark ? 'text-white' : 'text-navy-900'}`} style={{ 'font-size': `${(h() * 0.245) / 16}rem` }}>
          Local Intelligent <span class="text-brand-500">Trade</span> Search
        </span>
      )}
    </span>
  );
}
