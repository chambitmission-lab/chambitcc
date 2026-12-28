// 사역과 섬김 (/serve) — 화면이 쓰는 모양으로 데이터를 다듬는 순수 함수들
//
// 서버(/church-org/serve)는 조직도와 같은 표를 그대로 준다. 화면은 여기서
//   - 이름 문자열('구하서 · 천영구 장로 / 김장겸 집사')을 사람 단위로 쪼개고
//   - 위원회 아래 국·부서를 '묶음'으로 고르고
//   - 사람 → 섬기는 모든 자리 색인(이름을 누르면 켜지는 자리)을 만든다.
// 찾기는 초성(ㄱㅇㄱ → 김영기)도 받는다.
import type { OrgUnit, ServeData, StaffEntry } from '../../types/organization'

export type SectionId = 'mission' | 'service' | 'parish' | 'campaign'

// ── 이름 ──────────────────────────────────────────────────────────────

/** '김윤희A' → '김윤희', '박상호B 장로' → '박상호 장로' — 한글 이름 바로 뒤 대문자 한 글자(동명이인 표시)만 뗀다 */
export const displayNames = (names: string): string =>
  names.replace(/([가-힣]{2,4})[A-Z](?=$|[\s/·,)])/g, '$1')

const TITLE_RE = /^(담임목사|목사|전도사|장로|권사|집사)$/
const SERVICE_PREFIX_RE = /^\d부$/
// 사람 이름처럼 생겼지만 모임 이름인 낱말('아가페 중창단', '…기도방 회원')
const GROUP_WORD_RE = /(중창단|장로회|권사회|선교회|기도방|찬양대|회원)$/
const isNameToken = (t: string) => /^[가-힣]{2,4}$/.test(t) && !GROUP_WORD_RE.test(t)

export type NamePart =
  | { kind: 'person'; name: string; title: string; prefix: string }
  | { kind: 'text'; text: string }

/**
 * 이름 문자열 → 사람 조각. '/' 로 나뉜 묶음마다 맨 끝 직함은 묶음 전체에 붙는다.
 *   '구하서 · 천영구 장로 / 김장겸 집사' → 구하서 장로, 천영구 장로, 김장겸 집사
 *   '김영기 / 2부 김영기'               → 김영기, (2부) 김영기
 *   '임현옥 / 은퇴장로회'                → 임현옥, [글] 은퇴장로회
 */
export const parseNames = (raw: string | null | undefined): NamePart[] => {
  if (!raw) return []
  const out: NamePart[] = []
  for (const group of displayNames(raw).split('/')) {
    const tokens = group.split(/[\s·,]+/).filter(Boolean)
    if (tokens.length === 0) continue
    if (!tokens.every((t) => isNameToken(t) || TITLE_RE.test(t) || SERVICE_PREFIX_RE.test(t))) {
      out.push({ kind: 'text', text: group.trim() })
      continue
    }
    const groupTitle = TITLE_RE.test(tokens[tokens.length - 1]) ? tokens[tokens.length - 1] : ''
    const start = out.length
    let prefix = ''
    for (const t of tokens) {
      if (SERVICE_PREFIX_RE.test(t)) {
        prefix = t
      } else if (TITLE_RE.test(t)) {
        // '남성민 목사 · 김은정 전도사' 처럼 이름마다 붙은 직함은 바로 앞 사람 것
        const last = out[out.length - 1]
        if (out.length > start && last.kind === 'person') last.title = t
      } else {
        out.push({ kind: 'person', name: t, title: groupTitle, prefix })
        prefix = ''
      }
    }
  }
  return out
}

/** 사람 조각을 한 줄 글로 — '남성민 목사 · 김은정 전도사' */
export const plainNames = (raw: string | null | undefined): string =>
  parseNames(raw)
    .map((p) => (p.kind === 'text' ? p.text : [p.prefix, p.name, p.title].filter(Boolean).join(' ')))
    .join(' · ')

/** 팀원 명단처럼 로그인해야 이름이 오는 줄 */
export const isLocked = (s: StaffEntry) => s.members_only && !s.names

const namesOf = (raw: string | null | undefined) =>
  parseNames(raw).flatMap((p) => (p.kind === 'person' ? [p.name] : []))

/** 여러 줄에 걸친 사람 이름(중복 없이, 나온 순서대로) */
export const namesInStaff = (staff: StaffEntry[]): string[] => [...new Set(staff.flatMap((s) => namesOf(s.names)))]

// ── 위원회 ────────────────────────────────────────────────────────────

export interface DeptGroup {
  /** 국 이름 — 머리말이 필요 없으면 null */
  name: string | null
  staff: StaffEntry[]
  depts: OrgUnit[]
}

export interface Committee {
  unit: OrgUnit
  groups: DeptGroup[]
  depts: OrgUnit[]
  people: string[]
}

