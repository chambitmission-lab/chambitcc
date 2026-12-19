// 성경 지도여행 — 경위도 ↔ 지도 좌표 투영.
//
// 베이스맵(data/basemap.ts)은 이 상자·이 식으로 미리 구운 SVG path 다.
// 여기 숫자를 바꾸면 해안선과 핀이 어긋나므로, 바꿨다면 반드시
//   node scripts/gen-atlas-basemap.mjs
// 를 다시 돌려야 한다.
//
// 메르카토르를 쓰는 이유: 위도 22~44도 구간에선 왜곡이 크지 않고,
// 사람들이 학교에서 본 지중해 모양과 가장 비슷해서 "아는 지도"로 읽힌다.

/** 지도가 담는 경위도 상자 — 서쪽 로마, 동쪽 우르, 남쪽 시내산, 북쪽 빌립보까지 */
export const MAP_BBOX = { west: 9.5, east: 50.5, south: 22, north: 44 } as const

/** SVG viewBox 크기 */
export const MAP_VIEW = { width: 1000, height: 647.2 } as const

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))

const Y_TOP = mercY(MAP_BBOX.north)
const Y_BOTTOM = mercY(MAP_BBOX.south)
const LON_SPAN = MAP_BBOX.east - MAP_BBOX.west

/** 경도 → 지도 x */
export const projectX = (lng: number): number =>
  ((lng - MAP_BBOX.west) / LON_SPAN) * MAP_VIEW.width

/** 위도 → 지도 y */
export const projectY = (lat: number): number =>
  ((Y_TOP - mercY(lat)) / (Y_TOP - Y_BOTTOM)) * MAP_VIEW.height

export interface Point {
  x: number
  y: number
}

export const project = (lat: number, lng: number): Point => ({
  x: projectX(lng),
  y: projectY(lat),
})

/** 두 지점 사이 대권거리(km) — 거리 체감 카드가 쓴다 */
export const distanceKm = (
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number => {
  const R = 6371
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/**
 * 두 지점을 잇는 살짝 휜 곡선(2차 베지어).
 * 직선으로 이으면 지도가 종이 위 자 대고 그은 선처럼 딱딱해지고, 같은 구간을
 * 오갈 때(왕복) 선이 겹쳐 사라진다. 진행 방향 왼쪽으로 살짝 부풀린다.
 *
 * @param bow 휨 정도 — 0이면 직선. 왕복 구간은 부호를 반대로 줘서 갈라 놓는다.
 */
export const curveControl = (from: Point, to: Point, bow = 0.14): Point => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  // 중점에서 진행 방향의 수직으로 밀어낸 제어점
  return {
    x: (from.x + to.x) / 2 - dy * bow,
    y: (from.y + to.y) / 2 + dx * bow,
  }
}

export const curvePath = (from: Point, to: Point, bow = 0.14): string => {
  const c = curveControl(from, to, bow)
  return `M${from.x} ${from.y}Q${c.x} ${c.y} ${to.x} ${to.y}`
}

const lerp = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
})

/**
 * 곡선을 t 지점에서 잘라 앞부분만 돌려준다 (드 카스텔조 분할).
 *
 * 걸어보기 재생에서 선이 자라나는 연출에 쓴다. stroke-dashoffset 으로 잘라도
 * 되지만 그건 호 길이 기준이라, 같은 t 로 찍은 이동 점과 선 끝이 미세하게
 * 어긋난다. 곡선 자체를 자르면 끝점이 곧 이동 점이라 항상 정확히 붙는다.
 */
export const splitCurve = (
  from: Point,
  to: Point,
  bow: number,
  t: number
): { d: string; point: Point } => {
  const c = curveControl(from, to, bow)
  const a = lerp(from, c, t)
  const b = lerp(c, to, t)
  const mid = lerp(a, b, t)
  return { d: `M${from.x} ${from.y}Q${a.x} ${a.y} ${mid.x} ${mid.y}`, point: mid }
}

/**
 * 붓으로 그은 경로 — 곡선을 "두께가 변하는 면"으로 돌려준다(fill 로 칠한다).
 *
 * 잉크 느낌은 고른 굵기의 선에선 나지 않는다: 붓을 눌러 시작한 곳은 굵고, 끌고 가며
 * 가늘어지다, 닿는 곳에서 다시 눌린다. 여기에 손떨림(굵기·중심선의 잔물결)을 얹는다.
 * ★SVG filter 로 가장자리를 일그러뜨리지 않는다 — 지도는 팬·줌·재생 때마다 다시
 *   래스터라이즈되므로(MapCanvas 의 질감 주석) 모양 자체를 좌표로 만든다.
 *
 * 굵기·떨림은 구간 전체의 u(0~1) 로만 정해진다 → 자라는 중(t<1)에도 이미 그은 부분의
 * 모양은 변하지 않고, 붓끝(뾰족한 끝)만 앞으로 나아간다.
 * sea 는 점선 대신 "붓으로 톡톡 찍은 자국" 여러 개.
 */
