// /ministry 표지 위 '편지지' 카드 안쪽 개선 시안 (2026-12-11)
// /#/dev/ministry-letter?v=now|a|b|c|d
// 표지(계절 교회 사진·눈·소인·편지 위치와 폭)는 운영 그대로 두고 편지지 안쪽만 바꾼다.
// 표본 = 운영 12월 13일 호(대림절 셋째 주일). 백엔드·로그인 없이 본다.
//  now 지금 화면
//  A 손편지 한 장 — 인사 → 본문 → 맺음 서명. 앱 라벨·파란 버튼·프로필 사진을 걷어낸다
//  B 밑줄 그은 편지 — 본문 미리보기 대신 목사님이 형광펜 친 문장, 형광펜이 한 번 그어진다
//  C 절기 편지 — 대림절 촛불(셋째 주일 = 세 개)이 하나씩 켜지고, 날짜는 문장으로
//  D 내 앞으로 온 편지 — 내 이름을 불러 주고, 읽기 전/후가 달라진다

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import andongProfile from '../../assets/andong.webp'
import signature from '../../assets/signature-andongcheol.png'
import { PEN, SERIF } from '../Ministry/letterFormat'
import LetterPostmark from '../Ministry/LetterPostmark'
import LetterSeasonFx from '../Ministry/LetterSeasonFx'
import '../Ministry/letterCover.css'
import { ensureFontFamily } from '../../utils/deferredFonts'

ensureFontFamily('gowunBatang')
ensureFontFamily('gowunDodum')

// D 안에서 제목·본문 글꼴만 바꿔 보는 2차 시안 — ?v=d&f=base|f1|f2|f3|f4
type FontKey = 'base' | 'f1' | 'f2' | 'f3' | 'f4'
const BATANG = "'Gowun Batang', 'Noto Serif KR', serif"
const DODUM = "'Gowun Dodum', 'Pretendard Variable', sans-serif"
const SONG = "'Song Myung', 'Gowun Batang', serif"
interface FontSet {
  name: string
  note: string
  title: React.CSSProperties
  titleClass: string
  body: React.CSSProperties
  meta: React.CSSProperties
}
const FONTS: Record<FontKey, FontSet> = {
  base: {
    name: '지금 글꼴',
    note: '본명조(Noto Serif KR) 굵게 — 신문 제목처럼 또렷하지만 획이 곧고 검어서 딱딱해 보입니다.',
    title: { fontFamily: SERIF },
    titleClass: 'text-[26px] lg:text-[36px]',
    body: { fontFamily: SERIF },
    meta: {},
  },
  f1: {
    name: '① 고운바탕',
    note: '붓끝이 살아 있는 부드러운 명조. 제목·본문·아래 한 줄까지 한 글꼴로 — 가장 편지지다운 쪽. (/sermon 말씀 편지와 같은 글꼴)',
    title: { fontFamily: BATANG, fontWeight: 700, letterSpacing: '-0.01em' },
    titleClass: 'text-[26px] lg:text-[37px]',
    body: { fontFamily: BATANG, color: 'inherit' },
    meta: { fontFamily: BATANG },
  },
  f2: {
    name: '② 고운돋움',
    note: '둥글고 다정한 고딕. 명조의 격식을 빼고 말 거는 느낌 — 굵은 획 없이 크기로만 제목을 세웁니다. (/about 첫 화면 말씀과 같은 글꼴)',
    title: { fontFamily: DODUM, fontWeight: 400, letterSpacing: '-0.02em' },
    titleClass: 'text-[27px] lg:text-[38px]',
    body: { fontFamily: DODUM },
    meta: { fontFamily: DODUM },
  },
  f3: {
    name: '③ 손글씨 제목',
    note: '제목도 인사·서명과 같은 펜글씨로 크게 — 편지 한 장을 전부 손으로 쓴 느낌. 본문은 읽기 쉽게 고운바탕.',
    title: { fontFamily: PEN, fontWeight: 400, letterSpacing: '0', lineHeight: 1.08 },
    titleClass: 'text-[40px] lg:text-[58px]',
    body: { fontFamily: BATANG },
    meta: { fontFamily: BATANG },
  },
  f4: {
    name: '④ 송명 제목',
    note: '옛 활자본 느낌의 명조 제목 — 굵지 않은데 획 끝이 붓처럼 맺혀 따뜻합니다. 본문은 고운바탕.',
    title: { fontFamily: SONG, fontWeight: 400, letterSpacing: '-0.01em' },
    titleClass: 'text-[27px] lg:text-[39px]',
    body: { fontFamily: BATANG },
    meta: { fontFamily: BATANG },
  },
}
const FONT_KEYS = Object.keys(FONTS) as FontKey[]

