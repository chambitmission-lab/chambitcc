// 글 곁의 작은 사진 — 큰 것 한 장과 그 아래 작은 것들. 누르면 크게 본다
import type { YegrinaPost } from '../../types/yegrina'

/** 큰 사진 한 장 아래에 놓는 작은 사진 수 */
const SMALL_PHOTOS = 6

interface YegrinaSidePhotosProps {
  posts: YegrinaPost[]
  ko: boolean
  onPhoto: (post: YegrinaPost, index: number) => void
}

const YegrinaSidePhotos = ({ posts, ko, onPhoto }: YegrinaSidePhotosProps) => {
  const photos = posts.flatMap((post) => post.photos.map((photo, index) => ({ post, photo, index })))
  if (photos.length === 0) return null
  const shown = photos.slice(0, 1 + SMALL_PHOTOS)
  const hidden = photos.length - shown.length
  return (
    <div className="ygr-side">
      {shown.map(({ post, photo, index }, i) => (
        <button
          key={photo.id}
          type="button"
          onClick={() => onPhoto(post, index)}
          aria-label={ko ? `${post.title} 사진 ${index + 1} 크게 보기` : `Open photo ${index + 1} of ${post.title}`}
        >
          {/* 첫 장은 휴대폰에서 화면 폭을 채우므로 원본 */}
          <img src={i === 0 ? photo.url : photo.thumb_url || photo.url} alt="" loading="lazy" decoding="async" />
          {hidden > 0 && i === shown.length - 1 && <span>+{hidden}</span>}
        </button>
      ))}
    </div>
  )
}

export default YegrinaSidePhotos
