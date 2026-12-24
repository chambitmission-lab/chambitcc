// 누르면 크게 보는 사진 한 장 (Single Responsibility: 알맞은 크기의 그림과 읽어 주는 이름)
import type { ReactNode } from 'react'
import type { YegrinaPost } from '../../types/yegrina'
import { photoSources } from './yegrinaModel'

interface YegrinaPhotoButtonProps {
  post: YegrinaPost
  index: number
  ko: boolean
  onPhoto: (post: YegrinaPost, index: number) => void
  /** 화면에 놓이는 폭(CSS sizes). 넘기면 큰 자리라 원본과 사본 가운데 맞는 것을, 없으면 작은 사본을 받는다 */
  sizes?: string
  eager?: boolean
  className?: string
  /** 크게 보기가 아닌 일을 하는 칸의 이름 */
  label?: string
  children?: ReactNode
}

const YegrinaPhotoButton = ({ post, index, ko, onPhoto, sizes, eager = false, className, label, children }: YegrinaPhotoButtonProps) => {
  const { url, thumb_url: thumb } = post.photos[index]
  const { srcSet, width, height } = photoSources(post.photos[index])
  return (
    <button
      type="button"
      className={className}
      onClick={() => onPhoto(post, index)}
      aria-label={label ?? (ko ? `${post.title} 사진 ${index + 1} 크게 보기` : `Open photo ${index + 1} of ${post.title}`)}
    >
      <img
        // sizes·srcSet 이 src 보다 앞이어야 원본을 먼저 받지 않는다
        sizes={sizes}
        srcSet={sizes ? srcSet : undefined}
        src={sizes ? url : thumb || url}
        width={width}
        height={height}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
      {children}
    </button>
  )
}

export default YegrinaPhotoButton
