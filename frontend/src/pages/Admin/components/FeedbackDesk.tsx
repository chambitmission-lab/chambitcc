// 의견 데스크 — 성도가 보낸 오류·불편·바라는 점을 받아 처리한다(교회소식·당회소식 데스크와 같은 문법)
//
//   PC(lg+)  왼쪽 목록(할 일/접수됨/확인 중/끝난 것/전체 + 종류 칩 + 검색) / 오른쪽 상세(보낸 내용·사진·
//            보던 화면·기기 + 처리: 상태 다섯 개 · 답장 · "보낸 분께 알림") — 각자 스크롤, ↑↓ 이동, / 검색
//   모바일   목록 → 상세 한 화면(뒤로가기로 닫힘)
// 데이터·저장은 부모(FeedbackManagement)가 쥔다.
import { useMemo, useRef, useState } from 'react'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { useLanguage } from '../../../contexts/LanguageContext'
import { formatKstDateTime, timeAgo } from '../../../utils/date'
import { feedbackPageLabel } from '../../../utils/feedbackContext'
import {
  FEEDBACK_KIND_KO,
  FEEDBACK_STATUS_KO,
  FEEDBACK_STATUS_TONE,
  type FeedbackAdminItem,
  type FeedbackAdminPatch,
  type FeedbackKind,
  type FeedbackStatus,
} from '../../../types/feedback'
import { I, TextBtn } from './deskBits'
import { DESK_IC as IC } from './deskIcons'
import { DESK_PAGE_CLS, DESK_FRAME_CLS, useDeskHotkeys, stepIndex, isDesktop } from './deskUtils'

export type FeedbackSeg = 'todo' | 'received' | 'checking' | 'done' | 'all'

const SEGS: [FeedbackSeg, string][] = [
  ['todo', '할 일'],
  ['received', '새 의견'],
  ['checking', '확인 중'],
  ['done', '끝난 것'],
  ['all', '전체'],
]
const DONE: FeedbackStatus[] = ['fixed', 'later', 'declined']
const KINDS: FeedbackKind[] = ['bug', 'inconvenience', 'idea']
const STATUS_ORDER: FeedbackStatus[] = ['received', 'checking', 'fixed', 'later', 'declined']

const STATUS_DESC: Record<FeedbackStatus, string> = {
  received: '아직 손대지 않았어요',
  checking: '살펴보는 중이에요',
  fixed: '고쳐서 반영했어요',
  later: '나중에 하기로 했어요',
  declined: '고칠 일이 아니에요',
}

/** 답장 빠른 문장 — 누르면 답장 칸에 채워진다(고쳐 쓸 수 있다) */
const REPLY_TEMPLATES: Partial<Record<FeedbackStatus, string>> = {
  checking: '알려 주셔서 고맙습니다. 어디서 그런지 살펴보고 있어요. 고치면 다시 알려드릴게요.',
  fixed: '말씀해 주신 부분을 고쳤어요. 앱을 한 번 닫았다 다시 열면 바뀐 모습으로 보여요. 알려 주셔서 고맙습니다!',
  later: '좋은 의견 고맙습니다. 지금 바로는 어렵지만 다음에 꼭 반영할 수 있도록 챙겨 둘게요.',
  declined: '살펴보니 지금 앱에서는 이렇게 쓰시면 돼요: ',
}

const matchesSeg = (f: FeedbackAdminItem, seg: FeedbackSeg) => {
  if (seg === 'all') return true
  if (seg === 'todo') return f.status === 'received' || f.status === 'checking'
  if (seg === 'done') return DONE.includes(f.status)
  return f.status === seg
}

/** UA → '아이폰 · 사파리' 정도의 한 줄. 모르면 원문 앞부분 */
const deviceLabel = (ua: string | null): string => {
  if (!ua) return '알 수 없음'
  const os = /iPhone/.test(ua) ? '아이폰' : /iPad/.test(ua) ? '아이패드' : /Android/.test(ua) ? '안드로이드' : /Windows/.test(ua) ? '윈도우 PC' : /Mac OS X/.test(ua) ? '맥' : null
  const app = /KAKAOTALK/i.test(ua) ? '카카오톡 안 브라우저' : /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /NAVER/.test(ua) ? '네이버 앱' : /Edg\//.test(ua) ? '엣지' : /CriOS|Chrome\//.test(ua) ? '크롬' : /Safari\//.test(ua) ? '사파리' : null
  const standalone = /wv\)|; wv/.test(ua) ? ' (앱 화면)' : ''
  if (!os && !app) return ua.slice(0, 60)
  return [os, app].filter(Boolean).join(' · ') + standalone
}

