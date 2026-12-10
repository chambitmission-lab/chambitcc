// 화면 건강 — 성도 기기에서 난 화면 오류를 같은 오류끼리 묶어 본다(의견 데스크와 같은 문법)
//
//   PC(lg+)  왼쪽 목록(살펴볼 것/고쳤어요/무시/전체 + 기간 + 검색) / 오른쪽 상세(무슨 일·어디서·어떤 기기·
//            겪은 성도·버전 + 기술 정보 접기 + 처리: 고쳤어요 · 무시 · 다시 살펴보기) — ↑↓ 이동, / 검색
//   모바일   목록 → 상세 한 화면(뒤로가기로 닫힘)
// 데이터·저장은 부모(ClientErrorManagement)가 쥔다.
import { useMemo, useRef, useState } from 'react'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { useLanguage } from '../../../contexts/LanguageContext'
import { formatKstDateTime, timeAgo } from '../../../utils/date'
import { feedbackPageLabel } from '../../../utils/feedbackContext'
import { showToast } from '../../../utils/toast'
import {
  CLIENT_ERROR_KIND_DESC,
  CLIENT_ERROR_KIND_KO,
  CLIENT_ERROR_STATUS_KO,
  CLIENT_ERROR_STATUS_TONE,
  type ClientErrorGroup,
  type ClientErrorStatus,
  type ClientErrorSummary,
  type CountItem,
} from '../../../types/clientError'
import { I, TextBtn } from './deskBits'
import { DESK_IC as IC } from './deskIcons'
import { DESK_PAGE_CLS, DESK_FRAME_CLS, useDeskHotkeys, stepIndex, isDesktop } from './deskUtils'

export type ClientErrorSeg = ClientErrorStatus | 'all'

const SEGS: [ClientErrorSeg, string][] = [
  ['open', '살펴볼 것'],
  ['fixed', '고쳤어요'],
  ['ignored', '무시'],
  ['all', '전체'],
]
const PERIODS: [number, string][] = [
  [1, '하루'],
  [7, '일주일'],
  [30, '한 달'],
]

const DAY_MS = 24 * 60 * 60 * 1000
const isNew = (g: ClientErrorGroup) => Date.now() - new Date(g.first_seen).getTime() < DAY_MS

const StatusChip = ({ s }: { s: ClientErrorStatus }) => (
  <span className={`inline-flex items-center h-[24px] px-2 rounded-md text-[12.5px] font-bold whitespace-nowrap ${CLIENT_ERROR_STATUS_TONE[s]}`}>
    {CLIENT_ERROR_STATUS_KO[s]}
  </span>
)

const NewChip = () => (
  <span className="inline-flex items-center h-[20px] px-1.5 rounded-md bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-200 text-[11.5px] font-extrabold">
    새로 생김
  </span>
)

// ── 목록 행 ──────────────────────────────────────────────

const Row = ({ g, active, onClick, page }: { g: ClientErrorGroup; active: boolean; onClick: () => void; page: string | null }) => (
  <button
    id={`client-error-row-${g.id}`}
    type="button"
    onClick={onClick}
    aria-current={active}
    className={`w-full flex items-start gap-3 px-3 py-3 rounded-2xl text-left transition ${
      active ? 'lg:bg-[var(--brand-soft)] lg:ring-1 lg:ring-[var(--brand-glow)]' : ''
    } hover:bg-gray-50 dark:hover:bg-white/[0.04]`}
  >
    {/* 겪은 사람 수가 이 화면의 주인공 — 왼쪽에 크게 */}
    <span className="shrink-0 w-12 text-center">
      <span className="block text-[22px] leading-none font-extrabold text-ink-strong tabular-nums">{g.people}</span>
      <span className="block mt-1 text-[11.5px] font-semibold text-gray-500 dark:text-white/50">명</span>
    </span>
    <span className="flex-1 min-w-0">
      <span className="flex items-center gap-1.5">
        <span className="truncate text-[14.5px] font-bold text-ink-strong">{CLIENT_ERROR_KIND_KO[g.kind]}</span>
        {isNew(g) && <NewChip />}
        <span className="ml-auto shrink-0"><StatusChip s={g.status} /></span>
      </span>
      <span className="block mt-1 font-mono text-[12.5px] leading-snug text-gray-700 dark:text-white/70 line-clamp-2 break-all">{g.message}</span>
      <span className="mt-1.5 flex items-center gap-2 text-[12.5px] text-gray-500 dark:text-white/50">
        <span>{timeAgo(g.last_seen)}</span>
        <span>· {g.window_count}번</span>
        {page && <span className="truncate">· {page}</span>}
      </span>
    </span>
  </button>
)

