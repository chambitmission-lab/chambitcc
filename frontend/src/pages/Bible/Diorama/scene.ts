// 살아 있는 성경 마을(시험판) — 사람 데이터(무리·제자·마을 사람). 본문은 stories/ 에 이야기별로 둔다.
//
// 무리 자리는 예수님을 가운데 둔 부채꼴 평면 좌표(아래 JESUS 기준, 단위는 옛 그림 픽셀)로 만들고, 3D 무대(three/Stage3D seatOf)가 미터로 옮긴다.
// 마을 사람의 말은 상상이라 화면에서도 그렇게 밝힌다.
// 예수님은 뒷모습으로만 모신다 — 얼굴을 그리지 않는다.

/** 자리 좌표 단위 */
const B = 1.5

export type Expr = 'calm' | 'joy' | 'wonder' | 'tear'
/** 말풍선 하나 — out 이면 스르르 사라지는 중 */
export type Said = { text: string; n: number; out?: boolean }
export type Hair = 'short' | 'long' | 'veil' | 'wrap' | 'old' | 'kid'

export interface Look {
  robe: string
  trim: string
  skin: string
  hair: Hair
  hairColor: string
  veil?: string
  beard?: boolean
  scale?: number
}

/** 무리 한 사람의 종류 — 차림(나무 인형 머릿수건·수염·키)을 정한다 */
export type CrowdKind = 'man1' | 'woman1' | 'elder-man' | 'man2' | 'woman2' | 'boy' | 'woman3' | 'elder-woman'

export interface Person {
  id: string
  /** 부채꼴 평면 자리(3D 무대가 미터로 옮긴다) */
  x: number
  y: number
  expr: Expr
  /** 이름 있는 사람(제자)만 — 다가가면 이름표가 보인다 */
  name?: string
  /** 무리 종류(제자는 없음) */
  kind?: CrowdKind
  /** 눌렀을 때 카드에 뜨는 한 줄 */
  note?: string
  /** 성경 근거가 있는 사람은 출처 */
  ref?: string
}

export interface Walker {
  id: string
  look: Look
  lines: string[]
  role: string
}

// ── 예수님 자리 — 무리는 그 너머(위쪽)에 부채꼴로 앉아 예수님을 바라본다
export const JESUS = { x: 630 * B, y: 672 * B }

/** 부채꼴 평면 한 칸이 3D 무대에서 몇 미터인지(three/stage/types seatOf) */
export const SEAT_K = 0.0152

/** 내 자리 — 예수님에게서 본 방위(0 이 등 뒤, + 동쪽)와 거리(m). 무리 끝자락, 예수님 옆모습 뒤편이라
 *  얼굴을 그리지 않는 원칙을 지키면서 예수님과 무리를 함께 본다 */
export const MY_SEAT = { b: 1.12, r: 5.2 }

/** 무리가 앉는 풀밭 — 이 타원 밖 자리는 뺀다 */
const MEADOW = { cx: 630 * B, cy: 525 * B, rx: 350 * B, ry: 185 * B }

// 결정적 난수 — 새로고침해도 같은 마을
const rng = (seed: number) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const rand = rng(51205)
const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)]

// ── 제자 넷 — 마태복음 4:18-22 에서 부름 받은 어부들(5:1 "제자들이 나아온지라")
const DISCIPLES: Person[] = [
  {
    id: 'peter', name: '베드로', ref: '마태복음 4:18', expr: 'calm', x: 0, y: 0,
    note: '갈릴리 바다의 어부. "나를 따라오라" 하시는 말씀에 그물을 버려두고 따랐어요.',
  },
  {
    id: 'andrew', name: '안드레', ref: '마태복음 4:18', expr: 'wonder', x: 0, y: 0,
    note: '베드로의 형제. 둘이 함께 바다에 그물을 던지다 부름 받았어요.',
  },
  {
    id: 'james', name: '야고보', ref: '마태복음 4:21', expr: 'calm', x: 0, y: 0,
    note: '세베대의 아들. 배에서 그물을 깁다가 부름 받았어요.',
  },
  {
    id: 'john', name: '요한', ref: '마태복음 4:21', expr: 'joy', x: 0, y: 0,
    note: '야고보의 형제. 배와 아버지를 버려두고 예수님을 따랐어요.',
  },
]

