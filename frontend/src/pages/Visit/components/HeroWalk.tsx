import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { StoreIcon, SubwayIcon } from '../icons'
import { markMeteorStart } from './meteorSignal'

/**
 * 히어로 걷는 길(PC 만) — 길찾기 버튼 옆 역에서 내려와 바닥을 따라 골목을 지나 1층 입구로 옆에서 들어간다.
 * 점선 대신 발자국: 왼발·오른발이 길 양옆으로 번갈아 찍히고, 진입 때 역부터 한 걸음씩 나타난 뒤 멈춘다.
 *
 * 좌표는 무대 %(글씨 크기로 무대 비율이 달라져도 칩의 % 와 어긋나지 않게). 발자국 간격·방향은 실제 px 로 계산해야
 * 늘어나지 않으므로 무대 크기를 재서 곡선을 px 로 펼친 뒤 일정 보폭으로 찍는다.
 * 역(19,64) · 골목(42,88) · 시간(58.8,90.6) · 입구(71.5,94) — desktop.css 의 % 와 짝.
 */
type Pt = readonly [number, number]
const WALK_SEGMENTS: readonly (readonly [Pt, Pt, Pt, Pt])[] = [
  [[19, 64], [27, 64], [31, 88], [42, 88]],
  [[42, 88], [55, 88], [64, 93], [71.5, 94]],
]

/* 전면 풍경 사진(themeAssets visitSceneFor)일 때 — 출입문 자리(goal, 무대 %)가 사진마다 달라
 * 둘째 구간(골목→입구)을 goal 로 다시 긋는다. 골목을 수평으로 떠나 입구에 수평으로 닿는 같은 모양. */
const sceneSegments = ([gx, gy]: Pt): typeof WALK_SEGMENTS => {
  const [ax, ay] = WALK_SEGMENTS[0][3]
  const span = gx - ax
  return [WALK_SEGMENTS[0], [[ax, ay], [ax + span * 0.37, ay], [gx - span * 0.3, gy], [gx, gy]]]
}

const STRIDE = 34        // 한 걸음(px)
const SIDE = 6           // 길 중심에서 발까지(px)
const SKIP_START = 26    // 역 배지 아래는 비운다
const SKIP_END = 20      // 도착 점 바로 앞에서 멈춘다
const DRAW_DELAY = 0.3   // s — 칩 등장 순서(desktop.css)와 맞춘 시작·길이
const DRAW_DURATION = 1.6

const bezier = ([p0, p1, p2, p3]: readonly [Pt, Pt, Pt, Pt], t: number, w: number, h: number) => {
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t
  return [
    ((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0]) * w) / 100,
    ((a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]) * h) / 100,
  ] as const
}

type Step = { x: number; y: number; angle: number; left: boolean; delay: number }

const layoutSteps = (w: number, h: number, segments: typeof WALK_SEGMENTS): Step[] => {
  if (!w || !h) return []
  // 곡선을 잘게 펼쳐 누적 길이를 잰다
  const pts: (readonly [number, number])[] = []
  for (const seg of segments) {
    for (let i = pts.length ? 1 : 0; i <= 120; i++) pts.push(bezier(seg, i / 120, w, h))
  }
  const acc = [0]
  for (let i = 1; i < pts.length; i++) {
    acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  }
  const total = acc[acc.length - 1]

  const steps: Step[] = []
  let j = 1
  for (let s = SKIP_START, n = 0; s <= total - SKIP_END; s += STRIDE, n++) {
    while (j < acc.length - 1 && acc[j] < s) j++
    const [x0, y0] = pts[j - 1]
    const [x1, y1] = pts[j]
    const k = (s - acc[j - 1]) / (acc[j] - acc[j - 1] || 1)
    const dx = x1 - x0
    const dy = y1 - y0
    const len = Math.hypot(dx, dy) || 1
    const left = n % 2 === 0
    // 진행 방향의 왼쪽 법선 = (dy, -dx)
    const off = left ? SIDE : -SIDE
    steps.push({
      x: ((x0 + dx * k + (dy / len) * off) / w) * 100,
      y: ((y0 + dy * k - (dx / len) * off) / h) * 100,
      angle: (Math.atan2(dy, dx) * 180) / Math.PI + 90, // 발자국 그림은 위쪽(발끝)을 향한다
      left,
      delay: DRAW_DELAY + (s / total) * DRAW_DURATION,
    })
  }
  return steps
}

