/**
 * /dev/class-list — /classes 목록 "내 반" 영역 개편 시안(2026-12-04).
 * 히어로·헤더는 그대로 두고 그 아래(반 카드 + 만들기/참여)만 바꾼다.
 * 문제: ① 어느 반에 응답할 게 있는지 목록에서 안 보임 ② 상세(주간 매거진)와 결이 끊김
 *       ③ 반이 있는 학부모에게도 '반 만들기' 큰 버튼이 맨 위 ④ 카드 호버 들림(어르신 어지러움)
 * ?v=now(지금) · a(확인 도장) · b(이번 주 호 표지) · c(암송 자리)
 * 표본: 학부모로 두 반(유년부·유치부) + 선생님으로 한 반(초등부).
 */
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Avatar, DeptBadge } from '../ClassRoom/classUi'
import { OpenBookIcon, PeopleIcon } from '../ClassRoom/ClassIcons'
import '../ClassRoom/class-hero.css'
import './readingSummaryRedesign.css'
import './classListRedesign.css'

type Ask = { id: number; kind: 'check' | 'rsvp' | 'poll'; title: string; ago: string }
type Cls = {
  id: number
  name: string
  dept: string
  child?: string
  teacher: string
  members: number
  isTeacher: boolean
  vol: number
  week: string
  newCount: number
  lastAgo: string
  latestTitle: string
  verse: { text: string; ref: string }
  recited: number
  /** 학부모: 내가 응답할 글 */
  asks: Ask[]
  /** 교사: 반 응답률·기다리는 사람 */
  rate?: number
  waiting?: number
  /** 표지 띠에서 보여줄 삽화 위치 */
  crop: string
  /** 반마다 같은 그림을 좌우로 뒤집어 표지에 변화를 준다 */
  flip?: boolean
}

const CLASSES: Cls[] = [
  {
    id: 1, name: '유년부 2-1반', dept: '유년부', child: '다솔', teacher: '김주미', members: 9,
    isTeacher: false, vol: 14, week: '12월 첫째 주', newCount: 3, lastAgo: '2시간 전',
    latestTitle: '성탄 발표회 의상 안내드려요',
    verse: { text: '태초에 말씀이 계시니라', ref: '요한복음 1:1' }, recited: 5,
    asks: [
      { id: 11, kind: 'check', title: '성탄 발표회 의상 안내드려요', ago: '2시간 전' },
      { id: 12, kind: 'rsvp', title: '12/21(주일) 성탄 발표회 참석', ago: '어제' },
    ],
    crop: '100% 100%',
  },
  {
    id: 2, name: '유치부 사랑반', dept: '유치부', child: '하은', teacher: '박은혜', members: 7,
    isTeacher: false, vol: 9, week: '12월 첫째 주', newCount: 1, lastAgo: '어제',
    latestTitle: '이번 주 공과 — 아기 예수님을 기다려요',
    verse: { text: '여호와는 나의 목자시니 내게 부족함이 없으리로다', ref: '시편 23:1' }, recited: 6,
    asks: [{ id: 21, kind: 'poll', title: '성탄 선물 교환, 어떤 걸로 할까요?', ago: '어제' }],
    crop: '100% 100%', flip: true,
  },
  {
    id: 3, name: '초등부 5학년 3반', dept: '초등부', teacher: '나', members: 12,
    isTeacher: true, vol: 22, week: '12월 첫째 주', newCount: 0, lastAgo: '3일 전',
    latestTitle: '대림절 둘째 주 암송 말씀',
    verse: { text: '오늘 다윗의 동네에 너희를 위하여 구주가 나셨으니', ref: '누가복음 2:11' }, recited: 4,
    asks: [], rate: 68, waiting: 4,
    crop: '100% 100%',
  },
]

const ASK_LABEL: Record<Ask['kind'], { tag: string; btn: string }> = {
  check: { tag: '공지', btn: '확인했어요' },
  rsvp: { tag: '참석', btn: '참석할게요' },
  poll: { tag: '투표', btn: '투표하기' },
}

const pendingTotal = (done: Set<number>) =>
  CLASSES.flatMap((c) => c.asks).filter((a) => !done.has(a.id)).length

// ───────────────────────── 공용: 헤더·히어로(그대로) ─────────────────────────

