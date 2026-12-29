import { afterEach, describe, expect, it, vi } from 'vitest'

// 테스트는 교회 모드로 돈다(vitest.config.ts) — 베타 쪽은 환경변수를 바꿔 새로 읽어 확인한다
const load = async (mode: 'beta' | 'church') => {
  vi.resetModules()
  vi.stubEnv('SITE_MODE', mode)
  const [site, wording, legal, catalog] = await Promise.all([
    import('./site.mjs'),
    import('./betaWording.mjs'),
    import('../content/legal/legal'),
    import('../components/layout/navCatalog'),
  ])
  return { ...site, ...wording, ...legal, ...catalog }
}

afterEach(() => vi.unstubAllEnvs())

describe('사이트 모드', () => {
  it('교회 모드에선 아무것도 감추거나 바꾸지 않는다', async () => {
    const m = await load('church')
    expect(m.isHiddenPath('/worship')).toBe(false)
    expect(m.betaBrandText('부천참빛교회')).toBe('부천참빛교회')
    expect(m.NAV_CATALOG.some((e) => e.path === '/worship')).toBe(true)
    expect(JSON.stringify(m.TERMS)).toContain('부천참빛교회')
  })

  it('베타에선 교회 화면만 감추고 성경·기도 화면은 남긴다', async () => {
    const m = await load('beta')
    for (const p of ['/about', '/worship', '/sermon?id=3', '/news', '/events', '/mission/map', '/pastor/care']) expect(m.isHiddenPath(p), p).toBe(true)
    for (const p of ['/', '/bible', '/bible/story', '/feed', '/groups/3', '/events/12', '/login', '/admin', '/terms']) expect(m.isHiddenPath(p), p).toBe(false)
    expect(m.NAV_CATALOG.filter((e) => m.isHiddenPath(e.path))).toEqual([])
    expect(m.navEntries(['/worship', '/bible/story']).map((e) => e.path)).toEqual(['/bible/story'])
  })

  it('베타 문구 — 이름과 조사를 맞추고 성경의 참빛은 그대로 둔다', async () => {
    const m = await load('beta')
    expect(m.betaBrandText('참빛교회는 · 참빛교회에서 · 참비예요 · 참비가')).toBe('말씀길은 · 말씀길에서 · 몽글이예요 · 몽글이가')
    expect(m.betaBrandText('참빛이신 예수님')).toBe('참빛이신 예수님')
  })

  it('베타 약관엔 교회 이름·연락처·목양이 남지 않는다', async () => {
    const m = await load('beta')
    const text = JSON.stringify([m.TERMS, m.PRIVACY, m.SENSITIVE])
    expect(text).not.toMatch(/참빛|교회|목양|목사|성도|032-323|송내대로/)
    expect(text).toContain(m.BETA.contact)
    expect(text).not.toContain('지정 예정')
    expect(m.CONSENT_VERSION).toBe('2026-12-21')
  })
})
