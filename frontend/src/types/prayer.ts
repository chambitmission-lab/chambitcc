// 주간 기도 스토리 감정 키 (백엔드 ALLOWED_EMOTIONS와 동기화)
export type PrayerEmotion =
  | 'tired'
  | 'anxious'
  | 'grateful'
  | 'sad'
  | 'lonely'
  | 'angry'
  | 'hopeful'
  | 'confused'

// Prayer 관련 타입 정의
export interface Prayer {
  id: number
  display_name: string
  avatar_url?: string | null // 작성자 프로필 사진 (익명/별명이면 null)
  glow_level?: number // 작성자 등불 레벨 0~10 — 사진 둘레 후광 (익명/별명이면 0)
  title?: string | null  // 제목 (선택 — 없으면 내용만)
  content: string
  title_en?: string  // 한글→영어 번역 제목
  content_en?: string  // 한글→영어 번역 내용
  title_ko?: string  // 영어→한글 번역 제목
  content_ko?: string  // 영어→한글 번역 내용
  original_language?: string  // 원본 언어 코드 (ko, en, vi 등)
  prayer_count: number
  reply_count: number
  is_prayed: boolean
  is_owner?: boolean  // 내가 작성한 기도인지
  is_answered?: boolean  // 기도 응답 여부
  answered_at?: string  // 응답 시간
  testimony?: string  // 간증 내용
  emotion?: PrayerEmotion  // 감정 태그 (주간 스토리용)
  /** 프론트 전용 — 등록 직후 서버 응답 전의 임시 카드(가짜 id). 카드는 이 동안 눌리지 않는다 */
  pending?: boolean
  created_at: string
  time_ago: string
  recommended_verses?: RecommendedVerses  // 성경 구절 추천 (목록 응답에는 없음 — 아래 count 로 배지만 그린다)
  recommended_verses_count?: number  // 추천 구절 개수 (목록 응답용, 전문은 상세에서)
  group_id?: number  // 소그룹 ID (null이면 전체 공개)
  group?: PrayerGroup  // 소그룹 정보
  is_private?: boolean  // 나만 보는 기도 (비밀기도) — 작성자에게만 내려온다
  // 목사님과 함께 — is_private 위에 얹힌다. 작성자와 목회자에게만 내려온다
  shared_with_pastor?: boolean
  /** 함께 기도한 사람 얼굴(최근 5명) — 상세 응답에만. 이름 없이 사진/첫 글자 */
  prayed_by?: PrayedByUser[]
}

export interface PrayedByUser {
  avatar_url?: string | null
  initial: string
  is_me: boolean
}

export interface PrayerDetailResponse {
  success: boolean
  data: Prayer
}

export interface PrayerListResponse {
  success: boolean
  data: {
    items: Prayer[]
    page: number
    limit: number
    total: number       // 필터 기준 전체 건수
    has_next?: boolean  // 다음 페이지 존재 여부 (구버전 백엔드 응답에는 없을 수 있음)
  }
}

export interface CreatePrayerRequest {
  title?: string  // 제목 (선택)
  content: string
  display_name?: string  // 선택 (기본값: "익명")
  is_fully_anonymous: boolean
  group_id?: number  // 소그룹 ID (선택)
  is_private?: boolean  // 나만 보기 — true면 group_id는 서버가 무시
  shared_with_pastor?: boolean  // 목사님과 함께 — 서버가 is_private 도 강제한다
  emotion?: PrayerEmotion  // 감정 태그 (선택)
}

// 성경 구절 추천 타입
export interface BibleVerse {
  reference: string  // 예: "마태복음 11:28"
  text: string       // 성경 구절 내용
  message: string    // 적용 메시지
}

// 기도에 명확한 미래 사건(수능·수술·취업 등)이 담긴 경우에만 AI가 만들어주는
// 타임캡슐 초대 — 묵상 마지막 화면에서 "미래의 나에게 편지"로 이어진다
export interface CapsuleSuggestion {
  invite: string       // "수능을 마친 미래의 나에게 편지를 남겨보시겠어요?"
  hook?: string        // "수능을 준비하고 계시는군요"
  title?: string       // 편지 제목 제안
  open_date?: string   // 개봉일 제안 (YYYY-MM-DD)
  open_label?: string  // 개봉일 별칭 ("수능을 마친 날")
}

export interface RecommendedVerses {
  summary: string           // 기도 주제 요약
  verses: BibleVerse[]      // 추천 성경 구절 목록
  language: string          // 언어 코드 (ko, en 등)
  capsule_suggestion?: CapsuleSuggestion | null  // 타임캡슐 초대 (조건부 — 관리자 큐레이션 응답엔 없음)
}

export interface PrayerResponse {
  success: boolean
  message: string
  data: Prayer  // 이제 prayer 객체가 바로 data에 있음
  processing?: boolean  // 백그라운드 처리 중 여부
}

export type SortType = 'popular' | 'latest'

// 'pastoral' — 목양 기도함('목사님과 함께'로 올라온 기도). 목회자 전용, 서버가 403 으로 지킨다
export type PrayerFilterType = 'all' | 'my_prayers' | 'prayed_by_me' | 'pastoral'

// Reply 관련 타입 정의
export interface Reply {
  id: number
  display_name: string
  avatar_url?: string | null // 작성자 프로필 사진 (익명/별명이면 null)
  glow_level?: number // 작성자 등불 레벨 0~10 — 사진 둘레 후광 (익명/별명이면 0)
  content: string
  created_at: string
  time_ago: string
  is_owner?: boolean   // 내가 작성한 댓글 여부 (로그인 시)
  is_edited?: boolean  // 수정된 댓글 여부
  is_pastor?: boolean  // 목양 기도에 달린 목회자의 답글 (공개 기도에서는 항상 false)
}

