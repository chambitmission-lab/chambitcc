/**
 * /dev/contest-intro — 필사대회(/handwriting/:id) 히어로 아래 '대회 소개 + 내 출품' 영역 개편 시안(2026-12-16).
 * 히어로·사연·갤러리는 그대로 두고 이 영역 안만 바꾼다.
 *   ?v=all|now|a|b|c|d  &me=enter(아직 안 냄) &w=m(모바일 폭)
 *   A 원고지 한 줄 — 참여한 성도 이름 첫 글자가 원고지 칸에 한 칸씩 써진다. 빈 칸 커서 = 내 자리. 내 출품엔 접수 도장
 *   B 마감까지 남은 길 — 11.20~1.1을 펜 선 하나로. 펜촉이 오늘까지 그어지고 성탄·마감 표시. 이름 알약 + 폴라로이드
 *   C 한 문장 무대 — 기도방과 같은 문법. "15일 남았어요" 숫자 굴림, 참여·내 작품도 한 문장씩
 *   D 먹빛 한 장 — 넘겨 보기와 같은 먹색 판. 제목이 손글씨로 써지고 숫자 셋은 금빛
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ensureFontFamily, ensureSerifKr } from '../../utils/deferredFonts'
import { CardIcon, HeartIcon, QuillIcon } from '../HandwritingContest/contestShared'
import ContestIntro from '../HandwritingContest/ContestIntro'
import '../HandwritingContest/contest.css'
import type { ContestDetail, ContestEntry } from '../../types/handwritingContest'
import './contestIntroSian.css'

const C = {
  title: '제1회 참빛 손 글씨 대회',
  desc: '빠르게 읽던 말씀도 손으로 쓰면 한 글자씩 오래 머물러요.\n마음에 닿는 구절 하나면 충분해요.',
  left: 15,
  voters: 7,
  names: ['다솔', '우솔', '돌아온탕자', '이사랑'],
  myIndex: 3,
  myRef: '역대상 23:30',
  myVotes: 0,
  votesLeft: 3,
}
// 11.20 → 1.1 = 42일, 오늘 12.16 = 26일째, 성탄 12.25 = 35일째
const TODAY_PCT = (26 / 42) * 100
const XMAS_PCT = (35 / 42) * 100

// 실제 ContestIntro 를 표본 데이터로 — ?v=real
const realEntries = C.names.map((name, i) => ({ id: i + 1, author: { id: i + 1, name, avatar_url: null }, is_hidden: false })) as unknown as ContestEntry[]
const realContest = (mine: boolean) =>
  ({
    id: 1,
    title: C.title,
    description: '',
    phase: 'open',
    starts_at: '2026-11-19T15:00:00Z',
    ends_at: '2026-12-31T15:00:00Z',
    entry_count: 4,
    voter_count: 7,
    my_entry: mine
      ? { id: 4, author: { id: 4, name: '이사랑', avatar_url: null }, verse_ref: C.myRef, vote_count: 0, rank: null, is_hidden: false, card_consent: true, image_url: null, width: 600, height: 500, paper: null, paper_url: null }
      : null,
  }) as unknown as ContestDetail
const Real = ({ mine }: { mine: boolean }) => (
  <ContestIntro contest={realContest(mine)} entries={realEntries} authed canEnter={!mine} onWrite={() => {}} onOpenMine={() => {}} onCard={() => {}} onWithdraw={() => {}} withdrawing={false} onConsent={() => {}} consentBusy={false} />
)

type V = 'now' | 'a' | 'b' | 'c' | 'd' | 'real'
const VARIANTS: Record<V, string> = {
  now: '지금',
  a: 'A 원고지 한 줄',
  b: 'B 마감까지 남은 길',
  c: 'C 한 문장 무대',
  d: 'D 먹빛 한 장',
  real: '적용본(C)',
}

/** 실제 출품 이미지 자리 — 칠판 바탕 분필 글씨 */
const Thumb = ({ size = 22, style }: { size?: number; style?: CSSProperties }) => (
  <div className="hwi-thumb" style={{ fontSize: size, ...style }} aria-label={`${C.myRef} 손글씨`}>
    <span>아침과 저녁마다</span>
    <span>서서 여호와께</span>
    <span>감사하고 찬송하며</span>
  </div>
)

