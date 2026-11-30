// 당회소식 관리 — 관리 데스크(시안 /#/dev/council?v=admin, 교회소식·주보 데스크와 같은 문법)
//
//   PC(lg+)  왼쪽 목록(연도 묶음, 큰 날짜 + 정기/임시 + 첫 결정 한 줄) / 오른쪽 상세(공개 스위치·수정·삭제
//            + 숫자 띠 + 성도 화면 카드 그대로) — 각자 스크롤, ↑↓ 이동, / 검색
//   모바일   목록 → 상세 한 화면(뒤로가기로 닫힘)
// 올리기·고치기는 CouncilComposer(2단 모달). 데이터·액션은 부모가 쥔다.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { CouncilMeetingCard, KindChip } from '../../News/components/CouncilSection'
import { councilDate, councilShortTitle, councilWeekday, type CouncilMeeting } from '../../../types/council'
import { I, Switch, TextBtn } from './deskBits'
import { DESK_IC } from './deskIcons'
import { DESK_PAGE_CLS, DESK_FRAME_CLS, useDeskHotkeys, stepIndex, isDesktop } from './deskUtils'

export type CouncilSeg = 'all' | 'published' | 'hidden'

const IC = {
  ...DESK_IC,
  history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></>,
}

// ── 목록 행 ──────────────────────────────────────────────

const Row = ({ m, active, onClick }: { m: CouncilMeeting; active: boolean; onClick: () => void }) => {
  const d = councilDate(m)
  return (
    <button
      id={`council-row-${m.id}`}
      type="button"
      onClick={onClick}
      aria-current={active}
      className={`w-full flex items-start gap-3 px-3 py-3 rounded-2xl text-left transition ${
        active ? 'lg:bg-[var(--brand-soft)] lg:ring-1 lg:ring-[var(--brand-glow)]' : ''
      } hover:bg-gray-50 dark:hover:bg-white/[0.04]`}
    >
      <span className={`shrink-0 w-[54px] text-center pt-0.5 ${m.is_published ? '' : 'opacity-50'}`}>
        <span className={`block text-[26px] leading-none font-extrabold tabular-nums tracking-tight ${active ? 'lg:text-brand text-ink-strong' : 'text-ink-strong'}`}>
          {d.getDate()}
        </span>
        <span className="block mt-1 whitespace-nowrap text-[12.5px] font-semibold text-gray-500 dark:text-white/55">
          {d.getMonth() + 1}월 · {councilWeekday(d)}
        </span>
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5">
          <span className={`truncate text-[15.5px] font-bold tracking-[-0.01em] ${m.is_published ? 'text-ink-strong' : 'text-gray-500 dark:text-white/50'}`}>
            {councilShortTitle(m)}
          </span>
          {m.kind === 'special' && <KindChip kind="special" />}
        </span>
        <span className="block mt-1 truncate text-[13.5px] text-gray-600 dark:text-white/65">
          {m.items[0]?.text ?? m.note.split('\n')[0] ?? ''}
        </span>
        <span className="mt-1.5 flex items-center gap-2.5 text-[13px] text-gray-500 dark:text-white/55">
          {!m.is_published && (
            <span className="inline-flex items-center h-[22px] px-2 rounded-md text-[12px] font-bold bg-gray-200/80 dark:bg-white/10 text-gray-600 dark:text-white/65">비공개</span>
          )}
          {m.items.length > 0 ? <span>결정 {m.items.length}건</span> : <span>메모만</span>}
          <span className="inline-flex items-center gap-1"><I d={IC.eye} size={14} />{m.views}</span>
        </span>
      </span>
    </button>
  )
}

// ── 상세 ─────────────────────────────────────────────────

interface DetailActions {
  onEdit: (m: CouncilMeeting) => void
  onTogglePublished: (m: CouncilMeeting) => void
  onDelete: (m: CouncilMeeting) => void
  onViewPublic: () => void
}

