// 글 한 편 (Single Responsibility: 날짜·제목·사진·글 표시)
import type { YegrinaPost } from '../../types/yegrina'
import { dateLabel } from './yegrinaModel'
import { ROOM_LABELS } from './yegrinaRooms'

/** 글 보기에 두루 넘기는 동작 */
export interface ArticleActions {
  ko: boolean
  canManage: boolean
  onPhoto: (post: YegrinaPost, index: number) => void
  onEdit: (post: YegrinaPost) => void
  onDelete: (post: YegrinaPost) => void
}

const YegrinaArticle = ({ post, ko, canManage, onPhoto, onEdit, onDelete }: ArticleActions & { post: YegrinaPost }) => {
  const room = post.room && ROOM_LABELS[post.room]?.[ko ? 'ko' : 'en']
  return (
    <article className="ygr-article">
      <p className="ygr-date">{[dateLabel(post.taken_on, ko), post.place, room].filter(Boolean).join(', ')}</p>
      <h2>{post.title}</h2>
      {post.photos.length > 0 && (
        <div className="ygr-photos">
          {post.photos.map((photo, i) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => onPhoto(post, i)}
              aria-label={ko ? `${post.title} 사진 ${i + 1} 크게 보기` : `Open photo ${i + 1} of ${post.title}`}
            >
              {/* 첫 장은 원본, 나머지는 480px 사본 */}
              <img src={i === 0 ? photo.url : photo.thumb_url || photo.url} alt="" loading={i === 0 ? 'eager' : 'lazy'} decoding="async" />
            </button>
          ))}
        </div>
      )}
      {post.body && <p className="ygr-body">{post.body}</p>}
      {canManage && (
        <div className="ygr-tools">
          {!post.is_published && <span>{ko ? '비공개' : 'Private'}</span>}
          <button type="button" onClick={() => onEdit(post)}>{ko ? '고치기' : 'Edit'}</button>
          <button type="button" onClick={() => onDelete(post)}>{ko ? '지우기' : 'Delete'}</button>
        </div>
      )}
    </article>
  )
}

export default YegrinaArticle
