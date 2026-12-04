import type { CSSProperties } from 'react'
import type { NaturalSeason } from '../../../../utils/naturalSeason'

// 말씀 뽑기 카드 앞면의 계절 그림 — 언덕 위 예배당과 나무 두 그루가 계절마다 옷을 갈아입는다.
// 같은 자리 · 같은 구도에 색과 하늘, 내리는 것(꽃잎 · 햇살 · 낙엽 · 눈)만 바뀌어 "한 교회의 사계절"로 읽힌다.
// 그림은 카드 아래에만 깔리고 그 위는 말씀 자리다. 가운데(왼쪽 나무 ~ 예배당 사이)는 비워 출처가 내려앉는다
// (draw.css .pv-draw__print 의 아래 여백과 짝). 하늘색 · 글자색은 draw.css .pv-draw__print--계절.

interface SeasonLook {
  hillFar: string
  hillNear: string
  wall: string
  roof: string
  window: string
  cross: string
  trunk: string
  crown: string
  crownLight: string
}

const SEASON_LOOK: Record<NaturalSeason, SeasonLook> = {
  spring: {
    hillFar: '#cfe6c4',
    hillNear: '#b3d8a6',
    wall: '#fffaf3',
    roof: '#d98aa0',
    window: '#f3c58a',
    cross: '#b9728a',
    trunk: '#8a6a58',
    crown: '#f7b8ca',
    crownLight: '#fde0e8',
  },
  summer: {
    hillFar: '#93d1a3',
    hillNear: '#6fbd86',
    wall: '#ffffff',
    roof: '#3f7fb8',
    window: '#ffd98a',
    cross: '#2f6ba0',
    trunk: '#6f5a44',
    crown: '#4fa772',
    crownLight: '#7cc793',
  },
  autumn: {
    hillFar: '#e6bb72',
    hillNear: '#d09a4c',
    wall: '#fff8ea',
    roof: '#a8522c',
    window: '#ffd27a',
    cross: '#8a4324',
    trunk: '#6b4a34',
    crown: '#e2702c',
    crownLight: '#f0bd26',
  },
  winter: {
    hillFar: '#d9e5f5',
    hillNear: '#f4f8fd',
    wall: '#3b4f86',
    roof: '#f4f8fd',
    window: '#ffd98a',
    cross: '#f4f8fd',
    trunk: '#5b647e',
    crown: '#e6eefa',
    crownLight: '#ffffff',
  },
}

/** 하늘에 떠 있는 것 — 봄 아지랑이 햇무리 · 여름 해와 구름 · 가을 낮은 해 · 겨울 달과 별 */
const Sky = ({ season }: { season: NaturalSeason }) => {
  if (season === 'winter')
    return (
      <g>
        {[
          [28, 34, 1.1],
          [62, 18, 0.8],
          [96, 52, 0.9],
          [130, 24, 1.2],
          [158, 70, 0.8],
          [46, 84, 0.9],
          [222, 96, 1],
          [18, 128, 0.8],
          [112, 104, 0.7],
          [232, 22, 0.9],
        ].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#fff" opacity="0.75" />
        ))}
        <circle cx="196" cy="48" r="27" fill="#fdf6dc" opacity="0.1" />
        <circle cx="196" cy="48" r="13" fill="#fdf6dc" opacity="0.95" />
        <circle cx="190.5" cy="44" r="11" fill="#22346a" opacity="0.34" />
      </g>
    )
  if (season === 'summer')
    return (
      <g>
        <circle cx="198" cy="46" r="38" fill="#fff8d8" opacity="0.35" />
        <circle cx="198" cy="46" r="17" fill="#fffbe6" />
        <g fill="#fff" opacity="0.85">
          <ellipse cx="50" cy="74" rx="22" ry="8" />
          <ellipse cx="42" cy="68" rx="11" ry="8" />
          <ellipse cx="58" cy="66" rx="13" ry="10" />
        </g>
      </g>
    )
  if (season === 'autumn')
    return (
      <g>
        <circle cx="196" cy="58" r="40" fill="#ffe2a6" opacity="0.4" />
        <circle cx="196" cy="58" r="19" fill="#ffe9b8" />
      </g>
    )
  return (
    <g>
      <circle cx="198" cy="46" r="44" fill="#fff" opacity="0.4" />
      <circle cx="198" cy="46" r="22" fill="#fff" opacity="0.65" />
    </g>
  )
}

/** 나무 한 그루 — 봄 벚꽃 · 여름 신록 · 가을 단풍 · 겨울 눈 덮인 나무 */
const Tree = ({ x, y, s, look }: { x: number; y: number; s: number; look: SeasonLook }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-1.3" y="-15" width="2.6" height="16" rx="1" fill={look.trunk} />
    <circle cx="-8" cy="-18" r="8" fill={look.crown} />
    <circle cx="8" cy="-18" r="8" fill={look.crown} />
    <circle cx="0" cy="-24" r="11" fill={look.crown} />
    <circle cx="-3.5" cy="-27" r="5.5" fill={look.crownLight} opacity="0.85" />
    <circle cx="6" cy="-19" r="3.4" fill={look.crownLight} opacity="0.7" />
  </g>
)

