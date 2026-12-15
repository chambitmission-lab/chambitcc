// 그룹 기도 탭 — 홈으로 튕기지 않고 방 안에서 바로 기도 피드를 보고 쓴다
// '은혜의 기록' 토글로 응답된 기도만 모아 그룹의 응답 역사를 돌아볼 수 있다
// 2026-12-15 한 문장 무대 개편: 홈 공용 카드(PrayerFeed) 대신 기도방 전용 줄(GroupPrayerRow) —
// 왼쪽 큰 숫자 = 함께 기도한 사람 수. 상세·댓글·응답 기록/수정/취소는 그대로 잇는다.
import { useState, useCallback, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import PrayerDetail from '../../Home/components/PrayerDetail'
import PrayerComposer from '../../Home/components/PrayerComposer'
import AnswerModal from '../../../components/prayer/AnswerModal'
import { PenLineIcon } from '../../../components/icons/ActionIcons'
import { usePrayersInfinite } from '../../../hooks/usePrayersQuery'
import { useAuth } from '../../../hooks/useAuth'
import { showToast } from '../../../utils/toast'
import type { SortType, Prayer } from '../../../types/prayer'
import { confirmDialog } from '../../../utils/confirmDialog'
import { GroupPrayerRow, Stage } from './GroupRoomUi'
import { prayerToastFeedback } from '../../../components/prayer/prayerFeedback'

interface GroupPrayerTabProps {
  groupId: number
  /** 방 전체 기도·응답 수(그룹 요약값) — 첫머리 문장용 */
  prayerCount?: number
  answeredCount?: number
  /** 오늘 아직 기도 안 했을 때만 — 중보 모드 입구 */
  onStartIntercession?: () => void
}

const GroupPrayerTab = ({ groupId, prayerCount, answeredCount, onStartIntercession }: GroupPrayerTabProps) => {
  const { requireAuth } = useAuth()
  const [sort, setSort] = useState<SortType>('latest')
  // 은혜의 기록 — 응답된 기도만 모아 보는 모드
  const [graceMode, setGraceMode] = useState(false)
  const [showComposer, setShowComposer] = useState(false)
  const [selectedPrayerId, setSelectedPrayerId] = useState<number | null>(null)
  const [openReplies, setOpenReplies] = useState(false)
  const [showAnswerModal, setShowAnswerModal] = useState(false)
  const [selectedPrayerForAnswer, setSelectedPrayerForAnswer] = useState<Prayer | null>(null)

  const prayerHook = usePrayersInfinite(sort, groupId, 'all', graceMode ? true : undefined, prayerToastFeedback)
  // 핸들러 안정화 — prayerHook은 매 렌더 새 객체라 useCallback deps에 못 넣는다.
  // 핸들러는 이벤트 시점에만 읽으므로 effect에서 갱신해도 최신값이 보장된다
  const prayerHookRef = useRef(prayerHook)
  useEffect(() => {
    prayerHookRef.current = prayerHook
  })

  const handlePrayerToggle = useCallback(async (prayerId: number) => {
    try {
      await prayerHookRef.current.handlePrayerToggle(prayerId)
    } catch (error) {
      showToast(error instanceof Error ? error.message : '함께 기도에 실패했어요', 'error')
    }
  }, [])

  const handlePrayerClick = useCallback((prayerId: number, shouldOpenReplies = false) => {
    setSelectedPrayerId(prayerId)
    setOpenReplies(shouldOpenReplies)
  }, [])

  const openAnswerModal = useCallback((prayerId: number) => {
    const prayer = prayerHookRef.current.prayers.find((p) => p.id === prayerId)
    if (prayer) {
      setSelectedPrayerForAnswer(prayer)
      setShowAnswerModal(true)
    }
  }, [])

  const handleCancelAnswer = useCallback(async (prayerId: number) => {
    const ok = await confirmDialog({
      title: '응답 등록 취소',
      message: '응답 등록을 취소하시겠습니까?',
      description: '등록한 간증이 함께 삭제됩니다.',
      confirmText: '취소하기',
      cancelText: '닫기',
      icon: 'undo',
    })
    if (!ok) return
    try {
      await prayerHookRef.current.cancelPrayerAnswer(prayerId)
    } catch {
      /* 토스트는 mutation onError에서 처리 */
    }
  }, [])

  const handleAnswerSubmit = async (testimony: string) => {
    if (!selectedPrayerForAnswer) return
    try {
      if (selectedPrayerForAnswer.is_answered) {
        await prayerHook.updatePrayerAnswer(selectedPrayerForAnswer.id, testimony)
      } else {
        await prayerHook.answerPrayer(selectedPrayerForAnswer.id, testimony)
      }
      setShowAnswerModal(false)
      setSelectedPrayerForAnswer(null)
    } catch {
      /* 토스트는 mutation onError에서 처리 */
    }
  }

  const openComposer = () => requireAuth(() => setShowComposer(true))

  // 방 홈 레일의 "기도 제목 작성하기"(?tab=prayers&compose=1)로 들어오면 컴포저를 바로 열고
  // 파라미터는 지워서 새로고침·뒤로가기에 다시 열리지 않게 한다
  const [searchParams, setSearchParams] = useSearchParams()
  const composeParam = searchParams.get('compose')
  useEffect(() => {
    if (composeParam !== '1') return
    const next = new URLSearchParams(searchParams)
    next.delete('compose')
    setSearchParams(next, { replace: true })
    requireAuth(() => setShowComposer(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [composeParam])

  // 피드가 아직 얕을 때(1~2개)만 꼬리 초대 — 카드가 쌓이면 사라진다
  const showTailInvite =
    !graceMode &&
    !prayerHook.loading &&
    prayerHook.prayers.length > 0 &&
    prayerHook.prayers.length < 3 &&
    !prayerHook.hasMore

  const total = prayerCount ?? 0
  const answered = answeredCount ?? 0
  const loadMoreRef = useRef<HTMLDivElement>(null)
  const { hasMore, isFetchingMore, loadMore, loading } = prayerHook
  useEffect(() => {
    const el = loadMoreRef.current
    if (!el || loading || !hasMore) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !isFetchingMore) loadMore()
      },
      { threshold: 0.1 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [loading, hasMore, isFetchingMore, loadMore])

  return (
    <div>
      {/* ── 첫머리 문장 — 방 전체 기도 수·응답 수(그룹 요약값) ── */}
      <Stage
        kicker="우리 방의 기도"
        lines={
          total === 0
            ? ['첫 기도제목을', '나눠 주세요']
            : answered > 0
              ? [
                  <>
                    기도제목 <em className="tabular-nums">{total}개</em>,
                  </>,
                  <>
                    그중 <em className="tabular-nums">{answered}개</em>가
                  </>,
                  '응답됐어요',
                ]
              : [
                  <>
                    기도제목 <em className="tabular-nums">{total}개</em>를
                  </>,
                  '함께',
                  '품고 있어요',
                ]
        }
      >
        <button type="button" onClick={openComposer} className="gr-compose">
          <PenLineIcon size={20} className="shrink-0 text-brand" />
          <span className="truncate">어떤 기도가 필요하세요?</span>
          <span className="gr-cta-arrow" aria-hidden="true">
            →
          </span>
        </button>
        {/* 오늘 아직 기도하지 않았다면 — 중보 모드 입구 한 줄 */}
        {onStartIntercession && (
          <button type="button" onClick={onStartIntercession} className="gr-quiet">
            오늘의 중보 — 기도제목을 한 장씩 넘기며 기도해요 →
          </button>
        )}
      </Stage>

      {/* ── 보기 방식·정렬 — 큰 글자 두 개 + 조용한 정렬 토글 ── */}
      <section className="gr-sec gr-sec-tight">
        <div className="gr-filter" role="tablist" aria-label="기도 보기 방식">
          <button
            type="button"
            role="tab"
            aria-selected={!graceMode}
            className={!graceMode ? 'is-on' : ''}
            onClick={() => setGraceMode(false)}
          >
            전체{total > 0 && <sup className="tabular-nums">{total}</sup>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={graceMode}
            className={graceMode ? 'is-on' : ''}
            onClick={() => setGraceMode(true)}
          >
            은혜의 기록{answered > 0 && <sup className="tabular-nums">{answered}</sup>}
          </button>
          <button
            type="button"
            className="gr-sort"
            onClick={() => setSort((s) => (s === 'latest' ? 'popular' : 'latest'))}
            aria-label={`정렬: ${sort === 'latest' ? '최신순' : '함께 많이 기도한 순'} (누르면 바뀜)`}
          >
            {sort === 'latest' ? '최신순' : '함께 많이 기도한 순'} ↕
          </button>
        </div>
        {graceMode && <p className="gr-note">응답으로 마무리된 기도만 모아 봤어요</p>}

        {prayerHook.loading && prayerHook.prayers.length === 0 ? (
          <span className="gr-spinner" />
        ) : prayerHook.prayers.length === 0 ? (
          <div className="gr-empty">
            <p>{graceMode ? '아직 응답 기록이 없어요' : '아직 올라온 기도제목이 없어요'}</p>
            <p className="gr-note">
              {graceMode
                ? '기도가 응답되면 이곳에 은혜의 기록이 쌓여요'
                : '첫 기도제목을 나누면 멤버들이 함께 기도할 수 있어요'}
            </p>
          </div>
        ) : (
          <ol key={`${graceMode}-${sort}`} className="gr-plist">
            {prayerHook.prayers.map((p) => (
              <GroupPrayerRow
                key={p.id}
                prayer={p}
                onToggle={handlePrayerToggle}
                onOpen={handlePrayerClick}
                onAnswer={openAnswerModal}
                onEditAnswer={openAnswerModal}
                onCancelAnswer={handleCancelAnswer}
              />
            ))}
          </ol>
        )}
        {prayerHook.hasMore && <div ref={loadMoreRef} className="h-10" />}
        {prayerHook.isFetchingMore && <span className="gr-spinner" />}

        {/* 카드 한두 개뿐일 때 — 그냥 비워두지 않고 다음 행동으로 잇는다 */}
        {showTailInvite && (
          <p className="gr-note pt-2">
            이 방의 기도는 아직 {prayerHook.prayers.length}개예요.{' '}
            <button type="button" className="gr-link" onClick={openComposer}>
              내 기도제목도 나누기 →
            </button>
          </p>
        )}
      </section>

      {showComposer && (
        <PrayerComposer
          sort={sort}
          groupId={groupId}
          filter="all"
          isAnswered={graceMode ? true : undefined}
          onClose={() => setShowComposer(false)}
          onSuccess={() => {
            /* Optimistic update가 캐시를 갱신한다 */
          }}
        />
      )}

      {selectedPrayerId && (
        <PrayerDetail
          prayerId={selectedPrayerId}
          initialData={prayerHook.prayers.find((p) => p.id === selectedPrayerId)}
          initialOpenReplies={openReplies}
          onClose={() => {
            setSelectedPrayerId(null)
            setOpenReplies(false)
          }}
        />
      )}

      <AnswerModal
        isOpen={showAnswerModal}
        onClose={() => {
          setShowAnswerModal(false)
          setSelectedPrayerForAnswer(null)
        }}
        onSubmit={handleAnswerSubmit}
        prayerTitle={selectedPrayerForAnswer?.title || selectedPrayerForAnswer?.content?.slice(0, 30) || ''}
        initialTestimony={selectedPrayerForAnswer?.testimony}
        isSubmitting={prayerHook.isAnswering}
      />
    </div>
  )
}

export default GroupPrayerTab
