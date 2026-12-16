import { useEffect, type RefObject } from 'react'
import { autoScrollSpeed } from '../utils/dropTarget'

const FRAME_MS = 1000 / 60
const MAX_FRAMES_AFTER_PAUSE = 3

/** Scrolls the board area while a pointer drag runs and the pointer is near or past an edge. */
export function useAutoScroll({
  areaRef,
  isActive,
}: {
  areaRef: RefObject<HTMLElement | null>
  isActive: boolean
}): void {
  useEffect(() => {
    if (!isActive) return
    let pointer: { x: number; y: number } | null = null
    let lastTime: number | null = null
    // Browsers round scroll positions, so slow scrolling would stand still without the rest.
    const rest = { x: 0, y: 0 }

    const follow = ({ clientX, clientY }: MouseEvent | Touch) => {
      pointer = { x: clientX, y: clientY }
    }
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (touch) follow(touch)
    }
    const scroll = (time: number) => {
      const frames = Math.min(
        (time - (lastTime ?? time)) / FRAME_MS,
        MAX_FRAMES_AFTER_PAUSE,
      )
      lastTime = time
      const area = areaRef.current
      if (area && pointer) {
        const rect = area.getBoundingClientRect()
        rest.x += frames * autoScrollSpeed(pointer.x, rect.left, rect.right)
        rest.y += frames * autoScrollSpeed(pointer.y, rect.top, rect.bottom)
        const step = { left: Math.trunc(rest.x), top: Math.trunc(rest.y) }
        rest.x -= step.left
        rest.y -= step.top
        area.scrollLeft += step.left
        area.scrollTop += step.top
      }
      frame = requestAnimationFrame(scroll)
    }

    let frame = requestAnimationFrame(scroll)
    window.addEventListener('mousemove', follow)
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('mousemove', follow)
      window.removeEventListener('touchmove', onTouchMove)
    }
  }, [areaRef, isActive])
}
