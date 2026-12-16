import { useSyncExternalStore, type RefObject } from 'react'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  Icon,
  useIsPhoneLayout,
} from '@/core/ui'
import { scrollableSides } from '../utils/dropTarget'

type ScrollEdgeHintProps = {
  /** The scrollable board area. */
  areaRef: RefObject<HTMLElement | null>
  /** True while a card is lifted. */
  isDragging: boolean
}

/** Shows on phones during a drag to which sides the board can still scroll. */
export function ScrollEdgeHint({ areaRef, isDragging }: ScrollEdgeHintProps) {
  const isPhone = useIsPhoneLayout()
  return isPhone && isDragging ? <Hints areaRef={areaRef} /> : null
}

const sidesOf = (area: HTMLElement | null) =>
  scrollableSides({
    left: area?.scrollLeft ?? 0,
    clientWidth: area?.clientWidth ?? 0,
    scrollWidth: area?.scrollWidth ?? 0,
  })

function Hints({ areaRef }: Pick<ScrollEdgeHintProps, 'areaRef'>) {
  const subscribe = (onChange: () => void) => {
    const area = areaRef.current
    area?.addEventListener('scroll', onChange)
    return () => area?.removeEventListener('scroll', onChange)
  }
  const canScrollLeft = useSyncExternalStore(
    subscribe,
    () => sidesOf(areaRef.current).left,
  )
  const canScrollRight = useSyncExternalStore(
    subscribe,
    () => sidesOf(areaRef.current).right,
  )
  return (
    <>
      {canScrollLeft && (
        <div
          aria-hidden
          data-testid="scroll-hint-left"
          className="pointer-events-none absolute inset-y-[0] left-[0] flex w-[56px] items-center justify-center bg-linear-to-l from-accent/0 to-accent/18 text-accent"
        >
          <Icon icon={ChevronLeftIcon} />
        </div>
      )}
      {canScrollRight && (
        <div
          aria-hidden
          data-testid="scroll-hint-right"
          className="pointer-events-none absolute inset-y-[0] right-[0] flex w-[56px] items-center justify-center bg-linear-to-r from-accent/0 to-accent/18 text-accent"
        >
          <Icon icon={ChevronRightIcon} />
        </div>
      )}
    </>
  )
}