const Detail = ({ m, onClose, ...a }: DetailActions & { m: CouncilMeeting; onClose?: () => void }) => {
  const d = councilDate(m)
  const posted = new Date(m.created_at)
  const stats: [string, string, string][] = [
    ['결정', `${m.items.length}`, '건'],
    ['조회', `${m.views}`, '회'],
    ['회의일', `${d.getMonth() + 1}.${d.getDate()}`, councilWeekday(d)],
    ['올린 날', `${posted.getMonth() + 1}.${posted.getDate()}`, ''],
  ]
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="shrink-0 flex items-center gap-2 px-4 lg:px-5 h-[60px] border-b border-gray-200/70 dark:border-white/[0.07]">
        {onClose && (
          <button type="button" onClick={onClose} className="-ml-2 p-2 rounded-xl text-gray-600 dark:text-white/70" aria-label="목록으로">
            <I d={IC.back} size={20} />
          </button>
        )}
        <div className="flex items-center gap-2.5">
          <Switch on={m.is_published} onClick={() => a.onTogglePublished(m)} label="성도에게 공개" />
          <span className={`text-[14px] font-bold whitespace-nowrap ${m.is_published ? 'text-brand' : 'text-gray-500 dark:text-white/55'}`}>
            {m.is_published ? '공개 중' : '비공개'}
          </span>
        </div>
        <div className="flex-1" />
        <span className="hidden xl:contents">
          <TextBtn icon={IC.ext} label="성도 화면" onClick={a.onViewPublic} />
        </span>
        <span className="hidden sm:contents">
          <TextBtn icon={IC.trash} label="삭제" danger onClick={() => a.onDelete(m)} />
        </span>
        <button
          type="button"
          onClick={() => a.onEdit(m)}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-brand hover:bg-brand-dim text-white text-[13.5px] font-bold whitespace-nowrap transition"
        >
          <I d={IC.edit} size={15} />
          수정
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <dl className="grid grid-cols-4 mx-4 lg:mx-5 mt-5 rounded-2xl bg-gray-50 dark:bg-white/[0.04] divide-x divide-gray-200/70 dark:divide-white/[0.06]">
          {stats.map(([k, v, u]) => (
            <div key={k} className="px-3 lg:px-4 py-3 min-w-0">
              <dt className="text-[13px] font-semibold text-gray-500 dark:text-white/55">{k}</dt>
              <dd className="mt-0.5 text-ink-strong whitespace-nowrap">
                <span className="text-[22px] lg:text-[24px] font-extrabold tabular-nums tracking-tight">{v}</span>
                {u && <span className="ml-1 text-[13px] font-semibold text-gray-500 dark:text-white/55">{u}</span>}
              </dd>
            </div>
          ))}
        </dl>

        {!m.is_published && (
          <p className="mx-4 lg:mx-5 mt-3 rounded-xl bg-amber-50 dark:bg-amber-400/10 text-amber-800 dark:text-amber-200 text-[14px] font-medium px-4 py-2.5 break-keep">
            아직 성도들에게 안 보여요. 위 스위치를 켜면 바로 당회소식에 올라가요.
          </p>
        )}

        <div className="px-4 lg:px-5 pt-5 pb-8">
          <div className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-gray-500 dark:text-white/55">
            <I d={IC.eye} size={15} />
            성도에게 이렇게 보여요
          </div>
          <div className="max-w-[640px]">
            <CouncilMeetingCard meeting={m} eyebrow="당회소식" />
          </div>
          <div className="sm:hidden mt-4 flex gap-2">
            <button type="button" onClick={a.onViewPublic} className="flex-1 h-11 rounded-xl bg-gray-100 dark:bg-white/[0.06] text-[14px] font-semibold text-gray-700 dark:text-white/80">
              성도 화면에서 보기
            </button>
            <button type="button" onClick={() => a.onDelete(m)} className="h-11 px-5 rounded-xl text-[14px] font-semibold text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-500/10">
              삭제
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const MobileDetailSheet = ({ m, onClose, ...a }: DetailActions & { m: CouncilMeeting; onClose: () => void }) => {
  useModalBackButton(onClose)
  return (
    <div className="lg:hidden fixed inset-0 z-[60] bg-background-light dark:bg-background-dark text-gray-900 dark:text-gray-100">
      <Detail m={m} onClose={onClose} {...a} />
    </div>
  )
}

// ── 데스크 ───────────────────────────────────────────────

const SEGS: [CouncilSeg, string][] = [
  ['all', '전체'],
  ['published', '공개'],
  ['hidden', '비공개'],
]

export interface CouncilDeskProps extends DetailActions {
  items: CouncilMeeting[]
  loading: boolean
  onCreate: () => void
  onBack: () => void
  /** 예전 홈페이지(newchambit.net) 당회소식 게시판 글 옮기기 — 이미 옮긴 글은 건너뛴다 */
  onImportLegacy: () => void
  importing: boolean
}

const CouncilDesk = ({ items, loading, onCreate, onBack, onImportLegacy, importing, ...actions }: CouncilDeskProps) => {
  const searchRef = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [seg, setSeg] = useState<CouncilSeg>('all')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const sorted = useMemo(() => [...items].sort((a, b) => b.meeting_date.localeCompare(a.meeting_date)), [items])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return sorted.filter((m) => {
      if (seg === 'published' && !m.is_published) return false
      if (seg === 'hidden' && m.is_published) return false
      if (!q) return true
      return [m.meeting_date, m.note, ...m.items.map((it) => `${it.text} ${it.detail ?? ''}`)].join('\n').toLowerCase().includes(q)
    })
  }, [sorted, seg, search])

  const groups = useMemo(() => {
    const out: { y: number; list: CouncilMeeting[] }[] = []
    for (const m of filtered) {
      const y = councilDate(m).getFullYear()
      const last = out[out.length - 1]
      if (last?.y === y) last.list.push(m)
      else out.push({ y, list: [m] })
    }
    return out
  }, [filtered])

  const activeId = filtered.some((m) => m.id === selectedId) ? selectedId : (filtered[0]?.id ?? null)
  const selected = activeId != null ? (items.find((m) => m.id === activeId) ?? null) : null
  const sheetItem = sheetOpen ? (items.find((m) => m.id === selectedId) ?? null) : null

  const counts: Record<CouncilSeg, number> = {
    all: items.length,
    published: items.filter((m) => m.is_published).length,
    hidden: items.filter((m) => !m.is_published).length,
  }

  useDeskHotkeys({
    searchRef,
    canMove: filtered.length > 0,
    onMove: (dir) => {
      const i = filtered.findIndex((m) => m.id === activeId)
      const id = filtered[stepIndex(filtered.length, i, dir)].id
      setSelectedId(id)
      document.getElementById(`council-row-${id}`)?.scrollIntoView({ block: 'nearest' })
    },
  })

  const select = (id: number) => {
    setSelectedId(id)
    if (!isDesktop()) setSheetOpen(true)
  }

  const filtering = !!search || seg !== 'all'
  const thisYear = new Date().getFullYear()
  const yearCount = items.filter((m) => councilDate(m).getFullYear() === thisYear).length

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
                <h1 className="text-[21px] font-extrabold tracking-[-0.02em] text-ink-strong">당회소식</h1>
                <p className="mt-0.5 text-[13px] text-gray-500 dark:text-white/55">
                  올해 {yearCount}번 모였어요 · 누구나 볼 수 있어요
                </p>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={onImportLegacy}
                    disabled={importing}
                    className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-gray-500 dark:text-white/55 hover:text-brand disabled:opacity-60 transition-colors"
                  >
                    <I d={IC.history} size={14} className={importing ? 'animate-spin' : ''} />
                    <span className="underline underline-offset-2">{importing ? '예전 홈페이지에서 가져오는 중…' : '예전 홈페이지 새 글 가져오기'}</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onCreate}
                className="shrink-0 inline-flex items-center gap-1.5 h-10 pl-3 pr-4 rounded-xl bg-brand hover:bg-brand-dim text-white text-[14px] font-bold shadow-[0_6px_16px_-6px_var(--brand-glow)] transition-colors"
              >
                <I d={IC.plus} size={17} />
                당회 결정 올리기
              </button>
            </div>

            <label className="relative block">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/40 pointer-events-none">
                <I d={IC.search} size={17} />
              </span>
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="결정사항 검색"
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
                  className={`flex-1 whitespace-nowrap px-2 h-8 rounded-lg text-[13px] font-semibold transition ${
                    seg === k ? 'bg-white dark:bg-white/[0.14] text-ink-strong shadow-sm' : 'text-gray-500 dark:text-white/55 hover:text-ink-strong'
                  }`}
                >
                  {l} <span className={seg === k ? 'text-brand' : ''}>{counts[k]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 lg:min-h-0 lg:overflow-y-auto px-2 pb-24 lg:pb-6">
            {loading ? (
              <div className="space-y-1 px-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-[86px] rounded-2xl bg-gray-100/70 dark:bg-white/[0.04] animate-pulse" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-[15px] font-bold text-ink-strong">{filtering ? '조건에 맞는 당회가 없어요' : '아직 올린 당회소식이 없어요'}</p>
                {!filtering && (
                  <>
                    <p className="mt-1 px-6 text-[13.5px] text-gray-500 dark:text-white/55 break-keep">
                      예전 홈페이지의 당회소식 글을 한 번에 옮겨 올 수 있어요
                    </p>
                    <button
                      type="button"
                      onClick={onImportLegacy}
                      disabled={importing}
                      className="mt-4 inline-flex items-center gap-1.5 h-11 px-5 rounded-xl bg-[var(--brand-soft-strong)] text-brand text-[14px] font-bold disabled:opacity-60"
                    >
                      <I d={IC.history} size={16} className={importing ? 'animate-spin' : ''} />
                      {importing ? '가져오는 중… (1분쯤 걸려요)' : '예전 홈페이지에서 가져오기'}
                    </button>
                  </>
                )}
                {filtering && (
                  <button type="button" onClick={() => { setSearch(''); setSeg('all') }} className="mt-2 text-[14px] font-semibold text-brand">
                    검색·필터 지우기
                  </button>
                )}
              </div>
            ) : (
              groups.map((g) => (
                <YearGroup key={g.y} y={g.y} count={g.list.length}>
                  {g.list.map((m) => (
                    <Row key={m.id} m={m} active={m.id === activeId} onClick={() => select(m.id)} />
                  ))}
                </YearGroup>
              ))
            )}
          </div>
        </section>

        <section className="hidden lg:block min-h-0 bg-background-light dark:bg-background-dark">
          {selected ? (
            <Detail key={selected.id} m={selected} {...actions} />
          ) : (
            <div className="h-full grid place-items-center text-[14px] text-gray-500 dark:text-white/55">{loading ? '' : '왼쪽에서 당회를 골라 주세요'}</div>
          )}
        </section>
      </div>

      {sheetOpen && sheetItem && <MobileDetailSheet key={sheetItem.id} m={sheetItem} onClose={() => setSheetOpen(false)} {...actions} />}
    </div>
  )
}

const YearGroup = ({ y, count, children }: { y: number; count: number; children: ReactNode }) => (
  <div className="mb-2">
    <div className="sticky top-0 z-[1] px-3 py-1.5 flex items-baseline gap-2 bg-background-light/95 dark:bg-background-dark/95 lg:bg-white/90 dark:lg:bg-[#15151c]/95 backdrop-blur-sm">
      <span className="text-[14px] font-extrabold text-ink-strong tabular-nums">{y}년</span>
      <span className="text-[12.5px] font-semibold text-gray-500 dark:text-white/55">{count}번</span>
    </div>
    {children}
  </div>
)

export default CouncilDesk
