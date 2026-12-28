/**
 * 도메인별 React Query 키 팩토리 (훅 파일에 팩토리가 없는 도메인만 여기 모은다).
 *
 * 규칙: 화면·훅·유틸 어디서도 `['profile', 'detail']` 같은 리터럴 배열을 직접 쓰지 않는다.
 * - invalidate/cancel 은 prefix 팩토리(all·lists 등)로,
 * - setQueryData/getQueryData 는 화면 쿼리와 "완전히 같은" 키 팩토리로.
 *   (일부 인자를 빼먹은 짧은 키에 setQueryData 하면 존재하지 않는 쿼리에 써져 조용히 무효가 된다)
 * 기도(prayerKeys)·그룹(groupKeys)·커뮤니티(communityKeys) 등은 각 훅 파일의 팩토리를 쓴다.
 *
 * 이 파일은 런타임 import 가 없다(타입만). utils 모듈(notificationStream 등)이 훅 모듈과의
 * 순환 import 걱정 없이 키를 가져다 쓸 수 있게 유지한다.
 */
import type { NoteFilters, ScopeMode } from '../api/pastor'
import type { YegrinaFilter } from '../types/yegrina'

/** 목회자 화면 범위 키 — 'auto' 는 서버가 고른 기본 */
export type PastorScopeKey = ScopeMode | 'auto'
import type { EmotionTag, TimeOfDay } from '../types/meditation'

export const profileKeys = {
  all: ['profile'] as const,
  detail: () => [...profileKeys.all, 'detail'] as const,
  stats: () => [...profileKeys.all, 'stats'] as const,
  myPrayers: () => [...profileKeys.all, 'my-prayers', 'infinite'] as const,
  prayingFor: () => [...profileKeys.all, 'praying-for', 'infinite'] as const,
  myReplies: () => [...profileKeys.all, 'my-replies', 'infinite'] as const,
}

/** 전역 크롬(헤더 아바타)용 가벼운 "나" 정보 — profile 과 분리해 길게 캐시한다 */
export const meKeys = {
  all: ['me'] as const,
  identity: () => [...meKeys.all, 'identity'] as const,
}

/** 예그리나 — 원로목사님 사진 일기 */
export const yegrinaKeys = {
  all: ['yegrina'] as const,
  // 방 목록(shelf)이 들어온 모양 — 기기에 남은 옛 캐시와 섞이지 않게 이름을 갈랐다
  meta: () => [...yegrinaKeys.all, 'rooms'] as const,
  /** 글 목록 전부(어떤 거름이든) */
  postLists: () => [...yegrinaKeys.all, 'posts'] as const,
  posts: (filter: YegrinaFilter) => [...yegrinaKeys.postLists(), filter] as const,
  calendar: (month: string | null) => [...yegrinaKeys.all, 'calendar', month] as const,
  post: (id: number) => [...yegrinaKeys.all, 'post', id] as const,
  family: () => [...yegrinaKeys.all, 'family'] as const,
}

export const bibleKeys = {
  all: ['bible'] as const,
  books: () => [...bibleKeys.all, 'books'] as const,
  chapter: (bookNumber: number, chapter: number) => [...bibleKeys.all, 'chapter', bookNumber, chapter] as const,
  chapterInfinites: () => [...bibleKeys.all, 'chapter', 'infinite'] as const,
  chapterInfinite: (bookNumber: number, chapter: number) =>
    [...bibleKeys.chapterInfinites(), bookNumber, chapter] as const,
  verse: (book: number | string, chapter: number, verse: number) =>
    [...bibleKeys.all, 'verse', book, chapter, verse] as const,
  searches: () => [...bibleKeys.all, 'search'] as const,
  search: (keyword: string, limit: number) => [...bibleKeys.searches(), keyword, limit] as const,
  searchInfinite: (keyword: string, testament?: 'OLD' | 'NEW' | null, bookNumber?: number | null) =>
    [...bibleKeys.searches(), 'infinite', keyword, testament ?? 'ALL', bookNumber ?? 0] as const,
  storyVerses: (episodeId: string | number) => [...bibleKeys.all, 'story-verses', episodeId] as const,
  // 화 본문(막 단위 청크) — 지도 청크엔 목차만 싣고 본문은 여기로 받는다 (Story/storyQueries)
  storyBody: (episodeId: string) => [...bibleKeys.all, 'story-body', episodeId] as const,
}

