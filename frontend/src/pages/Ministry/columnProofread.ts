// 맞춤법·띄어쓰기 점검 — 편집기 쪽 절반.
// 1) collectProofBlocks: 본문을 문단별 평문으로 뽑는다(인용 상자·사진 제외, 글자 → 문서 위치 표 포함)
// 2) locateIssues: 서버 제안(문단 id + 원문 조각)을 문서 위치로 옮긴다
// 3) ColumnProofread 확장: 틀린 곳에 물결 밑줄(decoration)만 그린다 — 문서·저장 형식은 건드리지 않는다.
//    글을 고치면 위치를 따라 옮기고, 그 자리 글자가 원문 조각과 달라지면(고쳤거나 지웠으면) 스스로 사라진다.

import { Extension } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { ColumnProofreadIssue, ColumnProofreadParagraph } from '../../types/column'
import { isApiError } from '../../api/utils/request'

export interface ProofIssue {
  key: string
  from: number
  to: number
  original: string
  suggestion: string
  kind: ColumnProofreadIssue['kind']
  reason: string
}

export interface ProofState {
  issues: ProofIssue[]
  active: string | null
}

/** 플러그인 내부 상태 — 밑줄(decoration)은 제안이 바뀔 때만 다시 만들고, 타이핑 중엔 위치만 옮긴다 */
interface ProofPluginState extends ProofState {
  decorations: DecorationSet
}

type ProofMeta = { type: 'set'; issues: ProofIssue[] } | { type: 'remove'; key: string } | { type: 'active'; key: string | null }

export const proofreadKey = new PluginKey<ProofPluginState>('columnProofread')

const EMPTY_STATE: ProofPluginState = { issues: [], active: null, decorations: DecorationSet.empty }

export const getProofState = (state: EditorState): ProofState => proofreadKey.getState(state) ?? EMPTY_STATE

// ── 1) 문단 뽑기 ────────────────────────────────────────────────────

export interface ProofBlock extends ColumnProofreadParagraph {
  /**
   * text 의 첫 글자가 놓인 문서 위치. text 의 i 번째 글자는 start + i 에 있다 —
   * 인라인 자식이 text(글자 수 = nodeSize)이거나, 그 밖의 자식은 nodeSize 만큼 자리 기호를 넣어
   * "평문 인덱스 = 문서 오프셋" 이 항상 성립하도록 collectProofBlocks 가 맞춘다.
   */
  start: number
}

/** 한 문단의 한도 — 서버 스키마와 같다 */
const MAX_BLOCK_LEN = 5000

/** 문단(소제목·강조 상자·목록 포함)을 평문으로. 인용 상자는 성경 말씀이라 보내지 않는다 */
export const collectProofBlocks = (doc: PMNode): ProofBlock[] => {
  const blocks: ProofBlock[] = []
  doc.descendants((node, pos) => {
    if (node.type.name === 'blockquote' || node.type.name === 'columnImage') return false
    if (!node.isTextblock) return true
    let text = ''
    node.forEach((child) => {
      if (child.isText && child.text) {
        text += child.text
      } else {
        // 줄바꿈은 그대로, 그 밖의 인라인 조각은 nodeSize 만큼 자리만 차지하는 기호로(원문 조각에 끼면 버린다)
        text += child.type.name === 'hardBreak' && child.nodeSize === 1 ? '\n' : '￼'.repeat(child.nodeSize)
      }
    })
    if (text.trim() && text.length <= MAX_BLOCK_LEN) blocks.push({ id: `b${blocks.length}`, text, start: pos + 1 })
    return false
  })
  return blocks
}

// ── 2) 제안 → 문서 위치 ─────────────────────────────────────────────

