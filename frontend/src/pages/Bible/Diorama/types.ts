// 살아 있는 성경 마을 — 화면(React)과 3D 무대가 함께 쓰는 타입.
// 여기서는 three 를 끌어오지 않는다(이야기 데이터는 3D 청크를 받기 전에도 읽힌다).

export type Daylight = 'morning' | 'noon' | 'evening' | 'night'

/** 내 인형의 몸짓 — 아멘(끄덕임) · 기도(손 모으고 숙임) · 찬양(두 팔 들고 흔듦) · 기뻐하기(통통 뛰며 한 바퀴) */
export type MeGesture = 'amen' | 'pray' | 'praise' | 'joy'
/** 내 화면에서만 하는 몸짓까지 — 절하기(허리 깊이 숙임)는 다른 성도에게 보내지 않는다 */
export type MeAct = MeGesture | 'bow'

/** 이야기의 결정적 순간 — 그 절의 낭독이 끝나면 이야기가 멈춰 서서 내 손을 기다린다. 한 편에 하나만 둔다.
 *  bread 제자가 건네는 떡을 받는다 / bow 절한다 */
export interface Act {
  v: number
  kind: 'bread' | 'bow'
  /** 단추 글 */
  label: string
  /** 손을 내민 바로 뒤에 보여 줄 장면 */
  shot?: Shot
  /** 받은 것을 옆 사람에게 건넨다(떡) — 본문에 없는, 상상으로 더한 장면이라 화면에도 그렇게 밝힌다 */
  give?: { label: string; line: string; done: string; shot: Shot; after: Shot }
}

/** 카메라가 기대는 자리 — 산 위 예수님 / 인형들이 바라보는 곳(바다 이야기에선 배·물 위의 예수님) / 나 */
export type ShotAnchor = 'jesus' | 'face' | 'me'

/**
 * 카메라 한 장면. 기준점(on)에서 방위 b·거리 r·높이 h 에 서서 look 을 본다(단위 미터).
 *  b 는 0 이 정남(예수님 등 뒤), + 가 동쪽. on: 'me' 일 때만 0 이 '예수님에게서 볼 때 내 바로 뒤'다.
 *  예수님 앞쪽(북쪽)으로는 무대가 막아 선다 — 늘 뒷모습(three/stage/director.ts).
 */
export interface Shot {
  /** 절의 어디쯤에서 이 장면으로 바뀌나(0~1, 기본 0) */
  at?: number
  on: ShotAnchor
  b: number
  r: number
  h: number
  /** 바라보는 곳 — lookOn(기본은 on)에서 [동쪽, 높이, 남쪽] 만큼 떨어진 점 */
  look?: [number, number, number]
  lookOn?: ShotAnchor
  /** 이 장면 동안 천천히 옮겨 갈 자리(적은 것만 바뀐다) */
  to?: { b?: number; r?: number; h?: number; look?: [number, number, number] }
  /** to 까지 걸리는 시간(초, 기본 11) */
  sec?: number
  /** 앞 장면에서 끊지 않고 이만큼(초) 이어 날아온다. 없으면 잠깐 어두워졌다 바뀐다 */
  move?: number
  fov?: number
}

/** 이야기 무대 판 — village 갈릴리 바닷가 마을 / wild 집·길·밭이 없는 "빈 들"(마 14:13).
 *  판을 더하려면 여기에 이름을 더하고 three/stage/boards.ts 에 짓는 함수를 꽂는다 */
export type Board = 'village' | 'wild'

/** 3D 무대에 놓는 소품·연출 이름 — 이야기 흐름(절)에 맞춰 나타난다.
 *  이름 목록은 이야기마다 따로 둔다(stories/feeding.ts 의 FeedingProp 처럼) — 무대 모듈이 그 타입으로 읽는다 */
export type StageProp = string

export interface Verse {
  v: number
  text: string
  speaker: 'story' | 'jesus'
}

export interface Chapter {
  id: string
  book: string
  /** 성경 책 번호 — 낭독을 받는 열쇠 */
  bookNumber: number
  ch: number
  title: string
  verses: Verse[]
  daylight: Daylight
  /** 3D 무대 — 마을(기본) 또는 빈 들 */
  board?: Board
  /** 시작 화면 — 어디에 와 있는지 한두 문장, 들어가는 단추 */
  enter: { line: string; button: string }
  /** 나는 앉아서 듣나(기본) 서서 보나(바다 이야기의 기슭) */
  standing?: boolean
  /** 시작 화면에 걸리는 장면 */
  opening: Shot
  /** 절마다 카메라 — 적지 않은 절은 앞 장면을 이어 간다 */
  shots: Record<number, Shot[]>
  /** 이 절을 읽고 나서 잠깐 머무는 시간(초) — 장면을 볼 틈 */
  rest?: Record<number, number>
  act?: Act
  /** 다 듣고 '마음에 남은 한 절'로 권하는 절 */
  keep: number[]
  /** 예수님을 눌렀을 때 카드(둘러보기) */
  jesusNote: { sub: string; ref: string }
  /** 이 절에서는 무리 한 사람이 고개를 숙였다가 기뻐한다 */
  tearAt?: number[]
  /** 같은 인물의 다른 인형(물 위에 내려선 베드로) — 눌렀을 때 of 의 카드를 보이고, when 연출 동안 이름표를 단다 */
  standIns?: { id: string; of: string; when?: StageProp }[]
  /** 이 절의 바람 소리 — storm 거센 바람 / still 바람이 뚝 그친 고요(없으면 여느 바람) */
  windAt?: (v: number) => 'storm' | 'still' | undefined
  /** 이 절에 둘러앉은 사람들의 웅성임 0~1 — 예수님이 말씀하시는 절은 0. 무리가 없는 이야기는 비운다 */
  crowdAt?: (v: number, f: number) => number
  /** 지금 절에서 보일 소품·연출. f 는 절의 어디쯤인지(0~1, 0.25 단위로 바뀐다) */
  propsAt?: (v: number, f: number) => readonly StageProp[]
}
