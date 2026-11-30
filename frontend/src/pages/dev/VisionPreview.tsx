import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTheme } from '../../contexts/ThemeContext'
import { ensureFontFamily } from '../../utils/deferredFonts'
import { ABOUT_DAWN_PC, CHURCH_SEASON_PHOTO, pairSrc, visitSceneFor } from '../../utils/themeAssets'
import { getNaturalSeason } from '../../utils/naturalSeason'
import signature from '../../assets/signature-andongcheol.png'
import './visionPreview.css'

/**
 * /#/dev/vision — 새 화면 '목회비전'(/vision) 시안 3차.
 * 2차에서 ① 넓은 계절 풍경 히어로 채택 → 본문 구조 재정비.
 *   ?v=u1 잡지형(왼쪽 제목 칸 + 오른쪽 내용, 히어로와 같은 폭)
 *     u2 가운데 섹션(비전 큰 문장 → 여섯 카드 → 새벽 하늘 영구 표어 띠)
 *   &frame=1 은 모바일 폭 iframe.
 * 문구는 레거시 '교회소개 > 목회비전' 그대로. 올해 표어는 실제 화면에선 연간 표어 데이터에서 읽는다.
 */

const YEAR = {
  label: '2026년 표어',
  text: '너희 마른 뼈들아, 이제 살아나리라!',
  ref: '겔 37:5,10',
  quote: '내가 생기를 너희에게 들어가게 하리니 너희가 살아나리라',
}
const VISION = {
  text: '예수 그리스도의 제자되는 교회',
  ref: '마 28:19-20',
  quote: '그러므로 너희는 가서 모든 민족을 제자로 삼아',
}
const MOTTO = {
  text: '에덴을 회복하는 교회',
  sub: '하나님이 보시기에 심히 좋았더라',
  ref: '창 1:31',
}

const VALUES = [
  { en: 'Worshiping Church', ko: '예배를 통해 하나님의 강력한 임재를 충만히 누립니다.', to: '/worship', go: '예배 안내' },
  { en: 'Home centered Church', ko: '하나님 나라의 비전과 사랑으로 가득찬 가정을 꿈꿉니다.' },
  { en: 'Discipling Church', ko: '다음세대를 소중히 여기고 제자로 교육하는 교회입니다.', to: '/education', go: '교육과 훈련' },
  { en: 'Oikos Church', ko: '소그룹(구역)을 통해 생명력 있는 교제를 가집니다.', to: '/groups', go: '소그룹' },
  { en: 'Reaching Out Church', ko: '지역사회를 돕고, 살리는 교회를 지향합니다.', to: '/culture', go: '문화교실' },
  { en: 'Mission-Oriented Church', ko: '전도와 선교를 통해 세상을 살리는 교회입니다.', to: '/mission', go: '선교' },
] as const

const KO_NUM = ['하나', '둘', '셋', '넷', '다섯', '여섯']

type VKey = 'u1' | 'u2'
type FKey = 'f0' | 'f1' | 'f2' | 'f3'
type GKey = 'g0' | 'g1' | 'g2' | 'g3'

const GLOWS: { key: GKey; label: string; note: string }[] = [
  { key: 'g0', label: '빛 없음', note: '효과 없이 ③ 섞기 그대로.' },
  { key: 'g1', label: '① 은은한 푸른 빛', note: '글자 뒤로 브랜드 블루 빛이 번진다. 움직임 없음, 다크에선 더 또렷하게 빛난다.' },
  { key: 'g2', label: '② 빛이 한 번 지나감', note: '화면에 들어오면 흰 금빛이 글자를 왼쪽→오른쪽으로 한 번 훑고, 그 자리에 은은한 빛이 남는다. 반복 없음.' },
  { key: 'g3', label: '③ 새벽 금빛(참빛)', note: '글자 뒤에서 금빛 새벽빛이 천천히 한 번 밝아져 머문다. 금빛은 앱에서 "빛·영광" 의미로만 쓰는 색이라 "참빛" 이름과 맞닿는다.' },
]

const FONTS: { key: FKey; label: string; note: string }[] = [
  { key: 'f0', label: '지금(굵은 고딕)', note: 'Pretendard 800. 또렷하지만 공지문처럼 딱딱하다.' },
  { key: 'f1', label: '① 편지(고운바탕)', note: '비전 문장·여섯 다짐 모두 고운바탕 명조. 목사님이 쓴 편지·선언문 느낌, 가장 차분하고 품위 있다.' },
  { key: 'f2', label: '② 둥근(고운돋움)', note: '모서리가 둥근 고운돋움. 고딕의 또렷함은 살리고 딱딱함만 뺐다. 가장 다정하고 가볍다.' },
  { key: 'f3', label: '③ 섞기(바탕+돋움+손글씨 숫자)', note: '비전 큰 문장은 고운바탕(무게), 다짐 문장은 고운돋움(읽기 편함), "하나·둘"은 나눔펜 손글씨(따뜻함). 영어 이름은 작게 한 톤 낮춤.' },
]

