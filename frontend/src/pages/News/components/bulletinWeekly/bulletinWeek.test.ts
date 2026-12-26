import { describe, expect, it } from 'vitest'
import { BULLETIN_1101 } from './bulletin1101.fixture'
import {
  announceSummary,
  bestOption,
  eventStatus,
  findMinutes,
  fromKstIso,
  groupByDay,
  parseBulletinWeek,
  reminderTitle,
  remindAt,
  todoItems,
  toKstIso,
  topThree,
  whenLabel,
} from './bulletinWeek'
import { liveServiceName, sermonEntries, sermonForNow, sermonServiceNames } from './weeklyModel'

const at = (m: number, d: number, h = 0, mi = 0) => new Date(2026, m - 1, d, h, mi)
const week = parseBulletinWeek(BULLETIN_1101)
const byTitle = (t: string) => week.events.find(e => e.title.includes(t))!

describe('groupByDay', () => {
  it('같은 날 하루짜리끼리만 묶고 날짜순으로 놓는다 — 기간 소식은 혼자', () => {
    const ev = (title: string, start: Date | null, end: Date | null = null) => ({ ev: { ...week.events[0], title, start, end } })
    const groups = groupByDay([
      ev('송구영신예배', at(12, 31)),
      ev('임명', at(12, 27)),
      ev('성경학교', at(12, 27), at(12, 29)),
      ev('안내', null),
      ev('구역 모임', at(12, 27)),
    ])
    expect(groups.map(g => g.map(x => x.ev.title))).toEqual([['임명', '구역 모임'], ['성경학교'], ['송구영신예배']])
  })
})

describe('parseBulletinWeek — 11/1 실제 주보', () => {
  it('주일과 일정 묶음', () => {
    expect(week.sunday).toEqual(at(11, 1))
    expect(week.events).toHaveLength(8)
    expect(week.later.map(l => l.date)).toEqual([at(11, 15), at(11, 16), at(11, 23), at(11, 29)])
    expect(week.later[0].text).toBe('추수감사주일')
  })

  it('새벽기도회: 기간·새벽 시각·장소', () => {
    const ev = byTitle('도우소서')
    expect([ev.start, ev.end]).toEqual([at(11, 2), at(11, 4)])
    expect(ev.minutes).toBe(5 * 60 + 30)
    expect(ev.place).toBe('3층 본당')
    expect(whenLabel(ev)).toBe('11/2(월)~4(수) 오전 5:30')
  })

  it('다음 주일·오늘·연락처·쉼표 장소', () => {
    expect(byTitle('설립').start).toEqual(at(11, 8))
    expect(byTitle('설립').minutes).toBe(14 * 60)
    expect(byTitle('제직회').start).toEqual(at(11, 1))
    expect(byTitle('제직회').minutes).toBeNull()
    expect(byTitle('임시당회').minutes).toBe(15 * 60 + 30)
    expect(byTitle('임시당회').place).toBe('당회실')
    const apply = byTitle('세례')
    expect(apply.start).toEqual(at(11, 22))
    expect(apply.phone).toBe('010-5075-4774')
    expect(apply.contact).toBe('배닛시 목사')
    expect(byTitle('야유회').place).toBe('히스토리 캠퍼스(경기도 광주)')
    expect(byTitle('야유회').minutes).toBe(8 * 60)
    expect(byTitle('어린이').place).toBe('참빛교회')
    expect([byTitle('감사노트').start, byTitle('감사노트').end]).toEqual([at(11, 2), at(11, 14)])
  })
})

describe('시각 읽기', () => {
  it('오전/오후 없는 1~6시는 오후, 새벽이 있으면 아침', () => {
    expect(findMinutes('3시 모임')).toBe(15 * 60)
    expect(findMinutes('새벽 5시')).toBe(5 * 60)
    expect(findMinutes('오후 12시')).toBe(12 * 60)
    expect(findMinutes('오전 11:20')).toBe(11 * 60 + 20)
    expect(findMinutes('1시 반')).toBe(13 * 60 + 30)
    expect(findMinutes('3일간 모입니다')).toBeNull()
  })
})

describe('상태·3가지·챙길 일', () => {
  const sat = at(10, 31, 21) // 토요일 밤 주보를 본다
  it('상태', () => {
    expect(eventStatus(byTitle('도우소서'), at(11, 3, 9))?.kind).toBe('now')
    expect(eventStatus(byTitle('야유회'), at(11, 5, 12))?.kind).toBe('tomorrow')
    expect(eventStatus(byTitle('임시당회'), at(11, 1, 18))?.kind).toBe('past')
    expect(eventStatus(byTitle('세례'), at(11, 1, 9))?.kind).toBe('later')
  })

  it('3가지는 가까운 날짜순', () => {
    expect(topThree(week, at(11, 1, 9)).map(e => e.title)).toEqual(['제직회', '임시당회', '주여! 우리를 도우소서'])
    expect(announceSummary(BULLETIN_1101, sat)).toBe('꼭 알아둘 3가지 · 제직회 · 임시당회 · 주여! 우리를 도우소서')
  })

  it('챙길 일: 기간은 남은 가장 가까운 날', () => {
    const items = todoItems(week, at(11, 2, 6))
    const dawn = items.find(i => i.ev.title.includes('도우소서'))!
    expect(dawn.at).toEqual(at(11, 3, 5, 30))
  })

  it('알림 때 — 새벽 일은 30분 전, 지난 때는 다른 때로', () => {
    const items = todoItems(week, sat)
    const dawn = items.find(i => i.ev.title.includes('도우소서'))!
    expect(bestOption(dawn, sat)).toBe('m30')
    const picnic = items.find(i => i.ev.title.includes('야유회'))!
    expect(bestOption(picnic, sat)).toBe('eve')
    expect(remindAt(picnic, 'eve', sat)).toEqual(at(11, 5, 20))
    expect(reminderTitle(picnic, 'eve')).toBe('내일 오전 8시 구역장 & 부구역장 야유회')
    // 전날 저녁이 지났으면 1시간 전으로
    expect(bestOption(picnic, at(11, 5, 21), 'eve')).toBe('h1')
    // 시각 모르는 일은 몇 분 전 알림이 없다
    const council = todoItems(week, at(11, 1, 6)).find(i => i.ev.title === '제직회')!
    expect(remindAt(council, 'h1', at(11, 1, 6))).toBeNull()
    expect(bestOption(council, at(11, 1, 6))).toBe('morn')
  })
})

