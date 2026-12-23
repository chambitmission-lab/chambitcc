// 하루 — 왼쪽에 날짜, 가운데 그날 쓰신 글 전부, 오른쪽에 작은 사진
import { useEffect, useRef, useState } from 'react'
import { useYegrinaPosts } from '../../hooks/useYegrina'
import { PostTools, type ArticleActions } from './YegrinaArticle'
import { MorePosts, PostsState } from './YegrinaParts'
import { dateLabel, dayParts, weekdayLabel } from './yegrinaModel'
import { ROOM_LABELS, roomRank } from './yegrinaRooms'
import YegrinaSidePhotos from './YegrinaSidePhotos'
import YegrinaText from './YegrinaText'

interface YegrinaDayProps extends ArticleActions {
  date: string
  /** 화면에 가까워지기를 기다리지 않고 바로 받는다 */
  eager: boolean
}

const YegrinaDay = ({ date, eager, ...actions }: YegrinaDayProps) => {
  const { ko, onPhoto } = actions
  const ref = useRef<HTMLElement>(null)
  const [near, setNear] = useState(eager)
  useEffect(() => {
    const el = ref.current
    if (!el || near) return
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '900px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [near])

  const query = useYegrinaPosts({ day: date }, near)
  const posts = [...query.posts].sort((a, b) => roomRank(a.room) - roomRank(b.room))

  return (
    <section ref={ref} className="ygr-day" aria-label={dateLabel(date, ko)}>
      <p className="ygr-num" aria-hidden="true"><b>{dayParts(date).day}</b>{weekdayLabel(date, ko)}</p>
      <PostsState query={query} ko={ko} empty={ko ? '이날의 글이 없어요' : 'No posts on this day'}>
        <div className="ygr-pieces">
          {posts.map((post) => {
            const note = [post.room && post.room !== 'yegeul' && ROOM_LABELS[post.room]?.[ko ? 'ko' : 'en'], post.place].filter(Boolean).join(', ')
            return (
              <article key={post.id}>
                {note && <p className="ygr-date">{note}</p>}
                <h3>{post.title}</h3>
                <YegrinaText post={post} ko={ko} brief="day" onPhoto={onPhoto} />
                <PostTools post={post} {...actions} />
              </article>
            )
          })}
          <MorePosts query={query} ko={ko} />
        </div>
        <YegrinaSidePhotos posts={posts} ko={ko} onPhoto={onPhoto} />
      </PostsState>
    </section>
  )
}

export default YegrinaDay
