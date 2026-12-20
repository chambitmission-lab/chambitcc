import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { useProfileDetail, useMyPrayers, usePrayingFor, useMyReplies } from '../../hooks/useProfile'
import { useBluemarbleStats } from '../../hooks/useBluemarble'
import { logout } from '../../utils/auth'
import { safeStorage } from '../../utils/safeStorage'
import { PushNotificationButton } from '../../components/common/PushNotificationButton'
import ProfileHeader from './components/ProfileHeader'
import FaithInsightCard from './components/FaithInsightCard'
import WeeklyStoryHook from './components/WeeklyStoryHook'
import GrowthHook from './components/GrowthHook'
import LevelProgress from './components/LevelProgress'
import LevelUpMoment from './components/LevelUpMoment'
import AchievementBadges from './components/AchievementBadges'
import AchievementModal from './components/AchievementModal'
import ContentTabs from './components/ContentTabs'
import MyPrayersList from './components/MyPrayersList'
import PrayingForList from './components/PrayingForList'
import MyRepliesList from './components/MyRepliesList'
import MyBookmarksList from './components/MyBookmarksList'
import LoadMoreSentinel from './components/LoadMoreSentinel'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useGrowthSummary, useGrowthRecentDays } from '../../hooks/useGrowth'
import { useEquippedTitle } from '../../hooks/useTitles'
import { hasTitleBackdrop } from '../../components/titles/TitleBackdrop'
import ProfileSkeleton, { HookCardsSkeleton, ProfileRailSkeleton } from './components/ProfileSkeleton'
import ProfileWaitingQuip from './components/ProfileWaitingQuip'
import type { ProfileTab } from '../../types/profile'
import type { Achievement, GlowLevel, UserActivityData } from '../../types/achievement'
import { 
  calculateActivityPoints, 
  calculateGlowLevel, 
  getPointsToNextLevel,
  calculateAchievements,
  getNewlyUnlockedAchievements 
} from '../../utils/achievementCalculator'
import { tokenStore } from '../../utils/tokenStore'
import { syncGlowLevel } from '../../api/auth'
import { preloadRoute } from '../../utils/routePreload'
import { preloadBudget, scheduleAfterFirstScreen } from '../../utils/idlePreload'
import { readCoverHintKey, writeCoverHintKey } from './coverHint'

/** 프로필 카드 목적지 프리로드를 시작하기 전, 스크롤이 멎어 있어야 하는 시간 */
const SCROLL_QUIET_MS = 1500