export interface ReplyListResponse {
  success: boolean
  data: {
    items: Reply[]
    page: number
    limit: number
  }
}

export interface CreateReplyRequest {
  content: string
  display_name?: string  // 선택 (기본값: "익명")
}

export interface UpdateReplyRequest {
  content: string
}

export interface ReplyResponse {
  success: boolean
  message: string
  data: Reply
}

// 소그룹(기도방) 관련 타입 정의
export interface GroupTheme {
  id: number  // 상황별 성구 카테고리 id
  name: string
  icon: string  // material icon name
  color: string  // hex
}

export interface GroupThemeVerse {
  book_name_ko: string
  chapter: number
  verse: number
  text: string
}

// 그룹 공개 설정 — private(초대만) / public(바로 가입) / approval(신청 승인)
export type GroupVisibility = 'private' | 'public' | 'approval'

// 내 그룹 목록 가사 카드의 최근 기도 한 줄 (my-groups에서만, 골방·신고 기도 제외)
export interface GroupRecentPrayer {
  id: number
  text: string           // 제목 또는 본문 첫 줄 (최대 80자)
  author_name: string    // 익명 기도는 "익명"
  is_anonymous: boolean
  prayed_count: number
  is_answered: boolean
  created_at: string
}

// 오늘 이 방을 위해 기도(체크인)한 식구 얼굴
export interface GroupTodayFace {
  name: string
  avatar_url?: string | null
}

export interface PrayerGroup {
  id: number
  name: string
  description?: string
  icon?: string  // 이모지 또는 아이콘 이름
  photo_url?: string | null  // 방의 얼굴 사진 — 있으면 icon 대신 (2026-12-15)
  member_count: number
  prayer_count: number
  answered_count?: number  // 응답된 기도 수
  prayed_count?: number  // '함께 기도했어요' 총 횟수 (상세에서만)
  theme?: GroupTheme | null
  theme_verse?: GroupThemeVerse | null  // 오늘의 성구 (상세에서만)
  is_member: boolean
  is_admin: boolean
  is_pinned?: boolean  // 내 목록 위에 고정(나에게만) — /prayer-groups/my 에서만 온다
  created_at: string
  invite_code?: string  // 관리자만 볼 수 있음
  visibility?: GroupVisibility
  prayer_time?: string | null  // "HH:MM"(KST) — 함께 기도 시간
  my_join_request_status?: 'pending' | 'approved' | 'rejected' | null  // 둘러보기용
  // 내 그룹 리스트의 활동 신호 (my-groups에서만, 구버전 백엔드엔 없음 — 폴백 필수)
  new_prayers_week?: number | null      // 최근 7일 새 기도 수
  checkins_today?: number | null        // 오늘 체크인한 멤버 수
  my_checked_in_today?: boolean | null  // 내가 오늘 체크인했는지
  last_activity_at?: string | null      // 마지막 활동(기도 등록·체크인) 시각
  recent_prayers?: GroupRecentPrayer[] | null  // 목록 가사 카드용 최근 기도 (최대 3)
  today_faces?: GroupTodayFace[] | null        // 오늘 기도한 식구 얼굴 (최대 4)
}

// 초대 링크 랜딩용 미리보기
export interface PrayerGroupPreview {
  id: number
  name: string
  description?: string
  icon?: string
  photo_url?: string | null
  member_count: number
  prayer_count: number
  answered_count: number
  member_names: string[]
  theme?: GroupTheme | null
  theme_verse?: GroupThemeVerse | null
  is_member: boolean
}

export interface GroupListResponse {
  success: boolean
  data: {
    items: PrayerGroup[]
    total: number
  }
}

export interface CreateGroupRequest {
  name: string
  description?: string
  icon?: string
  theme_category_id?: number | null
  visibility?: GroupVisibility
}

export interface UpdateGroupRequest {
  name?: string
  description?: string
  icon?: string
  theme_category_id?: number | null  // 0 = 테마 해제
  visibility?: GroupVisibility
  prayer_time?: string  // "" = 해제, "HH:MM" = 설정
}

export interface JoinGroupRequest {
  invite_code: string
}

export interface GroupMember {
  id: number
  user_id: number
  username: string
  display_name: string
  avatar_url?: string | null
  is_admin: boolean
  joined_at: string
}

// 이번 주 다이제스트 (그룹 홈 요약 카드)
export interface GroupDigestDay {
  date: string  // YYYY-MM-DD (KST)
  count: number
  me: boolean
}

export interface GroupDigest {
  new_prayers_week: number
  answered_week: number
  checkins_today: number
  my_checked_in: boolean
  week_days: GroupDigestDay[]
  checkin_names_today: string[]
}

// 승인제 가입 신청 (관리자 목록)
export interface GroupJoinRequestItem {
  id: number
  user_id: number
  display_name: string
  avatar_url?: string | null
  message?: string | null
  status: string
  created_at: string
}

// 리더 케어 신호 — 한동안 소식 없는 멤버
export interface GroupCareMember {
  user_id: number
  display_name: string
  avatar_url?: string | null
  last_active_at?: string | null
  days_inactive?: number | null
}

export interface GroupMembersResponse {
  success: boolean
  data: {
    items: GroupMember[]
    total: number
  }
}
