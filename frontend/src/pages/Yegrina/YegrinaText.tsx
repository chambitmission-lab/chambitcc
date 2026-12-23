// 목사님 글 본문 (Single Responsibility: 성경 본문·문장·이어서 읽기 표시)
import { useRef, useState } from 'react'
import type { YegrinaPost } from '../../types/yegrina'
import { leadCount, splitBody } from './yegrinaBody'

interface YegrinaTextProps {
  post: YegrinaPost
  ko: boolean
  /** day = 긴 글만 첫머리로 줄인다, list = 묵상 말고는 첫 줄만. 없으면 전부 보인다 */
  brief?: 'day' | 'list'
}

/** 목록의 두 줄에 다 들지 않을 만한 길이 — 한 문단으로 길게 쓰신 글도 접는다 */
const CLIP_LENGTH = 80

const YegrinaText = ({ post, ko, brief }: YegrinaTextProps) => {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  if (!post.body) return null
  const { scripture, lines } = splitBody(post.title, post.body)
  const lead = leadCount(lines)
  // 묵상은 한두 문장이라 목록에서도 다 읽힌다
  const firstOnly = brief === 'list' && post.room !== 'meditation'
  const count = firstOnly ? 1 : lead
  const clipped = firstOnly && (lines[0]?.text.length ?? 0) > CLIP_LENGTH
  const foldable = brief !== undefined && (count < lines.length || scripture !== null || clipped)
  const whole = !foldable || open

  const toggle = () => {
    setOpen(!open)
    // 긴 글을 접으면 보던 자리가 멀리 밀린다 — 그 글의 머리로 돌아온다
    if (open) requestAnimationFrame(() => ref.current?.parentElement?.scrollIntoView({ block: 'nearest' }))
  }
  return (
    <div ref={ref} className={`ygr-text ${lead < lines.length ? 'is-long' : ''} ${firstOnly && !whole ? 'is-clamped' : ''}`}>
      {whole && scripture && (
        <blockquote>
          <b>{scripture.ref}</b>
          {scripture.text}
        </blockquote>
      )}
      {(whole ? lines : lines.slice(0, count)).map((line, i) => <p key={i} className={line.gap ? 'is-gap' : undefined}>{line.text}</p>)}
      {foldable && (
        <button type="button" className="ygr-more" aria-expanded={open} onClick={toggle}>
          {open ? (ko ? '접기' : 'Show less') : ko ? '이어서 읽기' : 'Read on'}
        </button>
      )}
    </div>
  )
}

export default YegrinaText
