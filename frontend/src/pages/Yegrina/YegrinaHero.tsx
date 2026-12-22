// 예그리나 머리 — 최근 사진이 천천히 다가오며 갈아 끼워진다 (Single Responsibility: 첫인상)
import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '../../utils/prefersReducedMotion'

const HOLD_MS = 7000

interface YegrinaHeroProps {
  /** 최근 이야기의 대표 사진들 */
  photos: string[]
  ko: boolean
  summary: string | null
}

const YegrinaHero = ({ photos, ko, summary }: YegrinaHeroProps) => {
  const [turn, setTurn] = useState(0)
  const count = photos.length
  const index = count > 0 ? turn % count : 0

  useEffect(() => {
    if (count < 2 || prefersReducedMotion()) return
    const id = window.setInterval(() => {
      if (!document.hidden) setTurn((v) => v + 1)
    }, HOLD_MS)
    return () => window.clearInterval(id)
  }, [count])

  return (
    <header className="ygr-hero">
      <div className="ygr-hero-photos" aria-hidden="true">
        {photos.map((url, i) => {
          // 지금 사진과 앞뒤 한 장만 싣는다 — 물러나는 사진이 흐려지는 동안 남아 있어야 한다
          const near = i === index || i === (index + 1) % count || i === (index + count - 1) % count
          return near ? (
            <img key={url} src={url} alt="" decoding="async" className={i === index ? 'is-on' : ''} />
          ) : null
        })}
      </div>
      <div className="ygr-hero-text">
        <p className="ygr-hero-eyebrow">{ko ? '원로목사 김윤하의 사진 일기' : "Our pastor emeritus's photo diary"}</p>
        <h1>{ko ? '예그리나' : 'Yegrina'}</h1>
        <p className="ygr-hero-motto">{ko ? '예수님을 그리워하는 나' : 'One who longs for Jesus'}</p>
        {summary && <p className="ygr-hero-summary">{summary}</p>}
      </div>
    </header>
  )
}

export default YegrinaHero
