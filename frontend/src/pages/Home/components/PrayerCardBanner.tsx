// 홈 기도제목 카드 배너 — 관리자가 켠 기간(연말·연초)에, 아직 카드를 안 낸 성도에게만 뜬다.
// 카드를 내면 서버가 더 이상 내려주지 않고, 저장 직후 캐시도 비워 바로 사라진다.
import { useNavigate } from 'react-router-dom'
import { usePrayerCardHomeBanner } from '../../../hooks/usePrayerCard'
import { useHomeBundlePending } from '../../../hooks/useHomeSummary'
import { isAuthenticated } from '../../../utils/auth'
import { preloadRoute } from '../../../utils/routePreload'
import { useLanguage } from '../../../contexts/LanguageContext'
import { campaignTitle } from '../../../components/prayerCard/prayerCardUtils'

const PrayerCardBanner = () => {
  const navigate = useNavigate()
  const { t, language } = useLanguage()
  const bundlePending = useHomeBundlePending()
  const { data: campaign } = usePrayerCardHomeBanner(isAuthenticated() && !bundlePending)

  if (!campaign) return null

  return (
    <section className="px-4 pt-3">
      <button
        type="button"
        onClick={() => navigate('/prayer-card')}
        onMouseEnter={() => void preloadRoute('/prayer-card')}
        onTouchStart={() => void preloadRoute('/prayer-card')}
        className="w-full text-left rounded-2xl border border-[var(--brand-soft-strong)] bg-[var(--brand-soft)] px-4 py-3.5 flex items-center gap-3 transition-transform active:scale-[0.99]"
      >
        {/* 카드 한 장 — 번호 매긴 줄 */}
        <span className="shrink-0 w-11 h-11 rounded-2xl bg-white/70 dark:bg-white/[0.08] text-brand flex items-center justify-center">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="4" y="3" width="16" height="18" rx="2.2" />
            <path d="M4 7.5h16" />
            <path d="M8 11.5h8" />
            <path d="M8 15h8" />
            <path d="M8 18.4h5" />
          </svg>
        </span>

        <div className="min-w-0 flex-1">
          <span className="text-[10.5px] font-bold tracking-[0.1em] text-brand">{campaign.year} PRAYER CARD</span>
          <p className="text-[14.5px] font-bold text-ink-strong truncate">{campaignTitle(campaign, language, t('pcYearTitle'))}</p>
          <p className="text-[12px] text-ink-muted mt-0.5 truncate">
            {campaign.theme_text ? `“${campaign.theme_text}”` : t('pcBannerSub')}
          </p>
        </div>

        <span className="shrink-0 text-brand">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 6 15 12 9 18" />
          </svg>
        </span>
      </button>
    </section>
  )
}

export default PrayerCardBanner