const LETTER = {
  no: 40,
  date: '2026-12-13',
  dateLabel: '2026년 12월 13일 주일',
  special: '대림절 셋째 주일',
  title: '지나가는 재물, 영원히 남는 삶',
  body: '지난 12월 1일, 워런 버핏이 세상을 떠났습니다. 그의 삶을 돌아보며 제 마음에 남은 것은 그가 얼마나 많은 돈을 벌었느냐보다 그 돈을 어디에 쓰고자 했느냐였습니다. 그는 자신의 재산 중 99% 이상을 생전 또는 사후에 사회에 환원하겠다고 약속했고, 그의 자녀들에게 책임을 맡겼습니다.',
  quote: '나는 무엇을 위해 돈을 모으며, 내게 맡겨진 재물을 어디에 사용하고 있는가?',
  minutes: 3,
  readers: 86,
  amen: 12,
}

type Variant = 'now' | 'a' | 'b' | 'c' | 'd'
const VARIANTS: { key: Variant; name: string; note: string }[] = [
  { key: 'now', name: '지금', note: '지금 화면. 위쪽 파란 라벨·회색 날짜, 프로필 사진, 점선, 파란 알약 버튼이 앱 카드처럼 보이는 부분입니다.' },
  {
    key: 'a',
    name: 'A 손편지 한 장',
    note: '편지 형식 그대로 — 인사, 본문, 오른쪽 아래 맺음(날짜·서명·드림). 라벨·점선·프로필 사진을 걷어내고, 본문은 "…" 대신 스르르 흐려지며 버튼은 잉크색으로 차분하게.',
  },
  {
    key: 'b',
    name: 'B 밑줄 그은 편지',
    note: '본문 앞부분 대신 목사님이 형광펜으로 그은 문장을 보여 줍니다. 들어올 때 형광펜이 한 번 그어집니다. (고르시면 표지 아래 "밑줄 그은 문장" 줄과 겹치니 그 줄은 빼는 걸 권합니다.)',
  },
  {
    key: 'c',
    name: 'C 절기 편지',
    note: '교회력이 편지 머리에 — 대림절 셋째 주일이라 촛불 넷 중 셋이 하나씩 켜집니다. 날짜·읽는 시간은 라벨이 아니라 문장으로. 아래 "평소 주일" 스위치로 절기 아닌 주의 모습도 볼 수 있어요.',
  },
  {
    key: 'd',
    name: 'D 내 앞으로 온 편지',
    note: '로그인한 성도의 이름을 불러 주고 이름 밑에 펜 줄이 그어집니다. 열어 보기 전/후가 달라져요 — 버튼을 눌러 보세요. (비로그인은 "사랑하는 참빛 성도님께,")',
  },
]