/** 함께 읽기 — 실시간 읽기 현황 + 절 묵상 나눔. SSE 핸들러가 이 키로 캐시를 직접 갱신한다 */
export const readingTogetherKeys = {
  all: ['readingTogether'] as const,
  presence: (bookNumber: number, chapter: number) =>
    [...readingTogetherKeys.all, 'presence', bookNumber, chapter] as const,
  /** 홈 카드 — 지금 붐비는 장 + 오늘 최다 장 */
  live: () => [...readingTogetherKeys.all, 'live'] as const,
  summary: (bookNumber: number, chapter: number) =>
    [...readingTogetherKeys.all, 'summary', bookNumber, chapter] as const,
  reflections: (verseId: number) => [...readingTogetherKeys.all, 'reflections', verseId] as const,
  replies: (reflectionId: number) => [...readingTogetherKeys.all, 'replies', reflectionId] as const,
}

export const sermonKeys = {
  all: ['sermons'] as const,
  /** includeContent=false 는 전문 없는 경량 목록 — 키를 분리해 전문 포함 캐시와 섞이지 않게 한다 */
  list: (skip: number, limit: number, includeContent = true) =>
    includeContent ? ([...sermonKeys.all, skip, limit] as const) : ([...sermonKeys.all, skip, limit, 'light'] as const),
  infinite: () => [...sermonKeys.all, 'infinite'] as const,
  detail: (sermonId: number) => ['sermon', sermonId] as const,
  bibleReferences: (sermonId: number | null) => ['sermon-bible-references', sermonId] as const,
  /** 내가 붙잡은 한 줄 전체 — sermonKeys.all 무효화(설교 등록·수정)에 휩쓸리지 않게 별도 루트 */
  takeaways: () => ['sermon-takeaways'] as const,
  /** 목사님이 공개한 소그룹 나눔 질문 + 한 주 묶음(주보 요약·다음세대·가정예배) — 한 요청 */
  extras: (sermonId: number) => ['sermon-extras', sermonId] as const,
}

export const columnKeys = {
  all: ['columns'] as const,
  list: (q: string) => [...columnKeys.all, q] as const,
}

export const dailyVerseKeys = {
  all: ['dailyVerse'] as const,
  today: () => [...dailyVerseKeys.all, 'today'] as const,
  /** ⌘K·랜딩 데모가 쓰는 별도 조회 */
  current: () => ['daily-verse', 'current'] as const,
}

export const weeklyPrayerKeys = {
  all: ['weeklyPrayer'] as const,
  current: () => [...weeklyPrayerKeys.all, 'current'] as const,
  list: () => [...weeklyPrayerKeys.all, 'list'] as const,
  detail: (id: number) => [...weeklyPrayerKeys.all, 'detail', id] as const,
}

export const prayerStatsKeys = {
  all: ['prayer-stats'] as const,
  weekly: () => [...prayerStatsKeys.all, 'weekly'] as const,
  summary: () => [...prayerStatsKeys.all, 'summary'] as const,
  answeredTotal: () => [...prayerStatsKeys.all, 'answered-total'] as const,
}

export const worshipKeys = {
  all: ['worship-services'] as const,
  services: () => [...worshipKeys.all, 'all'] as const,
}

/** ⌘K 커맨드 팔레트 검색 — main.tsx 가 'cmdk' 루트를 persist 에서 제외한다 */
export const cmdkKeys = {
  all: ['cmdk'] as const,
  popular: () => [...cmdkKeys.all, 'popular'] as const,
  bible: (q: string) => [...cmdkKeys.all, 'bible', q] as const,
  sermon: (q: string) => [...cmdkKeys.all, 'sermon', q] as const,
}

