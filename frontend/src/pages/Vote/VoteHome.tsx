// 명단 투표 입구 (/vote) — 입장권이 없으면 입장 화면, 있으면 투표 대기 화면.
//
// 스크린 QR 은 /vote?a=공동의회&c=현장번호 로 들어온다. 현장 번호가 따라오면 이름과 번호 뒷자리만 묻고,
// 손으로 주소를 친 분(또는 QR 이 바뀐 뒤 늦게 누른 분)에게는 화면의 현장 번호 4자리를 함께 묻는다.
// 한 사람 = 휴대폰 한 대. 입장권은 이 휴대폰에만 남는다(utils/votePass).
//
// 대기 화면은 공동의회의 투표들을 순서대로 카드로 보여 준다. 투표가 열리면 새로고침하지 않아도
// 카드가 바뀐다(실시간 채널). 어르신이 보는 화면이라 상태는 한글 문장, 할 일은 큰 버튼 하나.
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { enterAsGuest } from '../../api/electionGuest'
import { dropGuestPass, isPassRevoked, resetGuestCache, useGuestHome, useGuestLive } from '../../hooks/useElectionGuest'
import type { ElectionSummary } from '../../types/election'
import { votePass } from '../../utils/votePass'
import { isMotion } from '../Election/electionShared'
import { CheckIcon, Spinner } from '../Survey/surveyUi'
import { GuestFrame, GuestTopBar } from './GuestShell'

const digitsOnly = (v: string, max = 4) => v.replace(/\D/g, '').slice(0, max)

const fieldCls =
  'w-full h-16 px-5 rounded-2xl bg-white dark:bg-white/[0.06] border-2 border-gray-200 dark:border-white/10 text-[22px] font-bold text-ink-strong placeholder:text-gray-300 dark:placeholder:text-white/25 focus:outline-none focus:border-brand'