describe('KST ISO', () => {
  it('왕복', () => {
    const d = at(11, 5, 20)
    expect(toKstIso(d)).toBe('2026-11-05T20:00:00+09:00')
    expect(fromKstIso('2026-11-05T11:00:00Z')).toEqual(d)
  })
})

describe('sermonForNow — 지금 예배의 설교', () => {
  const ref = (d: Date) => sermonForNow(BULLETIN_1101, d)?.ref
  const A = '열왕기하 23장 21~30절'
  const B = '마가복음 5장 1~20절'
  const SERVICES = BULLETIN_1101.worship.schedule.map(s => s.name)

  it('주일 1~3부 시간엔 담임목사 설교', () => {
    expect(ref(at(11, 1, 6))).toBe(A)
    expect(ref(at(11, 1, 11, 30))).toBe(A)
    expect(ref(at(11, 1, 12, 30))).toBe(A)
  })

  it('3부가 끝나면 4부(열린 예배) 설교', () => {
    expect(ref(at(11, 1, 12, 40))).toBe(B)
    expect(ref(at(11, 1, 14))).toBe(B)
  })

  it('예배가 다 끝난 저녁엔 짐작하지 않는다 — 내 예배를 알면 그 설교', () => {
    const [first, last] = [SERVICES[0], SERVICES[SERVICES.length - 1]]
    expect(sermonForNow(BULLETIN_1101, at(11, 1, 18))).toBeNull()
    expect(sermonForNow(BULLETIN_1101, at(11, 1, 18), first)?.ref).toBe(A)
    expect(sermonForNow(BULLETIN_1101, at(11, 1, 18), last)?.ref).toBe(B)
    // 주중에도, 주일 새벽에도 내 예배 것
    expect(sermonForNow(BULLETIN_1101, at(11, 4, 14), last)?.ref).toBe(B)
    expect(sermonForNow(BULLETIN_1101, at(11, 1, 6), last)?.ref).toBe(B)
    // 지금 드리는 중인 예배가 있으면 그쪽이 먼저
    expect(liveServiceName(BULLETIN_1101, at(11, 1, 14))).toBe(last)
    expect(sermonForNow(BULLETIN_1101, at(11, 1, 14), first)?.ref).toBe(B)
    // 이번 주에 없는 예배 이름은 무시
    expect(sermonForNow(BULLETIN_1101, at(11, 1, 18), '없는 예배')).toBeNull()
  })

  it('"A / / B" — 빈 칸은 앞 예배와 같은 설교(12/20 실제 주보)', () => {
    const d = {
      ...BULLETIN_1101,
      worship: {
        ...BULLETIN_1101.worship,
        schedule: [
          { name: '이른 예배', time: '오전 7:30', preacher: '배닛시 목사' },
          { name: '밝은 예배', time: '오전 9:20', preacher: '배닛시 목사' },
          { name: '깊은 예배', time: '오전 11:20', preacher: '안동철 담임목사' },
        ],
        sermon: { title: '【낮은 곳에 오신 평강의 왕】 / / 【위험한 은혜】', subtitle: '미가 5장 1~9절 / / 누가복음 1장 26~33절' },
      },
    }
    expect(sermonEntries(d).map(s => [s.title, s.ref, !!s.link])).toEqual([
      ['낮은 곳에 오신 평강의 왕', '미가 5장 1~9절', true],
      ['위험한 은혜', '누가복음 1장 26~33절', true],
    ])
    expect(sermonServiceNames(d)).toEqual([['이른 예배', '밝은 예배'], ['깊은 예배']])
    expect(sermonForNow(d, at(12, 20, 9, 30))?.ref).toBe('미가 5장 1~9절')
    expect(sermonForNow(d, at(12, 20, 11, 30))?.ref).toBe('누가복음 1장 26~33절')
    expect(sermonForNow(d, at(12, 20, 20, 5))).toBeNull()
    expect(sermonForNow(d, at(12, 20, 20, 5), '밝은 예배')?.ref).toBe('미가 5장 1~9절')
    expect(sermonForNow(d, at(12, 20, 20, 5), '깊은 예배')?.ref).toBe('누가복음 1장 26~33절')
  })

  it('주중엔 정하지 않는다(고르는 시트로)', () => {
    expect(sermonForNow(BULLETIN_1101, at(11, 4, 14))).toBeNull()
  })

  it('설교가 하나면 언제나 그 설교', () => {
    const one = { ...BULLETIN_1101, worship: { ...BULLETIN_1101.worship, sermon: { title: '악의 패배', subtitle: B } } }
    expect(sermonForNow(one, at(11, 4, 14))?.ref).toBe(B)
  })
})
