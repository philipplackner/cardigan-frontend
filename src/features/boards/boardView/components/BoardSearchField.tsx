import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { CloseIcon, IconButton, Input, SearchIcon } from '@/core/ui'

type BoardSearchFieldProps = {
  text: string
  onChange: (text: string) => void
  onClear: () => void
  /** Shows the X also without text, as on phones. */
  isClearAlwaysShown?: boolean
  autoFocus?: boolean
  className?: string
}

/** The text search of the board. Clearing keeps focus in the field. */
export function BoardSearchField({
  text,
  onChange,
  onClear,
  isClearAlwaysShown = false,
  autoFocus,
  className,
}: BoardSearchFieldProps) {
  const { t } = useTranslation('boardView')
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <Input
      ref={inputRef}
      type="text"
      autoComplete="off"
      autoFocus={autoFocus}
      className={className}
      leadingIcon={SearchIcon}
      aria-label={t('search.label')}
      placeholder={t('search.label')}
      value={text}
      onChange={(event) => onChange(event.target.value)}
      trailing={
        (text !== '' || isClearAlwaysShown) && (
          <IconButton
            size="small"
            icon={CloseIcon}
            label={t('search.clear')}
            className="-mr-6"
            onClick={() => {
              onClear()
              inputRef.current?.focus()
            }}
          />
        )
      }
    />
  )
}
