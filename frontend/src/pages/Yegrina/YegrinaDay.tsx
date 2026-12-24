// 하루 — 왼쪽에 날짜, 가운데 그날 쓰신 글 전부, 오른쪽에 작은 사진
import type { YegrinaPost } from '../../types/yegrina'
import { PostTools, type ArticleActions } from './YegrinaArticle'
import { dateLabel, dayNumClass, dayParts, weekdayLabel } from './yegrinaModel'
import { findRoom, roomName, roomRank } from './yegrinaRooms'
import YegrinaSidePhotos from './YegrinaSidePhotos'
import YegrinaText from './YegrinaText'

interface YegrinaDayProps extends ArticleActions {
  date: string
  posts: YegrinaPost[]
}

const YegrinaDay = ({ date, posts, ...actions }: YegrinaDayProps) => {
  const { ko, rooms, onPhoto } = actions
  const sorted = [...posts].sort((a, b) => roomRank(rooms, a.room) - roomRank(rooms, b.room))
  return (
    <section className="ygr-day" aria-label={dateLabel(date, ko)}>
      <p className={dayNumClass(date)} aria-hidden="true"><b>{dayParts(date).day}</b>{weekdayLabel(date, ko)}</p>
      <div className="ygr-pieces">
        {sorted.map((post) => {
          const room = findRoom(rooms, post.room)
          const note = [room && room.slug !== 'yegeul' && roomName(room, ko), post.place].filter(Boolean).join(', ')
          return (
            <article key={post.id}>
              {note && <p className="ygr-date">{note}</p>}
              <h3>{post.title}</h3>
              <YegrinaText post={post} ko={ko} brief="day" onPhoto={onPhoto} />
              <PostTools post={post} {...actions} />
            </article>
          )
        })}
      </div>
      <YegrinaSidePhotos posts={sorted} ko={ko} onPhoto={onPhoto} />
    </section>
  )
}

export default YegrinaDay
