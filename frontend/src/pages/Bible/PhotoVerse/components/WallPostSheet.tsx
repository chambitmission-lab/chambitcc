// 카드 벽에 걸기 — 지금 보이는 완성 카드 한 장을 교회 성도들과 함께 보게 올린다.
// 이 화면에서 무언가가 기기 밖으로 나가는 유일한 자리라, 무엇이 누구에게 보이는지 먼저 적고 묻는다.

import { useEffect, useState } from 'react'
import { countPhotoVerse, postWallCard } from '../../../../api/photoVerse'
import type { WallCard } from '../../../../api/photoVerse'
import { useModalBackButton } from '../../../../hooks/useModalBackButton'
import type { PhotoVerseTexts } from '../texts'

interface WallPostSheetProps {
  t: PhotoVerseTexts
  /** 벽에 걸 그림 — 지금 미리보기 중인 장을 그려 둔 캔버스 */
  card: HTMLCanvasElement
  refLabel: string
  verseText: string
  /** 이 카드의 룩(encodeRemix) */
  remix: string
  onPosted: (card: WallCard) => void
  onFailed: (msg: string) => void
  onClose: () => void
}

const WallPostSheet = ({ t, card, refLabel, verseText, remix, onPosted, onFailed, onClose }: WallPostSheetProps) => {
  const [showName, setShowName] = useState(true)
  const [posting, setPosting] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  useModalBackButton(onClose)

  useEffect(() => {
    let url: string | null = null
    card.toBlob(
      (blob) => {
        if (!blob) return
        url = URL.createObjectURL(blob)
        setPreview(url)
      },
      'image/jpeg',
      0.8,
    )
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [card])

  const post = async () => {
    if (posting) return
    setPosting(true)
    try {
      const image = await new Promise<Blob | null>((resolve) => card.toBlob(resolve, 'image/jpeg', 0.9))
      if (!image) throw new Error(t.saveFailed)
      const posted = await postWallCard({ image, refLabel, verseText, remix, showName })
      countPhotoVerse('wall:post')
      onPosted(posted)
    } catch (err) {
      onFailed(err instanceof Error ? err.message : t.saveFailed)
      setPosting(false)
    }
  }

  return (
    <div className="pv-sheet-overlay" onClick={posting ? undefined : onClose}>
      <div
        className="pv-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t.wallPostTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pv-sheet__handle" aria-hidden="true" />
        <div className="pv-sheet__header">
          <h2 className="pv-sheet__title">{t.wallPostTitle}</h2>
          <button type="button" className="pv-sheet__close" aria-label={t.wallClose} disabled={posting} onClick={onClose}>
            <span className="material-icons-round">close</span>
          </button>
        </div>
        <div className="pv-sheet__body pv-wall-post">
          <div className="pv-wall-post__preview" style={{ aspectRatio: `${card.width} / ${card.height}` }}>
            {preview && <img src={preview} alt={refLabel} />}
          </div>
          <div className="pv-wall-post__text">
            <p className="pv-wall-post__note">{t.wallPostNote}</p>
            <p className="pv-wall-post__note pv-wall-post__note--strong">{t.wallPostFaces}</p>
            <label className="pv-wall-post__name">
              <input type="checkbox" checked={showName} disabled={posting} onChange={(e) => setShowName(e.target.checked)} />
              <span>
                {t.wallPostName}
                <small>{t.wallPostNameOff}</small>
              </span>
            </label>
          </div>
        </div>
        <div className="pv-sheet__footer">
          <button type="button" className="pv-confirm brand-gradient" disabled={posting} onClick={() => void post()}>
            {posting ? t.wallPosting : t.wallPostConfirm}
          </button>
        </div>
      </div>
    </div>
  )
}

export default WallPostSheet
