import { useSyncExternalStore } from 'react'

/** The media query of the `phone` variant in theme.css. A theme test keeps the two equal. */
export const PHONE_MEDIA_QUERY = '(width < 640px), (height < 480px)'

/** From this window width in px on, the board's wide filter controls fit into the page header. */
export const WIDE_FILTER_MIN_WIDTH = 834

const COMPACT_FILTER_MEDIA_QUERY = `${PHONE_MEDIA_QUERY}, (width < ${WIDE_FILTER_MIN_WIDTH}px)`

function createMediaStore(query: string) {
  return {
    subscribe(onChange: () => void) {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    matches: () => window.matchMedia(query).matches,
  }
}

const phoneLayout = createMediaStore(PHONE_MEDIA_QUERY)
const compactFilter = createMediaStore(COMPACT_FILTER_MEDIA_QUERY)

/** True when the `phone` variant from theme.css applies. Updates on resize. */
export function useIsPhoneLayout(): boolean {
  return useSyncExternalStore(phoneLayout.subscribe, phoneLayout.matches)
}

/** True on a phone and in every other window too narrow for the wide filter controls. Updates on resize. */
export function useHasCompactFilter(): boolean {
  return useSyncExternalStore(compactFilter.subscribe, compactFilter.matches)
}