/** 무리 종류 — 바로 옆 사람과 겹치지 않게 돌려 가며 섞는다 */
const KINDS: CrowdKind[] = ['man1', 'woman1', 'elder-man', 'man2', 'woman2', 'boy', 'woman3', 'elder-woman']
export const isKid = (k?: CrowdKind) => k === 'boy'

// 예수님을 가운데 둔 원호 위 자리 — 위쪽(먼 쪽)으로 퍼지는 부채꼴. 아이소 느낌으로 세로를 눌러 준다
const arcPoint = (r: number, deg: number) => {
  const rad = (deg * Math.PI) / 180
  return {
    x: Math.round(JESUS.x + r * Math.sin(rad) + (rand() - 0.5) * 16),
    y: Math.round(JESUS.y - 26 - r * Math.cos(rad) * 0.6 + (rand() - 0.5) * 10),
  }
}
const inMeadow = ({ x, y }: { x: number; y: number }, m = 0.9) =>
  ((x - MEADOW.cx) / (MEADOW.rx * m)) ** 2 + ((y - MEADOW.cy) / (MEADOW.ry * m)) ** 2 < 1

/** 앉을 자리 — 원호마다 사람 간격(약 86)을 맞추고 풀밭 밖은 뺀다 */
const buildSeats = () => {
  const out: { x: number; y: number }[] = []
  for (let r = 178; r < 760; r += 72) {
    const step = (86 / r) * (180 / Math.PI)
    const half = Math.floor(100 / step)
    for (let k = -half; k <= half; k++) {
      const p = arcPoint(r, k * step + (rand() - 0.5) * step * 0.3)
      if (!inMeadow(p)) continue
      if (rand() < 0.16) continue // 빈자리도 조금 — 빽빽한 줄 맞춤 대신 자연스럽게
      out.push(p)
    }
  }
  return out
}

export const buildCrowd = (): Person[] => {
  const out: Person[] = []
  ;[-62, -22, 22, 62].forEach((a, i) => out.push({ ...DISCIPLES[i], ...arcPoint(108, a) }))
  let last: CrowdKind | '' = ''
  buildSeats().forEach((p, n) => {
    // 바로 옆 사람과 같은 종류가 되지 않게
    let kind = pick(KINDS)
    if (kind === last) kind = KINDS[(KINDS.indexOf(kind) + 1) % KINDS.length]
    last = kind
    const kid = isKid(kind)
    out.push({
      id: `c${n}`,
      ...p,
      kind,
      expr: pick(['calm', 'calm', 'calm', 'wonder', 'joy'] as const),
      note: kid
        ? '말씀을 들으러 부모님을 따라온 아이예요.'
        : '소문을 듣고 갈릴리와 데가볼리, 요단 강 건너편에서 모여든 무리 중 한 사람이에요.',
      ref: kid ? undefined : '마태복음 4:25',
    })
  })
  // 내 둘레에 앉은 사람들 — 무리 양 끝을 예수님 옆까지 이어, 내가 무리 '사이'에 앉아 있게 한다
  const mx = MY_SEAT.r * Math.sin(MY_SEAT.b)
  const mz = MY_SEAT.r * Math.cos(MY_SEAT.b)
  // 떡을 받은 나를 비추는 카메라 자리(stories/feeding.ts act.shot)도 비워 둔다
  const cx = mx + 2 * Math.sin(MY_SEAT.b - 2.35)
  const cz = mz + 2 * Math.cos(MY_SEAT.b - 2.35)
  let n = 0
  for (const side of [1, -1])
    for (let r = 4.1; r < 9; r += 0.98)
      for (let b = 0.62 + rand() * 0.1; b < 1.62; b += 0.92 / r) {
        const x = side * r * Math.sin(b) + (rand() - 0.5) * 0.2
        const z = r * Math.cos(b) + (rand() - 0.5) * 0.2
        const gap = rand()
        // 내 자리와, 어깨 너머로 예수님을 보는 길은 비워 둔다
        if (Math.hypot(x - mx, z - mz) < 0.82) continue
        if (Math.hypot(x - cx, z - cz) < 1.05) continue
        if (side > 0 && r > MY_SEAT.r - 0.2 && Math.abs(b - MY_SEAT.b + 0.05) * r < 1.5 && r < 8.4) continue
        if (side > 0 && r < MY_SEAT.r && Math.abs(b - MY_SEAT.b) * r < 0.5) continue
        if (gap < 0.18) continue
        const kind = KINDS[(n * 3 + (side > 0 ? 1 : 4)) % KINDS.length]
        out.push({
          id: `${BESIDE}${n++}`,
          x: JESUS.x + x / SEAT_K,
          // seatOf 가 0.5m 북쪽으로 당기는 만큼 되돌린다
          y: JESUS.y + ((z + 0.5) * 0.6) / SEAT_K,
          kind,
          expr: 'calm',
          note: isKid(kind)
            ? '말씀을 들으러 부모님을 따라온 아이예요.'
            : '소문을 듣고 갈릴리와 데가볼리, 요단 강 건너편에서 모여든 무리 중 한 사람이에요.',
          ref: isKid(kind) ? undefined : '마태복음 4:25',
        })
      }
  return out
}

