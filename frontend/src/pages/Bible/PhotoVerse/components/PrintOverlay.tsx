import type { PhotoVerseTexts } from '../texts'

interface PrintOverlayProps {
  t: PhotoVerseTexts
  /** 방금 저장한 첫 장의 objectURL */
  src: string
  developed: boolean
  caption?: string
  isLock: boolean
  onClose: () => void
  /** 방금 저장한 카드를 교회 카드 벽에도 걸기 — 걸 수 없는 때(비로그인·잠금화면)는 없다 */
  onPostWall?: () => void
}

/** 저장 인화 연출 — 방금 만든 카드가 폴라로이드처럼 서서히 현상된다 */
const PrintOverlay = ({ t, src, developed, caption, isLock, onClose, onPostWall }: PrintOverlayProps) => (
  <div className="pv-print-overlay" onClick={onClose}>
    <div className={`pv-print${developed ? ' pv-print--developed' : ''}`}>
      <div className="pv-print__img-wrap">
        <img src={src} alt="" className="pv-print__img" />
      </div>
      <p className="pv-print__caption">{caption}</p>
    </div>
    {isLock && <p className="pv-print__hint pv-print__hint--strong">{t.lockSavedHint}</p>}
    <p className="pv-print__hint">{t.printedHint}</p>
    {onPostWall && (
      <button
        type="button"
        className="pv-print__wall"
        onClick={(e) => {
          e.stopPropagation()
          onPostWall()
        }}
      >
        <span className="material-icons-round text-[18px]">push_pin</span>
        {t.wallPost}
      </button>
    )}
  </div>
)

export default PrintOverlay
