import { useMemo, useState } from 'react'
import { renderSVG } from 'uqr'
import { useLanguage } from '../../../contexts/LanguageContext'
import { showToast } from '../../../utils/toast'
import { writeToClipboard } from '../../Bible/components/verseCopy'
import { CopyIcon, QrIcon, ShareIcon } from '../icons'

/**
 * 초대 — 성도가 친구에게 "여기로 오세요"를 그대로 넘길 수 있게.
 * HashRouter 라 링크는 반드시 `origin/#/visit` 형태여야 홈으로 튕기지 않는다.
 */
const InviteCard = () => {
  const { t } = useLanguage()
  const [showQr, setShowQr] = useState(false)

  const url = `${window.location.origin}${window.location.pathname}#/visit`
  const qrSvg = useMemo(
    () => (showQr ? renderSVG(url, { border: 2 }) : ''),
    [showQr, url],
  )

  const copy = () => {
    // iOS 사파리 대응 — 사용자 제스처와 같은 태스크에서 호출한다
    writeToClipboard(url).then((ok) => {
      showToast(ok ? t('visitInviteCopied') : t('visitCopyFailed'), ok ? 'success' : 'error')
    })
  }

  // 공유 시트는 손가락 화면에서만 — PC 에서는 '복사'라고 적힌 버튼이 공유 창을 띄우면 어긋난다
  const [canShare] = useState(
    () =>
      typeof navigator.share === 'function' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches,
  )

  const share = () => {
    navigator.share({ title: t('visitTitle'), url }).catch(() => {})
  }

  return (
    <section className="visit-invite">
      <h2 className="visit-invite-title">{t('visitInviteTitle')}</h2>
      <p className="visit-invite-desc">{t('visitInviteDesc')}</p>

      <div className="visit-invite-actions">
        {/* 버튼마다 하는 일을 글자로 적는다 — 으뜸 버튼은 화면에 맞는 하나(손가락=공유, 마우스=복사) */}
        {canShare && (
          <button type="button" className="visit-invite-btn is-primary" onClick={share}>
            <ShareIcon size={16} />
            <span>{t('visitInviteShare')}</span>
          </button>
        )}
        <button type="button" className={`visit-invite-btn${canShare ? '' : ' is-primary'}`} onClick={copy}>
          <CopyIcon size={16} />
          <span>{t('visitInviteCopy')}</span>
        </button>
        <button
          type="button"
          className="visit-invite-btn"
          onClick={() => setShowQr((v) => !v)}
          aria-expanded={showQr}
        >
          <QrIcon size={16} />
          <span>{showQr ? t('visitInviteQrHide') : t('visitInviteQr')}</span>
        </button>
      </div>

      {showQr && (
        <div className="visit-invite-qr" dangerouslySetInnerHTML={{ __html: qrSvg }} />
      )}
    </section>
  )
}

export default InviteCard
