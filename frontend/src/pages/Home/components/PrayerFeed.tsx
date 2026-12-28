import { useRef, useEffect, useMemo } from 'react'
import { useLanguage } from '../../../contexts/LanguageContext'
import PrayerArticle from './PrayerArticle'
import { calendarDateKey, kstDateKey, kstNow } from '../../../utils/kstTime'
import type { Prayer } from '../../../types/prayer'
import { useFeedTextScale } from '../../../utils/feedTextScale'
import { PrayIcon } from '../../Groups/GroupIcons'

// 시간순 피드의 스캔성 — 카드가 쌓여도 "언제의 기도인지"가 한눈에 보이게
// 오늘 / 어제 / 이번 주 / M월 네 단계로만 끊는다 (더 잘게 쪼개면 헤더가 소음이 된다)
const sectionLabel = (createdAt: string, lang: string): string => {
  // kstNow()는 이미 서울 필드를 담은 캘린더 Date — kstDateKey에 다시 넣으면 9시간이 두 번 더해진다
  const today = kstNow()
  const key = kstDateKey(createdAt)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const weekAgo = new Date(today)
  weekAgo.setDate(weekAgo.getDate() - 6)

  if (key === calendarDateKey(today)) return lang === 'ko' ? '오늘' : 'Today'
  if (key === calendarDateKey(yesterday)) return lang === 'ko' ? '어제' : 'Yesterday'
  if (key >= calendarDateKey(weekAgo)) return lang === 'ko' ? '이번 주' : 'This week'
  const month = Number(key.slice(5, 7))
  return lang === 'ko'
    ? `${month}월`
    : new Date(2000, month - 1, 1).toLocaleDateString('en-US', { month: 'long' })
}

interface PrayerFeedProps {
  prayers: Prayer[]
  loading: boolean
  hasMore: boolean
  isFetchingMore: boolean
  onLoadMore: () => void
  onPrayerToggle: (prayerId: number) => void | Promise<void>
  onAnswerToggle?: (prayerId: number) => void
  onEditAnswer?: (prayerId: number) => void
  onCancelAnswer?: (prayerId: number) => void
  /** 나만 보기 기도를 전체 공개로 전환 */
  onMakePublic?: (prayerId: number) => void
  onPrayerClick: (prayerId: number, shouldOpenReplies?: boolean) => void
  /** 그룹 방 안 피드 — 카드마다 반복되는 그룹명을 숨긴다 */
  showGroupName?: boolean
  /** 시간순 피드에 날짜 구간 헤더를 붙인다 (최신순일 때만 의미 있음) */
  groupByDate?: boolean
  /** 빈 상태 문구 교체 — 목양 기도함처럼 "첫 기도를 올려보세요"가 맞지 않는 목록용 */
  emptyText?: { title: string; desc: string }
}

const PrayerFeed = ({
  prayers,
  loading,
  hasMore,
  isFetchingMore,
  onLoadMore,
  onPrayerToggle,
  onAnswerToggle,
  onEditAnswer,
  onCancelAnswer,
  onMakePublic,
  onPrayerClick,
  showGroupName = true,
  groupByDate = false,
  emptyText,
}: PrayerFeedProps) => {
  const { t, language } = useLanguage()
  const loadMoreRef = useRef<HTMLDivElement>(null)

  // 각 카드 앞에 붙일 구간 라벨 (이전 카드와 라벨이 달라질 때만)
  const labels = useMemo(() => {
    if (!groupByDate) return []
    let prev = ''
    return prayers.map((p) => {
      const label = sectionLabel(p.created_at, language)
      if (label === prev) return null
      prev = label
      return label
    })
  }, [groupByDate, prayers, language])

  // Infinite scroll observer
  useEffect(() => {
    if (!loadMoreRef.current || loading || !hasMore) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isFetchingMore) {
          onLoadMore()
        }
      },
      // 센티널이 한 픽셀이라도 보이면 출발 — 센티널 자체가 위로 길어(아래 참고) 바닥보다 한참 앞에서 걸린다
      { threshold: 0 }
    )

    observer.observe(loadMoreRef.current)
    return () => observer.disconnect()
  }, [loading, hasMore, isFetchingMore, onLoadMore])

  // PC 글씨 크기 — 카드들이 --fs 배율을 물려받는다 (common.css `[data-feed-scale]`)
  const textScale = useFeedTextScale()

  return (
    <div className="prayer-feed flex flex-col px-4 pt-3" data-feed-scale={textScale}>
      {prayers.map((prayer, i) => (
        <div key={prayer.id} className="contents">
          {labels[i] && (
            <div className="flex items-center gap-2.5 mb-3 first:mt-0 mt-1">
              <span className="text-[11.5px] font-bold tracking-[0.02em] text-gray-400 dark:text-white/40 lg:text-[length:calc(13.5px*var(--fs,1))] lg:text-gray-500 dark:lg:text-white/55">
                {labels[i]}
              </span>
              <span className="flex-1 h-px bg-gray-200/70 dark:bg-white/[0.07]" />
            </div>
          )}
          <PrayerArticle
            prayer={prayer}
            onPrayerToggle={onPrayerToggle}
            onAnswerToggle={onAnswerToggle}
            onEditAnswer={onEditAnswer}
            onCancelAnswer={onCancelAnswer}
            onMakePublic={onMakePublic}
            onPrayerClick={onPrayerClick}
            showGroupName={showGroupName}
          />
        </div>
      ))}

      {/* Loading State */}
      {loading && (
        <div className="py-8 text-center">
          <div className="inline-block w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t('loadingPrayers')}</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && prayers.length === 0 && (
        <div className="py-12 text-center">
          {/* 스토리 링과 같은 선화 기도 아이콘 — 이모지는 OS마다 그림이 달라 톤이 깨진다 */}
          <span className="inline-grid place-items-center w-20 h-20 mb-4 rounded-full text-brand" style={{ background: 'var(--brand-soft)' }}>
            <PrayIcon size={40} />
          </span>
          <p className="text-gray-500 dark:text-gray-400">{emptyText?.title ?? t('noPrayersYet')}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{emptyText?.desc ?? t('firstPrayerRequest')}</p>
        </div>
      )}

      {/* Infinite Scroll Trigger */}
      {/* 바닥 40px 이 보여야 요청하면 페이지마다 스피너를 한 번씩 본다. 센티널을 목록 끝에서 위로
          1200px(화면 한두 장) 뻗게 해 그만큼 미리 받는다. rootMargin 을 쓰지 않는 이유: 스크롤
          컨테이너가 body 인 환경에서는 대상이 body 에 먼저 잘려 여백이 먹지 않는다 */}
      {hasMore && (
        <div className="relative h-10" aria-hidden>
          <div ref={loadMoreRef} className="absolute inset-x-0 bottom-0 h-[1200px] pointer-events-none" />
        </div>
      )}

      {/* Loading More State */}
      {isFetchingMore && (
        <div className="py-4 text-center">
          <div className="inline-block w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}
    </div>
  )
}

export default PrayerFeed
