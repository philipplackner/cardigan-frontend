import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { createInMemoryLabelsDataAccess } from '../testing/createInMemoryLabelsDataAccess'
import { useLabelsDataAccess } from './LabelsDataAccessContext'
import { LabelsDataAccessProvider } from './LabelsDataAccessProvider'

describe('useLabelsDataAccess', () => {
  // tests.md: web-labels-ui C30
  it('throws outside LabelsDataAccessProvider', () => {
    expect(() => renderHook(() => useLabelsDataAccess())).toThrow()
  })

  // tests.md: web-labels-ui C30
  it('returns the data access of the provider', () => {
    const dataAccess = createInMemoryLabelsDataAccess()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <LabelsDataAccessProvider dataAccess={dataAccess}>
        {children}
      </LabelsDataAccessProvider>
    )

    const { result } = renderHook(() => useLabelsDataAccess(), { wrapper })

    expect(result.current).toBe(dataAccess)
  })
})