const Switch = ({ on, onClick, label }: { on: boolean; onClick: () => void; label: ReactNode }) => (
  <button type="button" onClick={onClick} className="flex w-full items-center justify-between gap-3 text-left">
    <span className="text-[14.5px] font-semibold leading-snug">{label}</span>
    <span className={`hwi-switch ${on ? 'is-on' : ''}`} aria-hidden />
  </button>
)

const Hearts = ({ left, total = 3, size = 20 }: { left: number; total?: number; size?: number }) => (
  <span className="inline-flex gap-1" aria-hidden>
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className={i < total - left ? 'text-rose-500' : 'text-gray-300 dark:text-white/25'}>
        <HeartIcon filled size={size} />
      </span>
    ))}
  </span>
)

const EnterCta = ({ className = '' }: { className?: string }) => (
  <div className={className}>
    <button type="button" className="hwi-btn hwi-btn--brand w-full">
      <QuillIcon />
      나도 한 구절 써 보기
    </button>
    <p className="mt-2 text-center text-[13.5px] font-semibold hwi-meta">5분이면 충분해요 · 손가락으로도 써져요</p>
  </div>
)

/* ───────── 지금 ───────── */
const Now = ({ mine }: { mine: boolean }) => {
  const [consent, setConsent] = useState(true)
  return (
    <div>
      <div className="flex items-center gap-2">
        <p className="text-[11.5px] font-bold tracking-[0.04em] text-ink-muted">참빛교회 손글씨 성경 필사대회</p>
        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full border border-brand/30 text-brand bg-[var(--brand-soft)]">진행 중</span>
      </div>
      <h2 className="hwi-serif mt-2 text-[23px] font-bold">{C.title}</h2>
      <p className="mt-2.5 text-[14.5px] leading-[1.75] text-ink-muted whitespace-pre-line">{C.desc}</p>
      <p className="mt-3 text-[12.5px] font-semibold text-ink-muted">11. 20. ~ 1. 1. · 마감까지 {C.left}일 남았어요</p>
      <p className="mt-4 text-[13px] text-ink-muted">
        벌써 <b className="text-ink-strong">{C.names.length}</b>명이 자기 글씨로 말씀을 남겼어요 · 투표 {C.voters}명
      </p>
      {mine ? (
        <section className="mt-5 rounded-2xl border border-gray-200/70 dark:border-white/[0.07] bg-white dark:bg-card-dark p-3.5">
          <div className="flex gap-3">
            <Thumb size={11} style={{ width: 84, padding: 6 }} />
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-bold text-brand">출품 완료</p>
              <p className="mt-0.5 text-[14px] font-bold">{C.myRef}</p>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">{C.myVotes}표 받았어요</p>
              <label className="mt-2 flex items-center gap-2 text-[12.5px] text-ink-muted">
                <input type="checkbox" className="w-4 h-4 accent-[var(--brand)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                입상하면 성도들이 내 글씨로 말씀카드를 만들어도 좋아요
              </label>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[var(--brand-soft)] text-brand text-[13px] font-bold">
              <CardIcon size={16} />내 글씨로 말씀카드
            </button>
            <button type="button" className="px-3.5 py-2.5 rounded-xl text-[13px] font-bold text-ink-muted border border-gray-200 dark:border-white/10">
              출품 거두기
            </button>
          </div>
        </section>
      ) : (
        <EnterCta className="mt-5" />
      )}
    </div>
  )
}