const CSS = `
@keyframes lcp-write { from { clip-path: inset(-10% 100% -10% 0) } to { clip-path: inset(-10% -2% -10% 0) } }
@keyframes lcp-rise { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
@keyframes lcp-mark { from { background-size: 0% 100% } to { background-size: 100% 100% } }
@keyframes lcp-flame { 0% { opacity: 0; transform: scale(.2) } 60% { opacity: 1; transform: scale(1.25) } 100% { opacity: 1; transform: scale(1) } }
@keyframes lcp-glow { from { opacity: 0 } to { opacity: 1 } }
@keyframes lcp-draw { from { stroke-dashoffset: 320 } to { stroke-dashoffset: 0 } }
.lcp-write { animation: lcp-write 1.3s ease-out var(--d, 1.1s) both }
.lcp-rise { animation: lcp-rise .7s cubic-bezier(.2,.7,.2,1) var(--d, 1.2s) both }
.lcp-mark {
  background-image: linear-gradient(transparent 58%, var(--lcp-hl) 58%, var(--lcp-hl) 94%, transparent 94%);
  background-repeat: no-repeat; background-size: 100% 100%;
  -webkit-box-decoration-break: clone; box-decoration-break: clone;
  animation: lcp-mark 1.1s ease-out 1.5s both;
}
.lcp-hl { --lcp-hl: rgba(255, 214, 64, .62) }
.dark .lcp-hl { --lcp-hl: rgba(250, 204, 21, .3) }
.lcp-flame { transform-origin: 50% 100%; transform-box: fill-box; animation: lcp-flame .6s cubic-bezier(.3,1.5,.5,1) var(--d) both }
.lcp-glow { animation: lcp-glow .9s ease-out var(--d) both }
.lcp-draw { stroke-dasharray: 320; animation: lcp-draw .9s ease-out 2s both }
.lcp-fade { -webkit-mask-image: linear-gradient(180deg, #000 62%, transparent 100%); mask-image: linear-gradient(180deg, #000 62%, transparent 100%) }
@media (prefers-reduced-motion: reduce) {
  .lcp-write, .lcp-rise, .lcp-mark, .lcp-flame, .lcp-glow, .lcp-draw { animation: none }
}
`

const PAPER =
  'lc-letter relative cursor-pointer rounded-[20px] lg:rounded-[22px] px-5 lg:px-10 pt-7 lg:pt-8 pb-5 lg:pb-7 ring-1 ring-black/[0.04] shadow-[0_16px_36px_-16px_rgba(10,40,100,0.4)] lg:shadow-[0_30px_70px_-20px_rgba(10,40,100,0.55)] dark:ring-white/10'
const STAMP =
  'lc-stamp absolute -top-9 right-3 lg:-top-10 lg:right-4 w-[92px] h-[92px] lg:w-[108px] lg:h-[108px] text-[#c2410c]/85 dark:text-amber-300/85 pointer-events-none'
const INK_BTN =
  'h-[52px] lg:h-[54px] px-6 lg:px-7 rounded-full text-[16px] lg:text-[17px] font-bold whitespace-nowrap inline-flex items-center gap-2'

const Arrow = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

const Title = ({ className = '', style }: { className?: string; style?: React.CSSProperties }) => (
  <h2
    className={`font-semibold leading-[1.25] text-ink-strong tracking-[-0.02em] break-keep text-balance ${className}`}
    style={style ?? { fontFamily: SERIF }}
  >
    {LETTER.title}
  </h2>
)

/* ── 지금 화면 ─────────────────────────────────────────── */
const Now = ({ greeting }: { greeting: string }) => (
  <article className={`${PAPER} bg-white dark:bg-[#141c2e]`}>
    <LetterPostmark date={LETTER.date} language="ko" className={STAMP} />
    <div className="pr-20 lg:pr-24 text-[13px] lg:text-[14px] leading-snug">
      <span className="font-bold text-[var(--brand)]">가장 최근 편지</span>
      <div className="text-gray-500 dark:text-gray-400 mt-0.5">
        {LETTER.dateLabel}
        <span className="mx-1.5 opacity-60">·</span>
        {LETTER.minutes}분
      </div>
    </div>
    <div className="text-[24px] lg:text-[28px] text-gray-600 dark:text-gray-300 mt-3" style={{ fontFamily: PEN }}>
      {greeting}
    </div>
    <Title className="text-[28px] lg:text-[42px] mt-1" />
    <p className="text-[16px] lg:text-[18px] leading-[1.85] text-gray-600 dark:text-gray-300 mt-2.5 lg:mt-4 line-clamp-2 lg:line-clamp-3 break-keep" style={{ fontFamily: SERIF }}>
      {LETTER.body}
    </p>
    <div className="flex flex-wrap items-center justify-between gap-3 mt-4 lg:mt-6 pt-4 lg:pt-5 border-t border-dashed border-gray-200 dark:border-white/10">
      <div className="flex items-center gap-3 min-w-0">
        <img src={andongProfile} alt="" className="w-10 h-10 lg:w-11 lg:h-11 rounded-full object-cover flex-shrink-0" />
        <img src={signature} alt="안동철" className="lc-sign h-8 lg:h-9 dark:invert" />
      </div>
      <button type="button" className="w-full sm:w-auto h-[50px] lg:h-[54px] px-6 lg:px-7 rounded-full bg-[var(--brand)] text-white text-[16px] lg:text-[17px] font-bold whitespace-nowrap">
        편지 읽기
      </button>
    </div>
  </article>
)

