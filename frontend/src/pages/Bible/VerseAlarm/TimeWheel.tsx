import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

/* ── 알람 시간 고르기 — 휴대폰 기본 알람과 같은 "돌리는 바퀴" ──
   시계판(시 → 분 두 단계, 작은 숫자 겨냥)이 어렵다는 의견으로 교체했다.
   · 오전/오후 · 시 · 분 세 바퀴를 한 화면에서 굴린다(단계 전환 없음).
   · 분은 5분 단위. 이미 저장된 알람이 5분 단위가 아니면 그 값만 목록에 끼워 넣어 보존한다.
   · 바퀴 위에는 고른 시간을 읽어 주는 큰 글자 한 줄("아침 7시 · 하루를 여는 말씀")과 "자주 고르는 때" 칩이 있다. */

export type AmPm = 'am' | 'pm'

export interface TimeValue {
  ampm: AmPm
  hour12: number
  minute: number
}

interface WheelItem<T> {
  value: T
  label: string
}

interface WheelProps<T> {
  items: WheelItem<T>[]
  value: T
  onChange: (value: T) => void
  ariaLabel: string
  className?: string
}

/** 스크롤이 멈췄다고 볼 때까지의 여유 — 스냅 애니메이션이 끝난 뒤에 값을 확정한다 */
const SETTLE_MS = 110

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function Wheel<T extends string | number>({
  items,
  value,
  onChange,
  ariaLabel,
  className = '',
}: WheelProps<T>) {
  const ref = useRef<HTMLDivElement>(null)
  const settleTimer = useRef<number | undefined>(undefined)
  const valueRef = useRef(value)
  valueRef.current = value

  const index = Math.max(0, items.findIndex((it) => it.value === value))
  const [live, setLive] = useState(index)
  const liveRef = useRef(index)

  /* 한 칸 높이 — PC 글씨 배율(zoom)에서도 맞도록 px 상수 대신 스크롤 범위에서 역산한다 */
  const stepOf = (el: HTMLDivElement) =>
    items.length > 1 ? (el.scrollHeight - el.clientHeight) / (items.length - 1) : 0

  const indexFromScroll = (el: HTMLDivElement) => {
    const step = stepOf(el)
    if (step <= 0) return 0
    return Math.min(items.length - 1, Math.max(0, Math.round(el.scrollTop / step)))
  }

  /* 처음 열릴 때는 애니메이션 없이 제자리에 */
  useLayoutEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = index * stepOf(el)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* 바깥에서 값이 바뀌면(칩·키보드) 그 칸으로 굴려 보낸다. 손으로 굴려 확정된 값이면 이미 그 자리다 */
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (indexFromScroll(el) === index) return
    el.scrollTo({
      top: index * stepOf(el),
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  useEffect(() => () => window.clearTimeout(settleTimer.current), [])

  const handleScroll = () => {
    const el = ref.current
    if (!el) return
    const i = indexFromScroll(el)
    if (i !== liveRef.current) {
      liveRef.current = i
      setLive(i)
    }
    /* 굴러가는 중간 값은 확정하지 않는다 — 멈춘 뒤 한 번만 */
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => {
      const settled = items[indexFromScroll(el)]
      if (settled && settled.value !== valueRef.current) onChange(settled.value)
    }, SETTLE_MS)
  }

  const scrollToIndex = (i: number) => {
    const el = ref.current
    if (!el) return
    el.scrollTo({
      top: i * stepOf(el),
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    let next = index
    if (e.key === 'ArrowUp') next = index - 1
    else if (e.key === 'ArrowDown') next = index + 1
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = items.length - 1
    else return
    e.preventDefault()
    const target = items[Math.min(items.length - 1, Math.max(0, next))]
    if (target && target.value !== value) onChange(target.value)
  }

  return (
    <div
      ref={ref}
      className={`va-wheel ${className}`}
      role="listbox"
      aria-label={ariaLabel}
      tabIndex={0}
      onScroll={handleScroll}
      onKeyDown={handleKeyDown}
    >
      {items.map((it, i) => {
        const dist = Math.abs(i - live)
        return (
          <div
            key={String(it.value)}
            role="option"
            aria-selected={i === index}
            className={`va-wheel-item${dist === 0 ? ' is-selected' : dist === 1 ? ' is-near' : ''}`}
            onClick={() => scrollToIndex(i)}
          >
            {it.label}
          </div>
        )
      })}
    </div>
  )
}

/* ── 고른 시간의 분위기 ── */
interface Mood {
  name: string
  line: string
}

const moodOf = (h24: number): Mood => {
  if (h24 >= 4 && h24 < 6) return { name: '새벽', line: '새벽을 깨우는 말씀' }
  if (h24 >= 6 && h24 < 11) return { name: '아침', line: '하루를 여는 말씀' }
  if (h24 >= 11 && h24 < 14) return { name: '한낮', line: '잠시 숨 고르는 말씀' }
  if (h24 >= 14 && h24 < 18) return { name: '오후', line: '오후를 붙드는 말씀' }
  if (h24 >= 18 && h24 < 21) return { name: '저녁', line: '하루를 돌아보는 말씀' }
  return { name: '밤', line: '잠들기 전 품는 말씀' }
}

const to24 = ({ ampm, hour12 }: TimeValue) => (hour12 % 12) + (ampm === 'pm' ? 12 : 0)

/* ── 자주 고르는 때 ── */
const MOMENTS: { label: string; time: TimeValue }[] = [
  { label: '새벽 5시', time: { ampm: 'am', hour12: 5, minute: 0 } },
  { label: '아침 7시', time: { ampm: 'am', hour12: 7, minute: 0 } },
  { label: '점심 12시 반', time: { ampm: 'pm', hour12: 12, minute: 30 } },
  { label: '퇴근길 6시 반', time: { ampm: 'pm', hour12: 6, minute: 30 } },
  { label: '잠들기 전 10시', time: { ampm: 'pm', hour12: 10, minute: 0 } },
]

const sameTime = (a: TimeValue, b: TimeValue) =>
  a.ampm === b.ampm && a.hour12 === b.hour12 && a.minute === b.minute

const PERIOD_ITEMS: WheelItem<AmPm>[] = [
  { value: 'am', label: '오전' },
  { value: 'pm', label: '오후' },
]

const HOUR_ITEMS: WheelItem<number>[] = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: String(i + 1),
}))

