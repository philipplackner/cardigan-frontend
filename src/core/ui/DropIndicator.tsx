import type { ComponentProps } from 'react'
import { cn } from './cn'

type DropIndicatorProps = Omit<ComponentProps<'span'>, 'children'>

/** Shows where a dragged card will land. */
export function DropIndicator({ className, ...props }: DropIndicatorProps) {
  return (
    <span
      aria-hidden
      className={cn('relative block h-3 w-full rounded-2 bg-accent', className)}
      {...props}
    >
      <span className="absolute -top-3 -left-4 size-9 rounded-full bg-accent" />
    </span>
  )
}
