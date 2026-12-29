import { useEffect, useRef, useState } from 'react'

export function LiveFigure({
  value,
  format,
}: {
  value: number
  format: (value: number) => string
}) {
  const [shown, setShown] = useState(value)
  const shownRef = useRef(value)
  const primed = useRef(false)
  const reduce =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (reduce) {
      shownRef.current = value
      return
    }
    if (!primed.current) {
      primed.current = true
      shownRef.current = value
      return
    }
    const from = shownRef.current
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 260)
      const eased = 1 - (1 - t) ** 3
      const next = from + (value - from) * eased
      shownRef.current = next
      setShown(next)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [reduce, value])

  return <span className="num">{format(reduce ? value : shown)}</span>
}
