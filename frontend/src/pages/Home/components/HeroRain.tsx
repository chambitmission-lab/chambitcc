import type { CSSProperties } from 'react'

/* 히어로 비 앰비언트 — 세기별로 세 겹(먼 비·중간·가까운 비)의 빗줄기를 흘린다.
 *
 * 자연스럽게 보이게 하는 장치들:
 *  - 겹마다 길이·굵기·속도·밝기가 달라 깊이가 생긴다(가까울수록 길고 빠르고 밝다)
 *  - 판 전체를 skewX 로 기울여, 빗줄기 선의 각도와 떨어지는 방향이 항상 일치한다
 *  - 자리는 칸마다 흩뜨리고 주기는 가닥마다 달라 반복 무늬가 읽히지 않는다
 *  - 지연이 음수라 화면에 들어온 순간 이미 내리고 있다
 *  - 낙하 거리는 히어로 높이(100%) 기준이라 카드가 자라도 끝까지 떨어진다 */

export type RainIntensity = 'hint' | 'drizzle' | 'rain' | 'thunder'

interface LayerSpec {
  count: number
  /** 빗줄기 길이 px [최소, 최대] */
  length: [number, number]
  /** 한 번 떨어지는 시간 s [최소, 최대] */
  duration: [number, number]
  opacity: [number, number]
  width: number
}

interface IntensitySpec {
  /** 기울기(도) — 음수면 떨어지며 왼쪽으로 흐른다 */
  tilt: number
  layers: LayerSpec[]
  mist: number
  lightning?: boolean
}

const SPECS: Record<RainIntensity, IntensitySpec> = {
  /* 주일 비 힌트 — 진짜 비보다 훨씬 성기고 느리고 옅은 가랑비 몇 가닥 */
  hint: {
    tilt: -4,
    mist: 0,
    layers: [{ count: 6, length: [9, 13], duration: [2.1, 2.9], opacity: [0.14, 0.22], width: 1 }],
  },
  drizzle: {
    tilt: -5,
    mist: 0.6,
    layers: [
      { count: 18, length: [8, 13], duration: [1.5, 2.1], opacity: [0.16, 0.28], width: 1 },
      { count: 7, length: [14, 20], duration: [1.15, 1.45], opacity: [0.26, 0.38], width: 1 },
    ],
  },
  rain: {
    tilt: -9,
    mist: 1,
    layers: [
      { count: 22, length: [10, 16], duration: [1.1, 1.5], opacity: [0.18, 0.3], width: 1 },
      { count: 14, length: [18, 28], duration: [0.78, 1.0], opacity: [0.3, 0.44], width: 1 },
      { count: 6, length: [34, 48], duration: [0.5, 0.66], opacity: [0.34, 0.5], width: 1.5 },
    ],
  },
  thunder: {
    tilt: -14,
    mist: 1.25,
    lightning: true,
    layers: [
      { count: 26, length: [12, 18], duration: [0.9, 1.2], opacity: [0.2, 0.32], width: 1 },
      { count: 18, length: [22, 32], duration: [0.62, 0.8], opacity: [0.32, 0.46], width: 1 },
      { count: 10, length: [40, 56], duration: [0.4, 0.54], opacity: [0.38, 0.54], width: 1.5 },
    ],
  },
}

interface Drop {
  left: string
  length: string
  duration: string
  delay: string
  opacity: number
  width: string
}

/* 시드 고정 난수 — 렌더마다 자리가 바뀌지 않게(리렌더에 빗줄기가 튀지 않게) */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildDrops(spec: IntensitySpec, seed: number): Drop[] {
  const rand = mulberry32(seed)
  const between = ([min, max]: [number, number]) => min + rand() * (max - min)
  const drops: Drop[] = []
  for (const layer of spec.layers) {
    for (let i = 0; i < layer.count; i++) {
      const duration = between(layer.duration)
      drops.push({
        /* 칸을 나눠 뭉침은 막되 칸 안에서는 무작위 — 고른 간격이 보이지 않는다 */
        left: `${(((i + rand()) / layer.count) * 100).toFixed(2)}%`,
        length: `${between(layer.length).toFixed(1)}px`,
        duration: `${duration.toFixed(3)}s`,
        delay: `${(-rand() * duration).toFixed(3)}s`,
        opacity: Number(between(layer.opacity).toFixed(2)),
        width: `${layer.width}px`,
      })
    }
  }
  return drops
}

const DROPS: Record<RainIntensity, Drop[]> = {
  hint: buildDrops(SPECS.hint, 11),
  drizzle: buildDrops(SPECS.drizzle, 23),
  rain: buildDrops(SPECS.rain, 37),
  thunder: buildDrops(SPECS.thunder, 53),
}

export default function HeroRain({ intensity }: { intensity: RainIntensity }) {
  const spec = SPECS[intensity]
  return (
    <div className="meditation-hero-ambient" aria-hidden>
      {/* 젖은 공기 — 사진 위쪽에 아주 옅은 푸른 안개 */}
      {spec.mist > 0 && (
        <div className="meditation-rain-mist" style={{ '--mist': spec.mist } as CSSProperties} />
      )}
      {spec.lightning && <div className="meditation-rain-lightning" />}
      <div
        className="meditation-rain-layer"
        style={{ '--rain-tilt': `${spec.tilt}deg` } as CSSProperties}
      >
        {DROPS[intensity].map((d, i) => (
          <span
            key={i}
            className="meditation-rain-drop"
            style={{
              left: d.left,
              width: d.width,
              opacity: d.opacity,
              '--drop-length': d.length,
              '--fall-duration': d.duration,
              '--fall-delay': d.delay,
            } as CSSProperties}
          />
        ))}
      </div>
    </div>
  )
}