/** 위원회 아래를 묶음으로 — 국 아닌 부서끼리는 한 묶음, 담당자 없는 국 하나뿐이면(예배국) 머리말을 생략 */
export const shapeCommittee = (unit: OrgUnit): Committee => {
  const groups: DeptGroup[] = []
  for (const child of unit.children) {
    if (child.unit_type === 'bureau') {
      groups.push({ name: child.name, staff: child.staff, depts: child.children })
    } else {
      const last = groups[groups.length - 1]
      if (last && last.name === null) last.depts.push(child)
      else groups.push({ name: null, staff: [], depts: [child] })
    }
  }
  const bureaus = groups.filter((g) => g.name !== null)
  if (bureaus.length === 1 && bureaus[0].staff.length === 0) bureaus[0].name = null
  const depts = groups.flatMap((g) => g.depts)
  const people = namesInStaff([...unit.staff, ...groups.flatMap((g) => g.staff), ...depts.flatMap((d) => d.staff)])
  return { unit, groups, depts, people }
}

// ── 사람 색인 ─────────────────────────────────────────────────────────

export interface Place {
  section: SectionId
  /** 섬기는 자리 이름 — 부서·국·위원회·교구·선교부 */
  unit: string
  /** 그 자리의 맡은 일 — 부장·총무 등, 비었으면 '섬김' */
  role: string
  /** 화면에서 찾아갈 곳 */
  committeeId?: number
  parishId?: number
  /** 위원회 안의 부서면 위원회 이름 */
  top?: string
}

export interface Person {
  name: string
  title: string
  places: Place[]
}

export interface ServeModel {
  society: OrgUnit | null
  missionDepts: OrgUnit[]
  missionPeople: string[]
  committees: Committee[]
  parishes: OrgUnit[]
  deptTotal: number
  people: Map<string, Person>
  /** 가나다순 */
  sorted: Person[]
  membersVisible: boolean
}

