import { describe, expectTypeOf, it } from 'vitest'
import type {
  CreateLabelRequest,
  LabelDto,
} from '@/core/api/generated/types.gen'

describe('generated enum types', () => {
  // tests.md: web-api-client C38
  it('types a response enum as string', () => {
    expectTypeOf<LabelDto['color']>().toEqualTypeOf<string>()
  })

  // tests.md: web-api-client C38
  it('keeps a request enum limited to its documented values', () => {
    // @ts-expect-error ultraviolet is not a documented label color
    const color: CreateLabelRequest['color'] = 'ultraviolet'
    void color
  })
})
