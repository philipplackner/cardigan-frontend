/** Calls `reload` on `pageshow` with `persisted`. Returns the function that stops it. */
export function reloadOnCacheRestore(
  _target: EventTarget,
  _reload: () => void,
): () => void {
  throw new Error('not implemented')
}
