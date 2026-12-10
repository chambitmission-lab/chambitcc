// "이번 주 고친 것들" 공지 — 고른 의견과 초안 만들기 (WeeklyFixedComposer·FeedbackManagement 가 함께 쓴다)
import { parseApiDate, toKstCalendarDate } from '../../../utils/date'
import type { FeedbackAdminItem } from '../../../types/feedback'

export const WEEKLY_FIXED_DAYS = 7

/** 최근 N일 안에 '고쳤어요'가 된 의견 — 처리 시각은 답장 시각, 없으면 마지막 수정 시각 */
export const recentlyFixed = (items: FeedbackAdminItem[], now = Date.now()): FeedbackAdminItem[] =>
  items.filter((f) => {
    if (f.status !== 'fixed') return false
    const at = parseApiDate(f.replied_at ?? f.updated_at)
    return !Number.isNaN(at.getTime()) && now - at.getTime() <= WEEKLY_FIXED_DAYS * 86_400_000
  })

export const firstLine = (text: string, max = 60) => {
  const line = text.split('\n').map((s) => s.trim()).find(Boolean) ?? ''
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

/** 서울 달력 기준 'M/D' — 기기 시간대와 무관하게 */
const md = (d: Date) => {
  const k = toKstCalendarDate(d)
  return `${k.getMonth() + 1}/${k.getDate()}`
}

export const buildWeeklyDraft = (picked: FeedbackAdminItem[], now = new Date()) => {
  const from = new Date(now.getTime() - (WEEKLY_FIXED_DAYS - 1) * 86_400_000)
  const people = new Set(picked.map((f) => f.user_id)).size
  const title = `이번 주 앱에서 고친 것들 (${md(from)}~${md(now)})`
  const lines = picked.map((f) => `• ${firstLine(f.content)}`)
  const content = [
    `성도님 ${people}분이 알려 주신 덕분에 이번 주 ${picked.length}가지를 고쳤어요.`,
    '',
    ...lines,
    '',
    '앱을 한 번 닫았다 다시 열면 바뀐 모습으로 보여요.',
    '쓰시다 불편한 점이 있으면 전체 메뉴의 "불편한 점·고칠 점 알려주기"로 언제든 알려 주세요. 고맙습니다!',
  ].join('\n')
  return { title, content }
}
