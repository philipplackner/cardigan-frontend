/** The media query of the `phone` variant in theme.css. A theme test keeps the two equal. */
export const PHONE_MEDIA_QUERY = '(width < 640px), (height < 480px)'

/** True when the `phone` variant from theme.css applies. Updates on resize. */
export function useIsPhoneLayout(): boolean {
  throw new Error('not implemented')
}
