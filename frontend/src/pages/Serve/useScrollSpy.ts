// 스크롤 따라 켜기 — 지금 화면 위쪽(붙은 머리 바로 아래)에 걸린 블록의 id
import { useEffect, useState } from 'react'

/**
 * @param ids 블록 id 들(화면 순서) — 요소 id 는 `sv-${id}`
 * @param getOffset 붙은 머리(헤더·칩 줄)의 높이(px, 화면 기준)
 */
export const useScrollSpy = (ids: string[], getOffset: () => number): string | null => {
  const [active, setActive] = useState<string | null>(null)
  const key = ids.join('|')
  useEffect(() => {
    const list = key ? key.split('|') : []
    let raf = 0
    const read = () => {
      raf = 0
      const line = getOffset() + 6
      let cur: string | null = null
      for (const id of list) {
        const el = document.getElementById(`sv-${id}`)
        if (el && el.getBoundingClientRect().top <= line) cur = id
      }
      setActive(cur)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read)
    }
    raf = requestAnimationFrame(read)
    // 실제 스크롤러가 window 가 아니라 body 인 환경이 있어(utils/scrollTo.ts) 캡처로 받는다
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('resize', onScroll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- getOffset 은 ref 를 읽는 함수라 바뀌어도 다시 걸 필요가 없다
  }, [key])
  return active
}