/* ───────── A 원고지 한 줄 ───────── */
const A = ({ mine }: { mine: boolean }) => {
  const [consent, setConsent] = useState(true)
  const COLS = 6
  const cells = Array.from({ length: COLS }, (_, i) => i)
  const n = C.names.length
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="hwi-chip">진행 중</span>
        <span className="text-[14px] font-bold hwi-meta">마감까지 {C.left}일 · 1월 1일까지</span>
      </div>
      <h2 className="hwi-serif mt-3 text-[28px] font-bold leading-[1.3]">{C.title}</h2>
      <p className="mt-2 text-[16px] leading-[1.7] hwi-meta">손으로 쓰면 한 글자씩 오래 머물러요.</p>

      <div className="mt-6">
        <div className="mb-2 flex items-baseline justify-between">
          <p className="text-[16px] font-bold">
            원고지에 <b className="text-brand">{n}</b>명이 이름을 남겼어요
          </p>
          <p className="text-[13.5px] font-semibold hwi-meta">투표 {C.voters}명</p>
        </div>
        <div className="hwi-a-grid" style={{ '--cols': COLS } as CSSProperties}>
          {cells.map((i) =>
            i < n ? (
              <div key={i} className={`hwi-a-cell ${mine && i === C.myIndex ? 'is-me' : ''}`} style={{ '--i': i } as CSSProperties}>
                <b>{C.names[i].slice(0, 1)}</b>
              </div>
            ) : (
              <div key={i} className={`hwi-a-cell hwi-a-cell--empty ${!mine && i === n ? 'hwi-a-cell--next' : ''}`} />
            ),
          )}
        </div>
        <div className="hwi-a-names" style={{ '--cols': COLS } as CSSProperties}>
          {cells.map((i) => (
            <span key={i} style={{ '--i': i } as CSSProperties} className={mine && i === C.myIndex ? 'text-brand' : ''}>
              {i < n ? (mine && i === C.myIndex ? '나' : C.names[i]) : ''}
            </span>
          ))}
        </div>
      </div>

      {mine ? (
        <section className="hwi-a-entry mt-6">
          <div className="flex gap-4">
            <div className="relative w-[132px] shrink-0">
              <Thumb size={17} />
              <span className="hwi-stamp" style={{ '--stamp-delay': `${n * 0.38 + 0.5}s` } as CSSProperties}>
                접수
                <small>12.10</small>
              </span>
            </div>
            <div className="min-w-0 flex-1 pt-1">
              <p className="text-[14px] font-bold text-brand">내가 쓴 말씀</p>
              <p className="hwi-serif mt-1 text-[22px] font-bold">{C.myRef}</p>
              <p className="mt-2 flex items-center gap-1.5 text-[15px] font-semibold">
                <span className="text-rose-500">
                  <HeartIcon filled size={18} />
                </span>
                아직 받은 표가 없어요
              </p>
            </div>
          </div>
          <div className="mt-4 border-t border-[var(--card-border)] pt-3.5">
            <Switch on={consent} onClick={() => setConsent((v) => !v)} label="입상하면 내 글씨로 말씀카드를 만들어도 돼요" />
          </div>
          <button type="button" className="hwi-btn hwi-btn--soft mt-4 w-full">
            <CardIcon size={19} />내 글씨로 말씀카드 만들기
          </button>
          <p className="mt-3 text-center">
            <button type="button" className="hwi-link">
              출품 거두기
            </button>
          </p>
        </section>
      ) : (
        <EnterCta className="mt-6" />
      )}
    </div>
  )
}

