// PC 선거 관리 — "모든 선거" 목록 (E안: 공동의회 묶음 + 명패 + 말로 한 줄 + 투표율 막대).
//
// 같은 공동의회 선거는 묶음 머리 아래에 모으고(소속을 줄마다 칩으로 되풀이하지 않는다), 줄 왼쪽 명패 칸에
// 상태를 크게, 가운데에 제목 → 선관위원에게 말하듯 한 문장 → 얇은 투표율 막대, 오른쪽엔 할 일 버튼 하나.
// 수정·링크 복사·삭제는 ⋯ 를 눌러야 펼쳐진다(어르신이 실수로 누르지 않게). 위 탭으로 할 일 / 끝남 / 전체.
// 투표율은 지금 회차(voted_count / voters_total) — 마감된 회차면 그 회차의 최종 투표율이다.
import { useState } from 'react'
import type { ElectionSummary } from '../../../../types/election'
import { isMotion, thresholdText } from '../../../Election/electionShared'
import { spokenDuration, spokenTime } from './liveWords'
import { mainAction, phaseOf, PHASE_LABEL } from './phase'
import type { Phase } from './phase'

interface Props {
  elections: ElectionSummary[]
  now: number
  loadingEdit: number | null
  onNew: () => void
  onBoard: (id: number) => void
  onEdit: (e: ElectionSummary) => void
  onCopyLink: (e: ElectionSummary) => void
  onDelete: (e: ElectionSummary) => void
}

type Tab = 'todo' | 'done' | 'all'

/** 문장 조각 — hl 이면 형광펜 */
type Part = { t: string; hl?: boolean }

const sentence = (e: ElectionSummary, phase: Phase, now: number): Part[] => {
  const round = e.current_round_no ?? 0
  const elected = e.elected_count ?? 0
  const left = Math.max(0, e.seats - elected)
  const total = e.voters_total
  const voted = Math.min(e.voted_count, total || e.voted_count)
  // 찬반 투표 — 후보(찬성·반대 두 칸)·자리·당선 대신 가결·부결로 말한다. 2차가 없어 마감하면 끝난다
  if (isMotion(e.rules) && phase !== 'live') {
    if (phase === 'draft')
      return [
        { t: '찬성·반대', hl: true },
        { t: ' 두 칸, 선거인 ' },
        { t: `${total}명`, hl: true },
        { t: '으로 준비됐어요. 시작하면 투표가 열려요.' },
      ]
    return [{ t: '투표가 끝났어요. 결과는 ' }, { t: elected > 0 ? '가결' : '부결', hl: true }, { t: '이에요.' }]
  }
  switch (phase) {
    case 'live': {
      const parts: Part[] = [{ t: `${total}명 중 ` }, { t: `${voted}명`, hl: true }, { t: '이 투표했어요. ' }]
      if (!e.round_closes_at) return [...parts, { t: '마감은 현황판에서 직접 해요.' }]
      const mins = Math.max(0, Math.round((new Date(e.round_closes_at).getTime() - now) / 60000))
      return [
        ...parts,
        { t: mins <= 0 ? '곧' : `${spokenDuration(mins)} 뒤`, hl: true },
        { t: `(${spokenTime(e.round_closes_at)}) 자동 마감돼요.` },
      ]
    }
    case 'wait':
      return elected > 0
        ? [
            { t: `${round}차에서 ` },
            { t: `${elected}명`, hl: true },
            { t: '이 당선됐어요. ' },
            { t: `남은 ${left}자리`, hl: true },
            { t: `를 위해 ${round + 1}차를 시작해 주세요.` },
          ]
        : [
            { t: `${round}차에서는 당선자가 나오지 않았어요. ` },
            { t: `${left}자리`, hl: true },
            { t: `를 뽑으려면 ${round + 1}차를 시작해 주세요.` },
          ]
    case 'settle':
      return [
        { t: `${e.seats}자리 모두`, hl: true },
        { t: ' 당선자가 정해졌어요. ' },
        { t: '선거를 마치면', hl: true },
        { t: ' 결과가 발표돼요.' },
      ]
    case 'draft':
      return [
        { t: '후보 ' },
        { t: `${e.candidate_count}명`, hl: true },
        { t: ', 선거인 ' },
        { t: `${e.voters_total}명`, hl: true },
        { t: '으로 준비됐어요. 시작하면 1차 투표가 열려요.' },
      ]
    default:
      return [
        { t: '선거가 끝났어요. ' },
        { t: `${e.seats}자리`, hl: true },
        { t: ' 중 ' },
        { t: `${elected}명`, hl: true },
        { t: '이 당선되었어요.' },
      ]
  }
}

const plateWhen = (e: ElectionSummary, phase: Phase): string => {
  const round = e.current_round_no ?? 0
  if (isMotion(e.rules) && phase !== 'live' && phase !== 'draft') return '투표 마감됨'
  if (phase === 'live') return e.round_closes_at ? `${round}차 · ${spokenTime(e.round_closes_at)} 마감` : `${round}차 진행 중`
  if (phase === 'wait') return `${round}차 마감됨`
  if (phase === 'settle') return '당선자 확정'
  if (phase === 'draft') return '투표 전'
  return `${round}차까지`
}

const STANDALONE = '단독 선거'

const MoreIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
)

const RollIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 3h9l4 4v14H6z" />
    <path d="M9 11h7M9 15h7M9 7h3" />
  </svg>
)

