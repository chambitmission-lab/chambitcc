/* 전체 메뉴용 라인 아이콘 — 스트로크 1.6의 Lucide 계열 톤.
   아이콘 폰트(material-icons)를 쓰지 않아 메뉴를 열 때 글리프가 늦게 뜨는 일이 없다. */

export type IconProps = { className?: string }

/* 관리자 메뉴 아이콘(AdminIcons.tsx)도 같은 규격을 공유한다 */
export const Svg = ({ children, className }: IconProps & { children: React.ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.6}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className ?? 'w-[22px] h-[22px]'}
    aria-hidden="true"
  >
    {children}
  </svg>
)

/* 소개 — 십자가를 얹은 교회 */
const IconChurch = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 2v4" />
    <path d="M10 4h4" />
    <path d="M12 6 5 11v10h14V11l-7-5Z" />
    <path d="M10 21v-5h4v5" />
  </Svg>
)

/* 인사말 — 담임목사가 건네는 편지 */
const IconLetter = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="m3.5 7 7.4 5.3a2 2 0 0 0 2.2 0L20.5 7" />
  </Svg>
)

/* 목회비전 — 나침반(교회가 향하는 방향) */
const IconCompass = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9z" />
  </Svg>
)

/* 층별 안내 — 층이 나뉜 건물 */
const IconFloors = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M5 9h14M5 15h14" />
    <path d="M10.5 21v-3h3v3" />
  </Svg>
)

/* 발자취 — 이어지는 길 */
const IconTrail = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="6" cy="6.5" r="2.5" />
    <circle cx="18" cy="17.5" r="2.5" />
    <path d="M8.5 6.5H14a3 3 0 0 1 0 6h-4a3 3 0 0 0 0 6h5.5" />
  </Svg>
)

/* 예배 — 십자가 아래 모인 사람들 */
const IconWorship = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 2v8" />
    <path d="M9 4.5h6" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </Svg>
)

/* 일정 — 달력 */
const IconCalendar = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="16" rx="2.5" />
    <path d="M8 3v4M16 3v4M3 10h18" />
    <path d="M8 14.5h.01M12 14.5h.01M16 14.5h.01" />
  </Svg>
)

/* 문화교실 — 학사모 */
const IconCap = (p: IconProps) => (
  <Svg {...p}>
    <path d="m22 9-10-5L2 9l10 5 10-5Z" />
    <path d="M6 11.5V16c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-4.5" />
  </Svg>
)

/* 설교 — 마이크 */
const IconMic = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="2" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <path d="M12 18v3" />
    <path d="M9 21h6" />
  </Svg>
)

/* 성경 — 십자가가 새겨진 책 */
const IconBible = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v16H6.5A2.5 2.5 0 0 0 4 20.5V4.5Z" />
    <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v4H6.5A2.5 2.5 0 0 1 4 20.5Z" />
    <path d="M12 6v5" />
    <path d="M9.8 8h4.4" />
  </Svg>
)

/* 칼럼 — 편지를 쓰는 펜 */
const IconPen = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 20h9" />
    <path d="M16.4 3.6a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.4 3.6Z" />
  </Svg>
)

/* 내 그룹 — 사람들 */
const IconUsers = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="8.5" cy="7" r="3.5" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.3a4 4 0 0 1 0 7.4" />
  </Svg>
)

/* 선교 현황 — 지구 */
const IconGlobe = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z" />
  </Svg>
)

/* 소식 — 확성기 */
const IconMegaphone = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 11v2a1 1 0 0 0 1 1h2l9 5V5L6 10H4a1 1 0 0 0-1 1Z" />
    <path d="M18.5 8.8a4.6 4.6 0 0 1 0 6.4" />
    <path d="M7 14.5V19" />
  </Svg>
)

/* 성경 칭호 — 훈장 */
const IconMedal = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="9" r="6" />
    <path d="M8.2 13.9 7 22l5-3 5 3-1.2-8.1" />
  </Svg>
)