/* ───────── B 마감까지 남은 길 ───────── */
const B = ({ mine }: { mine: boolean }) => {
  const [consent, setConsent] = useState(true)
  return (
    <div>
      <span className="hwi-chip">진행 중</span>
      <h2 className="hwi-serif mt-3 text-[28px] font-bold leading-[1.3]">{C.title}</h2>
      <p className="mt-2 text-[16px] leading-[1.7] hwi-meta">마음에 닿는 구절 하나면 충분해요.</p>

      <div className="mt-6 rounded-[20px] bg-[var(--surface-container)] px-5 pt-5 pb-4 shadow-[var(--card-shadow)]">
        <div className="flex items-baseline justify-between">
          <p className="text-[17px] font-bold">
            마감까지 <b className="text-brand text-[24px]">{C.left}일</b>
          </p>
          <p className="text-[14px] font-semibold hwi-meta">오늘 12월 16일</p>
        </div>
        <div className="hwi-b-road mt-2" style={{ '--today': `${TODAY_PCT}%` } as CSSProperties}>
          <span className="hwi-b-track" aria-hidden />
          <span className="hwi-b-fill" aria-hidden />
          <span className="hwi-b-tick" style={{ left: `${XMAS_PCT}%` }}>
            <em className="hwi-b-xmas">성탄</em>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#e8b24a" aria-hidden>
              <path d="M12 2l2.6 6.6L21 9.3l-5 4.4 1.6 6.8L12 17l-5.6 3.5L8 13.7 3 9.3l6.4-.7Z" />
            </svg>
          </span>
          <span className="hwi-b-tick" style={{ left: '100%' }}>
            <span className="w-3.5 h-3.5 rounded-full border-[3px] border-[var(--brand)] bg-[var(--surface-container)]" />
          </span>
          <span className="hwi-b-nib" aria-hidden>
            <QuillIcon size={30} />
          </span>
        </div>
        <div className="relative h-6 text-[13.5px] font-bold hwi-meta">
          <span className="absolute left-0">11월 20일 시작</span>
          <span className="absolute right-0">1월 1일 마감</span>
        </div>
      </div>

      <div className="mt-6">
        <p className="text-[16px] font-bold">
          <b className="text-brand">{C.names.length}</b>명이 손으로 말씀을 남겼어요
          <span className="ml-1.5 text-[14px] font-semibold hwi-meta">· 투표 {C.voters}명</span>
        </p>
        <div className="hwi-b-names mt-3">
          {C.names.map((nm, i) => {
            const me = mine && i === C.myIndex
            return (
              <span key={nm} className={`hwi-b-name ${me ? 'is-me' : ''}`} style={{ '--i': i } as CSSProperties}>
                <i>{nm.slice(0, 1)}</i>
                {me ? `${nm} (나)` : nm}
              </span>
            )
          })}
        </div>
      </div>

      {mine ? (
        <section className="mt-7 flex gap-5 items-start">
          <div className="w-[136px] shrink-0 hwi-b-polaroid">
            <Thumb size={16} style={{ borderRadius: 2 }} />
            <p>{C.myRef}</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold text-brand">출품했어요</p>
            <p className="mt-1 text-[19px] font-bold leading-snug">내 글씨가 갤러리에 걸렸어요</p>
            <p className="mt-1.5 text-[15px] font-semibold hwi-meta">받은 표 {C.myVotes}개</p>
            <button type="button" className="hwi-btn hwi-btn--soft mt-4 w-full !h-12 !text-[15px]">
              <CardIcon size={18} />말씀카드 만들기
            </button>
            <p className="mt-2.5">
              <button type="button" className="hwi-link">
                출품 거두기
              </button>
            </p>
          </div>
        </section>
      ) : (
        <EnterCta className="mt-7" />
      )}
      {mine ? (
        <div className="mt-5 rounded-2xl bg-[var(--surface-container)] px-4 py-3.5 shadow-[var(--card-shadow)]">
          <Switch on={consent} onClick={() => setConsent((v) => !v)} label="입상하면 내 글씨로 말씀카드를 만들어도 돼요" />
        </div>
      ) : null}
    </div>
  )
}

/* ───────── C 한 문장 무대 ───────── */
const Roll = ({ to }: { to: number }) => {
  // 42(대회 전체 날수) → 15 로 굴러 내려온다
  const digits = Array.from({ length: 13 }, (_, i) => to + 27 - Math.round((i * 27) / 12))
  return (
    <span className="hwi-c-num">
      <span style={{ '--n': digits.length - 1 } as CSSProperties}>
        {digits.map((d, i) => (
          <b key={i}>{d}</b>
        ))}
      </span>
    </span>
  )
}