const StatusChip = ({ s }: { s: FeedbackStatus }) => (
  <span className={`inline-flex items-center h-[24px] px-2 rounded-md text-[12.5px] font-bold whitespace-nowrap ${FEEDBACK_STATUS_TONE[s]}`}>
    {FEEDBACK_STATUS_KO[s]}
  </span>
)

const Avatar = ({ f, size = 40 }: { f: FeedbackAdminItem; size?: number }) =>
  f.user_avatar_url ? (
    <img src={f.user_avatar_url} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="shrink-0 rounded-full bg-[var(--brand-soft-strong)] text-brand font-bold grid place-items-center"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {f.user_name.charAt(0)}
    </span>
  )

// ── 목록 행 ──────────────────────────────────────────────

const Row = ({ f, active, onClick, page }: { f: FeedbackAdminItem; active: boolean; onClick: () => void; page: string | null }) => (
  <button
    id={`feedback-row-${f.id}`}
    type="button"
    onClick={onClick}
    aria-current={active}
    className={`w-full flex items-start gap-3 px-3 py-3 rounded-2xl text-left transition ${
      active ? 'lg:bg-[var(--brand-soft)] lg:ring-1 lg:ring-[var(--brand-glow)]' : ''
    } hover:bg-gray-50 dark:hover:bg-white/[0.04]`}
  >
    <Avatar f={f} />
    <span className="flex-1 min-w-0">
      <span className="flex items-center gap-1.5">
        <span className="truncate text-[15px] font-bold text-ink-strong">{f.user_name}</span>
        <span className="shrink-0 text-[12.5px] font-semibold text-gray-500 dark:text-white/55">· {FEEDBACK_KIND_KO[f.kind]}</span>
        <span className="ml-auto shrink-0"><StatusChip s={f.status} /></span>
      </span>
      <span className="block mt-1 text-[14px] leading-snug text-gray-700 dark:text-white/75 line-clamp-2 break-words">{f.content}</span>
      <span className="mt-1.5 flex items-center gap-2 text-[12.5px] text-gray-500 dark:text-white/50">
        <span>{timeAgo(f.created_at)}</span>
        {page && <span className="truncate">· {page}</span>}
        {f.image_urls.length > 0 && (
          <span className="inline-flex items-center gap-0.5"><I d={IC.photo} size={13} />{f.image_urls.length}</span>
        )}
        {f.admin_reply && <span className="text-brand font-semibold">답장함</span>}
      </span>
    </span>
  </button>
)

// ── 상세 ─────────────────────────────────────────────────

interface DetailActions {
  onSave: (f: FeedbackAdminItem, patch: FeedbackAdminPatch) => Promise<boolean>
  onDelete: (f: FeedbackAdminItem) => void
  onOpenPage: (path: string) => void
  saving: boolean
}

