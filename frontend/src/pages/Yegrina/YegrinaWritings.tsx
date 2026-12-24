// 글모음 — 큰 글자로 방을 고르고, 그 방의 글을 목록에서 바로 읽는다
import { useState } from 'react'
import { useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaPost, YegrinaRoomLayout } from '../../types/yegrina'
import { PostTools, type ArticleActions } from './YegrinaArticle'
import { MorePosts, Notice, PostsState } from './YegrinaParts'
import YegrinaRoomDesk from './YegrinaRoomDesk'
import { dateLabel, dayNumClass, dayParts, monthLabel, weekdayLabel } from './yegrinaModel'
import { findRoom, roomName, shownRooms } from './yegrinaRooms'
import YegrinaSidePhotos from './YegrinaSidePhotos'
import YegrinaText from './YegrinaText'

interface YegrinaWritingsProps extends ArticleActions {
  room: string | null
  /** 미리보기 — 방 고치기를 서버로 보내지 않는다 */
  demo: boolean
  onPick: (room: string) => void
}

const Entry = ({ post, layout, ...actions }: ArticleActions & { post: YegrinaPost; layout: YegrinaRoomLayout }) => {
  const { ko, onPhoto } = actions
  const photos = <YegrinaSidePhotos posts={[post]} ko={ko} withPlaced large={layout === 'photo'} onPhoto={onPhoto} />
  return (
    <li className={`ygr-day ${layout === 'photo' ? 'is-photo' : ''}`}>
      <p className={dayNumClass(post.taken_on)} aria-label={dateLabel(post.taken_on, ko)}><b>{dayParts(post.taken_on).day}</b>{weekdayLabel(post.taken_on, ko)}</p>
      {layout === 'photo' && photos}
      <article className={`ygr-entry ${layout === 'short' ? 'is-meditation' : ''}`}>
        <h3>{post.title}</h3>
        {/* 짧은 묵상과 사진에 붙인 글은 목록에서도 다 보인다 */}
        <YegrinaText post={post} ko={ko} brief={layout === 'text' ? 'list' : 'day'} onPhoto={onPhoto} />
        <PostTools post={post} {...actions} />
      </article>
      {/* 묵상방(short)은 며칠씩 같은 사진을 쓰셔서 목록에는 글만 둔다 */}
      {layout === 'text' && photos}
    </li>
  )
}

const YegrinaWritings = ({ room, demo, onPick, ...actions }: YegrinaWritingsProps) => {
  const { ko, canManage, rooms } = actions
  const [sorting, setSorting] = useState(false)
  const shown = shownRooms(rooms)
  const current = findRoom(shown, room) ?? shown[0] ?? null
  const query = useYegrinaPosts({ room: current?.slug }, current !== null && !sorting)

  if (canManage && sorting) return <YegrinaRoomDesk rooms={rooms} demo={demo} onClose={() => setSorting(false)} />
  const months = [...new Set(query.posts.map((p) => p.taken_on.slice(0, 7)))]
  return (
    <div className="ygr-writings">
      <div className="ygr-rooms" role="group" aria-label={ko ? '방 고르기' : 'Choose a room'}>
        {shown.map((r) => (
          <button key={r.slug} type="button" aria-pressed={r === current} onClick={() => onPick(r.slug)}>{roomName(r, ko)}</button>
        ))}
        {canManage && <button type="button" className="ygr-sort" onClick={() => setSorting(true)}>{ko ? '방 정리' : 'Arrange rooms'}</button>}
      </div>
      {current === null ? (
        <Notice title={ko ? '아직 모인 글이 없어요' : 'No writings yet'} />
      ) : (
        <PostsState key={current.slug} query={query} ko={ko} empty={ko ? '아직 글이 없어요' : 'No posts yet'}>
          {months.map((month) => (
            <section key={month}>
              <h2>{monthLabel(month, ko)}</h2>
              <ul>
                {query.posts.filter((p) => p.taken_on.startsWith(month)).map((post) => <Entry key={post.id} post={post} layout={current.layout} {...actions} />)}
              </ul>
            </section>
          ))}
          <MorePosts query={query} ko={ko} />
        </PostsState>
      )}
    </div>
  )
}

export default YegrinaWritings
