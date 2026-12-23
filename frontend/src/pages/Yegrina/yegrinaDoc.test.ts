import { describe, expect, it } from 'vitest'
import type { YegrinaDocNode, YegrinaPost } from '../../types/yegrina'
import { splitDoc } from './yegrinaBody'
import { docToText, isPlainDoc, PHOTO, placedPhotos, settleDoc, textToDoc } from './yegrinaDoc'

const p = (text: string, extra: Partial<YegrinaDocNode> = {}): YegrinaDocNode => ({ type: 'paragraph', content: [{ type: 'text', text }], ...extra })
const photo = (ref: string): YegrinaDocNode => ({ type: PHOTO, attrs: { ref, src: 'blob:x', caption: ' 바다 ', w: 'half' } })
const doc = (...content: YegrinaDocNode[]): YegrinaDocNode => ({ type: 'doc', content })

describe('예그리나 꾸민 글', () => {
  it('옛 글은 편집기를 거쳐도 글자가 그대로다', () => {
    const body = '본문 / 시편 1편 1절; “말씀”\n\n첫 줄\n둘째 줄\n\n\n셋째 줄'
    expect(docToText(textToDoc(body))).toBe(body)
    expect(isPlainDoc(textToDoc(body))).toBe(true)
  })

  it('서식·정렬·줄 간격·사진이 있으면 꾸민 글이다', () => {
    expect(isPlainDoc(doc(p('글', { attrs: { textAlign: 'left', gap: null } })))).toBe(true)
    expect(isPlainDoc(doc(p('글', { attrs: { textAlign: 'center' } })))).toBe(false)
    expect(isPlainDoc(doc(p('글', { attrs: { gap: 'wide' } })))).toBe(false)
    expect(isPlainDoc(doc({ type: 'paragraph', content: [{ type: 'text', text: '글', marks: [{ type: 'bold' }] }] }))).toBe(false)
    expect(isPlainDoc(doc(photo('1')))).toBe(false)
  })

  it('찾기에 쓸 글자에는 목록·표의 글도 들어간다', () => {
    const cell = (text: string) => ({ type: 'tableCell', content: [p(text)] })
    const list = { type: 'orderedList', content: [{ type: 'listItem', content: [p('하나')] }, { type: 'listItem', content: [p('둘')] }] }
    expect(docToText(doc(p('머리'), photo('1'), list, { type: 'table', content: [{ type: 'tableRow', content: [cell('가'), cell('나')] }] }))).toBe('머리\n1. 하나\n2. 둘\n가 나')
  })

  it('저장할 때 사진은 올라간 번호로 바꾸고, 빠진 사진과 앞뒤 빈 줄은 걷는다', () => {
    const settled = settleDoc(doc({ type: 'paragraph' }, p('글'), photo('blob:a'), photo('blob:b'), { type: 'paragraph' }), (ref) => (ref === 'blob:a' ? '7' : null))
    expect(settled.content).toEqual([p('글'), { type: PHOTO, attrs: { ref: '7', caption: '바다', w: 'half' } }])
    expect([...placedPhotos({ body_doc: settled } as YegrinaPost)]).toEqual([7])
  })

  it('꾸민 글도 되풀이한 첫 줄과 성경 본문을 가른다', () => {
    const { scripture, lines } = splitDoc('제목', doc(p('본문 / 시편 1편 1절; “말씀”'), { type: 'paragraph' }, p('풀이'), photo('1')))
    expect(scripture?.ref).toBe('시편 1편 1절')
    expect(lines.map((l) => [l.text, l.gap])).toEqual([['풀이', true], ['', false]])
  })
})