const Arrow = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
    <path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* ── 히어로: PC = 넓은 계절 풍경(2차 ①), 모바일 = 같은 풍경을 교회 쪽으로 당겨 위에 표어 ── */
const Hero = () => {
  const { theme } = useTheme()
  const scene = visitSceneFor(theme)
  const portrait = pairSrc(CHURCH_SEASON_PHOTO[getNaturalSeason(new Date())], theme)
  return (
    <section className={`vp-hero ink-${scene?.ink ?? 'white'}`}>
      <picture>
        <source media="(max-width: 1023px)" srcSet={portrait} />
        <img src={scene?.src ?? portrait} alt="" />
      </picture>
      <div className="vp-hero-wash" />
      <div className="vp-year">
        <p className="vp-year-label">{YEAR.label}</p>
        <h1 className="vp-year-text vp-hand">{YEAR.text}</h1>
        <p className="vp-year-quote">“{YEAR.quote}”</p>
        <p className="vp-year-ref">{YEAR.ref}</p>
      </div>
    </section>
  )
}

/* 여섯 다짐 카드 — 링크는 카드 아래(옆에 붙여 글 폭을 뺏지 않는다) */
const ValueCards = () => (
  <ol className="vp-cards">
    {VALUES.map((v, i) => (
      <li key={v.en} className="vp-card">
        <p className="vp-card-num">{KO_NUM[i]}</p>
        <p className="vp-card-ko">{v.ko}</p>
        <p className="vp-card-en">{v.en}</p>
        {'to' in v ? (
          <Link to={v.to} className="vp-card-go">
            {v.go} <Arrow />
          </Link>
        ) : (
          <span className="vp-card-go is-empty" aria-hidden="true" />
        )}
      </li>
    ))}
  </ol>
)

const Sign = () => (
  <p className="vp-sign">
    <span>참빛교회 담임목사</span>
    <img src={signature} alt="안동철" />
  </p>
)

const More = () => (
  <nav className="vp-more">
    <Link to="/greeting">
      담임목사 인사말 <Arrow />
    </Link>
    <Link to="/history">
      참빛이 걸어온 길(연혁) <Arrow />
    </Link>
  </nav>
)

/* ───────── U1 잡지형: 왼쪽 제목 칸 / 오른쪽 내용 ───────── */
const U1 = () => (
  <div className="vp-page">
    <Hero />

    <section className="u1-row">
      <header className="u1-head">
        <p className="u1-kicker">교회 비전</p>
        <p className="u1-ref">{VISION.ref}</p>
      </header>
      <div className="u1-body">
        <h2 className="u1-vision">
          참빛교회는
          <br />
          <strong>{VISION.text}</strong>를 꿈꿉니다.
        </h2>
        <blockquote className="vp-verse">“{VISION.quote}”</blockquote>
      </div>
    </section>

    <section className="u1-row">
      <header className="u1-head">
        <p className="u1-kicker">6대 핵심가치</p>
        <p className="u1-ref">그래서 우리는</p>
      </header>
      <div className="u1-body">
        <ValueCards />
      </div>
    </section>

    <section className="u1-row is-last">
      <header className="u1-head">
        <p className="u1-kicker">교회 영구 표어</p>
        <p className="u1-ref">{MOTTO.ref}</p>
      </header>
      <div className="u1-body">
        <p className="u1-motto vp-hand">{MOTTO.text}</p>
        <blockquote className="vp-verse">“{MOTTO.sub}”</blockquote>
        <Sign />
      </div>
    </section>

    <More />
  </div>
)

/* ───────── U2 가운데 섹션: 비전 큰 문장 → 여섯 카드 → 새벽 하늘 영구 표어 띠 ───────── */
/* 화면에 들어올 때 한 번 켠다 — 스크롤해 내려와야 보이는 문장이라 로드 시점에 재생하면 놓친다 */
const useLitOnView = <T extends Element>() => {
  const ref = useRef<T>(null)
  const [lit, setLit] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || lit) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setLit(true)
          io.disconnect()
        }
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [lit])
  return [ref, lit] as const
}

const U2 = ({ f, g }: { f: FKey; g: GKey }) => {
  const { theme } = useTheme()
  const [glowRef, lit] = useLitOnView<HTMLHeadingElement>()
  return (
    <div className={`vp-page font-${f}`}>
      <Hero />

      <section className="u2-vision">
        <p className="u2-kicker">교회 비전 · {VISION.ref}</p>
        <h2 ref={glowRef} className={`u2-statement glow-${g} ${lit ? 'is-lit' : ''}`}>
          <span className="u2-pre">참빛교회는</span>
          <span>
            <strong data-text={VISION.text}>{VISION.text}</strong>
            <span className="u2-post">를 꿈꿉니다.</span>
          </span>
        </h2>
        <blockquote className="vp-verse is-center">“{VISION.quote}”</blockquote>
      </section>

      <section className="u2-values">
        <p className="u2-kicker">그래서 우리는 · 6대 핵심가치</p>
        <ValueCards />
      </section>

      <section className={`u2-motto ${theme === 'dark' ? 'ink-white' : 'ink-navy'}`}>
        <img src={pairSrc(ABOUT_DAWN_PC, theme)} alt="" />
        <div className="u2-motto-copy">
          <p className="u2-kicker">교회 영구 표어 · {MOTTO.ref}</p>
          <p className="u2-motto-text vp-hand">{MOTTO.text}</p>
          <p className="u2-motto-sub">“{MOTTO.sub}”</p>
          <Sign />
        </div>
      </section>

      <More />
    </div>
  )
}

