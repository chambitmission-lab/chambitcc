// 글모음 — 방을 고르면 그 방의 글이 최근 것부터 나온다
import { useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaMeta, YegrinaPost, YegrinaRoom } from '../../types/yegrina'
import type { ArticleActions } from './YegrinaArticle'
import { Notice, PostList, Reader } from './YegrinaParts'
import { ROOM_LABELS, SHELVES } from './yegrinaRooms'

interface YegrinaWritingsProps extends ArticleActions {
  rooms: YegrinaMeta['rooms']
  room: YegrinaRoom | null
  postId: number | null
  onPick: (room: YegrinaRoom) => void
  onOpen: (post: YegrinaPost) => void
  onBack: () => void
}

const YegrinaWritings = ({ rooms, room, postId, onPick, onOpen, onBack, ...actions }: YegrinaWritingsProps) => {
  const { ko } = actions
  const lang = ko ? 'ko' : 'en'
  // 글이 있는 방만 보여 준다
  const filled = new Set(rooms.map((r) => r.name))
  const shelves = SHELVES.map((s) => ({ ...s, rooms: s.rooms.filter((r) => filled.has(r)) })).filter((s) => s.rooms.length > 0)
  const current = room ?? shelves[0]?.rooms[0] ?? null
  const query = useYegrinaPosts({ room: current ?? undefined }, current !== null)

  if (postId === null && current === null) {
    return <Notice title={ko ? '아직 모인 글이 없어요' : 'No writings yet'} />
  }
  return (
    <div className={`ygr-two ${postId === null ? '' : 'is-reading'}`}>
      <nav aria-label={ko ? '방 고르기' : 'Choose a room'}>
        {shelves.map((shelf) => (
          <div key={shelf.ko}>
            <h3>{shelf[lang]}</h3>
            {shelf.rooms.map((r) => (
              <button key={r} type="button" aria-pressed={r === current} onClick={() => onPick(r)}>{ROOM_LABELS[r][lang]}</button>
            ))}
          </div>
        ))}
      </nav>
      {postId !== null ? (
        <Reader id={postId} known={query.posts.find((p) => p.id === postId)} onBack={onBack} {...actions} />
      ) : current && (
        <section>
          <h2>{ROOM_LABELS[current][lang]}</h2>
          <PostList query={query} ko={ko} empty={ko ? '아직 글이 없어요' : 'No posts yet'} onOpen={onOpen} />
        </section>
      )}
    </div>
  )
}

export default YegrinaWritings
