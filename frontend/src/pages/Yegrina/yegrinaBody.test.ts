import { describe, expect, it } from 'vitest'
import { leadCount, splitBody } from './yegrinaBody'

describe('예그리나 글 나누기', () => {
  it('줄마다 나누고 빈 줄이 있던 자리를 기억한다', () => {
    expect(splitBody('제목', '첫 줄\n둘째 줄\n\n셋째 줄').lines).toEqual([
      { text: '첫 줄', gap: false },
      { text: '둘째 줄', gap: false },
      { text: '셋째 줄', gap: true },
    ])
  })

  it('묵상 첫 줄은 제목을 되풀이할 때만 뺀다', () => {
    const body = '2026년 1월 2일 / 시편 1편 1절\n\n묵상 글'
    expect(splitBody('시편 1편 1절', body).lines.map((l) => l.text)).toEqual(['묵상 글'])
    expect(splitBody('다른 제목', body).lines).toHaveLength(2)
  })

  it('성경 본문과 풀이를 가른다', () => {
    const { scripture, lines } = splitBody('제목', '본문 / 시편 1편 1-2절; “말씀”\n\n풀이')
    expect(scripture).toEqual({ ref: '시편 1편 1-2절', text: '“말씀”' })
    expect(lines.map((l) => l.text)).toEqual(['풀이'])
  })

  it('긴 글은 첫머리만, 짧은 글은 전부 보인다', () => {
    const line = (n: number) => ({ text: '가'.repeat(n), gap: false })
    expect(leadCount([line(40), line(40)])).toBe(2)
    expect(leadCount([line(300), line(300), line(300)])).toBe(1)
    expect(leadCount([line(1000)])).toBe(1)
  })
})
