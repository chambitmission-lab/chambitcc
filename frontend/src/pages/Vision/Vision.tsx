import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { useTheme } from '../../contexts/ThemeContext'
import { useDailyVerse } from '../../hooks/useDailyVerse'
import { ensureFontFamily } from '../../utils/deferredFonts'
import { ABOUT_DAWN_PC, CHURCH_SEASON_PHOTO, pairSrc, visitSceneFor } from '../../utils/themeAssets'
import { getNaturalSeason } from '../../utils/naturalSeason'
import signature from '../../assets/signature-andongcheol.png'
import './vision.css'

/**
 * /vision 목회비전 — 레거시 '교회소개 > 목회비전'을 옮긴 화면(2026-11-30, 시안 /#/dev/vision U2·③섞기·새벽 금빛).
 *   올해 표어(계절 교회 풍경) → 교회 비전 한 문장(새벽 금빛) → 6대 핵심가치 카드 → 새벽 하늘 띠의 영구 표어 + 담임목사 서명.
 *   "올해 → 언제나 → 처음부터" — 위는 교회 풍경, 아래는 땅 없는 하늘로 닫힌다.
 * 올해 표어는 홈 '올해의 말씀'과 같은 데이터(/daily-verse/current) — 관리자가 한 곳만 바꾸면 된다.
 *   DB 값이라 영어 화면에서도 한국어 그대로(라벨만 번역) — /news 번역 범위와 같은 원칙.
 * 비전·핵심가치·영구 표어는 교회가 오래 붙드는 문구라 코드 상수로 두고, 영어는 여기서 함께 관리한다.
 * 영어 성경 인용은 공용(퍼블릭 도메인) 번역 WEB(World English Bible).
 */

/* 연간 표어를 못 받았을 때(첫 로딩·오프라인) 보여 줄 값 — 2026년 표어 */
const YEAR_FALLBACK = {
  ko: { text: '너희 마른 뼈들아, 이제 살아나리라!', ref: '겔 37:5,10' },
  en: { text: 'Dry bones, now you shall live!', ref: 'Ezek 37:5,10' },
}

type ValueCopy = { name: string; text: string; to?: string; go?: string }

const COPY = {
  ko: {
    yearLabel: (y: number) => `${y}년 표어`,
    visionKicker: '교회 비전 · 마 28:19-20',
    visionPre: '참빛교회는',
    /* 모바일은 lead 뒤에서 끊는다 */
    visionLead: '예수 그리스도의',
    visionTail: '제자되는 교회',
    visionPost: '를 꿈꿉니다.',
    visionQuote: '그러므로 너희는 가서 모든 민족을 제자로 삼아',
    valuesKicker: '그래서 우리는 · 6대 핵심가치',
    nums: ['하나', '둘', '셋', '넷', '다섯', '여섯'],
    values: [
      { name: 'Worshiping Church', text: '예배를 통해 하나님의 강력한 임재를 충만히 누립니다.', to: '/worship', go: '예배 안내' },
      { name: 'Home centered Church', text: '하나님 나라의 비전과 사랑으로 가득찬 가정을 꿈꿉니다.' },
      { name: 'Discipling Church', text: '다음세대를 소중히 여기고 제자로 교육하는 교회입니다.', to: '/education', go: '교육과 훈련' },
      { name: 'Oikos Church', text: '소그룹(구역)을 통해 생명력 있는 교제를 가집니다.', to: '/groups', go: '소그룹' },
      { name: 'Reaching Out Church', text: '지역사회를 돕고, 살리는 교회를 지향합니다.', to: '/culture', go: '문화교실' },
      { name: 'Mission-Oriented Church', text: '전도와 선교를 통해 세상을 살리는 교회입니다.', to: '/mission', go: '선교' },
    ] as ValueCopy[],
    mottoKicker: '교회 영구 표어 · 창 1:31',
    mottoText: '에덴을 회복하는 교회',
    mottoSub: '하나님이 보시기에 심히 좋았더라',
    signRole: '참빛교회 담임목사',
    signAlt: '안동철',
    moreLabel: '더 알아보기',
    moreGreeting: '담임목사 인사말',
    moreHistory: '참빛이 걸어온 길(연혁)',
  },
  en: {
    yearLabel: (y: number) => `${y} Church Theme`,
    visionKicker: 'Our Vision · Matthew 28:19-20',
    visionPre: 'Chambit Church is called to be',
    visionLead: 'a church of disciples',
    visionTail: 'of Jesus Christ',
    visionPost: '.',
    visionQuote: 'Go and make disciples of all nations',
    valuesKicker: 'Six Core Values',
    nums: ['One', 'Two', 'Three', 'Four', 'Five', 'Six'],
    values: [
      { name: 'Worshiping Church', text: "We fully experience God's mighty presence through worship.", to: '/worship', go: 'Worship' },
      { name: 'Home centered Church', text: "We dream of homes filled with the vision and love of God's kingdom." },
      { name: 'Discipling Church', text: 'We treasure the next generation and raise them as disciples.', to: '/education', go: 'Education' },
      { name: 'Oikos Church', text: 'We share life-giving fellowship in small groups.', to: '/groups', go: 'Small Groups' },
      { name: 'Reaching Out Church', text: 'We serve our neighbors and bring new life to our community.', to: '/culture', go: 'Culture Classes' },
      { name: 'Mission-Oriented Church', text: 'We bring life to the world through evangelism and missions.', to: '/mission', go: 'Missions' },
    ] as ValueCopy[],
    mottoKicker: 'Our Lasting Motto · Genesis 1:31',
    mottoText: 'A church restoring Eden',
    mottoSub: 'God saw everything that he had made, and, behold, it was very good.',
    signRole: 'Senior Pastor, Chambit Church',
    signAlt: "Senior Pastor's signature",
    moreLabel: 'Learn more',
    moreGreeting: "Pastor's Greeting",
    moreHistory: 'Our Story',
  },
}

