// 날마다 — 최근 날부터 내려가며 이어 읽는다. 오래된 글은 해·달·달력에서 골라 그날부터 읽는다
import { Fragment, useState, type ChangeEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useYegrinaCalendar, useYegrinaPosts, yegrinaCalendarQuery } from '../../hooks/useYegrina'
import type { ArticleActions } from './YegrinaArticle'
import YegrinaCalendar from './YegrinaCalendar'
import YegrinaDay from './YegrinaDay'
import { LoadFailed, MorePosts, Notice, PostsState } from './YegrinaParts'
import { groupDays, monthEnd, monthLabel } from './yegrinaModel'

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
  // 글은 하루씩 묻지 않고 고른 날(없으면 그 달 끝)부터 여러 날을 한 번에 받는다
  const query = useYegrinaPosts({ until: day ?? (month ? monthEnd(month) : undefined) }, true)
  const shown = calendar?.month ?? null

  if (isPending) return <div className="ygr-skeleton" aria-hidden="true" />
  if (isError && !calendar) return <LoadFailed ko={ko} onRetry={() => void refetch()} />
  if (!calendar || !shown) return <Notice title={ko ? '첫 글을 기다리고 있어요' : 'Waiting for the first post'} />

  const groups = groupDays(query.posts, query.hasNextPage)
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
          picked={day}
          ko={ko}
          onPick={(date) => {
            setPicking(false)
            onGo({ month: shown, day: date, post: null })
          }}
        />
      )}
      <PostsState query={query} ko={ko} empty={ko ? '아직 글이 없어요' : 'No posts yet'}>
        {groups.map(({ date, posts }, i) => {
          const at = date.slice(0, 7)
          return (
            <Fragment key={date}>
              {at !== (groups[i - 1]?.date.slice(0, 7) ?? shown) && <h2 className="ygr-older">{monthLabel(at, ko)}</h2>}
              <YegrinaDay date={date} posts={posts} {...actions} />
            </Fragment>
          )
        })}
        <MorePosts query={query} ko={ko} />
      </PostsState>
    </div>
  )
}

export default YegrinaDays
