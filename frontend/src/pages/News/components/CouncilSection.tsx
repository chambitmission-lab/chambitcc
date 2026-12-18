// 당회소식 섹션 (/news?tab=council 본문) — 시안 /#/dev/council
//
// 레거시는 번호·작성자·조회수 표 게시판이라 제목("○월 정기 당회 결정사항 공지")만 47줄 늘어서
// 무엇이 정해졌는지는 하나씩 열어 봐야 알았다. 여기선
//  ① 가장 최근 당회 결정을 위에 펼친 채로(번호 목록) — 이번에 정해진 일을 바로 읽는다
//  ② 지난 당회는 연도로 묶은 목록, 누르면 그 자리에서 결정사항이 펼쳐진다
//  ③ 검색은 결정사항 본문까지 — '세례' '성찬' 처럼 찾으면 맞는 항목만 표시해 펼친다
// 어르신도 읽는 화면이라 결정사항은 16px 이상, 회색 작은 메타를 쓰지 않는다.
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { countCouncilView } from '../../../api/council'
import { useCouncil } from '../../../hooks/useCouncil'
import {
  COUNCIL_KIND_LABEL,
  councilDate,
  councilDotDate,
  councilShortTitle,
  councilTitle,
  councilWeekday,
  type CouncilItem,
  type CouncilMeeting,
} from '../../../types/council'

// ── 작은 조각 ────────────────────────────────────────────

