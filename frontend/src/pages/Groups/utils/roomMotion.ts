// 기도방 '한 문장 무대' 보조 훅·함수 — 숫자 굴림, 화면 진입 감지, 말씀 머리 구절 자르기
import { useEffect, useState } from 'react'

/** 숫자가 바뀔 때 굴러가며 바뀐다(처음 값은 그대로) */
export const useRoll = (target: number, ms = 650) => {
  const [v, setV] = useState(target)
  useEffect(() => {
    if (v === target) return
    const from = v
    const t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setV(Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])
  return v
}

/** 화면에 들어오면 한 번 true — 형광펜 긋기 트리거 */
export const useInView = () => {
  const [el, setEl] = useState<HTMLElement | null>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [el])
  return [setEl, inView] as const
}

/** 말씀 머리 구절 — 첫 4어절 안에서 '…라/니/고/며/요/다'로 끝나는 곳까지, 없으면 두 어절 */
export const splitVerseHead = (text: string): [string, string] => {
  const words = text.trim().split(/\s+/)
  let cut = -1
  for (let i = 0; i < Math.min(4, words.length); i++) {
    if (/[라니고며요다]$/.test(words[i])) {
      cut = i
      break
    }
  }
  if (cut < 0) cut = Math.min(1, words.length - 1)
  return [words.slice(0, cut + 1).join(' '), words.slice(cut + 1).join(' ')]
}
