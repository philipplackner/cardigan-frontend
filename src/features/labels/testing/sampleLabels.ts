import type { Label } from '../types'

/** The seven labels from the Figma Labels frames, in list order. */
export const sampleLabels: readonly Label[] = [
  { id: '00000000-0000-4000-8000-00000000a001', name: 'api', color: 'blue' },
  { id: '00000000-0000-4000-8000-00000000a002', name: 'bug', color: 'red' },
  { id: '00000000-0000-4000-8000-00000000a003', name: 'design', color: 'pink' },
  { id: '00000000-0000-4000-8000-00000000a004', name: 'docs', color: 'slate' },
  { id: '00000000-0000-4000-8000-00000000a005', name: 'infra', color: 'amber' },
  {
    id: '00000000-0000-4000-8000-00000000a006',
    name: 'mobile',
    color: 'violet',
  },
  { id: '00000000-0000-4000-8000-00000000a007', name: 'web', color: 'teal' },
]