/* ── A 손편지 한 장 ─────────────────────────────────────── */
const A = ({ greeting }: { greeting: string }) => (
  <article className={`${PAPER} bg-white dark:bg-[#141c2e]`}>
    <LetterPostmark date={LETTER.date} language="ko" className={STAMP} />
    <div className="lcp-write pr-24 text-[28px] lg:text-[34px] leading-none text-ink-strong/80" style={{ fontFamily: PEN }}>
      {greeting}
    </div>
    <Title className="text-[28px] lg:text-[40px] mt-3 lg:mt-4" />
    <p
      className="lcp-fade text-[16px] lg:text-[18px] leading-[1.9] text-ink-strong/75 mt-3 lg:mt-4 max-h-[5.7em] overflow-hidden break-keep"
      style={{ fontFamily: SERIF }}
    >
      {LETTER.body}
    </p>
    <div className="flex flex-wrap items-end justify-between gap-4 mt-3 lg:mt-4">
      <div>
        <button type="button" className={`${INK_BTN} border-2 border-ink-strong/80 text-ink-strong`}>
          편지 펼쳐 읽기
          <Arrow />
        </button>
        <div className="text-[14px] lg:text-[15px] text-ink-strong/70 mt-2 pl-1">{LETTER.minutes}분이면 읽어요</div>
      </div>
      <div className="text-right ml-auto">
        <div className="text-[14px] lg:text-[15px] text-ink-strong/70" style={{ fontFamily: SERIF }}>
          {LETTER.dateLabel}
        </div>
        <div className="flex items-end justify-end gap-2 mt-1.5">
          <img src={signature} alt="안동철" className="lc-sign h-11 lg:h-[52px] dark:invert" />
          <span className="lcp-rise text-[30px] lg:text-[36px] leading-none text-ink-strong/80 pb-0.5" style={{ fontFamily: PEN, ['--d' as string]: '2.6s' }}>
            드림
          </span>
        </div>
      </div>
    </div>
  </article>
)

/* ── B 밑줄 그은 편지 ───────────────────────────────────── */
const B = ({ greeting }: { greeting: string }) => (
  <article className={`${PAPER} lcp-hl bg-white dark:bg-[#141c2e]`}>
    <LetterPostmark date={LETTER.date} language="ko" className={STAMP} />
    <div className="pr-24 text-[24px] lg:text-[28px] leading-none text-ink-strong/75" style={{ fontFamily: PEN }}>
      {greeting}
    </div>
    <Title className="text-[24px] lg:text-[30px] mt-3" />
    <blockquote className="mt-4 lg:mt-5 text-[20px] lg:text-[25px] leading-[1.75] text-ink-strong break-keep" style={{ fontFamily: SERIF }}>
      <span className="lcp-mark">“{LETTER.quote}”</span>
    </blockquote>
    <div className="lcp-rise text-[26px] lg:text-[31px] leading-none text-ink-strong/80 mt-3" style={{ fontFamily: PEN, ['--d' as string]: '2.5s' }}>
      — 이번 편지에 밑줄 그은 문장
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 mt-5 lg:mt-6">
      <div className="flex items-end gap-2">
        <img src={signature} alt="안동철" className="lc-sign h-9 lg:h-10 dark:invert" />
        <span className="text-[14px] lg:text-[15px] text-ink-strong/70 pb-1">{LETTER.dateLabel}</span>
      </div>
      <button type="button" className={`${INK_BTN} bg-[var(--brand-soft)] text-[var(--brand)] w-full sm:w-auto justify-center`}>
        이 문장이 나온 편지 읽기
        <span className="font-semibold opacity-80">· {LETTER.minutes}분</span>
      </button>
    </div>
  </article>
)

