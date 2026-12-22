// 예그리나 — 원로목사님 사진 일기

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
  /** false 면 원로목사님·관리자에게만 보인다 */
  is_published: boolean
  photos: YegrinaPhoto[]
}

export interface YegrinaMeta {
  years: number[]
  total_posts: number
  total_photos: number
  can_write: boolean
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
  is_published: boolean
}
