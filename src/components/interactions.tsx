// Small, dependency-free interaction primitives for a high-polish feel:
// a scroll-progress bar and a "magnetic" spring effect for buttons. Both are
// inert under prefers-reduced-motion and on coarse (touch) pointers where a
// hover-follow makes no sense.

import { useEffect, useRef, useState, type ReactNode } from 'react'

function reduced() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}
function finePointer() {
  try {
    return window.matchMedia('(pointer: fine)').matches
  } catch {
    return false
  }
}

/** A thin accent bar pinned to the top that fills as the page scrolls. */
export function ScrollProgress() {
  const [p, setP] = useState(0)
  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const doc = document.documentElement
        const max = doc.scrollHeight - doc.clientHeight
        setP(max > 0 ? Math.min(1, Math.max(0, doc.scrollTop / max)) : 0)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 h-0.5" aria-hidden>
      <div
        className="h-full origin-left bg-gradient-to-r from-accent via-accent to-check transition-transform duration-150 ease-out"
        style={{ transform: `scaleX(${p})` }}
      />
    </div>
  )
}

/**
 * Wraps content and makes it drift toward the pointer, settling back with a
 * spring when the pointer leaves. Pure transform, so clicks still land.
 */
export function Magnetic({ children, strength = 0.35, className = '' }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const active = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el || reduced() || !finePointer()) return
    const parent = el.parentElement
    if (!parent) return

    function onMove(e: PointerEvent) {
      const r = parent!.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      el!.style.transition = 'transform 80ms linear'
      el!.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`
      active.current = true
    }
    function onLeave() {
      if (!active.current) return
      active.current = false
      el!.style.transition = 'transform 420ms cubic-bezier(0.22, 1.4, 0.4, 1)'
      el!.style.transform = 'translate(0px, 0px)'
    }
    parent.addEventListener('pointermove', onMove)
    parent.addEventListener('pointerleave', onLeave)
    return () => {
      parent.removeEventListener('pointermove', onMove)
      parent.removeEventListener('pointerleave', onLeave)
    }
  }, [strength])

  return (
    <span ref={ref} className={`inline-block will-change-transform ${className}`}>
      {children}
    </span>
  )
}
