// 인트로 — 성도들이 건 말씀 카드 한 줄. 누르면 카드 벽 시트가 그 카드로 열린다.
// 남이 만든 카드를 보는 것이 "나도 만들어 볼까"의 가장 큰 계기다 — 로그인 성도에게만 보인다.

import type { WallCard } from '../../../../api/photoVerse'
import type { PhotoVerseTexts } from '../texts'
import { useWall, wallCards } from '../useWall'

/** 인트로 한 줄에 보이는 장수 — 나머지는 '모두 보기' */
const STRIP_COUNT = 8

interface WallSectionProps {
  t: PhotoVerseTexts
  onOpen: (card: WallCard | null) => void
}

const WallSection = ({ t, onOpen }: WallSectionProps) => {
  const wall = useWall(false, true)
  const cards = wallCards(wall.data)
  // 처음 받는 동안과 못 받았을 때는 자리를 만들지 않는다 — 인트로가 덜컹거리지 않게
  if (!wall.data) return null

  return (
    <div className="pv-intro__wall">
      <p className="pv-intro__bg-title">{t.wallTitle}</p>
      <p className="pv-intro__bg-body">{cards.length ? t.wallBody : t.wallEmpty}</p>
      {cards.length > 0 && (
        <div className="pv-wall-strip">
          {cards.slice(0, STRIP_COUNT).map((card) => (
            <button
              key={card.id}
              type="button"
              className="pv-wall-tile"
              aria-label={`${card.ref_label} · ${card.author_name ?? t.wallAnonymous}`}
              onClick={() => onOpen(card)}
            >
              <span className="pv-wall-tile__frame">
                <img src={card.thumb_url ?? card.image_url} alt="" loading="lazy" decoding="async" />
              </span>
              <span className="pv-wall-tile__ref">{card.ref_label}</span>
            </button>
          ))}
          {(cards.length > STRIP_COUNT || wall.hasNextPage) && (
            <button type="button" className="pv-wall-tile pv-wall-tile--all" onClick={() => onOpen(null)}>
              <span className="pv-wall-tile__frame">
                <span className="material-icons-round">grid_view</span>
              </span>
              <span className="pv-wall-tile__ref">{t.wallAll}</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default WallSection