const Profile = () => {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [activeTab, setActiveTab] = useState<ProfileTab>('prayers')
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null)
  const [celebrateUnlock, setCelebrateUnlock] = useState(false)
  const [levelUp, setLevelUp] = useState<GlowLevel | null>(null)
  
  // 로그인 체크
  useEffect(() => {
    const token = tokenStore.getAccess()
    if (!token) {
      navigate('/login', { replace: true })
    }
  }, [navigate])
  
  const hasToken = !!tokenStore.getAccess()
  // 인사이트·여정·주간 스토리·푸시 카드는 모바일 본문과 PC 우측 레일 두 곳에 자리가 있다.
  // CSS 로 한쪽만 숨기면 둘 다 마운트돼 첫 렌더 비용이 두 배라, 보이는 쪽만 렌더한다
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const { data, isLoading, error } = useProfileDetail()

  // 탭 목록 무한 스크롤 — detail 응답은 미리보기(5/12/8개)일 뿐이므로,
  // 활성 탭에서만 페이지 단위(20개)로 이어서 불러온다
  const myPrayersQuery = useMyPrayers(hasToken && activeTab === 'prayers')
  const prayingForQuery = usePrayingFor(hasToken && activeTab === 'praying')
  const myRepliesQuery = useMyReplies(hasToken && activeTab === 'replies')
  // 블루마블 통계도 포인트(=양 단계/레벨)에 기여하므로, 도착 전 렌더하면
  // bluemarble=0 으로 낮게 계산된 양이 먼저 떴다가 점프하는 플래시가 생긴다.
  const { data: bmStats, isLoading: bmLoading } = useBluemarbleStats(hasToken)
  // 아래 카드들이 쓰는 쿼리 — 같은 키라 요청은 하나. 여기선 "도착했는지"만 본다(ready 참고)
  // 장착 칭호는 isLoading 이 아니라 isFetching 까지 본다 — 커버 배너의 출처라서,
  // 캐시(persist 7일·stale 5분)에 남은 옛 칭호로 먼저 그리면 다른 기기에서 바꾼 뒤
  // 진입할 때 옛 배경이 한 번 뜬 다음 재조회 응답으로 바뀌어 보였다. 단건 조회라
  // detail 을 기다리는 시간 안에 끝나므로 최종 배경으로 한 번에 그려도 체감 지연이 없다.
  const { data: equipped, isFetching: equippedFetching, dataUpdatedAt: equippedUpdatedAt } =
    useEquippedTitle(hasToken)
  // 단, 기다리는 건 진입 시 한 번만 — 머무는 동안의 재조회(재연결·칭호 해금 invalidate)에
  // 본문이 스켈레톤으로 되돌아가면 안 된다. "이 마운트 이전에 받은 데이터로 재조회 중"일 때만
  // 기다린다(persist 복원분도 갱신 시각이 과거라 포함). 새 응답이 한 번 오면 그 뒤로는 막지 않는다.
  const [mountedAt] = useState(() => Date.now())
  const equippedPending = equippedFetching && equippedUpdatedAt < mountedAt
  const { isLoading: summaryLoading } = useGrowthSummary(hasToken)
  const { isLoading: recentLoading } = useGrowthRecentDays(14, hasToken)

  // 커버 배너(16:9)는 헤더 높이를 200px 넘게 바꾼다 — 칭호 응답이 왔으면 그 값,
  // 아직이면 지난 방문 때 기억해 둔 칭호 키로 스켈레톤이 같은 자리를 잡는다
  // (같은 키로 prefetch.ts 가 배너 이미지도 진입 즉시 받아 둔다 — coverHint.ts)
  const hasCover =
    equipped === undefined
      ? hasTitleBackdrop(readCoverHintKey() ?? '')
      : !!equipped && hasTitleBackdrop(equipped.key)
  useEffect(() => {
    if (equipped === undefined) return
    writeCoverHintKey(equipped ? equipped.key : '')
  }, [equipped])

  // 활동 데이터를 기반으로 업적 계산
  const activityData = useMemo<UserActivityData | null>(() => {
    if (!data) return null

    return {
      totalPrayerTime: data.stats.activity.total_prayer_time || data.stats.activity.total_count * 5, // API 데이터 또는 추정값
      totalPrayerCount: data.stats.activity.total_count,
      streakDays: data.stats.activity.streak_days,
      bibleVersesRead: data.stats.bible_reading?.verses_read || 0,
      bibleChaptersRead: data.stats.bible_reading?.chapters_read || 0,
      bibleBooksCompleted: data.stats.bible_reading?.books_completed || [],
      bibleBookChapters: data.stats.bible_reading?.books_progress || {},
      // 포인트/업적은 누적(*_total/*_earned) 기준 — 삭제·취소해도 깎이지 않는다.
      // 구버전 백엔드(필드 없음)에서는 현재 개수로 폴백 (?? 라 0도 유효값)
      repliesCount: data.stats.content.my_replies_total ?? data.stats.content.my_replies,
      prayingForCount: data.stats.content.praying_for_total ?? data.stats.content.praying_for,
      bookmarksCount: data.stats.bible_reading?.bookmarks_earned ?? data.stats.bible_reading?.bookmarks_count ?? 0,
      notesCount: data.stats.bible_reading?.notes_earned ?? data.stats.bible_reading?.notes_count ?? 0,
      favoritesCount: data.stats.bible_reading?.favorites_earned ?? data.stats.bible_reading?.favorites_count ?? 0,
      bluemarbleBestScore: bmStats?.best_score ?? 0,
      bluemarbleCorrectTotal: bmStats?.total_correct ?? 0,
      bluemarbleLapsTotal: 0, // 누적 바퀴는 stats에 추가하지 않음. 완주 횟수로 대체 가능
      bluemarbleClearCount: bmStats?.completed_games ?? 0,
    }
  }, [data, bmStats])
  
  // 포인트 및 레벨 계산
  const activityPoints = useMemo(() => {
    if (!activityData) return 0
    return calculateActivityPoints(activityData)
  }, [activityData])
  
  const glowLevel = useMemo(() => {
    return calculateGlowLevel(activityPoints)
  }, [activityPoints])
  
  const pointsToNext = useMemo(() => {
    return getPointsToNextLevel(activityPoints)
  }, [activityPoints])
  
  // 업적 계산
  const achievements = useMemo(() => {
    if (!activityData) return []
    return calculateAchievements(activityData)
  }, [activityData])
  
  // 새로 해금된 업적 확인
  // 주의: activityData는 프로필(data) + 블루마블(bmStats) 두 쿼리로 단계적으로 만들어진다.
  // 둘 중 하나만 도착한 상태에서 감지가 돌면, 아직 안 온 데이터 기준 업적이 빠진 채로
  // localStorage('unlocked_achievements')를 덮어쓴 뒤 → 나머지 데이터 도착 시 "새 해금"으로
  // 오판되어 매 방문마다 모달이 뜬다. 따라서 데이터가 완전히 로드된 뒤에만 감지한다.
  useEffect(() => {
    if (isLoading || (hasToken && bmLoading)) return
    if (achievements.length > 0) {
      const newlyUnlocked = getNewlyUnlockedAchievements(achievements)
      if (newlyUnlocked.length > 0) {
        setCelebrateUnlock(true)
        setSelectedAchievement(newlyUnlocked[0])
      }
    }
  }, [achievements, isLoading, bmLoading, hasToken])

  // 레벨업 감지 — 마지막으로 본 레벨을 localStorage 에 기억해 두고, 그보다
  // 오르면 축하 모먼트를 띄운다. 업적 감지와 같은 이유로 데이터가 전부
  // 도착한 뒤에만 판정한다(부분 데이터로 낮게 계산된 레벨을 기준으로 저장하면
  // 다음 방문마다 가짜 레벨업이 뜬다). 첫 방문(저장값 없음)은 기록만 한다.
  useEffect(() => {
    if (isLoading || (hasToken && bmLoading) || !data) return
    const KEY = 'glow_level_seen'
    const stored = safeStorage.get(KEY)
    if (stored === null) {
      safeStorage.set(KEY, String(glowLevel.level))
      return
    }
    const prev = Number(stored)
    if (glowLevel.level > prev) {
      setLevelUp(glowLevel)
    }
    if (glowLevel.level !== prev) {
      safeStorage.set(KEY, String(glowLevel.level))
    }
  }, [isLoading, bmLoading, hasToken, data, glowLevel])

  // 등불 레벨을 서버에 맞춘다 — 남의 피드·댓글에서 내 사진 둘레 후광 색이 된다.
  // 레벨업 판정과 같은 이유로 데이터가 다 온 뒤에만, 마지막으로 보낸 값과 다를 때만 보낸다.
  // 실패하면 기록하지 않아 다음 방문에 다시 보낸다(꾸밈 값이라 조용히 넘어간다).
  useEffect(() => {
    if (!hasToken || isLoading || bmLoading || !data) return
    const KEY = 'glow_level_synced'
    const level = glowLevel.level
    if (safeStorage.get(KEY) === String(level)) return
    syncGlowLevel(level)
      .then(() => safeStorage.set(KEY, String(level)))
      .catch(() => {})
  }, [isLoading, bmLoading, hasToken, data, glowLevel])

  const hasData = !!data
  // 프로필 카드들의 목적지(여정·칭호 도감·주간 스토리)를 유휴 시간에 미리 받아 둔다 — 청크 + 첫 데이터
  // (캐시가 없을 때만). 안 그러면 카드를 누른 뒤에야 청크 → API 가 직렬로 내려온다. 순차로 받아 몰아치지 않는다.
  // 스크롤이 SCROLL_QUIET_MS 동안 멎은 뒤에만 시작한다 — 청크가 도착하면 그 CSS 가 문서에 붙으며
  // 전체 스타일 재계산이 도는데(:root 변수를 가진 파일도 있다), 스크롤 도중이면 화면이 덜컥 끊긴다.
  useEffect(() => {
    if (!hasData || preloadBudget() !== 'full') return
    let cancelIdle: (() => void) | undefined
    let quietTimer = 0
    const start = () => {
      window.removeEventListener('scroll', arm)
      cancelIdle = scheduleAfterFirstScreen(
        () => void (async () => {
          for (const path of ['/growth', '/garden', '/weekly-story']) await preloadRoute(path)
        })(),
        { settleMs: 0 },
      )
    }
    const arm = () => {
      window.clearTimeout(quietTimer)
      quietTimer = window.setTimeout(start, SCROLL_QUIET_MS)
    }
    window.addEventListener('scroll', arm, { passive: true })
    arm()
    return () => {
      window.removeEventListener('scroll', arm)
      window.clearTimeout(quietTimer)
      cancelIdle?.()
    }
  }, [hasData])

  const handleLogout = async () => {
    await logout() // 푸시 구독 해제 + 토큰 제거 + React Query 캐시 정리(메모리·저장 모두)
    navigate('/', { replace: true }) // 토큰이 지워진 뒤이므로 HomeGate가 랜딩을 그린다
  }

  const handlePrayerClick = (prayerId: number) => {
    navigate('/', { state: { openPrayerId: prayerId } })
  }
  
  const handleAchievementClick = (achievement: Achievement) => {
    setCelebrateUnlock(false) // 이미 해금된 배지를 다시 볼 때는 폭죽 없이
    setSelectedAchievement(achievement)
  }

  const handleCloseAchievementModal = () => {
    setSelectedAchievement(null)
  }

  // 캐시가 있으면 재조회 실패여도 그대로 보여준다 (오프라인·일시 오류)
  if (error && !data) {
    return (
      <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-background-dark flex items-center justify-center p-4 page-stage">
        <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark p-8 rounded-2xl text-center">
          <p className="text-red-500 mb-4">{t('profileCannotLoad')}</p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2 brand-gradient font-bold rounded-full shadow-[0_2px_10px_var(--brand-glow)] hover:scale-105 transition-all"
          >
            {t('profileBackHome')}
          </button>
        </div>
      </div>
    )
  }

  // 본문은 detail + 블루마블 통계가 모두 있어야 그린다(레벨 점프 플래시 방지).
  // 그 전에도 전체 스피너로 막지 않고 셸(상단 바)+같은 자리의 스켈레톤을 즉시 그린다 —
  // persist 복원 중(isLoading=false·data 없음)에도 에러 화면 대신 스켈레톤이 뜬다.
  //
  // 카드 데이터 중 장착 칭호만 같이 기다린다 — 커버 배너(16:9, +200px)의 출처라 따로 두면 본문이
  // 뜬 뒤 끼어들며 아래를 밀어낸다. 재조회(isFetching)까지 기다리는 건 옛 배너가 먼저 뜨지 않게(위 참고).
  //
  // 여정 요약·최근 14일은 게이트에서 뺐다(2026-10-18) — 인사이트·여정·주간 카드 3장만 채우는 데이터인데
  // 백엔드 캐시(5분)가 지나면 콜드(타임라인 헬퍼 11개 직렬 쿼리)라 5개 요청 중 가장 느린 축이었고,
  // 본문 전체가 그 하나를 기다렸다. 카드 3장 자리는 같은 높이의 HookCardsSkeleton 이 지키다가
  // 도착하면 교체하므로 아래(업적·수첩)는 밀리지 않는다. isLoading 기준이라 실패하면 그 카드만 빠진다.
  const hooksLoading = hasToken && (summaryLoading || recentLoading)
  const ready = !!data && !isLoading && !(hasToken && bmLoading) && !(hasToken && equippedPending)

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-background-dark text-gray-900 dark:text-gray-100 page-stage">
      {/* lg+: 좁은 셸을 풀고 본문(정체성·온도·업적·콘텐츠) + 우측 레일(진입 카드·설정) 2단 */}
      <div className="lg:max-w-[1240px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-5 lg:pt-3 lg:pb-12">
      <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark min-h-screen lg:max-w-none lg:mx-0 lg:flex-1 lg:min-w-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-hidden lg:min-h-0">
        {/* 헤더 */}
        <div className="sticky top-14 lg:static z-20 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-sm border-b border-border-light dark:border-border-dark px-4 py-3 flex items-center justify-between">
          <button
            className="flex items-center gap-2 text-gray-600 dark:text-white/70 hover:text-brand transition-colors"
            onClick={() => navigate('/')}
          >
            <span className="material-icons-outlined">arrow_back</span>
            <span className="text-sm font-semibold">{t('profileBack')}</span>
          </button>
          <h1 className="text-base font-bold text-ink-strong tracking-[-0.015em]">{t('profileTitle')}</h1>
          <button
            className="flex items-center gap-1 text-sm font-semibold text-brand hover:text-brand-dim transition-colors"
            onClick={handleLogout}
          >
            <span className="material-icons-outlined text-lg">logout</span>
            <span>{t('logout')}</span>
          </button>
        </div>

        {/* 첫 진입(콜드) 대기 — 스켈레톤 위에 성경 속 기다림 한 줄 유머 쪽지. 캐시 복원이면 드러나기 전에 끝난다 */}
        {!ready || !data ? (
          <div className="relative">
            <ProfileSkeleton isDesktop={isDesktop} withCover={hasCover} />
            <ProfileWaitingQuip />
          </div>
        ) : (() => {
        const { stats, my_prayers, praying_for, my_replies } = data
        return (<>
        {/* ① 아이덴티티 — 이름·칭호·단계, 조용하게 */}
        <ProfileHeader
          username={stats.username}
          fullName={stats.full_name}
          avatarUrl={stats.avatar_url ?? null}
          glowLevel={glowLevel}
          churchTitle={stats.church_title ?? null}
        />

        {/* ② 신앙의 온도 — 레벨·포인트·활동 스탯을 한 카드로 */}
        <LevelProgress
          currentLevel={glowLevel}
          currentPoints={activityPoints}
          pointsToNext={pointsToNext}
          thisWeekCount={stats.activity.this_week_count}
          totalCount={stats.activity.total_count}
          streakDays={stats.activity.streak_days}
          bibleCompletions={stats.bible_reading?.bible_completions ?? 0}
        />

        {/* ③④ 인사이트·여정·주간 스토리 — lg에선 우측 레일이 대신한다.
            여정 요약·최근 14일이 아직이면 같은 높이 스켈레톤이 자리를 지킨다(본문 게이트 밖) */}
        {!isDesktop && (hooksLoading ? <HookCardsSkeleton /> : (
          <div>
            <FaithInsightCard />
            <GrowthHook />
            <WeeklyStoryHook thisWeekCount={stats.activity.this_week_count} />
          </div>
        ))}

        {/* ⑤ 업적 — 대표 배지 행 + 펼쳐보기 */}
        <AchievementBadges
          achievements={achievements}
          onAchievementClick={handleAchievementClick}
        />

        {/* 푸시 알림 설정 — lg에선 우측 레일이 대신한다 */}
        {!isDesktop && (
        <div className="px-4 py-3">
          <div className="pd-card px-[22px] py-5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="pd-title mb-1">
                  {t('pushCardTitle')}
                </h3>
                <p className="pd-text-muted m-0 text-[12.5px]">
                  {t('pushCardSubtitle')}
                </p>
              </div>
              <PushNotificationButton />
            </div>
          </div>
        </div>
        )}

        {/* 기도 수첩 — 책상(.prayer-desk) 위에 머리말 탭과 낱장 목록을 펼친다 (PrayerNotebook.css) */}
        <div className="px-4 pt-2 pb-4">
        <section className="prayer-desk">
        <ContentTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          counts={{
            prayers: stats.content.my_prayers,
            praying: stats.content.praying_for,
            replies: stats.content.my_replies,
            notes: stats.bible_reading?.bookmarks_count || 0,
          }}
        />

        {/* 콘텐츠 영역 — 첫 페이지 도착 전에는 detail의 미리보기 목록으로 채워
            탭 전환 시 빈 화면/스피너 플래시를 막는다 */}
        <div>
          {activeTab === 'prayers' && (
            <>
              <MyPrayersList
                prayers={myPrayersQuery.data?.pages.flat() ?? my_prayers}
                onPrayerClick={handlePrayerClick}
              />
              <LoadMoreSentinel
                hasNextPage={myPrayersQuery.hasNextPage}
                isFetchingNextPage={myPrayersQuery.isFetchingNextPage}
                fetchNextPage={myPrayersQuery.fetchNextPage}
              />
            </>
          )}
          {activeTab === 'praying' && (
            <>
              <PrayingForList
                prayers={prayingForQuery.data?.pages.flat() ?? praying_for}
                onPrayerClick={handlePrayerClick}
              />
              <LoadMoreSentinel
                hasNextPage={prayingForQuery.hasNextPage}
                isFetchingNextPage={prayingForQuery.isFetchingNextPage}
                fetchNextPage={prayingForQuery.fetchNextPage}
              />
            </>
          )}
          {activeTab === 'replies' && (
            <>
              <MyRepliesList
                replies={myRepliesQuery.data?.pages.flat() ?? my_replies}
                onReplyClick={handlePrayerClick}
              />
              <LoadMoreSentinel
                hasNextPage={myRepliesQuery.hasNextPage}
                isFetchingNextPage={myRepliesQuery.isFetchingNextPage}
                fetchNextPage={myRepliesQuery.fetchNextPage}
              />
            </>
          )}
          {activeTab === 'notes' && <MyBookmarksList />}
        </div>
        </section>
        </div>
        </>)
        })()}

        {/* 레벨업 축하 모먼트 */}
        {levelUp && (
          <LevelUpMoment
            level={levelUp}
            pointsToNext={pointsToNext?.needed ?? null}
            onClose={() => setLevelUp(null)}
          />
        )}

        {/* 업적 모달 */}
        <AchievementModal
          achievement={selectedAchievement}
          achievements={achievements}
          celebrate={celebrateUnlock}
          onSelect={handleAchievementClick}
          onClose={handleCloseAchievementModal}
        />
      </div>

      {/* 우측 위젯 레일 (lg+) — 정체성·콘텐츠는 본문에 두고, 진입 카드와 설정을 옆에 고정.
          레일이 화면보다 길어질 수 있어 홈 사이드바와 같은 자체 스크롤을 준다 */}
      {isDesktop && (
      <aside className="lg:w-[312px] lg:shrink-0 lg:sticky lg:top-14 lg:-mt-3 lg:self-start lg:max-h-[calc((100dvh-64px)/var(--az,1))] lg:overflow-y-auto scrollbar-hide">
        {/* 카드들은 자체 px-4 여백을 갖고 있어 레일 안에서도 같은 거터를 그대로 쓴다
            (음수 마진으로 상쇄하면 overflow-y-auto 컨테이너에 가로 스크롤이 생긴다).
            세로는 첫 카드의 py-3(12px)만큼 레일을 끌어올려(-mt-3, sticky top-14) 본문 카드와 윗선을 맞춘다 */}
        {/* 레일은 여정 요약·최근 14일까지 기다린다 — 본문과 달리 레일 전체가 카드 3장이라 따로 둘 자리가 없다 */}
        {!ready || !data || hooksLoading ? <ProfileRailSkeleton /> : (
        <div>
          <FaithInsightCard />
          <GrowthHook />
          <WeeklyStoryHook thisWeekCount={data.stats.activity.this_week_count} />

          <div className="px-4 py-3">
            <div className="pd-card px-[22px] py-5">
              <div>
                <h3 className="pd-title mb-1">
                  {t('pushCardTitle')}
                </h3>
                <p className="pd-text-muted m-0 mb-3 text-[12.5px]">
                  {t('pushCardSubtitle')}
                </p>
                <PushNotificationButton />
              </div>
            </div>
          </div>
        </div>
        )}
      </aside>
      )}
      </div>
    </div>
  )
}

export default Profile