export const buildServeModel = (data: ServeData): ServeModel => {
  const society = data.mission[0] ?? null
  const missionDepts = society?.children ?? []
  const committees = data.committees.map(shapeCommittee)
  const people = new Map<string, Person>()

  const add = (raw: string | null, role: string, place: Omit<Place, 'role'>) => {
    for (const p of parseNames(raw)) {
      if (p.kind !== 'person') continue
      let person = people.get(p.name)
      if (!person) {
        person = { name: p.name, title: '', places: [] }
        people.set(p.name, person)
      }
      if (p.title && !person.title) person.title = p.title
      const r = role || (p.prefix ? `${p.prefix} 담당` : '섬김')
      if (!person.places.some((x) => x.unit === place.unit && x.role === r)) person.places.push({ ...place, role: r })
    }
  }

  if (society) {
    society.staff.forEach((s) => add(s.names, s.role, { section: 'mission', unit: society.name }))
    missionDepts.forEach((d) => d.staff.forEach((s) => add(s.names, s.role, { section: 'mission', unit: d.name, top: society.name })))
  }
  for (const c of committees) {
    const base = { section: 'service' as const, committeeId: c.unit.id }
    c.unit.staff.forEach((s) => add(s.names, s.role, { ...base, unit: c.unit.name }))
    for (const g of c.groups) {
      if (g.name) g.staff.forEach((s) => add(s.names, s.role, { ...base, unit: g.name!, top: c.unit.name }))
      g.depts.forEach((d) => d.staff.forEach((s) => add(s.names, s.role || '부서 대표', { ...base, unit: d.name, top: c.unit.name })))
    }
  }
  data.parishes.forEach((p) => p.staff.forEach((s) => add(s.names, s.role === '담당' ? '담당 교역자' : s.role, { section: 'parish', unit: p.name, parishId: p.id })))

  return {
    society,
    missionDepts,
    missionPeople: society ? namesInStaff([...society.staff, ...missionDepts.flatMap((d) => d.staff)]) : [],
    committees,
    parishes: data.parishes,
    deptTotal: committees.reduce((n, c) => n + c.depts.length, 0),
    people,
    sorted: [...people.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko')),
    membersVisible: data.members_visible,
  }
}

// ── 찾기 (초성 포함) ──────────────────────────────────────────────────

const CHOSEONG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'

/** '김영기' → 'ㄱㅇㄱ' (한글 음절이 아니면 그대로) */
export const choseong = (s: string): string =>
  Array.from(s, (ch) => {
    const code = ch.charCodeAt(0) - 0xac00
    return code >= 0 && code < 11172 ? CHOSEONG[Math.floor(code / 588)] : ch
  }).join('')

export const isChoseongQuery = (q: string) => /^[ㄱ-ㅎ]+$/.test(q)

/** 찾는 말이 시작하는 위치(없으면 -1). 초성만 쳤으면 초성끼리 비교 — 음절과 자리가 1:1 이라 위치도 같다 */
export const matchIndex = (text: string, q: string): number => {
  if (!q) return -1
  return isChoseongQuery(q) ? choseong(text).indexOf(q) : text.indexOf(q)
}

/** 찾는 말이 들어 있나 — 빈 말이면 false */
export const has = (text: string, q: string) => matchIndex(text, q.trim()) >= 0

// ── 한 장 보기 ────────────────────────────────────────────────────────
// 화면은 눌러 들어가지 않고 전부 펼쳐 둔다. 찾으면 그 자리에서 맞는 줄만 남긴다(표는 흐리게).
// 블록 = 참빛선교회 · 위원회 하나하나 · 교구 표. 블록마다 '제목 글'과 '줄 글'을 만들어 같은 규칙으로 거른다.

/** 명단이 이보다 길면 타일에서 접어 둔다 */
const ROSTER_FOLD = 20
/** 부서의 줄을 '늘 보이는 줄'과 '접어 둘 명단'으로 — 명단이 짧으면 접지 않는다 */
export const splitRoster = (staff: StaffEntry[]): { lead: StaffEntry[]; roster: StaffEntry[] } => {
  const shown = staff.filter((s) => !!s.names)
  const roster = shown.filter((s) => s.members_only)
  return namesInStaff(roster).length > ROSTER_FOLD ? { lead: shown.filter((s) => !s.members_only), roster } : { lead: shown, roster: [] }
}

/** 이름이 온 줄만(로그인해야 보이는 팀원 줄은 뺀다) */
export const visibleStaff = (staff: StaffEntry[]) => staff.filter((s) => !!s.names)
export const staffText = (staff: StaffEntry[]) =>
  visibleStaff(staff)
    .map((s) => `${s.role} ${plainNames(s.names)}`)
    .join(' ')
export const deptText = (d: OrgUnit) => `${d.name} ${staffText(d.staff)} ${d.note ?? ''}`

/**
 * 블록 안에서 보일 줄 — 찾는 말이 없거나 제목이 맞으면 전부, 아니면 맞는 줄만.
 * 맞는 줄이 하나도 없으면 null(블록째 숨긴다).
 */
export const matchRows = (title: string, rows: string[], q: string): boolean[] | null => {
  const t = q.trim()
  if (!t || has(title, t)) return rows.map(() => true)
  const m = rows.map((r) => has(r, t))
  return m.some(Boolean) ? m : null
}

export const committeeTitle = (c: Committee) => `${c.unit.name} ${staffText(c.unit.staff)}`
/** 위원회의 부서 줄 글(c.depts 와 같은 순서) — 국 이름·국 담당으로 찾아도 그 국의 부서가 나오게 앞에 붙인다 */
export const committeeRows = (c: Committee): string[] =>
  c.groups.flatMap((g) => {
    const head = g.name ? `${g.name} ${staffText(g.staff)} ` : ''
    return g.depts.map((d) => head + deptText(d))
  })

/** 선교회 줄 — 임원(이름 온 줄) 다음에 선교부 */
export const missionLeads = (m: ServeModel) => visibleStaff(m.society?.staff ?? [])
export const missionRows = (m: ServeModel): string[] => [...missionLeads(m).map((s) => `${s.role} ${plainNames(s.names)}`), ...m.missionDepts.map(deptText)]

/** 교구 표 — 줄은 맡은 일(담당 교역자·지구 장로·지구 권사), 칸은 교구 */
export const parishRole = (role: string) => (role === '담당' ? '담당 교역자' : role)
export const parishRoles = (parishes: OrgUnit[]): string[] => [...new Set(parishes.flatMap((p) => visibleStaff(p.staff).map((s) => parishRole(s.role))))]
export const parishCell = (p: OrgUnit, role: string): string | null => p.staff.find((s) => parishRole(s.role) === role)?.names ?? null
export const parishTitle = (m: ServeModel) => `교구 ${m.parishes.map((p) => p.name).join(' ')}`
export const parishRows = (m: ServeModel): string[] =>
  parishRoles(m.parishes).map((r) => `${r} ${m.parishes.map((p) => plainNames(parishCell(p, r))).join(' ')}`)

export interface Anchor {
  /** 화면 요소 id 는 `sv-${id}` */
  id: string
  section: SectionId
  /** 칩·목차에 쓰는 짧은 이름 */
  label: string
}

/** 지금 보이는 블록(찾는 중이면 맞는 블록만) — 칩·목차·스크롤 따라 켜기가 함께 쓴다 */
export const visibleAnchors = (m: ServeModel, q: string): Anchor[] => {
  const out: Anchor[] = []
  if (m.society && matchRows(m.society.name, missionRows(m), q)) out.push({ id: 'mission', section: 'mission', label: m.society.name })
  for (const c of m.committees) {
    if (matchRows(committeeTitle(c), committeeRows(c), q)) out.push({ id: `c${c.unit.id}`, section: 'service', label: c.unit.name.replace(/위원회$/, '') })
  }
  if (m.parishes.length > 0 && matchRows(parishTitle(m), parishRows(m), q)) out.push({ id: 'parish', section: 'parish', label: '교구' })
  if (!q.trim()) out.push({ id: 'campaign', section: 'campaign', label: '제자리 캠페인' })
  return out
}

/** 사람이 섬기는 자리 → 화면에서 찾아갈 블록 */
export const placeAnchor = (p: Place): string => (p.section === 'service' ? `c${p.committeeId}` : p.section)

/** '찬양위원회 총무' — 맡은 일을 적지 않은 자리는 이름만 */
export const placeLabel = (p: Place): string => (p.role === '섬김' || p.role === '부서 대표' ? p.unit : `${p.unit} ${p.role}`)
