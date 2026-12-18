// 필사대회 히어로 아래 '대회 소개 + 참여하기/내 작품' — "한 문장 무대"(2026-12-16 C안, 시안 dev/contest-intro?v=c〔시안 화면은 2026-12-18 정리 — git 기록〕).
// 정보를 작은 회색 줄로 늘어놓지 않고 큰 문장 셋으로 말한다:
//   ① 남은 시간("말씀을 손으로 쓰는 시간, 15일 남았어요" — 숫자는 대회 전체 날수에서 굴러 내려온다)
//   ② 함께 쓴 성도("다솔, 우솔, … 4명이 벌써 썼어요" — 형광펜)
//   ③ 내 작품("나는 역대상 23:30을 내 손으로 썼어요") 또는 참여 초대
import { useMemo, type CSSProperties } from 'react'
import type { ContestDetail, ContestEntry } from '../../types/handwritingContest'
import { CardIcon, Medal, PaperThumb, PhaseChip, QuillIcon } from './contestShared'
import { RANK_META, daysUntil, phaseLine } from './contestFormat'

const KST_MONTH_DAY = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' })
const monthDay = (iso: string) => KST_MONTH_DAY.format(new Date(iso))

const SHORT_INVITE = '마음에 닿는 구절 하나면 충분해요'
/** 문장에 이름을 다 늘어놓으면 길어진다 — 이만큼만 부르고 나머지는 '외' */
const NAME_LIMIT = 5

// 숫자로 끝나는 구절(역대상 23:30)도 읽는 소리로 을/를을 고른다
const DIGIT_HAS_FINAL = [true, true, false, true, false, false, true, true, true, false] // 영 일 이 삼 사 오 육 칠 팔 구
const eulReul = (w: string) => {
  const ch = w.trim().slice(-1)
  if (/\d/.test(ch)) return DIGIT_HAS_FINAL[Number(ch)] ? '을' : '를'
  const c = ch.charCodeAt(0) - 0xac00
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? '을' : '를'
}

/** 대회 전체 날수 → 남은 날수로 굴러 내려오는 숫자 */
const RollingDays = ({ from, to }: { from: number; to: number }) => {
  const steps = Math.min(12, Math.max(0, from - to))
  const digits = Array.from({ length: steps + 1 }, (_, i) => Math.round(from - ((from - to) * i) / Math.max(1, steps)))
  return (
    <span className="hw-roll" aria-label={`${to}`}>
      <span style={{ '--n': steps } as CSSProperties} aria-hidden>
        {digits.map((d, i) => (
          <b key={i}>{d}</b>
        ))}
      </span>
    </span>
  )
}

const delay = (s: number) => ({ '--d': `${s}s` }) as CSSProperties

type Props = {
  contest: ContestDetail
  entries: ContestEntry[]
  authed: boolean
  canEnter: boolean
  onWrite: () => void
  onOpenMine: () => void
  onCard: () => void
  onWithdraw: () => void
  withdrawing: boolean
  onConsent: (on: boolean) => void
  consentBusy: boolean
}

