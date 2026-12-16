import { useQuery } from '@tanstack/react-query'
import { useLabelsDataAccess } from '../api/LabelsDataAccessContext'
import { labelsQueryOptions } from '../api/labelsQueries'
import type { Label } from '../types'

const NO_LABELS: readonly Label[] = []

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
  const { data, isError, isFetching, isSuccess, refetch } = useQuery({
    ...labelsQueryOptions(useLabelsDataAccess()),
    refetchOnMount: 'always',
  })
  return {
    status: data ? 'ready' : isError && !isFetching ? 'error' : 'loading',
    labels: data ?? NO_LABELS,
    isConfirmed: isSuccess && !isFetching,
    onReload: () => void refetch(),
  }
}