// ── 상세 ─────────────────────────────────────────────────

interface DetailActions {
  onSetStatus: (g: ClientErrorGroup, status: ClientErrorStatus) => void
  onDelete: (g: ClientErrorGroup) => void
  onOpenPage: (path: string) => void
  saving: boolean
}

const CountList = ({ items, render }: { items: CountItem[]; render?: (label: string) => React.ReactNode }) =>
  items.length === 0 ? (
    <p className="text-[14px] text-gray-500 dark:text-white/50">기록이 없어요</p>
  ) : (
    <ul className="space-y-1.5">
      {items.map((c) => (
        <li key={c.label} className="flex items-center gap-2 text-[14.5px]">
          <span className="flex-1 min-w-0 truncate text-ink-strong">{render ? render(c.label) : c.label}</span>
          <span className="shrink-0 tabular-nums font-bold text-gray-600 dark:text-white/65">{c.count}번</span>
        </li>
      ))}
    </ul>
  )

const Box = ({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) => (
  <div className={`bg-gray-50 dark:bg-[#17171d] px-4 py-3.5 ${wide ? 'sm:col-span-2' : ''}`}>
    <h4 className="mb-2 text-[12.5px] font-semibold text-gray-500 dark:text-white/55">{title}</h4>
    {children}
  </div>
)

const STATUS_ACTIONS: { s: ClientErrorStatus; label: string; desc: string }[] = [
  { s: 'fixed', label: '고쳤어요', desc: '새 버전에서 또 나면 저절로 "살펴볼 것"으로 돌아와요' },
  { s: 'ignored', label: '무시', desc: '앱이 고칠 수 없는 오류예요. 더 쌓여도 알리지 않아요' },
  { s: 'open', label: '다시 살펴보기', desc: '목록 위로 올려 둬요' },
]

const Detail = ({ g, onClose, onSetStatus, onDelete, onOpenPage, saving }: DetailActions & { g: ClientErrorGroup; onClose?: () => void }) => {
  const { t } = useLanguage()

  const copyForFix = async () => {
    const text = [
      `[화면 오류] ${CLIENT_ERROR_KIND_KO[g.kind]} · ${g.people}명 · ${g.window_count}번`,
      `메시지: ${g.message}`,
      `화면: ${g.pages.map((p) => `${p.label}(${p.count})`).join(', ') || '-'}`,
      `기기: ${g.browsers.map((b) => `${b.label}(${b.count})`).join(', ') || '-'}`,
      `버전: ${g.versions.map((v) => `${v.label}(${v.count})`).join(', ') || '-'}`,
      g.sample_user_agent ? `UA: ${g.sample_user_agent}` : '',
      '',
      g.stack ?? '(스택 없음)',
    ].filter((l) => l !== '').join('\n')
    try {
      await navigator.clipboard.writeText(text)
      showToast('고칠 때 쓸 정보를 복사했어요', 'success')
    } catch {
      showToast('복사하지 못했어요', 'error')
    }
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="shrink-0 flex items-center gap-2 px-4 lg:px-5 h-[60px] border-b border-gray-200/70 dark:border-white/[0.07]">
        {onClose && (
          <button type="button" onClick={onClose} className="-ml-2 p-2 rounded-xl text-gray-600 dark:text-white/70" aria-label="목록으로">
            <I d={IC.back} size={20} />
          </button>
        )}
        <StatusChip s={g.status} />
        <span className="text-[13.5px] text-gray-500 dark:text-white/55 truncate">
          {g.handled_by_name ? `${g.handled_by_name}님이 마지막으로 손봤어요` : '아직 아무도 손대지 않았어요'}
        </span>
        <div className="flex-1" />
        <TextBtn icon={IC.copy} label="복사" onClick={() => void copyForFix()} />
        <TextBtn icon={IC.trash} label="삭제" danger onClick={() => onDelete(g)} />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 lg:px-6 pt-5 pb-10 space-y-5">
        {/* 무슨 일 */}
        <section>
          <div className="flex items-center gap-2">
            <h2 className="text-[19px] font-extrabold text-ink-strong">{CLIENT_ERROR_KIND_KO[g.kind]}</h2>
            {isNew(g) && <NewChip />}
          </div>
          <p className="mt-1 text-[14.5px] text-gray-600 dark:text-white/65 break-keep">{CLIENT_ERROR_KIND_DESC[g.kind]}</p>
          <p className="mt-3 px-3.5 py-3 rounded-xl bg-gray-50 dark:bg-white/[0.04] border border-gray-200/80 dark:border-white/[0.08] font-mono text-[13px] leading-relaxed text-ink-strong break-all">
            {g.message}
          </p>
        </section>

        {/* 숫자 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            ['겪은 사람', `${g.people}명`],
            ['이 기간', `${g.window_count}번`],
            ['지금까지', `${g.total_count}번`],
            ['마지막', timeAgo(g.last_seen)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-gray-200/80 dark:border-white/[0.08] px-3 py-2.5">
              <p className="text-[12px] font-semibold text-gray-500 dark:text-white/55">{k}</p>
              <p className="mt-0.5 text-[18px] font-extrabold text-ink-strong tabular-nums">{v}</p>
            </div>
          ))}
        </div>
        <p className="-mt-3 text-[12.5px] text-gray-500 dark:text-white/50">
          처음 본 때 {formatKstDateTime(g.first_seen)} · 마지막 {formatKstDateTime(g.last_seen)}
        </p>

        {/* 어디서 · 무엇으로 · 누가 */}
        <div className="grid sm:grid-cols-2 gap-px rounded-2xl overflow-hidden bg-gray-200/70 dark:bg-white/[0.06]">
          <Box title="난 화면">
            <CountList
              items={g.pages}
              render={(path) => (
                <button type="button" onClick={() => onOpenPage(path)} className="text-left hover:text-brand hover:underline underline-offset-2">
                  <b className="font-semibold">{feedbackPageLabel(path, t) ?? '화면'}</b>{' '}
                  <span className="text-gray-500 dark:text-white/50 break-all">{path}</span>
                </button>
              )}
            />
          </Box>
          <Box title="기기">
            <CountList items={g.browsers} />
          </Box>
          <Box title="앱 버전(배포)">
            <CountList items={g.versions} render={(v) => <span className="font-mono text-[13px]">{v}</span>} />
            {g.fixed_version && (
              <p className="mt-2 text-[12.5px] text-gray-500 dark:text-white/50">
                <span className="font-mono">{g.fixed_version}</span> 에서 고쳤다고 표시했어요
              </p>
            )}
          </Box>
          <Box title="겪은 성도 (로그인한 분만)">
            {g.affected_users.length === 0 ? (
              <p className="text-[14px] text-gray-500 dark:text-white/50">로그인하지 않은 분들이에요</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {g.affected_users.map((u) => (
                  <span key={u.id} className="inline-flex items-center h-8 px-3 rounded-full bg-white dark:bg-white/[0.07] border border-gray-200 dark:border-white/[0.1] text-[14px] font-semibold text-ink-strong">
                    {u.name}
                  </span>
                ))}
              </div>
            )}
            <p className="mt-2 text-[12.5px] text-gray-500 dark:text-white/50 break-keep">고친 뒤 이분들께 다시 써 보시라고 연락드리면 좋아요</p>
          </Box>
        </div>

        {/* 기술 정보 — 고칠 때만 */}
        <details className="group rounded-2xl border border-gray-200/80 dark:border-white/[0.09]">
          <summary className="cursor-pointer select-none list-none flex items-center gap-2 px-4 py-3 text-[14.5px] font-bold text-ink-strong">
            <I d={IC.down} size={16} className="transition-transform group-open:rotate-180" />
            고칠 때 보는 기술 정보
          </summary>
          <div className="px-4 pb-4 space-y-3">
            {g.sample_user_agent && (
              <p className="text-[12.5px] text-gray-600 dark:text-white/60 break-all">
                <b>UA</b> {g.sample_user_agent} {g.sample_viewport && <span>· {g.sample_viewport}</span>}
              </p>
            )}
            <pre className="max-h-[360px] overflow-auto p-3 rounded-xl bg-gray-900 text-gray-100 text-[12px] leading-relaxed whitespace-pre-wrap break-all">
              {g.stack ?? '스택 정보가 없어요'}
            </pre>
          </div>
        </details>

        {/* 처리 */}
        <section className="rounded-2xl border border-gray-200/80 dark:border-white/[0.09] p-4 lg:p-5">
          <h3 className="text-[16px] font-extrabold text-ink-strong">처리하기</h3>
          <div className="mt-3 grid sm:grid-cols-3 gap-2">
            {STATUS_ACTIONS.map(({ s, label, desc }) => {
              const current = g.status === s
              return (
                <button
                  key={s}
                  type="button"
                  disabled={current || saving}
                  onClick={() => onSetStatus(g, s)}
                  className={`px-3 py-2.5 rounded-xl border-2 text-left transition disabled:cursor-default ${
                    current ? 'border-brand bg-[var(--brand-soft)]' : 'border-gray-200 dark:border-white/[0.1] hover:border-[var(--brand-glow)] disabled:opacity-50'
                  }`}
                >
                  {/* 지금 '살펴볼 것'이면 '다시 살펴보기'가 아니라 지금 상태로 읽혀야 한다 */}
                  <span className="block text-[15px] font-bold text-ink-strong">{current && s === 'open' ? '살펴보는 중' : label}{current && ' ✓'}</span>
                  <span className="block text-[12px] text-gray-500 dark:text-white/55 break-keep">{desc}</span>
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}

const MobileDetailSheet = ({ g, onClose, ...a }: DetailActions & { g: ClientErrorGroup; onClose: () => void }) => {
  useModalBackButton(onClose)
  return (
    <div className="lg:hidden fixed inset-0 z-[60] bg-background-light dark:bg-background-dark text-gray-900 dark:text-gray-100">
      <Detail g={g} onClose={onClose} {...a} />
    </div>
  )
}

// ── 데스크 ───────────────────────────────────────────────

export interface ClientErrorDeskProps extends DetailActions {
  items: ClientErrorGroup[]
  summary: ClientErrorSummary | null
  loading: boolean
  days: number
  onDaysChange: (days: number) => void
  onBack: () => void
}

const matchesSeg = (g: ClientErrorGroup, seg: ClientErrorSeg) => seg === 'all' || g.status === seg

const ClientErrorDesk = ({ items, summary, loading, days, onDaysChange, onBack, ...actions }: ClientErrorDeskProps) => {
  const { t } = useLanguage()
  const searchRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [seg, setSeg] = useState<ClientErrorSeg>('open')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((g) => {
      if (!matchesSeg(g, seg)) return false
      if (!q) return true
      return [g.message, CLIENT_ERROR_KIND_KO[g.kind], ...g.pages.map((p) => p.label), ...g.affected_users.map((u) => u.name)]
        .join('\n')
        .toLowerCase()
        .includes(q)
    })
  }, [items, seg, search])

  const activeId = filtered.some((g) => g.id === selectedId) ? selectedId : (filtered[0]?.id ?? null)
  const selected = activeId != null ? (items.find((g) => g.id === activeId) ?? null) : null
  const sheetItem = sheetOpen ? (items.find((g) => g.id === selectedId) ?? null) : null

  const counts = useMemo(() => {
    const c: Record<ClientErrorSeg, number> = { open: 0, fixed: 0, ignored: 0, all: items.length }
    for (const g of items) c[g.status]++
    return c
  }, [items])

  useDeskHotkeys({
    searchRef,
    canMove: filtered.length > 0,
    onMove: (dir) => {
      const i = filtered.findIndex((g) => g.id === activeId)
      const id = filtered[stepIndex(filtered.length, i, dir)].id
      setSelectedId(id)
      document.getElementById(`client-error-row-${id}`)?.scrollIntoView({ block: 'nearest' })
    },
  })

  const select = (id: number) => {
    setSelectedId(id)
    if (!isDesktop()) setSheetOpen(true)
  }

  const filtering = !!search || seg !== 'open'
  const headline = !summary
    ? ' '
    : summary.people_24h > 0
      ? <>지난 하루 <b className="text-brand">{summary.people_24h}명</b>이 화면 오류를 겪었어요</>
      : '지난 하루 성도들 화면은 조용했어요'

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
                <h1 className="text-[21px] font-extrabold tracking-[-0.02em] text-ink-strong">화면 건강</h1>
                <p className="mt-0.5 text-[13.5px] text-gray-500 dark:text-white/55">
                  {headline}
                  {summary && summary.new_groups_24h > 0 && <> · 새로 생긴 오류 {summary.new_groups_24h}가지</>}
                </p>
              </div>
            </div>

            <label className="relative block">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/40 pointer-events-none">
                <I d={IC.search} size={17} />
              </span>
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="메시지 · 화면 · 성도 이름 검색"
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

            <div className="flex items-center gap-1.5">
              <span className="text-[12.5px] font-semibold text-gray-500 dark:text-white/50 mr-1">기간</span>
              {PERIODS.map(([d, l]) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onDaysChange(d)}
                  className={`h-8 px-3 rounded-full text-[13px] font-semibold transition ${
                    days === d
                      ? 'bg-[var(--brand-soft-strong)] text-brand'
                      : 'bg-gray-100 dark:bg-white/[0.05] text-gray-600 dark:text-white/60 hover:text-ink-strong'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 lg:min-h-0 lg:overflow-y-auto px-2 pb-24 lg:pb-6">
            {loading ? (
              <div className="space-y-1 px-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-[88px] rounded-2xl bg-gray-100/70 dark:bg-white/[0.04] animate-pulse" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-[15px] font-bold text-ink-strong">
                  {seg === 'open' && !search ? '살펴볼 오류가 없어요' : '조건에 맞는 오류가 없어요'}
                </p>
                <p className="mt-1 px-6 text-[13.5px] text-gray-500 dark:text-white/55 break-keep">
                  성도 기기에서 화면 오류가 나면 앱이 스스로 여기로 보내요
                </p>
                {filtering && (
                  <button type="button" onClick={() => { setSearch(''); setSeg('all') }} className="mt-2 text-[14px] font-semibold text-brand">
                    전체 보기
                  </button>
                )}
              </div>
            ) : (
              filtered.map((g) => (
                <Row
                  key={g.id}
                  g={g}
                  active={g.id === activeId}
                  onClick={() => select(g.id)}
                  page={g.pages[0] ? feedbackPageLabel(g.pages[0].label, t) : null}
                />
              ))
            )}
          </div>
        </section>

        <section className="hidden lg:block min-h-0 bg-background-light dark:bg-background-dark">
          {selected ? (
            <Detail key={`${selected.id}:${selected.status}`} g={selected} {...actions} />
          ) : (
            <div className="h-full grid place-items-center text-[14px] text-gray-500 dark:text-white/55">{loading ? '' : '왼쪽에서 오류를 골라 주세요'}</div>
          )}
        </section>
      </div>

      {sheetOpen && sheetItem && (
        <MobileDetailSheet key={`${sheetItem.id}:${sheetItem.status}`} g={sheetItem} onClose={() => setSheetOpen(false)} {...actions} />
      )}
    </div>
  )
}

export default ClientErrorDesk