/** 성경 시대 가죽 샌들 자국 — 발 모양 납작 밑창(옅게 채움+테두리) + 큰 발가락 고리 + 발등을 X 자로 엮은 끈 2단 + 뒤꿈치 끈.
 *  오른발 기준(큰 발가락 고리가 왼쪽), 왼발은 좌우 반전.
 *  타원 두 개("콩 같다") → 맨발 → 운동화 → "예수님 시절 샌들" 요청으로 이 모양. 조리(엄지 끈 V자)는 현대 슬리퍼로 읽혀 뺐다 */
const SOLE =
  'M9.5 1.2C13.8 1.2 16.8 4 17.2 8.5 17.6 12.5 16.4 16 15.8 19.5 15.2 23 16 27 15.8 31 15.6 35.5 13.2 38.6 10 38.6 6.8 38.6 4.6 35.8 4.6 31.5 4.6 27.5 5.6 24.5 5.2 21 4.8 17.5 2.6 14 2.8 9.2 3 4.4 5.6 1.2 9.5 1.2Z'
const STRAPS = 'M3.4 12.6L16.3 20.4M16.8 12.6L5.5 20.4M5.5 21.6L15.6 28.4M15.6 21.6L5 28.4M5 32L15.6 32'

const Footprint = () => (
  <svg viewBox="2 0 17 39.6" width="12" height="28">
    <path d={SOLE} fill="currentColor" fillOpacity="0.3" />
    <g fill="none" stroke="currentColor" strokeLinecap="round">
      <path d={SOLE} strokeWidth="1.1" />
      <ellipse cx="6.6" cy="5.6" rx="1.9" ry="2.3" strokeWidth="1.1" />
      <path d={STRAPS} strokeWidth="1.25" />
    </g>
  </svg>
)

/** 눈 발자국(겨울 풍경) — 눈밭에 찍힌 겨울 신발 자국: 앞꿈치 판 + 뒤꿈치 판, 그 안에 눌린 밑창 홈(∧ 무늬).
 *  판은 currentColor(다크=눈빛 흰색 / 라이트=눈 그늘 파랑), 홈은 --walk-groove(desktop.css). 샌들 자국과 같은 12×28 자리 */
const SNOW_FORE =
  'M10.5 1.4C14.6 1.4 17.2 4.9 17.2 10 17.2 14.8 15.8 19.4 14.8 23.2L6.2 23.2C5.2 19.4 3.8 14.8 3.8 10 3.8 4.9 6.4 1.4 10.5 1.4Z'
const SNOW_HEEL =
  'M6.3 26.6L14.7 26.6C15.4 30 15.6 33 15 35.4 14.4 37.9 12.6 39 10.5 39 8.4 39 6.6 37.9 6 35.4 5.4 33 5.6 30 6.3 26.6Z'
const SNOW_GROOVES = 'M6 8L10.5 6L15 8M5.4 12.4L10.5 10.4L15.6 12.4M5.8 16.8L10.5 14.8L15.2 16.8M6.6 21L10.5 19.2L14.4 21M7 30.6L10.5 29.2L14 30.6M6.8 34.6L10.5 33.2L14.2 34.6'

