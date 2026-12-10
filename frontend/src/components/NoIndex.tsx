/**
 * Asks search engines not to index the page it is rendered on.
 *
 * React 19 hoists <meta> into <head> and removes it again when this unmounts,
 * so it only applies while the empty, per-visitor or not-found state is on
 * screen. Google renders the app before deciding, so this stops those states
 * being reported as "Soft 404" in Search Console.
 */
export default function NoIndex() {
  return <meta name="robots" content="noindex" />
}
