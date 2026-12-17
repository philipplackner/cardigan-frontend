/** Whether the system asks for less motion right now. For motion that CSS can't do; else use `motion-safe:`. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