interface TimeWheelProps {
  value: TimeValue
  onChange: (patch: Partial<TimeValue>) => void
}

const TimeWheel = ({ value, onChange }: TimeWheelProps) => {
  /* 5분 단위가 아닌 기존 알람(예: 7:53)은 그 분을 목록에 끼워 보존한다 — 시트가 열린 시점 값으로 고정 */
  const [extraMinute] = useState(() => (value.minute % 5 === 0 ? null : value.minute))
  const minuteItems = useMemo<WheelItem<number>[]>(() => {
    const mins = Array.from({ length: 12 }, (_, i) => i * 5)
    if (extraMinute !== null) mins.push(extraMinute)
    return mins
      .sort((a, b) => a - b)
      .map((m) => ({ value: m, label: String(m).padStart(2, '0') }))
  }, [extraMinute])

  const mood = moodOf(to24(value))

  return (
    <div className="va-time">
      {/* 고른 시간을 큰 글자로 읽어 준다 — 그림 없이 문장만(하늘 삽화는 시안 여러 번 끝에 뺐다) */}
      <div className="va-mood" aria-live="polite">
        <p className="va-mood-time">
          <span className="va-mood-name">{mood.name}</span> {value.hour12}시
          {value.minute > 0 && ` ${value.minute}분`}
        </p>
        <p key={mood.line} className="va-mood-line">
          {mood.line}
        </p>
      </div>

      <div className="va-moments" role="group" aria-label="자주 고르는 시간">
        {MOMENTS.map((m) => (
          <button
            key={m.label}
            type="button"
            className={`va-moment${sameTime(m.time, value) ? ' is-active' : ''}`}
            aria-pressed={sameTime(m.time, value)}
            onClick={() => onChange(m.time)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="va-wheels">
        <div className="va-wheels-band" aria-hidden>
          <span className="va-wheels-colon">:</span>
        </div>
        <Wheel
          className="va-wheel--period"
          items={PERIOD_ITEMS}
          value={value.ampm}
          onChange={(ampm) => onChange({ ampm })}
          ariaLabel="오전 오후"
        />
        <Wheel
          className="va-wheel--hour"
          items={HOUR_ITEMS}
          value={value.hour12}
          onChange={(hour12) => onChange({ hour12 })}
          ariaLabel="시"
        />
        <Wheel
          className="va-wheel--minute"
          items={minuteItems}
          value={value.minute}
          onChange={(minute) => onChange({ minute })}
          ariaLabel="분"
        />
      </div>
    </div>
  )
}

export default TimeWheel
