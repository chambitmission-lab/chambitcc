// 사진 일기 한 편 (Single Responsibility: 날짜·글·사진 콜라주 표시)
import { memo, useEffect, useRef, useState } from 'react'
import type { YegrinaPost } from '../../types/yegrina'
import { COLLAGE_MAX, dayParts } from './yegrinaModel'

/** 이보다 긴 글은 접어 두고 '이어 읽기'로 편다 */
const LONG_BODY = 260
const WEEKDAYS = {
  ko: ['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
}

interface YegrinaEntryProps {
  post: YegrinaPost
  ko: boolean
  canWrite: boolean
  onOpenPhoto: (post: YegrinaPost, index: number) => void
  onEdit: (post: YegrinaPost) => void
  onDelete: (post: YegrinaPost) => void
}

const YegrinaEntry = ({ post, ko, canWrite, onOpenPhoto, onEdit, onDelete }: YegrinaEntryProps) => {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(false)
  const [expanded, setExpanded] = useState(false)

  // 화면에 들어올 때 한 번 떠오른다
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setShown(true)
        io.disconnect()
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const { month, day, weekday } = dayParts(post.taken_on)
  const visible = post.photos.slice(0, COLLAGE_MAX)
  const hidden = post.photos.length - visible.length
  const long = (post.body?.length ?? 0) > LONG_BODY

  return (
    <article ref={ref} className={`ygr-entry ${visible.length === 0 ? 'is-text' : ''} ${shown ? 'is-shown' : ''}`}>
      <div className="ygr-note">
        <p className="ygr-date">
          <strong>{day}</strong>
          <span>
            {ko ? `${month}월 · ${WEEKDAYS.ko[weekday]}` : WEEKDAYS.en[weekday]}
            {post.place && <em>{post.place}</em>}
          </span>
        </p>
        <h3>{post.title}</h3>
        {post.body && (
          <>
            <p className={`ygr-body ${long && !expanded ? 'is-folded' : ''}`}>{post.body}</p>
            {long && (
              <button type="button" className="ygr-more" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
                {expanded ? (ko ? '접기' : 'Show less') : ko ? '이어 읽기' : 'Read more'}
              </button>
            )}
          </>
        )}
        {canWrite && (
          <div className="ygr-tools">
            {!post.is_published && <span className="ygr-private">{ko ? '비공개' : 'Private'}</span>}
            <button type="button" onClick={() => onEdit(post)}>{ko ? '고치기' : 'Edit'}</button>
            <button type="button" onClick={() => onDelete(post)}>{ko ? '지우기' : 'Delete'}</button>
          </div>
        )}
      </div>

      {visible.length > 0 && <div className={`ygr-collage is-${visible.length}`}>
        {visible.map((photo, i) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => onOpenPhoto(post, i)}
            aria-label={ko ? `${post.title} 사진 ${i + 1} 크게 보기` : `Open photo ${i + 1} of ${post.title}`}
          >
            {/* 큰 칸은 원본, 작은 칸은 480px 사본 */}
            <img
              src={i === 0 || visible.length === 2 ? photo.url : photo.thumb_url || photo.url}
              alt=""
              loading="lazy"
              decoding="async"
            />
            {hidden > 0 && i === visible.length - 1 && <span className="ygr-rest">+{hidden}</span>}
          </button>
        ))}
      </div>}
    </article>
  )
}

export default memo(YegrinaEntry)
