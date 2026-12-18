// /classes 목록의 반 카드 — "할 일 있는 호만 펼침"(2026-12-04 AB3, 시안 dev/class-list?v=ab3〔시안 화면은 2026-12-18 정리 — git 기록〕)
// 반마다 알림장 첫 페이지(상세와 같은 캐시)를 받아 상세와 같은 규칙으로 이번 호를 계산한다.
//  · 학부모: 답할 글(최근 30일 미응답)이 있으면 큰 카드 + 그 자리에서 답하기(유리구슬 버튼).
//    다 답하면 "확인" 도장이 찍히고 잠깐 뒤 얇은 띠로 접혀 '다른 반' 쪽으로 내려간다.
//  · 교사·할 일 없는 반: 얇은 흰 띠(삽화 없음 — 그림은 맨 위 히어로에만).
// 목록 안 배치는 CSS order 로 한다 — 카드가 자기 데이터를 받아 펼침/접힘을 스스로 정하고,
// 부모는 onState 로 받은 요약으로 머리말만 단다.
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  useClassPosts,
  useSetClassPostRsvp,
  useToggleClassPostCheck,
  useToggleClassPostRecite,
} from '../../../hooks/useClassRoom'
import type { ClassPost, ClassSummary } from '../../../types/classRoom'
import { kstNow, parseKstDate } from '../../../utils/date'
import { preloadRoute } from '../../../utils/routePreload'
import { showToast } from '../../../utils/toast'
import { DeptBadge, timeAgo } from '../classUi'
import {
  awaitingMe,
  issueNo,
  latestVersePost,
  thisWeekKey,
  toStampSlot,
  weekKeyOf,
  weekLabel,
  type StampSlot,
} from '../classWeek'
import { classLastVisit } from '../classLastVisit'

/** 상세 스토리와 같은 창 — 이번 주 + 최근 30일 안 아직 답 안 한 글 */
const ASK_WINDOW_MS = 30 * 24 * 60 * 60 * 1000
/** 마지막 답을 한 뒤 도장을 보여 주고 접기까지 */
const FOLD_DELAY_MS = 1100
const MAX_ASKS = 4

export interface ClassCardState {
  ready: boolean
  open: boolean
}

const ASK_LABEL: Record<StampSlot['kind'], { tag: string; btn: string }> = {
  notice: { tag: '공지', btn: '확인했어요' },
  verse: { tag: '암송', btn: '다 외웠어요' },
  event: { tag: '참석', btn: '참석할게요' },
  poll: { tag: '투표', btn: '투표하기' },
}

const postTitle = (p: ClassPost) =>
  p.post_type === 'verse' && p.verse
    ? `${p.verse.reference} 외우기`
    : p.title?.trim() || p.content.split('\n')[0].trim() || '새 소식'

const eventClosed = (p: ClassPost) =>
  p.post_type === 'event' &&
  !!p.event?.rsvp_deadline &&
  Date.now() >= parseKstDate(p.event.rsvp_deadline).getTime()

const stampDate = () => {
  const d = kstNow()
  return `${d.getMonth() + 1}.${d.getDate()}`
}

const Stamp = ({ fresh }: { fresh: boolean }) => (
  <span
    aria-label="확인 완료"
    className={`cl-stamp${fresh ? ' is-new' : ''} shrink-0 inline-grid place-items-center w-[54px] h-[54px] rounded-full border-[2.5px] border-[#e5484d] text-[#e5484d] dark:border-[#ff6b6f] dark:text-[#ff6b6f]`}
  >
    <span className="text-center leading-[1.05]">
      <b className="block text-[14px] font-extrabold">확인</b>
      <span className="block text-[9.5px] font-bold mt-0.5">{stampDate()}</span>
    </span>
  </span>
)

const Spinner = () => (
  <span className="shrink-0 w-5 h-5 rounded-full border-2 border-brand/30 border-t-brand animate-spin" aria-hidden />
)

interface Props {
  cls: ClassSummary
  pending: boolean
  onOpen: (classId: number, focusPostId?: number) => void
  onState: (classId: number, state: ClassCardState) => void
}

