// Interactive "field" backdrop: a drifting constellation of nodes linked by
// thin lines that brighten and lean toward the pointer. Pure canvas-2D so it
// runs offline, costs little, and never touches WebGL (keeping the 3D canvas
// the only GL context on the page). Honors prefers-reduced-motion by painting
// a single calm frame, and pauses itself when the tab is hidden.

import { useEffect, useRef } from 'react'

type Props = {
  /** Base dot/line color (CSS hex). Links fade this over distance. */
  color?: string
  /** Accent color used near the pointer. */
  accent?: string
  /** Rough node count at a 390×844 phone; scales with area. */
  density?: number
  className?: string
}

type Node = { x: number; y: number; vx: number; vy: number }

const reduced = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(v, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function ParticleField({ color = '#2b3340', accent = '#ff5a1f', density = 46, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const [cr, cg, cb] = hexToRgb(color)
    const [ar, ag, ab] = hexToRgb(accent)
    const isReduced = reduced()

    let w = 0
    let h = 0
    let dpr = 1
    let nodes: Node[] = []
    let raf = 0
    let running = true
    const pointer = { x: -9999, y: -9999, active: false }

    const linkDist = 118 // px within which two nodes are connected
    const pullDist = 150 // px within which the pointer tugs nodes

    function seed() {
      const target = Math.max(14, Math.round((density * (w * h)) / (390 * 844)))
      nodes = Array.from({ length: target }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
      }))
    }

    function resize() {
      const rect = canvas!.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      w = Math.max(1, Math.floor(rect.width))
      h = Math.max(1, Math.floor(rect.height))
      canvas!.width = Math.floor(w * dpr)
      canvas!.height = Math.floor(h * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      seed()
    }

    function draw() {
      ctx!.clearRect(0, 0, w, h)

      // Links first (behind the dots).
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          const d2 = dx * dx + dy * dy
          if (d2 > linkDist * linkDist) continue
          const d = Math.sqrt(d2)
          const t = 1 - d / linkDist
          // Brighten links whose midpoint sits near the pointer.
          let glow = 0
          if (pointer.active) {
            const mx = (a.x + b.x) / 2 - pointer.x
            const my = (a.y + b.y) / 2 - pointer.y
            glow = Math.max(0, 1 - Math.sqrt(mx * mx + my * my) / pullDist)
          }
          const r = Math.round(cr + (ar - cr) * glow)
          const g = Math.round(cg + (ag - cg) * glow)
          const bl = Math.round(cb + (ab - cb) * glow)
          ctx!.strokeStyle = `rgba(${r},${g},${bl},${(0.14 + glow * 0.5) * t})`
          ctx!.lineWidth = 0.6 + glow * 0.8
          ctx!.beginPath()
          ctx!.moveTo(a.x, a.y)
          ctx!.lineTo(b.x, b.y)
          ctx!.stroke()
        }
      }

      // Dots.
      for (const n of nodes) {
        let near = 0
        if (pointer.active) {
          const dx = n.x - pointer.x
          const dy = n.y - pointer.y
          near = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / pullDist)
        }
        const r = Math.round(cr + (ar - cr) * near)
        const g = Math.round(cg + (ag - cg) * near)
        const bl = Math.round(cb + (ab - cb) * near)
        ctx!.fillStyle = `rgba(${r},${g},${bl},${0.5 + near * 0.5})`
        ctx!.beginPath()
        ctx!.arc(n.x, n.y, 1.1 + near * 1.6, 0, Math.PI * 2)
        ctx!.fill()
      }
    }

    function step() {
      for (const n of nodes) {
        n.x += n.vx
        n.y += n.vy
        // Gentle pointer attraction.
        if (pointer.active) {
          const dx = pointer.x - n.x
          const dy = pointer.y - n.y
          const d2 = dx * dx + dy * dy
          if (d2 < pullDist * pullDist && d2 > 1) {
            const f = (1 - Math.sqrt(d2) / pullDist) * 0.035
            n.vx += (dx / Math.sqrt(d2)) * f
            n.vy += (dy / Math.sqrt(d2)) * f
          }
        }
        // Damp and wrap.
        n.vx *= 0.98
        n.vy *= 0.98
        // Keep a baseline drift so the field never freezes.
        if (Math.abs(n.vx) < 0.04) n.vx += (Math.random() - 0.5) * 0.05
        if (Math.abs(n.vy) < 0.04) n.vy += (Math.random() - 0.5) * 0.05
        if (n.x < -10) n.x = w + 10
        if (n.x > w + 10) n.x = -10
        if (n.y < -10) n.y = h + 10
        if (n.y > h + 10) n.y = -10
      }
    }

    function loop() {
      if (!running) return
      step()
      draw()
      raf = requestAnimationFrame(loop)
    }

    function onMove(e: PointerEvent) {
      const rect = canvas!.getBoundingClientRect()
      pointer.x = e.clientX - rect.left
      pointer.y = e.clientY - rect.top
      pointer.active = true
    }
    function onLeave() {
      pointer.active = false
      pointer.x = -9999
      pointer.y = -9999
    }
    function onVisibility() {
      if (document.hidden) {
        running = false
        cancelAnimationFrame(raf)
      } else if (!isReduced) {
        running = true
        raf = requestAnimationFrame(loop)
      }
    }

    resize()
    const ro = new ResizeObserver(() => resize())
    ro.observe(canvas)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onMove, { passive: true })
    window.addEventListener('pointerup', onLeave, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)

    if (isReduced) {
      draw() // one calm static frame
    } else {
      raf = requestAnimationFrame(loop)
    }

    return () => {
      running = false
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
      window.removeEventListener('pointerup', onLeave)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [color, accent, density])

  return <canvas ref={canvasRef} aria-hidden className={`h-full w-full ${className}`} />
}
