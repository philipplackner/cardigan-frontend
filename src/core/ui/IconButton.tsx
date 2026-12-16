import { cva } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from './cn'
import { Icon, type IconComponent } from './Icon'

const iconButtonVariants = cva(
  'relative inline-flex shrink-0 items-center justify-center rounded-6 text-text-muted outline-none transition-colors enabled:hover:bg-background-hover focus-visible:shadow-focus-accent disabled:opacity-45',
  {
    variants: {
      variant: {
        ghost: '',
        boxed: 'border border-border-strong bg-background-surface shadow-small',
      },
      isSelected: {
        true: 'bg-background-hover text-text-primary',
        false: '',
      },
      size: {
        small: 'size-icon-button-small',
        medium: 'size-icon-button-medium',
        large: 'size-icon-button-large',
      },
    },
    defaultVariants: { isSelected: false },
  },
)

const badgeVariants = cva(
  'absolute flex min-w-14 items-center justify-center rounded-7 bg-accent px-3 type-mono-9.5-semibold-147 text-text-on-accent',
  {
    variants: {
      variant: { ghost: 'top-3 right-3', boxed: 'top-2 right-2' },
      size: { small: '', medium: '', large: '' },
    },
    compoundVariants: [
      { variant: 'ghost', size: 'small', className: '-top-3 -right-3' },
      { variant: 'boxed', size: 'small', className: '-top-4 -right-4' },
    ],
  },
)

type IconButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
  icon: IconComponent
  /** Accessible name, announced by screen readers. Required because the button has no visible text. */
  label: string
  variant?: 'ghost' | 'boxed'
  isSelected?: boolean
  size?: 'small' | 'medium' | 'large'
  /** Number in an accent badge in the top right corner. Not part of the accessible name. */
  badge?: number
}

export function IconButton({
  icon,
  label,
  variant = 'ghost',
  isSelected,
  size = 'medium',
  badge,
  className,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        iconButtonVariants({ variant, isSelected, size }),
        className,
      )}
      {...props}
    >
      <Icon icon={icon} size={size === 'large' ? 19 : 16} />
      {badge !== undefined && (
        <span aria-hidden className={cn(badgeVariants({ variant, size }))}>
          {badge}
        </span>
      )}
    </button>
  )
}
