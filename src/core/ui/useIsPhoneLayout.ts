import { useSyncExternalStore } from 'react'

/** The media query of the `phone` variant in theme.css. A theme test keeps the two equal. */
export const PHONE_MEDIA_QUERY = '(width < 640px), (height < 480px)'

function subscribe(onChange: () => void) {
  const list = window.matchMedia(PHONE_MEDIA_QUERY)
  list.addEventListener('change', onChange)
  return () => list.removeEventListener('change', onChange)
}

const isPhone = () => window.matchMedia(PHONE_MEDIA_QUERY).matches

/** True when the `phone` variant from theme.css applies. Updates on resize. */
export function useIsPhoneLayout(): boolean {
  return useSyncExternalStore(subscribe, isPhone)
}
