// 꾸민 글(편집기 문서)과 글자 사이를 오간다 — 꾸미지 않은 글은 글자만 저장해 옛 글과 똑같이 보인다
import type { YegrinaDocNode, YegrinaPost } from '../../types/yegrina'

export const PHOTO = 'ygrPhoto'

const kids = (node: YegrinaDocNode) => node.content ?? []

/** 한 마디의 글자 — 줄은 \n 으로 잇는다 */
export const nodeText = (node: YegrinaDocNode): string => {
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'hardBreak') return '\n'
  if (node.type === 'paragraph' || node.type === 'heading') return kids(node).map(nodeText).join('')
  if (node.type === 'tableRow') return kids(node).map(nodeText).join(' ')
  if (node.type === 'bulletList' || node.type === 'taskList') return kids(node).map((n) => '· ' + nodeText(n)).join('\n')
  if (node.type === 'orderedList') return kids(node).map((n, i) => i + 1 + '. ' + nodeText(n)).join('\n')
  return kids(node).map(nodeText).filter(Boolean).join('\n')
}

export const docToText = (doc: YegrinaDocNode): string =>
  kids(doc).filter((n) => n.type !== PHOTO && n.type !== 'horizontalRule').map(nodeText).join('\n').trim()

export const textToDoc = (text: string): YegrinaDocNode => ({
  type: 'doc',
  content: text.split('\n').map((line) => (line ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' })),
})

const isEmptyLine = (node: YegrinaDocNode) => node.type === 'paragraph' && nodeText(node).trim() === ''

/** 서식도 사진도 없는 글 */
export const isPlainDoc = (doc: YegrinaDocNode): boolean =>
  kids(doc).every(
    (node) =>
      node.type === 'paragraph' &&
      !node.attrs?.gap &&
      [undefined, null, 'left'].includes(node.attrs?.textAlign as string | null | undefined) &&
      kids(node).every((n) => n.type === 'hardBreak' || (n.type === 'text' && !n.marks?.length)),
  )

/** 글 속 사진을 idOf 가 알려 준 번호로 바꾼다(없으면 뺀다). 앞뒤 빈 줄도 걷는다 */
export const settleDoc = (doc: YegrinaDocNode, idOf: (ref: string) => string | null): YegrinaDocNode => {
  const content = kids(doc).flatMap((node) => {
    if (node.type !== PHOTO) return [node]
    const ref = idOf(String(node.attrs?.ref ?? ''))
    return ref ? [{ type: PHOTO, attrs: { ref, caption: String(node.attrs?.caption ?? '').trim(), w: node.attrs?.w ?? 'full' } }] : []
  })
  while (content.length > 0 && isEmptyLine(content[0])) content.shift()
  while (content.length > 0 && isEmptyLine(content[content.length - 1])) content.pop()
  return { type: 'doc', content }
}

/** 글 사이에 놓인 사진 번호 */
export const placedPhotos = (post: YegrinaPost): Set<number> =>
  new Set((post.body_doc?.content ?? []).filter((n) => n.type === PHOTO).map((n) => Number(n.attrs?.ref)))
