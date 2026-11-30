import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { PHONE_MEDIA_QUERY } from './useIsPhoneLayout'

const themeCss = readFileSync(
  fileURLToPath(new URL('./theme/theme.css', import.meta.url)),
  'utf8',
)

describe('PHONE_MEDIA_QUERY', () => {
  // tests.md: web-labels-ui C25
  it('equals the media query of the phone variant in theme.css', () => {
    const match = /@custom-variant\s+phone\s*\{\s*@media\s+([^{]+?)\s*\{/.exec(
      themeCss,
    )

    expect(match?.[1]).toBe(PHONE_MEDIA_QUERY)
  })
})