export const notificationKeys = {
  all: ['notifications'] as const,
  list: () => [...notificationKeys.all, 'infinite'] as const,
  popups: () => [...notificationKeys.all, 'popups'] as const,
  archive: () => [...notificationKeys.all, 'archive'] as const,
}

/** 신앙 여정 — 묵상 기록 등 다른 도메인의 쓰기가 `all` 로 통째 무효화한다 */
export const growthKeys = {
  all: ['growth'] as const,
  summary: ['growth', 'summary'] as const,
  timeline: ['growth', 'timeline'] as const,
  recent: ['growth', 'recent'] as const,
  rewind: ['growth', 'rewind'] as const,
}

/** 홈 오늘의 묵상 카드 — 날짜·시간대·감정까지 모두 키에 들어간다(setQueryData 는 card 로) */
export const meditationKeys = {
  today: () => ['meditation', 'today'] as const,
  card: (dateKey: string, timeOfDay: TimeOfDay, emotion?: EmotionTag) =>
    [...meditationKeys.today(), dateKey, timeOfDay, emotion ?? null] as const,
}

export const accountKeys = {
  all: ['account'] as const,
  me: () => [...accountKeys.all, 'me'] as const,
  /** 내 계정의 로그인 수단(비밀번호 유무·카카오 연결) */
  socialStatus: () => [...accountKeys.all, 'social-status'] as const,
}

export const adminKeys = {
  all: ['admin'] as const,
  /** 관리 메뉴 '할 일' 배지 — main.tsx 가 이 루트를 persist 에서 제외한다 */
  menuStatus: () => ['adminMenuStatus'] as const,
  dashboard: () => ['admin-dashboard'] as const,
  bibleEngagement: (period: string) => ['admin-bible-engagement', period] as const,
  pushHistory: () => [...adminKeys.all, 'push-history'] as const,
  electionRoster: () => [...adminKeys.all, 'users', 'election-roster'] as const,
  /** 기도 묵상 구절 추천 모드 등 서버 설정 */
  settings: () => ['adminSettings'] as const,
  /** 돌봄 레이더(관리자 범위) — main.tsx 가 이 루트를 persist 에서 제외한다 */
  careRadar: (quietDays: number) => ['admin-care-radar', quietDays] as const,
}

/**
 * 목회자 영역(/pastor). 루트는 전부 'pastor-' 로 시작해야 한다 — main.tsx 의 persist 필터가
 * 이 접두사로 localStorage 저장을 제외한다(맡긴 기도·심방 메모·연락처 보호).
 * 인자 없는 팩토리(members·outlineAll·reports…)는 invalidate 용 prefix 다.
 */