/* ── C 절기 편지 ───────────────────────────────────────── */
const Candles = ({ lit }: { lit: number }) => (
  <svg viewBox="0 0 112 56" className="w-[92px] lg:w-[104px] h-auto flex-shrink-0 overflow-visible" aria-hidden="true">
    {[0, 1, 2, 3].map((i) => {
      const x = 10 + i * 26
      const h = [26, 22, 18, 30][i]
      const top = 52 - h
      const on = i < lit
      const d = `${1.3 + i * 0.45}s`
      return (
        <g key={i}>
          {on && <circle className="lcp-glow" cx={x + 5} cy={top - 9} r="13" fill="url(#lcp-halo)" style={{ ['--d' as string]: d }} />}
          <rect x={x} y={top} width="10" height={h} rx="2.5" className="fill-[#fff7e6] stroke-[#b7791f] dark:fill-[#2a2f45] dark:stroke-amber-300/80" strokeWidth="1.6" />
          <path d={`M${x + 5} ${top} v-4`} className="stroke-[#7c5a1e] dark:stroke-amber-200/80" strokeWidth="1.4" strokeLinecap="round" />
          {on && (
            <path
              className="lcp-flame"
              style={{ ['--d' as string]: d }}
              d={`M${x + 5} ${top - 16} c4 5 5 8 0 12 c-5 -4 -4 -7 0 -12z`}
              fill="#f59e0b"
            />
          )}
        </g>
      )
    })}
    <defs>
      <radialGradient id="lcp-halo">
        <stop offset="0" stopColor="#fbbf24" stopOpacity=".5" />
        <stop offset="1" stopColor="#fbbf24" stopOpacity="0" />
      </radialGradient>
    </defs>
    <path d="M2 53h108" className="stroke-[#b7791f]/60 dark:stroke-amber-300/50" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
)

const C = ({ greeting, plain }: { greeting: string; plain: boolean }) => (
  <article className={`${PAPER} bg-[#fffaf0] dark:bg-[#17192a]`}>
    <LetterPostmark date={plain ? '2026-01-17' : LETTER.date} language="ko" className={STAMP} />
    <div className="flex items-end gap-4 pr-24 min-h-[52px]">
      {!plain && <Candles lit={3} />}
      <div className="lcp-rise text-[15px] lg:text-[17px] leading-[1.5] text-ink-strong/80 break-keep" style={{ fontFamily: SERIF, ['--d' as string]: '1.1s' }}>
        {plain ? (
          <>
            <b className="font-semibold text-ink-strong">1월 셋째 주일</b>, 겨울 아침에
            <br />
            띄우는 편지
          </>
        ) : (
          <>
            <b className="font-semibold text-[#9a5b06] dark:text-amber-300">대림절 셋째 주일</b>,
            <br />
            세 번째 촛불을 켜며 띄우는 편지
          </>
        )}
      </div>
    </div>
    <div className="h-px bg-[#b7791f]/25 dark:bg-amber-300/20 mt-4" />
    <div className="text-[24px] lg:text-[28px] leading-none text-ink-strong/75 mt-4" style={{ fontFamily: PEN }}>
      {greeting}
    </div>
    <Title className="text-[28px] lg:text-[40px] mt-2" />
    <p className="text-[16px] lg:text-[18px] leading-[1.85] text-ink-strong/75 mt-3 line-clamp-2 break-keep" style={{ fontFamily: SERIF }}>
      {LETTER.body}
    </p>
    <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
      <div className="flex items-end gap-2">
        <img src={signature} alt="안동철" className="lc-sign h-10 lg:h-11 dark:invert" />
        <span className="text-[30px] lg:text-[34px] leading-none text-ink-strong/80 pb-0.5" style={{ fontFamily: PEN }}>
          드림
        </span>
      </div>
      <button type="button" className={`${INK_BTN} bg-[#3b2a12] text-[#fff7e6] dark:bg-amber-300 dark:text-[#1c1407] w-full sm:w-auto justify-center`}>
        편지 읽기
        <span className="font-semibold opacity-80">· {LETTER.minutes}분</span>
      </button>
    </div>
  </article>
)

