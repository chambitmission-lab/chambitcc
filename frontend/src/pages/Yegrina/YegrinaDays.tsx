// 날마다 — 달력에서 날을 고르면 그날 쓰신 글이 방 구분 없이 모인다
import { useRef, type ChangeEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useYegrinaCalendar, useYegrinaPosts, yegrinaCalendarQuery } from '../../hooks/useYegrina'
import type { YegrinaPost } from '../../types/yegrina'
import YegrinaArticle, { type ArticleActions } from './YegrinaArticle'
import { MorePosts, Notice, PostRow, PostsState } from './YegrinaParts'
import { dayParts, monthCells, monthLabel } from './yegrinaModel'
import { ROOM_LABELS } from './yegrinaRooms'

const WEEK = { ko: ['일', '월', '화', '수', '목', '금', '토'], en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] }

interface YegrinaDaysProps extends ArticleActions {
  month: string | null
  day: string | null
  postId: number | null
  years: number[]
  onGo: (next: { month?: string | null; day?: string | null; post?: string | null }) => void
}

const YegrinaDays = ({ month, day, postId, years, onGo, ...actions }: YegrinaDaysProps) => {
  const { ko } = actions
  const queryClient = useQueryClient()
  const topRef = useRef<HTMLDivElement>(null)
  const { data: calendar, isPending, isError, refetch } = useYegrinaCalendar(month ?? day?.slice(0, 7) ?? null)
  const shown = calendar?.month ?? null
  // 고른 날이 이 달에 없으면 이 달의 가장 최근 날
  const picked = calendar?.days.find((d) => d.date === day)?.date ?? calendar?.days.at(-1)?.date ?? null
  const query = useYegrinaPosts({ day: picked ?? undefined }, picked !== null)

  if (isPending) return <div className="ygr-skeleton" aria-hidden="true" />
  if (isError && !calendar) {
    return (
      <Notice title={ko ? '달력을 불러오지 못했어요' : 'Could not load the calendar'}>
        <button type="button" className="ygr-primary" onClick={() => void refetch()}>{ko ? '다시 불러오기' : 'Try again'}</button>
      </Notice>
    )
  }
  if (!calendar || !shown) return <Notice title={ko ? '첫 글을 기다리고 있어요' : 'Waiting for the first post'} />

  const byDate = new Map(calendar.days.map((d) => [d.date, d]))
  const open = query.posts.find((p) => p.id === postId) ?? query.posts.find((p) => p.photos.length > 0) ?? query.posts[0]
  const others = query.posts.filter((p) => p !== open)
  const year = Number(shown.slice(0, 4))

  const goMonth = (next: string | null) => next && onGo({ month: next, day: null, post: null })
  /** 그 해에 글이 있는 마지막 달로 */
  const goYear = async (e: ChangeEvent<HTMLSelectElement>) => {
    const december = `${e.target.value}-12`
    const found = await queryClient.fetchQuery(yegrinaCalendarQuery(december)).catch(() => null)
    goMonth(found && found.days.length === 0 ? found.prev : december)
  }
  const openSameDay = (post: YegrinaPost) => {
    onGo({ post: String(post.id) })
    topRef.current?.scrollIntoView({ block: 'start' })
  }
  const roomOf = (post: YegrinaPost) => (post.room ? (ROOM_LABELS[post.room]?.[ko ? 'ko' : 'en'] ?? '') : '')

  return (
    <div className="ygr-days">
      <section aria-label={ko ? '달력' : 'Calendar'}>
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
          </div>
        </div>
        <div className="ygr-grid">
          {WEEK[ko ? 'ko' : 'en'].map((w, i) => <b key={i} aria-hidden="true">{w}</b>)}
          {monthCells(shown).map((date, i) => {
            if (!date) return <i key={i} />
            const entry = byDate.get(date)
            const number = dayParts(date).day
            if (!entry) return <span key={date}>{number}</span>
            return (
              <button
                key={date}
                type="button"
                aria-pressed={date === picked}
                aria-label={ko ? `${number}일, 글 ${entry.count}편` : `${date}, ${entry.count} posts`}
                className={entry.thumb_url ? 'has-photo' : ''}
                onClick={() => onGo({ month: shown, day: date, post: null })}
              >
                {entry.thumb_url && <img src={entry.thumb_url} alt="" decoding="async" />}
                <span>{number}</span>
              </button>
            )
          })}
        </div>
      </section>

      <div ref={topRef} className="ygr-day">
        {picked && (
          <PostsState query={query} ko={ko} empty={ko ? '이날의 글이 없어요' : 'No posts on this day'}>
            {open && <YegrinaArticle key={open.id} post={open} {...actions} />}
            {others.length > 0 && (
              <div className="ygr-same">
                <h3>{ko ? '같은 날 쓰신 글' : 'Also written that day'}</h3>
                {others.map((p) => <PostRow key={p.id} post={p} note={roomOf(p)} onOpen={openSameDay} />)}
              </div>
            )}
            <MorePosts query={query} ko={ko} />
          </PostsState>
        )}
      </div>
    </div>
  )
}

export default YegrinaDays
