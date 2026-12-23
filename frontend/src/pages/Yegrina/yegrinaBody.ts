// 목사님 글을 화면에 앉힐 줄로 나눈다 — 글자는 고치지 않고 나누기만 한다
import type { YegrinaDocNode } from '../../types/yegrina'
import { nodeText } from './yegrinaDoc'

export interface BodyLine {
  text: string
  /** 앞에 빈 줄이 있었다 — 연과 문단 사이를 더 띄운다 */
  gap: boolean
}

/** 꾸민 글의 한 문단 */
export interface DocBlock extends BodyLine {
  node: YegrinaDocNode
}

export interface BodyParts<T extends BodyLine = BodyLine> {
  /** 말씀방 글머리의 '본문 / 열왕기상 6장 1-13절; “…”' */
  scripture: { ref: string; text: string } | null
  lines: T[]
}

const LONG_BODY = 600
const LEAD = 250

const squeeze = (text: string) => text.replace(/\s/g, '')

/** 제목을 되풀이한 첫 줄은 빼고, 성경 본문은 따로 뗀다 */
const takeHead = <T extends BodyLine>(title: string, lines: T[]): BodyParts<T> => {
  // 묵상방 첫 줄 '2026년 12월 23일 / 로마서 2장 17-20절' 은 날짜와 제목을 되풀이한다
  const dated = lines[0]?.text.match(/^\d{4}년\s*\d{1,2}월\s*\d{1,2}일\s*\/\s*(.+)$/)
  if (dated && lines.length > 1 && squeeze(dated[1]) === squeeze(title)) lines.shift()

  const verse = lines[0]?.text.match(/^본문\s*\/\s*([^;]+);\s*(.+)$/)
  if (!verse || lines.length < 2) return { scripture: null, lines }
  return { scripture: { ref: verse[1].trim(), text: verse[2] }, lines: lines.slice(1) }
}

export const splitBody = (title: string, body: string): BodyParts => {
  const lines: BodyLine[] = []
  let gap = false
  for (const raw of body.split('\n')) {
    const text = raw.trim()
    if (text) lines.push({ text, gap: gap && lines.length > 0 })
    gap = !text
  }
  return takeHead(title, lines)
}

/** 꾸민 글 — 빈 문단은 다음 문단의 띄움으로 바꾼다 */
export const splitDoc = (title: string, doc: YegrinaDocNode): BodyParts<DocBlock> => {
  const blocks: DocBlock[] = []
  let gap = false
  for (const node of doc.content ?? []) {
    const text = nodeText(node).trim()
    const blank = node.type === 'paragraph' && !text
    if (!blank) blocks.push({ node, text, gap: gap && blocks.length > 0 })
    gap = blank
  }
  return takeHead(title, blocks)
}

/** 이어 읽는 화면에서 먼저 보여 줄 줄 수 — 짧은 글은 전부, 긴 글은 첫머리만 */
export const leadCount = (lines: BodyLine[]): number => {
  if (lines.reduce((n, l) => n + l.text.length, 0) <= LONG_BODY) return lines.length
  let shown = 0
  let length = 0
  while (shown < lines.length && length < LEAD) length += lines[shown++].text.length
  return shown
}
