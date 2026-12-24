// 예그리나 — 원로목사님 글과 사진

/** 글이 먼저 | 사진이 먼저 | 짧은 묵상(말씀 묵상방만) */
export type YegrinaRoomLayout = 'text' | 'photo' | 'short'

/** 글모음의 방 — 목사님이 화면에서 만들고 고친다 */
export interface YegrinaRoom {
  /** 글에 적히는 값. 이름을 바꿔도 그대로다 */
  slug: string
  name: string
  name_en: string | null
  layout: YegrinaRoomLayout
  /** 숨긴 방은 그 방의 글까지 성도에게 보이지 않는다 */
  is_hidden: boolean
  count: number
  can_delete: boolean
}

/** 방을 고치는 일 하나 */
export type YegrinaRoomAction =
  | { type: 'create'; name: string; layout: YegrinaRoomLayout }
  | { type: 'update'; slug: string; patch: { name?: string; layout?: YegrinaRoomLayout; is_hidden?: boolean } }
  | { type: 'order'; slugs: string[] }
  | { type: 'delete'; slug: string }

export interface YegrinaPhoto {
  id: number
  url: string
  /** 480px WebP 사본. 아주 작은 원본은 null — url 로 대신한다 */
  thumb_url: string | null
  /** 화면에 보이는 크기(px) — 자리를 미리 잡는다. 옛 사진·옛 서버면 없다 */
  width?: number | null
  height?: number | null
  sort_order: number
}

/** 꾸민 글의 한 마디 — 편집기(Tiptap)가 저장한 모양 그대로 */
export interface YegrinaDocNode {
  type: string
  text?: string
  attrs?: Record<string, unknown>
  marks?: { type: string; attrs?: Record<string, unknown> }[]
  content?: YegrinaDocNode[]
}

export interface YegrinaPost {
  id: number
  title: string
  /** 글자만 — 찾기와 목록에 쓴다 */
  body: string | null
  /** 꾸민 모습. 꾸미지 않은 글과 옮겨 온 글은 null */
  body_doc?: YegrinaDocNode | null
  /** 사진 속 그날 (YYYY-MM-DD) */
  taken_on: string
  place: string | null
  /** 방의 slug */
  room: string | null
  /** 사진첩 이름(이탈리아 …) */
  album: string | null
  /** false 면 원로목사님·관리자에게만 보인다 */
  is_published: boolean
  photos: YegrinaPhoto[]
}

export interface YegrinaMeta {
  years: number[]
  total_posts: number
  total_photos: number
  /** 방 — 놓인 차례대로. 성도에게는 볼 글이 있는 방만 온다. 옛 서버면 없다 */
  shelf?: YegrinaRoom[]
  /** cover_url 은 가장 최근 글의 첫 사진. 사진이 없으면 null. titles 는 최근 글 제목 몇 개. 옛 서버면 없다 */
  albums: { name: string; count: number; cover_url?: string | null; photo_count?: number; titles?: string[] }[]
  /** 새 글 — 원로목사님만 */
  can_write: boolean
  /** 고치기·지우기 — 원로목사님과 관리자 */
  can_manage: boolean
}

export interface YegrinaFilter {
  day?: string
  /** 이날까지 — 그날부터 거슬러 읽는다 */
  until?: string
  room?: string
  album?: string
  hasPhotos?: boolean
  q?: string
}

export interface YegrinaCalendar {
  /** YYYY-MM. 글이 하나도 없으면 null */
  month: string | null
  days: { date: string; count: number }[]
  /** 글이 있는 가장 가까운 앞뒤 달 */
  prev: string | null
  next: string | null
}

export interface YegrinaPage {
  items: YegrinaPost[]
  page: number
  limit: number
  total: number
}

export interface YegrinaPostInput {
  title: string
  body: string
  body_doc: YegrinaDocNode | null
  taken_on: string
  place: string
  room: string | null
  album: string
  is_published: boolean
}

/** 가족소개 글 한 꼭지 */
export interface YegrinaFamilySection {
  slug: string
  title: string
  body: string
}