const Svg = ({ d, size = 16, className = '' }: { d: ReactNode; size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    {d}
  </svg>
)
const IC = {
  search: <><circle cx="11" cy="11" r="7.5" /><path d="M21 21l-4.6-4.6" /></>,
  close: <path d="M18 6L6 18M6 6l12 12" />,
  down: <path d="M6 9l6 6 6-6" />,
  eye: <><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  note: <><path d="M5 4h14v16H5z" /><path d="M9 9h6M9 13h6M9 17h3" /></>,
}

export const KindChip = ({ kind }: { kind: CouncilMeeting['kind'] }) => (
  <span
    className={`inline-flex items-center shrink-0 h-[24px] px-2 rounded-lg text-[13px] font-bold ${
      kind === 'special'
        ? 'bg-[var(--brand-soft-strong)] text-brand'
        : 'bg-gray-100 dark:bg-white/[0.08] text-gray-700 dark:text-white/75'
    }`}
  >
    {COUNCIL_KIND_LABEL[kind]}
  </span>
)

/** 검색어 강조 */
const Hl = ({ text, q }: { text: string; q: string }) => {
  if (!q) return <>{text}</>
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-[var(--brand-soft-strong)] text-brand rounded px-0.5">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  )
}

/** 결정사항 번호 목록 — 최근 카드·펼친 행·관리 미리보기가 같이 쓴다 */
export const CouncilItemList = ({ items, q = '', start = 1 }: { items: (CouncilItem & { n?: number })[]; q?: string; start?: number }) => (
  <ol className="space-y-3.5">
    {items.map((it, i) => (
      <li key={i} className="flex gap-3">
        <span className="shrink-0 mt-[1px] w-7 h-7 rounded-full bg-brand text-white text-[14px] font-extrabold tabular-nums grid place-items-center">
          {it.n ?? start + i}
        </span>
        <div className="flex-1 min-w-0 pt-[2px]">
          <p className="text-[16.5px] lg:text-[17px] leading-[1.6] font-semibold text-ink-strong break-keep">
            <Hl text={it.text} q={q} />
          </p>
          {it.detail && (
            <p className="mt-1 text-[15px] leading-[1.65] text-gray-700 dark:text-white/75 whitespace-pre-line break-keep">
              <Hl text={it.detail} q={q} />
            </p>
          )}
        </div>
      </li>
    ))}
  </ol>
)

const Note = ({ note }: { note: string }) => (
  <div className="mt-4 flex gap-2.5 rounded-2xl bg-gray-50 dark:bg-white/[0.04] px-4 py-3">
    <Svg d={IC.note} size={17} className="shrink-0 mt-[3px] text-gray-500 dark:text-white/55" />
    <p className="text-[15px] leading-[1.7] text-gray-800 dark:text-white/80 whitespace-pre-line break-keep">{note}</p>
  </div>
)

/** 항목으로 나뉘지 않은 글(레거시 일부) — 본문처럼 읽게 메모 상자 없이 */
const PlainNote = ({ note }: { note: string }) => (
  <p className="text-[16px] leading-[1.75] text-ink-strong whitespace-pre-line break-keep">{note}</p>
)

// ── 가장 최근 당회 카드 ──────────────────────────────────

/**
 * 당회 한 번을 통째로 — /news 맨 위 '가장 최근 당회'와 관리 화면 미리보기가 같은 카드를 쓴다.
 * 오른쪽 위 '당회' 둥근 도장은 레거시 공문 결의 도장을 옮겨 온 것(장식 아님 — 공식 결정이라는 표시).
 */
export const CouncilMeetingCard = ({ meeting, eyebrow = '가장 최근 당회' }: { meeting: CouncilMeeting; eyebrow?: string }) => {
  const d = councilDate(meeting)
  const posted = new Date(meeting.created_at)
  // 관리 화면 미리보기와 함께 여러 장 뜰 수 있어 필터 id를 카드마다 따로 둔다(useId의 ':'는 url()에서 깨져 뺀다)
  const inkId = `council-ink-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <article className="relative rounded-3xl bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] shadow-[0_10px_30px_-18px_rgba(20,60,140,0.35)] overflow-hidden">
      {/* 머리 띠 = 붓 한 획(2026-12-18 B안). 카드 맨 윗선에 붙여 왼쪽 끝에서 오른쪽 끝까지 긋는다 — 둥근 모서리가 양 끝을 잘라 카드의 일부처럼.
        * 왼쪽은 눌러 시작한 진한 속 획(오른쪽으로 갈수록 마스크로 옅어짐), 그 아래 깔린 마른 붓 결이 오른쪽 끝까지 갈라지며 닿는다.
        * 붓털 결 = 가로로 길게 늘인 잡음을 문턱으로 잘라 획에 구멍을 낸 것, 가장자리는 살짝 흔든다. 좌우 -12는 흔들림에 끝이 비지 않게 넉넉히 */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 24"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 w-full h-[16px] lg:h-[18px] overflow-visible pointer-events-none"
      >
        <defs>
          <filter id={`${inkId}-dry`} x="-2%" y="-60%" width="104%" height="220%">
            <feTurbulence type="fractalNoise" baseFrequency="0.003 0.42" numOctaves="2" seed="4" result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 10 -4.2" result="streak" />
            <feComposite in="SourceGraphic" in2="streak" operator="in" result="dry" />
            <feTurbulence type="fractalNoise" baseFrequency="0.018 0.22" numOctaves="2" seed="2" result="e" />
            <feDisplacementMap in="dry" in2="e" scale="3.2" />
          </filter>
          <filter id={`${inkId}-core`} x="-2%" y="-60%" width="104%" height="220%">
            <feTurbulence type="fractalNoise" baseFrequency="0.018 0.22" numOctaves="2" seed="2" result="e" />
            <feDisplacementMap in="SourceGraphic" in2="e" scale="3.2" />
          </filter>
          <linearGradient id={`${inkId}-fade`} x1="0" y1="0" x2="600" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.5" stopColor="#fff" />
            <stop offset="0.9" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id={`${inkId}-mask`} maskUnits="userSpaceOnUse" x="-20" y="-10" width="640" height="50">
            <rect x="-20" y="-10" width="640" height="50" fill={`url(#${inkId}-fade)`} />
          </mask>
        </defs>
        <path
          filter={`url(#${inkId}-dry)`}
          className="fill-brand"
          d="M-12 -6 H612 V10 C480 12 300 16 120 19 C50 20.5 10 21 -12 21 Z"
        />
        <g mask={`url(#${inkId}-mask)`}>
          <path
            filter={`url(#${inkId}-core)`}
            className="fill-brand"
            d="M-12 -6 H612 V8 C480 10 300 14 120 17 C50 18 10 18.5 -12 19 Z"
          />
        </g>
      </svg>
      <span
        aria-hidden="true"
        className="absolute right-4 top-7 lg:right-6 lg:top-8 w-[54px] h-[54px] lg:w-[62px] lg:h-[62px] rounded-full border-[2.5px] border-brand/55 text-brand/70 grid place-items-center rotate-[-12deg] select-none"
      >
        <span className="w-[44px] h-[44px] lg:w-[51px] lg:h-[51px] rounded-full border border-brand/40 grid place-items-center text-[14px] lg:text-[15.5px] font-extrabold tracking-[0.08em] leading-none">
          당회
        </span>
      </span>

      <header className="px-5 pt-8 lg:px-7 lg:pt-9 pr-[84px] lg:pr-[100px]">
        <p className="text-[13.5px] font-bold text-brand">{eyebrow}</p>
        <h2 className="mt-1 text-[21px] lg:text-[24px] font-extrabold tracking-[-0.02em] text-ink-strong leading-snug break-keep">
          {councilTitle(meeting)}
        </h2>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14.5px] font-semibold text-gray-700 dark:text-white/75">
          <KindChip kind={meeting.kind} />
          <span>{councilDotDate(d)} 모임</span>
        </p>
      </header>

      <div className="mx-5 lg:mx-7 mt-5 border-t border-dashed border-gray-200 dark:border-white/10" />

      <div className="px-5 lg:px-7 pt-5 pb-5">
        {meeting.items.length > 0 ? (
          <CouncilItemList items={meeting.items} />
        ) : (
          !meeting.note && <p className="text-[15px] text-gray-600 dark:text-white/65">결정사항이 아직 없어요.</p>
        )}
        {meeting.note && (meeting.items.length > 0 ? <Note note={meeting.note} /> : <PlainNote note={meeting.note} />)}
      </div>

      <footer className="px-5 lg:px-7 py-3 bg-gray-50/80 dark:bg-white/[0.03] flex items-center gap-3 text-[13.5px] font-medium text-gray-600 dark:text-white/60">
        <span>
          {posted.getMonth() + 1}월 {posted.getDate()}일 올림
        </span>
        <span className="inline-flex items-center gap-1">
          <Svg d={IC.eye} size={14} />
          {meeting.views}
        </span>
        {meeting.items.length > 0 && <span className="ml-auto">결정 {meeting.items.length}건</span>}
      </footer>
    </article>
  )
}

