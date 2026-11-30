// 당회소식 — 당회(담임목사·장로 모임)가 정한 결정사항 공지.
// 레거시 게시판은 제목·본문 글이었지만 여기선 "회의 한 번 = 결정사항 목록"으로 받는다.
// 제목은 보통 회의일·종류로 만든다(레거시 제목 표기가 제각각이던 것 정리). 형식 밖의 글만 title 을 쓴다.

/** regular 정기 · special 임시 */
export type CouncilKind = 'regular' | 'special'

export interface CouncilItem {
  /** 결정 한 줄 — 예) 12월 성찬식은 12월 20일(주일) 오전 예배에 시행한다 */
  text: string
  /** 덧붙임 설명(선택) — 대상·장소·문의처 같은 둘째 줄. 서버는 없으면 null */
  detail?: string | null
}

export interface CouncilMeeting {
  id: number
  /** 회의일 YYYY-MM-DD(로컬 날짜, 시각 없음) */
  meeting_date: string
  kind: CouncilKind
  /** 비우면(null) 회의일·종류로 자동 — 레거시의 형식 밖 글("제13회 인천 정기노회")만 원래 제목 */
  title: string | null
  items: CouncilItem[]
  /** 자유 메모(선택) — 레거시 글처럼 항목으로 못 나눈 본문도 여기 */
  note: string
  views: number
  is_published: boolean
  /** 올린 날 */
  created_at: string
}

export const COUNCIL_KIND_LABEL: Record<CouncilKind, string> = { regular: '정기', special: '임시' }

const WD = ['일', '월', '화', '수', '목', '금', '토']

/** 'YYYY-MM-DD' → 로컬 자정 Date (toISOString 으로 다시 만들면 하루 밀린다 — UTC 혼용 주의) */
export const councilDate = (m: Pick<CouncilMeeting, 'meeting_date'>) => {
  const [y, mo, d] = m.meeting_date.split('-').map(Number)
  return new Date(y, mo - 1, d)
}

type TitleSource = Pick<CouncilMeeting, 'meeting_date' | 'kind'> & { title?: string | null }

/** 11월 임시 당회 결정사항 (제목을 따로 정했으면 그것) */
export const councilTitle = (m: TitleSource) =>
  m.title || `${councilDate(m).getMonth() + 1}월 ${COUNCIL_KIND_LABEL[m.kind]} 당회 결정사항`

/** 목록 한 줄용 — 11월 임시 당회 */
export const councilShortTitle = (m: TitleSource) =>
  m.title || `${councilDate(m).getMonth() + 1}월 ${COUNCIL_KIND_LABEL[m.kind]} 당회`

/** 저장 요청 — 서버가 빈 문자열을 null 로 정리한다 */
export interface CouncilPayload {
  meeting_date: string
  kind: CouncilKind
  title: string | null
  items: CouncilItem[]
  note: string
  is_published: boolean
}

export interface CouncilImportResult {
  found: number
  imported: number
  skipped: number
  failed: number[]
}

/** 2026.11.15 (주일) */
export const councilDotDate = (d: Date) =>
  `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} (${
    d.getDay() === 0 ? '주일' : WD[d.getDay()]
  })`

export const councilWeekday = (d: Date) => (d.getDay() === 0 ? '주일' : WD[d.getDay()])

/**
 * 붙여넣은 글 → 결정사항 목록 (백엔드 레거시 가져오기 council_legacy_import.split_body 와 같은 규칙).
 * "1. …" "1) …" "① …" 줄이 있으면 그 줄만 새 항목 — "- 대상: …" 같은 줄은 앞 항목의 덧붙임.
 * 번호 줄이 없으면 "- …" "• …" 줄이 항목, 그것도 없으면 줄마다 한 항목.
 */
const NUM = /^\s*(?:\d{1,2}\s*[.)]|[①-⑳])\s*/
const BULLET = /^\s*[-•·*]\s*/
export const splitCouncilItems = (raw: string): CouncilItem[] => {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const MARK = lines.some((l) => NUM.test(l)) ? NUM : BULLET
  if (!lines.some((l) => MARK.test(l))) return lines.map((text) => ({ text }))
  const out: CouncilItem[] = []
  for (const line of lines) {
    if (MARK.test(line) || out.length === 0) {
      out.push({ text: line.replace(MARK, '').trim() })
    } else {
      const last = out[out.length - 1]
      last.detail = last.detail ? `${last.detail}\n${line}` : line
    }
  }
  return out.filter((it) => it.text)
}
