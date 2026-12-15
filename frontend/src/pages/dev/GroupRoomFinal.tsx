/**
 * /dev/group-room — 기도방(/groups/:id) 최종 시안(2026-12-15). 2차 D "한 문장 무대"를 오늘·기도·우리 세 탭에 통일.
 * 문법: ① 탭 첫머리 = 거대한 문장 하나(숫자·이름만 파랑) ② 섹션 = 작은 머리말 + 큰 글자 하나 + 설명
 *       ③ 말씀만 명조 ④ 카드 상자 대신 가는 선으로 구획 ⑤ 움직임은 들어올 때·누를 때 한 번
 * ?tab=today|prayers|members &admin=1(관리자 시점) &w=m(모바일 폭)
 * &num=a(작은 머리 번호)|b(연한 큰 숫자)|c(동그라미)|d(번호 대신 함께 기도한 수) — 외곽선 숫자는 획 겹침이 보여 폐기
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckIcon, PrayIcon } from '../Groups/GroupIcons'
import { ensureSerifKr } from '../../utils/deferredFonts'
import './groupRoomFinal.css'

// ── 표본 ──────────────────────────────────────────────
const ROOM = { name: '새벽을 깨우는 기도방', code: 'K7Q2PM' }
type Member = { id: number; name: string; me?: boolean; admin?: boolean; joined: string }
const MEMBERS: Member[] = [
  { id: 1, name: '안녕', admin: true, joined: '2026년 3월' },
  { id: 2, name: '은혜로', joined: '2026년 4월' },
  { id: 3, name: '돌아온탕자', me: true, joined: '2026년 6월' },
  { id: 4, name: '소망이', joined: '2026년 8월' },
  { id: 5, name: '다윗', joined: '2026년 10월' },
  { id: 6, name: '룻', joined: '2026년 11월' },
]
const RELAY_NOW = 1
const RELAY_NEXT = 3
const CARE = [
  { name: '다윗', days: 18 },
  { name: '룻', days: 11 },
]
const REQUESTS = [{ name: '사무엘', msg: '교회 청년부 친구 소개로 왔어요' }]

type Prayer = {
  id: number
  author: string
  title: string
  body: string
  prayed: number
  ago: string
  answered?: { note: string; ago: string }
}
const PRAYERS: Prayer[] = [
  {
    id: 1,
    author: '은혜로',
    title: '어머니 무릎 수술이 잘 끝나고 회복이 빠르도록',
    body: '목요일 오전에 수술 들어가세요. 연세가 있으셔서 마취가 걱정돼요. 회복하시는 동안 마음도 지치지 않으시게요.',
    prayed: 3,
    ago: '2일 전',
  },
  {
    id: 2,
    author: '소망이',
    title: '다음 주 면접을 앞두고 마음에 평안을 주시도록',
    body: '세 번째 최종 면접이에요. 결과보다 그 자리에서 떨지 않고 정직하게 말할 수 있게요.',
    prayed: 1,
    ago: '어제',
  },
  {
    id: 3,
    author: '안녕',
    title: '청년부 성탄 찬양 준비가 은혜롭게',
    body: '연습 시간이 부족한데 다들 바빠요. 서로 지치지 않고 기쁨으로 준비하도록.',
    prayed: 4,
    ago: '5일 전',
  },
  {
    id: 4,
    author: '돌아온탕자',
    title: '아버지와 다시 대화를 시작할 수 있도록',
    body: '몇 년째 연락을 못 했는데 이번 성탄에 먼저 전화해 보려고 해요.',
    prayed: 5,
    ago: '3주 전',
    answered: { note: '지난 주일에 아버지와 한 시간 통화했어요. 성탄에 집에 오라고 하셨어요. 함께 기도해 주셔서 고마워요.', ago: '4일 전' },
  },
]
const WEEK = [
  { day: '수', n: 0 },
  { day: '목', n: 2 },
  { day: '금', n: 3 },
  { day: '토', n: 1 },
  { day: '주일', n: 4 },
  { day: '월', n: 0 },
  { day: '오늘', n: 1, today: true },
]
const VERSE = {
  theme: '두려울 때',
  head: '두려워하지 말라',
  rest: '내가 너와 함께 함이라 놀라지 말라 나는 네 하나님이 됨이라 내가 너를 굳세게 하리라 참으로 너를 도와 주리라 참으로 나의 의로운 오른손으로 너를 붙들리라',
  ref: '이사야 41:10',
}
const MEETING = { title: '성탄 감사 기도회', day: 24, when: '수요일 저녁 8시', where: '본당 2층 소예배실', going: 4 }

// ── 공용 조각 ─────────────────────────────────────────
const Avatar = ({ name, size = 36 }: { name: string; size?: number }) => (
  <span className="gr-avatar" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
    {name.charAt(0)}
  </span>
)

const useRoll = (target: number, ms = 650) => {
  const [v, setV] = useState(target)
  useEffect(() => {
    const from = v
    if (from === target) return
    const t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      setV(Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])
  return v
}

const useInView = () => {
  const [el, setEl] = useState<HTMLElement | null>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [el])
  return [setEl, inView] as const
}

/** 탭 첫머리 큰 문장 — 줄마다 아래서 올라온다 */
const Stage = ({ kicker, lines, children }: { kicker: string; lines: ReactNode[]; children?: ReactNode }) => (
  <section className="gr-stage">
    <p className="gr-date">{kicker}</p>
    <h2 className="gr-head">
      {lines.map((l, i) => (
        <span key={i} className="gr-line" style={{ animationDelay: `${i * 90}ms` }}>
          {l}
        </span>
      ))}
    </h2>
    {children}
  </section>
)

