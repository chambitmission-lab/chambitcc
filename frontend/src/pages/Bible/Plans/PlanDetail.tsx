// 읽기 플랜 상세 (/bible/plans/:planId)
// '지금 재생 중' — 하루 = 한 곡, 막·책 = 앨범(수채화 커버), 가사 = 오늘의 길잡이 (화면은 detail/PlanPlayer).
// 여기는 데이터·변경(구독 · 완료 토글+confetti · AI 묵상 · 본문 읽기 · 관리 메뉴)만 쥔다.
import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import confetti from 'canvas-confetti'
import {
  useBiblePlan,
  useCompleteDay,
  useDeletePersonalPlan,
  useRestartPlan,
  useSubscribePlan,
  useUncompleteDay,
  useUnsubscribePlan,
  useUpdatePersonalPlan,
} from '../../../hooks/useBiblePlan'
import { usePlanReflections } from '../../../hooks/usePlanReflections'
import type { PlanDay } from '../../../types/biblePlan'
import { isAuthenticated } from '../../../utils/auth'
import { showToast, toastFeedback } from '../../../utils/toast'
import { accentGradient } from './planVisuals'
import ReflectionSheet from './components/ReflectionSheet'
import ReflectionEditModal from './components/ReflectionEditModal'
import PlanParticipants from './components/PlanParticipants'
import { confirmDialog } from '../../../utils/confirmDialog'
import { CloudOffIcon } from './PlanIcons'
import { can } from '../../../utils/access'
import { RenameSheet, Shell } from './detail/PlanDetailBits'
import PlanPlayer from './detail/PlanPlayer'
import { focusDayNumber } from './detail/planAlbums'

// 나만의 플랜 초대 링크 — HashRouter 라 #/ 경로, JoinPlan(/bible/plans/join/:code)으로 떨어진다
const inviteUrl = (code: string) =>
  `${window.location.origin}${window.location.pathname}#/bible/plans/join/${code}`