/** 문장 안 “말씀” (출처) — 인용한 성경 본문은 옛말투라 고치지 않는다 */
const quotedRanges = (text: string): Array<[number, number]> => {
  const ranges: Array<[number, number]> = []
  for (const m of text.matchAll(/[“"「『][^”"」』]*[”"」』](\s*\([^)]*\))?/g)) ranges.push([m.index!, m.index! + m[0].length])
  return ranges
}

/**
 * sent: 서버에 보낸 문단들, now: 응답이 왔을 때의 문단들.
 * 기다리는 동안 고친 문단은 글자가 달라졌으니 그 문단의 제안은 버린다(위치가 어긋나므로).
 */
export const locateIssues = (sent: ProofBlock[], now: ProofBlock[], issues: ColumnProofreadIssue[]): ProofIssue[] => {
  const sentById = new Map(sent.map((b) => [b.id, b]))
  // 같은 글의 문단이 여러 개면 순서대로 짝짓는다
  const nowByText = new Map<string, ProofBlock[]>()
  for (const b of now) nowByText.set(b.text, [...(nowByText.get(b.text) ?? []), b])
  const current = new Map<string, ProofBlock>()
  const used = new Map<string, number>()
  for (const b of sent) {
    const list = nowByText.get(b.text)
    const n = used.get(b.text) ?? 0
    if (list?.[n]) current.set(b.id, list[n])
    used.set(b.text, n + 1)
  }

  const out: ProofIssue[] = []
  for (const issue of issues) {
    const block = sentById.has(issue.id) ? current.get(issue.id) : undefined
    if (!block || /[\n￼]/.test(issue.original)) continue
    const quotes = quotedRanges(block.text)
    // 같은 조각이 문단에 여러 번 있으면 모두 표시한다(같은 글자면 같은 오류다)
    for (let idx = block.text.indexOf(issue.original); idx !== -1; idx = block.text.indexOf(issue.original, idx + issue.original.length)) {
      const end = idx + issue.original.length
      if (quotes.some(([s, e]) => idx < e && end > s)) continue
      const from = block.start + idx
      const to = block.start + end
      // 같은 자리에 겹치는 제안은 먼저 온 것만(밑줄이 두 겹으로 그려지지 않게)
      if (out.some((o) => from < o.to && to > o.from)) continue
      out.push({ key: `${from}:${to}`, from, to, original: issue.original, suggestion: issue.suggestion, kind: issue.kind, reason: issue.reason })
    }
  }
  return out.sort((a, b) => a.from - b.from)
}

// ── 고치기 ─────────────────────────────────────────────────────────

/** 원문 a 와 제안 b 의 공통 머리(p 글자)·꼬리(s 글자) 길이 — 달라진 가운데만 [p, len-s) */
export const diffCore = (a: string, b: string): { p: number; s: number } => {
  let p = 0
  while (p < a.length && p < b.length && a[p] === b[p]) p++
  let s = 0
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++
  return { p, s }
}

/**
 * 조각 전체를 갈아 끼우지 않고 달라진 가운데만 바꾼다 — 띄어쓰기는 공백 한 칸만 넣고 빼므로
 * 형광펜·굵게 같은 서식이 조각 일부에만 걸려 있어도 그대로 남는다.
 */
const applyOne = (tr: Transaction, issue: ProofIssue) => {
  const a = issue.original
  const b = issue.suggestion
  const { p, s } = diffCore(a, b)
  const from = issue.from + p
  const to = issue.to - s
  const insert = b.slice(p, b.length - s)
  if (insert) tr.insertText(insert, from, to)
  else tr.delete(from, to)
}

/** 여러 곳을 한 번에(되돌리기 한 번으로 모두 원래대로) — 뒤에서부터 고쳐야 앞 위치가 안 밀린다 */
export const applyIssues = (state: EditorState, issues: ProofIssue[]): Transaction => {
  const tr = state.tr
  let limit = Infinity
  for (const issue of [...issues].sort((x, y) => y.from - x.from)) {
    if (issue.to > limit) continue // 겹치는 제안은 앞의 것만
    applyOne(tr, issue)
    limit = issue.from
  }
  return tr.scrollIntoView()
}

export const setProofMeta = (tr: Transaction, meta: ProofMeta) => tr.setMeta(proofreadKey, meta)

// ── 3) 밑줄 확장 ───────────────────────────────────────────────────

const buildDecorations = (doc: PMNode, issues: ProofIssue[], active: string | null): DecorationSet =>
  issues.length
    ? DecorationSet.create(
        doc,
        issues.map((i) =>
          Decoration.inline(i.from, i.to, {
            class: `ce-proof ce-proof--${i.kind}${i.key === active ? ' is-active' : ''}`,
            'data-proof': i.key,
          }),
        ),
      )
    : DecorationSet.empty

export const ColumnProofread = Extension.create({
  name: 'columnProofread',
  addProseMirrorPlugins() {
    return [
      new Plugin<ProofPluginState>({
        key: proofreadKey,
        state: {
          init: () => EMPTY_STATE,
          apply: (tr, prev, _old, next) => {
            let { issues, active, decorations } = prev
            if (tr.docChanged && issues.length) {
              issues = issues
                .map((i) => ({ ...i, from: tr.mapping.map(i.from, 1), to: tr.mapping.map(i.to, -1) }))
                .filter((i) => i.to > i.from && next.doc.textBetween(i.from, i.to) === i.original)
              // 밑줄도 같은 규칙(앞 1·뒤 -1)으로 옮겨지므로 위치만 따라가면 된다 — 글자가 달라져 사라진 제안이
              // 있을 때만 다시 만든다(개수로 판단: 옮겨서 남은 밑줄은 항상 남은 제안의 상위집합이다)
              decorations = decorations.map(tr.mapping, next.doc)
            }
            const meta = tr.getMeta(proofreadKey) as ProofMeta | undefined
            if (meta?.type === 'set') issues = meta.issues
            if (meta?.type === 'remove') issues = issues.filter((i) => i.key !== meta.key)
            if (meta?.type === 'active') active = meta.key
            if (active && !issues.some((i) => i.key === active)) active = null
            if (issues === prev.issues && active === prev.active && decorations === prev.decorations) return prev
            const rebuild =
              active !== prev.active ||
              meta?.type === 'set' ||
              meta?.type === 'remove' ||
              (tr.docChanged && issues.length !== prev.issues.length)
            if (rebuild) decorations = buildDecorations(next.doc, issues, active)
            return { issues, active, decorations }
          },
        },
        props: {
          decorations: (state) => proofreadKey.getState(state)?.decorations ?? null,
          // 밑줄을 누르면 그 자리 제안 카드를 연다(커서도 그대로 옮겨 가게 false 반환)
          handleClick: (view, pos) => {
            const { issues, active } = getProofState(view.state)
            if (!issues.length) return false
            const hit = issues.find((i) => pos >= i.from && pos <= i.to)
            const key = hit?.key ?? null
            if (key !== active) view.dispatch(setProofMeta(view.state.tr, { type: 'active', key }))
            return false
          },
        },
      }),
    ]
  },
})

// ── 점검 실패 구분 ─────────────────────────────────────────────────

/**
 * limit: 무료 한도·요청 간격 소진(서버 503·429) — 잠시 뒤 또는 내일
 * timeout: 응답이 너무 늦음 / network: 이 기기의 인터넷이 끊김
 * server: 인터넷은 되는데 서버 응답을 받지 못함(서버 재시작·내부 오류로 응답이 막힘 등)
 * failed: 그 밖(AI 오류·응답을 못 읽음 502 등)
 */
export type ProofreadFailure = 'limit' | 'timeout' | 'network' | 'server' | 'failed'

export const proofreadFailureOf = (error: unknown): ProofreadFailure => {
  if (isApiError(error, 503) || isApiError(error, 429)) return 'limit'
  if (isApiError(error, 504)) return 'timeout'
  if (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'TimeoutError')) return 'timeout'
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'network'
  // fetch 가 던지는 TypeError(Failed to fetch · NetworkError · Load failed) — 온라인인데 응답을 못 받은 것이라
  // "인터넷이 끊겼다"고 하면 틀린 안내다. 그 밖의 TypeError 는 우리 코드 오류이니 failed 로 둔다.
  if (error instanceof TypeError) return /fetch|network|load failed/i.test(error.message) ? 'server' : 'failed'
  return 'failed'
}
