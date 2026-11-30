import { useEffect, useState } from 'react'

/** 남은 초 — 화면의 카운트다운용(1초마다 다시 그린다) */
export const useCountdown = (secondsLeft: number | undefined, updatedAt: number) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  if (secondsLeft == null) return null
  return Math.max(0, Math.round(secondsLeft - Math.max(0, now - updatedAt) / 1000))
}