/* 바이블 퀘스트 — 주사위 (보드게임) */
const IconDice = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="3" width="18" height="18" rx="3.5" />
    <circle cx="8.2" cy="8.2" r="1.15" fill="currentColor" stroke="none" />
    <circle cx="15.8" cy="8.2" r="1.15" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none" />
    <circle cx="8.2" cy="15.8" r="1.15" fill="currentColor" stroke="none" />
    <circle cx="15.8" cy="15.8" r="1.15" fill="currentColor" stroke="none" />
  </Svg>
)

/* 말씀 필사 — 깃펜과 써 내려간 줄 */
const IconQuill = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 3.5c-6.5.6-11.4 5.3-12.7 12.2L6.4 20" />
    <path d="M20 3.5c-.8 4.7-3.6 8.4-8.4 10.3" />
    <path d="M9.4 12.4h4.2" />
    <path d="M4 20.5h7" />
  </Svg>
)

/* 응답의 전당 — 반짝임 */
const IconSparkle = (p: IconProps) => (
  <Svg {...p}>
    <path d="M11 3.2 12.7 8.3 17.8 10 12.7 11.7 11 16.8 9.3 11.7 4.2 10 9.3 8.3 11 3.2Z" />
    <path d="M18 15.2l.75 1.9 1.9.75-1.9.75-.75 1.9-.75-1.9-1.9-.75 1.9-.75.75-1.9Z" />
  </Svg>
)

/* 누군가의 기도 — 불 켜진 초 */
const IconCandle = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 2.6c1.5 2 3 3.4 3 5.5a3 3 0 0 1-6 0c0-1.6 1-2.6 1.7-4 .4.8.8 1.1 1.2 1.3.2-1 .2-1.9.1-2.8Z" />
    <rect x="8.6" y="12.6" width="6.8" height="8.4" rx="1.6" />
    <path d="M6 21h12" />
  </Svg>
)

/* 동행 — 나란히 찍힌 두 발자국 */
const IconFootsteps = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="8" cy="8.5" rx="2.6" ry="4" />
    <path d="M6.6 15.2a1.6 1.6 0 0 0 2.8 0" />
    <ellipse cx="16" cy="11.5" rx="2.6" ry="4" />
    <path d="M14.6 18.2a1.6 1.6 0 0 0 2.8 0" />
  </Svg>
)

/* 우리반 알림장 — 종이 달린 알림판 */
const IconClassNote = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="4.5" width="16" height="16.5" rx="2.5" />
    <path d="M9 4.5V3M15 4.5V3" />
    <path d="M8 10h8" />
    <path d="M8 13.5h8" />
    <path d="M8 17h4.5" />
  </Svg>
)

/* 내 정보 — 사람 */
export const IconPerson = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" />
  </Svg>
)

/* 조직도 — 하나에서 갈라지는 조직 트리 */
const IconOrgChart = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="3" width="6" height="4.5" rx="1.2" />
    <rect x="3" y="16.5" width="6" height="4.5" rx="1.2" />
    <rect x="15" y="16.5" width="6" height="4.5" rx="1.2" />
    <path d="M12 7.5v3.5" />
    <path d="M6 16.5V13h12v3.5" />
  </Svg>
)

/* 사역과 섬김 — 두 손이 받쳐 든 마음 (섬기는 사람들=사진 카드, 조직도=상자) */
const IconServe = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 12.2c-1.9-1.5-3.6-2.9-3.6-4.7A2 2 0 0 1 12 6.4a2 2 0 0 1 3.6 1.1c0 1.8-1.7 3.2-3.6 4.7Z" />
    <path d="M2.5 14.5 6 13l4.2 2.6h3.3a1.4 1.4 0 0 1 0 2.8H10" />
    <path d="M13.8 18.4h1.7l4.6-2.6a1.4 1.4 0 0 1 1.4 2.4L15.6 21H8.5l-6-1.7" />
  </Svg>
)