// "에스겔 37장 5,10절" → "에스겔 37:5,10" (홈 AnnualThemeVerse 와 같은 규칙)
const compactReference = (ref: string) => ref.replace(/(\d+)\s*장\s*/, '$1:').replace(/\s*절$/, '')

const Arrow = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
    <path d="M7 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* 화면에 들어올 때 한 번 켠다 — 스크롤해 내려와야 보이는 문장이라 로드 시점에 켜면 놓친다. 반복 없음 */
const useLitOnView = <T extends Element>() => {
  const ref = useRef<T>(null)
  // IntersectionObserver 가 없는 환경(구형 브라우저·프리렌더)에선 처음부터 켠 상태
  const [lit, setLit] = useState(() => typeof IntersectionObserver === 'undefined')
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

/* 첫 화면 — PC 는 넓은 계절 풍경(왼쪽 하늘에 표어, 오른쪽 교회), 모바일은 세로 교회 사진 위에 표어 */
const YearHero = ({ lang }: { lang: 'ko' | 'en' }) => {
  const { theme } = useTheme()
  const { data } = useDailyVerse()
  const scene = visitSceneFor(theme)
  const portrait = pairSrc(CHURCH_SEASON_PHOTO[getNaturalSeason(new Date())], theme)
  const fallback = YEAR_FALLBACK[lang]
  const text = data?.verse_text?.trim() || fallback.text
  const ref = data?.verse_reference ? compactReference(data.verse_reference) : fallback.ref

  return (
    <section className={`vs-hero ink-${scene?.ink ?? 'white'}`}>
      <picture>
        <source media="(max-width: 1023px)" srcSet={portrait} />
        <img src={scene?.src ?? portrait} alt="" fetchPriority="high" />
      </picture>
      <div className="vs-hero-wash" aria-hidden="true" />
      <div className="vs-year">
        <p className="vs-year-label">{COPY[lang].yearLabel(new Date().getFullYear())}</p>
        <h1 className="vs-year-text vs-hand">{text}</h1>
        <p className="vs-year-ref">{ref}</p>
      </div>
    </section>
  )
}

export default function Vision() {
  const { theme } = useTheme()
  const { language } = useLanguage()
  const lang = language === 'ko' ? 'ko' : 'en'
  const c = COPY[lang]
  const [visionRef, lit] = useLitOnView<HTMLHeadingElement>()

  useEffect(() => {
    void ensureFontFamily('nanumPen')
    void ensureFontFamily('gowunBatang')
    void ensureFontFamily('gowunDodum')
  }, [])

  return (
    <div className="bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen page-stage">
      <div className={`vs-page lang-${lang} mx-auto max-w-[1240px] px-4 pt-3 pb-16 lg:px-5`}>
        <YearHero lang={lang} />

        {/* 교회 비전 — 한 문장만 새벽 금빛으로 */}
        <section className="vs-vision">
          <p className="vs-kicker">{c.visionKicker}</p>
          <h2 ref={visionRef} className={`vs-statement${lit ? ' is-lit' : ''}`}>
            <span className="vs-statement-pre">{c.visionPre}</span>
            {/* 금빛은 이 줄 전체 뒤에 깐다. 모바일은 lead 뒤에서만 끊어 "제자되는 교회를"이 한 줄에 붙는다 */}
            <span className="vs-statement-main">
              <strong>
                {c.visionLead}
                <br className="vs-m-br" /> {c.visionTail}
              </strong>
              <span className="vs-statement-post">{c.visionPost}</span>
            </span>
          </h2>
          <blockquote className="vs-verse">“{c.visionQuote}”</blockquote>
        </section>

        {/* 6대 핵심가치 — 링크는 카드 아래(옆에 붙이면 모바일에서 글 폭을 뺏는다) */}
        <section className="vs-values" aria-labelledby="vs-values-title">
          <p id="vs-values-title" className="vs-kicker">
            {c.valuesKicker}
          </p>
          <ol className="vs-cards">
            {c.values.map((v, i) => (
              <li key={v.name} className="vs-card">
                <p className="vs-card-num" aria-hidden="true">
                  {c.nums[i]}
                </p>
                <p className="vs-card-ko">{v.text}</p>
                <p className="vs-card-en">{v.name}</p>
                {v.to ? (
                  <Link to={v.to} className="vs-card-go">
                    {v.go} <Arrow />
                  </Link>
                ) : (
                  <span className="vs-card-go is-empty" aria-hidden="true" />
                )}
              </li>
            ))}
          </ol>
        </section>

        {/* 교회 영구 표어 — 땅 없는 새벽 하늘 띠 */}
        <section className={`vs-motto ${theme === 'dark' ? 'ink-white' : 'ink-navy'}`}>
          <img src={pairSrc(ABOUT_DAWN_PC, theme)} alt="" loading="lazy" />
          <div className="vs-motto-copy">
            <p className="vs-kicker">{c.mottoKicker}</p>
            <p className="vs-motto-text vs-hand">{c.mottoText}</p>
            <p className="vs-motto-sub">“{c.mottoSub}”</p>
            <p className="vs-sign">
              <span>{c.signRole}</span>
              <img src={signature} alt={c.signAlt} />
            </p>
          </div>
        </section>

        <nav className="vs-more" aria-label={c.moreLabel}>
          <Link to="/greeting">
            {c.moreGreeting} <Arrow />
          </Link>
          <Link to="/history">
            {c.moreHistory} <Arrow />
          </Link>
        </nav>
      </div>
    </div>
  )
}