/* ── D 내 앞으로 온 편지 ─────────────────────────────────── */
const D = ({ name, font }: { name: string; font: FontKey }) => {
  const [read, setRead] = useState(false)
  const fs = FONTS[font]
  return (
    <article className={`${PAPER} bg-white dark:bg-[#141c2e]`}>
      <LetterPostmark date={LETTER.date} language="ko" className={STAMP} />
      <div className="lcp-write pr-24 text-[32px] lg:text-[40px] leading-[1.1] text-ink-strong" style={{ fontFamily: PEN }}>
        사랑하는{' '}
        <span className="relative inline-block text-[var(--brand)]">
          {name}
          <svg viewBox="0 0 120 10" preserveAspectRatio="none" className="absolute left-0 -bottom-1.5 w-full h-[9px]" aria-hidden="true">
            <path className="lcp-draw" d="M2 6 C 30 1, 60 9, 118 4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </span>{' '}
        성도님께,
      </div>
      <Title className={`${fs.titleClass} mt-4`} style={fs.title} />
      <p className="text-[16px] lg:text-[18px] leading-[1.85] text-ink-strong/80 mt-3 line-clamp-2 break-keep" style={fs.body}>
        {LETTER.body}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
        <div className="min-w-0">
          <div className="flex items-end gap-2">
            <img src={signature} alt="안동철" className="lc-sign h-9 lg:h-10 dark:invert" />
            <span className="text-[30px] lg:text-[34px] leading-none text-ink-strong/80 pb-0.5" style={{ fontFamily: PEN }}>
              드림
            </span>
          </div>
          <div className="text-[14px] lg:text-[16px] text-ink-strong/80 mt-2" style={fs.meta}>
            {read ? (
              <>
                <b className="font-semibold text-ink-strong">오늘 읽으셨어요.</b> 함께 읽은 성도 {LETTER.readers + 1}명
              </>
            ) : (
              <>
                먼저 읽은 성도 <b className="font-semibold text-ink-strong">{LETTER.readers}명</b> · 아멘 {LETTER.amen}
              </>
            )}
          </div>
        </div>
        {read ? (
          <button type="button" onClick={() => setRead(false)} className={`${INK_BTN} border-2 border-[var(--brand)] text-[var(--brand)] w-full sm:w-auto justify-center`}>
            다시 읽기
          </button>
        ) : (
          <button type="button" onClick={() => setRead(true)} className={`${INK_BTN} bg-[var(--brand)] text-white w-full sm:w-auto justify-center`}>
            <span className="w-2 h-2 rounded-full bg-white" aria-hidden="true" />
            내 편지 열어 보기
            <span className="font-semibold opacity-85">· {LETTER.minutes}분</span>
          </button>
        )}
      </div>
    </article>
  )
}

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className={`h-11 px-4 rounded-full text-[15px] font-semibold whitespace-nowrap border ${
      on ? 'bg-[var(--brand)] text-white border-transparent' : 'bg-[var(--surface-container)] text-ink-strong border-border-light dark:border-border-dark'
    }`}
  >
    {children}
  </button>
)

