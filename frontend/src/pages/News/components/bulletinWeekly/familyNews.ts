// 교우 소식 본문 나누기 — "출산 / … (2교구 …)" 처럼 머리말 빗금으로 갈리는 줄을 묶음으로 읽는다.
//   출산 / 최지은 성도(조성호 성도) 득남 (2교구 9지구 이현정 구역, 28여/부부선)
//   결혼 / 이왕희 집사(김형춘 집사)의 딸 이어진 양 (3교구 …)
//   조용호 성도(맹정호 권사)의 아들 조형준 군 (2교구 …)      ← 머리말 없는 줄은 앞 묶음의 다음 건
//   12월 5일(토) 오후 2시, 센트럴파크호텔 웨딩홀 7층 워터폴홀  ← 날짜로 시작하면 바로 위 건의 일시·장소
//   (결혼이 두 건이면 날짜 줄도 두 번 — 묶음 끝에 몰지 않고 각 건 아래에 붙인다)
// 주보 '이번 주' 시트와 소식 요약 카드(parseNewsDigest)가 이 한 곳을 같이 쓴다.
//   장례 / 이선숙 권사 모친상 (2교구 8지구 임선옥 구역, 11여)
// 첫 줄이 머리말이 아니면(평범한 안내문) null — 시트는 원래대로 문단으로 보여 준다.

export type FamilyTone = 'joy' | 'sorrow' | 'plain'

export interface FamilyEntry {
  /** "최지은 성도(조성호 성도) 득남" */
  text: string
  /** 끝 괄호 속 소속 — "2교구 9지구 이현정 구역 · 28여/부부선" */
  meta: string | null
  /** 바로 아래 날짜 줄 — "12월 5일(토) 오후 2시, 센트럴파크호텔 …" */
  when: string | null
}

export interface FamilyGroup {
  label: string
  tone: FamilyTone
  entries: FamilyEntry[]
}

const GROUP_LINE_RE = /^([가-힣]{1,6})\s*\/\s*(\S.*)$/
const DATE_LEAD_RE = /^(?:\d{1,2}\s*월\s*\d{1,2}\s*일?\s*\(|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*\/\s*\d{1,2}\s*\()/
const JOY_RE = /출산|득남|득녀|결혼|혼인|약혼|돌|입학|졸업|합격|취업|개업|이사|임직|세례|환영|등록/
const SORROW_RE = /장례|부고|소천|별세|위로|조문|입원|수술|투병|병상/

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

export const familyTone = (label: string): FamilyTone =>
  SORROW_RE.test(label) ? 'sorrow' : JOY_RE.test(label) ? 'joy' : 'plain'

const parseEntry = (raw: string): FamilyEntry => {
  const text = clean(raw)
  // 끝 괄호(소속·구역)는 아래 작은 줄로 — 앞 괄호 "(조성호 성도)"는 이름의 일부라 둔다
  const paren = /\s*\(([^()]+)\)\s*$/.exec(text)
  if (paren && paren.index > 0) {
    return {
      text: clean(text.slice(0, paren.index)),
      meta: clean(paren[1].replace(/\s*,\s*/g, ' · ').replace(/\.\s+/g, ' · ')),
      when: null,
    }
  }
  return { text, meta: null, when: null }
}

export const parseFamilyNews = (body: string): FamilyGroup[] | null => {
  const rows = body.split('\n').map(clean).filter(Boolean)
  if (!rows.length || !GROUP_LINE_RE.test(rows[0])) return null
  const groups: FamilyGroup[] = []
  for (const row of rows) {
    const g = GROUP_LINE_RE.exec(row)
    if (g) {
      groups.push({ label: g[1], tone: familyTone(g[1]), entries: [parseEntry(g[2])] })
      continue
    }
    const cur = groups[groups.length - 1]
    const last = cur.entries[cur.entries.length - 1]
    if (DATE_LEAD_RE.test(row)) last.when = last.when ? `${last.when} ${row}` : row
    else cur.entries.push(parseEntry(row))
  }
  return groups
}
