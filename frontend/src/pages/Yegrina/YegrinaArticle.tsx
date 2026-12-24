// 글 한 편 (Single Responsibility: 날짜·제목·글·사진 표시) — 글이 먼저, 사진은 그 아래
import type { YegrinaPost, YegrinaRoom } from '../../types/yegrina'
import { dateLabel } from './yegrinaModel'
import { placedPhotos } from './yegrinaDoc'
import YegrinaPhotoButton from './YegrinaPhotoButton'
import { findRoom, roomName } from './yegrinaRooms'
import YegrinaText from './YegrinaText'

/** 글 보기에 두루 넘기는 동작 */
export interface ArticleActions {
  ko: boolean
  canManage: boolean
  rooms: YegrinaRoom[]
  onPhoto: (post: YegrinaPost, index: number) => void
  onEdit: (post: YegrinaPost) => void
  onDelete: (post: YegrinaPost) => void
}

/** 비공개 표시와 고치기·지우기 — 원로목사님과 관리자에게만 */
export const PostTools = ({ post, ko, canManage, rooms, onEdit, onDelete }: Omit<ArticleActions, 'onPhoto'> & { post: YegrinaPost }) =>
  canManage ? (
    <div className="ygr-tools">
      {!post.is_published && <span>{ko ? '비공개' : 'Private'}</span>}
      {findRoom(rooms, post.room)?.is_hidden && <span>{ko ? '숨긴 방' : 'Hidden room'}</span>}
      <button type="button" onClick={() => onEdit(post)}>{ko ? '고치기' : 'Edit'}</button>
      <button type="button" onClick={() => onDelete(post)}>{ko ? '지우기' : 'Delete'}</button>
    </div>
  ) : null

const YegrinaArticle = ({ post, ko, canManage, rooms, onPhoto, onEdit, onDelete }: ArticleActions & { post: YegrinaPost }) => {
  const room = findRoom(rooms, post.room)
  // 글 사이에 놓은 사진은 글 속에서 보인다
  const placed = placedPhotos(post)
  const rest = post.photos.map((photo, index) => ({ photo, index })).filter(({ photo }) => !placed.has(photo.id))
  return (
    <article className="ygr-article">
      <p className="ygr-date">{[dateLabel(post.taken_on, ko), post.place, room && roomName(room, ko)].filter(Boolean).join(', ')}</p>
      <h2>{post.title}</h2>
      <YegrinaText post={post} ko={ko} onPhoto={onPhoto} />
      {rest.length > 0 && (
        <div className="ygr-photos">
          {rest.map(({ photo, index }, i) => (
            <YegrinaPhotoButton key={photo.id} post={post} index={index} ko={ko} onPhoto={onPhoto} sizes={i === 0 ? '(min-width: 1024px) 760px, 100vw' : undefined} eager={i === 0} />
          ))}
        </div>
      )}
      <PostTools post={post} ko={ko} canManage={canManage} rooms={rooms} onEdit={onEdit} onDelete={onDelete} />
    </article>
  )
}

export default YegrinaArticle
