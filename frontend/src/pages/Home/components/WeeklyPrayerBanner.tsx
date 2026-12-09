// 공동 기도제목 배너 — 공동체 그룹 리스트 카드의 한 행(row).
// 이번 주 기도제목이 있으면 제목들이 잔잔히 순환하며 살아있는 느낌을 준다.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRightIcon } from '../../../components/icons/ActionIcons'
import { GraceIcon } from '../../../components/icons/GraceIcons'
import { useCurrentWeeklyPrayer } from '../../../hooks/useWeeklyPrayer'
import { useHomeBundlePending } from '../../../hooks/useHomeSummary'
import { preloadRoute } from '../../../utils/routePreload'
import { useLanguage } from '../../../contexts/LanguageContext'

const ROTATE_MS = 4200

const WeeklyPrayerBanner = () => {
  const navigate = useNavigate()
  const { t } = useLanguage()

  // 'high': 콜드 홈에서 기도 목록 게이트를 기다리지 않는다(1KB 남짓, utils/requestPriority)
  const bundlePending = useHomeBundlePending()
  const { data } = useCurrentWeeklyPrayer({ priority: 'high', enabled: !bundlePending })

  const itemTitles = (data?.items ?? []).map((i) => i.title).filter(Boolean)
  const prayedCount = data?.prayed_user_count ?? 0
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    if (itemTitles.length < 2) return
    const timer = window.setInterval(
      () => setIdx((i) => (i + 1) % itemTitles.length),
      ROTATE_MS
    )
    return () => window.clearInterval(timer)
  }, [itemTitles.length])

  return (
    // 배경·테두리는 부모 그룹 카드가 담당
    <button
      type="button"
      onClick={() => navigate('/prayer-topics')}
      onPointerEnter={() => void preloadRoute('/prayer-topics')}
      onPointerDown={() => void preloadRoute('/prayer-topics')}
      className="w-full flex items-center gap-2.5 pl-3 pr-2.5 py-2.5 text-left hover:bg-[var(--brand-soft)] transition-colors"
      aria-label={t('homeWeeklyPrayerAria')}
    >
      <span
        className="w-8 h-8 rounded-[10px] bg-[var(--brand-soft-strong)] text-brand flex items-center justify-center shrink-0"
        aria-hidden
      >
        <GraceIcon name="candles" className="grace-clay" />
      </span>
      <span className="text-xs font-bold text-[var(--text-strong)] whitespace-nowrap shrink-0">
        {t('homeWeeklyPrayerLabel')}
      </span>

      <span className="flex-1 min-w-0 overflow-hidden">
        {itemTitles.length > 0 ? (
          <span
            key={idx}
            className="wp-rotate block text-[11px] text-[var(--text-strong)] truncate"
          >
            <span className="text-[var(--text-muted)]">{t('homeWeeklyPrayerThisWeek')}</span>
            {itemTitles[idx]}
          </span>
        ) : (
          <span className="block text-[11px] text-[var(--text-muted)] truncate">
            {t('homeWeeklyPrayerEmpty')}
          </span>
        )}
      </span>

      {prayedCount > 0 && (
        <span className="shrink-0 text-[10px] font-bold text-brand bg-[var(--brand-soft)] px-1.5 py-0.5 rounded-full">
          {t('homeWeeklyPrayerTogether').replace('{n}', String(prayedCount))}
        </span>
      )}
      {/* 이동 표시는 muted 회색 — 브랜드색이면 '함께 N' 배지와 파랑이 겹쳐 소란스럽다.
          28px 슬롯은 세 행의 우측 요소를 같은 축에 세우기 위한 폭 */}
      <span
        className="shrink-0 w-7 h-7 flex items-center justify-center text-[var(--text-muted)]"
        aria-hidden
      >
        <ChevronRightIcon />
      </span>

      <style>{`
        @keyframes wp-rise {
          from { opacity: 0; transform: translateY(7px); }
          to { opacity: 1; transform: none; }
        }
        .wp-rotate { animation: wp-rise 0.45s ease; }
        @media (prefers-reduced-motion: reduce) {
          .wp-rotate { animation: none; }
        }
      `}</style>
    </button>
  )
}

export default WeeklyPrayerBanner
