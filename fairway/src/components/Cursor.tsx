import { useEffect, useRef } from 'react'

export function Cursor() {
  const ring = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!fine.matches || reduce.matches) return
    if (window.matchMedia('(max-width: 980px)').matches) return

    const node = ring.current
    if (!node) return
    document.documentElement.classList.add('has-cursor')

    let x = window.innerWidth / 2
    let y = window.innerHeight / 2
    let tx = x
    let ty = y
    let frame = 0
    let hot = false

    const tick = () => {
      x += (tx - x) * 0.18
      y += (ty - y) * 0.18
      node.style.transform = `translate3d(${x}px, ${y}px, 0)`
      if (Math.hypot(tx - x, ty - y) > 0.15) frame = requestAnimationFrame(tick)
      else frame = 0
    }

    const onMove = (event: PointerEvent) => {
      tx = event.clientX
      ty = event.clientY
      const target = event.target
      const next =
        target instanceof Element &&
        Boolean(target.closest('a, button, select, label, .pin, .route-sentence'))
      if (next !== hot) {
        hot = next
        node.classList.toggle('is-hot', hot)
      }
      if (!frame) frame = requestAnimationFrame(tick)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.classList.remove('has-cursor')
    }
  }, [])

  return <div ref={ring} className="cursor-ring" aria-hidden="true" />
}
