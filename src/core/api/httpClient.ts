import { createRequests } from './requests'

export {
  apiUrl,
  DEFAULT_TIMEOUT_MS,
  type QueryParams,
  type RequestOptions,
} from './requests'

/** The request functions for feature `api/` modules. */
export const { requestJson, requestVoid } = createRequests((url, init) =>
  fetch(url, init),
)
