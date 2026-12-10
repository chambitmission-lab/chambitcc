import { describe, expect, it } from 'vitest'
import { feedbackHref, feedbackPageLabel, isFeedbackCampaign, safeFromPath } from './feedbackContext'

describe('feedbackContext', () => {
  it('보던 화면을 from 에 실어 간다 — 의견 화면 자신은 싣지 않는다', () => {
    expect(feedbackHref('/news', '?tab=bulletin')).toBe('/feedback?from=%2Fnews%3Ftab%3Dbulletin')
    expect(feedbackHref('/feedback', '?id=3')).toBe('/feedback')
  })

  it('앱 안 경로만 받는다', () => {
    expect(safeFromPath('/bible/1/1')).toBe('/bible/1/1')
    expect(safeFromPath('https://evil.example')).toBeNull()
    expect(safeFromPath('//evil.example')).toBeNull()
    expect(safeFromPath(null)).toBeNull()
    expect(safeFromPath(`/${'a'.repeat(400)}`)).toHaveLength(300)
  })

  it('경로를 화면 이름으로 — 쿼리 딥링크가 먼저 맞는다', () => {
    const t = (k: string) => k
    expect(feedbackPageLabel('/', t as never)).toBe('home')
    expect(feedbackPageLabel('/admin/users', t as never)).toBe('관리자 화면')
    expect(feedbackPageLabel(null, t as never)).toBeNull()
    expect(feedbackPageLabel('/no-such-page', t as never)).toBeNull()
    expect(feedbackPageLabel('/sermon/12', t as never)).not.toBeNull()
  })

  it('의견 모으는 기간', () => {
    expect(isFeedbackCampaign(new Date('2026-12-20T12:00:00+09:00'))).toBe(true)
    expect(isFeedbackCampaign(new Date('2027-01-11T00:00:01+09:00'))).toBe(false)
  })
})
