// 심방 빠른 기록 — 심방을 마치고 차 안·현장에서 휴대폰으로 30초 안에 남기는 시트.
//
// 한 화면에서 끝난다: ① 누구(오늘 예약 → 최근에 만난 분 → 이름 찾기) ② 방식·날짜 칩 ③ 한 줄 메모
// ④ 후속 할 일(선택). 오늘 예약을 고르면 그 예약이 '다녀온 기록'으로 바뀐다(새 기록을 따로 만들지 않음).
// 자세한 내용은 나중에 PC 심방 기록에서 같은 기록을 열어 이어 쓴다.
//
// 쓰던 내용은 모듈 메모리에만 잠시 둔다 — 실수로 닫아도 다시 열면 이어지고, 저장하면 비운다.
// 목양 정보는 localStorage 에 남기지 않는다는 규칙(pastor-* persist 제외)과 같은 이유로 저장소는 쓰지 않는다.
import { pastorKeys } from '../../../hooks/queryKeys'
import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { showToast } from '../../../utils/toast'
import {
  createVisit,
  fetchAgenda,
  fetchMyVisits,
  fetchRoster,
  updateVisit,
  type VisitKind,
} from '../../../api/pastor'
import { VISIT_KIND_ICON, VISIT_KIND_LABEL } from '../labels'
import { Avatar, FieldLabel, GhostButton, PastorModal, PrimaryButton } from './ui'
import { formatDay, inputCls, todayIso } from './pastorUtils'
import { useMediaQuery } from '../../../hooks/useMediaQuery'

interface Picked {
  memberId: number
  name: string
  avatarUrl: string | null
  /** 오늘(또는 지난) 내 예약에서 골랐으면 그 예약 — 저장하면 다녀온 기록으로 바뀐다 */
  planId: number | null
  planDate: string | null
}

interface Draft {
  picked: Picked | null
  kind: VisitKind
  date: string
  summary: string
  followUp: string
  followOffset: number | null
}

const emptyDraft = (): Draft => ({
  picked: null,
  kind: 'visit',
  date: todayIso(),
  summary: '',
  followUp: '',
  followOffset: 7,
})

// 화면을 오가도 이어 쓰도록 — 탭을 닫으면 사라진다
let savedDraft: Draft | null = null

const KINDS = Object.keys(VISIT_KIND_LABEL) as VisitKind[]

const DATE_CHIPS = [
  { label: '오늘', offset: 0 },
  { label: '어제', offset: -1 },
  { label: '그저께', offset: -2 },
]

// 심방 뒤에 가장 자주 남는 후속 — 누르면 칸이 채워지고 날짜도 함께 잡힌다
const FOLLOW_PRESETS = [
  { label: '전화로 안부 묻기', text: '전화로 안부 여쭙기', offset: 7 },
  { label: '다시 찾아뵙기', text: '다시 찾아뵙기', offset: 14 },
  { label: '기도 제목 나누기', text: '나눈 기도 제목 교역자와 함께 기도하기', offset: 3 },
]

const FOLLOW_DATE_CHIPS = [
  { label: '내일', offset: 1 },
  { label: '3일 뒤', offset: 3 },
  { label: '1주 뒤', offset: 7 },
  { label: '2주 뒤', offset: 14 },
]

const chipCls = (active: boolean) =>
  `shrink-0 px-3.5 py-2 rounded-full border text-[13.5px] font-semibold transition-colors ${
    active
      ? 'bg-brand border-brand text-white'
      : 'border-gray-200 dark:border-white/[0.1] text-gray-600 dark:text-white/70 hover:border-brand'
  }`