const Cv = ({ mine }: { mine: boolean }) => {
  const [consent, setConsent] = useState(true)
  return (
    <div>
      <p className="text-[14px] font-bold hwi-meta">
        {C.title} <span className="hwi-chip ml-1.5 align-middle">진행 중</span>
      </p>
      <p className="hwi-c-big mt-3">
        말씀을 손으로 쓰는 시간,
        <br />
        <Roll to={C.left} />일 남았어요
      </p>
      <p className="hwi-c-line mt-3 text-[16px] font-semibold hwi-meta" style={{ '--d': '0.9s' } as CSSProperties}>
        1월 1일까지 · 마음에 닿는 구절 하나면 충분해요
      </p>

      <div className="hwi-c-hr my-6" />

      <p className="hwi-c-line text-[21px] font-bold leading-[1.5] tracking-[-0.03em]" style={{ '--d': '1.2s' } as CSSProperties}>
        {C.names.map((nm, i) => (
          <span key={nm}>
            <span className={mine && i === C.myIndex ? 'text-brand' : ''}>{nm}</span>
            {i < C.names.length - 1 ? <span className="hwi-meta font-semibold">, </span> : null}
          </span>
        ))}
        <br />
        <span className="hwi-c-mark" style={{ '--d': '1.7s' } as CSSProperties}>
          {C.names.length}명이 벌써 썼어요
        </span>
      </p>
      <p className="hwi-c-line mt-2 text-[15px] font-semibold hwi-meta" style={{ '--d': '1.4s' } as CSSProperties}>
        투표한 성도 {C.voters}명
      </p>

      <div className="hwi-c-hr my-6" />

      {mine ? (
        <section className="hwi-c-line" style={{ '--d': '1.6s' } as CSSProperties}>
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[21px] font-bold leading-[1.5] tracking-[-0.03em]">
                나는 <span className="hwi-serif text-brand">{C.myRef}</span>을
                <br />
                내 손으로 썼어요
              </p>
              <p className="mt-1.5 text-[15px] font-semibold hwi-meta">받은 표 {C.myVotes}개 · 발표 1월 첫 주일</p>
            </div>
            <Thumb size={15} style={{ width: 120, flexShrink: 0 }} />
          </div>
          <div className="mt-5">
            <Switch on={consent} onClick={() => setConsent((v) => !v)} label="입상하면 내 글씨로 말씀카드를 만들어도 돼요" />
          </div>
          <div className="mt-5 flex items-center gap-3">
            <button type="button" className="hwi-btn hwi-btn--brand flex-1">
              <CardIcon size={19} />내 글씨로 말씀카드
            </button>
          </div>
          <p className="mt-3 text-center">
            <button type="button" className="hwi-link">
              출품 거두기
            </button>
          </p>
        </section>
      ) : (
        <section className="hwi-c-line" style={{ '--d': '1.6s' } as CSSProperties}>
          <p className="text-[21px] font-bold leading-[1.5] tracking-[-0.03em]">
            다음 칸은 <span className="text-brand">당신의 글씨</span>예요
          </p>
          <EnterCta className="mt-4" />
        </section>
      )}
    </div>
  )
}