// ── 지난 당회 한 줄 ──────────────────────────────────────

interface Matched {
  meeting: CouncilMeeting
  /** 검색 중일 때 맞은 항목(번호 유지). 검색이 아니면 null */
  hits: (CouncilItem & { n: number })[] | null
  noteHit: boolean
}

const MeetingRow = ({ m, open, onToggle, q }: { m: Matched; open: boolean; onToggle: () => void; q: string }) => {
  const { meeting, hits } = m
  const d = councilDate(meeting)
  const first = meeting.items[0]?.text ?? meeting.note.split('\n')[0] ?? ''
  const shown = hits ?? meeting.items
  return (
    <li className={`rounded-2xl transition-colors ${open ? 'bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08]' : 'border border-transparent'}`}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-start gap-3 px-3 py-3.5 text-left rounded-2xl hover:bg-white/70 dark:hover:bg-white/[0.03]"
      >
        <span className="shrink-0 w-[54px] text-center">
          <span className="block text-[26px] leading-none font-extrabold tabular-nums tracking-tight text-ink-strong">{d.getDate()}</span>
          <span className="block mt-1 text-[13px] font-semibold text-gray-600 dark:text-white/60 whitespace-nowrap">
            {d.getMonth() + 1}월 · {councilWeekday(d)}
          </span>
        </span>
        <span className="flex-1 min-w-0 pt-0.5">
          <span className="flex items-center gap-1.5">
            <span className="text-[16.5px] font-bold text-ink-strong tracking-[-0.01em] truncate">
              {councilShortTitle(meeting)}
            </span>
            {meeting.kind === 'special' && <KindChip kind="special" />}
          </span>
          {!open && (
            <span className="mt-1 block text-[14.5px] text-gray-700 dark:text-white/70 truncate">
              {hits ? (
                <>
                  <span className="font-bold text-brand">찾은 결정 {hits.length}건</span>
                  {hits[0] && <> · {hits[0].text}</>}
                </>
              ) : (
                meeting.items.length > 0 ? (
                  <>
                    결정 {meeting.items.length}건{first && <> · {first}</>}
                  </>
                ) : (
                  first
                )
              )}
            </span>
          )}
        </span>
        <Svg d={IC.down} size={20} className={`shrink-0 mt-1.5 text-gray-500 dark:text-white/50 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-4 pb-5 pt-1 lg:pl-[78px] lg:pr-6">
          {hits && hits.length < meeting.items.length && (
            <p className="mb-3 text-[13.5px] font-semibold text-gray-600 dark:text-white/60">
              '{q}' 들어간 결정만 보여요 · 전체 {meeting.items.length}건
            </p>
          )}
          {shown.length > 0 && <CouncilItemList items={shown} q={q} />}
          {meeting.note && (!hits || m.noteHit) &&
            (meeting.items.length > 0 ? <Note note={meeting.note} /> : <PlainNote note={meeting.note} />)}
        </div>
      )}
    </li>
  )
}

// ── 섹션 ─────────────────────────────────────────────────

// 조회수 — 같은 탭(브라우저 세션)에서 한 당회는 한 번만 센다
const SEEN_KEY = 'council-viewed'
const markViewed = (id: number) => {
  try {
    const seen: number[] = JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? '[]')
    if (seen.includes(id)) return
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen, id]))
  } catch {
    /* 저장소를 못 쓰면 그냥 센다 */
  }
  void countCouncilView(id)
}

interface BoardProps {
  meetings: CouncilMeeting[]
  loading?: boolean
  error?: boolean
  /** 당회 하나를 읽었을 때(최근 카드가 보이거나 지난 당회를 펼칠 때) — 조회수 */
  onView?: (id: number) => void
}

/** 화면만 — 데이터는 props(시안·관리 미리보기도 이걸 쓴다) */
export const CouncilBoard = ({ meetings, loading = false, error = false, onView }: BoardProps) => {
  const [query, setQuery] = useState('')
  const [openIds, setOpenIds] = useState<Set<number>>(new Set())
  const q = query.trim()

  const sorted = useMemo(
    () => [...meetings].filter((m) => m.is_published).sort((a, b) => b.meeting_date.localeCompare(a.meeting_date)),
    [meetings],
  )
  const latest = sorted[0]

  // 검색 중엔 최근 카드도 목록에 넣어 함께 찾는다
  const rows: Matched[] = useMemo(() => {
    if (!q) return sorted.slice(1).map((meeting) => ({ meeting, hits: null, noteHit: false }))
    const lq = q.toLowerCase()
    const out: Matched[] = []
    for (const meeting of sorted) {
      const hits = meeting.items
        .map((it, i) => ({ ...it, n: i + 1 }))
        .filter((it) => `${it.text}\n${it.detail ?? ''}`.toLowerCase().includes(lq))
      const noteHit = meeting.note.toLowerCase().includes(lq)
      const titleHit = councilTitle(meeting).includes(q)
      // 결정사항에서 못 찾고 제목·메모에서만 찾았으면 당회를 통째로 보여 준다
      if (hits.length || noteHit || titleHit) out.push({ meeting, hits: hits.length ? hits : null, noteHit: noteHit || !hits.length })
    }
    return out
  }, [sorted, q])

  const groups = useMemo(() => {
    const out: { y: number; rows: Matched[] }[] = []
    for (const r of rows) {
      const y = councilDate(r.meeting).getFullYear()
      const last = out[out.length - 1]
      if (last?.y === y) last.rows.push(r)
      else out.push({ y, rows: [r] })
    }
    return out
  }, [rows])

  useEffect(() => {
    if (latest) onView?.(latest.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest?.id])

  const toggle = (id: number) =>
    setOpenIds((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else {
        n.add(id)
        if (!q) onView?.(id)
      }
      return n
    })

  if (loading) {
    return (
      <div className="px-4 pt-3 pb-8 lg:px-6 lg:pt-4 space-y-3">
        <div className="h-[360px] rounded-3xl bg-gray-200/70 dark:bg-white/[0.06] animate-pulse" />
        <div className="h-[72px] rounded-2xl bg-gray-200/50 dark:bg-white/[0.04] animate-pulse" />
        <div className="h-[72px] rounded-2xl bg-gray-200/50 dark:bg-white/[0.04] animate-pulse" />
      </div>
    )
  }

  if (!latest) {
    return (
      <div className="px-4 pt-3 pb-8 lg:px-6 lg:pt-4">
        <div className="rounded-2xl bg-white/80 dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] py-12 px-6 text-center">
          <p className="text-ink-strong text-[16px] font-bold">
            {error ? '당회소식을 불러오지 못했어요' : '아직 올라온 당회소식이 없어요'}
          </p>
          {error && <p className="mt-1 text-[14.5px] text-gray-600 dark:text-white/65">잠시 뒤 다시 열어 주세요</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 pt-3 pb-10 lg:px-6 lg:pt-4">
      <p className="mb-4 text-[14.5px] leading-[1.65] text-gray-700 dark:text-white/70 break-keep">
        당회는 담임목사님과 장로님들이 모여 교회의 일을 기도로 의논하고 정하는 모임이에요.
      </p>

      {!q && <CouncilMeetingCard meeting={latest} />}

      <div className={`${q ? '' : 'mt-8'} flex items-center gap-3`}>
        <h3 className="text-[18px] font-extrabold tracking-[-0.01em] text-ink-strong whitespace-nowrap">
          {q ? '찾은 당회' : '지난 당회'}
        </h3>
        <label className="relative flex-1 max-w-[340px] ml-auto">
          <Svg d={IC.search} size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-white/45 pointer-events-none" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setOpenIds(new Set())
            }}
            placeholder="결정사항 찾기 (예: 세례, 성찬)"
            className="w-full h-11 pl-9 pr-9 rounded-xl bg-white dark:bg-white/[0.06] border border-gray-200 dark:border-white/10 text-[15px] text-ink-strong placeholder:text-gray-500 dark:placeholder:text-white/40 outline-none focus:border-brand transition-colors"
          />
          {query && (
            <button type="button" onClick={() => { setQuery(''); setOpenIds(new Set()) }} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-gray-500 hover:text-ink-strong" aria-label="검색어 지우기">
              <Svg d={IC.close} size={15} />
            </button>
          )}
        </label>
      </div>

      {groups.length === 0 ? (
        <p className="mt-8 text-center text-[15.5px] font-semibold text-gray-700 dark:text-white/70">
          '{q}' 들어간 결정사항이 없어요
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.y} className="mt-5">
            <h4 className="px-1 mb-1.5 flex items-baseline gap-2">
              <span className="text-[15.5px] font-extrabold text-ink-strong tabular-nums">{g.y}년</span>
              <span className="text-[14px] font-semibold text-gray-600 dark:text-white/60">
                {q ? `${g.rows.length}번 찾음` : `${sorted.filter((m) => m.meeting_date.startsWith(`${g.y}-`)).length}번 모임`}
              </span>
            </h4>
            <ul className="space-y-1">
              {g.rows.map((r) => (
                <MeetingRow
                  key={r.meeting.id}
                  m={r}
                  q={q}
                  // 검색 중엔 찾은 당회를 모두 펼쳐 둔다
                  open={q ? !openIds.has(r.meeting.id) : openIds.has(r.meeting.id)}
                  onToggle={() => toggle(r.meeting.id)}
                />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}

/** /news?tab=council 본문 */
const CouncilSection = () => {
  const { data, isLoading, isError } = useCouncil()
  return <CouncilBoard meetings={data ?? []} loading={isLoading} error={isError} onView={markViewed} />
}

export default CouncilSection
