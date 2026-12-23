// 글모음 — 큰 글자로 방을 고르고, 그 방의 글을 목록에서 바로 읽는다
import { useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaMeta, YegrinaPost, YegrinaRoom } from '../../types/yegrina'
import { PostTools, type ArticleActions } from './YegrinaArticle'
import { MorePosts, Notice, PostsState } from './YegrinaParts'
import { dateLabel, dayNumClass, dayParts, monthLabel, weekdayLabel } from './yegrinaModel'
import { ROOM_LABELS, SHELVES } from './yegrinaRooms'
import YegrinaSidePhotos from './YegrinaSidePhotos'
import YegrinaText from './YegrinaText'

interface YegrinaWritingsProps extends ArticleActions {
  rooms: YegrinaMeta['rooms']
  room: YegrinaRoom | null
  onPick: (room: YegrinaRoom) => void
}

const Entry = ({ post, ...actions }: ArticleActions & { post: YegrinaPost }) => {
  const { ko, onPhoto } = actions
  // 사진과묵상은 사진 한 장에 붙인 짧은 묵상이라 사진을 먼저 크게 두고 글도 다 보인다
  const photoFirst = post.room === 'photo'
  return (
    <li className={`ygr-day ${photoFirst ? 'is-photo' : ''}`}>
      <p className={dayNumClass(post.taken_on)} aria-label={dateLabel(post.taken_on, ko)}><b>{dayParts(post.taken_on).day}</b>{weekdayLabel(post.taken_on, ko)}</p>
      {photoFirst && <YegrinaSidePhotos posts={[post]} ko={ko} withPlaced large onPhoto={onPhoto} />}
      <article className={`ygr-entry ${post.room === 'meditation' ? 'is-meditation' : ''}`}>
        <h3>{post.title}</h3>
        <YegrinaText post={post} ko={ko} brief={photoFirst ? 'day' : 'list'} onPhoto={onPhoto} />
        <PostTools post={post} {...actions} />
      </article>
      {/* 묵상방은 며칠씩 같은 사진을 쓰셔서 목록에는 글만 둔다 */}
      {post.room !== 'meditation' && !photoFirst && <YegrinaSidePhotos posts={[post]} ko={ko} withPlaced onPhoto={onPhoto} />}
    </li>
  )
}

const YegrinaWritings = ({ rooms, room, onPick, ...actions }: YegrinaWritingsProps) => {
  const { ko } = actions
  const lang = ko ? 'ko' : 'en'
  // 글이 있는 방만 보여 준다
  const filled = new Set(rooms.map((r) => r.name))
  const shown = SHELVES.flatMap((s) => s.rooms).filter((r) => filled.has(r))
  const current = room ?? shown[0] ?? null
  const query = useYegrinaPosts({ room: current ?? undefined }, current !== null)

  if (current === null) return <Notice title={ko ? '아직 모인 글이 없어요' : 'No writings yet'} />
  const months = [...new Set(query.posts.map((p) => p.taken_on.slice(0, 7)))]
  return (
    <div className="ygr-writings">
      <div className="ygr-rooms" role="group" aria-label={ko ? '방 고르기' : 'Choose a room'}>
        {shown.map((r) => (
          <button key={r} type="button" aria-pressed={r === current} onClick={() => onPick(r)}>{ROOM_LABELS[r][lang]}</button>
        ))}
      </div>
      <PostsState key={current} query={query} ko={ko} empty={ko ? '아직 글이 없어요' : 'No posts yet'}>
        {months.map((month) => (
          <section key={month}>
            <h2>{monthLabel(month, ko)}</h2>
            <ul>
              {query.posts.filter((p) => p.taken_on.startsWith(month)).map((post) => <Entry key={post.id} post={post} {...actions} />)}
            </ul>
          </section>
        ))}
        <MorePosts query={query} ko={ko} />
      </PostsState>
    </div>
  )
}

export default YegrinaWritings
