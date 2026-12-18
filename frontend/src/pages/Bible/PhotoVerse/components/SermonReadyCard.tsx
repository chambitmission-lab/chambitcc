// 이번 주 설교 말씀 카드 — 고를 것 없이 이미 완성된 한 장.
// 예배를 드리고 온 성도가 들어오면 그 주 본문이 우리 교회 계절 사진 위에 올라가 있고,
// 한 번 눌러 카톡으로 보내거나 저장한다. 마음에 남은 절이 따로 있으면 '다른 절 고르기'로 본문을 편다.
//
// 본문 가운데 어느 절이 그 주의 요절인지는 설교 자료에 없다 — 그래서 본문 첫 절로 만들어 두고 그렇게 적는다.

import { useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { CHURCH_PHOTO_BG_ID } from '../canvas/churchScene'
import { passageLabel, usePassageVerses } from '../churchVerses'
import type { SermonPassage } from '../churchVerses'
import { BACKGROUNDS, backgroundCss, createBackgroundImage, createCardCanvas, drawVerseCard, ensureCardFonts } from '../photoVerseCanvas'
import type { VerseCardStyle } from '../photoVerseCanvas'
import type { PickedVerse } from '../recommendedVerses'
import { pickReadyVerse, readyCardStyle } from '../sermonReady'
import type { ReadyAction } from '../sermonReady'
import type { PhotoVerseTexts } from '../texts'

interface SermonReadyCardProps {
  t: PhotoVerseTexts
  lang: 'ko' | 'en'
  sermon: SermonPassage
  baseStyle: VerseCardStyle
  fontsReady: number
  canKakao: boolean
  canShareFile: boolean
  onAction: (verse: PickedVerse, action: ReadyAction) => void
  onPickOther: () => void
  /** 본문을 펴지 못했을 때 대신 보일 것(예전의 '본문에서 고르기' 버튼) */
  fallback: ReactNode
}

// CSS 폭(PC 190px)의 2배 해상도
const PREVIEW_SIDE = 480

const SermonReadyCard = ({
  t,
  lang,
  sermon,
  baseStyle,
  fontsReady,
  canKakao,
  canShareFile,
  onAction,
  onPickOther,
  fallback,
}: SermonReadyCardProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const passage = usePassageVerses(sermon.ref, true)
  const verse = useMemo(() => pickReadyVerse(passage.verses), [passage.verses])
  const bg = BACKGROUNDS.find((b) => b.id === CHURCH_PHOTO_BG_ID)

  useEffect(() => {
    if (!verse || !bg) return
    let cancelled = false
    // 본문 글자가 든 서체 조각까지 받은 뒤에 그린다 — 안 그러면 시스템 서체가 섞인다
    Promise.all([createBackgroundImage(bg), ensureCardFonts(`${verse.text} ${verse.refLabel}`)])
      .then(([img]) => {
        const canvas = canvasRef.current
        if (cancelled || !canvas) return
        const style = readyCardStyle(baseStyle, bg.textColor)
        const sized = createCardCanvas(img, PREVIEW_SIDE, style.frame, style.ratio)
        if (canvas.width !== sized.width || canvas.height !== sized.height) {
          canvas.width = sized.width
          canvas.height = sized.height
        }
        drawVerseCard(canvas, img, verse.text, verse.refLabel, style)
        canvas.classList.add('pv-ready__thumb--ready')
      })
      .catch(() => {
        /* 사진을 못 받았다 — 틀만 보인다. 버튼은 그대로 쓸 수 있다 */
      })
    return () => {
      cancelled = true
    }
  }, [verse, bg, baseStyle, fontsReady])

  if (!bg || (!passage.isLoading && !verse)) return <>{fallback}</>

  const primary: ReadyAction = canKakao ? 'kakao' : canShareFile ? 'share' : 'save'
  const primaryLabel = primary === 'kakao' ? t.readyKakao : primary === 'share' ? t.readyShare : t.readySave

  return (
    <div className="pv-ready">
      <button
        type="button"
        className="pv-ready__card"
        style={{ background: backgroundCss(bg) }}
        aria-label={t.readyCardLabel}
        disabled={!verse}
        onClick={() => verse && onAction(verse, 'edit')}
      >
        <canvas ref={canvasRef} className="pv-ready__thumb" />
      </button>
      <div className="pv-ready__side">
        <span className="pv-today__badge">
          <span className="material-icons-round text-[13px]">church</span>
          {sermon.badge ?? (lang === 'en' ? 'Sermon passage' : '설교 본문')}
        </span>
        {sermon.title && <p className="pv-ready__title">「{sermon.title}」</p>}
        <p className="pv-ready__ref">
          {passageLabel(sermon.ref)}
          <span className="pv-ready__note">{t.readyBadgeNote}</span>
        </p>
        <div className="pv-ready__actions">
          <button
            type="button"
            className="pv-ready__btn pv-ready__btn--primary brand-gradient"
            disabled={!verse}
            onClick={() => verse && onAction(verse, primary)}
          >
            <span className="material-icons-round text-[18px]">{primary === 'save' ? 'download' : 'send'}</span>
            {primaryLabel}
          </button>
          {primary !== 'save' && (
            <button type="button" className="pv-ready__btn" disabled={!verse} onClick={() => verse && onAction(verse, 'save')}>
              <span className="material-icons-round text-[18px]">download</span>
              {t.readySave}
            </button>
          )}
        </div>
        <div className="pv-ready__links">
          <button type="button" className="pv-ready__link" disabled={!verse} onClick={() => verse && onAction(verse, 'edit')}>
            {t.readyEdit}
          </button>
          <button type="button" className="pv-ready__link" onClick={onPickOther}>
            {t.readyOther}
          </button>
        </div>
      </div>
    </div>
  )
}

export default SermonReadyCard
