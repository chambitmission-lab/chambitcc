// 교구 · 인수인계 (/pastor/parishes) — 세 갈래
//   교구 배정: 교구별 담당 교역자(담임목사·관리자만 바꿈). 조직표 '담당' 줄은 제안만, 저장은 사람이
//   넘겨받은 기록: 다른 교역자가 골라 넘긴 심방 기록 — 확인했어요로 정리
//   넘겨주기: 교구 한 장(원래 모두가 보던 사실) + 내 심방 기록 중 골라서 내용까지 넘기기
// 기본은 사실만 넘어간다 — 내용은 항목마다 고른 것만, 받는 사람 한 명에게만 열린다. 거두면 다시 가려진다.
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { pastorKeys } from '../../hooks/queryKeys'
import {
  ackHandover,
  assignParish,
  cancelHandover,
  createHandover,
  fetchHandoverInbox,
  fetchHandoverPrepare,
  fetchParishOverview,
  fillParishFromCards,
  type HandoverItem,
  type ParishOverview,
  type ParishPastor,
  type ParishRow,
} from '../../api/pastor'
import { showToast } from '../../utils/toast'
import { confirmDialog } from '../../utils/confirmDialog'
import { EmptyHint, SectionCard, StatSpinner } from '../Admin/components/StatCards'
import { Segmented } from '../Admin/components/DashboardParts'
import PastorShell from './components/PastorShell'
import { Avatar, GhostButton, PastorModal, PrimaryButton } from './components/ui'
import { formatDay, inputCls, usePastorGate } from './components/pastorUtils'
import { VISIT_KIND_LABEL } from './labels'

type Tab = 'assign' | 'inbox' | 'send'

const chip = (active: boolean) =>
  `shrink-0 px-3 py-1.5 rounded-full border text-[12.5px] font-semibold transition-colors ${
    active
      ? 'bg-brand border-brand text-white'
      : 'border-gray-200 dark:border-white/[0.1] text-gray-600 dark:text-white/70 hover:border-brand'
  }`

/** 범위가 바뀌는 화면들 — 배정·교구를 바꾸면 함께 새로 받는다 */
const invalidateScoped = (qc: ReturnType<typeof useQueryClient>) => {
  for (const key of [pastorKeys.parishes(), pastorKeys.home(), pastorKeys.suggestions(), pastorKeys.roster(), ['pastor-care-radar']]) {
    void qc.invalidateQueries({ queryKey: key })
  }
}

const PastorParishes = () => {
  const pastor = usePastorGate()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'inbox' ? 'inbox' : params.get('tab') === 'send' ? 'send' : 'assign'
  const setTab = (t: Tab) => setParams(t === 'assign' ? {} : { tab: t }, { replace: true })

  const { data: overview, isPending } = useQuery({
    queryKey: pastorKeys.parishes(),
    queryFn: fetchParishOverview,
    enabled: pastor,
  })
  const { data: inbox } = useQuery({
    queryKey: pastorKeys.handoverInbox(),
    queryFn: fetchHandoverInbox,
    enabled: pastor,
  })

  return (
    <PastorShell>
      <div className="px-4 pt-4">
        <Segmented<Tab>
          items={[
            { key: 'assign', label: '교구 배정' },
            { key: 'inbox', label: '넘겨받은 기록', count: inbox?.unread || undefined },
            { key: 'send', label: '넘겨주기' },
          ]}
          value={tab}
          onChange={setTab}
          className="lg:max-w-[560px]"
        />
      </div>
      {isPending && !overview ? (
        <StatSpinner label="교구 정보를 불러오는 중..." />
      ) : !overview ? (
        <p className="px-4 py-16 text-center text-[13px] text-gray-600 dark:text-white/60">교구 정보를 불러오지 못했습니다</p>
      ) : tab === 'assign' ? (
        <AssignTab overview={overview} />
      ) : tab === 'inbox' ? (
        <InboxTab />
      ) : (
        <SendTab overview={overview} />
      )}
    </PastorShell>
  )
}