const SnowPrint = () => (
  <svg viewBox="2 0 17 39.6" width="12" height="28">
    <path d={SNOW_FORE} fill="currentColor" />
    <path d={SNOW_HEEL} fill="currentColor" />
    <path className="visit-hero-walk-groove" d={SNOW_GROOVES} fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* 별똥별(다크 전용, desktop.css .visit-hero-meteor) — 왼쪽 위 하늘에서 출입문(goal)으로 떨어져 터진다.
 * 출발점은 무대 %: 제목·부제·칩 위를 가로지르지 않도록 제목 오른쪽 위 하늘에서 시작한다.
 * 1판 직선 0.9s "너무 일직선(빠름)" → 2판 곡선+부스러기 불씨 3개는 "여러 개 나와 어색·곡선 이상" →
 * 3판: 직선 하나로 되돌리고 느리게(2.2s) 가속하며 꼬리가 자라는 것만 남긴다. 선은 도착 점(0,0) 기준 px */
const METEOR_FROM: Pt = [16, -4]
const DEFAULT_GOAL: Pt = [71.5, 94]

/* 모바일(7:5 카드, 2026-11-14) — 발자국 길 없이 별똥별만. 같은 사진을 86% 지점에 맞춰 cover 로 깔므로(desktop.css
 * max-width:1023px .has-scene) PC 무대 % 출입문을 사진 좌표로 되돌렸다가 모바일 무대 % 로 다시 옮긴다.
 * 출발점은 제목 오른쪽 위 하늘 — 좁은 카드라 글자 뒤(.visit-hero-body z-index 1)를 스치며 떨어진다 */
const MOBILE_QUERY = '(max-width: 1023px)'
const METEOR_FROM_MOBILE: Pt = [34, -6]
const PC_STAGE = 13 / 5
const MOBILE_STAGE_X = 0.86
const mobileGoal = ([gx, gy]: Pt, aspect: number, w: number, h: number): Pt => {
  // PC: 사진 높이 = 무대 높이(사진이 더 넓다), 오른쪽 정렬 → 사진 가로 비율 fx
  const fx = ((gx / 100) * PC_STAGE - PC_STAGE + aspect) / aspect
  // 모바일: 사진 높이 = 카드 높이, 가로 위치 = (카드 폭 - 사진 폭) × 86%
  const imgW = aspect * h
  const x = (w - imgW) * MOBILE_STAGE_X + fx * imgW
  return [(x / w) * 100, gy]
}
/* 불티 — 땅에 부딪혀 솟았다가 곧장 떨어진다. 2026-11-15 3판: 실제 포물선(중력 G).
 * 1판 반원 직선은 "공중에서 멈춤", 2판 부채꼴 26개는 "어색하게 퍼짐"(각도가 고르고 모두 같은 순간 꼭짓점) →
 * 각도는 위쪽에 몰리게(두 난수 평균), 세기·크기는 제각각, 불티마다 체공 시간을 물리로 계산한다.
 * 떨어지는 거리 = 솟은 높이 × SPARK_DROP 로 두면 꼭짓점 시점 비율이 모두 같아(약 46%) 키프레임 하나로 정확한 포물선이 된다.
 * dx·up px, t 체공 s, d 지연 s, size px. 값은 결정적 난수라 새로고침해도 같은 모양 */
const SPARK_COUNT = 22
const SPARK_G = 1100   // px/s²
const SPARK_DROP = 0.4
const rand = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453
  return x - Math.floor(x)
}
const SPARKS: readonly { dx: number; up: number; t: number; d: number; size: number }[] = Array.from({ length: SPARK_COUNT }, (_, i) => {
  const spread = (rand(i + 1) + rand(i + 31)) / 2 - 0.5   // -0.5~0.5, 가운데(수직)에 몰림
  const a = ((-90 + spread * 150) * Math.PI) / 180
  const v = 260 + rand(i + 7) ** 0.8 * 360   // 초속 260~620px
  const vy = -Math.sin(a) * v
  const vx = Math.cos(a) * v
  const up = (vy * vy) / (2 * SPARK_G)
  const t = vy / SPARK_G + Math.sqrt((2 * up * (1 + SPARK_DROP)) / SPARK_G)
  const r1 = (n: number) => Math.round(n * 10) / 10
  return {
    dx: r1(vx * t),
    up: r1(up),
    t: Math.round(t * 1000) / 1000,
    d: Math.round(rand(i + 21) * 60) / 1000,
    size: r1(1.8 + rand(i + 41) * 1.8),
  }
})

const meteorPath = (w: number, h: number, [gx, gy]: Pt, from: Pt) => {
  const dx = ((gx - from[0]) * w) / 100
  const dy = ((gy - from[1]) * h) / 100
  const r = (n: number) => Math.round(n * 10) / 10
  const sx = r(-dx)
  const sy = r(-dy)
  return { d: `M${sx} ${sy}L0 0`, sx, sy }
}

type HeroWalkProps = {
  /** 겨울 풍경 — 샌들 자국 대신 눈 발자국 */
  snow?: boolean
  /** 전면 풍경 사진 위일 때 출입문 자리(무대 %) — 도착점·시간 알약 자리가 달라진다 */
  goal?: Pt
  /** 풍경 사진 가로/세로 — 모바일에서 출입문 자리를 다시 계산(별똥별) */
  sceneAspect?: number
  station?: string
  line?: string
  alley?: string
  time?: string
}