export const pastorKeys = {
  /** 범위('auto' = 서버 기본 · mine · all)를 꼬리에 — 무효화는 범위 없는 머리 키로 한 번에 */
  home: (scope?: PastorScopeKey) => (scope ? (['pastor-home', scope] as const) : (['pastor-home'] as const)),
  careRadar: (quietDays: number, scope: PastorScopeKey = 'auto') => ['pastor-care-radar', quietDays, scope] as const,
  roster: () => ['pastor-roster'] as const,
  members: () => ['pastor-member'] as const,
  member: (memberId: number) => [...pastorKeys.members(), memberId] as const,
  briefing: (memberId: number) => ['pastor-briefing', memberId] as const,
  visits: () => ['pastor-visits'] as const,
  agenda: () => ['pastor-agenda'] as const,
  suggestions: (scope?: PastorScopeKey) =>
    scope ? (['pastor-suggestions', scope] as const) : (['pastor-suggestions'] as const),
  /** 교구 배정 — 배정·내 교구·교구별 성도 수 */
  parishes: () => ['pastor-parishes'] as const,
  handovers: () => ['pastor-handover'] as const,
  handoverPrepare: (parish: string | null) => ['pastor-handover', 'prepare', parish ?? ''] as const,
  handoverInbox: () => ['pastor-handover', 'inbox'] as const,
  reports: () => ['pastor-report'] as const,
  report: (week: number) => [...pastorKeys.reports(), week] as const,
  planProgress: () => ['pastor-plan-progress'] as const,
  sermonPrep: (years: number) => ['pastor-sermon-prep', years] as const,
  sermonOptions: () => ['pastor-sermon-options'] as const,
  /** 설교 메모 목록 — 설교 준비 요약 카드와 메모장 첫 화면이 같은 캐시를 쓴다 */
  notes: () => ['pastor-notes'] as const,
  noteList: (f: NoteFilters = {}) =>
    [...pastorKeys.notes(), f.q?.trim() ?? '', f.kind ?? null, f.tag ?? null, f.topic ?? null, f.book ?? null, !!f.unused] as const,
  relatedNotes: () => ['pastor-note-related'] as const,
  relatedNotesFor: (passage: string) => [...pastorKeys.relatedNotes(), passage] as const,
  noteAnalyze: (body: string, passage: string) => ['pastor-note-analyze', body, passage] as const,
  outlines: () => ['pastor-outlines'] as const,
  outlineAll: () => ['pastor-outline'] as const,
  outline: (outlineId: number) => [...pastorKeys.outlineAll(), outlineId] as const,
  outlineVersions: (outlineId: number) => ['pastor-outline-versions', outlineId] as const,
  outlineVersion: (outlineId: number, versionId: number) => ['pastor-outline-versions', outlineId, versionId] as const,
  /** 본문 작업대 — 본문 표기별 */
  sermonStudy: (ref: string) => ['pastor-sermon-study', ref] as const,
  /** 설교의 메아리 — null 은 '가장 최근 설교' */
  sermonEcho: (sermonId: number | null) => ['pastor-sermon-echo', sermonId] as const,
  /** 연구 브리프(AI) — 본문 표기별. 서버도 잠시 담아 두지만 화면 이동 사이엔 이 캐시로 */
  sermonBrief: (ref: string) => ['pastor-sermon-brief', ref] as const,
  weekPack: (outlineId: number) => ['pastor-week-pack', outlineId] as const,
  sermonBridge: (ref: string) => ['pastor-sermon-bridge', ref] as const,
  planInputs: (weeks: number, start: string | null) => ['pastor-plan-inputs', weeks, start] as const,
  /** 설교 준비실 입장 — 담임목사 여부(세션 동안 바뀌지 않아 한 번만) */
  studioAccess: () => ['pastor-studio-access'] as const,
}

/** 비로그인 랜딩 통계 티커 */
export const landingKeys = {
  stats: () => ['landing-stats'] as const,
}

/** 날씨 — main.tsx 가 'weather' 루트를 persist 에서 제외한다(며칠 전 기온이 먼저 뜨지 않게) */
export const weatherKeys = {
  all: ['weather'] as const,
  current: () => [...weatherKeys.all, 'current'] as const,
  sunday: (remaining: number) => [...weatherKeys.all, 'sunday', remaining] as const,
}

/** 장 오디오북 캐시 상태 — main.tsx 가 'bibleTts' 루트를 persist 에서 제외한다 */
export const bibleTtsKeys = {
  all: ['bibleTts'] as const,
  resolve: (bookNumber: number, chapter: number, voice: string) =>
    [...bibleTtsKeys.all, 'resolve', bookNumber, chapter, voice] as const,
}

/** 집중 기도 '오늘 품을 기도제목' 후보 — 내 기도·함께 기도 중·(들어온) 기도방을 한 번에 */
export const prayerFocusKeys = {
  all: ['prayer-focus'] as const,
  carry: (groupId: number | null) => [...prayerFocusKeys.all, 'carry', groupId ?? 'none'] as const,
}

/** 오늘의 교회 — 작년 오늘의 나 + 어제 우리 교회 (홈 묶음 today_church 조각이 심는다) */
export const todayChurchKeys = {
  all: ['today-church'] as const,
  today: () => [...todayChurchKeys.all, 'today'] as const,
}

