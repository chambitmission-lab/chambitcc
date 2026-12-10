import { describe, expect, it } from 'vitest'
import { buildWeeklyDraft, recentlyFixed } from './weeklyFixed'
import type { FeedbackAdminItem } from '../../../types/feedback'

const item = (over: Partial<FeedbackAdminItem>): FeedbackAdminItem => ({
  id: 1, kind: 'bug', content: '주보 사진이 안 나와요', image_urls: [], page_path: null, status: 'fixed',
  admin_reply: null, replied_at: null, created_at: '2026-12-08T10:00:00+09:00', updated_at: '2026-12-08T10:00:00+09:00',
  user_id: 7, user_name: '김은혜', user_avatar_url: null, user_agent: null, viewport: null, app_version: null,
  handled_by_name: null, ...over,
})

describe('weeklyFixed', () => {
  const now = new Date('2026-12-10T12:00:00+09:00').getTime()

  it('최근 7일 안에 고친 것만 고른다', () => {
    const list = [
      item({ id: 1, replied_at: '2026-12-09T09:00:00+09:00' }),
      item({ id: 2, replied_at: '2026-11-30T09:00:00+09:00' }), // 너무 오래됨
      item({ id: 3, status: 'checking' }),
      item({ id: 4, updated_at: '2026-12-05T09:00:00+09:00' }), // 답장 없으면 수정 시각
    ]
    expect(recentlyFixed(list, now).map((f) => f.id)).toEqual([1, 4])
  })

  it('초안 — 이름 없이 몇 분·몇 가지, 첫 줄만', () => {
    const d = buildWeeklyDraft(
      [item({ id: 1, content: '\n  첫 줄이에요\n둘째 줄' }), item({ id: 2, user_id: 7 }), item({ id: 3, user_id: 8 })],
      new Date('2026-12-10T12:00:00+09:00'),
    )
    expect(d.title).toBe('이번 주 앱에서 고친 것들 (12/4~12/10)')
    expect(d.content).toContain('성도님 2분이 알려 주신 덕분에 이번 주 3가지를 고쳤어요.')
    expect(d.content).toContain('• 첫 줄이에요\n')
    expect(d.content).not.toContain('둘째 줄')
    expect(d.content).not.toContain('김은혜')
  })
})
