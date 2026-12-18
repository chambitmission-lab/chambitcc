// 살아 있는 성경 마을 — 화면(React)과 3D 무대가 함께 쓰는 타입.
// 여기서는 three 를 끌어오지 않는다(이야기 데이터는 3D 청크를 받기 전에도 읽힌다).

export type Daylight = 'morning' | 'noon' | 'evening' | 'night'

/** 내 인형의 몸짓 — 아멘(끄덕임) · 기도(손 모으고 숙임) · 찬양(두 팔 들고 흔듦) · 기뻐하기(통통 뛰며 한 바퀴) */
export type MeGesture = 'amen' | 'pray' | 'praise' | 'joy'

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
  ch: number
  /** 머리말 아래 한 줄 */
  title: string
  verses: Verse[]
  daylight: Daylight
  /** 3D 무대 — 마을(기본) 또는 빈 들 */
  board?: Board
  /** 처음 안내에 띄우는 이 이야기 소개 */
  intro: string
  /** 예수님을 눌렀을 때 카드 */
  jesusNote: { sub: string; ref: string }
  /** 들어 보세요 칩 — 이 절들을 다 들으면 완료(없으면 칩을 숨긴다) */
  quest?: { verses: number[]; label: string; done: string }
  /** 다 들은 뒤 '이야기로 읽기'가 갈 곳(없으면 버튼을 숨긴다) */
  storyHref?: string
  /** 예수님 말씀에 무리가 하는 혼잣말(상상 대사) — 비면 무리 반응이 없다 */
  reactions: string[]
  /** 이 절에서는 무리 한 사람이 눈물을 흘렸다가 기뻐한다 */
  tearAt?: number[]
  /** 이 절부터 '기뻐하기' 몸짓이 열린다(없으면 열리지 않는다) — 말씀 도중에는 아멘·기도·찬양만 */
  joyFrom?: number
  /** 같은 인물의 다른 인형(물 위에 내려선 베드로) — 눌렀을 때 of 의 카드를 보이고, when 연출 동안 이름표를 단다 */
  standIns?: { id: string; of: string; when?: StageProp }[]
  /** 지금 절에서 보일 소품·연출 */
  propsAt?: (v: number) => readonly StageProp[]
}
