// 예그리나 — 원로목사님 글과 사진

/** 글모음의 방 — 백엔드 schemas/yegrina.py 의 YegrinaRoom 과 같아야 한다 */
export type YegrinaRoom = 'today' | 'yegeul' | 'meditation' | 'word' | 'pastoral' | 'mission' | 'prayer' | 'info' | 'hometown'

export interface YegrinaPhoto {
  id: number
  url: string
  /** 480px WebP 사본. 아주 작은 원본은 null — url 로 대신한다 */
  thumb_url: string | null
  sort_order: number
}

export interface YegrinaPost {
  id: number
  title: string
  body: string | null
  /** 사진 속 그날 (YYYY-MM-DD) */
  taken_on: string
  place: string | null
  room: YegrinaRoom | null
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
  rooms: { name: YegrinaRoom; count: number }[]
  albums: { name: string; count: number }[]
  /** 새 글 — 원로목사님만 */
  can_write: boolean
  /** 고치기·지우기 — 원로목사님과 관리자 */
  can_manage: boolean
}

export interface YegrinaFilter {
  day?: string
  room?: YegrinaRoom
  album?: string
  hasPhotos?: boolean
  q?: string
}

export interface YegrinaCalendar {
  /** YYYY-MM. 글이 하나도 없으면 null */
  month: string | null
  days: { date: string; count: number; thumb_url: string | null }[]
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
  taken_on: string
  place: string
  room: YegrinaRoom | null
  album: string
  is_published: boolean
}

/** 가족소개 글 한 꼭지 */
export interface YegrinaFamilySection {
  slug: string
  title: string
  body: string
}
