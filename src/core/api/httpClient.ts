import { fetchWithAuth } from '@/core/auth/currentSession'
import { createRequests } from './requests'

export {
  apiUrl,
  DEFAULT_TIMEOUT_MS,
  type QueryParams,
  type RequestOptions,
} from './requests'

/** The request functions for feature `api/` modules. They send the access token and refresh it after a 401. */
export const { requestJson, requestVoid } = createRequests(fetchWithAuth)
