import type { CardDetailPlace } from '../components/CardDetailRoot'
import type { CardDetail, CardLabel } from '../types'

/** The ID of "Cardigan v1", the board the Figma frames show. */
export const sampleBoardId = '00000000-0000-4000-8000-000000000001'

const label = (id: number, name: string, color: CardLabel['color']) => ({
  id: `30000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
  name,
  color,
})

/** Labels the card detail tests use. `api` and `mobile` are on the sample card. */
export const sampleCardLabels = {
  api: label(1, 'api', 'blue'),
  web: label(3, 'web', 'teal'),
  mobile: label(4, 'mobile', 'violet'),
  bug: label(6, 'bug', 'red'),
} satisfies Record<string, CardLabel>

/** CRD-109 from the Figma Card detail frames. */
export const sampleCard: CardDetail = {
  id: '40000000-0000-4000-8000-000000000109',
  number: 109,
  title: 'Single-flight token refresh in the Ktor client',
  description:
    'When several requests get a 401 at the same time, only one refresh call should run. The others wait and retry with the new token.',
  labels: [sampleCardLabels.api, sampleCardLabels.mobile],
  createdAt: new Date('2026-10-12T12:03:00Z'),
  updatedAt: new Date('2026-11-30T10:20:00Z'),
}

/** Where CRD-109 is: column "In progress" of "Cardigan v1". */
export const samplePlace: CardDetailPlace = {
  boardKey: 'CRD',
  boardName: 'Cardigan v1',
  columnName: 'In progress',
}
