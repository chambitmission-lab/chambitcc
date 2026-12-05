import { useMemo } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { fetchEvents } from '../../../api/event'
import type { PersonalEvent } from '../../../api/personalEvent'
import { getSeatEvents } from '../../../api/seatEvent'
import { useTodayReadings } from '../../../hooks/useBiblePlan'
import { eventKeys } from '../../../hooks/useEvents'
import { useMyGroups } from '../../../hooks/useGroups'
import { usePersonalEvents } from '../../../hooks/usePersonalEvents'
import { seatKeys } from '../../../hooks/useSeatEvents'
import { useMyCapsules } from '../../../hooks/useTimeCapsule'
import type { Event } from '../../../types/event'
import { isAuthenticated } from '../../../utils/auth'
import { calendarDateKey, kstNow, toKstCalendarDate } from '../../../utils/date'
import { formatEventStartTime } from '../utils/dateGrouping'

/**
 * /events 달력의 '내 일정' 층 — 사용자가 따로 입력하지 않아도 앱이 이미 아는 것만 모은다.
 *   참석 응답한 교회 일정 · 내 소그룹 모임 · 예약한 좌석 · 타임캡슐 도착일 · 오늘 읽을 통독 분량
 * 여기에 달력에 직접 적어 둔 한 줄(memo)이 더해진다 — 이것만 사용자가 입력한다.
 * 전부 본인 토큰으로만 받는 데이터라 다른 사람(관리자 포함)에게는 보이지 않는다.
 * 시안: 인쇄된 벽달력 위에 초록 펜으로 적은 메모(A) + 일력의 종류 카드(B)
 */

export type MyKind = 'memo' | 'plan' | 'group' | 'rsvp' | 'seat' | 'capsule'
/** 달력이 무엇을 보여 줄지 — 전체 / 교회 일정만 / 내 일정만 */
export type CalendarLayer = 'all' | 'church' | 'mine'

export interface MyItem {
  id: string
  kind: MyKind
  /** 달력 칸에 손글씨로 적히는 네댓 글자 */
  short: string
  title: string
  sub: string
  /** 눌렀을 때 갈 화면 — 직접 적은 일정(memo)은 화면 이동 대신 그 자리에서 고친다 */
  to?: string
  /** 직접 적은 일정이면 원본 — 고치기·지우기에 쓴다 */
  personal?: PersonalEvent
  /** 교회 일정에 붙은 표시면 그 일정 id — 칸에서 그 이름에 펜 동그라미를 친다 */
  eventId?: number
}

export interface MySchedule {
  /** 로그인 여부 — false 면 달력은 예전 그대로(층 고르기도 숨긴다) */
  enabled: boolean
  /** 'YYYY-MM-DD'(서울) → 그날의 내 일정 */
  byDate: Map<string, MyItem[]>
  /** 내 표시(참석·좌석)가 붙은 교회 일정 id */
  marked: Set<number>
  /** 직접 적어 둔 일정을 받지 못했다 — 지워진 것으로 오해하지 않게 일력에 알린다 */
  memoError: boolean
  retryMemo: () => void
}

export const MY_KIND_LABEL: Record<MyKind, string> = {
  memo: '적어 둔 일정',
  plan: '성경 통독',
  group: '소그룹',
  rsvp: '참석 응답',
  seat: '좌석 예약',
  capsule: '타임캡슐',
}

// 한 날에 여럿이면 이 순서로 — 칸에는 맨 앞 하나만 적힌다
const KIND_ORDER: MyKind[] = ['memo', 'seat', 'rsvp', 'group', 'capsule', 'plan']
/** 소그룹이 아주 많은 사람도 요청이 끝없이 늘지 않게 */
const MAX_GROUPS = 8
const GROUP_PAGE = 100
/** 한 그룹에서 이어받는 페이지 한도 — 500건이면 두 달치로는 넘칠 일이 없다 */
const MAX_GROUP_PAGES = 5

/** 한 소그룹의 기간 내 모임 전부 — 100건을 넘으면 이어받는다(안 그러면 뒤 모임이 조용히 빠진다) */
const fetchAllGroupEvents = async (startDate: string, endDate: string, gid: number): Promise<Event[]> => {
  const all: Event[] = []
  for (let page = 0; page < MAX_GROUP_PAGES; page++) {
    const { items } = (await fetchEvents(startDate, endDate, undefined, page * GROUP_PAGE, GROUP_PAGE, gid)).data
    all.push(...items)
    if (items.length < GROUP_PAGE) break
  }
  return all
}

const dateKeyOf = (iso: string): string => calendarDateKey(toKstCalendarDate(iso))

/** 'HH:MM'(24시간) → '오후 8:00' */
export const formatClock = (hhmm: string): string => {
  const [h, m] = hhmm.split(':').map(Number)
  return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')}`
}

