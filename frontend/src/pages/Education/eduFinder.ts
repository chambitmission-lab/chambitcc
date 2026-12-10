// 교육과 훈련 — '문장으로 찾기' 규칙.
//
// "저는 [청년]이고, [평일 저녁]에 시간이 돼요." 두 빈칸(누구 / 언제)으로 과정을 고른다.
// 누구 = 분야(category.key) + 이름 규칙, 언제 = 모임(eduSchedule 이 읽어 낸 요일·시각).
// 시간이 문장에서 읽히지 않는 과정("주일 예배 후", "매일 한 과")은 어느 '언제'에도 걸려
// '정해진 때 없이' 묶음으로 보인다 — 지어내지 않고, 빼지도 않는다.
import type { EducationCategory, EducationProgram } from '../../types/education'
import { isLive, isOver, programSessions, type EduSession } from './eduSchedule'

export type Lang = 'ko' | 'en'

export interface FinderProgram {
  program: EducationProgram
  category: EducationCategory
  sessions: EduSession[]
}

interface Choice<M> {
  key: string
  ko: string
  en: string
  match: M
}

const nameHas = (f: FinderProgram, word: string) => f.program.name_ko.includes(word)

export const WHO: Choice<(f: FinderProgram) => boolean>[] = [
  { key: 'new', ko: '처음 온 사람', en: 'new here', match: (f) => f.category.key === 'new-family' },
  {
    key: 'parent',
    ko: '아이를 키우는 부모',
    en: 'a parent',
    match: (f) => f.category.key === 'sunday-school' && !nameHas(f, '중고등'),
  },
  { key: 'teen', ko: '중고등학생', en: 'a teenager', match: (f) => nameHas(f, '중고등') },
  { key: 'youth', ko: '청년', en: 'a young adult', match: (f) => f.category.key === 'youth' },
  {
    key: 'deep',
    ko: '말씀을 깊이 배우고 싶은 성도',
    en: 'eager to study the Bible',
    match: (f) => f.category.key === 'shepherd' || nameHas(f, '바이블'),
  },
  {
    key: 'daily',
    ko: '매일 혼자 묵상하고 싶은 성도',
    en: 'looking for daily devotions',
    match: (f) => f.category.key === 'qt' || nameHas(f, '바이블'),
  },
  { key: 'cell', ko: '구역 식구', en: 'in a cell group', match: (f) => f.category.key === 'cell' },
  { key: 'officer', ko: '직분을 받은 성도', en: 'a church officer', match: (f) => nameHas(f, '경서') },
]

export const WHEN: Choice<(s: EduSession) => boolean>[] = [
  { key: 'any', ko: '언제든', en: 'Anytime', match: () => true },
  { key: 'sunAm', ko: '주일 오전', en: 'Sunday morning', match: (s) => s.day === 0 && s.h < 12 },
  { key: 'sunPm', ko: '주일 오후', en: 'Sunday afternoon', match: (s) => s.day === 0 && s.h >= 12 },
  { key: 'dayW', ko: '평일 낮', en: 'A weekday', match: (s) => s.day > 0 && s.h < 18 },
  { key: 'eveW', ko: '평일 저녁', en: 'A weekday evening', match: (s) => s.day > 0 && s.h >= 18 },
]

/** 옛 딥링크 /education?cat=youth → 그 분야에 맞는 '누구' */
export const CATEGORY_TO_WHO: Record<string, string> = {
  'sunday-school': 'parent',
  youth: 'youth',
  'new-family': 'new',
  training: 'deep',
  shepherd: 'deep',
  qt: 'daily',
  cell: 'cell',
}

/** 받침 있으면 '이' — "청년이고," / "부모고," */
export const josaI = (w: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? '이' : ''
}

/** 시간·담당·장소·대상이 전부 빈 행(훈련 프로세스·추천사 같은 읽을거리)은 과정이 아니다 */
export const isReading = (p: EducationProgram) =>
  ![p.meeting_time_ko, p.leader_ko, p.location_ko, p.target_ko].some((v) => (v ?? '').trim())

export const toFinderPrograms = (categories: EducationCategory[]): FinderProgram[] =>
  categories.flatMap((category) =>
    category.programs.filter((p) => !isReading(p)).map((program) => ({ program, category, sessions: programSessions(program) })),
  )

export const findHits = (all: FinderProgram[], whoKey: string, whenKey: string) => {
  const who = WHO.find((w) => w.key === whoKey)
  const when = WHEN.find((w) => w.key === whenKey) ?? WHEN[0]
  if (!who) return []
  return all.filter((f) => who.match(f) && (when.key === 'any' || f.sessions.length === 0 || f.sessions.some(when.match)))
}

const nowMin = (now: Date) => now.getHours() * 60 + now.getMinutes()
const startMin = (s: EduSession) => s.h * 60 + s.mi

/** 지금부터 몇 분 뒤 시작하는지 (진행 중이면 0, 오늘 이미 지났으면 다음 주) */
export const minutesUntil = (s: EduSession, now: Date) => {
  if (isLive(s, now)) return 0
  let d = (s.day - now.getDay() + 7) % 7
  if (d === 0 && (isOver(s, now) || startMin(s) <= nowMin(now))) d = 7
  return d * 1440 + startMin(s) - nowMin(now)
}

export interface Near {
  s: EduSession
  m: number
}

/** 고른 '언제'에 맞는 모임 중 가장 가까운 것 */
export const soonest = (f: FinderProgram, whenKey: string, now: Date): Near | null => {
  const when = WHEN.find((w) => w.key === whenKey) ?? WHEN[0]
  const list = f.sessions.filter((s) => when.key === 'any' || when.match(s)).map((s) => ({ s, m: minutesUntil(s, now) }))
  return list.sort((a, b) => a.m - b.m)[0] ?? null
}

/** 며칠 뒤인지 (0 = 오늘) */
export const dayOffset = (m: number, now: Date) => Math.floor((nowMin(now) + m) / 1440)

export type GroupKey = 'today' | 'tomorrow' | 'week' | 'next' | 'free'

export const groupByNear = (hits: FinderProgram[], whenKey: string, now: Date) => {
  const order: GroupKey[] = ['today', 'tomorrow', 'week', 'next', 'free']
  const map = new Map<GroupKey, { f: FinderProgram; near: Near | null }[]>(order.map((k) => [k, []]))
  for (const f of hits) {
    const near = soonest(f, whenKey, now)
    if (!near) {
      map.get('free')!.push({ f, near })
      continue
    }
    const off = dayOffset(near.m, now)
    map.get(off === 0 ? 'today' : off === 1 ? 'tomorrow' : off >= 7 ? 'next' : 'week')!.push({ f, near })
  }
  for (const list of map.values()) list.sort((a, b) => (a.near?.m ?? 0) - (b.near?.m ?? 0))
  return order.map((key) => ({ key, items: map.get(key)! })).filter((g) => g.items.length > 0)
}

/** 알약 문구 — "지금 모이는 중" / "4시간 뒤" / "내일" / "3일 뒤" */
export const soonLabel = (m: number, now: Date, ko: boolean) => {
  if (m === 0) return ko ? '지금 모이는 중' : 'Now'
  const off = dayOffset(m, now)
  if (off === 0) {
    if (m < 60) return ko ? `${m}분 뒤` : `In ${m} min`
    const h = Math.floor(m / 60)
    return ko ? `${h}시간 뒤` : `In ${h}h`
  }
  if (off === 1) return ko ? '내일' : 'Tomorrow'
  return ko ? `${off}일 뒤` : `In ${off} days`
}