const HeroWalk = ({ goal, sceneAspect, snow = false, station, line, alley, time }: HeroWalkProps) => {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 })

  // 모바일 라이트는 display:none 이라 0 → 아무것도 만들지 않는다. 모바일 다크는 별똥별만 쓴다
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize((prev) =>
        Math.abs(prev.w - width) < 1 && Math.abs(prev.h - height) < 1 ? prev : { w: width, h: height },
      )
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // 폭이 바뀌면(ResizeObserver) 크기도 바뀌므로 그때 함께 다시 읽는다
  const mobile = size.w > 0 && typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches

  const steps = useMemo(
    () => (mobile ? [] : layoutSteps(size.w, size.h, goal ? sceneSegments(goal) : WALK_SEGMENTS)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- goal 은 좌표 두 개로 비교
    [mobile, size.w, size.h, goal?.[0], goal?.[1]],
  )

  const meteorId = `meteor-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  // 모바일은 풍경 사진(goal·aspect)이 있을 때만 — 옛 컷아웃 구도엔 문 자리를 모른다
  const meteorGoal: Pt | null =
    !size.w || !size.h
      ? null
      : mobile
        ? goal && sceneAspect
          ? mobileGoal(goal, sceneAspect, size.w, size.h)
          : null
        : (goal ?? DEFAULT_GOAL)
  const meteor = meteorGoal ? meteorPath(size.w, size.h, meteorGoal, mobile ? METEOR_FROM_MOBILE : METEOR_FROM) : null

  return (
    <div ref={ref} className={`visit-hero-walk${goal ? ' is-scene' : ''}`} aria-hidden="true">
      {steps.map((s, i) => (
        <span
          key={i}
          className={`visit-hero-walk-step${s.left ? ' is-left' : ''}${snow ? ' is-snow' : ''}`}
          style={
            {
              left: `${s.x}%`,
              top: `${s.y}%`,
              '--step-angle': `${s.angle}deg`,
              animationDelay: `${s.delay}s`,
            } as CSSProperties
          }
        >
          {snow ? <SnowPrint /> : <Footprint />}
        </span>
      ))}
      {station && (
        <span className="visit-hero-walk-station">
          <span className="visit-hero-walk-line">{line ?? <SubwayIcon size={12} strokeWidth={2.4} />}</span>
          <span className="visit-hero-walk-label">{station}</span>
        </span>
      )}
      {alley && (
        <span className="visit-hero-walk-stop">
          <span className="visit-hero-walk-label">{alley}</span>
          <span className="visit-hero-walk-stop-dot">
            <StoreIcon size={13} strokeWidth={2.2} />
          </span>
        </span>
      )}
      {time && (
        <span className="visit-hero-walk-time">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="13" cy="4" r="2" />
            <path d="M9 21l2.5-6.5L14 17v4" />
            <path d="M7 12l3-4.5 4 1.5 2.5 3.5" />
            <path d="M11.5 14.5L10 8" />
          </svg>
          {time}
        </span>
      )}
      <span
        className="visit-hero-walk-goal"
        style={goal ? { left: `${goal[0]}%`, top: `${goal[1]}%` } : undefined}
      />
      {meteor && meteorGoal && (
        <span
          className="visit-hero-meteor"
          style={
            {
              left: `${meteorGoal[0]}%`,
              top: `${meteorGoal[1]}%`,
              '--meteor-path': `path('${meteor.d}')`,
            } as CSSProperties
          }
        >
          {/* 지나간 자리에 잠깐 남는 빛줄기(유성 흔적) — 머리를 따라 그려지고 천천히 스러진다 */}
          <svg className="visit-hero-meteor-train" width="1" height="1">
            <defs>
              <linearGradient id={meteorId} gradientUnits="userSpaceOnUse" x1={meteor.sx} y1={meteor.sy} x2="0" y2="0">
                <stop offset="0" stopColor="#d9b877" stopOpacity="0" />
                <stop offset="0.55" stopColor="#d9b877" stopOpacity="0.25" />
                <stop offset="1" stopColor="#fff1cc" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            <path d={meteor.d} pathLength={1} fill="none" stroke={`url(#${meteorId})`} strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          {/* 실제로 떨어지기 시작하면(다크에서만 보임) 성탄 트리에 알린다 — 충돌 순간 트리에 지지직 불이 들어온다 */}
          <span
            className="visit-hero-meteor-head"
            onAnimationStart={(e) => {
              if (e.animationName === 'visit-meteor-fall') markMeteorStart()
            }}
          />
          <span className="visit-hero-meteor-flash" />
          <span className="visit-hero-meteor-ring" />
          {SPARKS.map(({ dx, up, t, d, size }, i) => (
            <span
              key={i}
              className="visit-hero-meteor-spark"
              style={
                {
                  '--spark-dx': `${dx}px`,
                  '--spark-up': `${-up}px`,
                  '--spark-land': `${up * SPARK_DROP}px`,
                  '--spark-t': `${t}s`,
                  '--spark-d': `${d}s`,
                  '--spark-size': `${size}px`,
                } as CSSProperties
              }
            >
              <span className="visit-hero-meteor-spark-dot" />
            </span>
          ))}
        </span>
      )}
    </div>
  )
}

export default HeroWalk
