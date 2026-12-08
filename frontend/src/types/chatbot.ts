// 교회 챗봇 타입 (backend/app/schemas/chatbot.py 와 1:1)

export interface ChatAction {
  label: string
  type: 'link' | 'message'
  value: string
}

export interface ChatVerseCard {
  reference: string
  text: string
  book_number?: number | null
  chapter?: number | null
  verse?: number | null
}

export interface ChatCommentary {
  title?: string | null
  content: string
  scope: string
  category?: string | null
}

export interface ChatPastorLink {
  title: string
  meta?: string | null
  link: string
}

// 담임목사 프로필 카드 — 있으면 text 대신 카드로 그린다(text 는 옛 앱용 글자판)
export interface ChatPastorCard {
  name: string
  role: string
  nickname?: string | null
  photo_url?: string | null
  headline?: string | null
  intro?: string | null
  quote?: string | null
  years_label?: string | null
  education: string[]
  career: string[]
  sermon?: ChatPastorLink | null
  column?: ChatPastorLink | null
}

// 로그인 성도의 오늘 브리핑 한 줄 — icon 키로 라인 아이콘을 고른다 (문장엔 이모지가 없다)
export type ChatBriefIcon =
  | 'plan'
  | 'streak'
  | 'capsule'
  | 'letter'
  | 'intercession'
  | 'title'
  | 'birthday'
  | 'prayer'

export interface ChatBriefItem {
  icon: ChatBriefIcon | string
  text: string
  link?: string | null
}

// 직전 봇 답의 맥락 — 서버는 대화 상태를 들고 있지 않아, 위젯이 마지막 맥락을 다음 질문에 그대로 되돌려 준다.
// "다음 장"·"이전 절"·"해석"(chapter/verse), "두 번째 광고 자세히"(announcements), "그 설교 보여줘"(sermons)
export interface ChatContext {
  kind: string
  book?: number | null
  chapter?: number | null
  verse?: number | null
  verse_end?: number | null
  ids?: number[]
  titles?: string[]
}

export interface ChatReply {
  kind: string
  text?: string | null
  verses: ChatVerseCard[]
  commentary?: ChatCommentary | null
  pastor?: ChatPastorCard | null
  // 오늘 브리핑 — 비로그인·해당 없음이면 빈 배열 (옛 서버 응답엔 없을 수 있다)
  brief?: ChatBriefItem[]
  actions: ChatAction[]
  // 아바타 표정: default|talking|thinking|joy|comfort|sorry|praying
  expression?: string | null
  // 이 답의 맥락 — 있으면 다음 질문에 되돌려 보낸다 (옛 서버 응답엔 없다)
  context?: ChatContext | null
}

export interface ChatbotAnswer {
  replies: ChatReply[]
}

// ── 관리자 ────────────────────────────────────────────────────────────

export interface ChatbotUnanswered {
  id: number
  text: string
  ask_count: number
  // weak: 답은 했지만 저확신(남은 낱말 구절 검색·시간표 전체 폴백·설교/칼럼 못 찾음) — answer 칸에 '[사유] 참비가 한 답'
  status: 'open' | 'resolved' | 'weak'
  answer?: string | null
  created_at: string
  updated_at: string
}

export interface ChatbotIntent {
  id: number
  name: string
  keywords: string[]
  answer: string
  actions: ChatAction[]
  is_active: boolean
  order: number
  created_at: string
}

export interface ChatbotIntentCreate {
  name: string
  keywords: string[]
  answer: string
  actions: ChatAction[]
  is_active: boolean
  order: number
}

// 하루 집계 (backend schemas/chatbot ChatbotStatsResponse) — 질문 원문 없이 숫자만
export interface ChatbotStatDay {
  date: string // YYYY-MM-DD (KST)
  answered: number
  weak: number
  missed: number
  up?: number // 👍 도움 됐어요 (옛 서버는 보내지 않는다)
  down?: number // 👎 아쉬워요
}

export interface ChatbotStatCount {
  key: string
  count: number
}

export interface ChatbotStats {
  days: ChatbotStatDay[] // 오래된 날 → 오늘
  intent_hits: ChatbotStatCount[] // 최근 30일, key = 인텐트 id
  top_kinds: ChatbotStatCount[] // 최근 7일, custom 은 'custom:<id>'
  since: string | null // 집계가 처음 쌓인 날
}