const ContestIntro = ({ contest, entries, authed, canEnter, onWrite, onOpenMine, onCard, onWithdraw, withdrawing, onConsent, consentBusy }: Props) => {
  const myEntry = contest.my_entry
  const { phase } = contest

  // 함께 쓴 성도 이름 — 받아 둔 갤러리에서(숨김 제외, 한 사람 한 번)
  const names = useMemo(() => {
    const seen = new Set<number>()
    return entries.filter((e) => !e.is_hidden && !seen.has(e.author.id) && seen.add(e.author.id)).map((e) => e.author)
  }, [entries])
  const shownNames = names.slice(0, NAME_LIMIT)
  const moreNames = contest.entry_count > shownNames.length

  const left = daysUntil(contest.ends_at)
  const totalDays = Math.max(left, Math.round((new Date(contest.ends_at).getTime() - new Date(contest.starts_at).getTime()) / 86_400_000))
  const invite = contest.description?.trim() ? contest.description.trim() : null

  return (
    <div className="hw-stage">
      {/* ① 남은 시간 */}
      <section className="pt-6">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] font-bold hw-stage__meta">
          {contest.title}
          <PhaseChip phase={phase} />
        </p>
        <p className="hw-stage__big mt-3">
          {phase === 'open' ? (
            left === 0 ? (
              <>
                말씀을 손으로 쓰는 시간,
                <br />
                <span className="text-brand">오늘</span>이 마지막 날이에요
              </>
            ) : (
              <>
                말씀을 손으로 쓰는 시간,
                <br />
                <RollingDays from={totalDays} to={left} />일 남았어요
              </>
            )
          ) : phase === 'upcoming' ? (
            <>
              말씀을 손으로 쓰는 시간이
              <br />
              <span className="text-brand">곧</span> 시작돼요
            </>
          ) : phase === 'closed' ? (
            <>
              글씨를 다 받았어요,
              <br />
              <span className="text-brand">발표</span>를 기다려 주세요
            </>
          ) : (
            <>
              손으로 쓴 말씀,
              <br />
              <span className="text-brand">결과</span>가 나왔어요
            </>
          )}
        </p>
        <p className="hw-stage__line mt-3 text-[16px] font-semibold leading-[1.6] hw-stage__meta" style={delay(0.9)}>
          {phase === 'open' ? `${monthDay(contest.ends_at)}까지` : phase === 'upcoming' ? phaseLine(contest) : `${monthDay(contest.starts_at)} ~ ${monthDay(contest.ends_at)}`}
          {invite ? null : ` · ${SHORT_INVITE}`}
        </p>
        {invite ? (
          <p className="hw-stage__line mt-1.5 text-[15.5px] leading-[1.7] hw-stage__meta whitespace-pre-line break-keep" style={delay(1)}>
            {invite}
          </p>
        ) : null}
      </section>

      {/* ② 함께 쓴 성도 */}
      {phase !== 'upcoming' ? (
        <>
          <div className="hw-stage__hr my-6" />
          <section>
            {contest.entry_count > 0 ? (
              <p className="hw-stage__line hw-stage__mid" style={delay(1.2)}>
                {shownNames.length ? (
                  <>
                    {shownNames.map((a, i) => (
                      <span key={a.id}>
                        <span className={myEntry && a.id === myEntry.author.id ? 'text-brand' : ''}>{a.name}</span>
                        {i < shownNames.length - 1 ? <span className="hw-stage__meta font-semibold">, </span> : null}
                      </span>
                    ))}
                    {moreNames ? <span className="hw-stage__meta font-semibold"> 외</span> : null}
                    <br />
                  </>
                ) : null}
                <span className="hw-stage__mark" style={delay(1.7)}>
                  <span className="tabular-nums">{contest.entry_count}</span>명이 {phase === 'open' ? '벌써 썼어요' : '손으로 말씀을 남겼어요'}
                </span>
              </p>
            ) : (
              <p className="hw-stage__line hw-stage__mid" style={delay(1.2)}>
                {phase === 'open' ? (
                  <>
                    아직 아무도 쓰지 않았어요,
                    <br />
                    <span className="text-brand">첫 글씨</span>의 주인공이 되어 주세요
                  </>
                ) : (
                  '출품작이 없었어요'
                )}
              </p>
            )}
            {contest.voter_count > 0 ? (
              <p className="hw-stage__line mt-2 text-[15px] font-semibold hw-stage__meta" style={delay(1.4)}>
                투표한 성도 <span className="tabular-nums">{contest.voter_count}</span>명
              </p>
            ) : null}
          </section>
        </>
      ) : null}

      {/* ③ 내 작품 / 참여 초대 */}
      {myEntry ? (
        <>
          <div className="hw-stage__hr my-6" />
          <section className="hw-stage__line" style={delay(1.6)}>
            <div className="flex items-center gap-4">
              <div className="min-w-0 flex-1">
                {myEntry.rank ? (
                  <p className="mb-1.5 flex items-center gap-1.5 text-[15px] font-bold text-ink-strong">
                    <Medal rank={myEntry.rank} size={22} />
                    {RANK_META[myEntry.rank]?.label} 입상
                  </p>
                ) : null}
                <p className="hw-stage__mid">
                  나는 <span className="hw-stage__ref text-brand">{myEntry.verse_ref}</span>
                  {eulReul(myEntry.verse_ref)}
                  <br />내 손으로 썼어요
                </p>
                <p className="mt-1.5 text-[15px] font-semibold hw-stage__meta">
                  {myEntry.vote_count != null ? (
                    <>
                      받은 표 <span className="tabular-nums">{myEntry.vote_count}</span>개
                    </>
                  ) : (
                    '받은 표는 발표 때 공개돼요'
                  )}
                  {myEntry.is_hidden ? ' · 숨김 처리됐어요' : ''}
                </p>
              </div>
              <button type="button" className="w-[120px] shrink-0" onClick={onOpenMine} aria-label="내 작품 크게 보기">
                <PaperThumb entry={myEntry} maxRatio={1} />
              </button>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={myEntry.card_consent}
              disabled={consentBusy}
              onClick={() => onConsent(!myEntry.card_consent)}
              className="mt-5 flex w-full items-center justify-between gap-3 text-left disabled:opacity-70"
            >
              <span className="text-[15px] font-semibold leading-snug text-ink-strong">입상하면 내 글씨로 말씀카드를 만들어도 돼요</span>
              <span className={`hw-switch ${myEntry.card_consent ? 'is-on' : ''}`} aria-hidden />
            </button>

            <button
              type="button"
              onClick={onCard}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 h-[52px] rounded-2xl bg-brand text-white text-[16px] font-bold"
            >
              <CardIcon size={19} />내 글씨로 말씀카드
            </button>
            {phase === 'open' ? (
              <p className="mt-3 text-center">
                <button type="button" onClick={onWithdraw} disabled={withdrawing} className="hw-stage__link">
                  {withdrawing ? '거두는 중…' : '출품 거두기'}
                </button>
              </p>
            ) : null}
          </section>
        </>
      ) : canEnter ? (
        <>
          <div className="hw-stage__hr my-6" />
          <section className="hw-stage__line" style={delay(1.6)}>
            <p className="hw-stage__mid">
              다음 글씨는 <span className="text-brand">내 차례</span>예요
            </p>
            <button
              type="button"
              onClick={onWrite}
              className="relative mt-4 w-full inline-flex items-center justify-center gap-2 h-[56px] rounded-2xl bg-brand text-white text-[16px] font-bold seal-chip [--seal-radius:1rem]"
            >
              <QuillIcon />
              {authed ? '나도 한 구절 써 보기' : '로그인하고 한 구절 써 보기'}
            </button>
            <p className="mt-2 text-center text-[14px] font-semibold hw-stage__meta">5분이면 충분해요 · 손가락으로도 써져요</p>
          </section>
        </>
      ) : null}
    </div>
  )
}

export default ContestIntro
