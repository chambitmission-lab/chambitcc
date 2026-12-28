import { memo, useState, useEffect, lazy, Suspense } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { Prayer, RecommendedVerses } from '../../../../types/prayer'
import { fetchPrayerDetail } from '../../../../api/prayer'
import { prayerKeys } from '../../../../hooks/usePrayersQuery'
import { showToast } from '../../../../utils/toast'
import PrayerHeader from './PrayerHeader'
import PrayerContent from './PrayerContent'
import PrayerActions from './PrayerActions'
// 함께 묵상 모달은 버튼을 눌러야 열린다 — lazy 로 피드 번들에서 제외
const BibleVersesModal = lazy(() => import('../BibleVersesModal'))
import { getGroupColorTheme, getGroupColorCSSVars } from '../../../../utils/groupColors'
import { useLanguage } from '../../../../contexts/LanguageContext'

interface PrayerArticleProps {
  prayer: Prayer
  onPrayerToggle: (prayerId: number) => void | Promise<void>
  onAnswerToggle?: (prayerId: number) => void
  onEditAnswer?: (prayerId: number) => void
  onCancelAnswer?: (prayerId: number) => void
  onMakePublic?: (prayerId: number) => void
  onPrayerClick: (prayerId: number, shouldOpenReplies?: boolean) => void
  /** 그룹 방 안 피드 — 카드마다 같은 그룹명이 반복되면 노이즈라 숨긴다 */
  showGroupName?: boolean
}