const HeaderAndHero = () => (
  <>
    <div className="border-b border-border-light dark:border-border-dark px-4 py-3 flex items-center">
      <span className="text-gray-500">‹</span>
      <h1 className="text-base font-bold text-ink-strong mx-auto pr-4">우리반 알림장</h1>
    </div>
    <section className="relative isolate overflow-hidden rounded-[26px] mx-4 mt-5 px-6 py-7 min-h-[168px] flex flex-col justify-center bg-[linear-gradient(180deg,#c8e5ee_0%,#daecf0_100%)] ring-1 ring-[#3182f6]/15 dark:bg-[linear-gradient(180deg,#07173b_0%,#050c20_100%)] dark:ring-white/[0.08]">
      <div className="absolute inset-0 pointer-events-none class-hero-art is-ready" aria-hidden />
      <div className="relative z-10 class-hero-ink">
        <span className="block text-[11px] font-semibold uppercase tracking-[0.34em] text-[#2563eb] dark:text-white/70">Class Note</span>
        <h2 className="text-[24px] font-extrabold tracking-[-0.02em] leading-[1.3] mt-2.5 text-[#152648] dark:text-white">참여 중인 반 3곳</h2>
        <p className="text-[13px] text-[#41527a] dark:text-white/85 mt-3">최근 소식 · <b>유년부 2-1반</b> 2시간 전</p>
      </div>
    </section>
  </>
)

/** 반이 이미 있는 사람에겐 만들기·참여를 맨 아래 한 줄로 — 누르면 그 자리에서 펼친다 */
const QuietActions = () => {
  const [open, setOpen] = useState<null | 'code'>(null)
  return (
    <div className="mx-4 mt-8 pt-5 border-t border-gray-100 dark:border-white/[0.07]">
      {open === 'code' ? (
        <div className="flex gap-2">
          <input
            autoFocus
            placeholder="초대 코드 (예: AB12CD34)"
            className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-white dark:bg-card-dark border border-gray-200 dark:border-white/[0.08] text-[14px] font-semibold tracking-[0.08em] placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:border-brand"
          />
          <button type="button" className="shrink-0 px-4 rounded-xl bg-brand text-white text-[14px] font-bold">참여</button>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-3 text-[13.5px] font-bold text-gray-500 dark:text-white/55">
          <button type="button" onClick={() => setOpen('code')} className="hover:text-brand">초대 코드로 참여</button>
          <span className="w-px h-3 bg-gray-300 dark:bg-white/20" aria-hidden />
          <button type="button" className="hover:text-brand">+ 우리 반 만들기 (선생님)</button>
        </div>
      )}
    </div>
  )
}

// ───────────────────────── 지금(비교용) ─────────────────────────