const ClassIssueCard = ({ cls, pending, onOpen, onState }: Props) => {
  const postsQuery = useClassPosts(cls.id, undefined)
  const posts = useMemo(() => postsQuery.data?.pages.flatMap((p) => p.items) ?? [], [postsQuery.data])
  const ready = !postsQuery.isLoading
  const isTeacher = cls.is_teacher
  const memberCount = cls.member_count

  // 이 화면에서 답한 글 — 응답해서 '대기'에서 빠져도 도장과 함께 자리에 남긴다
  const [answered, setAnswered] = useState<Set<number>>(() => new Set())
  const [fresh, setFresh] = useState<number | null>(null)
  // 마지막 답 직후 잠깐 펼친 채로 도장을 보여 준다
  const [holdOpen, setHoldOpen] = useState(false)
  const holdTimer = useRef<number | null>(null)
  useEffect(() => () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
  }, [])

  const nowKey = thisWeekKey()
  const issue = useMemo(() => {
    const since = nowKey - ASK_WINDOW_MS
    const live = posts.filter((p) => !p.is_scheduled)
    const asks = isTeacher
      ? []
      : live
          .filter(
            (p) =>
              weekKeyOf(p) >= since &&
              (answered.has(p.id) || (awaitingMe(p, memberCount) && !eventClosed(p))),
          )
          .slice(0, MAX_ASKS)
    const waiting = asks.filter((p) => !answered.has(p.id) && awaitingMe(p, memberCount)).length
    const thisWeek = live.filter((p) => weekKeyOf(p) === nowKey)
    const slots = thisWeek.map((p) => toStampSlot(p, memberCount)).filter((s): s is StampSlot => s !== null)
    const done = slots.reduce((n, s) => n + Math.min(s.classDone, s.target), 0)
    const total = slots.reduce((n, s) => n + s.target, 0)
    const lastVisit = classLastVisit.get(cls.id)
    const unseen = thisWeek.filter(
      (p) => !p.is_mine && (lastVisit === null || parseKstDate(p.publish_at ?? p.created_at).getTime() > lastVisit),
    ).length
    // 도장: 이번 창 안에 답할 글이 있었고 모두 답했을 때
    const answeredAny = live.some((p) => {
      if (weekKeyOf(p) < since) return false
      const slot = toStampSlot(p, memberCount)
      return !!slot && slot.doneByMe && !p.is_mine
    })
    return {
      asks,
      waiting,
      thisWeekCount: thisWeek.length,
      rate: slots.length ? Math.round((done / Math.max(1, total)) * 100) : null,
      newCount: unseen,
      versePost: latestVersePost(posts),
      answeredAny,
    }
  }, [posts, isTeacher, memberCount, answered, nowKey, cls.id])

  const open = !isTeacher && (issue.waiting > 0 || holdOpen)

  useEffect(() => {
    onState(cls.id, { ready, open })
  }, [cls.id, ready, open, onState])

  const toggleCheck = useToggleClassPostCheck(cls.id)
  const toggleRecite = useToggleClassPostRecite(cls.id)
  const setRsvp = useSetClassPostRsvp(cls.id)

  const answer = async (post: ClassPost) => {
    // 투표는 고를 보기가 있어 상세의 그 꼭지로 데려간다
    if (post.post_type === 'poll') {
      onOpen(cls.id, post.id)
      return
    }
    const lastOne = issue.waiting === 1
    try {
      if (post.post_type === 'notice') await toggleCheck.mutateAsync(post.id)
      else if (post.post_type === 'verse') await toggleRecite.mutateAsync(post.id)
      else if (post.post_type === 'event') await setRsvp.mutateAsync({ postId: post.id, status: 'attending' })
      if (post.post_type === 'verse') showToast('잘했어요! 별이 하나 늘었어요', 'success')
      setAnswered((prev) => new Set(prev).add(post.id))
      setFresh(post.id)
      if (lastOne) {
        setHoldOpen(true)
        if (holdTimer.current) window.clearTimeout(holdTimer.current)
        holdTimer.current = window.setTimeout(() => setHoldOpen(false), FOLD_DELAY_MS)
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : '응답에 실패했어요', 'error')
    }
  }
  const busy = toggleCheck.isPending || toggleRecite.isPending || setRsvp.isPending

  const vol = issueNo(nowKey, cls.created_at)
  const week = weekLabel(nowKey)
  const verse = issue.versePost?.verse
  const child = cls.my_child_name?.trim()
  const go = () => onOpen(cls.id)
  const warm = () => void preloadRoute(`/classes/${cls.id}`)

  const shell =
    'relative w-full text-left overflow-hidden rounded-[24px] bg-white dark:bg-card-dark ring-1 ring-gray-200/80 dark:ring-white/[0.07] hover:ring-2 hover:ring-[var(--brand-soft-strong)] transition-shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand'

  // ── 접힌 띠 ──
  if (!open) {
    const sub = isTeacher
      ? '내가 맡은 반'
      : issue.answeredAny
        ? '이번 호 다 확인했어요'
        : issue.thisWeekCount > 0
          ? `이번 주 소식 ${issue.thisWeekCount}개`
          : '새 소식을 기다리고 있어요'
    return (
      <div
        role="link"
        tabIndex={0}
        aria-busy={pending}
        onClick={go}
        onKeyDown={(e) => e.key === 'Enter' && go()}
        onMouseEnter={warm}
        onTouchStart={warm}
        style={{ order: 3 }}
        className={shell}
      >
        <div className="px-5 py-4 flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <span className="text-[11.5px] font-extrabold tracking-[0.04em] text-brand">
              VOL.{vol} · {week}
            </span>
            <p className="mt-0.5 flex items-center gap-2 min-w-0">
              <span className="text-[16px] font-extrabold text-ink-strong truncate">{cls.name}</span>
              <DeptBadge department={cls.department} />
              {isTeacher && (
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-600 dark:text-amber-300 text-[11px] font-bold leading-none">
                  교사
                </span>
              )}
            </p>
            <p className="mt-0.5 text-[13px] text-gray-500 dark:text-white/60 truncate">
              {sub}
              {cls.last_post_at && ` · ${timeAgo(cls.last_post_at)}`}
            </p>
          </div>
          {pending ? <Spinner /> : !isTeacher && issue.answeredAny && <Stamp fresh={fresh !== null} />}
        </div>
        {isTeacher && ready && (
          <div className="px-5 py-3.5 border-t border-gray-100 dark:border-white/[0.08] flex items-center gap-2 text-[13.5px]">
            {issue.rate === null ? (
              <span className="text-gray-500 dark:text-white/55">이번 호에 첫 소식을 실어 보세요</span>
            ) : (
              <>
                <span className="shrink-0 w-12 h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
                  <span className="block h-full bg-brand rounded-full" style={{ width: `${issue.rate}%` }} />
                </span>
                <span className="font-bold text-ink-strong">이번 주 반 응답 {issue.rate}%</span>
              </>
            )}
            <span className="ml-auto shrink-0 font-bold text-brand">알림장 보기 ›</span>
          </div>
        )}
      </div>
    )
  }

  // ── 펼친 표지(할 일 있음) ──
  return (
    <div
      role="link"
      tabIndex={0}
      aria-busy={pending}
      onClick={go}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && go()}
      onMouseEnter={warm}
      onTouchStart={warm}
      style={{ order: 1 }}
      className={shell}
    >
      <div className="flex items-center justify-between gap-2 px-5 pt-4">
        <span className="px-2.5 py-1 rounded-full bg-[var(--brand-soft)] text-brand text-[11.5px] font-extrabold tracking-[0.04em]">
          VOL.{vol} · {week}
        </span>
        {pending ? (
          <Spinner />
        ) : (
          issue.newCount > 0 && (
            <span className="px-2 py-1 rounded-full bg-[#e5484d] text-white text-[11px] font-extrabold leading-none">
              새 글 {issue.newCount}
            </span>
          )
        )}
      </div>
      <div className="px-5 pt-3 pb-4">
        <p className="flex items-center gap-2 min-w-0">
          <span className="text-[18px] font-extrabold text-ink-strong tracking-[-0.02em] truncate">{cls.name}</span>
          <DeptBadge department={cls.department} />
        </p>
        {verse ? (
          <>
            <p className="font-serif-kr mt-2.5 text-[16.5px] font-bold leading-[1.55] text-[#152648] dark:text-white break-keep line-clamp-2">
              “{verse.text}”
            </p>
            <p className="mt-1 text-[12.5px] font-bold text-[#41527a] dark:text-white/60">{verse.reference}</p>
          </>
        ) : (
          cls.teacher_names.length > 0 && (
            <p className="mt-1.5 text-[13px] text-gray-500 dark:text-white/55">{cls.teacher_names.join('·')} 선생님</p>
          )
        )}
      </div>
      <ul className="border-t border-gray-100 dark:border-white/[0.08]">
        {issue.asks.map((p, i) => {
          const slot = toStampSlot(p, memberCount)
          if (!slot) return null
          const done = answered.has(p.id) || !awaitingMe(p, memberCount)
          const isFresh = fresh === p.id
          return (
            <li
              key={p.id}
              className={`px-5 py-3.5 flex items-center gap-3 ${i > 0 ? 'border-t border-gray-100/80 dark:border-white/[0.06]' : ''} ${
                done ? (isFresh ? 'cl-row-out' : 'opacity-45') : ''
              }`}
            >
              <div className="flex-1 min-w-0">
                <p className="text-[12.5px] font-bold text-gray-500 dark:text-white/55 truncate">
                  {child && `${child} · `}
                  {ASK_LABEL[slot.kind].tag} · {timeAgo(p.publish_at ?? p.created_at)}
                </p>
                <p className="mt-1 text-[14.5px] font-bold text-ink-strong leading-[1.4] break-keep line-clamp-2">
                  {postTitle(p)}
                </p>
              </div>
              {done ? (
                <Stamp fresh={isFresh} />
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    void answer(p)
                  }}
                  disabled={busy}
                  className="glass-bead shrink-0 h-11 px-4 rounded-xl text-[14px] font-bold active:scale-[0.97] transition-transform disabled:opacity-60"
                >
                  {ASK_LABEL[slot.kind].btn}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default ClassIssueCard