const ElectionList = ({ elections, now, loadingEdit, onNew, onBoard, onEdit, onCopyLink, onDelete }: Props) => {
  const [picked, setPicked] = useState<Tab | null>(null)
  const [open, setOpen] = useState<number | null>(null)

  const todoCount = elections.filter((e) => phaseOf(e) !== 'done').length
  const doneCount = elections.length - todoCount
  // 고르기 전엔 할 일이 있으면 할 일, 없으면 전체 — 끝난 선거만 있을 때 빈 칸부터 보이지 않게
  const tab: Tab = picked ?? (todoCount ? 'todo' : 'all')

  const shown = elections.filter((e) => {
    if (tab === 'all') return true
    return (phaseOf(e) === 'done') === (tab === 'done')
  })

  // 공동의회별로 묶는다 — 처음 나온 순서대로, 단독 선거는 맨 뒤 한 묶음
  const groups: { key: string; name: string; rows: ElectionSummary[] }[] = []
  for (const e of shown) {
    const key = e.assembly_id ? `a${e.assembly_id}` : 'solo'
    let g = groups.find((x) => x.key === key)
    if (!g) {
      g = { key, name: e.assembly_id ? (e.assembly_title ?? '공동의회') : STANDALONE, rows: [] }
      groups.push(g)
    }
    g.rows.push(e)
  }
  groups.sort((a, b) => Number(a.key === 'solo') - Number(b.key === 'solo'))

  const TABS: { id: Tab; label: string; n: number }[] = [
    { id: 'todo', label: '할 일 있는 선거', n: todoCount },
    { id: 'done', label: '끝난 선거', n: doneCount },
    { id: 'all', label: '전체', n: elections.length },
  ]

  return (
    <section className="eld-card" aria-label="모든 선거">
      <div className="eld-list-head">
        <h2 className="eld-card-h">모든 선거</h2>
        {elections.length ? (
          <div className="eld-tabs" role="tablist" aria-label="선거 골라 보기">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`eld-tab ${tab === t.id ? 'eld-tab--on' : ''}`}
                onClick={() => {
                  setPicked(t.id)
                  setOpen(null)
                }}
              >
                {t.label} {t.n}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {!elections.length ? (
        <div className="eld-empty">
          <b>등록된 선거가 없습니다</b>
          <p>후보와 선거인 명부만 있으면 바로 시작할 수 있어요</p>
          <button type="button" className="eld-btn" onClick={onNew}>
            + 새 선거 만들기
          </button>
        </div>
      ) : !shown.length ? (
        <p className="eld-list-none">{tab === 'todo' ? '지금 손을 써야 할 선거가 없어요.' : '끝난 선거가 아직 없어요.'}</p>
      ) : (
        groups.map((g) => (
          <div key={`${tab}-${g.key}`}>
            <div className="eld-group">
              <RollIcon />
              <b>{g.name}</b>
              <span>
                · 선거 {g.rows.length}건{g.key === 'solo' ? ' · 공동의회에 묶이지 않은 선거' : ''}
              </span>
            </div>
            {g.rows.map((e) => {
              const phase = phaseOf(e)
              const total = e.voters_total
              const voted = Math.min(e.voted_count, total || e.voted_count)
              const pct = total > 0 ? Math.min(100, Math.round((voted / total) * 100)) : 0
              const isOpen = open === e.id
              return (
                <div key={e.id} className={`eld-item eld-item--${phase}`}>
                  <div className="eld-plate">
                    <b>{PHASE_LABEL[phase](e)}</b>
                    <span>{plateWhen(e, phase)}</span>
                  </div>

                  <div className="min-w-0">
                    <div className="eld-item-title">
                      <b>{e.title}</b>
                      <span>
                        {isMotion(e.rules)
                          ? `찬반 투표 · 찬성 ${thresholdText(e.rules)}이면 가결`
                          : `${e.seats}명 선출 · 당선 기준 ${thresholdText(e.rules)}`}
                      </span>
                    </div>
                    <p className="eld-item-say">
                      {sentence(e, phase, now).map((p, i) =>
                        p.hl ? (
                          <mark key={i} className="eld-hl">
                            {p.t}
                          </mark>
                        ) : (
                          <span key={i}>{p.t}</span>
                        ),
                      )}
                    </p>
                    <div className="eld-rate">
                      <span>{phase === 'draft' ? '투표율' : `${e.current_round_no}차 투표율`}</span>
                      <div className="eld-rate-bar" aria-hidden="true">
                        <i style={{ width: `${phase === 'draft' ? 0 : pct}%` }} />
                      </div>
                      <b className="num">
                        {phase === 'draft' ? (
                          '아직 투표 전'
                        ) : (
                          <>
                            {pct}%{phase !== 'live' ? <small> ({voted} / {total}명)</small> : null}
                          </>
                        )}
                      </b>
                    </div>
                  </div>

                  <div className="eld-item-acts">
                    <div className="eld-item-main">
                      <button
                        type="button"
                        className={`eld-btn eld-btn--sm eld-btn--${phase}`}
                        onClick={() => onBoard(e.id)}
                      >
                        {mainAction(phase, e)}
                      </button>
                      <button
                        type="button"
                        className="eld-more"
                        aria-label={`${e.title} 수정·링크 복사·삭제`}
                        aria-expanded={isOpen}
                        onClick={() => setOpen(isOpen ? null : e.id)}
                      >
                        <MoreIcon />
                      </button>
                    </div>
                    {isOpen ? (
                      <div className="eld-more-menu">
                        <button type="button" onClick={() => onEdit(e)} disabled={loadingEdit === e.id}>
                          {loadingEdit === e.id ? '여는 중…' : '수정'}
                        </button>
                        <button type="button" onClick={() => onCopyLink(e)}>
                          링크 복사
                        </button>
                        <button type="button" className="eld-more-del" onClick={() => onDelete(e)}>
                          삭제
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        ))
      )}
    </section>
  )
}

export default ElectionList