/** 내 둘레에 앉은 사람들의 id 머리 */
export const BESIDE = 'n'

// ── 걸어 다니는 마을 사람들 — 3D 마을 길(three/layout ROADS)을 따라 오간다. 대사는 상상
export const WALKERS: Walker[] = [
  { id: 'w-baker', role: '빵 파는 사람', look: { robe: '#9a5f4e', trim: '#efe4cf', skin: '#e6b88f', hair: 'short', hairColor: '#3a2617', beard: true }, lines: ['따끈한 보리떡 있어요', '오늘은 장사보다 말씀이지!', '저 언덕에 사람이 구름 같네요'] },
  { id: 'w-boy', role: '뛰어노는 아이', look: { robe: '#7a8f6a', trim: '#e9dcc3', skin: '#f0c9a2', hair: 'kid', hairColor: '#4a2f1c', scale: 0.78 }, lines: ['저기도 가 보자!', '엄마, 저 언덕에 사람이 엄청 많아요!', '양들 보러 갈래!'] },
  { id: 'w-jar', role: '물 길어 오는 사람', look: { robe: '#7d6a8c', trim: '#e6d2b0', skin: '#e9bf98', hair: 'veil', hairColor: '#3b2617', veil: '#d9c7a6' }, lines: ['우물에 다녀오는 길이에요', '오늘은 사람이 많네요', '나사렛 예수께서 오셨대요'] },
  { id: 'w-fisher', role: '고기 잡고 돌아온 어부', look: { robe: '#5f7891', trim: '#d8c3a0', skin: '#d9a77c', hair: 'wrap', hairColor: '#2c1d13', veil: '#c9a66b', beard: true }, lines: ['그물 손질 끝!', '오늘 아침엔 고기가 좀 잡혔어요', '시몬네 배가 비어 있던데…'] },
  { id: 'w-elder', role: '천천히 걷는 어르신', look: { robe: '#8a6a4a', trim: '#e9dcc3', skin: '#e2b48a', hair: 'old', hairColor: '#ece6da', beard: true }, lines: ['허허, 무리가 구름 같구먼', '천천히 가도 늦지 않지요'] },
  { id: 'w-girl', role: '꽃을 든 아이', look: { robe: '#c27c7c', trim: '#efe4cf', skin: '#f3cfae', hair: 'veil', hairColor: '#5a3a22', veil: '#efe4cf', scale: 0.78 }, lines: ['들꽃이 예뻐요', '조용히… 말씀하고 계셔'] },
  { id: 'w-guest', role: '먼 데서 온 사람', look: { robe: '#b08d62', trim: '#e6d2b0', skin: '#e9bf98', hair: 'wrap', hairColor: '#3b2617', veil: '#efe4cf', beard: true }, lines: ['데가볼리에서 걸어왔어요', '병 고치신다는 그분이 저기 계신가요?'] },
]
