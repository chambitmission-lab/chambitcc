// 꾸민 글 그리기 (Single Responsibility: 편집기 문서 → 화면). 아는 서식만 그리고, 글자는 React 가 지켜 준다
import { useEffect, type CSSProperties, type ReactNode } from 'react'
import type { YegrinaDocNode, YegrinaPost } from '../../types/yegrina'
import { ensureFontFamily, type DeferredFontFamily } from '../../utils/deferredFonts'
import { PHOTO } from './yegrinaDoc'
import { photoSources } from './yegrinaModel'
import type { DocBlock } from './yegrinaBody'
import './yegrinaRich.css'

type Marks = NonNullable<YegrinaDocNode['marks']>

const VALUE_MARKS: Record<string, string> = { ygrColor: 'data-c', ygrMarker: 'data-m', ygrFont: 'data-f', ygrSize: 'data-s' }
/** 글에 쓰인 서체만 그때 받는다 */
const FONT_SHEETS: Record<string, DeferredFontFamily> = { batang: 'gowunBatang', dodum: 'gowunDodum', pen: 'nanumPen' }
const fontsIn = (node: YegrinaDocNode): string[] => [
  ...(node.marks ?? []).filter((m) => m.type === 'ygrFont').map((m) => String(m.attrs?.v)),
  ...(node.content ?? []).flatMap(fontsIn),
]
/** 글 속 사진이 놓이는 폭 — yegrinaRich.css 의 figure[data-w] 와 맞춘다 */
const PHOTO_SIZES: Record<string, string> = {
  full: '(min-width: 1024px) 760px, 100vw',
  mid: '(min-width: 1024px) 470px, 100vw',
  wrap: '(min-width: 1024px) 340px, 100vw',
  half: '(min-width: 1024px) 380px, 50vw',
}
const SAFE_LINK = /^(https?:|mailto:|tel:)/i

const styled = (text: string, marks: Marks): ReactNode =>
  marks.reduce<ReactNode>((inner, { type, attrs }) => {
    if (type === 'bold') return <strong>{inner}</strong>
    if (type === 'italic') return <em>{inner}</em>
    if (type === 'underline') return <u>{inner}</u>
    if (type === 'strike') return <s>{inner}</s>
    if (type === 'link') {
      const href = String(attrs?.href ?? '')
      return SAFE_LINK.test(href) ? <a href={href} target="_blank" rel="noopener noreferrer nofollow">{inner}</a> : inner
    }
    return VALUE_MARKS[type] ? <span {...{ [VALUE_MARKS[type]]: String(attrs?.v ?? '') }}>{inner}</span> : inner
  }, text)

const alignOf = (node: YegrinaDocNode): CSSProperties | undefined => {
  const align = node.attrs?.textAlign
  return align === 'center' || align === 'right' || align === 'justify' ? { textAlign: align } : undefined
}

const nodes = (list?: YegrinaDocNode[]) => list?.map((node, i) => <Piece key={i} node={node} />)

const Piece = ({ node, gap }: { node: YegrinaDocNode; gap?: boolean }): ReactNode => {
  const inner = nodes(node.content)
  switch (node.type) {
    case 'text':
      return styled(node.text ?? '', node.marks ?? [])
    case 'hardBreak':
      return <br />
    case 'paragraph':
      return <p className={gap ? 'is-gap' : undefined} data-gap={node.attrs?.gap ? String(node.attrs.gap) : undefined} style={alignOf(node)}>{inner}</p>
    case 'heading':
      // 글 제목(h2·h3) 아래 단계
      return <div role="heading" aria-level={node.attrs?.level === 3 ? 5 : 4} className={node.attrs?.level === 3 ? 'is-h3' : 'is-h2'} style={alignOf(node)}>{inner}</div>
    case 'blockquote':
      return <blockquote>{inner}</blockquote>
    case 'callout':
      return <div data-callout="">{inner}</div>
    case 'bulletList':
      return <ul>{inner}</ul>
    case 'orderedList':
      return <ol start={Number(node.attrs?.start) || 1}>{inner}</ol>
    case 'listItem':
      return <li>{inner}</li>
    case 'taskList':
      return <ul data-type="taskList">{inner}</ul>
    case 'taskItem':
      return <li><input type="checkbox" checked={node.attrs?.checked === true} readOnly disabled /><div>{inner}</div></li>
    case 'horizontalRule':
      return <hr />
    case 'table':
      return <div className="tableWrapper"><table><tbody>{inner}</tbody></table></div>
    case 'tableRow':
      return <tr>{inner}</tr>
    case 'tableHeader':
      return <th colSpan={Number(node.attrs?.colspan) || 1} rowSpan={Number(node.attrs?.rowspan) || 1}>{inner}</th>
    case 'tableCell':
      return <td colSpan={Number(node.attrs?.colspan) || 1} rowSpan={Number(node.attrs?.rowspan) || 1}>{inner}</td>
    default:
      return inner
  }
}

interface YegrinaRichProps {
  blocks: DocBlock[]
  post: YegrinaPost
  ko: boolean
  /** 넘기지 않으면 사진은 그리지 않는다 — 사진 보기 창은 곁에 사진이 이미 크게 있다 */
  onPhoto?: (post: YegrinaPost, index: number) => void
}

const YegrinaRich = ({ blocks, post, ko, onPhoto }: YegrinaRichProps) => {
  const fonts = [...new Set(blocks.flatMap((b) => fontsIn(b.node)))].join()
  useEffect(() => {
    for (const font of fonts.split(',')) if (FONT_SHEETS[font]) void ensureFontFamily(FONT_SHEETS[font])
  }, [fonts])
  return (
  <div className="ygr-rich">
    {blocks.map(({ node, gap }, i) => {
      if (node.type !== PHOTO) return <Piece key={i} node={node} gap={gap} />
      const index = post.photos.findIndex((p) => p.id === Number(node.attrs?.ref))
      if (index < 0 || !onPhoto) return null
      const caption = String(node.attrs?.caption ?? '')
      const w = String(node.attrs?.w ?? 'full')
      return (
        <figure key={i} data-w={w}>
          <button type="button" onClick={() => onPhoto(post, index)} aria-label={ko ? (caption || post.title + ' 사진') + ' 크게 보기' : 'Open photo ' + (index + 1)}>
            {/* sizes·srcSet 이 src 보다 앞이어야 원본을 먼저 받지 않는다 */}
            <img sizes={PHOTO_SIZES[w] ?? PHOTO_SIZES.full} {...photoSources(post.photos[index])} src={post.photos[index].url} alt="" loading="lazy" decoding="async" />
          </button>
          {caption && <figcaption>{caption}</figcaption>}
        </figure>
      )
    })}
  </div>
  )
}

export default YegrinaRich
