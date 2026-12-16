import { createContext } from 'react'
import type { DropTarget } from '../utils/dropTarget'

/** Where the drop line shows. `null` when nothing is dragged or a drop would change nothing. */
export const CardDropContext = createContext<
  (DropTarget & { cardId: string }) | null
>(null)
