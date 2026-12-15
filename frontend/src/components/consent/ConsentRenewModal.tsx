// 기존 회원 재동의 창 (ConsentGate 가 띄운다) — 닫기 없음, 동의하거나 로그아웃
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { agreeConsent } from '../../api/auth'
import type { MeResponse } from '../../api/account'
import { accountKeys } from '../../hooks/queryKeys'
import { useLanguage } from '../../contexts/LanguageContext'
import { consentPayload } from '../../content/legal/legal'
import { logout } from '../../utils/auth'
import { showToast } from '../../utils/toast'
import { ConsentChecklist } from './ConsentChecklist'
import { allAgreed, emptyConsent } from './consentState'
import './consent.css'

const ConsentRenewModal = () => {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [consent, setConsent] = useState(emptyConsent)
  const [saving, setSaving] = useState(false)

  const handleAgree = async () => {
    if (!allAgreed(consent) || saving) return
    setSaving(true)
    try {
      await agreeConsent(consentPayload())
      queryClient.setQueryData<MeResponse>(accountKeys.me(), (prev) =>
        prev ? { ...prev, consent_needed: false } : prev
      )
    } catch (err) {
      // 409(약관이 그사이 바뀜) 등은 서버 문구를, 그 밖은 일반 안내를
      showToast(err instanceof Error && err.message !== 'CONSENT_FAILED' ? err.message : t('consentFailed'), 'error')
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/', { replace: true })
  }

  return createPortal(
    /* 하단 도크(z-100) 위, 약관 보기 시트(BottomSheet z-110) 아래 */
    <div className="fixed inset-0 z-[105] flex items-end lg:items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="consent-renew-title"
        className="relative w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-[26px] lg:rounded-[26px] bg-white dark:bg-[#15151d] shadow-2xl overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-7 pb-4">
          <h2 id="consent-renew-title" className="text-[22px] font-bold leading-snug text-ink-strong">
            {t('consentRenewTitle')}
          </h2>
          <p className="mt-2 mb-5 text-[15px] leading-relaxed text-ink">{t('consentRenewIntro')}</p>
          <ConsentChecklist value={consent} onChange={setConsent} disabled={saving} />
        </div>
        <div className="shrink-0 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-gray-100 dark:border-white/[0.06]">
          <button
            type="button"
            className="consent-sheet-agree flex items-center justify-center gap-2 disabled:opacity-60"
            disabled={!allAgreed(consent) || saving}
            onClick={handleAgree}
          >
            {t('consentRenewButton')}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 w-full h-11 text-[14px] text-ink-muted hover:text-ink transition-colors"
          >
            {t('consentRenewLater')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default ConsentRenewModal
