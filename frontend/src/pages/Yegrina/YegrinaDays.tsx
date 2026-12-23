// 날마다 — 최근 날부터 내려가며 이어 읽는다. 오래된 글은 해·달·달력에서 골라 그날부터 읽는다
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useYegrinaCalendar, yegrinaCalendarQuery } from '../../hooks/useYegrina'
import type { ArticleActions } from './YegrinaArticle'
import YegrinaCalendar from './YegrinaCalendar'
import YegrinaDay from './YegrinaDay'
import { Notice } from './YegrinaParts'
import { monthLabel } from './yegrinaModel'

interface MonthProps extends ArticleActions {
  month: string
  /** 이날부터 거슬러 읽는다 — null 이면 그 달의 마지막 글부터 */
  from: string | null
  first: boolean
}

/** 한 달치 글. 끝에 가까워지면 글이 있는 앞 달을 이어 붙인다 */
const Month = ({ month, from, first, ...actions }: MonthProps) => {
  const { ko } = actions
  const endRef = useRef<HTMLButtonElement>(null)
  const [more, setMore] = useState(false)
  const { data, isError, refetch } = useYegrinaCalendar(month)
  const prev = data?.prev ?? null
  useEffect(() => {
    const el = endRef.current
    if (!el || more) return
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setMore(true), { rootMargin: '600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [more, prev])

  if (!data) {
    return isError ? (
      <Notice title={ko ? '글을 불러오지 못했어요' : 'Could not load the posts'}>
        <button type="button" className="ygr-primary" onClick={() => void refetch()}>{ko ? '다시 불러오기' : 'Try again'}</button>
      </Notice>
    ) : <div className="ygr-skeleton" aria-hidden="true" />
  }
  const days = data.days.filter((d) => !from || d.date <= from).reverse()
  return (
    <>
      {!first && <h2 className="ygr-older">{monthLabel(month, ko)}</h2>}
      {days.map((d, i) => <YegrinaDay key={d.date} date={d.date} eager={first && i === 0} {...actions} />)}
      {prev && (more ? (
        <Month month={prev} from={null} first={false} {...actions} />
      ) : (
        <button ref={endRef} type="button" className="ygr-more" onClick={() => setMore(true)}>
          {ko ? `${monthLabel(prev, true)} 글 이어 읽기` : `Continue to ${monthLabel(prev, false)}`}
        </button>
      ))}
    </>
  )
}

interface YegrinaDaysProps extends ArticleActions {
  month: string | null
  day: string | null
  years: number[]
  onGo: (next: { month?: string | null; day?: string | null; post?: string | null }) => void
}

const YegrinaDays = ({ month, day, years, onGo, ...actions }: YegrinaDaysProps) => {
  const { ko } = actions
  const queryClient = useQueryClient()
  const [picking, setPicking] = useState(false)
  const { data: calendar, isPending, isError, refetch } = useYegrinaCalendar(month ?? day?.slice(0, 7) ?? null)
  const shown = calendar?.month ?? null

  if (isPending) return <div className="ygr-skeleton" aria-hidden="true" />
  if (isError && !calendar) {
    return (
      <Notice title={ko ? '글을 불러오지 못했어요' : 'Could not load the posts'}>
        <button type="button" className="ygr-primary" onClick={() => void refetch()}>{ko ? '다시 불러오기' : 'Try again'}</button>
      </Notice>
    )
  }
  if (!calendar || !shown) return <Notice title={ko ? '첫 글을 기다리고 있어요' : 'Waiting for the first post'} />

  const from = calendar.days.find((d) => d.date === day)?.date ?? null
  const year = Number(shown.slice(0, 4))
  const goMonth = (next: string | null) => next && onGo({ month: next, day: null, post: null })
  /** 그 해에 글이 있는 마지막 달로 */
  const goYear = async (e: ChangeEvent<HTMLSelectElement>) => {
    const december = `${e.target.value}-12`
    const found = await queryClient.fetchQuery(yegrinaCalendarQuery(december)).catch(() => null)
    goMonth(found && found.days.length === 0 ? found.prev : december)
  }

  return (
    <div className="ygr-days">
      <div className="ygr-month">
        {years.length > 1 ? (
          <>
            <select value={year} onChange={(e) => void goYear(e)} aria-label={ko ? '다른 해 고르기' : 'Choose a year'}>
              {(years.includes(year) ? years : [year, ...years]).map((y) => <option key={y} value={y}>{ko ? `${y}년` : y}</option>)}
            </select>
            <h2 aria-label={monthLabel(shown, ko)}>{monthLabel(shown, ko, false)}</h2>
          </>
        ) : (
          <h2>{monthLabel(shown, ko)}</h2>
        )}
        <div>
          <button type="button" onClick={() => goMonth(calendar.prev)} disabled={!calendar.prev}>{ko ? '지난달' : 'Earlier'}</button>
          <button type="button" onClick={() => goMonth(calendar.next)} disabled={!calendar.next}>{ko ? '다음 달' : 'Later'}</button>
          <button type="button" aria-expanded={picking} onClick={() => setPicking(!picking)}>{ko ? '달력' : 'Calendar'}</button>
        </div>
      </div>
      {picking && (
        <YegrinaCalendar
          month={shown}
          days={calendar.days}
          picked={from}
          ko={ko}
          onPick={(date) => {
            setPicking(false)
            onGo({ month: shown, day: date, post: null })
          }}
        />
      )}
      <Month key={`${shown}/${from ?? ''}`} month={shown} from={from} first {...actions} />
    </div>
  )
}

export default YegrinaDays