const QuickVisitSheet = ({ onClose }: { onClose: () => void }) => {
  const qc = useQueryClient()
  const [draft, setDraftState] = useState<Draft>(() => savedDraft ?? emptyDraft())
  const isTouch = useMediaQuery('(pointer: coarse)')
  const [q, setQ] = useState('')
  const [followOpen, setFollowOpen] = useState(() => !!savedDraft?.followUp)
  // 저장 직후 — 대심방처럼 이어서 여러 집을 다닐 때 바로 다음 분을 적게
  const [justSaved, setJustSaved] = useState<string | null>(null)
  const resumed = useState(() => !!savedDraft && (!!savedDraft.summary || !!savedDraft.picked))[0]

  const setDraft = (patch: Partial<Draft>) =>
    setDraftState(prev => {
      const next = { ...prev, ...patch }
      savedDraft = next
      return next
    })

  const { data: agenda } = useQuery({ queryKey: pastorKeys.agenda(), queryFn: fetchAgenda })
  const { data: mine } = useQuery({ queryKey: pastorKeys.visits(), queryFn: fetchMyVisits })
  const { data: roster, isPending: rosterPending } = useQuery({ queryKey: pastorKeys.roster(), queryFn: fetchRoster })

  // 오늘까지 잡혀 있던 내 예약(아직 다녀온 기록이 아닌 것) — 가장 먼저 고를 후보
  const plans = useMemo(() => {
    const today = todayIso()
    return (agenda?.items ?? [])
      .flatMap(it => (it.type === 'visit_plan' && it.is_mine && it.date <= today ? [it] : []))
      .sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')))
      .slice(0, 6)
  }, [agenda])

  // 최근에 만난 분 — 내 다녀온 기록에서 사람만 겹치지 않게
  const recent = useMemo(() => {
    const seen = new Set<number>(plans.map(p => p.member_user_id))
    const out: Array<{ id: number; name: string; avatar: string | null }> = []
    for (const v of mine?.items ?? []) {
      if (v.status !== 'done' || seen.has(v.member_user_id)) continue
      seen.add(v.member_user_id)
      out.push({ id: v.member_user_id, name: v.member_name ?? '', avatar: v.member_avatar_url ?? null })
      if (out.length >= 8) break
    }
    return out
  }, [mine, plans])

  const found = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    return (roster?.items ?? [])
      .filter(m => [m.name, m.district, m.church_title, m.phone].filter(Boolean).join(' ').toLowerCase().includes(needle))
      .slice(0, 20)
  }, [roster, q])

  const pick = (p: Picked, kind?: VisitKind, memo?: string | null) => {
    setDraft({
      picked: p,
      ...(kind ? { kind } : {}),
      // 지난 예약이면 그날 다녀왔을 가능성이 크다 — 사흘 안쪽이면 그 날짜로
      ...(p.planDate && p.planDate >= todayIso(-2) ? { date: p.planDate } : {}),
      // 예약 메모(준비물 등)는 다녀온 기록의 시작점으로 — 상세 기록 화면과 같은 동작
      ...(memo && !draft.summary ? { summary: memo } : {}),
    })
    setQ('')
  }

  const picked = draft.picked
  const followDate = draft.followOffset == null ? null : todayIso(draft.followOffset)

  const save = useMutation({
    mutationFn: () => {
      if (!picked) throw new Error('누구를 만나셨는지 골라 주세요')
      const hasFollow = followOpen && draft.followUp.trim()
      const payload = {
        visit_date: draft.date,
        status: 'done' as const,
        kind: draft.kind,
        summary: draft.summary.trim(),
        follow_up: hasFollow ? draft.followUp.trim() : '',
        follow_up_date: hasFollow ? followDate : null,
      }
      return picked.planId ? updateVisit(picked.planId, payload) : createVisit(picked.memberId, payload)
    },
    onSuccess: () => {
      const name = picked?.name ?? ''
      for (const key of [
        pastorKeys.visits(),
        pastorKeys.home(),
        pastorKeys.agenda(),
        pastorKeys.roster(),
        pastorKeys.suggestions(),
        pastorKeys.reports(),
        ...(picked ? [pastorKeys.member(picked.memberId), pastorKeys.briefing(picked.memberId)] : []),
      ]) {
        void qc.invalidateQueries({ queryKey: key })
      }
      savedDraft = null
      setDraftState(emptyDraft())
      setFollowOpen(false)
      setJustSaved(name)
    },
    onError: (e: Error) => showToast(e.message, 'error'),
  })

  // ── 저장 직후 화면 ──
  if (justSaved !== null) {
    return (
      <PastorModal
        title="심방 빠른 기록"
        onClose={onClose}
        footer={
          <>
            <GhostButton onClick={onClose}>닫기</GhostButton>
            <PrimaryButton onClick={() => setJustSaved(null)}>다음 분 기록하기</PrimaryButton>
          </>
        }
      >
        <div className="py-6 text-center">
          <span className="mx-auto w-14 h-14 rounded-full bg-[var(--brand-soft)] text-brand flex items-center justify-center">
            <span className="material-icons-outlined text-[30px]">check</span>
          </span>
          <p className="mt-3 text-[17px] font-bold text-ink-strong">{justSaved} 님 심방을 기록했어요</p>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-600 dark:text-white/60">
            자세한 이야기는 나중에 '심방 기록'에서
            <br />
            같은 기록을 눌러 이어 쓸 수 있어요.
          </p>
        </div>
      </PastorModal>
    )
  }

  return (
    <PastorModal
      title={picked ? `${picked.name} · 빠른 기록` : '누구를 만나셨어요?'}
      onClose={onClose}
      footer={
        picked ? (
          <PrimaryButton disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? '저장 중...' : picked.planId ? '다녀왔어요 · 기록 남기기' : '기록 남기기'}
          </PrimaryButton>
        ) : (
          <GhostButton onClick={onClose}>닫기</GhostButton>
        )
      }
    >
      {resumed && !justSaved && (picked || draft.summary) && (
        <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-brand">
          <span className="material-icons-outlined text-[16px]">history</span>
          쓰던 기록을 이어서 보여 드려요
        </p>
      )}

      {!picked ? (
        <>
          <input
            className={`${inputCls} text-[15px] py-3`}
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="이름 · 구역 · 연락처로 찾기"
            enterKeyHint="search"
          />

          {q.trim() ? (
            rosterPending && !roster ? (
              <p className="py-6 text-center text-[13px] text-gray-600">성도 명부를 불러오는 중...</p>
            ) : found.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-gray-600 dark:text-white/60">맞는 성도가 없습니다</p>
            ) : (
              <ul className="space-y-1">
                {found.map(m => (
                  <li key={m.user_id}>
                    <PersonRow
                      name={m.name}
                      avatar={m.avatar_url}
                      sub={[m.church_title, m.district].filter(Boolean).join(' · ')}
                      onClick={() => pick({ memberId: m.user_id, name: m.name, avatarUrl: m.avatar_url, planId: null, planDate: null })}
                    />
                  </li>
                ))}
              </ul>
            )
          ) : (
            <>
              {plans.length > 0 && (
                <div>
                  <FieldLabel hint="고르면 예약이 다녀온 기록이 돼요">예약했던 심방</FieldLabel>
                  <ul className="space-y-1">
                    {plans.map(p => (
                      <li key={p.visit_id}>
                        <PersonRow
                          name={p.member_name}
                          avatar={p.member_avatar_url}
                          sub={`${p.date === todayIso() ? '오늘' : formatDay(p.date)}${p.time ? ` ${p.time}` : ''} · ${VISIT_KIND_LABEL[p.kind]}`}
                          accent={p.date === todayIso()}
                          onClick={() =>
                            pick(
                              {
                                memberId: p.member_user_id,
                                name: p.member_name,
                                avatarUrl: p.member_avatar_url,
                                planId: p.visit_id,
                                planDate: p.date,
                              },
                              p.kind,
                              p.memo,
                            )
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {recent.length > 0 && (
                <div>
                  <FieldLabel>최근에 만난 분</FieldLabel>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map(r => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => pick({ memberId: r.id, name: r.name, avatarUrl: r.avatar, planId: null, planDate: null })}
                        className="flex items-center gap-1.5 pl-1 pr-3 py-1 rounded-full border border-gray-200 dark:border-white/[0.1] text-[13.5px] font-semibold text-ink-strong hover:border-brand"
                      >
                        <Avatar name={r.name} url={r.avatar} size="sm" />
                        {r.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {plans.length === 0 && recent.length === 0 && (
                <p className="py-4 text-center text-[13px] text-gray-600 dark:text-white/60">
                  위 칸에 이름을 적어 성도를 찾아 주세요
                </p>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-[var(--brand-soft)]">
            <Avatar name={picked.name} url={picked.avatarUrl} />
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-bold text-ink-strong">{picked.name}</span>
              {picked.planId && <span className="block text-[12.5px] font-semibold text-brand">예약했던 심방</span>}
            </span>
            <button
              type="button"
              onClick={() => setDraft({ picked: null })}
              className="px-3 py-1.5 rounded-full text-[12.5px] font-semibold text-gray-600 dark:text-white/70 hover:text-brand"
            >
              바꾸기
            </button>
          </div>

          <div>
            <FieldLabel>어떻게</FieldLabel>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-5 px-5">
              {KINDS.map(k => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={draft.kind === k}
                  onClick={() => setDraft({ kind: k })}
                  className={`${chipCls(draft.kind === k)} flex items-center gap-1`}
                >
                  <span className="material-icons-outlined text-[17px]">{VISIT_KIND_ICON[k]}</span>
                  {VISIT_KIND_LABEL[k]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <FieldLabel>언제</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {DATE_CHIPS.map(c => {
                const v = todayIso(c.offset)
                return (
                  <button key={c.label} type="button" className={chipCls(draft.date === v)} onClick={() => setDraft({ date: v })}>
                    {c.label}
                  </button>
                )
              })}
              {!DATE_CHIPS.some(c => todayIso(c.offset) === draft.date) && (
                <span className={chipCls(true)}>{formatDay(draft.date, false)}</span>
              )}
            </div>
          </div>

          <label className="block">
            <FieldLabel hint="한 줄이면 충분해요">나눈 이야기</FieldLabel>
            <textarea
              className={`${inputCls} min-h-[96px] resize-y text-[15px] leading-relaxed`}
              value={draft.summary}
              maxLength={4000}
              placeholder="형편, 기도 제목, 함께 읽은 말씀"
              onChange={e => setDraft({ summary: e.target.value })}
            />
            {/* 키보드 받아쓰기 안내 — 손가락으로 쓰는 기기(휴대폰·태블릿)에서만. PC 키보드엔 마이크 버튼이 없다 */}
            {isTouch && (
              <span className="mt-1 flex items-center gap-1 text-[12px] text-gray-500 dark:text-white/50">
                <span className="material-icons-outlined text-[15px]">mic</span>
                휴대폰 키보드의 마이크 버튼을 누르면 말로 적을 수 있어요
              </span>
            )}
          </label>

          <div>
            {!followOpen ? (
              <button
                type="button"
                onClick={() => setFollowOpen(true)}
                className="flex items-center gap-1.5 text-[13.5px] font-semibold text-brand"
              >
                <span className="material-icons-outlined text-[18px]">add_task</span>
                후속 할 일 남기기
              </button>
            ) : (
              <>
                <FieldLabel hint="목사님 홈에 알려 드려요">후속 할 일</FieldLabel>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-5 px-5 mb-2">
                  {FOLLOW_PRESETS.map(p => (
                    <button
                      key={p.label}
                      type="button"
                      className={chipCls(draft.followUp === p.text)}
                      onClick={() => setDraft({ followUp: p.text, followOffset: p.offset })}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <input
                  className={`${inputCls} text-[15px]`}
                  value={draft.followUp}
                  maxLength={300}
                  placeholder="예: 수술 끝나면 전화 드리기"
                  onChange={e => setDraft({ followUp: e.target.value })}
                />
                {draft.followUp.trim() && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {FOLLOW_DATE_CHIPS.map(c => (
                      <button
                        key={c.label}
                        type="button"
                        className={chipCls(draft.followOffset === c.offset)}
                        onClick={() => setDraft({ followOffset: c.offset })}
                      >
                        {c.label}
                      </button>
                    ))}
                    <button type="button" className={chipCls(draft.followOffset == null)} onClick={() => setDraft({ followOffset: null })}>
                      날짜 없음
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-gray-600 dark:text-white/60">
            <span className="material-icons-outlined text-[15px] text-brand mt-0.5">lock</span>
            내용과 후속 할 일은 목사님만 봅니다. 다른 교역자에게는 날짜와 방식만 보입니다.
          </p>
        </>
      )}
    </PastorModal>
  )
}

const PersonRow = ({
  name,
  avatar,
  sub,
  accent = false,
  onClick,
}: {
  name: string
  avatar: string | null
  sub: string
  accent?: boolean
  onClick: () => void
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors ${
      accent
        ? 'border-brand/40 bg-[var(--brand-soft)]'
        : 'border-gray-100 dark:border-white/[0.06] hover:border-brand'
    }`}
  >
    <Avatar name={name} url={avatar} />
    <span className="flex-1 min-w-0">
      <span className="block text-[15px] font-bold text-ink-strong">{name}</span>
      {sub && <span className="block text-[12.5px] text-gray-600 dark:text-white/60 truncate">{sub}</span>}
    </span>
    <span className="material-icons-outlined text-[20px] text-gray-300">chevron_right</span>
  </button>
)

export default QuickVisitSheet