const MinistryLetterCardPreview = () => {
  const [params, setParams] = useSearchParams()
  const raw = params.get('v') as Variant | null
  const v: Variant = VARIANTS.some((x) => x.key === raw) ? (raw as Variant) : 'a'
  const rawFont = params.get('f') as FontKey | null
  const font: FontKey = rawFont && FONT_KEYS.includes(rawFont) ? rawFont : 'base'
  const [run, setRun] = useState(0)
  const [named, setNamed] = useState(false)
  const [plain, setPlain] = useState(false)
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const boxRef = useRef<HTMLElement>(null)
  const letterRef = useRef<HTMLDivElement>(null)

  // 다크 확인 — class 와 data-theme 둘 다 바꿔야 글자색까지 바뀐다. 나갈 때 원래대로
  useEffect(() => {
    const el = document.documentElement
    const before = { cls: el.classList.contains('dark'), theme: el.getAttribute('data-theme') }
    return () => {
      el.classList.toggle('dark', before.cls)
      if (before.theme) el.setAttribute('data-theme', before.theme)
      else el.removeAttribute('data-theme')
    }
  }, [])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
  }, [dark])

  const pick = (key: Variant) => {
    setParams({ v: key }, { replace: true })
    setRun((n) => n + 1)
  }
  const greeting = named ? '사랑하는 김은혜 성도님께,' : '사랑하는 참빛 성도님께,'
  const current = VARIANTS.find((x) => x.key === v)!

  return (
    <div className="lg:max-w-[1240px] lg:mx-auto px-3 lg:px-5 pt-4 pb-16">
      <style>{CSS}</style>
      {/* 송명은 시안 전용 — 고르면 deferredFonts 에 등록한다 */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Song+Myung&display=swap" />
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {VARIANTS.map((x) => (
          <Chip key={x.key} on={x.key === v} onClick={() => pick(x.key)}>
            {x.name}
          </Chip>
        ))}
        <span className="flex-1" />
        {v !== 'd' && (
          <Chip on={named} onClick={() => { setNamed((b) => !b); setRun((n) => n + 1) }}>
            내 이름으로 인사
          </Chip>
        )}
        {v === 'c' && (
          <Chip on={plain} onClick={() => { setPlain((b) => !b); setRun((n) => n + 1) }}>
            평소 주일
          </Chip>
        )}
        <Chip on={dark} onClick={() => setDark((b) => !b)}>
          다크
        </Chip>
        <Chip on={false} onClick={() => setRun((n) => n + 1)}>
          다시 보기
        </Chip>
      </div>
      {v === 'd' && (
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="text-[15px] font-semibold text-ink-strong mr-1">제목·본문 글꼴</span>
          {FONT_KEYS.map((k) => (
            <Chip key={k} on={k === font} onClick={() => setParams({ v: 'd', f: k }, { replace: true })}>
              {FONTS[k].name}
            </Chip>
          ))}
        </div>
      )}
      <p className="text-[15px] lg:text-[16px] leading-[1.7] text-ink-strong/80 mb-4 break-keep">
        {v === 'd' && font !== 'base' ? FONTS[font].note : current.note}
      </p>

      <section
        ref={boxRef}
        className="lc-cover-lift relative overflow-hidden lg:rounded-[32px] lg:h-[620px] lg:bg-sky-400 lg:dark:bg-[#0b1838]"
      >
        <div className="lc-photo-lift absolute inset-x-0 top-0 h-[236px] sm:h-[280px] rounded-[26px] overflow-hidden bg-sky-400 dark:bg-[#0b1838] lg:inset-0 lg:h-auto lg:rounded-none" aria-hidden="true">
          <img src="/images/visit/scene-winter-day.webp" alt="" className="absolute inset-0 w-full h-full object-cover object-[100%_50%] lg:object-[85%_50%] dark:hidden" />
          <img src="/images/visit/scene-winter-night.webp" alt="" className="absolute inset-0 w-full h-full object-cover object-[100%_50%] lg:object-[85%_50%] hidden dark:block" />
          <div className="absolute inset-0 bg-gradient-to-r from-white/10 via-transparent to-transparent dark:from-black/30" />
        </div>
        <LetterSeasonFx season="winter" boxRef={boxRef} targetRef={letterRef} paused={false} />
        <div className="relative px-4 lg:px-12 pt-5 lg:pt-9 pb-8 lg:pb-0 h-full">
          <div className="flex items-center gap-2.5 text-white [text-shadow:0_1px_10px_rgba(0,40,100,0.45)]">
            <span className="text-[18px] lg:text-[22px] font-semibold" style={{ fontFamily: SERIF }}>
              참빛 목회서신
            </span>
            <span className="text-[13px] lg:text-[14px] text-white/90">No.{LETTER.no}</span>
          </div>
          <div className="h-[120px] sm:h-[160px] lg:hidden" aria-hidden="true" />
          <div ref={letterRef} className="lg:absolute lg:left-12 lg:bottom-12 w-full lg:w-[600px]" key={`${v}-${run}`}>
            {v === 'now' && <Now greeting={greeting} />}
            {v === 'a' && <A greeting={greeting} />}
            {v === 'b' && <B greeting={greeting} />}
            {v === 'c' && <C greeting={greeting} plain={plain} />}
            {v === 'd' && <D name="김은혜" font={font} />}
          </div>
        </div>
      </section>
    </div>
  )
}

export default MinistryLetterCardPreview
