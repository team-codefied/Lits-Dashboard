/** LITS wordmark with tagline: the real logo cropped from the design (navy text for light backgrounds, white text for dark ones). */
export default function Logo(props: { dark?: boolean; tagline?: boolean; class?: string; size?: number }) {
  const h = () => Math.round((props.size ?? 36) * 1.55);
  return <img src={props.dark ? '/img/logo-light.png' : '/img/logo.png'} alt="LITS – Local Intelligent Trade Search" class={`inline-block w-auto ${props.class ?? ''}`} style={{ height: `${h() / 16}rem` }} />;
}