export const inkStroke = (
  from: Point,
  to: Point,
  bow: number,
  width: number,
  { t = 1, seed = 0, sea = false }: { t?: number; seed?: number; sea?: boolean } = {}
): string => {
  if (t <= 0 || width <= 0) return ''
  const c = curveControl(from, to, bow)
  const at = (u: number): Point => {
    const k = 1 - u
    return {
      x: k * k * from.x + 2 * k * u * c.x + u * u * to.x,
      y: k * k * from.y + 2 * k * u * c.y + u * u * to.y,
    }
  }
  // 좌표 자릿수 — 깊이 확대한 여정(폭 0.6 단위)에서도 뭉개지지 않게 굵기에 맞춘다
  const digits = Math.min(8, Math.max(1, Math.ceil(-Math.log10(width)) + 2))
  const r = (v: number) => +v.toFixed(digits)

  let len = 0
  for (let i = 0, prev = from; i < 8; i++) {
    const p = at((i + 1) / 8)
    len += Math.hypot(p.x - prev.x, p.y - prev.y)
    prev = p
  }
  if (len < width * 0.5) return ''

  const waves = len / (width * 11) // 손떨림 물결 수 — 화면에서 늘 비슷한 간격
  const TAU = Math.PI * 2
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(Math.max(x, 0), 1))

  /** u0→u1 한 획. press(v) 는 획 안에서의 누름(0~1 → 배율) */
  const stroke = (u0: number, u1: number, press: (u: number, v: number) => number): string => {
    const span = (u1 - u0) * len
    if (span < width * 0.3) return ''
    const n = Math.min(48, Math.max(4, Math.ceil(span / (width * 1.6))))
    const tip = Math.min(0.45, (width * 1.1) / span) // 양 끝이 모이는 구간(획 안 비율)
    const left: string[] = []
    const right: string[] = []
    for (let i = 0; i <= n; i++) {
      const v = i / n
      const u = u0 + (u1 - u0) * v
      const p = at(u)
      // 접선 → 법선
      const tx = 2 * (1 - u) * (c.x - from.x) + 2 * u * (to.x - c.x)
      const ty = 2 * (1 - u) * (c.y - from.y) + 2 * u * (to.y - c.y)
      const tl = Math.hypot(tx, ty) || 1
      const nx = -ty / tl
      const ny = tx / tl
      const shake =
        1 + 0.11 * Math.sin(u * waves * TAU + seed * 1.9) + 0.06 * Math.sin(u * waves * TAU * 2.7 + seed * 4.3)
      const ends = Math.sqrt(Math.min(1, v / tip, (1 - v) / tip)) // 붓끝 — 둥글게 모인다
      const hw = (width / 2) * press(u, v) * shake * (0.18 + 0.82 * ends)
      const drift = width * 0.1 * Math.sin(u * waves * TAU * 0.6 + seed * 2.3) // 중심선의 잔떨림
      const cx = p.x + nx * drift
      const cy = p.y + ny * drift
      left.push(`${r(cx + nx * hw)} ${r(cy + ny * hw)}`)
      right.push(`${r(cx - nx * hw)} ${r(cy - ny * hw)}`)
    }
    return `M${left.join('L')}L${right.reverse().join('L')}Z`
  }

  if (!sea) {
    // 눌러 시작(1.3) → 끌며 가늘게(0.78) → 닿으며 다시 눌림(1.02)
    return stroke(0, t, (u) => (u < 0.62 ? 1.3 - 0.52 * ease(u / 0.62) : 0.78 + 0.24 * ease((u - 0.62) / 0.38)))
  }

  // 뱃길 — 톡톡 찍은 붓자국. 길이·굵기가 자국마다 조금씩 다르다
  const count = Math.max(2, Math.round(len / (width * 4.4)))
  let d = ''
  for (let k = 0; k < count; k++) {
    const rand = Math.abs(Math.sin((k + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1
    const u0 = (k + 0.14) / count
    if (u0 >= t) break
    const u1 = Math.min(t, (k + 0.62 + 0.16 * rand) / count)
    const weight = 0.95 + 0.25 * rand
    d += stroke(u0, u1, (_u, v) => weight * (1.18 - 0.42 * v))
  }
  return d
}

/** 여러 지점을 감싸는 사각형 — 여정에 맞춰 지도를 자동으로 맞출 때 쓴다 */
export const boundsOf = (points: Point[]): { x: number; y: number; w: number; h: number } => {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, w: MAP_VIEW.width, h: MAP_VIEW.height }
  return { x: minX, y: minY, w: Math.max(maxX - minX, 1), h: Math.max(maxY - minY, 1) }
}
