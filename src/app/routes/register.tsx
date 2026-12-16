import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

export const Route = createFileRoute('/register')({
  validateSearch: z.object({
    redirect: z.string().optional().catch(undefined),
  }),
  component: () => {
    throw new Error('not implemented')
  },
})