const Now = () => (
  <>
    <section className="px-4 mt-5 space-y-3">
      <button type="button" className="w-full py-3.5 rounded-2xl bg-brand text-white text-[15px] font-bold">+ 우리 반 만들기 (선생님)</button>
      <div className="flex gap-2">
        <input placeholder="초대 코드로 참여 (예: AB12CD34)" className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] text-[13px]" />
        <button type="button" className="shrink-0 px-4 py-2.5 rounded-xl bg-[var(--brand-soft)] text-brand text-[13px] font-bold opacity-40">참여</button>
      </div>
    </section>
    <section className="px-4 pt-8">
      <h3 className="text-[15px] font-extrabold text-ink-strong mb-4">내 반</h3>
      <div className="space-y-3">
        {CLASSES.map((c) => (
          <div key={c.id} className="p-4 rounded-2xl bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07] shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg">
            <div className="flex items-start gap-3">
              <span className="shrink-0 w-11 h-11 rounded-2xl bg-[var(--brand-soft)] grid place-items-center"><Avatar name={c.name} size={28} /></span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="flex-1 min-w-0 text-[15px] font-bold text-ink-strong truncate">{c.name}</h4>
                  <DeptBadge department={c.dept} />
                  {c.isTeacher && <span className="px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-600 text-[11px] font-bold">교사</span>}
                </div>
                <p className="text-[12px] text-gray-400 dark:text-white/45 mt-1">
                  <PeopleIcon width={12} height={12} className="inline-block align-[-1.5px] mr-0.5" />
                  {c.members}명 · {c.teacher} 선생님
                  <span className="ml-1.5 font-semibold text-brand">최근 알림 {c.lastAgo}</span>
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  </>
)

// ───────────────────────── A. 확인 도장 ─────────────────────────
// 종이 알림장에 부모님이 "확인" 사인을 하던 그 일을 목록에서 바로 한다.
// 맨 위 = 이번 주 내가 답할 것(반을 가로질러 한 묶음), 아래 = 반 목록은 상태 한 줄만.

const Stamp = ({ fresh }: { fresh: boolean }) => (
  <span className={`clx-stamp${fresh ? ' is-new' : ''} shrink-0 inline-grid place-items-center w-[54px] h-[54px] rounded-full border-[2.5px] border-[#e5484d] text-[#e5484d] dark:border-[#ff6b6f] dark:text-[#ff6b6f]`}>
    <span className="text-center leading-[1.05]">
      <b className="block text-[14px] font-extrabold">확인</b>
      <span className="block text-[9.5px] font-bold mt-0.5">12.4</span>
    </span>
  </span>
)

const VariantA = () => {
  const [done, setDone] = useState<Set<number>>(new Set())
  const [fresh, setFresh] = useState<number | null>(null)
  const left = pendingTotal(done)
  const press = (id: number) => {
    setDone((s) => new Set(s).add(id))
    setFresh(id)
  }

  return (
    <>
      <section className="mx-4 mt-6 rounded-[22px] bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07] shadow-sm overflow-hidden">
        <div className="px-5 pt-5 pb-3 flex items-baseline justify-between">
          <h3 className="text-[17px] font-extrabold text-ink-strong tracking-[-0.02em]">
            {left > 0 ? <>이번 주 확인할 소식 <span className="text-brand">{left}</span></> : '이번 주 알림장, 다 확인했어요'}
          </h3>
          <span className="text-[12.5px] font-semibold text-gray-400 dark:text-white/45">12월 첫째 주</span>
        </div>
        <ul>
          {CLASSES.filter((c) => c.asks.length > 0).flatMap((c) =>
            c.asks.map((a) => {
              const isDone = done.has(a.id)
              return (
                <li key={a.id} className={`px-5 py-4 border-t border-gray-100 dark:border-white/[0.06] flex items-center gap-3 ${isDone && fresh === a.id ? 'clx-row-out' : isDone ? 'opacity-45' : ''}`}>
                  <div className="flex-1 min-w-0">
                    <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-gray-500 dark:text-white/55">
                      <DeptBadge department={c.dept} />
                      <span className="truncate">{c.child} · {ASK_LABEL[a.kind].tag}</span>
                    </p>
                    <p className="mt-1.5 text-[15.5px] font-bold text-ink-strong leading-[1.4] break-keep">{a.title}</p>
                  </div>
                  {isDone ? (
                    <Stamp fresh={fresh === a.id} />
                  ) : (
                    <button type="button" onClick={() => press(a.id)} className="shrink-0 h-11 px-4 rounded-xl bg-brand text-white text-[14px] font-bold active:scale-[0.97] transition-transform">
                      {ASK_LABEL[a.kind].btn}
                    </button>
                  )}
                </li>
              )
            }),
          )}
        </ul>
      </section>

      <section className="px-4 pt-8">
        <h3 className="text-[15px] font-extrabold text-ink-strong mb-3 px-0.5">내 반</h3>
        <div className="rounded-[22px] bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07] overflow-hidden">
          {CLASSES.map((c, i) => {
            const mine = c.asks.filter((a) => !done.has(a.id)).length
            return (
              <button key={c.id} type="button" className={`w-full text-left px-5 py-4 flex items-center gap-3 hover:bg-[var(--brand-soft)] transition-colors ${i > 0 ? 'border-t border-gray-100 dark:border-white/[0.06]' : ''}`}>
                <div className="flex-1 min-w-0">
                  <p className="flex items-center gap-2">
                    <span className="text-[15.5px] font-bold text-ink-strong truncate">{c.name}</span>
                    {c.isTeacher && <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-600 dark:text-amber-300 text-[11px] font-bold">교사</span>}
                  </p>
                  <p className="mt-1 text-[13px] text-gray-500 dark:text-white/55 truncate">
                    {c.isTeacher ? (
                      <>반 응답 <b className="text-ink-strong">{c.rate}%</b> · {c.waiting}명 기다리는 중</>
                    ) : mine > 0 ? (
                      <><b className="text-brand">확인할 소식 {mine}개</b> · {c.child}</>
                    ) : (
                      <>이번 주 다 확인 · {c.child}</>
                    )}
                  </p>
                </div>
                {c.isTeacher ? (
                  <span className="shrink-0 w-12 h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden"><span className="block h-full bg-brand rounded-full" style={{ width: `${c.rate}%` }} /></span>
                ) : mine === 0 ? (
                  <span className="shrink-0 text-[#e5484d] dark:text-[#ff6b6f] text-[12px] font-extrabold border-2 border-current rounded-full px-2 py-0.5 -rotate-6">확인</span>
                ) : null}
                <span className="shrink-0 text-gray-300 dark:text-white/30">›</span>
              </button>
            )
          })}
        </div>
      </section>
      <QuietActions />
    </>
  )
}

// ───────────────────────── B. 이번 주 호 표지 ─────────────────────────
// 들어가면 주간 매거진이 펼쳐지니, 목록은 "반마다 이번 주에 나온 호"의 표지가 꽂힌 가판대.
// 같은 반 삽화를 반마다 다른 곳으로 잘라 표지 띠로 — 상세 표지와 같은 그림이라 들어가도 이어진다.

const VariantB = () => (
  <>
    <section className="px-4 pt-6 space-y-4">
      {CLASSES.map((c) => {
        const mine = c.asks.length
        return (
          <button key={c.id} type="button" className="relative isolate w-full text-left overflow-hidden rounded-[24px] ring-1 ring-[#3182f6]/10 dark:ring-white/[0.07] bg-[linear-gradient(180deg,#c8e5ee_0px,#e3f1f5_90px,#ffffff_150px)] dark:bg-[linear-gradient(180deg,#07173b_0px,#0a1634_120px,#0d1630_100%)] hover:ring-2 hover:ring-[var(--brand-soft-strong)] transition-shadow">
            <div className="absolute inset-x-0 top-0 h-[118px] -z-10 pointer-events-none class-hero-art is-ready clx-cover-band" style={{ backgroundPosition: c.crop, backgroundSize: 'auto 190%', transform: c.flip ? 'scaleX(-1)' : undefined }} aria-hidden />
            {/* 표지 머리 — 호 번호 */}
            <div className="flex items-center justify-between px-5 pt-4">
              <span className="px-2.5 py-1 rounded-full bg-white/85 dark:bg-white/[0.14] backdrop-blur-sm text-[11.5px] font-extrabold tracking-[0.06em] text-[#1b64da] dark:text-white">
                VOL.{c.vol} · {c.week}
              </span>
              {c.newCount > 0 && (
                <span className="px-2 py-1 rounded-full bg-[#e5484d] text-white text-[11px] font-extrabold">새 글 {c.newCount}</span>
              )}
            </div>
            <div className="px-5 pt-[64px] pb-4">
              <p className="flex items-center gap-2">
                <span className="text-[18px] font-extrabold text-ink-strong tracking-[-0.02em] truncate">{c.name}</span>
                <DeptBadge department={c.dept} />
              </p>
              <p className="font-serif-kr mt-2.5 text-[16.5px] font-bold leading-[1.55] text-[#152648] dark:text-white break-keep line-clamp-2">
                “{c.verse.text}”
              </p>
              <p className="mt-1 text-[12.5px] font-bold text-[#41527a] dark:text-white/60">{c.verse.ref}</p>
            </div>
            {/* 표지 아래 띠 — 이 호에서 나한테 필요한 한 가지 */}
            <div className="px-5 py-3.5 border-t border-gray-100 dark:border-white/[0.08] flex items-center gap-2 text-[13.5px]">
              {c.isTeacher ? (
                <>
                  <span className="font-bold text-ink-strong">반 응답 {c.rate}%</span>
                  <span className="text-gray-400 dark:text-white/45">· {c.waiting}명 기다리는 중</span>
                  <span className="ml-auto font-bold text-brand">다시 알리기 ›</span>
                </>
              ) : mine > 0 ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-brand" aria-hidden />
                  <span className="font-bold text-brand">{c.child}네 응답할 소식 {mine}개</span>
                  <span className="ml-auto text-gray-400 dark:text-white/45">{c.lastAgo}</span>
                </>
              ) : (
                <span className="text-gray-500 dark:text-white/55">이번 호 다 읽었어요</span>
              )}
            </div>
          </button>
        )
      })}
    </section>
    <QuietActions />
  </>
)

// ───────────────────────── C. 암송 자리 ─────────────────────────
// 주일학교 알림장의 한 주 중심은 "이번 주 외울 말씀". 반 카드 = 말씀 한 줄 + 반 친구 자리(별).
// 내 아이 자리는 따로 표시 — 아직이면 "다솔이 자리가 비어 있어요". 응답할 소식은 아래 한 줄.

const Seats = ({ c }: { c: Cls }) => {
  const seats = c.members - 1
  const childDone = c.id === 2
  return (
    <div className="flex flex-wrap gap-1.5">
      {Array.from({ length: seats }).map((_, i) => {
        const isChild = !c.isTeacher && i === seats - 1
        const on = isChild ? childDone : i < c.recited
        return (
          <span
            key={i}
            style={{ ['--i' as string]: i }}
            className={`clx-seat${on ? ' is-on' : ''} w-[26px] h-[26px] rounded-full grid place-items-center ${
              on
                ? 'bg-amber-400 text-white shadow-[0_3px_8px_-3px_rgba(245,158,11,0.8)]'
                : isChild
                  ? 'border-2 border-brand text-brand text-[10px] font-extrabold'
                  : 'border-[1.5px] border-dashed border-amber-400/60 dark:border-amber-300/40'
            }`}
          >
            {on ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M12 2.5l2.9 6.2 6.6.7-5 4.5 1.4 6.6L12 17.2l-5.9 3.3 1.4-6.6-5-4.5 6.6-.7z" />
              </svg>
            ) : isChild ? (
              c.child?.slice(-1)
            ) : null}
          </span>
        )
      })}
    </div>
  )
}

const VariantC = () => (
  <>
    <section className="px-4 pt-6 space-y-4">
      {CLASSES.map((c) => {
        const childDone = c.id === 2
        const mine = c.asks.length
        return (
          <button key={c.id} type="button" className="w-full text-left rounded-[24px] bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07] hover:border-[var(--brand-soft-strong)] transition-colors overflow-hidden">
            <div className="px-5 pt-4 flex items-center gap-2">
              <span className="text-[16px] font-extrabold text-ink-strong truncate">{c.name}</span>
              <DeptBadge department={c.dept} />
              {c.isTeacher && <span className="px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-600 dark:text-amber-300 text-[11px] font-bold">교사</span>}
              <span className="ml-auto shrink-0 text-[12px] text-gray-400 dark:text-white/45">{c.lastAgo}</span>
            </div>
            <div className="mx-4 mt-3 rounded-[18px] bg-amber-50/70 dark:bg-amber-300/[0.06] px-4 py-4">
              <p className="inline-flex items-center gap-1 text-[12px] font-extrabold text-amber-700 dark:text-amber-300">
                <OpenBookIcon width={13} height={13} /> 이번 주 암송 · {c.verse.ref}
              </p>
              <p className="font-serif-kr mt-2 text-[17px] font-bold leading-[1.55] text-ink-strong break-keep">“{c.verse.text}”</p>
              <div className="mt-3.5"><Seats c={c} /></div>
              <p className="mt-2.5 text-[13px] font-bold text-amber-800 dark:text-amber-200">
                {c.isTeacher
                  ? `${c.recited}/${c.members - 1}명 외웠어요`
                  : childDone
                    ? `${c.child}도 외웠어요! 반 친구 ${c.recited}명과 함께`
                    : `반 친구 ${c.recited}명이 외웠어요 · ${c.child} 자리가 비어 있어요`}
              </p>
            </div>
            <div className="px-5 py-3.5 flex items-center gap-2 text-[13.5px]">
              {c.isTeacher ? (
                <><span className="font-bold text-ink-strong">반 응답 {c.rate}%</span><span className="text-gray-400">· {c.waiting}명 기다리는 중 ›</span></>
              ) : mine > 0 ? (
                <><span className="w-2 h-2 rounded-full bg-brand" aria-hidden /><span className="font-bold text-brand">응답할 소식 {mine}개</span><span className="text-gray-400 truncate">· {c.asks[0].title}</span></>
              ) : (
                <span className="text-gray-500 dark:text-white/55">새 소식 다 확인했어요</span>
              )}
            </div>
          </button>
        )
      })}
    </section>
    <QuietActions />
  </>
)

// ───────────────────────── A+B 조합 ─────────────────────────

/** 답할 것 한 줄 — 누르면 그 자리에 확인 도장(A) */
const AskRow = ({
  a,
  done,
  fresh,
  onPress,
  sub,
  compact,
}: {
  a: Ask
  done: boolean
  fresh: boolean
  onPress: () => void
  sub?: ReactNode
  compact?: boolean
}) => (
  <div className={`flex items-center gap-3 ${done && fresh ? 'clx-row-out' : done ? 'opacity-45' : ''}`}>
    <div className="flex-1 min-w-0">
      <p className="text-[12.5px] font-bold text-gray-500 dark:text-white/55 truncate">
        {sub}
        {ASK_LABEL[a.kind].tag} · {a.ago}
      </p>
      <p className={`mt-1 font-bold text-ink-strong leading-[1.4] break-keep ${compact ? 'text-[14.5px]' : 'text-[15.5px]'}`}>{a.title}</p>
    </div>
    {done ? (
      <Stamp fresh={fresh} />
    ) : (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onPress()
        }}
        className="clx-bead shrink-0 h-11 px-4 rounded-xl text-[14px] font-bold active:scale-[0.97] transition-transform"
      >
        {ASK_LABEL[a.kind].btn}
      </button>
    )}
  </div>
)