const VARIANTS: { key: VKey; label: string; note: string }[] = [
  {
    key: 'u1',
    label: 'U1 잡지형(제목 칸 + 내용)',
    note: '히어로와 본문이 같은 폭. PC는 왼쪽 좁은 칸에 "교회 비전 · 6대 핵심가치 · 영구 표어" 제목, 오른쪽에 내용이 한 줄 기준선으로 정렬된다(/about 잡지형과 같은 결). 여섯 가치는 3×2 카드, 링크는 카드 아래. 모바일은 제목이 내용 위로 쌓이고 카드 한 줄씩.',
  },
  {
    key: 'u2',
    label: 'U2 가운데 섹션(+새벽 하늘 마무리)',
    note: '종이 카드를 없애고 화면 전체를 쓰는 세 섹션: 비전 한 문장을 크게 가운데 → 여섯 가치 3×2 카드 → 마지막은 히어로와 같은 폭의 새벽 하늘 띠에 영구 표어 손글씨 + 담임목사 서명. 위는 교회 풍경, 아래는 땅 없는 하늘로 "올해 → 언제나 → 처음부터"가 닫힌다.',
  },
]

export default function VisionPreview() {
  const [params, setParams] = useSearchParams()
  const { theme, toggleTheme } = useTheme()
  const v = (VARIANTS.find((x) => x.key === params.get('v')) ?? VARIANTS[1]).key
  const f = (FONTS.find((x) => x.key === params.get('f')) ?? FONTS[3]).key
  const g = (GLOWS.find((x) => x.key === params.get('g')) ?? GLOWS[2]).key
  const frame = params.get('frame') === '1'

  useEffect(() => {
    void ensureFontFamily('nanumPen')
    void ensureFontFamily('gowunBatang')
    void ensureFontFamily('gowunDodum')
  }, [])

  const page = v === 'u2' ? <U2 f={f} g={g} /> : <U1 />
  const set = (k: 'v' | 'f' | 'g', val: string) => {
    const next = new URLSearchParams(params)
    next.set(k, val)
    setParams(next, { replace: true })
  }

  if (frame) return <div className="vp-frame">{page}</div>

  const pill = (on: boolean) =>
    `text-[13px] px-3.5 py-1.5 rounded-full border ${
      on ? 'bg-[var(--brand)] text-white border-transparent font-bold' : 'text-gray-600 dark:text-white/70 border-gray-200 dark:border-white/[0.1]'
    }`

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark pb-20">
      <div className="mx-auto max-w-[1200px] px-5 pt-6">
        <h1 className="text-[18px] font-bold text-ink-strong">/vision 목회비전 — 3차 시안 (넓은 계절 풍경 + 본문 구조 재정비)</h1>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {VARIANTS.map((x) => (
            <button key={x.key} onClick={() => set('v', x.key)} className={pill(x.key === v)}>
              {x.label}
            </button>
          ))}
          <button onClick={toggleTheme} className="ml-2 text-[13px] underline text-gray-500 dark:text-white/55">
            {theme === 'dark' ? '라이트로' : '다크로'}
          </button>
        </div>
        {v === 'u2' && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] font-bold text-gray-500">글꼴</span>
            {FONTS.map((x) => (
              <button key={x.key} onClick={() => set('f', x.key)} className={pill(x.key === f)}>
                {x.label}
              </button>
            ))}
          </div>
        )}
        {v === 'u2' && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[13px] font-bold text-gray-500">비전 빛</span>
            {GLOWS.map((x) => (
              <button key={x.key} onClick={() => set('g', x.key)} className={pill(x.key === g)}>
                {x.label}
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-[13px] leading-[1.6] text-gray-500 dark:text-white/55 break-keep">
          {v === 'u2' ? `${FONTS.find((x) => x.key === f)?.note} / ${GLOWS.find((x) => x.key === g)?.note}` : VARIANTS.find((x) => x.key === v)?.note}
        </p>
      </div>

      <div className="mx-auto mt-4 max-w-[1240px] px-5">{page}</div>
      <figure className="mx-auto mt-12 max-w-[1240px] px-5">
        <figcaption className="mb-2 text-[12px] text-gray-400">모바일 (390)</figcaption>
        <iframe key={`${v}-${f}-${g}-${theme}`} title="모바일" src={`${window.location.pathname}#/dev/vision?v=${v}&f=${f}&g=${g}&frame=1`} className="vp-phone" />
      </figure>
    </div>
  )
}
