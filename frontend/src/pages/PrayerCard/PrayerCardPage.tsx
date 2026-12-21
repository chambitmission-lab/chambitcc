// 한 해 기도제목 카드 쓰기 (/prayer-card) — 종이 카드와 같은 모양으로 쓰고, 목회자님들이 1년 동안 함께 기도한다.
// 한 해 1장 — 다시 들어오면 낸 카드를 고친다. 카드는 본인과 목회자만 본다(공개 피드에 올라가지 않음).
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMyPrayerCard, useSaveMyPrayerCard } from '../../hooks/usePrayerCard'
import { isAuthenticated } from '../../utils/auth'
import { showToast } from '../../utils/toast'
import { useLanguage } from '../../contexts/LanguageContext'
import PrayerCardPaper from '../../components/prayerCard/PrayerCardPaper'
import { cardProblem, emptyCardContent } from '../../components/prayerCard/prayerCardUtils'
import type { PrayerCardContent } from '../../api/prayerCard'

const PrayerCardPage = () => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const loggedIn = isAuthenticated()
  const { data, isPending, isError } = useMyPrayerCard(loggedIn)
  const save = useSaveMyPrayerCard()
  // 쓰던 글 — 처음 받은 값으로 채우고(렌더 중 한 번), 저장 뒤 다시 받아도 덮지 않는다
  const [edited, setValue] = useState<PrayerCardContent | null>(null)
  const value = edited ?? (data?.campaign ? emptyCardContent(data.card ?? data.prefill) : null)
  const [justSaved, setJustSaved] = useState(false)

  useEffect(() => {
    if (!loggedIn) {
      showToast(t('pcLoginFirst'), 'info')
      navigate('/login')
    }
  }, [loggedIn, navigate, t])

  const submitted = !!data?.card
  const submit = () => {
    if (!value) return
    const problem = cardProblem(value)
    if (problem) {
      showToast(t(problem), 'error')
      return
    }
    save.mutate(value, {
      onSuccess: () => {
        setJustSaved(true)
        showToast(submitted ? t('pcEdited') : t('pcSubmittedToast'), 'success')
        window.scrollTo({ top: 0 })
      },
      onError: (e) => showToast(e instanceof Error ? e.message : t('pcSaveFailed'), 'error'),
    })
  }

  const submitButton = (
    <button
      type="button"
      onClick={submit}
      disabled={save.isPending}
      className="w-full py-3.5 rounded-2xl bg-brand text-white text-[15.5px] font-bold disabled:opacity-50 transition-opacity active:scale-[0.99]"
    >
      {save.isPending ? t('pcSaving') : submitted ? t('pcSaveEdit') : t('pcSubmit')}
    </button>
  )

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-background-dark">
      <div className="max-w-[640px] mx-auto px-4 pt-3 pb-32 lg:pb-16">
        <div className="flex items-center gap-2 py-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-9 h-9 -ml-2 rounded-full flex items-center justify-center text-gray-600 dark:text-white/70 hover:text-brand"
            aria-label={t('pcBack')}
          >
            <span className="material-icons-outlined">arrow_back</span>
          </button>
          <h1 className="text-[17px] font-bold text-ink-strong">{t('pcTitle')}</h1>
        </div>

        {isPending && loggedIn ? (
          <p className="py-24 text-center text-[14px] text-ink-muted">{t('pcLoading')}</p>
        ) : isError ? (
          <p className="py-24 text-center text-[14px] text-ink-muted">{t('pcLoadFailed')}</p>
        ) : !data?.campaign ? (
          <div className="py-24 text-center space-y-2">
            <p className="text-[16px] font-bold text-ink-strong">{t('pcClosed')}</p>
            <p className="text-[13.5px] text-ink-muted">{t('pcClosedSub')}</p>
          </div>
        ) : value ? (
          <div className="space-y-4">
            {(submitted || justSaved) && (
              <div className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-[var(--brand-soft)] border border-[var(--brand-soft-strong)]">
                <span className="material-icons-outlined text-brand text-[22px]">check_circle</span>
                <div className="min-w-0">
                  <p className="text-[14.5px] font-bold text-ink-strong">{t('pcSubmitted')}</p>
                  <p className="text-[12.5px] text-ink-muted mt-0.5 leading-relaxed">
                    {t('pcSubmittedSub').replace('{year}', String(data.campaign.year))}
                  </p>
                </div>
              </div>
            )}

            <PrayerCardPaper campaign={data.campaign} value={value} onChange={setValue} />

            <p className="px-1 text-[12px] text-ink-muted leading-relaxed">
              <span className="material-icons-outlined text-[14px] align-[-2px] mr-1">lock</span>
              {t('pcPrivate')}
            </p>

            {/* PC — 화면 바닥 고정 띠는 좌측 레일만큼 본문과 어긋난다. 카드 바로 아래, 같은 폭으로 둔다 */}
            <div className="hidden lg:block pt-2">{submitButton}</div>
          </div>
        ) : null}
      </div>

      {data?.campaign && value && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur border-t border-border-light dark:border-border-dark px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
          <div className="max-w-[640px] mx-auto">{submitButton}</div>
        </div>
      )}
    </div>
  )
}

export default PrayerCardPage