export const useMySchedule = (events: Event[], startDate: string, endDate: string): MySchedule => {
  const enabled = isAuthenticated()

  const { data: myGroups } = useMyGroups(enabled)
  const groupIds = useMemo(
    () => (myGroups?.data?.items ?? []).slice(0, MAX_GROUPS).map((g) => g.id),
    [myGroups],
  )
  // 소그룹 전용 모임은 공개 목록에 없다 — 내 그룹마다 같은 기간으로 따로 받는다.
  // 키를 일정 목록 접두사 아래에 두어, 일정이 바뀌면(lists 무효화) 함께 새로 받는다
  const groupEvents = useQueries({
    queries: groupIds.map((gid) => ({
      queryKey: [...eventKeys.lists(), 'mine', startDate, endDate, gid] as const,
      queryFn: () => fetchAllGroupEvents(startDate, endDate, gid),
      enabled,
      staleTime: 1000 * 60 * 5,
    })),
    combine: (results) => results.flatMap((r) => r.data ?? []),
  })

  const { data: seatEvents } = useQuery({
    queryKey: seatKeys.list(),
    queryFn: () => getSeatEvents(),
    enabled,
    staleTime: 1000 * 60,
  })
  const { data: capsules } = useMyCapsules(enabled)
  const { data: today } = useTodayReadings(enabled)
  const { data: personal, isError: memoError, refetch: refetchMemo } = usePersonalEvents(startDate, endDate, enabled)

  return useMemo(() => {
    const byDate = new Map<string, MyItem[]>()
    const marked = new Set<number>()
    const retryMemo = () => void refetchMemo()
    if (!enabled) return { enabled, byDate, marked, memoError: false, retryMemo }

    const add = (key: string, item: MyItem) => {
      const list = byDate.get(key)
      if (list) list.push(item)
      else byDate.set(key, [item])
    }
    const churchById = new Map(events.map((e) => [e.id, e]))

    // 달력에 직접 적어 둔 한 줄 — 서버가 시각 이른 순(시각 없는 메모는 뒤)으로 준다
    for (const p of personal ?? []) {
      add(p.event_date, {
        id: `memo-${p.id}`,
        kind: 'memo',
        short: p.title.replace(/\s+/g, '').slice(0, 5),
        title: p.title,
        sub: p.start_time ? formatClock(p.start_time) : '하루 중',
        personal: p,
      })
    }

    // 참석 응답 — 가겠다고(또는 갈 수도 있다고) 답한 교회 일정
    for (const ev of events) {
      const status = ev.user_attendance_status
      if (status !== 'attending' && status !== 'maybe') continue
      marked.add(ev.id)
      add(dateKeyOf(ev.start_datetime), {
        id: `rsvp-${ev.id}`,
        kind: 'rsvp',
        short: status === 'attending' ? '참석!' : '갈까?',
        title: ev.title,
        sub: status === 'attending' ? '참석한다고 답했어요' : '갈 수도 있다고 답했어요',
        to: `/events/${ev.id}`,
        eventId: ev.id,
      })
    }

    // 내 소그룹 모임
    for (const ev of groupEvents) {
      const groupName = ev.group?.name ?? '소그룹'
      add(dateKeyOf(ev.start_datetime), {
        id: `group-${ev.id}`,
        kind: 'group',
        short: groupName.replace(/\s+/g, '').slice(0, 4),
        title: ev.title,
        sub: `${formatEventStartTime(ev)} · ${groupName}`,
        to: `/events/${ev.id}`,
      })
    }

    // 예약한 좌석 — 교회 일정에 딸린 행사면 그 일정 날짜에, 아니면 공연 시각에
    for (const seat of seatEvents ?? []) {
      if (seat.my_seats.length === 0) continue
      const linked = seat.event_id != null ? churchById.get(seat.event_id) : undefined
      const when = linked?.start_datetime ?? seat.performance_at
      if (!when) continue
      if (linked) marked.add(linked.id)
      add(dateKeyOf(when), {
        id: `seat-${seat.id}`,
        kind: 'seat',
        short: seat.my_seats.length === 1 ? `${seat.my_seats[0]} 자리` : `좌석 ${seat.my_seats.length}`,
        title: seat.title,
        sub: `내 자리 ${seat.my_seats.join(' · ')}`,
        to: `/seats/${seat.id}`,
        eventId: linked?.id,
      })
    }

    // 타임캡슐 — 아직 봉인 중인 것의 도착일
    for (const c of capsules?.sealed ?? []) {
      const sentToOther = c.role === 'sender'
      add(dateKeyOf(c.open_at), {
        id: `capsule-${c.id}`,
        kind: 'capsule',
        short: sentToOther ? '캡슐 배달' : '캡슐 도착',
        // 카드 머리에 종류('타임캡슐')가 이미 적혀 있다 — 이름을 짧게 두어 휴대폰에서 '날' 한 글자만 넘어가지 않게
        title: sentToOther ? `${c.recipient_name ?? '받는 분'}께 도착하는 날` : '편지가 도착하는 날',
        sub: c.title ?? (c.role === 'recipient' ? `${c.sender_name} 님이 보낸 편지` : '내가 나에게 보낸 편지'),
        to: `/capsule/${c.id}`,
      })
    }

    // 통독 — 오늘 읽을 분량 (앞날의 분량은 서버가 오늘 것만 알려 준다)
    const todayKey = calendarDateKey(kstNow())
    for (const r of today?.items ?? []) {
      const refs = r.passages
        .map((p) => {
          if (p.reference) return p.reference
          const chapters = p.chapter_end > p.chapter_start ? `${p.chapter_start}–${p.chapter_end}` : `${p.chapter_start}`
          return `${p.book_name_ko ?? ''} ${chapters}장`.trim()
        })
        .join(', ')
      add(todayKey, {
        id: `plan-${r.plan_id}`,
        kind: 'plan',
        short: `${r.day_number}일차`,
        title: `${r.plan_title} ${r.day_number}일차`,
        sub: r.done_today ? '오늘 분량을 읽었어요' : refs ? `오늘 읽을 분량 · ${refs}` : '오늘 읽을 분량이 있어요',
        to: `/bible/plans/${r.plan_id}`,
      })
    }

    for (const list of byDate.values()) {
      list.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
    }
    return { enabled, byDate, marked, memoError, retryMemo }
  }, [enabled, events, groupEvents, seatEvents, capsules, today, personal, memoError, refetchMemo])
}
