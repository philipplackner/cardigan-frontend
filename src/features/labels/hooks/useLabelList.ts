import type { Label } from '../types'

export type LabelList = {
  /** `loading` and `error` only while nothing has loaded yet. */
  status: 'loading' | 'error' | 'ready'
  /** In server order. Empty unless `ready`. */
  labels: readonly Label[]
  /** True when the latest load succeeded and none is running. */
  isConfirmed: boolean
  onReload: () => void
}

/** The user's labels for other screens. Loads on every mount. A cached list shows at once while it loads again. */
export function useLabelList(): LabelList {
  throw new Error('not implemented')
}