/* 섬기는 사람들 — 사진 카드 위의 한 사람 (조직도는 상자, 소그룹은 두 사람) */
const IconPeopleCard = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="3.2" />
    <circle cx="12" cy="10" r="2.6" />
    <path d="M7.6 17.4a4.6 4.6 0 0 1 8.8 0" />
  </Svg>
)

/* 예그리나 — 인화지에 담긴 풍경 한 장 */
const IconPhotoDiary = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="3" width="16" height="18" rx="2" />
    <path d="M4 16.5h16" />
    <path d="m4.5 14 4-4.2 3.2 3.2 2.1-2 5.7 5" />
    <circle cx="15" cy="7.4" r="1.3" />
  </Svg>
)

/* 오시는 길 — 위치 핀 */
const IconPin = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </Svg>
)

/* 교육과 훈련 — 펼친 책 위 새싹 */
const IconSeedBook = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 6.5c2.5-1.2 5-1.2 8 .5v12c-3-1.7-5.5-1.7-8-.5z" />
    <path d="M21 6.5c-2.5-1.2-5-1.2-8 .5v12c3-1.7 5.5-1.7 8-.5z" />
    <path d="M12 7V3.5M12 3.5c-1.8 0-2.6-1-2.6-1s.8 2 2.6 2M12 3.5c1.8 0 2.6-1 2.6-1s-.8 2-2.6 2" />
  </Svg>
)

/* 설문조사 — 클립보드에 체크 */
const IconSurvey = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 4.5H6.6A1.6 1.6 0 0 0 5 6.1v13.3A1.6 1.6 0 0 0 6.6 21h10.8a1.6 1.6 0 0 0 1.6-1.6V6.1A1.6 1.6 0 0 0 17.4 4.5H16" />
    <rect x="8" y="3" width="8" height="3.2" rx="1.1" />
    <path d="M9.3 12.2l1.6 1.6 3.8-3.8" />
    <path d="M9.3 17.4h5.4" />
  </Svg>
)

/* 오늘의 교회 — 작년 오늘에서 도착한 편지(봉투 + 반짝임) */
const IconTodayLetter = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="7" width="15" height="12" rx="2.2" />
    <path d="m3.5 8.6 6.4 4.5a1.8 1.8 0 0 0 2.1 0l6.4-4.5" />
    <path d="M19.5 2.5v4M17.5 4.5h4" />
  </Svg>
)

/* 좌석 예약 — 극장 의자 */
const IconSeat = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6.5 11V6.5A2.5 2.5 0 0 1 9 4h6a2.5 2.5 0 0 1 2.5 2.5V11" />
    <path d="M4.5 11.5a1.5 1.5 0 0 1 3 0V14h9v-2.5a1.5 1.5 0 0 1 3 0V16a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4.5 16z" />
    <path d="M7 17.5V20M17 17.5V20" />
  </Svg>
)

export const NAV_ICONS = {
  about: IconChurch,
  greeting: IconLetter,
  vision: IconCompass,
  visit: IconPin,
  floors: IconFloors,
  organization: IconOrgChart,
  serve: IconServe,
  people: IconPeopleCard,
  yegrina: IconPhotoDiary,
  history: IconTrail,
  worship: IconWorship,
  events: IconCalendar,
  culture: IconCap,
  education: IconSeedBook,
  sermon: IconMic,
  bible: IconBible,
  ministry: IconPen,
  myGroups: IconUsers,
  classNote: IconClassNote,
  missionStatus: IconGlobe,
  news: IconMegaphone,
  garden: IconMedal,
  bluemarble: IconDice,
  bibleTyping: IconQuill,
  answeredPrayers: IconSparkle,
  intercession: IconCandle,
  survey: IconSurvey,
  seats: IconSeat,
  todayChurch: IconTodayLetter,
  companion: IconFootsteps,
  handwritingContest: IconQuill,
} as const

export type NavIconKey = keyof typeof NAV_ICONS

/* 관리자 메뉴에서도 같은 초를 쓴다 */
export { IconCandle }
