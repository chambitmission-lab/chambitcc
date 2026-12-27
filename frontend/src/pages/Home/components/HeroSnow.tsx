import { useRef } from 'react'
import LetterSeasonFx from '../../Ministry/LetterSeasonFx'
import type { SnowLevel } from '../../../hooks/useWeather'

/* 히어로 눈 앰비언트 — 실황이 눈일 때만. /worship 사진과 같은 캔버스 눈(LetterSeasonFx)이다:
 * 깊이별 가루·솜뭉치·육각 결정이 천천히 바뀌는 바람에 휘날리고, 일부는 본문 패널
 * 윗가장자리에 내려앉아 녹는다. 동작 줄이기 설정이면 LetterSeasonFx 가 그리지 않는다. */

/* 눈 세기별 양·송이 크기 — 실제로 내리는 만큼 내린다(비가 가랑비·비·뇌우로 갈리는 것과 같은 뜻).
 * 양 1 = PC 64송이·모바일 32송이. 약한 눈은 /worship 겨울과 같은 양(PC 26·모바일 13),
 * 함박눈은 화면 가득 쏟아진다(PC 224·모바일 112). 세기는 송이 크기가 아니라 양으로 말한다 —
 * 송이는 건물 사진 비율에 맞게 오히려 조금 잘게(굵으면 눈이 아니라 장식처럼 보인다). */
const SNOW_SPECS: Record<SnowLevel, { amount: number; sizeScale: number }> = {
  light: { amount: 0.4, sizeScale: 0.9 },
  normal: { amount: 1.2, sizeScale: 0.8 },
  heavy: { amount: 3.5, sizeScale: 0.75 },
}

export default function HeroSnow({ level = 'normal' }: { level?: SnowLevel }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const groundRef = useRef<HTMLSpanElement>(null)
  const spec = SNOW_SPECS[level]
  return (
    <div ref={boxRef} className="meditation-hero-ambient is-snow" aria-hidden>
      <LetterSeasonFx
        season="winter"
        boxRef={boxRef}
        targetRef={groundRef}
        amount={spec.amount}
        sizeScale={spec.sizeScale}
      />
      <span ref={groundRef} className="meditation-snow-ground" />
    </div>
  )
}
