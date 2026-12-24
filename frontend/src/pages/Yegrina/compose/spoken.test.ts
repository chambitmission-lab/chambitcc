import { describe, expect, it } from 'vitest'
import { joinSpoken } from './spoken'

describe('말로 쓴 글 잇기', () => {
  it('앞 글과 띄어 쓴다', () => {
    expect(joinSpoken('눈이 옵니다.', '참 곱습니다')).toBe(' 참 곱습니다')
  })
  it('줄 첫머리와 빈칸 뒤에는 더 띄우지 않는다', () => {
    expect(joinSpoken('', '첫눈')).toBe('첫눈')
    expect(joinSpoken('첫눈 ', '아침')).toBe('아침')
    expect(joinSpoken('첫눈\n', '아침')).toBe('아침')
  })
  it('문장부호는 붙인다', () => {
    expect(joinSpoken('눈이 옵니다', '.')).toBe('.')
  })
})
