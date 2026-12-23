// 목사님 글 본문 (Single Responsibility: 성경 본문·문장·이어서 읽기 표시)
import { useState } from 'react'
import type { YegrinaPost } from '../../types/yegrina'
import { leadCount, splitBody } from './yegrinaBody'

interface YegrinaTextProps {
  post: YegrinaPost
  ko: boolean
  /** 긴 글은 첫머리만 보이고 눌러서 잇는다 */
  brief?: boolean
}

const YegrinaText = ({ post, ko, brief = false }: YegrinaTextProps) => {
  const [open, setOpen] = useState(!brief)
  if (!post.body) return null
  const { scripture, lines } = splitBody(post.title, post.body)
  const lead = leadCount(lines)
  const long = lead < lines.length
  const whole = open || !long
  return (
    <div className={`ygr-text ${long ? 'is-long' : ''}`}>
      {whole && scripture && (
        <blockquote>
          <b>{scripture.ref}</b>
          {scripture.text}
        </blockquote>
      )}
      {(whole ? lines : lines.slice(0, lead)).map((line, i) => <p key={i} className={line.gap ? 'is-gap' : undefined}>{line.text}</p>)}
      {!whole && (
        <button type="button" className="ygr-more" onClick={() => setOpen(true)}>{ko ? '이어서 읽기' : 'Read on'}</button>
      )}
    </div>
  )
}

export default YegrinaText