const EntryForm = ({ onEntered, notice }: { onEntered: () => void; notice?: string | null }) => {
  const [params] = useSearchParams()
  const assemblyId = Number(params.get('a')) || null
  const qrCode = digitsOnly(params.get('c') ?? '')
  const [name, setName] = useState('')
  const [tail, setTail] = useState('')
  const [code, setCode] = useState('')
  // QR 에 현장 번호가 있으면 묻지 않는다. 번호가 바뀌어 거절되면 그때 칸을 연다
  const [askCode, setAskCode] = useState(qrCode.length !== 4)
  const [error, setError] = useState<string | null>(notice ?? null)
  const [pending, setPending] = useState(false)

  const nameRef = useRef<HTMLInputElement>(null)
  const tailRef = useRef<HTMLInputElement>(null)
  const codeRef = useRef<HTMLInputElement>(null)

  const ready = name.trim().length > 0 && tail.length === 4 && (!askCode || code.length === 4)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pending) return
    if (!ready) {
      // 키보드의 '다음'·'이동'이나 아직 흐린 '입장하기'를 눌렀다 — 조용히 무시하지 않고 비어 있는 첫 칸으로 데려간다
      const missing = !name.trim() ? nameRef : tail.length !== 4 ? tailRef : codeRef
      missing.current?.focus()
      return
    }
    setPending(true)
    setError(null)
    try {
      const pass = await enterAsGuest({
        name: name.trim(),
        phone_tail: tail,
        code: askCode ? code : qrCode,
        assembly_id: assemblyId,
      })
      votePass.set(pass)
      onEntered()
    } catch (err) {
      const message = err instanceof Error ? err.message : '입장하지 못했어요'
      setError(message)
      if (message.includes('현장 번호')) setAskCode(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <GuestFrame>
      <GuestTopBar title="공동의회 투표" />
      <form onSubmit={submit} className="max-w-md mx-auto px-5 pt-8 pb-16 lg:pt-14">
        <h2 className="text-[26px] font-extrabold tracking-[-0.03em] text-ink-strong leading-tight lg:text-[32px]">
          투표에 입장해요
        </h2>
        <p className="mt-2 text-[17px] text-ink leading-relaxed break-keep">
          교회에 등록된 <b>이름</b>과 <b>전화번호 뒷자리 4자리</b>를 넣어 주세요.
        </p>

        <label className="block mt-7">
          <span className="block mb-2 text-[16px] font-bold text-ink-strong">이름</span>
          <input
            ref={nameRef}
            className={fieldCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="홍길동"
            autoComplete="name"
            enterKeyHint="next"
          />
        </label>
        <label className="block mt-5">
          <span className="block mb-2 text-[16px] font-bold text-ink-strong">전화번호 뒷자리 4자리</span>
          <input
            className={`${fieldCls} tracking-[0.3em] tabular-nums`}
            ref={tailRef}
            value={tail}
            onChange={(e) => {
              const next = digitsOnly(e.target.value)
              setTail(next)
              // 4자리를 다 쳤으면 현장 번호 칸으로 — 칸을 다시 찾아 누르지 않게
              if (next.length === 4 && tail.length < 4 && askCode && code.length < 4) codeRef.current?.focus()
            }}
            placeholder="1234"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint={askCode ? 'next' : 'go'}
          />
        </label>
        {askCode ? (
          <label className="block mt-5">
            <span className="block mb-2 text-[16px] font-bold text-ink-strong">현장 번호 4자리</span>
            <input
              className={`${fieldCls} tracking-[0.3em] tabular-nums`}
              ref={codeRef}
              value={code}
              onChange={(e) => setCode(digitsOnly(e.target.value))}
              placeholder="0000"
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="go"
            />
            <span className="block mt-2 text-[15px] text-ink-muted break-keep">
              앞 스크린에 크게 보이는 숫자예요. 3분마다 바뀌어요.
            </span>
          </label>
        ) : null}

        {error ? (
          <p role="alert" className="mt-5 px-4 py-3.5 rounded-2xl bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-200 text-[16px] font-semibold leading-relaxed break-keep">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          // 덜 채웠을 때도 막지 않는다 — 막힌 제출 버튼은 키보드 '다음'까지 죽인다(submit 이 빈 칸으로 보낸다)
          disabled={pending}
          aria-disabled={!ready || pending}
          className={`mt-7 w-full h-16 rounded-2xl bg-brand text-white text-[21px] font-extrabold transition-opacity ${
            !ready || pending ? 'opacity-40' : ''
          }`}
        >
          {pending ? '확인하는 중…' : '입장하기'}
        </button>
        <p className="mt-5 text-[15px] text-ink-muted leading-relaxed break-keep">
          휴대폰 한 대에 한 분만 입장할 수 있어요. 가족 휴대폰으로 대신 들어가지 마세요.
          안 되시면 안내 데스크로 오세요.
        </p>
      </form>
    </GuestFrame>
  )
}

type CardState = 'vote' | 'done' | 'paper' | 'waiting' | 'closed' | 'finished'

const cardState = (e: ElectionSummary): CardState => {
  if (e.status === 'finished') return 'finished'
  if (e.current_round_status === 'open') return e.can_vote ? 'vote' : e.paper_issued ? 'paper' : 'done'
  if (e.current_round_no) return 'closed'
  return 'waiting'
}

const STATE_TEXT: Record<CardState, { label: string; hint: string }> = {
  vote: { label: '지금 투표하세요', hint: '아래 버튼을 눌러 투표해 주세요' },
  done: { label: '투표를 마쳤어요', hint: '결과는 마감 뒤에 알려 드려요' },
  // 종이 투표용지를 받은 분 — 아직 기표 전일 수 있어 '마쳤어요'라고 하지 않는다
  paper: { label: '종이 투표용지를 받으셨어요', hint: '받으신 용지에 표시해 투표함에 넣어 주세요' },
  waiting: { label: '투표 시작 전', hint: '시작되면 이 화면이 저절로 바뀌어요' },
  closed: { label: '마감됐어요', hint: '다음 차례를 준비하고 있어요' },
  finished: { label: '선거가 끝났어요', hint: '아래 버튼으로 결과를 볼 수 있어요' },
}

/** 결과를 언제 보게 되는지는 공개 범위마다 다르다 — 못 보는 결과를 약속하지 않는다 */
const stateHint = (state: CardState, e: ElectionSummary): string => {
  const visibility = e.rules.result_visibility
  if (visibility === 'admin_only' && (state === 'done' || state === 'finished')) {
    return '결과는 선거관리위원회가 따로 알려 드려요'
  }
  if (visibility === 'live' && state === 'done') return '지금까지의 현황을 볼 수 있어요'
  return STATE_TEXT[state].hint
}

const ElectionCard = ({ election, onOpen }: { election: ElectionSummary; onOpen: () => void }) => {
  const state = cardState(election)
  const text = STATE_TEXT[state]
  const round = election.current_round_no
  const label =
    state === 'vote' && round ? `${round}차 · ${text.label}` : state === 'done' && round ? `${round}차 ${text.label}` : text.label
  const active = state === 'vote'
  return (
    <section
      className={`rounded-3xl border-2 p-5 lg:p-6 ${
        active
          ? 'border-brand bg-white dark:bg-card-dark shadow-lg shadow-[var(--brand-glow)]'
          : 'border-gray-200/80 dark:border-white/[0.07] bg-white dark:bg-card-dark'
      }`}
    >
      <div className="flex items-start gap-3">
        <h3 className="flex-1 min-w-0 text-[21px] font-extrabold tracking-[-0.02em] text-ink-strong leading-snug break-keep lg:text-[24px]">
          {election.title}
        </h3>
        <span className="shrink-0 mt-1 text-[15px] font-bold text-ink-muted tabular-nums">{isMotion(election.rules) ? '찬반 투표' : `${election.seats}명 선출`}</span>
      </div>
      <p
        className={`mt-3 flex items-center gap-2 text-[18px] font-extrabold ${
          active ? 'text-brand' : state === 'done' ? 'text-emerald-600 dark:text-emerald-300' : 'text-ink-muted'
        }`}
      >
        {state === 'done' ? <CheckIcon size={20} /> : null}
        {state === 'waiting' ? (
          <span className="w-2.5 h-2.5 rounded-full bg-gray-300 dark:bg-white/30" aria-hidden />
        ) : null}
        {active ? <span className="w-2.5 h-2.5 rounded-full bg-brand animate-pulse" aria-hidden /> : null}
        {label}
      </p>
      <p className="mt-1 text-[15px] text-ink-muted break-keep">{stateHint(state, election)}</p>
      {active ? (
        <button
          type="button"
          onClick={onOpen}
          className="mt-4 w-full h-16 rounded-2xl bg-brand text-white text-[20px] font-extrabold"
        >
          투표하러 가기
        </button>
      ) : state === 'finished' || state === 'closed' || state === 'done' || state === 'paper' ? (
        <button
          type="button"
          onClick={onOpen}
          className="mt-4 w-full h-12 rounded-2xl bg-gray-100 dark:bg-white/[0.07] text-[16px] font-bold text-ink-strong"
        >
          {state === 'done' || state === 'paper' || election.rules.result_visibility === 'admin_only'
            ? '투표 현황 보기'
            : '결과 보기'}
        </button>
      ) : null}
    </section>
  )
}

const WaitingRoom = ({ onRevoked }: { onRevoked: () => void }) => {
  const navigate = useNavigate()
  const pass = votePass.get()
  const { data, error, isLoading, refetch } = useGuestHome(!!pass)
  useGuestLive(!!pass)

  const revoked = isPassRevoked(error)
  useEffect(() => {
    // 데스크에서 '입장 풀기'를 했거나 명단이 바뀌었다 — 다시 입장
    if (revoked) onRevoked()
  }, [revoked, onRevoked])

  const elections = useMemo(() => data?.elections ?? [], [data])
  const toVote = elections.filter((e) => cardState(e) === 'vote')
  const allDone = elections.length > 0 && elections.every((e) => cardState(e) !== 'vote' && cardState(e) !== 'waiting')

  return (
    <GuestFrame>
      <GuestTopBar title={data?.assembly_title ?? pass?.assembly_title ?? '공동의회 투표'} />
      <div className="max-w-md mx-auto px-4 pt-6 pb-16 space-y-4 lg:max-w-[720px] lg:pt-10">
        <div className="px-1">
          <p className="text-[24px] font-extrabold tracking-[-0.03em] text-ink-strong lg:text-[30px]">
            {pass?.name} 님, 입장하셨어요
          </p>
          <p className="mt-1.5 text-[16px] text-ink-muted leading-relaxed break-keep lg:text-[18px]">
            {toVote.length
              ? `지금 투표할 수 있는 것이 ${toVote.length}개 있어요.`
              : allDone
                ? '지금은 할 투표가 없어요. 다음 투표가 열리면 저절로 바뀌어요.'
                : '투표가 시작되면 이 화면이 저절로 바뀌어요. 그대로 두고 기다려 주세요.'}
          </p>
        </div>

        {isLoading ? <Spinner /> : null}
        {error && !revoked ? (
          <div className="rounded-2xl p-5 bg-white dark:bg-card-dark text-center">
            <p className="text-[17px] font-bold text-ink-strong">목록을 불러오지 못했어요</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-3 px-6 h-12 rounded-2xl bg-brand text-white text-[17px] font-bold"
            >
              다시 불러오기
            </button>
          </div>
        ) : null}
        {data && !elections.length ? (
          <div className="rounded-3xl p-6 bg-white dark:bg-card-dark border-2 border-gray-200/80 dark:border-white/[0.07] text-center">
            <p className="text-[19px] font-bold text-ink-strong">아직 준비된 투표가 없어요</p>
            <p className="mt-1.5 text-[16px] text-ink-muted">준비되면 이 화면에 나타나요.</p>
          </div>
        ) : null}

        {elections.map((e) => (
          <ElectionCard key={e.id} election={e} onOpen={() => navigate(`/vote/${e.id}`)} />
        ))}

        <p className="px-1 pt-2 text-[14.5px] text-ink-muted leading-relaxed break-keep">
          누구를 골랐는지는 어디에도 남지 않아요(무기명). 휴대폰을 바꾸셔야 하면 안내 데스크로 오세요.
        </p>
      </div>
    </GuestFrame>
  )
}

const VoteHome = () => {
  const qc = useQueryClient()
  const [params] = useSearchParams()
  // 이 휴대폰이 가진 입장권의 공동의회 (없으면 null)
  const [passAssemblyId, setPassAssemblyId] = useState(() => votePass.get()?.assembly_id ?? null)
  const [notice, setNotice] = useState<string | null>(null)
  // 지난 공동의회의 입장권이 남은 휴대폰으로 새 공동의회 QR 을 찍었다 — 예전 대기 화면에 가두지 않고
  // 입장을 다시 받는다. 예전 입장권은 지우지 않는다(새 입장이 성공하면 그때 덮어쓴다) — 잘못 찍은
  // QR 때문에 진행 중인 투표의 입장권을 잃지 않게.
  const qrAssemblyId = Number(params.get('a')) || null
  const otherAssembly = passAssemblyId != null && qrAssemblyId != null && passAssemblyId !== qrAssemblyId
  const onRevoked = useCallback(() => {
    dropGuestPass(qc)
    setNotice('입장이 풀렸어요. 이 휴대폰으로 다시 입장해 주세요.')
    setPassAssemblyId(null)
  }, [qc])

  if (passAssemblyId == null || otherAssembly) {
    return (
      <EntryForm
        notice={notice}
        onEntered={() => {
          resetGuestCache(qc)
          setNotice(null)
          setPassAssemblyId(votePass.get()?.assembly_id ?? null)
        }}
      />
    )
  }
  return <WaitingRoom onRevoked={onRevoked} />
}

export default VoteHome
