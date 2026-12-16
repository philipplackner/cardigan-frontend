import type { RefObject } from 'react'

/** Scrolls the board area while a pointer drag runs and the pointer is near or past an edge. */
export function useAutoScroll(_params: {
  areaRef: RefObject<HTMLElement | null>
  isActive: boolean
}): void {
  throw new Error('not implemented')
}