/** 계절 풍경 — 인화면 맨 아래에 깔린다 */
export const DrawSeasonScene = ({ season }: { season: NaturalSeason }) => {
  const look = SEASON_LOOK[season]
  return (
    <svg className="pv-draw__season" viewBox="0 0 246 352" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <Sky season={season} />
      <path d="M0 300C50 282 100 280 150 292S220 300 246 286V352H0Z" fill={look.hillFar} />
      <Tree x={216} y={291} s={0.92} look={look} />
      {/* 예배당 — 박공지붕 · 종탑 · 십자가 · 불 켜진 창 */}
      <g>
        <rect x="170" y="276" width="22" height="20" fill={look.wall} />
        <path d="M167.5 277.5 181 265.5 194.5 277.5Z" fill={look.roof} />
        <rect x="178.5" y="256" width="5" height="12" fill={look.wall} />
        <path d="M176.8 257 181 249.5 185.2 257Z" fill={look.roof} />
        <path d="M181 249.5V241.5M178.4 244.2h5.2" stroke={look.cross} strokeWidth="1.3" strokeLinecap="round" />
        <path d="M178.5 296v-8a2.5 2.5 0 0 1 5 0v8Z" fill={look.window} />
        <circle cx="181" cy="272.5" r="1.9" fill={look.window} />
        <rect x="172.6" y="281" width="3" height="5" rx="1.5" fill={look.window} />
        <rect x="186.4" y="281" width="3" height="5" rx="1.5" fill={look.window} />
        {season === 'winter' && <circle cx="181" cy="290" r="13" fill="#ffd98a" opacity="0.14" />}
      </g>
      <path d="M0 318C60 296 120 300 170 314S230 326 246 318V352H0Z" fill={look.hillNear} />
      <Tree x={42} y={307} s={0.8} look={look} />
    </svg>
  )
}

// 내리는 것 — x: 출발 %, d: 바람에 밀리는 폭(카드 폭 대비), t: 한 번 내리는 시간 s, w: 첫 등장 s, z: 크기(카드 폭 대비)
const BITS: { x: number; d: number; t: number; w: number; z: number }[] = [
  { x: 12, d: -0.06, t: 7.5, w: 0.2, z: 0.03 },
  { x: 30, d: 0.05, t: 9, w: 1.9, z: 0.022 },
  { x: 47, d: -0.08, t: 8, w: 3.4, z: 0.034 },
  { x: 63, d: 0.04, t: 10, w: 0.9, z: 0.02 },
  { x: 78, d: -0.07, t: 7, w: 4.6, z: 0.03 },
  { x: 90, d: -0.1, t: 9.5, w: 2.6, z: 0.026 },
  { x: 22, d: 0.07, t: 8.5, w: 5.8, z: 0.024 },
  { x: 56, d: -0.05, t: 11, w: 6.6, z: 0.02 },
  { x: 84, d: -0.09, t: 8, w: 7.4, z: 0.032 },
  { x: 38, d: 0.06, t: 10.5, w: 8.2, z: 0.022 },
]

const PETAL = ['#f9c3d3', '#f4adc2', '#fde0e8', '#f7b8ca']
const LEAF = ['#d9542a', '#f0bd26', '#ec8a2a', '#b8402a', '#e8b01c']

const Bit = ({ season, i }: { season: NaturalSeason; i: number }) => {
  if (season === 'spring')
    return (
      <svg viewBox="0 0 20 20">
        <path
          d="M10 4.4 8.4 1.6C4.6 3.2 3.4 10 7 16.2 8.6 18.6 11.4 18.6 13 16.2 16.6 10 15.4 3.2 11.6 1.6Z"
          fill={PETAL[i % PETAL.length]}
        />
      </svg>
    )
  if (season === 'autumn')
    return i % 2 === 0 ? (
      <svg viewBox="0 0 20 20">
        <path d="M10 1C15.4 5 16.2 12 10 17.6 3.8 12 4.6 5 10 1Z" fill={LEAF[i % LEAF.length]} />
        <path d="M10 3.2V19.4" stroke="rgba(90,30,10,.35)" strokeWidth="0.8" strokeLinecap="round" />
      </svg>
    ) : (
      <svg viewBox="0 0 20 20">
        <path
          d="M10 13C6 12.4 1.2 8.6 1.4 4.2 4.4 2.2 7.4 3 9.6 4.8L10 6.4 10.4 4.8C12.6 3 15.6 2.2 18.6 4.2 18.8 8.6 14 12.4 10 13Z"
          fill={LEAF[i % LEAF.length]}
        />
        <path d="M10 12.6V19.4" stroke={LEAF[i % LEAF.length]} strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    )
  // 겨울 눈 · 여름 햇살 알갱이는 동그라미 — 모양은 CSS 가 그린다
  return null
}

/** 카드 안에서 내리는 것 — 봄 꽃잎 · 여름 떠오르는 햇살 알갱이 · 가을 낙엽 · 겨울 눈 */
export const DrawSeasonFall = ({ season }: { season: NaturalSeason }) => (
  <div className={`pv-draw__fall pv-draw__fall--${season}`} aria-hidden="true">
    {BITS.map((b, i) => (
      <span
        key={i}
        className="pv-draw__bit"
        style={
          {
            left: `${b.x}%`,
            '--bd': b.d,
            '--bt': `${b.t}s`,
            '--bw': `${b.w}s`,
            '--bz': b.z,
          } as CSSProperties
        }
      >
        <span className="pv-draw__bit-sway">
          <Bit season={season} i={i} />
        </span>
      </span>
    ))}
  </div>
)