const Detail = ({ f, onClose, onSave, onDelete, onOpenPage, saving }: DetailActions & { f: FeedbackAdminItem; onClose?: () => void }) => {
  const { t } = useLanguage()
  const [status, setStatus] = useState<FeedbackStatus>(f.status)
  const [reply, setReply] = useState(f.admin_reply ?? '')
  // 알림을 직접 끄거나 켜지 않았으면 "바뀐 게 있으면 보낸다"
  const [notifyTouched, setNotifyTouched] = useState<boolean | null>(null)

  const statusChanged = status !== f.status
  const replyChanged = reply.trim() !== (f.admin_reply ?? '')
  const dirty = statusChanged || replyChanged
  const meaningful = (statusChanged && status !== 'received') || (replyChanged && reply.trim().length > 0)
  const notify = notifyTouched ?? meaningful
  const page = feedbackPageLabel(f.page_path, t)

  const save = async () => {
    const patch: FeedbackAdminPatch = { notify: notify && meaningful }
    if (statusChanged) patch.status = status
    if (replyChanged) patch.admin_reply = reply.trim() || null
    if (await onSave(f, patch)) setNotifyTouched(null)
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="shrink-0 flex items-center gap-2 px-4 lg:px-5 h-[60px] border-b border-gray-200/70 dark:border-white/[0.07]">
        {onClose && (
          <button type="button" onClick={onClose} className="-ml-2 p-2 rounded-xl text-gray-600 dark:text-white/70" aria-label="목록으로">
            <I d={IC.back} size={20} />
          </button>
        )}
        <StatusChip s={f.status} />
        <span className="text-[13.5px] text-gray-500 dark:text-white/55 truncate">
          {f.handled_by_name ? `${f.handled_by_name}님이 마지막으로 손봤어요` : '아직 아무도 손대지 않았어요'}
        </span>
        <div className="flex-1" />
        <TextBtn icon={IC.trash} label="삭제" danger onClick={() => onDelete(f)} />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 lg:px-6 pt-5 pb-10 space-y-5">
        {/* 보낸 사람 + 내용 */}
        <section>
          <div className="flex items-center gap-3">
            <Avatar f={f} size={44} />
            <div className="min-w-0">
              <p className="text-[17px] font-bold text-ink-strong">{f.user_name}</p>
              <p className="text-[13.5px] text-gray-500 dark:text-white/55">
                {FEEDBACK_KIND_KO[f.kind]} · {formatKstDateTime(f.created_at)} ({timeAgo(f.created_at)})
              </p>
            </div>
          </div>
          <p className="mt-4 text-[17px] leading-relaxed text-ink-strong whitespace-pre-wrap break-words">{f.content}</p>
          {f.image_urls.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2.5">
              {f.image_urls.map((u) => (
                <a key={u} href={u} target="_blank" rel="noreferrer" className="block w-[132px] h-[132px] rounded-xl overflow-hidden bg-gray-100 dark:bg-white/[0.06] hover:ring-2 hover:ring-[var(--brand-glow)]">
                  <img src={u} alt="첨부 사진" loading="lazy" className="w-full h-full object-cover" />
                </a>
              ))}
            </div>
          )}
        </section>

        {/* 어디서 · 무엇으로 */}
        <dl className="grid sm:grid-cols-2 gap-px rounded-2xl overflow-hidden bg-gray-200/70 dark:bg-white/[0.06] text-[14px]">
          <div className="bg-gray-50 dark:bg-[#17171d] px-4 py-3">
            <dt className="text-[12.5px] font-semibold text-gray-500 dark:text-white/55">보던 화면</dt>
            <dd className="mt-0.5 font-semibold text-ink-strong">
              {f.page_path ? (
                <button type="button" onClick={() => onOpenPage(f.page_path!)} className="text-left hover:text-brand underline-offset-2 hover:underline">
                  {page ?? '화면'} <span className="font-normal text-gray-500 dark:text-white/50 break-all">{f.page_path}</span>
                </button>
              ) : (
                '알 수 없음 (메뉴 밖에서 열었어요)'
              )}
            </dd>
          </div>
          <div className="bg-gray-50 dark:bg-[#17171d] px-4 py-3">
            <dt className="text-[12.5px] font-semibold text-gray-500 dark:text-white/55">기기</dt>
            <dd className="mt-0.5 font-semibold text-ink-strong" title={f.user_agent ?? ''}>
              {deviceLabel(f.user_agent)}
              {f.viewport && <span className="ml-1.5 font-normal text-gray-500 dark:text-white/50">{f.viewport}</span>}
            </dd>
          </div>
          {f.app_version && (
            <div className="bg-gray-50 dark:bg-[#17171d] px-4 py-3 sm:col-span-2">
              <dt className="text-[12.5px] font-semibold text-gray-500 dark:text-white/55">앱 버전(배포)</dt>
              <dd className="mt-0.5 font-mono text-[13px] text-ink-strong">{f.app_version}</dd>
            </div>
          )}
        </dl>

        {/* 처리 */}
        <section className="rounded-2xl border border-gray-200/80 dark:border-white/[0.09] p-4 lg:p-5">
          <h3 className="text-[16px] font-extrabold text-ink-strong">처리하기</h3>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
            {STATUS_ORDER.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                aria-pressed={status === s}
                className={`px-3 py-2.5 rounded-xl border-2 text-left transition ${
                  status === s ? 'border-brand bg-[var(--brand-soft)]' : 'border-gray-200 dark:border-white/[0.1] hover:border-[var(--brand-glow)]'
                }`}
              >
                <span className="block text-[15px] font-bold text-ink-strong">{FEEDBACK_STATUS_KO[s]}</span>
                <span className="block text-[12px] text-gray-500 dark:text-white/55 break-keep">{STATUS_DESC[s]}</span>
              </button>
            ))}
          </div>

          <label className="block mt-4 text-[14px] font-bold text-ink-strong" htmlFor={`fb-reply-${f.id}`}>
            답장 <span className="font-normal text-gray-500 dark:text-white/55">(보낸 분의 "내가 보낸 의견"에 보여요)</span>
          </label>
          {/* 답장을 채워도 버튼을 남긴다 — 사라지면 아래 저장 버튼이 밀려 엉뚱한 곳을 누르게 된다 */}
          {REPLY_TEMPLATES[status] && (
            <button
              type="button"
              onClick={() => setReply(REPLY_TEMPLATES[status]!)}
              className="mt-2 inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-gray-100 dark:bg-white/[0.06] text-[13px] font-semibold text-gray-700 dark:text-white/75 hover:text-brand"
            >
              <I d={IC.pencil} size={13} />
              '{FEEDBACK_STATUS_KO[status]}' 문장으로 채우기
            </button>
          )}
          <textarea
            id={`fb-reply-${f.id}`}
            value={reply}
            onChange={(e) => setReply(e.target.value.slice(0, 3000))}
            rows={4}
            placeholder="예) 말씀해 주신 부분을 고쳤어요. 고맙습니다!"
            className="mt-2 w-full px-3.5 py-3 rounded-xl bg-gray-50 dark:bg-white/[0.04] border border-gray-200 dark:border-white/[0.09] text-[15px] leading-relaxed text-ink-strong placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:border-brand resize-y"
          />

          <label className={`mt-3 flex items-center gap-2.5 text-[14.5px] ${meaningful ? 'text-ink-strong' : 'text-gray-400 dark:text-white/35'}`}>
            <input
              type="checkbox"
              className="shrink-0 w-5 h-5 accent-[var(--brand)]"
              checked={notify && meaningful}
              disabled={!meaningful}
              onChange={(e) => setNotifyTouched(e.target.checked)}
            />
            {f.user_name}님께 알림 보내기
            <span className="text-[13px] text-gray-500 dark:text-white/50">(앱 알림함 + 푸시)</span>
          </label>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={() => void save()}
              className="h-12 px-6 rounded-xl bg-brand hover:bg-brand-dim text-white text-[15.5px] font-bold disabled:opacity-40 transition"
            >
              {saving ? '저장하는 중…' : notify && meaningful ? '저장하고 알리기' : '저장'}
            </button>
            {dirty && (
              <button
                type="button"
                onClick={() => {
                  setStatus(f.status)
                  setReply(f.admin_reply ?? '')
                  setNotifyTouched(null)
                }}
                className="h-12 px-4 rounded-xl text-[14.5px] font-semibold text-gray-600 dark:text-white/65 hover:bg-gray-100 dark:hover:bg-white/[0.05]"
              >
                되돌리기
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

const MobileDetailSheet = ({ f, onClose, ...a }: DetailActions & { f: FeedbackAdminItem; onClose: () => void }) => {
  useModalBackButton(onClose)
  return (
    <div className="lg:hidden fixed inset-0 z-[60] bg-background-light dark:bg-background-dark text-gray-900 dark:text-gray-100">
      <Detail f={f} onClose={onClose} {...a} />
    </div>
  )
}

// ── 데스크 ───────────────────────────────────────────────

export interface FeedbackDeskProps extends DetailActions {
  items: FeedbackAdminItem[]
  loading: boolean
  onBack: () => void
  /** 알림에서 ?id= 로 들어오면 그 의견을 먼저 연다 */
  initialId: number | null
  /** 최근 7일 동안 고친 의견 수 — 0 보다 크면 '이번 주 고친 것 알리기' 버튼이 선다 */
  weeklyFixedCount: number
  onAnnounceWeekly: () => void
}

const FeedbackDesk = ({ items, loading, onBack, initialId, weeklyFixedCount, onAnnounceWeekly, ...actions }: FeedbackDeskProps) => {
  const { t } = useLanguage()
  const searchRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [seg, setSeg] = useState<FeedbackSeg>(() => {
    const hit = initialId != null ? items.find((f) => f.id === initialId) : null
    return hit && !matchesSeg(hit, 'todo') ? 'all' : 'todo'
  })
  const [kind, setKind] = useState<FeedbackKind | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(initialId)
  const [sheetOpen, setSheetOpen] = useState(() => initialId != null && !isDesktop())

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((f) => {
      if (!matchesSeg(f, seg)) return false
      if (kind && f.kind !== kind) return false
      if (!q) return true
      return [f.user_name, f.content, f.admin_reply ?? '', f.page_path ?? ''].join('\n').toLowerCase().includes(q)
    })
  }, [items, seg, kind, search])

  const activeId = filtered.some((f) => f.id === selectedId) ? selectedId : (filtered[0]?.id ?? null)
  const selected = activeId != null ? (items.find((f) => f.id === activeId) ?? null) : null
  const sheetItem = sheetOpen ? (items.find((f) => f.id === selectedId) ?? null) : null

  const counts = useMemo(() => {
    const c: Record<FeedbackSeg, number> = { todo: 0, received: 0, checking: 0, done: 0, all: items.length }
    for (const f of items) {
      if (matchesSeg(f, 'todo')) c.todo++
      if (f.status === 'received') c.received++
      if (f.status === 'checking') c.checking++
      if (DONE.includes(f.status)) c.done++
    }
    return c
  }, [items])

  useDeskHotkeys({
    searchRef,
    canMove: filtered.length > 0,
    onMove: (dir) => {
      const i = filtered.findIndex((f) => f.id === activeId)
      const id = filtered[stepIndex(filtered.length, i, dir)].id
      setSelectedId(id)
      document.getElementById(`feedback-row-${id}`)?.scrollIntoView({ block: 'nearest' })
    },
  })

  const select = (id: number) => {
    setSelectedId(id)
    if (!isDesktop()) setSheetOpen(true)
  }

  const filtering = !!search || seg !== 'todo' || kind !== null
  const fixedCount = items.filter((f) => f.status === 'fixed').length

  return (
    <div className={DESK_PAGE_CLS}>
      <div className={DESK_FRAME_CLS}>
        <section className="flex flex-col lg:min-h-0 lg:border-r border-gray-200/70 dark:border-white/[0.07] lg:bg-white/60 dark:lg:bg-white/[0.015]">
          <div className="shrink-0 px-4 pt-4 lg:pt-5 pb-3 space-y-3">
            <div className="flex items-start gap-2">
              <button type="button" onClick={onBack} className="lg:hidden -ml-2 mt-0.5 p-1.5 rounded-xl text-gray-600 dark:text-white/70" aria-label="뒤로">
                <I d={IC.back} size={21} />
              </button>
              <div className="flex-1 min-w-0">
                <h1 className="text-[21px] font-extrabold tracking-[-0.02em] text-ink-strong">의견 데스크</h1>
                <p className="mt-0.5 text-[13.5px] text-gray-500 dark:text-white/55">
                  {counts.received > 0 ? (
                    <>새 의견 <b className="text-brand">{counts.received}</b>건이 기다려요</>
                  ) : (
                    '새로 온 의견은 다 살펴봤어요'
                  )}
                  {fixedCount > 0 && <> · 지금까지 {fixedCount}건 고쳤어요</>}
                </p>
              </div>
              {weeklyFixedCount > 0 && (
                <button
                  type="button"
                  onClick={onAnnounceWeekly}
                  title="최근 7일 동안 고친 것을 모아 전체 공지로 올려요"
                  className="shrink-0 inline-flex items-center gap-1.5 h-10 pl-3 pr-4 rounded-xl bg-brand hover:bg-brand-dim text-white text-[13.5px] font-bold shadow-[0_6px_16px_-6px_var(--brand-glow)] transition-colors"
                >
                  <I d={IC.bell} size={16} />
                  이번 주 고친 것 알리기 {weeklyFixedCount}
                </button>
              )}
            </div>

            <label className="relative block">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/40 pointer-events-none">
                <I d={IC.search} size={17} />
              </span>
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="이름 · 내용 · 화면 검색"
                className="w-full h-10 pl-9 pr-9 rounded-xl bg-gray-100 dark:bg-white/[0.06] text-[14px] text-ink-strong placeholder:text-gray-400 dark:placeholder:text-white/35 outline-none focus:ring-2 focus:ring-[var(--brand-glow)] focus:bg-white dark:focus:bg-white/[0.08] transition"
              />
              {search ? (
                <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-white/80" aria-label="검색어 지우기">
                  <I d={IC.close} size={14} />
                </button>
              ) : (
                <kbd className="hidden lg:block absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-gray-400 dark:text-white/35 border border-gray-300 dark:border-white/15 rounded px-1.5 leading-[18px]">/</kbd>
              )}
            </label>

            <div className="flex p-1 rounded-xl bg-gray-100 dark:bg-white/[0.06]">
              {SEGS.map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSeg(k)}
                  className={`flex-1 whitespace-nowrap px-1 h-8 rounded-lg text-[12.5px] font-semibold transition ${
                    seg === k ? 'bg-white dark:bg-white/[0.14] text-ink-strong shadow-sm' : 'text-gray-500 dark:text-white/55 hover:text-ink-strong'
                  }`}
                >
                  {l} <span className={seg === k ? 'text-brand' : ''}>{counts[k]}</span>
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 flex-wrap">
              {[null, ...KINDS].map((k) => (
                <button
                  key={k ?? 'all'}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`h-8 px-3 rounded-full text-[13px] font-semibold transition ${
                    kind === k
                      ? 'bg-[var(--brand-soft-strong)] text-brand'
                      : 'bg-gray-100 dark:bg-white/[0.05] text-gray-600 dark:text-white/60 hover:text-ink-strong'
                  }`}
                >
                  {k ? FEEDBACK_KIND_KO[k] : '모든 종류'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 lg:min-h-0 lg:overflow-y-auto px-2 pb-24 lg:pb-6">
            {loading ? (
              <div className="space-y-1 px-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-[92px] rounded-2xl bg-gray-100/70 dark:bg-white/[0.04] animate-pulse" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-[15px] font-bold text-ink-strong">
                  {filtering ? (seg === 'todo' && !search && !kind ? '할 일이 없어요. 다 살펴봤어요!' : '조건에 맞는 의견이 없어요') : '아직 들어온 의견이 없어요'}
                </p>
                {!filtering && (
                  <p className="mt-1 px-6 text-[13.5px] text-gray-500 dark:text-white/55 break-keep">
                    성도들이 전체 메뉴의 "불편한 점·고칠 점 알려주기"로 보내면 여기에 쌓여요
                  </p>
                )}
                {filtering && (
                  <button type="button" onClick={() => { setSearch(''); setSeg('all'); setKind(null) }} className="mt-2 text-[14px] font-semibold text-brand">
                    전체 보기
                  </button>
                )}
              </div>
            ) : (
              filtered.map((f) => (
                <Row key={f.id} f={f} active={f.id === activeId} onClick={() => select(f.id)} page={feedbackPageLabel(f.page_path, t)} />
              ))
            )}
          </div>
        </section>

        <section className="hidden lg:block min-h-0 bg-background-light dark:bg-background-dark">
          {selected ? (
            <Detail key={`${selected.id}:${selected.updated_at}`} f={selected} {...actions} />
          ) : (
            <div className="h-full grid place-items-center text-[14px] text-gray-500 dark:text-white/55">{loading ? '' : '왼쪽에서 의견을 골라 주세요'}</div>
          )}
        </section>
      </div>

      {sheetOpen && sheetItem && (
        <MobileDetailSheet key={`${sheetItem.id}:${sheetItem.updated_at}`} f={sheetItem} onClose={() => setSheetOpen(false)} {...actions} />
      )}
    </div>
  )
}

export default FeedbackDesk
