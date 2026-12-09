// 응답의 전당 배너 — 공동체 그룹 리스트 카드의 한 행(row).
// 응답된 기도 수를 함께 보여줘 "쌓여가는 은혜"가 느껴지게 한다.
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { fetchPrayers } from '../../../api/prayer'
import { ChevronRightIcon } from '../../../components/icons/ActionIcons'
import { GraceIcon } from '../../../components/icons/GraceIcons'
import './AnsweredPrayersBanner.css'
import { prayerKeys } from '../../../hooks/usePrayersQuery'
import { useHomeBundlePending } from '../../../hooks/useHomeSummary'
import { useLanguage } from '../../../contexts/LanguageContext'

const AnsweredPrayersBanner = () => {
  const navigate = useNavigate()
  const { t } = useLanguage()

  // 개수만 필요하므로 limit=1로 total만 받아온다.
  // 'high': 콜드 홈에서 기도 목록 게이트를 기다리지 않는다(응답 100B 남짓, utils/requestPriority)
  const bundlePending = useHomeBundlePending()
  const { data: answeredTotal } = useQuery({
    queryKey: prayerKeys.answeredCount(),
    queryFn: async () =>
      (await fetchPrayers(1, 1, 'latest', null, null, true, { priority: 'high' })).data.total,
    // 홈 묶음(useHomeSummary.answered_total)이 심어 줄 때까지 미룬다
    enabled: !bundlePending,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  return (
    // 공동체 그룹 리스트 카드의 한 행(row) — 배경·테두리는 부모 그룹 카드가 담당
    <button
      type="button"
      onClick={() => navigate('/answered-prayers')}
      className="w-full flex items-center gap-2.5 pl-3 pr-2.5 py-2.5 text-left hover:bg-[var(--brand-soft)] transition-colors"
      aria-label={t('homeAnsweredAria')}
    >
      <span
        className="w-8 h-8 rounded-[10px] bg-[rgba(234,179,8,0.14)] flex items-center justify-center shrink-0"
        aria-hidden
      >
        <GraceIcon name="openDoor" className="answered-sparkle text-[#d9a514] grace-clay" />
      </span>
      <span className="text-xs font-bold text-[var(--text-strong)] whitespace-nowrap shrink-0">
        {t('homeAnsweredLabel')}
      </span>
      <span className="flex-1 min-w-0 text-[11px] text-[var(--text-muted)] truncate">
        {answeredTotal && answeredTotal > 0
          ? t('homeAnsweredCount').replace('{n}', String(answeredTotal))
          : t('homeAnsweredEmpty')}
      </span>
      {/* 이동 표시는 muted 회색 + 28px 슬롯 — 세 행의 우측 요소를 같은 축에 세운다 */}
      <span
        className="shrink-0 w-7 h-7 flex items-center justify-center text-[var(--text-muted)]"
        aria-hidden
      >
        <ChevronRightIcon />
      </span>
    </button>
  )
}

export default AnsweredPrayersBanner
