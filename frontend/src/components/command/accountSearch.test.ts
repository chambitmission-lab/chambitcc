import { describe, expect, it } from 'vitest'
import { ACCOUNT_KEYWORDS, matchesKeywords } from './accountSearch'
import { getPageIndex, scorePage } from './commandIndex'

describe('내 정보 검색', () => {
  it.each(['닉네임', '비밀번호', '비번', '카카오', '카톡 연결', '아이디', '설정'])('"%s" → 내 정보', (q) => {
    expect(matchesKeywords(ACCOUNT_KEYWORDS, q)).toBe(true)
  })

  it('한 글자는 키워드와 같을 때만 — "비"로 내 정보가 뜨지 않는다', () => {
    expect(matchesKeywords(ACCOUNT_KEYWORDS, '비')).toBe(false)
  })

  it('팔레트에서 "닉네임"을 치면 내 정보가 첫 번째', () => {
    const top = getPageIndex()
      .map((e) => ({ e, s: scorePage(e, '닉네임') }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)[0]
    expect(top.e.to).toBe('/account')
  })
})
