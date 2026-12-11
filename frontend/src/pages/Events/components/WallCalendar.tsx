import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Event } from '../../../types/event'
import { MAX_PERSONAL_PER_DAY, type PersonalEvent } from '../../../api/personalEvent'
import PersonalNoteEditor from './PersonalNoteEditor'
import { KO_WEEKDAYS, calendarDateKey, kstNow } from '../../../utils/date'
import { buildEventDateMap, formatEventStartTime } from '../utils/dateGrouping'
import { daysLeftLabel } from '../utils/weekPostcards'
import { MY_KIND_LABEL, type CalendarLayer, type MyKind, type MySchedule } from '../hooks/useMySchedule'
import '../styles/weekPostcard.css'
import '../styles/wallCalendar.css'

/**
 * /events 달력 — 교회에서 나눠 주던 벽달력 한 장(A) + 그 아래 하루 한 장 일력(D).
 * 칸 안에 일정 이름이 그대로 인쇄돼 있어 누르지 않아도 무슨 날인지 보이고,
 * 점선 아래 일력 칸엔 고른 날(없으면 오늘) 일정이 늘 펼쳐져 있다.
 * 시안 /#/dev/events-calendar (a·d)
 *
 * 로그인하면 '내 일정' 층이 겹친다 — 인쇄된 달력 위에 초록 펜으로 적어 둔 메모처럼:
 * 칸엔 손글씨 한마디(참석 응답·좌석이 붙은 교회 일정엔 펜 동그라미), 일력엔 종류 카드.
 * 일력의 '이 날에 적어 두기'로 내 일정 한 줄을 직접 적을 수 있다(그 자리에서 고치기·지우기).
 */

interface WallCalendarProps {
  date: Date
  events: Event[]
  /** 공휴일 'YYYY-MM-DD' → 이름 (임시·대체공휴일 포함) */
  holidays?: Map<string, string>
  /** 고른 날(YYYY-MM-DD). 없으면 이번 달을 볼 때 오늘을 펼친다 */
  selectedKey: string | null
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  onSelectDate: (d: Date) => void
  /** 일력 넘기기(전날·다음 날) — 달이 바뀌면 달력도 따라 넘긴다 */
  onStepDay: (d: Date) => void
  /** PC 레일에서만 — 종이 맨 아래 '다가오는 일정' */
  upcoming?: { event: Event; key: string }[]
  /** 내 일정 층 — 비로그인이면 enabled=false 로 와서 달력이 예전 그대로다 */
  mine?: MySchedule
  /** 전체 / 교회 일정만 / 내 일정만 */
  layer?: CalendarLayer
  onLayer?: (layer: CalendarLayer) => void
  className?: string
}

const LAYERS: { id: CalendarLayer; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'church', label: '교회' },
  { id: 'mine', label: '내 일정' },
]