/** 가입 정책(승인제 여부) — 가입 화면에서 한 번 */
export const authKeys = {
  all: ['auth'] as const,
  signupPolicy: () => [...authKeys.all, 'signup-policy'] as const,
  /** 켜져 있는 외부 로그인(카카오) — 로그인 화면이 버튼을 그릴지 정한다 */
  socialProviders: () => [...authKeys.all, 'social-providers'] as const,
}

/** 정원 테마 — 나무 화면·꾸미기 모달이 같은 캐시 */
export const gardenKeys = {
  all: ['garden'] as const,
  theme: () => [...gardenKeys.all, 'theme'] as const,
}

/** 문화교실 강좌·공지 */
export const cultureKeys = {
  all: ['culture'] as const,
  classes: () => [...cultureKeys.all, 'classes'] as const,
  /** 강좌 한 건(상세 전체) — 목록은 카드 칸만 싣는다 */
  classDetail: (id: number) => [...cultureKeys.all, 'class', id] as const,
  notices: () => [...cultureKeys.all, 'notices'] as const,
}

/** 내 일정 — /events 달력에 직접 적어 둔 한 줄 (본인만 보는 데이터라 main.tsx 에서 persist 제외) */
/** 의견 보내기 — 내가 보낸 의견(/feedback) · 의견 데스크(/admin/feedback) */
export const feedbackKeys = {
  all: ['feedback'] as const,
  mine: () => [...feedbackKeys.all, 'mine'] as const,
  admin: () => [...feedbackKeys.all, 'admin'] as const,
}

/** 화면 건강 — 성도 기기에서 난 오류 묶음(/admin/client-errors) */
export const clientErrorKeys = {
  all: ['clientErrors'] as const,
  admin: (days: number) => [...clientErrorKeys.all, 'admin', days] as const,
}

/** 말씀 카드 — 교회 카드 벽 · 쓰임새(/admin/photo-verse). 벽은 'infinite' 가 들어 있어 persist 에서 빠진다 */
export const photoVerseKeys = {
  all: ['photoVerse'] as const,
  wall: (mine: boolean) => [...photoVerseKeys.all, 'wall', 'infinite', mine ? 'mine' : 'all'] as const,
  walls: () => [...photoVerseKeys.all, 'wall'] as const,
  comments: (cardId: number) => [...photoVerseKeys.all, 'comments', cardId] as const,
  reported: () => [...photoVerseKeys.all, 'reported'] as const,
  stats: (days: number) => [...photoVerseKeys.all, 'stats', days] as const,
}

/** 성경 라디오 쓰임새(/admin/bible-radio) */
export const bibleRadioKeys = {
  all: ['bibleRadio'] as const,
  stats: (days: number) => [...bibleRadioKeys.all, 'stats', days] as const,
}

/** 성경 속 그 자리 — 쓰임새(/admin/bible-diorama)와 오병이어 자리의 떡 */
export const bibleDioramaKeys = {
  all: ['bibleDiorama'] as const,
  stats: (days: number) => [...bibleDioramaKeys.all, 'stats', days] as const,
  bread: () => [...bibleDioramaKeys.all, 'bread'] as const,
}

export const personalEventKeys = {
  all: ['personal-events'] as const,
  range: (startDate: string, endDate: string) => [...personalEventKeys.all, startDate, endDate] as const,
}

/** 행사 좌석 예약 — 훅(useSeatEvents)과 SSE 동기화(utils/seatLiveSync)가 같은 키를 쓴다 */
export const seatKeys = {
  all: ['seat-events'] as const,
  list: () => [...seatKeys.all, 'list'] as const,
  byEvent: (eventId: number) => [...seatKeys.all, 'by-event', eventId] as const,
  byEvents: () => [...seatKeys.all, 'by-event'] as const,
  adminList: () => [...seatKeys.all, 'admin'] as const,
  detail: (id: number) => [...seatKeys.all, 'detail', id] as const,
  reservations: (id: number) => [...seatKeys.all, 'reservations', id] as const,
}