// ── 교구 배정 ─────────────────────────────────────────
const AssignTab = ({ overview }: { overview: ParishOverview }) => {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<ParishRow | null>(null)
  const pastorById = useMemo(() => new Map(overview.pastors.map(p => [p.user_id, p])), [overview.pastors])
  // 조직표 제안이 있는데 아직 아무도 안 맡은 교구 — '조직표대로 채우기' 한 번에
  const fillable = overview.parishes.filter(p => p.pastors.length === 0 && p.suggested_ids.length > 0)

  const fillOrg = useMutation({
    mutationFn: async () => {
      for (const p of fillable) await assignParish(p.name, p.suggested_ids)
    },
    onSuccess: () => {
      showToast('조직표대로 담당을 채웠습니다', 'success')
      invalidateScoped(qc)
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  const fillCards = useMutation({
    mutationFn: fillParishFromCards,
    onSuccess: d => {
      showToast(`${d.filled}명의 교구를 채웠습니다`, 'success')
      invalidateScoped(qc)
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  const askFillCards = async () => {
    const ok = await confirmDialog({
      message: `${overview.card_fill_count}명의 교구를 기도제목 카드대로 채울까요?`,
      description: '이미 교구가 적힌 성도는 그대로 둬요. 옮긴 뒤에도 명부에서 한 분씩 고칠 수 있어요.',
      confirmText: '네, 채울게요',
      tone: 'brand',
    })
    if (ok) fillCards.mutate()
  }

  return (
    <div className="contents lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <div className="contents lg:block lg:min-w-0">
        <SectionCard
          title="교구별 담당 교역자"
          action={
            overview.can_assign && fillable.length > 0 ? (
              <button
                type="button"
                disabled={fillOrg.isPending}
                onClick={() => fillOrg.mutate()}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-brand text-brand text-[12.5px] font-bold hover:bg-[var(--brand-soft)] disabled:opacity-60"
              >
                <span className="material-icons-outlined text-[16px]" aria-hidden>task_alt</span>
                조직표대로 채우기
              </button>
            ) : undefined
          }
        >
          {overview.parishes.length === 0 ? (
            <EmptyHint text="사역과 섬김에 교구가 아직 없습니다" />
          ) : (
            <ul className="grid gap-2 xl:grid-cols-2">
              {overview.parishes.map(p => (
                <ParishCard
                  key={p.name}
                  parish={p}
                  mine={overview.mine.includes(p.name)}
                  suggested={p.pastors.length === 0 ? p.suggested_ids.map(id => pastorById.get(id)).filter(Boolean) as ParishPastor[] : []}
                  onEdit={overview.can_assign ? () => setEditing(p) : undefined}
                />
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="contents lg:block">
        <SectionCard title="한눈에">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="성도" value={overview.member_total} unit="명" />
            <Stat label="교구 미정" value={overview.unassigned_count} unit="명" warn={overview.unassigned_count > 0} />
          </div>
          {overview.can_assign && overview.card_fill_count > 0 && (
            <div className="rounded-xl bg-[var(--brand-soft)] px-3.5 py-3">
              <p className="text-[13px] font-bold text-ink-strong">
                기도제목 카드에 교구가 적힌 분이 {overview.card_fill_count}명 있어요
              </p>
              <p className="mt-0.5 text-[12.5px] text-gray-600 dark:text-white/65 leading-relaxed">
                명부의 교구가 비어 있는 분만 카드에 적힌 교구로 채웁니다.
              </p>
              <button
                type="button"
                disabled={fillCards.isPending}
                onClick={() => void askFillCards()}
                className="mt-2 px-3.5 py-2 rounded-full bg-brand text-white text-[13px] font-bold disabled:opacity-60"
              >
                {fillCards.isPending ? '채우는 중...' : '카드로 채우기'}
              </button>
            </div>
          )}
          {overview.unassigned_count > 0 && (
            <p className="text-[12.5px] text-gray-600 dark:text-white/60 leading-relaxed">
              교구가 정해지지 않은 분은 누구의 '내 교구'에도 들지 않아요. 성도 명부에서 한 분씩 교구를 고를 수 있어요.{' '}
              <Link to="/pastor/members" className="font-semibold text-brand hover:underline">명부로 가기</Link>
            </p>
          )}
        </SectionCard>
        <SectionCard title="이렇게 쓰여요">
          <ul className="space-y-2 text-[12.5px] text-gray-600 dark:text-white/65 leading-relaxed">
            <li>· 맡은 교구가 있으면 목양 브리핑·돌봄 레이더·성도 명부·목회 비서가 '내 교구'로 먼저 열려요. 언제든 '전체'로 바꿀 수 있어요.</li>
            <li>· 담임목사님은 처음부터 '전체'로 보세요.</li>
            <li>· {overview.can_assign ? '담당은 담임목사님과 관리자가 정합니다.' : '담당은 담임목사님과 관리자가 정합니다. 바꿀 일이 있으면 말씀해 주세요.'}</li>
          </ul>
        </SectionCard>
      </div>

      {editing && <AssignModal parish={editing} overview={overview} onClose={() => setEditing(null)} />}
    </div>
  )
}

const Stat = ({ label, value, unit, warn }: { label: string; value: number; unit: string; warn?: boolean }) => (
  <div className="rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/[0.05] px-3.5 py-2.5">
    <p className="text-[12px] font-semibold text-gray-600 dark:text-white/65">{label}</p>
    <p className={`mt-0.5 text-[22px] font-bold tracking-[-0.02em] tabular-nums ${warn ? 'text-[var(--amber)]' : 'text-ink-strong'}`}>
      {value.toLocaleString()}
      <span className="text-[12px] font-semibold text-gray-500 dark:text-white/55 ml-0.5">{unit}</span>
    </p>
  </div>
)

const ParishCard = ({
  parish,
  mine,
  suggested,
  onEdit,
}: {
  parish: ParishRow
  mine: boolean
  suggested: ParishPastor[]
  onEdit?: () => void
}) => (
  <li className="rounded-xl border border-gray-200/70 dark:border-white/[0.08] bg-white/60 dark:bg-white/[0.02] px-4 py-3.5">
    <div className="flex items-center gap-2">
      <span className="text-[16px] font-bold text-ink-strong tracking-[-0.01em]">{parish.name}</span>
      {mine && <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-brand text-white">내 교구</span>}
      <span className="text-[12.5px] font-semibold text-gray-600 dark:text-white/60">성도 {parish.member_count}명</span>
      {onEdit && (
        <button type="button" onClick={onEdit} className="ml-auto text-[12.5px] font-semibold text-gray-600 dark:text-white/65 hover:text-brand">
          담당 바꾸기
        </button>
      )}
    </div>
    {parish.pastors.length > 0 ? (
      <ul className="mt-2.5 flex flex-wrap gap-1.5">
        {parish.pastors.map(p => (
          <li key={p.user_id} className="flex items-center gap-1.5 pl-1 pr-3 py-1 rounded-full bg-gray-100 dark:bg-white/[0.06]">
            <Avatar name={p.name} url={p.avatar_url} size="sm" />
            <span className="text-[13px] font-semibold text-ink-strong">{p.name}</span>
            {p.church_title && <span className="text-[12px] text-gray-600 dark:text-white/60">{p.church_title}</span>}
          </li>
        ))}
      </ul>
    ) : (
      <p className="mt-2 text-[12.5px] text-gray-500 dark:text-white/55">
        아직 담당이 없어요{suggested.length > 0 && <> · 조직표: {suggested.map(s => s.name).join(', ')}</>}
      </p>
    )}
  </li>
)

const AssignModal = ({ parish, overview, onClose }: { parish: ParishRow; overview: ParishOverview; onClose: () => void }) => {
  const qc = useQueryClient()
  const [picked, setPicked] = useState<number[]>(() => parish.pastors.map(p => p.user_id))
  const toggle = (id: number) => setPicked(v => (v.includes(id) ? v.filter(x => x !== id) : [...v, id]))
  // 다른 교구를 이미 맡은 분 — 겹쳐 맡을 수는 있지만 알고 고르게
  const elsewhere = useMemo(() => {
    const m = new Map<number, string[]>()
    for (const p of overview.parishes) {
      if (p.name === parish.name) continue
      for (const x of p.pastors) m.set(x.user_id, [...(m.get(x.user_id) ?? []), p.name])
    }
    return m
  }, [overview.parishes, parish.name])

  const save = useMutation({
    mutationFn: () => assignParish(parish.name, picked),
    onSuccess: () => {
      showToast(`${parish.name} 담당을 저장했습니다`, 'success')
      invalidateScoped(qc)
      onClose()
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  return (
    <PastorModal
      title={`${parish.name} · 담당 교역자`}
      onClose={onClose}
      footer={
        <>
          <GhostButton onClick={onClose}>취소</GhostButton>
          <PrimaryButton disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? '저장 중...' : '저장'}
          </PrimaryButton>
        </>
      }
    >
      <p className="text-[12.5px] text-gray-600 dark:text-white/60 leading-relaxed">
        여러 분을 고를 수 있어요. 담당은 보는 순서만 바꿉니다 — 누구든 '전체'로 모든 성도를 볼 수 있어요.
      </p>
      <ul className="space-y-1.5">
        {overview.pastors.map(p => {
          const on = picked.includes(p.user_id)
          const org = parish.suggested_ids.includes(p.user_id)
          const other = elsewhere.get(p.user_id)
          return (
            <li key={p.user_id}>
              <button
                type="button"
                onClick={() => toggle(p.user_id)}
                aria-pressed={on}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                  on ? 'border-brand bg-[var(--brand-soft)]' : 'border-gray-200 dark:border-white/[0.1] hover:border-brand'
                }`}
              >
                <Avatar name={p.name} url={p.avatar_url} size="sm" />
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-bold text-ink-strong">
                    {p.name} {p.church_title && <span className="text-[12.5px] font-semibold text-gray-600 dark:text-white/60">{p.church_title}</span>}
                  </span>
                  {(org || other) && (
                    <span className="block text-[12px] text-gray-600 dark:text-white/60">
                      {[org ? '조직표의 담당' : null, other ? `${other.join('·')} 맡음` : null].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </span>
                <span className={`material-icons-outlined text-[22px] ${on ? 'text-brand' : 'text-gray-300 dark:text-white/30'}`} aria-hidden>
                  {on ? 'check_circle' : 'radio_button_unchecked'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </PastorModal>
  )
}

// ── 넘겨받은 기록 ─────────────────────────────────────
const InboxTab = () => {
  const qc = useQueryClient()
  const { data, isPending } = useQuery({ queryKey: pastorKeys.handoverInbox(), queryFn: fetchHandoverInbox })
  const ack = useMutation({
    mutationFn: ackHandover,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: pastorKeys.handovers() })
      void qc.invalidateQueries({ queryKey: pastorKeys.home() })
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  return (
    <SectionCard title={`넘겨받은 기록${data?.items.length ? ` ${data.items.length}` : ''}`}>
      <p className="text-[12.5px] text-gray-600 dark:text-white/60 leading-relaxed">
        다른 교역자가 골라서 넘겨준 심방 기록이에요. 내용은 받은 사람에게만 보이고, 고치는 건 쓴 분만 할 수 있어요.
      </p>
      {isPending && !data ? (
        <StatSpinner label="불러오는 중..." />
      ) : !data || data.items.length === 0 ? (
        <EmptyHint text="넘겨받은 기록이 없습니다" />
      ) : (
        <ul className="grid gap-2 xl:grid-cols-2">
          {data.items.map(h => (
            <li
              key={h.id}
              className={`rounded-xl border px-4 py-3.5 ${
                h.acknowledged
                  ? 'border-gray-200/70 dark:border-white/[0.08] bg-white/40 dark:bg-white/[0.02]'
                  : 'border-[var(--amber)]/40 bg-[var(--amber-soft)]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Avatar name={h.visit.member_name ?? ''} url={h.visit.member_avatar_url} size="sm" />
                <div className="flex-1 min-w-0">
                  <Link to={`/pastor/members/${h.visit.member_user_id}`} className="text-[14px] font-bold text-ink-strong hover:text-brand">
                    {h.visit.member_name}
                  </Link>
                  <p className="text-[12px] text-gray-600 dark:text-white/60">
                    {[h.visit.parish, `${formatDay(h.visit.visit_date, false)} ${VISIT_KIND_LABEL[h.visit.kind]}`, `${h.from_name} 님이 넘김`]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                {h.acknowledged ? (
                  <span className="shrink-0 text-[12px] font-semibold text-gray-500 dark:text-white/55">확인함</span>
                ) : (
                  <button
                    type="button"
                    disabled={ack.isPending}
                    onClick={() => ack.mutate(h.id)}
                    className="shrink-0 px-3 py-1.5 rounded-full bg-brand text-white text-[12.5px] font-bold"
                  >
                    확인했어요
                  </button>
                )}
              </div>
              {h.note && (
                <p className="mt-2 text-[13px] font-semibold text-ink-strong leading-relaxed">“{h.note}”</p>
              )}
              {h.visit.summary && (
                <p className="mt-1.5 text-[13px] text-[#4b5563] dark:text-white/70 whitespace-pre-wrap leading-relaxed">{h.visit.summary}</p>
              )}
              {h.visit.follow_up && <FollowChip item={h.visit} />}
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

const FollowChip = ({ item }: { item: Pick<HandoverItem, 'follow_up' | 'follow_up_date' | 'follow_up_open'> }) => (
  <p
    className={`mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold px-2 py-1 rounded-lg ${
      item.follow_up_open ? 'bg-[var(--brand-soft)] text-brand' : 'bg-gray-100 dark:bg-white/[0.05] text-gray-500 line-through'
    }`}
  >
    <span className="material-icons-outlined text-[14px]" aria-hidden>{item.follow_up_open ? 'flag' : 'task_alt'}</span>
    {item.follow_up}
    {item.follow_up_date && ` · ${formatDay(item.follow_up_date, false)}`}
  </p>
)

// ── 넘겨주기 ─────────────────────────────────────────
const SendTab = ({ overview }: { overview: ParishOverview }) => {
  const qc = useQueryClient()
  const [parish, setParishRaw] = useState<string | null>(() => overview.mine[0] ?? null)
  const [to, setTo] = useState<number | null>(null)
  const [picked, setPicked] = useState<number[]>([])
  const [note, setNote] = useState('')

  const { data, isPending } = useQuery({
    queryKey: pastorKeys.handoverPrepare(parish),
    queryFn: () => fetchHandoverPrepare(parish),
  })
  // 교구를 바꾸면 고른 기록은 비운다(다른 교구 기록이 몰래 함께 넘어가지 않게)
  const setParish = (p: string | null) => {
    setParishRaw(p)
    setPicked([])
  }

  // 받을 분 — 고른 교구를 맡은 다른 교역자를 앞에
  const others = overview.pastors.filter(p => p.user_id !== overview.me_id)
  const parishPastors = new Set(overview.parishes.find(p => p.name === parish)?.pastors.map(p => p.user_id) ?? [])
  const receivers = [...others].sort((a, b) => Number(parishPastors.has(b.user_id)) - Number(parishPastors.has(a.user_id)))

  const items = data?.items ?? []
  const openOnes = items.filter(i => i.follow_up_open).map(i => i.id)
  const toggle = (id: number) => setPicked(v => (v.includes(id) ? v.filter(x => x !== id) : [...v, id]))

  const send = useMutation({
    mutationFn: () => createHandover({ to_user_id: to as number, visit_ids: picked, note: note.trim() || undefined }),
    onSuccess: r => {
      const name = others.find(p => p.user_id === to)?.name ?? ''
      showToast(`${name} 님께 ${r.created}건을 넘겼습니다${r.skipped ? ` (이미 넘긴 ${r.skipped}건 제외)` : ''}`, 'success')
      setPicked([])
      setNote('')
      void qc.invalidateQueries({ queryKey: pastorKeys.handovers() })
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })
  const cancel = useMutation({
    mutationFn: cancelHandover,
    onSuccess: () => {
      showToast('넘긴 기록을 거뒀습니다', 'success')
      void qc.invalidateQueries({ queryKey: pastorKeys.handovers() })
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  return (
    <div className="contents lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <div className="contents lg:block lg:min-w-0">
        <SectionCard title="어느 교구를 넘길까요">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {overview.parishes.map(p => (
              <button key={p.name} type="button" className={chip(parish === p.name)} onClick={() => setParish(p.name)}>
                {p.name}
                {overview.mine.includes(p.name) && <span className="ml-1 opacity-80">· 내 교구</span>}
              </button>
            ))}
            <button type="button" className={chip(parish === null)} onClick={() => setParish(null)}>
              교구 상관없이
            </button>
          </div>
          {data?.sheet && <ParishSheetView sheet={data.sheet} parish={parish ?? ''} />}
        </SectionCard>

        <SectionCard
          title={`내 심방 기록 ${items.length || ''}`.trim()}
          action={
            openOnes.length > 0 ? (
              <button type="button" onClick={() => setPicked(openOnes)} className="text-[12.5px] font-semibold text-brand hover:underline">
                남은 할 일만 고르기 {openOnes.length}
              </button>
            ) : undefined
          }
        >
          <p className="text-[12.5px] text-gray-600 dark:text-white/60 leading-relaxed">
            최근 1년 기록과 아직 남은 할 일이에요. 고른 기록만 내용까지 넘어가고, 나머지는 원래처럼 날짜·방식만 보여요.
          </p>
          {isPending && !data ? (
            <StatSpinner label="불러오는 중..." />
          ) : items.length === 0 ? (
            <EmptyHint text={parish ? `${parish}에 남긴 내 심방 기록이 없습니다` : '넘길 내 심방 기록이 없습니다'} />
          ) : (
            <ul className="space-y-1.5">
              {items.map(i => {
                const on = picked.includes(i.id)
                return (
                  <li key={i.id} className={`rounded-xl border transition-colors ${on ? 'border-brand bg-[var(--brand-soft)]' : 'border-gray-200/70 dark:border-white/[0.08]'}`}>
                    <button type="button" onClick={() => toggle(i.id)} aria-pressed={on} className="w-full flex items-start gap-3 px-3.5 py-3 text-left">
                      <span className={`material-icons-outlined text-[22px] mt-px ${on ? 'text-brand' : 'text-gray-300 dark:text-white/30'}`} aria-hidden>
                        {on ? 'check_box' : 'check_box_outline_blank'}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[14px] font-bold text-ink-strong">
                          {i.member_name}
                          <span className="ml-1.5 text-[12.5px] font-semibold text-gray-600 dark:text-white/60">
                            {[i.parish, formatDay(i.visit_date, false), VISIT_KIND_LABEL[i.kind]].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        {i.summary && (
                          <span className="block mt-0.5 text-[13px] text-[#4b5563] dark:text-white/70 line-clamp-2">{i.summary}</span>
                        )}
                        {i.follow_up && <FollowChip item={i} />}
                      </span>
                    </button>
                    {i.shared.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 px-3.5 pb-3 -mt-1 pl-[46px]">
                        {i.shared.map(s => (
                          <span key={s.handover_id} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-gray-100 dark:bg-white/[0.06] text-[12px] font-semibold text-gray-600 dark:text-white/65">
                            {s.to_name} 님께 넘김{s.acknowledged ? ' · 확인함' : ''}
                            <button
                              type="button"
                              onClick={() => cancel.mutate(s.handover_id)}
                              className="w-6 h-6 rounded-full flex items-center justify-center hover:text-brand"
                              aria-label={`${s.to_name} 님께 넘긴 것 거두기`}
                              title="거두기"
                            >
                              <span className="material-icons-outlined text-[15px]" aria-hidden>close</span>
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="contents lg:block">
        <SectionCard title="누구에게 넘길까요">
          {receivers.length === 0 ? (
            <EmptyHint text="다른 교역자가 없습니다" />
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {receivers.map(p => (
                <button key={p.user_id} type="button" className={chip(to === p.user_id)} onClick={() => setTo(p.user_id)}>
                  {p.name}
                  {p.church_title && <span className="ml-1 opacity-80">{p.church_title}</span>}
                  {parishPastors.has(p.user_id) && <span className="ml-1 opacity-80">· {parish} 담당</span>}
                </button>
              ))}
            </div>
          )}
          <textarea
            className={`${inputCls} min-h-[72px] resize-y`}
            value={note}
            maxLength={300}
            placeholder="함께 남길 한마디 (예: 수술 후 회복 중이세요, 한 달에 한 번 전화 부탁드려요)"
            onChange={e => setNote(e.target.value)}
          />
          <button
            type="button"
            disabled={!to || picked.length === 0 || send.isPending}
            onClick={() => send.mutate()}
            className="w-full h-12 rounded-xl bg-brand text-white text-[15px] font-bold disabled:opacity-40"
          >
            {send.isPending ? '넘기는 중...' : picked.length > 0 ? `고른 ${picked.length}건 넘기기` : '넘길 기록을 골라 주세요'}
          </button>
          <p className="text-[12px] text-gray-500 dark:text-white/55 leading-relaxed">
            넘긴 내용은 받는 분 한 사람에게만 보여요. 기록 아래 ‘넘김’ 표시의 ×로 언제든 거둘 수 있어요.
            비밀기도와 익명으로 맡긴 기도는 여기에 들어오지 않아요.
          </p>
        </SectionCard>
      </div>
    </div>
  )
}

const ParishSheetView = ({ sheet, parish }: { sheet: NonNullable<Awaited<ReturnType<typeof fetchHandoverPrepare>>['sheet']>; parish: string }) => (
  <div className="rounded-xl bg-gray-50 dark:bg-white/[0.03] border border-gray-100 dark:border-white/[0.05] px-4 py-3.5 space-y-2.5">
    <p className="text-[13px] font-bold text-ink-strong">{parish} 한 장</p>
    <div className="grid grid-cols-3 gap-2">
      <Mini label="성도" value={`${sheet.member_count}명`} />
      <Mini label="지금 겪는 일" value={`${sheet.in_care.length}건`} />
      <Mini label={`심방 ${sheet.quiet_visit_days}일+`} value={`${sheet.long_unvisited_count}명`} />
    </div>
    {sheet.in_care.length > 0 && (
      <ul className="space-y-1">
        {sheet.in_care.map((s, idx) => (
          <li key={idx} className="text-[12.5px] text-[#4b5563] dark:text-white/70">
            <Link to={`/pastor/members/${s.member_user_id}`} className="font-semibold text-ink-strong hover:text-brand">{s.member_name}</Link>
            {' '}· {s.label} · {formatDay(s.started_on, false)}부터
          </li>
        ))}
      </ul>
    )}
    <p className="text-[12px] text-gray-500 dark:text-white/55">이 한 장은 원래 교역자 모두가 보던 사실이라, 고르지 않아도 다음 담당자에게 보여요.</p>
  </div>
)

const Mini = ({ label, value }: { label: string; value: string }) => (
  <div>
    <p className="text-[12px] font-semibold text-gray-500 dark:text-white/55">{label}</p>
    <p className="text-[15px] font-bold text-ink-strong tabular-nums">{value}</p>
  </div>
)

export default PastorParishes
