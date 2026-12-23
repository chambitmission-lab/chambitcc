// 글 곁의 작은 사진 — 큰 것 한 장과 그 아래 작은 것들. 누르면 크게 본다
import type { YegrinaPost } from '../../types/yegrina'
import { placedPhotos } from './yegrinaDoc'
import YegrinaPhotoButton from './YegrinaPhotoButton'

/** 첫 장 — PC 는 곁의 좁은 칸, 휴대폰은 화면 폭 */
const FIRST_SIZES = '(min-width: 1024px) 220px, 100vw'
/** 사진이 글만큼 큰 자리(사진과묵상) */
const LARGE_SIZES = '(min-width: 1024px) 520px, 100vw'
/** 큰 사진 한 장 아래에 놓는 작은 사진 수 */
const SMALL_PHOTOS = 6

interface YegrinaSidePhotosProps {
  posts: YegrinaPost[]
  ko: boolean
  /** 글 사이에 놓인 사진도 보인다 — 접힌 목록에서는 글 속 사진이 아직 안 보인다(펼치면 yegrinaRich.css 가 감춘다) */
  withPlaced?: boolean
  /** 첫 장도 작게 놓는 자리 */
  small?: boolean
  /** 첫 장을 글만큼 크게 놓는 자리 */
  large?: boolean
  onPhoto: (post: YegrinaPost, index: number) => void
}

const YegrinaSidePhotos = ({ posts, ko, withPlaced = false, small = false, large = false, onPhoto }: YegrinaSidePhotosProps) => {
  const photos = posts.flatMap((post) => {
    const placed = placedPhotos(post)
    return post.photos.map((photo, index) => ({ post, photo, index, placed: placed.has(photo.id) }))
  }).filter((p) => withPlaced || !p.placed)
  if (photos.length === 0) return null
  const shown = photos.slice(0, 1 + SMALL_PHOTOS)
  const hidden = photos.length - shown.length
  return (
    <div className="ygr-side">
      {shown.map(({ post, photo, index, placed }, i) => (
        <YegrinaPhotoButton
          key={photo.id}
          post={post}
          index={index}
          ko={ko}
          onPhoto={onPhoto}
          sizes={i === 0 && !small ? (large ? LARGE_SIZES : FIRST_SIZES) : undefined}
          className={placed ? 'is-placed' : undefined}
        >
          {hidden > 0 && i === shown.length - 1 && <span>+{hidden}</span>}
        </YegrinaPhotoButton>
      ))}
    </div>
  )
}

export default YegrinaSidePhotos
