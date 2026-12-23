// 날짜 고르기 — 글이 있는 날만 누를 수 있는 작은 달력
import type { YegrinaCalendar as CalendarData } from '../../types/yegrina'
import { dayParts, monthCells, monthLabel } from './yegrinaModel'

const WEEK = { ko: ['일', '월', '화', '수', '목', '금', '토'], en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] }

interface YegrinaCalendarProps {
  month: string
  days: CalendarData['days']
  picked: string | null
  ko: boolean
  onPick: (date: string) => void
}

const YegrinaCalendar = ({ month, days, picked, ko, onPick }: YegrinaCalendarProps) => {
  const counts = new Map(days.map((d) => [d.date, d.count]))
  return (
    <div className="ygr-grid" role="group" aria-label={monthLabel(month, ko)}>
      {WEEK[ko ? 'ko' : 'en'].map((w, i) => <b key={i} aria-hidden="true">{w}</b>)}
      {monthCells(month).map((date, i) => {
        if (!date) return <i key={i} />
        const number = dayParts(date).day
        const count = counts.get(date)
        if (!count) return <span key={date}>{number}</span>
        return (
          <button
            key={date}
            type="button"
            aria-pressed={date === picked}
            aria-label={ko ? `${number}일, 글 ${count}편` : `${date}, ${count} posts`}
            onClick={() => onPick(date)}
          >
            {number}
          </button>
        )
      })}
    </div>
  )
}

export default YegrinaCalendar
