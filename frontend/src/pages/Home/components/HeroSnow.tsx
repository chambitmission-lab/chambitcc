import { useRef } from 'react'
import LetterSeasonFx from '../../Ministry/LetterSeasonFx'

/* 히어로 눈 앰비언트 — 실황이 눈일 때만. /worship 사진과 같은 캔버스 눈(LetterSeasonFx)이다:
 * 깊이별 가루·솜뭉치·육각 결정이 천천히 바뀌는 바람에 휘날리고, 일부는 본문 패널
 * 윗가장자리에 내려앉아 녹는다. 동작 줄이기 설정이면 LetterSeasonFx 가 그리지 않는다. */

/* /worship 겨울과 같은 양 — PC 26송이·모바일 13송이 */
const SNOW_AMOUNT = 0.4

export default function HeroSnow() {
  const boxRef = useRef<HTMLDivElement>(null)
  const groundRef = useRef<HTMLSpanElement>(null)
  return (
    <div ref={boxRef} className="meditation-hero-ambient is-snow" aria-hidden>
      <LetterSeasonFx season="winter" boxRef={boxRef} targetRef={groundRef} amount={SNOW_AMOUNT} />
      <span ref={groundRef} className="meditation-snow-ground" />
    </div>
  )
}
