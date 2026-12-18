import { computeAdventStart } from './churchCalendar'

/**
 * /news 성탄 장식 기간 — 대림절 첫 주일 ~ 12월 31일(성탄 주간까지).
 * 개발·확인용: localStorage 'news-xmas-preview' = 'on' | 'off' 로 기간과 상관없이 켜고 끈다.
 * 시안: dev/news-xmas?v=a4〔시안 화면은 2026-12-18 정리 — git 기록〕
 */
export const isNewsChristmasSeason = (now: Date = new Date()): boolean => {
  try {
    const v = localStorage.getItem('news-xmas-preview')
    if (v === 'on') return true
    if (v === 'off') return false
  } catch {
    /* 저장소 막힘 — 날짜로만 정한다 */
  }
  const y = now.getFullYear()
  const start = computeAdventStart(y)
  const end = new Date(y, 11, 31, 23, 59, 59)
  return now >= start && now <= end
}