// 내 일정 종류 선화 (24 격자, 스트로크)
const PENCIL = 'M12 20h9 M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z'
const MY_KIND_PATH: Record<MyKind, string> = {
  memo: PENCIL,
  plan: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  group:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  rsvp: 'M20 6L9 17l-5-5',
  seat: 'M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6z M14 5v14',
  capsule: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M3 7l9 6 9-6',
}
const Stroke = ({ d, size, width = 2 }: { d: string; size: number; width?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

// 달마다 손글씨 한마디 (0 = 1월)
const MONTH_WORD = [
  '새 마음으로 여는 달',
  '말씀으로 겨울을 나는 달',
  '새싹처럼 돋아나는 달',
  '부활의 기쁨을 나누는 달',
  '가정을 돌아보는 달',
  '푸르게 자라는 달',
  '쉼을 배우는 달',
  '한여름 은혜의 달',
  '열매를 기다리는 달',
  '열매 맺는 달',
  '감사가 익어 가는 달',
  '기다림의 달',
]
// 일력 한마디 (0 = 주일)
const SUNDAY_WORD = [
  '오늘은 주일, 예배당에서 만나요',
  '주일까지 여섯 밤',
  '주일까지 다섯 밤',
  '주일까지 네 밤',
  '주일까지 세 밤',
  '주일까지 두 밤',
  '내일이 주일이에요',
]

const parseKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const weekdayName = (d: Date) => (d.getDay() === 0 ? '주일' : `${KO_WEEKDAYS[d.getDay()]}요일`)
const fullDay = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일 ${weekdayName(d)}`
const shortHolidayName = (name: string) => (name.startsWith('대체공휴일') ? '대체휴일' : name)

/** 칸에 인쇄할 짧은 이름 — 우리말은 끝 낱말이 알맹이("…를 위한 공동의회" → "공동의회") */
const shortTitle = (title: string): string => {
  const words = title.trim().split(/\s+/)
  const last = words[words.length - 1]
  // 띄어쓰기는 남겨 둔다 — twoLines가 그 자리에서 줄을 끊는다("중보기도 종강" → 중보기도 / 종강)
  return last.length <= 2 && words.length > 1 ? words.slice(-2).join(' ') : last
}
/** 끝에 붙는 행사 낱말 — 줄을 낱말 경계에서 끊는 데 쓴다(긴 것부터) */
const LABEL_TAILS = [
  '기도회', '수련회', '부흥회', '헌신예배', '감사절', '세미나',
  '예배', '주일', '기도', '대회', '교육', '의회', '집회', '모임', '축제', '잔치', '행사',
  '김장', '심방', '세례', '입교', '성찬', '특강', '캠프', '여행', '찬양', '봉사', '훈련', '공부',
]
/** 칸 폭(네 글자)에 맞춰 두 줄로 — 낱말 중간에서 끊지 않는다
 *  "학습·세례·입교" → 학습 / 세례·입교, "추수감사주일" → 추수감사 / 주일, "새벽기도회" → 새벽 / 기도회 */
const twoLines = (spaced: string): string[] => {
  const label = spaced.replace(/\s+/g, '')
  if (label.length <= 4) return [label]
  // 0) 띄어 쓴 자리가 있으면 거기서 — 두 줄 다 네 글자 안이면 그대로
  const words = spaced.trim().split(/\s+/)
  if (words.length === 2 && words.every((w) => w.length <= 4)) return words
  // 1) 가운뎃점으로 이어진 이름은 점 자리에서 — 두 줄 중 긴 쪽이 가장 짧아지는 곳
  const parts = label.split('·')
  if (parts.length > 1) {
    let best: string[] | null = null
    for (let i = 1; i < parts.length; i++) {
      const lines = [parts.slice(0, i).join('·'), parts.slice(i).join('·')]
      if (!best || Math.max(...lines.map((l) => l.length)) < Math.max(...best.map((l) => l.length))) best = lines
    }
    if (best && best.every((l) => l.replace(/·/g, '').length <= 4)) return best
  }
  // 2) 끝 낱말(기도회·주일·대회…)을 아랫줄로
  const tail = LABEL_TAILS.find((t) => label.endsWith(t) && label.length - t.length >= 1 && label.length - t.length <= 4)
  if (tail) return [label.slice(0, -tail.length), tail]
  // 3) 그 밖엔 글자 수로 고르게
  const cut = Math.min(4, Math.ceil(label.length / 2))
  return [label.slice(0, cut), label.slice(cut, cut + 4)]
}

const Chevron = ({ dir }: { dir: 'l' | 'r' }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points={dir === 'l' ? '15 18 9 12 15 6' : '9 18 15 12 9 6'} />
  </svg>
)

const WallCalendar = ({
  date,
  events,
  holidays,
  selectedKey,
  onPrev,
  onNext,
  onToday,
  onSelectDate,
  onStepDay,
  upcoming,
  mine,
  layer = 'all',
  onLayer,
  className = '',
}: WallCalendarProps) => {
  const navigate = useNavigate()
  const eventMap = useMemo(() => buildEventDateMap(events), [events])
  const today = kstNow() // 서울 기준 '오늘'
  const todayKey = calendarDateKey(today)
  const year = date.getFullYear()
  const month = date.getMonth()

  const cells = useMemo(() => {
    const lead = new Date(year, month, 1).getDay()
    const days = new Date(year, month + 1, 0).getDate()
    const list: { d: Date; inMonth: boolean }[] = []
    for (let i = lead; i > 0; i--) list.push({ d: new Date(year, month, 1 - i), inMonth: false })
    for (let i = 1; i <= days; i++) list.push({ d: new Date(year, month, i), inMonth: true })
    while (list.length % 7 !== 0) list.push({ d: new Date(year, month, list.length - lead + 1), inMonth: false })
    return list
  }, [year, month])

  // 일력에 펼칠 날 — 고른 날, 없으면 (이번 달을 볼 때만) 오늘
  const viewingThisMonth = year === today.getFullYear() && month === today.getMonth()
  const shownKey = selectedKey ?? (viewingThisMonth ? todayKey : null)
  const shown = shownKey ? parseKey(shownKey) : null
  // 층 — 내 일정은 로그인했을 때만 있다. '내 일정'만 볼 땐 교회 일정을 걷어 내되, 내 표시가 붙은 것은 칸에 남긴다
  const hasMine = !!mine?.enabled
  const showChurch = !hasMine || layer !== 'mine'
  const showMine = hasMine && layer !== 'church'
  const shownEvents = shownKey && showChurch ? (eventMap.get(shownKey) ?? []) : []
  const shownMine = shownKey && showMine ? (mine?.byDate.get(shownKey) ?? []) : []
  // 적는 중인 내 일정 — 어느 날에(key), 무엇을 고치는지(item 없으면 새로 적기). 다른 날을 펼치면 저절로 닫힌다
  const [note, setNote] = useState<{ key: string; item?: PersonalEvent } | null>(null)
  // 다른 날을 펼치거나 '교회' 층으로 바꾸면 적던 칸을 아예 접는다 — 남겨 두면 그 날로 돌아왔을 때
  // 내용이 비워진 편집 칸이 저절로 다시 펼쳐진다
  if (note && (note.key !== shownKey || !showMine)) setNote(null)
  const noteOpen = !!note && note.key === shownKey && showMine
  const memoCount = shownMine.filter((m) => m.kind === 'memo').length
  // 편집 칸을 닫을 때(지우기·고치기·취소) 일력 한 장의 높이를 그대로 붙잡아 둔다 — 칸이 접히며 종이가 줄면
  // 그 아래 엽서들이 한꺼번에 딸려 올라와 화면 전체가 번쩍 다시 그려지는 것처럼 보인다.
  // 다른 날을 펼치면 이 장이 새로 만들어져(key) 붙잡은 높이도 저절로 풀린다
  const dayPageRef = useRef<HTMLDivElement>(null)
  const closeNote = () => {
    const el = dayPageRef.current
    if (el) {
      // 시각 고르기 칸까지 펼친 채 닫으면 그 큰 높이가 통째로 남아 일력 아래가 휑하게 빈다 —
      // 그 칸 몫은 빼고 붙잡는다(시각을 고르면 어차피 접히던 높이다)
      const picker = el.querySelector<HTMLElement>('.wcal-time')
      const pickerSpace = picker ? picker.offsetHeight + parseFloat(getComputedStyle(picker).marginTop) : 0
      el.style.minHeight = `${el.offsetHeight - pickerSpace}px`
    }
    setNote(null)
  }
  const shownHoliday = shownKey ? holidays?.get(shownKey) : undefined
  const shownRed = !!shown && (shown.getDay() === 0 || !!shownHoliday)

  // 일정 없는 날엔 그 뒤 가장 가까운 일정으로 이어 준다
  const nextKey =
    shownKey && showChurch && shownEvents.length === 0 && shownMine.length === 0
      ? [...eventMap.keys()].filter((k) => k > shownKey).sort()[0]
      : undefined
  const nextAfter = nextKey ? { key: nextKey, event: eventMap.get(nextKey)![0] } : null

  const step = (n: number) => {
    if (shown) onStepDay(new Date(shown.getFullYear(), shown.getMonth(), shown.getDate() + n))
  }
  const open = (id: number) => navigate(`/events/${id}`)

  return (
    <article className={`wpc wcal ${className}`}>
      {/* 머리 — 큰 달 숫자 + 손글씨 한마디 */}
      <header className="wcal-head">
        <span className="wcal-month wpc-serif" aria-hidden="true">{month + 1}</span>
        <h2 className="wcal-year">
          {year}년<span className="sr-only"> {month + 1}월</span>
        </h2>
        <div className="wcal-nav">
          <button type="button" onClick={onToday} className="wcal-nav-today">오늘</button>
          <button type="button" onClick={onPrev} aria-label="이전 달" className="wcal-nav-btn"><Chevron dir="l" /></button>
          <button type="button" onClick={onNext} aria-label="다음 달" className="wcal-nav-btn"><Chevron dir="r" /></button>
        </div>
        <p className="wpc-hand wcal-word">{MONTH_WORD[month]}</p>
      </header>

      {hasMine && onLayer && (
        <div className="wcal-layers" role="group" aria-label="달력에 보일 일정">
          {LAYERS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={layer === l.id}
              onClick={() => onLayer(l.id)}
              className={`wcal-layer ${l.id === 'mine' ? 'is-mine' : ''}`}
            >
              {l.label}
            </button>
          ))}
        </div>
      )}

      <div className="wcal-wds" aria-hidden="true">
        {KO_WEEKDAYS.map((w, i) => (
          <span key={w} className={i === 0 ? 'is-red' : i === 6 ? 'is-sat' : ''}>{w}</span>
        ))}
      </div>

      <div className="wcal-grid">
        {cells.map(({ d, inMonth }) => {
          const key = calendarDateKey(d)
          const all = inMonth ? (eventMap.get(key) ?? []) : []
          const myList = inMonth && showMine ? (mine?.byDate.get(key) ?? []) : []
          // 칸에 인쇄할 일정 — 내 표시가 붙은 것을 앞세운다(그 이름에 동그라미가 쳐진다)
          const markedEv = showMine ? all.find((e) => mine?.marked.has(e.id)) : undefined
          const list = showChurch ? all : all.filter((e) => mine?.marked.has(e.id))
          const labelEv = markedEv ?? list[0]
          const holidayName = holidays?.get(key)
          const isToday = key === todayKey
          const isSelected = inMonth && key === selectedKey
          // 공휴일은 요일과 상관없이 주일과 같은 붉은색
          const tone = d.getDay() === 0 || holidayName ? 'is-red' : d.getDay() === 6 ? 'is-sat' : ''
          return (
            <button
              key={key}
              type="button"
              disabled={!inMonth}
              onClick={() => onSelectDate(d)}
              aria-pressed={inMonth ? isSelected : undefined}
              aria-label={
                inMonth
                  ? `${fullDay(d)}${isToday ? ' 오늘' : ''}${holidayName ? ` ${holidayName}` : ''}${list.length ? ` 일정 ${list.length}개: ${list.map((e) => e.title).join(', ')}` : ''}${myList.length ? ` 내 일정 ${myList.length}개: ${myList.map((m) => `${MY_KIND_LABEL[m.kind]} ${m.title}`).join(', ')}` : ''}`
                  : undefined
              }
              title={holidayName}
              className={`wcal-cell ${inMonth ? '' : 'is-out'} ${isSelected ? 'is-sel' : ''} ${isToday ? 'is-today' : ''}`}
            >
              <span className={`wcal-num wpc-serif ${tone}`}>{d.getDate()}</span>
              {inMonth && holidayName && <span className="wcal-holiday">{shortHolidayName(holidayName)}</span>}
              {labelEv && (
                <span className="wcal-mark">
                  <span className="wcal-label">
                    {twoLines(shortTitle(labelEv.title)).map((line, i) => <span key={i}>{line}</span>)}
                    {list.length > 1 && <i>외 {list.length - 1}</i>}
                  </span>
                  {markedEv && (
                    <svg className="wcal-ring" viewBox="0 0 56 40" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M6 22C4 9 20 3 34 4c12 1 19 8 17 18-2 10-16 15-29 13C11 33 5 28 7 18c1-7 10-12 22-13" vectorEffect="non-scaling-stroke" />
                    </svg>
                  )}
                </span>
              )}
              {myList.length > 0 && (
                <span className="wpc-hand wcal-hand">
                  {myList[0].short}
                  {myList.length > 1 && ` +${myList.length - 1}`}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <p className="wcal-foot wpc-serif">대한예수교장로회 참빛교회</p>
      <div className="wcal-tear" aria-hidden="true" />

      {/* 일력 한 장 — 고른 날(없으면 오늘) */}
      {shown && shownKey ? (
        <section className="wcal-day" aria-live="polite">
          <div key={shownKey} ref={dayPageRef} className="wcal-day-page">
            <div className="wcal-day-top">
              <span className={`wcal-day-num wpc-serif ${shownRed ? 'is-red' : ''}`}>{shown.getDate()}</span>
              <p className={`wcal-day-wd ${shownRed ? 'is-red' : ''}`}>
                {weekdayName(shown)}
                {shownKey === todayKey && <span className="wcal-chip">오늘</span>}
                {shownHoliday && <span className="wcal-day-holiday">{shownHoliday}</span>}
              </p>
              <div className="wcal-nav">
                <button type="button" onClick={() => step(-1)} aria-label="전날" className="wcal-nav-btn"><Chevron dir="l" /></button>
                <button type="button" onClick={() => step(1)} aria-label="다음 날" className="wcal-nav-btn"><Chevron dir="r" /></button>
              </div>
              <p className="wpc-hand wcal-day-word">{SUNDAY_WORD[shown.getDay()]}</p>
            </div>

            {shownEvents.length > 0 && (
              <ul className="wcal-rows">
                {shownEvents.map((ev) => (
                  <li key={ev.id}>
                    <button type="button" onClick={() => open(ev.id)} className="wcal-row">
                      <span className="wcal-row-time">{formatEventStartTime(ev)}</span>
                      <span className="min-w-0 flex-1">
                        <b className="wcal-row-title">{ev.title}</b>
                        {ev.location && <span className="wcal-row-place">{ev.location}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {/* 내 일정 — 종류 카드. 누르면 그 화면(기도방 모임·좌석표·통독·캡슐)으로 */}
            {shownMine.map((m) => {
              const personal = m.personal
              // 고치는 중인 줄은 편집 칸이 대신한다
              if (personal && noteOpen && note?.item?.id === personal.id) return null
              const onPick = () => {
                if (personal) setNote({ key: shownKey, item: personal })
                else if (m.to) navigate(m.to)
              }
              return (
              <button key={m.id} type="button" onClick={onPick} className="wcal-mine">
                <span className="wcal-mine-ico"><Stroke d={MY_KIND_PATH[m.kind]} size={20} /></span>
                <span className="min-w-0 flex-1">
                  <span className="wcal-mine-kind">{MY_KIND_LABEL[m.kind]}</span>
                  <b>{m.title}</b>
                  <span className="wcal-mine-sub">{m.sub}</span>
                </span>
                <span className="wcal-mine-go">
                  {personal ? <span className="wcal-mine-edit">고치기</span> : <Stroke d="M9 6l6 6-6 6" size={18} />}
                </span>
              </button>
              )
            })}

            {shownEvents.length === 0 && shownMine.length === 0 && !noteOpen && (
              <div className="wcal-empty">
                <p className="wcal-none">{layer === 'mine' && hasMine ? '내 일정이 없는 날이에요.' : '일정이 없는 날이에요.'}</p>
                {nextAfter && (
                  <button type="button" onClick={() => open(nextAfter.event.id)} className="wcal-next">
                    <span className="wcal-pill">
                      다음 일정{nextAfter.key > todayKey ? ` · ${daysLeftLabel(nextAfter.key)}` : ''}
                    </span>
                    <b>{nextAfter.event.title}</b>
                    <span className="wcal-next-when">
                      {fullDay(parseKey(nextAfter.key))} · {formatEventStartTime(nextAfter.event)}
                    </span>
                  </button>
                )}
              </div>
            )}

            {showMine && mine?.memoError && (
              <p className="wcal-memo-err" role="status">
                적어 둔 일정을 불러오지 못했어요.
                <button type="button" onClick={mine.retryMemo}>다시 받기</button>
              </p>
            )}

            {/* 내 일정 직접 적기 — 그 자리에 펼친다 */}
            {showMine &&
              (noteOpen ? (
                <PersonalNoteEditor
                  key={note?.item?.id ?? 'new'}
                  dateKey={shownKey}
                  initial={note?.item}
                  onClose={closeNote}
                />
              ) : memoCount >= MAX_PERSONAL_PER_DAY ? (
                <p className="wcal-full">하루에 {MAX_PERSONAL_PER_DAY}줄까지 적을 수 있어요. 이 날은 다 찼어요.</p>
              ) : (
                <button type="button" onClick={() => setNote({ key: shownKey })} className="wcal-add">
                  <Stroke d="M12 5v14 M5 12h14" size={18} width={2.4} />
                  이 날에 적어 두기
                </button>
              ))}

            {showMine && (
              <p className="wcal-private">
                <Stroke d="M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z M8 11V7a4 4 0 0 1 8 0v4" size={15} />
                초록 펜으로 적힌 것은 나에게만 보여요
              </p>
            )}
          </div>
        </section>
      ) : (
        <p className="wcal-hint">달력에서 날짜를 누르면 그날 일정이 여기에 크게 나와요.</p>
      )}

      {upcoming && upcoming.length > 0 && (
        <section className="wcal-up">
          <p className="wcal-up-title">다가오는 일정</p>
          {upcoming.map(({ event: ev, key }) => (
            <button key={ev.id} type="button" onClick={() => open(ev.id)} className="wcal-up-row">
              <span className="wcal-pill">{daysLeftLabel(key)}</span>
              <span className="min-w-0 flex-1">
                <b>{ev.title}</b>
                <span>{fullDay(parseKey(key))} · {formatEventStartTime(ev)}</span>
              </span>
            </button>
          ))}
        </section>
      )}
    </article>
  )
}

export default WallCalendar
