/** Calls `reload` on `pageshow` with `persisted`. Returns the function that stops it. */
export function reloadOnCacheRestore(
  target: EventTarget,
  reload: () => void,
): () => void {
  const onPageShow = (event: Event) => {
    if ((event as PageTransitionEvent).persisted) reload()
  }
  target.addEventListener('pageshow', onPageShow)
  return () => target.removeEventListener('pageshow', onPageShow)
}