/* ───────── D 먹빛 한 장 ───────── */
const D = ({ mine }: { mine: boolean }) => {
  const [consent, setConsent] = useState(true)
  return (
    <div className="hwi-d">
      <p className="relative text-[13.5px] font-bold text-[#f6c86e]">참빛교회 손글씨 성경 필사대회 · 진행 중</p>
      <h2 className="hwi-d-title relative mt-3">{C.title}</h2>
      <p className="hwi-d-sub relative mt-3 text-[16px] leading-[1.7] whitespace-pre-line break-keep">{C.desc}</p>

      <div className="hwi-d-row relative mt-5">
        <div>
          <b>D-{C.left}</b>
          <span>1월 1일 마감</span>
        </div>
        <div>
          <b>{C.names.length}명</b>
          <span>손으로 썼어요</span>
        </div>
        <div>
          <b>{C.voters}명</b>
          <span>투표했어요</span>
        </div>
      </div>

      {mine ? (
        <section className="hwi-d-mine relative mt-5">
          <div className="flex gap-3.5">
            <Thumb size={14} style={{ width: 110, flexShrink: 0, boxShadow: '0 0 0 1px rgba(243,234,216,.12)' }} />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-bold text-[#f6c86e]">내 출품작</p>
              <p className="hwi-serif mt-1 text-[21px] font-bold text-[#fbf1dc]">{C.myRef}</p>
              <p className="mt-1.5 flex items-center gap-2 text-[14.5px] font-semibold text-[rgba(243,234,216,.8)]">
                <Hearts left={3} total={3} size={16} /> 받은 표 {C.myVotes}개
              </p>
            </div>
          </div>
          <div className="mt-4 border-t border-[rgba(243,234,216,.12)] pt-3.5 text-[#f3ead8]">
            <Switch on={consent} onClick={() => setConsent((v) => !v)} label="입상하면 내 글씨로 말씀카드를 만들어도 돼요" />
          </div>
          <button type="button" className="hwi-btn hwi-d-btn mt-4 w-full">
            <CardIcon size={19} />내 글씨로 말씀카드
          </button>
          <p className="mt-3 text-center">
            <button type="button" className="hwi-link !text-[rgba(243,234,216,.6)]">
              출품 거두기
            </button>
          </p>
        </section>
      ) : (
        <div className="relative mt-5">
          <button type="button" className="hwi-btn hwi-d-btn w-full">
            <QuillIcon />
            나도 한 구절 써 보기
          </button>
          <p className="mt-2 text-center text-[13.5px] font-semibold text-[rgba(243,234,216,.75)]">5분이면 충분해요 · 손가락으로도 써져요</p>
        </div>
      )}
    </div>
  )
}

const BODY: Record<V, (p: { mine: boolean }) => ReactNode> = { now: Now, a: A, b: B, c: Cv, d: D, real: Real }

const ContestIntroSian = () => {
  const [sp, setSp] = useSearchParams()
  const raw = sp.get('v') ?? 'all'
  const v = (raw in VARIANTS || raw === 'all' ? raw : 'all') as V | 'all'
  const mine = sp.get('me') !== 'enter'
  const mobile = sp.get('w') === 'm'
  const [play, setPlay] = useState(0)
  useEffect(() => {
    void ensureSerifKr()
    void ensureFontFamily('nanumPen')
  }, [])
  const set = (k: string, val: string | null) => {
    const n = new URLSearchParams(sp)
    if (val === null) n.delete(k)
    else n.set(k, val)
    setSp(n, { replace: true })
  }
  const shown: V[] = v === 'all' ? (Object.keys(VARIANTS) as V[]) : [v]
  const pill = (on: boolean) => `px-4 h-10 rounded-full border ${on ? 'bg-brand text-white border-brand' : 'bg-surface text-ink-strong border-border-light'}`

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] py-6 px-4">
      <div className="max-w-[1200px] mx-auto mb-5 flex flex-wrap items-center gap-2 text-[14px] font-bold">
        <span className="text-ink-strong mr-2">필사대회 소개 영역 시안</span>
        <button type="button" onClick={() => set('v', null)} className={pill(v === 'all')}>
          모두 나란히
        </button>
        {(Object.keys(VARIANTS) as V[]).map((k) => (
          <button key={k} type="button" onClick={() => set('v', k)} className={pill(v === k)}>
            {VARIANTS[k]}
          </button>
        ))}
        <span className="w-full" />
        <button type="button" onClick={() => set('me', mine ? 'enter' : null)} className={pill(false)}>
          {mine ? '내가 이미 냄 → 아직 안 낸 성도로' : '아직 안 냄 → 이미 낸 성도로'}
        </button>
        <button type="button" onClick={() => set('w', mobile ? null : 'm')} className={pill(false)}>
          {mobile ? 'PC 폭으로' : '모바일 폭으로'}
        </button>
        <button type="button" onClick={() => setPlay((p) => p + 1)} className={pill(false)}>
          움직임 다시 보기
        </button>
      </div>

      <div className={`mx-auto grid items-start gap-6 ${v === 'all' ? (mobile ? 'max-w-[1300px] grid-cols-[repeat(auto-fill,minmax(380px,1fr))]' : 'max-w-[1300px] grid-cols-[repeat(auto-fill,minmax(560px,1fr))]') : mobile ? 'max-w-[400px]' : 'max-w-[760px]'}`}>
        {shown.map((k) => {
          const Body = BODY[k]
          return (
            <div key={`${k}-${play}-${mine}`}>
              <p className="mb-2 text-[15px] font-extrabold text-ink-strong">{VARIANTS[k]}</p>
              <div className="hwi-frame">
                <Body mine={mine} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default ContestIntroSian