const useStamps = () => {
  const [done, setDone] = useState<Set<number>>(new Set())
  const [fresh, setFresh] = useState<number | null>(null)
  const press = (id: number) => {
    setDone((s) => new Set(s).add(id))
    setFresh(id)
  }
  return { done, fresh, press }
}

/** B 표지 — 삽화 띠 + VOL + 반 이름 + 말씀. stamped 면 표지 오른쪽 위에 "이번 호 확인" 도장 */
const Cover = ({
  c,
  stamped,
  freshStamp,
  slim,
  plain,
  children,
}: {
  c: Cls
  stamped?: boolean
  freshStamp?: boolean
  slim?: boolean
  /** 삽화 없는 흰 표지 — 맨 위 히어로에만 그림을 두고 아래는 글에 집중(AB3) */
  plain?: boolean
  children?: ReactNode
}) => (
  // 접힌 띠는 삽화 없이 흰 카드 — 같은 그림이 줄줄이 반복되지 않게 삽화는 펼친 표지에만
  <div className={`relative isolate w-full text-left overflow-hidden rounded-[24px] ring-1 dark:ring-white/[0.07] hover:ring-2 hover:ring-[var(--brand-soft-strong)] transition-shadow cursor-pointer ${slim || plain ? 'ring-gray-200/80 bg-white dark:bg-card-dark' : 'ring-[#3182f6]/10 bg-[linear-gradient(180deg,#c8e5ee_0px,#e3f1f5_90px,#ffffff_150px)] dark:bg-[linear-gradient(180deg,#07173b_0px,#0a1634_120px,#0d1630_100%)]'}`}>
    {!slim && !plain && (
      <div
        className="absolute inset-x-0 top-0 h-[118px] -z-10 pointer-events-none class-hero-art is-ready clx-cover-band"
        style={{ backgroundPosition: c.crop, backgroundSize: 'auto 190%', transform: c.flip ? 'scaleX(-1)' : undefined }}
        aria-hidden
      />
    )}
    {slim ? (
      <div className="px-5 py-4 flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <span className="text-[11px] font-extrabold tracking-[0.06em] text-[#1b64da] dark:text-white/80">VOL.{c.vol} · {c.week}</span>
          <p className="mt-0.5 flex items-center gap-2">
            <span className="text-[16px] font-extrabold text-ink-strong truncate">{c.name}</span>
            <DeptBadge department={c.dept} />
          </p>
          <p className="mt-0.5 text-[13px] text-[#41527a] dark:text-white/65 truncate">{c.isTeacher ? '내가 맡은 반' : '이번 호 다 확인했어요'} · {c.lastAgo}</p>
        </div>
        {stamped && <Stamp fresh={!!freshStamp} />}
      </div>
    ) : null}
    {slim ? (
      children
    ) : (
      <>
        <div className="flex items-center justify-between px-5 pt-4">
          <span className="px-2.5 py-1 rounded-full bg-white/85 dark:bg-white/[0.14] backdrop-blur-sm text-[11.5px] font-extrabold tracking-[0.06em] text-[#1b64da] dark:text-white">
            VOL.{c.vol} · {c.week}
          </span>
          {c.newCount > 0 && !stamped && (
            <span className="px-2 py-1 rounded-full bg-[#e5484d] text-white text-[11px] font-extrabold">새 글 {c.newCount}</span>
          )}
        </div>
        {stamped && (
          <span className="absolute top-12 right-5">
            <Stamp fresh={!!freshStamp} />
          </span>
        )}
        <div className={`px-5 pb-4 ${plain ? 'pt-3' : 'pt-[64px]'}`}>
          <p className="flex items-center gap-2">
            <span className="text-[18px] font-extrabold text-ink-strong tracking-[-0.02em] truncate">{c.name}</span>
            <DeptBadge department={c.dept} />
            {c.isTeacher && <span className="px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-600 dark:text-amber-300 text-[11px] font-bold">교사</span>}
          </p>
          <p className="font-serif-kr mt-2.5 text-[16.5px] font-bold leading-[1.55] text-[#152648] dark:text-white break-keep line-clamp-2">“{c.verse.text}”</p>
          <p className="mt-1 text-[12.5px] font-bold text-[#41527a] dark:text-white/60">{c.verse.ref}</p>
        </div>
        {children}
      </>
    )}
  </div>
)

const TeacherStrip = ({ c }: { c: Cls }) => (
  <div className="px-5 py-3.5 border-t border-gray-100 dark:border-white/[0.08] flex items-center gap-2 text-[13.5px]">
    <span className="w-12 h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden"><span className="block h-full bg-brand rounded-full" style={{ width: `${c.rate}%` }} /></span>
    <span className="font-bold text-ink-strong">반 응답 {c.rate}%</span>
    <span className="text-gray-400 dark:text-white/45">· {c.waiting}명 기다리는 중</span>
    <span className="ml-auto font-bold text-brand">다시 알리기 ›</span>
  </div>
)

// AB1. 확인함 + 표지 — 맨 위 A 묶음 그대로, 그 아래 B 표지. 한 반을 다 확인하면 그 표지에 도장이 옮겨 찍힌다.
const VariantAB1 = () => {
  const { done, fresh, press } = useStamps()
  const left = pendingTotal(done)
  const freshClass = CLASSES.find((c) => c.asks.some((a) => a.id === fresh))?.id
  return (
    <>
      <section className="mx-4 mt-6 rounded-[22px] bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07] shadow-sm overflow-hidden">
        <div className="px-5 pt-5 pb-3 flex items-baseline justify-between">
          <h3 className="text-[17px] font-extrabold text-ink-strong tracking-[-0.02em]">
            {left > 0 ? <>이번 주 확인할 소식 <span className="text-brand">{left}</span></> : '이번 주 알림장, 다 확인했어요'}
          </h3>
          <span className="text-[12.5px] font-semibold text-gray-400 dark:text-white/45">12월 첫째 주</span>
        </div>
        {CLASSES.flatMap((c) =>
          c.asks.map((a) => (
            <div key={a.id} className="px-5 py-4 border-t border-gray-100 dark:border-white/[0.06]">
              <AskRow a={a} done={done.has(a.id)} fresh={fresh === a.id} onPress={() => press(a.id)} sub={<>{c.name} · {c.child} · </>} />
            </div>
          )),
        )}
      </section>
      <section className="px-4 pt-8 space-y-4">
        <h3 className="text-[15px] font-extrabold text-ink-strong px-0.5 -mb-1">이번 주 호</h3>
        {CLASSES.map((c) => {
          const allDone = !c.isTeacher && c.asks.every((a) => done.has(a.id))
          return (
            <Cover key={c.id} c={c} stamped={allDone} freshStamp={freshClass === c.id}>
              {c.isTeacher ? (
                <TeacherStrip c={c} />
              ) : !allDone ? (
                <div className="px-5 py-3.5 border-t border-gray-100 dark:border-white/[0.08] flex items-center gap-2 text-[13.5px]">
                  <span className="w-2 h-2 rounded-full bg-brand" aria-hidden />
                  <span className="font-bold text-brand">확인할 소식 {c.asks.filter((a) => !done.has(a.id)).length}개 · 위에서 바로 답하기</span>
                </div>
              ) : null}
            </Cover>
          )
        })}
      </section>
      <QuietActions />
    </>
  )
}

// AB2. 표지 안에서 확인 — 따로 묶지 않고 각 표지 아래에 그 호에서 답할 것을 단다.
// 그 호를 다 확인하면 표지 위에 "확인" 도장이 쾅. 한 반 = 한 권이 끝까지 지켜진다.
const VariantAB2 = () => {
  const { done, fresh, press } = useStamps()
  const freshClass = CLASSES.find((c) => c.asks.some((a) => a.id === fresh))?.id
  return (
    <>
      <section className="px-4 pt-6 space-y-4">
        {CLASSES.map((c) => {
          const allDone = !c.isTeacher && c.asks.every((a) => done.has(a.id))
          return (
            <Cover key={c.id} c={c} stamped={allDone} freshStamp={freshClass === c.id}>
              {c.isTeacher ? (
                <TeacherStrip c={c} />
              ) : allDone ? (
                <div className="px-5 py-3.5 border-t border-gray-100 dark:border-white/[0.08] text-[13.5px] text-gray-500 dark:text-white/55">
                  {c.child}네 이번 호 다 확인했어요
                </div>
              ) : (
                <div className="border-t border-gray-100 dark:border-white/[0.08] bg-[var(--brand-soft)]/60">
                  <p className="px-5 pt-3.5 text-[12.5px] font-extrabold text-brand">{c.child}네 확인할 소식</p>
                  {c.asks.map((a, i) => (
                    <div key={a.id} className={`px-5 py-3.5 ${i > 0 ? 'border-t border-gray-100/80 dark:border-white/[0.06]' : ''}`}>
                      <AskRow a={a} done={done.has(a.id)} fresh={fresh === a.id} onPress={() => press(a.id)} compact />
                    </div>
                  ))}
                </div>
              )}
            </Cover>
          )
        })}
      </section>
      <QuietActions />
    </>
  )
}

// AB3. 할 일 있는 호만 펼침 — 답할 게 남은 반은 큰 표지+답하기(AB2), 다 확인한 반·교사 반은
// 얇은 표지 띠로 접어 아래로. 확인을 끝내면 그 표지가 도장과 함께 띠로 접혀 내려간다.
const VariantAB3 = () => {
  const { done, fresh, press } = useStamps()
  const freshClass = CLASSES.find((c) => c.asks.some((a) => a.id === fresh))?.id
  const open = CLASSES.filter((c) => !c.isTeacher && c.asks.some((a) => !done.has(a.id)))
  const folded = CLASSES.filter((c) => !open.includes(c))
  return (
    <>
      <section className="px-4 pt-6 space-y-4">
        {open.length > 0 ? (
          <h3 className="text-[17px] font-extrabold text-ink-strong px-0.5 -mb-1">
            확인할 소식이 있는 반 <span className="text-brand">{open.length}</span>
          </h3>
        ) : (
          <h3 className="text-[17px] font-extrabold text-ink-strong px-0.5 -mb-1">이번 주 알림장, 다 확인했어요</h3>
        )}
        {open.map((c) => (
          <Cover key={c.id} c={c} plain>
            <div className="border-t border-gray-100 dark:border-white/[0.08]">
              {c.asks.map((a, i) => (
                <div key={a.id} className={`px-5 py-3.5 ${i > 0 ? 'border-t border-gray-100/80 dark:border-white/[0.06]' : ''}`}>
                  <AskRow a={a} done={done.has(a.id)} fresh={fresh === a.id} onPress={() => press(a.id)} compact sub={<>{c.child} · </>} />
                </div>
              ))}
            </div>
          </Cover>
        ))}
      </section>
      <section className="px-4 pt-7 space-y-2.5">
        <h3 className="text-[14px] font-extrabold text-gray-500 dark:text-white/55 px-0.5">다른 반</h3>
        {folded.map((c) =>
          c.isTeacher ? (
            <Cover key={c.id} c={c} slim>
              <TeacherStrip c={c} />
            </Cover>
          ) : (
            <Cover key={c.id} c={c} slim stamped freshStamp={freshClass === c.id} />
          ),
        )}
      </section>
      <QuietActions />
    </>
  )
}

// ───────────────────────── 페이지 ─────────────────────────

const VARIANTS = [
  { id: 'now', name: '지금', desc: '비교용 — 운영 화면 그대로' },
  { id: 'a', name: 'A. 확인 도장', desc: '세 반의 답할 것을 맨 위 한 묶음, 누르면 빨간 "확인" 도장' },
  { id: 'b', name: 'B. 이번 주 호 표지', desc: '반마다 이번 주 호(VOL.) 표지 — 상세 매거진과 이어짐' },
  { id: 'c', name: 'C. 암송 자리', desc: '이번 주 외울 말씀 + 반 친구 별 자리, 내 아이 자리 표시' },
  { id: 'ab1', name: 'AB1. 확인함 + 표지', desc: '맨 위 확인 묶음, 아래 표지 — 반을 다 확인하면 표지에 도장' },
  { id: 'ab2', name: 'AB2. 표지 안에서 확인', desc: '표지마다 그 호의 답할 것을 달고, 다 하면 표지에 도장 쾅' },
  { id: 'ab3', name: 'AB3. 할 일 있는 호만 펼침', desc: '남은 반만 큰 표지, 다 한 반은 얇은 띠로 접혀 아래로' },
] as const

export default function ClassListRedesign() {
  const [params, setParams] = useSearchParams()
  const v = params.get('v') ?? 'a'
  return (
    <div className="rsx-page bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen">
      <nav className="rsx-switch">
        {VARIANTS.map((x) => (
          <button key={x.id} type="button" className={v === x.id ? 'is-on' : ''} onClick={() => setParams({ v: x.id })}>
            <b>{x.name}</b>
            <span>{x.desc}</span>
          </button>
        ))}
      </nav>
      <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark rounded-3xl border border-border-light dark:border-border-dark pb-10 overflow-hidden">
        <HeaderAndHero />
        <div key={v}>
          {v === 'now' && <Now />}
          {v === 'a' && <VariantA />}
          {v === 'b' && <VariantB />}
          {v === 'c' && <VariantC />}
          {v === 'ab1' && <VariantAB1 />}
          {v === 'ab2' && <VariantAB2 />}
          {v === 'ab3' && <VariantAB3 />}
        </div>
      </div>
    </div>
  )
}
