import { describe, expect, it } from 'vitest'
import { getPageIndex } from './commandIndex'
import { MENU_VISIT_PATHS, NOT_COUNTED, menuKeyFor } from './menuVisitPaths'

describe('많이 찾는 — 방문을 세는 화면', () => {
  it('⌘K 페이지 색인과 같은 목록이다(새 화면을 색인에 넣으면 여기도)', () => {
    const indexed = getPageIndex().map((p) => p.to).filter((to) => !NOT_COUNTED.includes(to))
    expect([...MENU_VISIT_PATHS].sort()).toEqual([...new Set(indexed)].sort())
  })

  it('메뉴 화면 자체만 센다', () => {
    expect(menuKeyFor('/worship', '')).toBe('/worship')
    expect(menuKeyFor('/sermon', '?id=12')).toBe('/sermon')
    expect(menuKeyFor('/bible', '')).toBe('/bible')
    expect(menuKeyFor('/bible/43/3', '')).toBeNull()
    expect(menuKeyFor('/', '')).toBeNull()
    expect(menuKeyFor('/login', '')).toBeNull()
    expect(menuKeyFor('/profile', '')).toBeNull()
    expect(menuKeyFor('/account', '')).toBeNull()
    expect(menuKeyFor('/admin', '')).toBeNull()
  })

  it('탭 딥링크는 그 탭의 메뉴로', () => {
    expect(menuKeyFor('/news', '')).toBe('/news')
    expect(menuKeyFor('/news', '?tab=bulletin')).toBe('/news?tab=bulletin')
    expect(menuKeyFor('/news', '?tab=bulletin&id=3')).toBe('/news?tab=bulletin')
    expect(menuKeyFor('/news', '?tab=notice')).toBe('/news')
  })
})
