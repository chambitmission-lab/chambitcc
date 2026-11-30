// 명단 투표 — 엑셀·붙여넣기 표를 (이름, 전화번호) 줄로 바꾸고, 올리기 전에 문제를 미리 보여 준다.
//
// 서버도 같은 기준(이름 공백 제거, 번호는 숫자 끝 4자리, 이름+뒷자리 중복 거절)으로 다시 검사한다 —
// 여기는 저장 전에 "몇 명, 무엇이 문제인지"를 관리자에게 바로 보여 주는 자리다.
import type { GuestRow } from '../../../../types/election'

type Cell = string | number | boolean | Date | null | undefined

const NAME_HEADERS = ['이름', '성명', '성도명', 'name']
const PHONE_HEADERS = ['전화', '휴대', '연락처', '핸드폰', '번호', 'phone', 'mobile', 'tel']

const text = (c: Cell): string => (c == null ? '' : String(c)).trim()

export const normalizeName = (name: string): string => name.replace(/\s+/g, '')

export const phoneTail = (phone: string | null | undefined): string | null => {
  const digits = (phone ?? '').replace(/\D/g, '')
  return digits.length >= 4 ? digits.slice(-4) : null
}

const findColumn = (header: string[], keys: string[]): number =>
  header.findIndex((h) => keys.some((k) => h.toLowerCase().replace(/\s+/g, '').includes(k)))

/** 표(행 × 칸) → 명단. 머리줄에 '이름'·'전화' 같은 말이 있으면 그 칸을, 없으면 첫 칸=이름, 둘째 칸=번호 */
export const rowsFromTable = (table: Cell[][]): GuestRow[] => {
  const rows = table.map((r) => r.map(text)).filter((r) => r.some(Boolean))
  if (!rows.length) return []
  let nameCol = findColumn(rows[0], NAME_HEADERS)
  let phoneCol = findColumn(rows[0], PHONE_HEADERS)
  let body = rows
  if (nameCol >= 0) {
    body = rows.slice(1)
    if (phoneCol < 0) phoneCol = nameCol === 0 ? 1 : 0
  } else {
    nameCol = 0
    phoneCol = 1
  }
  return body
    .map((r) => ({ name: r[nameCol] ?? '', phone: r[phoneCol] ?? '' }))
    .filter((r) => r.name || r.phone)
}

/** 붙여넣기(엑셀에서 복사하면 탭, 아니면 쉼표·공백 여럿) */
export const rowsFromText = (raw: string): GuestRow[] =>
  rowsFromTable(
    raw
      .split(/\r?\n/)
      .map((line) => (line.includes('\t') ? line.split('\t') : line.split(/\s*,\s*|\s{2,}/)))
  )

export interface RosterCheck {
  total: number
  noPhone: number
  /** 같은 이름이 둘 이상(번호로 갈림) — 문제는 아니고 데스크가 알면 좋은 것 */
  sameName: number
  /** 저장을 막는 문제 */
  problems: string[]
}

export const checkRoster = (rows: GuestRow[]): RosterCheck => {
  const problems: string[] = []
  const seen = new Map<string, number>()
  const names = new Map<string, number>()
  let noPhone = 0
  rows.forEach((r, i) => {
    const name = normalizeName(r.name)
    const tail = phoneTail(r.phone)
    if (!name) {
      problems.push(`${i + 1}번째 줄: 이름이 비었어요`)
      return
    }
    if (!tail) noPhone += 1
    names.set(name, (names.get(name) ?? 0) + 1)
    const key = `${name}|${tail ?? ''}`
    const first = seen.get(key)
    if (first !== undefined) {
      problems.push(`${first + 1}·${i + 1}번째 줄: ${name}(${tail ?? '번호 없음'})이 두 번 있어요`)
    } else {
      seen.set(key, i)
    }
  })
  return {
    total: rows.length,
    noPhone,
    sameName: [...names.values()].filter((n) => n > 1).length,
    problems,
  }
}