const PrayerArticle = ({
  prayer,
  onPrayerToggle,
  onAnswerToggle,
  onEditAnswer,
  onCancelAnswer,
  onMakePublic,
  onPrayerClick,
  showGroupName = true,
}: PrayerArticleProps) => {
  const { t, language } = useLanguage()
  const [isPraying, setIsPraying] = useState(false)
  const [showVersesModal, setShowVersesModal] = useState(false)
  
  // 그룹 색상 테마 가져오기
  const colorTheme = getGroupColorTheme(prayer.group?.name)
  const cssVars = getGroupColorCSSVars(colorTheme)

  const handlePray = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isPraying) return
    setIsPraying(true)
    try {
      await onPrayerToggle(prayer.id)
    } finally {
      setIsPraying(false)
    }
  }

  const handleAnswer = (e: React.MouseEvent) => {
    e.stopPropagation()
    onAnswerToggle?.(prayer.id)
  }

  const handleEditAnswer = (e: React.MouseEvent) => {
    e.stopPropagation()
    onEditAnswer?.(prayer.id)
  }

  const handleCancelAnswer = (e: React.MouseEvent) => {
    e.stopPropagation()
    onCancelAnswer?.(prayer.id)
  }

  const handleMakePublic = (e: React.MouseEvent) => {
    e.stopPropagation()
    onMakePublic?.(prayer.id)
  }

  const handleVersesClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setShowVersesModal(true)
  }

  const handleArticleClick = () => onPrayerClick(prayer.id)
  const handleReplyClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    onPrayerClick(prayer.id, true)
  }

  // 목록 응답은 구절 전문 없이 개수만 온다(응답 크기 70% 절감). 전문이 실려 온 경우(단건 응답)는 그대로 쓴다.
  const versesCount = prayer.recommended_verses?.verses.length ?? prayer.recommended_verses_count ?? 0

  // 모달을 여는 순간에만 전문을 받는다 — 상세 쿼리와 키를 달리해 목록 항목이 initialData 로
  // 들어간 detail 캐시(구절 없음)를 잘못 재사용하지 않게 한다
  const versesQuery = useQuery<RecommendedVerses | null>({
    queryKey: prayerKeys.verses(prayer.id),
    queryFn: async () => (await fetchPrayerDetail(prayer.id)).recommended_verses ?? null,
    enabled: showVersesModal && !prayer.recommended_verses,
    staleTime: 1000 * 60 * 10,
  })
  const verses = prayer.recommended_verses ?? versesQuery.data ?? null

  useEffect(() => {
    if (showVersesModal && versesQuery.isError) {
      setShowVersesModal(false)
      showToast('말씀을 불러오지 못했어요. 잠시 후 다시 시도해주세요.', 'error')
    }
  }, [showVersesModal, versesQuery.isError])

  // 목사님과 함께 — 작성자에게는 조용한 비밀기도 카드(+목사님 반응 한 줄)로,
  // 목양 기도함에서 보는 목회자에게는 기도·답글 액션이 살아 있는 일반 카드로 그린다
  const sharedWithPastor = !!prayer.shared_with_pastor
  const pastorView = sharedWithPastor && !prayer.is_owner
  const actionLocked = !!prayer.is_private && !pastorView

  const liveStatusText = prayer.is_owner
    ? language === 'ko'
      ? `지금 ${prayer.prayer_count}명이 당신을 위해 기도하고 있어요`
      : `${prayer.prayer_count} praying for you now`
    : language === 'ko'
      ? `지금 ${prayer.prayer_count}명이 함께 기도하고 있어요`
      : `${prayer.prayer_count} praying together now`

  return (
    <article
      className={`prayer-card !bg-transparent !border-0 mb-5 cursor-pointer ${prayer.is_answered ? 'answered-article' : ''} ${
        // 서버 응답 전 임시 카드 — 가짜 id 로 상세·댓글이 열리지 않게 잠시 눌리지 않는다
        prayer.pending ? 'pointer-events-none opacity-70' : ''
      }`}
      aria-busy={prayer.pending || undefined}
      onClick={handleArticleClick}
      style={cssVars as React.CSSProperties}
    >
      {/* 하나의 카드 = 하나의 서사. 헤더·본문·푸터를 한 표면 안에 묶는다. */}
      <div className="prayer-glow feed-card relative overflow-hidden rounded-2xl">
        {/* 다크모드 표면 그라데이션 — 평평한 회색 박스 느낌을 깨기 위함 */}
        <div className="hidden dark:block absolute inset-0 bg-gradient-to-b from-white/[0.04] via-transparent to-transparent pointer-events-none rounded-2xl"></div>

        {/* 응답된 기도 전용 은은한 앰버 빛 (기능적 색상 — 브랜드 블루와 구분).
            160px 원에 blur-2xl(40px)을 걸던 것을 같은 모양의 radial-gradient 로 — 큰 블러는 카드마다 래스터 비용이 든다 */}
        {prayer.is_answered && (
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-60 h-60 bg-[radial-gradient(closest-side,rgb(252_211_77/0.16),rgb(252_211_77/0.07)_55%,transparent)] dark:bg-[radial-gradient(closest-side,rgb(251_191_36/0.1),rgb(251_191_36/0.04)_55%,transparent)] pointer-events-none"></div>
        )}

        <div className="relative z-10">
          <PrayerHeader
            prayerId={prayer.id}
            displayName={prayer.display_name}
            avatarUrl={prayer.avatar_url ?? null}
            glowLevel={prayer.glow_level ?? 0}
            timeAgo={prayer.time_ago}
            groupName={prayer.group?.name}
            showGroupName={showGroupName}
            colorTheme={colorTheme}
            isPrivate={!!prayer.is_private}
            sharedWithPastor={sharedWithPastor}
          />

          <PrayerContent
            title={prayer.title}
            content={prayer.content}
            testimony={prayer.testimony}
            isAnswered={prayer.is_answered}
            transitionStyles={{}}
          />

          {/* 통합 액션바 — 흩어졌던 통계·말씀을 아이콘+숫자로 흡수 (스레드형).
              줄 전체를 클릭 차단 지대로: 버튼 사이 빈틈이나 상태 문구를 눌러도
              카드 클릭(상세보기)으로 새지 않는다 (X·Threads 액션바 문법) */}
          <div className="px-5 pt-3 pb-4 lg:pt-4 lg:pb-5 cursor-default" onClick={(e) => e.stopPropagation()}>
            <PrayerActions
              isPrayed={prayer.is_prayed}
              isPraying={isPraying}
              onPray={handlePray}
              colorTheme={colorTheme}
              prayerCount={prayer.prayer_count}
              replyCount={prayer.reply_count}
              onReplyClick={handleReplyClick}
              versesCount={versesCount}
              onVersesClick={handleVersesClick}
              isOwner={prayer.is_owner}
              isAnswered={prayer.is_answered}
              isPrivate={actionLocked}
              onAnswerClick={handleAnswer}
              onEditAnswerClick={handleEditAnswer}
              onCancelAnswerClick={handleCancelAnswer}
              onMakePublicClick={onMakePublic ? handleMakePublic : undefined}
            />

            {/* 살아있는 기도 — 지금 함께 기도하는 사람 수 (따뜻한 문구) */}
            {!prayer.is_private && prayer.prayer_count > 0 && (
              <div className="mt-2.5 lg:mt-3.5 text-[12px] lg:text-[length:calc(14px*var(--fs,1))] text-gray-600 dark:text-gray-400">
                {liveStatusText}
              </div>
            )}

            {/* 목사님과 나눈 내 기도 — 목사님의 기도·답글 여부를 한 줄로 */}
            {sharedWithPastor && prayer.is_owner && (
              <div className="mt-2.5 lg:mt-3.5 text-[12px] lg:text-[length:calc(14px*var(--fs,1))] font-medium text-brand">
                {prayer.prayer_count > 0 ? t('pastorPrayed') : t('pastorPrayerWaiting')}
                {prayer.reply_count > 0 && (
                  <span> · {t('pastorReplyCount').replace('{count}', String(prayer.reply_count))}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showVersesModal && verses && (
        <Suspense fallback={null}>
          <BibleVersesModal
            verses={verses}
            authorName={prayer.display_name}
            prayerId={prayer.is_owner ? prayer.id : undefined}
            onClose={() => setShowVersesModal(false)}
          />
        </Suspense>
      )}
    </article>
  )
}

export default memo(PrayerArticle)