const Kicker = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <div className="gr-kicker">
    <span>{children}</span>
    {right}
  </div>
)

/** 검은 막대 CTA — 오른쪽 파란 사각 화살표. 누르면 파랑으로 뒤집힘 */
const BarCta = ({ label, doneLabel, done, onClick }: { label: string; doneLabel?: string; done?: boolean; onClick?: () => void }) => (
  <button type="button" className={`gr-cta ${done ? 'is-done' : ''}`} onClick={onClick}>
    <span>{done && doneLabel ? doneLabel : label}</span>
    <span className="gr-cta-arrow">{done ? <CheckIcon size={20} /> : '→'}</span>
  </button>
)

const PrayToggle = ({ on, onToggle, count }: { on: boolean; onToggle: () => void; count: number }) => (
  <button type="button" onClick={onToggle} className={`gr-pray ${on ? 'is-on' : ''}`} aria-pressed={on}>
    <span className="gr-pray-dot">{on && <CheckIcon size={13} />}</span>
    <span>{on ? '기도했어요' : '함께 기도'}</span>
    <b className="tabular-nums">{count + (on ? 1 : 0)}</b>
  </button>
)

const usePrayedSet = () => {
  const [s, setS] = useState<Set<number>>(new Set())
  const toggle = (id: number) =>
    setS((prev) => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  return [s, toggle] as const
}

/** 기도제목 한 줄 — 오늘·기도 탭 공용. 번호는 외곽선 숫자 */
const PrayerRow = ({
  p,
  no,
  on,
  onToggle,
  full,
}: {
  p: Prayer
  no: number
  on: boolean
  onToggle: () => void
  full?: boolean
}) => (
  <li className={`gr-prow ${p.answered ? 'is-answered' : ''}`}>
    <span className="gr-no">
      <span className="gr-no-ord">{String(no).padStart(2, '0')}</span>
      <span className="gr-no-count">
        <b key={on ? 'on' : 'off'} className="tabular-nums">{p.prayed + (on ? 1 : 0)}</b>명 기도
      </span>
    </span>
    <div className="flex-1 min-w-0">
      {p.answered && <span className="gr-answered-tag">응답됐어요 · {p.answered.ago}</span>}
      <p className="gr-ptitle">{p.title}</p>
      {full && <p className="gr-pbody">{p.body}</p>}
      {full && p.answered && (
        <blockquote className="gr-serif gr-testimony">“{p.answered.note}”</blockquote>
      )}
      <div className="gr-pmeta">
        <span className="gr-pwho">
          <Avatar name={p.author} size={24} />
          {p.author} · {p.ago}
        </span>
        <PrayToggle on={on} onToggle={onToggle} count={p.prayed} />
      </div>
    </div>
  </li>
)

// ══ 오늘 ══════════════════════════════════════════════
const TodayTab = ({ goPrayers }: { goPrayers: () => void }) => {
  const [lit, setLit] = useState(false)
  const [prayed, toggle] = usePrayedSet()
  const today = useRoll(lit ? 2 : 1)
  const week = useRoll(lit ? 12 : 11)
  const [verseRef, verseIn] = useInView()
  const relay = MEMBERS[RELAY_NOW]
  const who = lit ? ['은혜로', '나'] : ['은혜로']
  const open = PRAYERS.filter((p) => !p.answered)

  return (
    <>
      <Stage
        kicker="12월 15일 화요일"
        lines={[
          <>
            오늘 <em className="tabular-nums">{today}명</em>이
          </>,
          '이 방을 위해',
          '기도했어요',
        ]}
      >
        <div className="gr-who">
          {who.map((n) => (
            <span key={n} className="gr-chip">
              <Avatar name={n === '나' ? '돌아온탕자' : n} size={26} />
              {n}
            </span>
          ))}
        </div>
        <BarCta label="오늘의 중보 시작하기" doneLabel="나도 기도했어요" done={lit} onClick={() => setLit((v) => !v)} />
      </Stage>

      <section className="gr-sec gr-split">
        <div>
          <Kicker>이번 주 함께</Kicker>
          <p className="gr-giant tabular-nums">
            {week}
            <small>번</small>
          </p>
        </div>
        <div className="gr-days">
          {WEEK.map((d) => {
            const n = d.today ? d.n + (lit ? 1 : 0) : d.n
            return (
              <span key={d.day} className={`${n ? 'is-on' : ''} ${d.today ? 'is-today' : ''}`}>
                <b>{d.day}</b>
                <i className="tabular-nums">{n || '–'}</i>
              </span>
            )
          })}
        </div>
      </section>

      <section className="gr-sec">
        <Kicker>이번 주의 이름 · 중보 릴레이</Kicker>
        <p className="gr-name">{relay.name}</p>
        <p className="gr-name-sub">
          <span>한 주 동안 우리 모두 이 이름을 부르며 기도해요</span>
          <span className="gr-next">
            다음 주 <b>{MEMBERS[RELAY_NEXT].name}</b> →
          </span>
        </p>
      </section>

      <section ref={verseRef} className={`gr-sec gr-verse ${verseIn ? 'is-in' : ''}`}>
        <Kicker>오늘의 말씀 · {VERSE.theme}</Kicker>
        <p className="gr-serif gr-verse-head">
          <mark>{VERSE.head}</mark>
        </p>
        <p className="gr-serif gr-verse-rest">{VERSE.rest}</p>
        <p className="gr-ref">{VERSE.ref}</p>
      </section>

      <section className="gr-sec">
        <Kicker
          right={
            <button type="button" className="gr-link" onClick={goPrayers}>
              모두 보기 →
            </button>
          }
        >
          함께 기도할 제목 {open.length}
        </Kicker>
        <ol>
          {open.slice(0, 2).map((p, i) => (
            <PrayerRow key={p.id} p={p} no={i + 1} on={prayed.has(p.id)} onToggle={() => toggle(p.id)} />
          ))}
        </ol>
      </section>

      <section className="gr-sec gr-meet">
        <span className="gr-meet-day">
          {MEETING.day}
          <small>DEC</small>
        </span>
        <div className="min-w-0 flex-1">
          <Kicker>다가오는 모임</Kicker>
          <p className="gr-meet-title">{MEETING.title}</p>
          <p className="gr-meet-sub">
            {MEETING.when} · {MEETING.where}
          </p>
        </div>
        <span className="gr-pill">{MEETING.going}명 참석</span>
      </section>
    </>
  )
}

// ══ 기도 ══════════════════════════════════════════════
const PrayersTab = () => {
  const [mode, setMode] = useState<'all' | 'grace'>('all')
  const [sort, setSort] = useState<'latest' | 'popular'>('latest')
  const [prayed, toggle] = usePrayedSet()
  const answered = PRAYERS.filter((p) => p.answered)
  const list = useMemo(() => {
    const base = mode === 'grace' ? answered : PRAYERS
    return sort === 'popular' ? [...base].sort((a, b) => b.prayed - a.prayed) : base
  }, [mode, sort, answered])

  return (
    <>
      <Stage
        kicker="우리 방의 기도"
        lines={[
          <>
            기도제목 <em className="tabular-nums">{PRAYERS.length}개</em>,
          </>,
          <>
            그중 <em className="tabular-nums">{answered.length}개</em>가
          </>,
          '응답됐어요',
        ]}
      >
        <button type="button" className="gr-compose">
          <Avatar name="돌아온탕자" size={40} />
          <span>어떤 기도가 필요하세요?</span>
          <span className="gr-cta-arrow">→</span>
        </button>
      </Stage>

      <section className="gr-sec gr-sec-tight">
        <div className="gr-filter">
          <button type="button" className={mode === 'all' ? 'is-on' : ''} onClick={() => setMode('all')}>
            전체 <sup className="tabular-nums">{PRAYERS.length}</sup>
          </button>
          <button type="button" className={mode === 'grace' ? 'is-on' : ''} onClick={() => setMode('grace')}>
            은혜의 기록 <sup className="tabular-nums">{answered.length}</sup>
          </button>
          <button
            type="button"
            className="gr-sort"
            onClick={() => setSort((s) => (s === 'latest' ? 'popular' : 'latest'))}
          >
            {sort === 'latest' ? '최신순' : '함께 많이 기도한 순'} ↕
          </button>
        </div>
        {mode === 'grace' && (
          <p className="gr-mode-note">기도가 응답되면 이곳에 은혜의 기록이 쌓여요</p>
        )}
        <ol key={mode + sort} className="gr-plist">
          {list.map((p, i) => (
            <PrayerRow
              key={p.id}
              p={p}
              no={i + 1}
              on={prayed.has(p.id)}
              onToggle={() => toggle(p.id)}
              full
            />
          ))}
        </ol>
      </section>
    </>
  )
}

// ══ 우리 ══════════════════════════════════════════════
const MembersTab = ({ admin }: { admin: boolean }) => {
  const [copied, setCopied] = useState(false)
  const [decided, setDecided] = useState<string | null>(null)

  return (
    <>
      <Stage
        kicker={ROOM.name}
        lines={[
          <>
            <em className="tabular-nums">{MEMBERS.length}명</em>이
          </>,
          '서로를 위해',
          '기도하고 있어요',
        ]}
      >
        <div className="gr-who">
          {MEMBERS.map((m) => (
            <Avatar key={m.id} name={m.name} size={40} />
          ))}
        </div>
      </Stage>

      {admin && REQUESTS.length > 0 && (
        <section className="gr-sec">
          <Kicker right={<span className="gr-only">관리자만 보여요</span>}>가입 신청 {REQUESTS.length}</Kicker>
          {REQUESTS.map((r) => (
            <div key={r.name} className="gr-req">
              <Avatar name={r.name} size={48} />
              <div className="flex-1 min-w-0">
                <p className="gr-mname">{r.name}</p>
                <p className="gr-msub">“{r.msg}”</p>
              </div>
              {decided ? (
                <span className="gr-pill">{decided}</span>
              ) : (
                <div className="flex gap-2">
                  <button type="button" className="gr-btn-ghost" onClick={() => setDecided('거절했어요')}>
                    거절
                  </button>
                  <button type="button" className="gr-btn" onClick={() => setDecided('함께하게 됐어요')}>
                    승인
                  </button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {admin && (
        <section className="gr-sec">
          <Kicker right={<span className="gr-only">관리자만 보여요</span>}>요즘 소식이 뜸한 멤버</Kicker>
          <div className="gr-care">
            {CARE.map((c) => (
              <div key={c.name}>
                <p className="gr-care-n tabular-nums">
                  {c.days}
                  <small>일째</small>
                </p>
                <p className="gr-care-name">{c.name}님</p>
                <button type="button" className="gr-link">안부 남기기 →</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="gr-sec">
        <Kicker>릴레이 순서 · 가입한 순서대로 한 주씩</Kicker>
        <ol className="gr-mlist">
          {MEMBERS.map((m, i) => {
            const now = i === RELAY_NOW
            return (
              <li key={m.id} className={now ? 'is-now' : ''}>
                <span className="gr-no">
                  <span className="gr-no-ord">{String(i + 1).padStart(2, '0')}</span>
                </span>
                <Avatar name={m.name} size={44} />
                <div className="flex-1 min-w-0">
                  <p className="gr-mname">
                    {m.name}
                    {m.me && <span className="gr-me">나</span>}
                  </p>
                  <p className="gr-msub">
                    {now ? '이번 주 기도 대상이에요' : i === RELAY_NEXT ? '다음 주 차례예요' : `${m.joined}부터 함께`}
                  </p>
                </div>
                {m.admin && <span className="gr-pill">관리자</span>}
                {admin && !m.me && (
                  <button type="button" className="gr-more" aria-label={`${m.name} 관리`}>
                    ⋯
                  </button>
                )}
              </li>
            )
          })}
        </ol>
      </section>

      <section className="gr-sec">
        <Kicker>친구 부르기</Kicker>
        <p className="gr-code tabular-nums">
          {ROOM.code.split('').map((c, i) => (
            <span key={i} style={{ animationDelay: `${i * 60}ms` }}>
              {c}
            </span>
          ))}
        </p>
        <p className="gr-name-sub">
          <span>이 코드를 알려주거나, 모임 자리에서 QR을 보여주세요</span>
        </p>
        <div className="gr-invite">
          <BarCta
            label="초대 링크 복사하기"
            doneLabel="복사했어요"
            done={copied}
            onClick={() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1600)
            }}
          />
          <button type="button" className="gr-btn-ghost gr-btn-lg">QR 보여주기</button>
        </div>
      </section>

      <p className="gr-leave">방을 나가려면 오른쪽 위 설정에서 할 수 있어요</p>
    </>
  )
}

// ── 껍데기 ────────────────────────────────────────────
type Tab = 'today' | 'prayers' | 'members'
type NumStyle = 'a' | 'b' | 'c' | 'd'
const NUM_STYLES: Record<NumStyle, string> = {
  a: 'A 작은 머리 번호',
  b: 'B 연한 큰 숫자',
  c: 'C 동그라미',
  d: 'D 함께 기도한 수',
}
const TABS: { key: Tab; label: string }[] = [
  { key: 'today', label: '오늘' },
  { key: 'prayers', label: '기도' },
  { key: 'members', label: '우리' },
]

const GroupRoomFinal = () => {
  const [sp, setSp] = useSearchParams()
  const tab = (['today', 'prayers', 'members'].includes(sp.get('tab') ?? '') ? sp.get('tab') : 'today') as Tab
  const admin = sp.get('admin') === '1'
  const mobile = sp.get('w') === 'm'
  const num = (['a', 'b', 'c', 'd'].includes(sp.get('num') ?? '') ? sp.get('num') : 'd') as NumStyle
  useEffect(() => {
    void ensureSerifKr()
  }, [])
  const set = (k: string, val: string | null) => {
    const n = new URLSearchParams(sp)
    if (val === null) n.delete(k)
    else n.set(k, val)
    setSp(n, { replace: true })
  }

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] py-6 px-4">
      <div className="max-w-[900px] mx-auto mb-5 flex flex-wrap items-center gap-2 text-[14px] font-bold">
        <span className="text-ink-strong mr-2">기도방 최종 시안 (D 한 문장 무대)</span>
        <span className="w-full" />
        <span className="text-ink-strong mr-1">번호 모양</span>
        {(Object.keys(NUM_STYLES) as NumStyle[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => set('num', k)}
            className={`px-4 h-10 rounded-full border ${num === k ? 'bg-brand text-white border-brand' : 'bg-surface text-ink-strong border-border-light'}`}
          >
            {NUM_STYLES[k]}
          </button>
        ))}
        <span className="w-full" />
        <button
          type="button"
          onClick={() => set('admin', admin ? null : '1')}
          className={`px-4 h-10 rounded-full border ${admin ? 'bg-brand text-white border-brand' : 'bg-surface text-ink-strong border-border-light'}`}
        >
          관리자 시점 {admin ? '켬' : '끔'}
        </button>
        <button
          type="button"
          onClick={() => set('w', mobile ? null : 'm')}
          className="px-4 h-10 rounded-full border bg-surface text-ink-strong border-border-light"
        >
          {mobile ? 'PC 폭으로' : '모바일 폭으로'}
        </button>
      </div>

      <div className={`gr-frame num-${num} mx-auto ${mobile ? 'max-w-[400px]' : 'max-w-[860px]'}`}>
        <header className="gr-top">
          <div className="gr-top-row">
            <button type="button" className="gr-icon" aria-label="뒤로">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
            </button>
            <p className="gr-room">{ROOM.name}</p>
            <button type="button" className="gr-icon" aria-label="공유">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></svg>
            </button>
            <button type="button" className="gr-icon" aria-label="설정">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
            </button>
          </div>
          <nav className="gr-tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                className={tab === t.key ? 'is-on' : ''}
                onClick={() => {
                  set('tab', t.key)
                }}
              >
                {t.label}
                {t.key === 'prayers' && <sup>2</sup>}
              </button>
            ))}
          </nav>
        </header>

        <div className="gr-body" key={tab}>
          {tab === 'today' && <TodayTab goPrayers={() => set('tab', 'prayers')} />}
          {tab === 'prayers' && <PrayersTab />}
          {tab === 'members' && <MembersTab admin={admin} />}
        </div>
      </div>
      <p className="max-w-[860px] mx-auto mt-3 text-[13px] text-ink-strong/70">
        <PrayIcon size={14} /> 야간 모드는 왼쪽 레일 아래 버튼으로 바꿔 보세요.
      </p>
    </div>
  )
}

export default GroupRoomFinal
