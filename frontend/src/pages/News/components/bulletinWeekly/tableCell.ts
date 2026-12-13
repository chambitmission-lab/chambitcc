/**
 * 주보 안내 표 칸 글 → 번호 목록 구조
 *
 * 주보 이미지에서 읽어 온 표 칸은 줄바꿈이 다 날아가 "① … ② … 1. … - …" 가 한 줄로 붙어 온다.
 * 렌더 시점에 표시(①~⑳ · "1." · " - ")로 쪼개 다시 목록으로 세운다.
 *  - ①/1. 은 항목, "-" 는 바로 앞 항목의 하위 줄
 *  - 번호가 다시 시작하거나(② 다음 ①) 표시 종류가 바뀌면(① → 1.) 새 묶음
 *  - 새 묶음 바로 앞 글 끝에 붙어 온 소제목("… 발급안됨 전자발급을 위한 필수 내용")은 떼어 묶음 머리로
 * 표시가 둘 미만이면 구조화하지 않는다(null) — 평범한 칸은 그대로 보여 준다.
 */

export interface CellItem {
  /** 화면에 보일 번호(1, 2 …) — 하위 줄은 없음 */
  n: number
  text: string
  subs: string[]
}

export interface CellGroup {
  heading?: string
  items: CellItem[]
}

export interface CellDoc {
  intro?: string
  groups: CellGroup[]
}

type Kind = 'circled' | 'num' | 'dash'

const MARK = /(^|\s)([①-⑳]|\d{1,2}\.(?=\s)|-(?=\s))\s*/g

const markOf = (m: string): { kind: Kind; n: number } => {
  if (m === '-') return { kind: 'dash', n: 0 }
  const c = m.codePointAt(0)!
  if (c >= 0x2460 && c <= 0x2473) return { kind: 'circled', n: c - 0x2460 + 1 }
  return { kind: 'num', n: parseInt(m, 10) }
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

/** 글 끝에 붙은 짧은 소제목을 떼어 낸다 — 문장 끝(…됨/다/요/함/음/.) 뒤에 남은, 문장으로 끝나지 않는 짧은 꼬리 */
const splitTrailingHeading = (s: string): [string, string | undefined] => {
  const m = s.match(/^(.*[됨다요함음임.)])\s+([^.]{2,24})$/)
  if (!m) return [s, undefined]
  const tail = m[2].trim()
  if (/[됨다요함음임.)]$/.test(tail)) return [s, undefined]
  return [m[1].trim(), tail]
}

export const parseTableCell = (raw: string): CellDoc | null => {
  const text = raw.replace(/\r/g, '')
  const marks: { at: number; end: number; kind: Kind; n: number }[] = []
  for (const m of text.matchAll(MARK)) {
    const at = (m.index ?? 0) + m[1].length
    marks.push({ at, end: (m.index ?? 0) + m[0].length, ...markOf(m[2]) })
  }
  if (marks.length < 2) return null

  const doc: CellDoc = { groups: [] }
  const intro = clean(text.slice(0, marks[0].at))
  if (intro) doc.intro = intro

  let group: CellGroup | null = null
  let groupKind: Kind | null = null
  let last: { kind: Kind; n: number } | null = null

  marks.forEach((mk, i) => {
    const body = clean(text.slice(mk.end, i + 1 < marks.length ? marks[i + 1].at : text.length))
    if (!body) return

    if (mk.kind === 'dash') {
      const host = group?.items[group.items.length - 1]
      if (host) host.subs.push(body)
      else {
        if (!group) { group = { items: [] }; doc.groups.push(group); groupKind = 'dash' }
        group.items.push({ n: 0, text: body, subs: [] })
      }
      return
    }

    const restart = !group || groupKind !== mk.kind || (last && last.kind === mk.kind && mk.n <= last.n)
    if (restart) {
      let heading: string | undefined
      const prev = group?.items[group.items.length - 1]
      if (prev) {
        const subIdx = prev.subs.length - 1
        if (subIdx >= 0) [prev.subs[subIdx], heading] = splitTrailingHeading(prev.subs[subIdx])
        else [prev.text, heading] = splitTrailingHeading(prev.text)
      }
      group = { heading, items: [] }
      doc.groups.push(group)
      groupKind = mk.kind
    }
    group!.items.push({ n: mk.n, text: body, subs: [] })
    last = mk
  })

  return doc.groups.length ? doc : null
}