const PlanDetail = () => {
  const navigate = useNavigate()
  const { planId } = useParams<{ planId: string }>()
  const id = Number(planId)

  const { data: plan, isLoading, refetch, isFetching } = useBiblePlan(id)
  const subscribe = useSubscribePlan()
  const unsubscribe = useUnsubscribePlan()
  const restart = useRestartPlan()
  const completeDay = useCompleteDay()
  const uncompleteDay = useUncompleteDay()
  const updatePersonal = useUpdatePersonalPlan()
  const deletePersonal = useDeletePersonalPlan()
  const [renameOpen, setRenameOpen] = useState(false)

  const {
    reflections,
    openReflection,
    editingDay,
    setEditingDay,
    regeneratingDay,
    toggleReflection,
    regenerateReflection,
    saveReflection,
  } = usePlanReflections(id, {
    regenerate: toastFeedback({ success: 'AI 묵상을 새로 생성했어요', error: '다시 생성에 실패했습니다' }),
    save: toastFeedback({ success: '묵상을 수정했어요' }),
  })
  const [menuOpen, setMenuOpen] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)
  // 지금 '재생 중'인 일차 — 고르기 전에는 이어 읽을 곳(미구독은 1일차)을 따라간다.
  // 완료를 누른 날은 고정해 두어, 체크하자마자 다음 날로 넘어가 버리지 않게 한다
  const [picked, setPicked] = useState<number | null>(null)
  const selectDay = useCallback((n: number) => setPicked(n), [])
  const admin = can('plans:manage')

  const grad = accentGradient(plan?.accent)
  const progress = plan?.progress
  const subscribed = !!progress?.subscribed
  // 개인 플랜(나만의 플랜) — AI 묵상 없음, 참여자 섹션·초대 링크·소유자 메뉴가 달라진다
  const personal = !!plan?.is_personal
  const owner = !!plan?.is_owner

  const fireConfetti = () => {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.7 },
      colors: ['#3182f6', '#60a5fa', '#38bdf8', '#93c5fd'],
    })
  }

  const handleSubscribe = async () => {
    if (!isAuthenticated()) {
      showToast('로그인이 필요합니다', 'error')
      navigate('/login')
      return
    }
    try {
      await subscribe.mutateAsync({ planId: id })
      setPicked(null)
      showToast('플랜을 시작했어요! 오늘 분량부터 읽어볼까요?', 'success')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '오류가 발생했습니다', 'error')
    }
  }

  const handleToggleDay = async (day: PlanDay) => {
    if (!isAuthenticated()) {
      showToast('로그인이 필요합니다', 'error')
      navigate('/login')
      return
    }
    setPicked(day.day_number)
    try {
      if (day.completed) {
        // 큰 ✓ 하나로 켜고 끄니 실수로 끄지 않게 한 번 묻는다
        if (
          !(await confirmDialog({
            title: '읽음 표시 지우기',
            message: `${day.day_number}일차 읽음 표시를 지울까요?`,
            confirmText: '지우기',
            tone: 'warning',
            icon: 'undo',
          }))
        )
          return
        await uncompleteDay.mutateAsync({ planId: id, dayNumber: day.day_number })
      } else {
        await completeDay.mutateAsync({ planId: id, dayNumber: day.day_number })
        fireConfetti()
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : '오류가 발생했습니다', 'error')
    }
  }

  const handleRead = (day: PlanDay) => {
    const first = day.passages[0]
    if (first) {
      // 플랜/일차 정보를 함께 넘겨, 본문을 다 읽으면 해당 일차가 자동 완료되도록 한다.
      navigate(
        `/bible/${first.book_number}/${first.chapter_start}?plan=${id}&day=${day.day_number}`,
      )
    }
  }

  const handleUnsubscribe = async () => {
    if (
      !(await confirmDialog({
        title: '플랜 그만두기',
        message: '이 플랜을 그만두시겠어요?',
        description: '지금까지의 진행 기록이 사라집니다.',
        confirmText: '그만두기',
        icon: 'logout',
      }))
    )
      return
    try {
      await unsubscribe.mutateAsync(id)
      showToast('플랜을 그만뒀어요', 'success')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '오류가 발생했습니다', 'error')
    }
  }

  const handleRestart = async () => {
    if (
      !(await confirmDialog({
        title: '처음부터 다시 시작',
        message: '처음부터 다시 시작할까요?',
        description: '지금까지의 진행 기록이 초기화됩니다.',
        confirmText: '다시 시작',
        tone: 'warning',
        icon: 'restart_alt',
      }))
    )
      return
    try {
      await restart.mutateAsync(id)
      setPicked(null)
      showToast('처음부터 다시 시작해요!', 'success')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '오류가 발생했습니다', 'error')
    }
  }

  const handleDeletePersonal = async () => {
    if (
      !(await confirmDialog({
        title: '플랜 삭제',
        message: '이 플랜을 삭제할까요?',
        description: '함께 읽던 사람들의 진행 기록도 모두 사라져요. 삭제 후 새 플랜을 만들 수 있어요.',
        confirmText: '삭제',
        tone: 'warning',
        icon: 'delete',
      }))
    )
      return
    try {
      await deletePersonal.mutateAsync(id)
      showToast('플랜을 삭제했어요', 'success')
      navigate('/bible/plans', { replace: true })
    } catch (e) {
      showToast(e instanceof Error ? e.message : '오류가 발생했습니다', 'error')
    }
  }

  const handleShare = async () => {
    if (!plan) return
    // 개인 플랜은 상세 URL 이 남에게 열리지 않으므로 초대 링크(코드)를 공유한다
    const url = personal && plan.invite_code ? inviteUrl(plan.invite_code) : window.location.href
    const text =
      personal && plan.invite_code
        ? `📖 '${plan.title}' 성경 읽기에 초대해요!\n${plan.total_days}일 동안 각자 속도로 읽고 서로 진행률을 나눠요.\n\n${url}\n\n앱에서는 [읽기 플랜 → 초대 코드로 함께하기]에 코드 ${plan.invite_code} 를 입력해도 돼요.`
        : `${plan.title} — ${plan.subtitle || `${plan.total_days}일 성경 읽기 플랜`}`
    if (navigator.share) {
      try {
        // 초대 문구는 주소가 text 안에 이미 있다 — url·title 을 같이 넘기면 카톡이 제목과 주소를 한 번 더 붙인다
        await navigator.share(text.includes(url) ? { text } : { text, url })
      } catch {
        // 사용자가 공유 시트를 닫은 경우 — 무시
      }
      return
    }
    try {
      await navigator.clipboard.writeText(personal && plan.invite_code ? text : url)
      setShareCopied(true)
      window.setTimeout(() => setShareCopied(false), 1600)
      showToast(personal ? '초대 링크를 복사했어요. 단톡방에 붙여넣어 주세요' : '링크를 복사했어요', 'success')
    } catch {
      showToast(
        personal && plan.invite_code ? `복사에 실패했어요. 초대 코드: ${plan.invite_code}` : '복사에 실패했어요',
        'error',
      )
    }
  }

  if (isLoading) {
    return (
      <Shell onBack={() => navigate('/bible/plans')} title="읽기 플랜">
        <div className="px-4 pt-4 space-y-3">
          <div className="h-32 rounded-3xl bg-gray-100/70 dark:bg-white/[0.04] animate-pulse" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-gray-100/70 dark:bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      </Shell>
    )
  }

  // 에러여도 캐시된 plan 이 있으면 그대로 렌더 — 일시적 실패가 화면을 가리지 않게
  if (!plan) {
    return (
      <Shell onBack={() => navigate('/bible/plans')} title="읽기 플랜">
        <div className="text-center py-16 px-6">
          <span className="mx-auto mb-3 block w-fit text-gray-300 dark:text-white/25">
            <CloudOffIcon size={38} />
          </span>
          <p className="text-[13px] text-gray-500 dark:text-white/55">
            플랜을 불러오지 못했습니다
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="mt-5 px-5 py-2.5 rounded-full bg-brand text-white text-[13px] font-bold tracking-[-0.01em] shadow-[0_4px_14px_-4px_var(--brand-glow)] transition-all duration-150 active:scale-95 disabled:opacity-60"
          >
            {isFetching ? '불러오는 중…' : '다시 시도'}
          </button>
        </div>
      </Shell>
    )
  }

  // 다시 시작/그만두기 — 파괴적·부정적 액션이라 메인 CTA 옆이 아닌 헤더 ⋮ 메뉴로 격리
  const planMenu = subscribed ? (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="플랜 관리"
        aria-expanded={menuOpen}
        className="pp-icon-btn"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="5" r="1.9" />
          <circle cx="12" cy="12" r="1.9" />
          <circle cx="12" cy="19" r="1.9" />
        </svg>
      </button>
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
          <div className="pp-menu">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false)
                handleRestart()
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
              </svg>
              처음부터 다시 시작
            </button>
            {owner && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  setRenameOpen(true)
                }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
                이름 바꾸기
              </button>
            )}
            {owner ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  handleDeletePersonal()
                }}
                className="is-danger"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                플랜 삭제
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  handleUnsubscribe()
                }}
                className="is-danger"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                  <line x1="12" y1="2" x2="12" y2="12" />
                </svg>
                플랜 그만두기
              </button>
            )}
          </div>
        </>
      )}
    </div>
  ) : undefined

  const reflectionDay =
    openReflection !== null
      ? plan.days.find((d) => d.day_number === openReflection) ?? null
      : null

  return (
    <>
      <PlanPlayer
        plan={plan}
        dayNumber={picked ?? focusDayNumber(plan)}
        onSelect={selectDay}
        onRead={handleRead}
        onToggle={handleToggleDay}
        onReflect={(day) => toggleReflection(day.day_number)}
        onSubscribe={handleSubscribe}
        onRestart={handleRestart}
        onBack={() => navigate('/bible/plans')}
        onShare={handleShare}
        subscribing={subscribe.isPending}
        busy={completeDay.isPending || uncompleteDay.isPending}
        shareCopied={shareCopied}
        keysEnabled={!reflectionDay && !renameOpen && editingDay === null}
        menu={planMenu}
        people={
          personal ? (
            <PlanParticipants
              planId={plan.id}
              participants={plan.participants ?? []}
              grad={grad}
              inviteCode={plan.invite_code}
              onInvite={handleShare}
            />
          ) : undefined
        }
      />

      {/* 나만의 플랜 — 이름 바꾸기 */}
      {renameOpen && (
        <RenameSheet
          initial={plan.title}
          saving={updatePersonal.isPending}
          onClose={() => setRenameOpen(false)}
          onSave={async (title) => {
            try {
              await updatePersonal.mutateAsync({ planId: id, payload: { title } })
              showToast('플랜 이름을 바꿨어요', 'success')
              setRenameOpen(false)
            } catch (e) {
              showToast(e instanceof Error ? e.message : '오류가 발생했습니다', 'error')
            }
          }}
        />
      )}

      {/* AI 묵상 읽기 시트 */}
      {reflectionDay && (
        <ReflectionSheet
          dayNumber={reflectionDay.day_number}
          dayTitle={reflectionDay.title}
          passageLabel={reflectionDay.passages
            .map((p) => p.reference)
            .filter(Boolean)
            .join(' · ')}
          state={reflections[reflectionDay.day_number]}
          admin={admin}
          regenerating={regeneratingDay === reflectionDay.day_number}
          onEdit={() => setEditingDay(reflectionDay.day_number)}
          onRegenerate={() => regenerateReflection(reflectionDay.day_number)}
          onRead={() => handleRead(reflectionDay)}
          onClose={() => toggleReflection(reflectionDay.day_number)}
        />
      )}

      {/* 관리자 — AI 묵상 수정 모달 */}
      {editingDay !== null && reflections[editingDay]?.data && (
        <ReflectionEditModal
          dayNumber={editingDay}
          initial={reflections[editingDay]!.data!}
          onClose={() => setEditingDay(null)}
          onSave={(reflection, questions) =>
            saveReflection(editingDay, reflection, questions)
          }
        />
      )}
    </>
  )
}


export default PlanDetail
