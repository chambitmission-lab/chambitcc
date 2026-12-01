import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { WeatherGlyph } from '../Home/components/WeatherIcons'
import { computeAdventStart } from '../../utils/churchCalendar'
import heroDay from '../../assets/hero/church-winter-day.webp'
import heroNight from '../../assets/hero/church-winter-night.webp'
import xmasMorning from '../../assets/hero/christmas-morning.webp'
import xmasEvening from '../../assets/hero/christmas-evening.webp'
import '../Home/Home.css'
import '../Home/components/DailyMeditationCard.css'
import './heroAdventPreview.css'

/**
 * /#/dev/hero-advent — 홈 맨 위 히어로(교회 전경 사진)의 대림절·성탄 감성 포인트 시안 5가지.
 * 각 시안을 라이트(낮 예배당)·다크(불 켜진 예배당)로 나란히 본다. 위 날짜 막대로 12/1~12/25 변화를 확인.
 * 그림은 모두 사진 원본 px(704×900) 좌표 — 사진이 너비 기준 cover·위쪽 정렬이라 같은 비율 상자(.had-photo)
 * 안에 그리면 어떤 폭에서도 종탑·간판 위치와 그대로 겹친다(HeroLights 와 같은 방식).
 */

type VKey = 'now' | 'f' | 'g' | 'h' | 'i' | 'j' | 'a' | 'b' | 'c' | 'd' | 'e'
const VARIANTS: { key: VKey; label: string; note: string }[] = [
  { key: 'now', label: '지금', note: '현재 화면. 절기 칩 "대림절" 말고는 평소 겨울 사진과 같습니다.' },
  {
    key: 'f',
    label: 'F 전구 켜진 솔가지',
    note: '사진 앞쪽(왼쪽)에 눈 쌓인 솔가지와 꼬마전구 빛망울이 걸립니다. 그림을 얹는 게 아니라 사진 자체가 성탄 풍경이 되는 방향 — 헤드라인 뒤로 빛망울이 번집니다.',
  },
  {
    key: 'g',
    label: 'G 불 켜진 성탄 트리',
    note: '예배당 앞에 불 켜진 트리 한 그루. 꼭대기 별과 금빛 전구가 사진 오른쪽 아래를 따뜻하게 채웁니다. (트리 자리를 위해 알람 종은 날씨 칩 옆으로 올렸습니다)',
  },
  {
    key: 'h',
    label: 'H 성탄 전야 (솔가지 + 트리 + 별)',
    note: 'F와 G를 합치고 하늘에 성탄 별, 전체에 따뜻한 빛을 더한 가장 풍성한 안. 아래에 "성탄까지 ○○밤".',
  },
  {
    key: 'i',
    label: 'I 탄생 그림의 밤',
    note: '사진 대신 말씀 퍼즐의 "예수님 탄생" 수채화를 히어로 전체로. 구유의 불빛과 베들레헴 별이 주인공 — 예수님 탄생이 가장 크게 보이는 안(대림절 내내 또는 성탄 주간에만 쓸 수도 있습니다).',
  },
  {
    key: 'j',
    label: 'J 별을 따라가는 양들',
    note: '칭호 그림 "예수님 탄생"의 양들 — 등불을 들고 별빛 내리는 마구간으로 달려갑니다. 참빛 양 캐릭터로 풀어낸 성탄. PC 넓은 카드에서 장면이 다 보입니다.',
  },
  {
    key: 'a',
    label: 'A 참빛 위의 별',
    note: '종탑 옆 하늘에 베들레헴 별 하나. 별빛이 간판 "참빛교회" 위로 조용히 내려앉습니다(요 1:9 참 빛). 움직임은 별이 아주 천천히 반짝이는 것뿐 — 가장 은은한 안.',
  },
  {
    key: 'b',
    label: 'B 대림 촛불',
    note: '주일마다 초가 하나씩 켜집니다(첫째 주 소망 → 평화 → 기쁨 → 사랑). 왼쪽 위 하늘에 날씨 칩과 같은 유리 칩으로 앉아 종탑·간판을 가리지 않습니다. 날짜 막대를 옮겨 보세요.',
  },
  {
    key: 'c',
    label: 'C 다가오는 별',
    note: '동방박사의 별처럼, 별이 날마다 한 걸음씩 종탑 쪽으로 다가와 성탄절에 십자가 위에 섭니다. 지나온 길은 별가루로 남고, 헤드라인 아래 "성탄까지 ○○밤". 매일 들어올 이유가 생기는 안.',
  },
  {
    key: 'd',
    label: 'D 구유 창',
    note: '말씀 퍼즐의 "예수님 탄생" 수채화를 작은 아치 창으로(왼쪽 위 하늘, 간판을 가리지 않는 자리). 창 안에서 구유 불빛이 은은하게 숨쉽니다. 예수님 탄생이 가장 직접 보이는 안.',
  },
  {
    key: 'e',
    label: 'E 성탄 장식 예배당',
    note: '처마를 따라 꼬마전구, 종탑에 리스. 전구가 번갈아 천천히 깜빡입니다. 크리스마스 분위기가 가장 뚜렷한 안(사진 위 합성이라 호불호가 있을 수 있습니다).',
  },
]

/* ── 날짜 계산 ── */
const YEAR = 2026
const ADVENT_START = computeAdventStart(YEAR)
const CHRISTMAS = new Date(YEAR, 11, 25)
const DAY_MS = 86_400_000
const ADVENT_DAYS = Math.round((CHRISTMAS.getTime() - ADVENT_START.getTime()) / DAY_MS)
const WEEK_WORDS = ['소망', '평화', '기쁨', '사랑'] as const
const WEEK_ORDINAL = ['첫째', '둘째', '셋째', '넷째'] as const

/* ── 사진 좌표 ── */
const lineY = (x: number) => 311 - (x - 409) * 0.299 // 처마 띠(HeroLights 와 동일)

const starPath = (r: number, stretch = 1) => {
  const k = r * 0.13
  const ry = r * stretch
  return `M0 ${-ry}C${k} ${-k} ${k} ${-k} ${r} 0C${k} ${k} ${k} ${k} 0 ${ry}C${-k} ${k} ${-k} ${k} ${-r} 0C${-k} ${-k} ${-k} ${-k} 0 ${-ry}Z`
}

const Star = ({ x, y, r, stretch, className, style }: { x: number; y: number; r: number; stretch?: number; className?: string; style?: CSSProperties }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={starPath(r, stretch)} className={className} style={style} />
  </g>
)

const PhotoLayer = ({ children, id }: { children: ReactNode; id: string }) => (
  <div className="had-layer" aria-hidden="true">
    <svg className="had-photo" viewBox="0 0 704 900">
      <defs>
        <radialGradient id={`${id}-halo`}>
          <stop offset="0" stopColor="#fff6d8" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#ffd98a" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffc860" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-beam`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1c4" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id={`${id}-glow`} x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      {children}
    </svg>
  </div>
)

/* A — 참빛 위의 별 */
const SPARKLES_A = [
  [470, 62, 5, 0.4], [606, 150, 6, 1.6], [300, 48, 5, 2.4], [640, 232, 4, 0.9], [252, 96, 4, 3.1],
] as const
const VariantA = ({ id }: { id: string }) => (
  <PhotoLayer id={id}>
    {/* 별빛이 간판으로 내려앉는다 */}
    <polygon className="had-beam" points="524,136 532,136 590,330 468,330" fill={`url(#${id}-beam)`} filter={`url(#${id}-soft)`} />
    <ellipse className="had-sign-glow" cx="528" cy="332" rx="92" ry="26" fill={`url(#${id}-halo)`} />
    <circle className="had-halo" cx="528" cy="128" r="74" fill={`url(#${id}-halo)`} />
    <Star x={528} y={128} r={27} stretch={1.55} className="had-star had-star--main" />
    {SPARKLES_A.map(([x, y, r, d], i) => (
      <Star key={i} x={x} y={y} r={r} className="had-star had-twinkle" style={{ animationDelay: `${d}s` }} />
    ))}
  </PhotoLayer>
)

/* B — 대림 촛불 */
const Candle = ({ lit, h }: { lit: boolean; h: number }) => (
  <svg className={`had-candle${lit ? ' is-lit' : ''}`} width="11" height="34" viewBox="0 0 14 44" aria-hidden="true">
    {lit && <circle className="had-candle-glow" cx="7" cy={40 - h - 7} r="7" />}
    <rect className="had-candle-body" x="3.5" y={40 - h} width="7" height={h} rx="1.6" />
    <path className="had-candle-wick" d={`M7 ${40 - h}v-3`} />
    {lit && <path className="had-candle-flame" d={`M7 ${40 - h - 12}c2.6 3.2 3.2 5 3.2 6.4a3.2 3.2 0 0 1-6.4 0c0-1.4.6-3.2 3.2-6.4Z`} />}
  </svg>
)
const VariantB = ({ week }: { week: number }) => (
  <div className="had-candles" role="img" aria-label={`대림절 ${WEEK_ORDINAL[week - 1]} 주, ${WEEK_WORDS[week - 1]}의 초`}>
    <div className="had-candles-row">
      {[1, 2, 3, 4].map((n) => (
        <Candle key={n} lit={n <= week} h={n <= week ? 24 - (week - n) * 3 : 24} />
      ))}
    </div>
    <span className="had-candles-label">
      {WEEK_ORDINAL[week - 1]} 초 · <b>{WEEK_WORDS[week - 1]}</b>
    </span>
  </div>
)

/* C — 다가오는 별 */
const P0 = [46, 158] as const
const P1 = [190, -34] as const
const P2 = [398, 34] as const
const bez = (t: number) => {
  const u = 1 - t
  return [u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0], u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1]] as const
}
const VariantC = ({ id, dayIndex }: { id: string; dayIndex: number }) => {
  const [sx, sy] = bez(dayIndex / ADVENT_DAYS)
  const arrived = dayIndex >= ADVENT_DAYS
  return (
    <PhotoLayer id={id}>
      {Array.from({ length: ADVENT_DAYS + 1 }, (_, i) => {
        if (i === dayIndex) return null
        const [x, y] = bez(i / ADVENT_DAYS)
        return <circle key={i} cx={x} cy={y} r={i < dayIndex ? 3.2 : 2.2} className={i < dayIndex ? 'had-trail is-past' : 'had-trail'} />
      })}
      {!arrived && <circle cx={P2[0]} cy={P2[1]} r="10" className="had-goal" />}
      <circle className="had-halo" cx={sx} cy={sy} r={arrived ? 80 : 52} fill={`url(#${id}-halo)`} />
      <Star x={sx} y={sy} r={arrived ? 28 : 20} stretch={1.45} className="had-star had-star--main" />
    </PhotoLayer>
  )
}

/* D — 구유 창 */
const VariantD = () => (
  <div className="had-manger" role="img" aria-label="예수님 탄생 — 구유의 아기 예수">
    <span className="had-manger-art" />
    <span className="had-manger-light" />
  </div>
)

/* E — 성탄 장식 예배당 */
const BULB_COLORS = ['#ffd27a', '#ff7566', '#fff3d6', '#6fd69a'] as const
const strand = (x0: number, x1: number, yAt: (x: number) => number, span: number, sag: number, perSpan: number) => {
  let d = ''
  const bulbs: { x: number; y: number }[] = []
  for (let x = x0; x < x1 - 1; x += span) {
    const xe = Math.min(x + span, x1)
    const ya = yAt(x)
    const yb = yAt(xe)
    const cx = (x + xe) / 2
    const cy = (ya + yb) / 2 + sag * 2
    d += `${d ? '' : `M${x} ${ya}`}Q${cx} ${cy} ${xe} ${yb}`
    for (let j = 1; j <= perSpan; j++) {
      const t = j / (perSpan + 1)
      const u = 1 - t
      bulbs.push({ x: u * u * x + 2 * u * t * cx + t * t * xe, y: u * u * ya + 2 * u * t * cy + t * t * yb + 5 })
    }
  }
  return { d, bulbs }
}
const EAVE = strand(432, 704, (x) => lineY(x) + 12, 68, 9, 3)
const CANOPY = strand(150, 350, (x) => 243 - (x - 128) * 0.215, 66, 8, 3)
const WREATH = { x: 384, y: 296, r: 25 }
const VariantE = ({ id }: { id: string }) => (
  <PhotoLayer id={id}>
    {[EAVE, CANOPY].map((s, si) => (
      <g key={si}>
        <path d={s.d} className="had-wire" />
        {s.bulbs.map((b, i) => {
          const c = BULB_COLORS[(i + si) % BULB_COLORS.length]
          return (
            <g key={i} className="had-bulb" style={{ animationDelay: `${(i % 4) * 0.9}s` }}>
              <circle cx={b.x} cy={b.y} r="11" fill={c} opacity="0.5" filter={`url(#${id}-glow)`} />
              <circle cx={b.x} cy={b.y} r="4.2" fill={c} />
              <circle cx={b.x - 1.2} cy={b.y - 1.2} r="1.3" fill="#fff" opacity="0.85" />
            </g>
          )
        })}
      </g>
    ))}
    {/* 종탑 리스 — 십자가 아래 */}
    <g transform={`translate(${WREATH.x} ${WREATH.y})`} className="had-wreath">
      <ellipse cx="2" cy="5" rx={WREATH.r + 5} ry={WREATH.r + 4} fill="#000" opacity="0.22" filter={`url(#${id}-glow)`} />
      <circle r={WREATH.r} fill="none" stroke="#1f5f3c" strokeWidth="13" />
      <circle r={WREATH.r} fill="none" stroke="#2f8552" strokeWidth="9" strokeDasharray="5 4" />
      <circle r={WREATH.r + 3} fill="none" stroke="#57ad74" strokeWidth="3" strokeDasharray="2 7" />
      <circle r={WREATH.r - 3} fill="none" stroke="#174a2e" strokeWidth="2.5" strokeDasharray="3 6" />
      {[20, 95, 160, 235, 300].map((a) => (
        <circle key={a} cx={Math.cos((a * Math.PI) / 180) * WREATH.r} cy={Math.sin((a * Math.PI) / 180) * WREATH.r} r="3.2" fill="#e5484d" />
      ))}
      <path d="M0 22l-13 -7v15zM0 22l13 -7v15zM-3 25l-6 16l7 -4zM3 25l6 16l-7 -4z" fill="#d93a3f" />
      <circle cy="22" r="3.6" fill="#f0575b" />
    </g>
  </PhotoLayer>
)

/* F·G·H — 성탄 사진 세트(christmas-*.webp)에서 솔가지·트리를 빌려 교회 사진 위에 녹인다 */
const Bough = ({ dark }: { dark: boolean }) => (
  <div className="had-bough" style={{ backgroundImage: `url(${dark ? xmasEvening : xmasMorning})` }} aria-hidden="true" />
)
const Tree = ({ dark }: { dark: boolean }) => (
  <div className="had-tree" aria-hidden="true">
    <span className="had-tree-glow" />
    <span className="had-tree-art" style={{ backgroundImage: `url(${dark ? xmasEvening : xmasMorning})` }} />
  </div>
)
const EveStar = ({ id }: { id: string }) => (
  <PhotoLayer id={id}>
    <circle className="had-halo" cx="560" cy="120" r="70" fill={`url(#${id}-halo)`} />
    <Star x={560} y={120} r={23} stretch={1.5} className="had-star had-star--main" />
    {SPARKLES_A.slice(0, 3).map(([x, y, r, d], i) => (
      <Star key={i} x={x} y={y} r={r} className="had-star had-twinkle" style={{ animationDelay: `${d}s` }} />
    ))}
  </PhotoLayer>
)
const ART: Partial<Record<VKey, { src: string; pos: string; size?: string; fill?: string }>> = {
  i: { src: '/images/puzzle/puzzle-nativity-v1.webp', pos: '70% 34%' },
  j: { src: '/images/title-bg/puzzle_nativity.webp', pos: '42% top', size: 'auto 82%', fill: '#0c1532' },
}

/* ── 히어로 복제(실제 홈 카드의 클래스 그대로) ── */
const HeroCard = ({ v, dark, day, wide }: { v: VKey; dark: boolean; day: number; wide: boolean }) => {
  const date = new Date(YEAR, 11, day)
  const dayIndex = Math.round((date.getTime() - ADVENT_START.getTime()) / DAY_MS)
  const week = Math.min(4, Math.floor(dayIndex / 7) + 1)
  const nights = 25 - day
  const id = `had-${v}-${dark ? 'd' : 'l'}`
  const whisper: Partial<Record<VKey, ReactNode>> = {
    a: <>참 빛을 기다리는 계절 · 요 1:9</>,
    h: nights > 0 ? <>성탄까지 <b>{nights}밤</b></> : <>기쁘다 구주 오셨네</>,
    i: <>구주 오심을 기다립니다 · 눅 2:11</>,
    j: nights > 0 ? <>별을 따라, 성탄까지 <b>{nights}밤</b></> : <>기쁘다 구주 오셨네</>,
    c: nights > 0 ? <>성탄까지 <b>{nights}밤</b></> : <>기쁘다 구주 오셨네</>,
    d: <>구주 오심을 기다립니다 · 눅 2:11</>,
  }
  const art = ART[v]
  const bellTop = v === 'g' || v === 'h'
  const bell = (
    <button type="button" className="meditation-alarm-btn" aria-label="알람">
      <span className="material-icons-round" aria-hidden>notifications</span>
    </button>
  )
  return (
    <div className={`had-stage${dark ? ' dark' : ''}${wide ? ' is-wide' : ''}`} data-theme={dark ? 'dark' : 'light'}>
      <section className="meditation-section">
        <article className="meditation-card" data-time="afternoon" data-season="advent">
          <div
            className={`meditation-hero${art ? ' had-art' : ''}`}
            data-hero={dark ? 'church-winter-night' : 'church-winter-day'}
            style={{ '--hero-image': `url(${art ? art.src : dark ? heroNight : heroDay})`, '--had-pos': art?.pos, '--had-size': art?.size, '--had-fill': art?.fill } as CSSProperties}
          >
            {(v === 'f' || v === 'h') && <Bough dark={dark} />}
            {v === 'h' && <span className="had-warm" aria-hidden />}
            <div className="meditation-hero-overlay" aria-hidden />
            {v === 'h' && <EveStar id={id} />}
            {(v === 'g' || v === 'h') && <Tree dark={dark} />}
            {v === 'a' && <VariantA id={id} />}
            {v === 'c' && <VariantC id={id} dayIndex={dayIndex} />}
            {v === 'e' && <VariantE id={id} />}
            {v === 'b' && <VariantB week={week} />}
            {v === 'd' && <VariantD />}
            <div className="meditation-hero-top">
              <span className="meditation-weather-chip">
                <WeatherGlyph name={dark ? 'moon' : 'sun'} className="meditation-weather-icon" />
                <span className="meditation-weather-temp">{dark ? '2°' : '10°'}</span>
              </span>
              {bellTop && bell}
            </div>
            <div className="meditation-hero-text">
              <p className="meditation-hero-greeting">
                <span className="meditation-season-tag is-inline" data-season="advent">대림절</span>
                <span className="meditation-hero-greeting-part">prang 님,</span>{' '}
                <span className="meditation-hero-greeting-part is-base">오늘 하루도 평안하시길</span>
              </p>
              <div className="meditation-hero-headline-row">
                <h2 className="meditation-hero-headline">
                  잠시 멈추어
                  <br />
                  말씀 안에서 <span className="meditation-hero-accent">쉬어가세요</span>
                </h2>
                {!bellTop && bell}
              </div>
              {whisper[v] && (
                <p className="meditation-hero-whisper had-whisper">
                  <svg width="14" height="14" viewBox="-12 -12 24 24" aria-hidden="true">
                    <path d={starPath(10)} fill="currentColor" />
                  </svg>
                  <span>{whisper[v]}</span>
                </p>
              )}
            </div>
          </div>
          <div className="meditation-body had-body">
            <div className="had-journey">
              <span>
                올해 말씀 여정 <b>{334 + day}일째</b> <i>/ 365일</i>
              </span>
              <span>12월 {day}일</span>
            </div>
            <div className="had-ribbon"><span style={{ width: `${((334 + day) / 365) * 100}%` }} /></div>
            <p className="had-passage">이사야 40:1-11</p>
          </div>
        </article>
      </section>
    </div>
  )
}

const HeroAdventPreview = () => {
  const [day, setDay] = useState(1)
  const [wide, setWide] = useState(false)

  /* 라이트·다크를 나란히 보여 주려고 각 무대에 테마를 따로 건다 — 미리보기 동안 문서 테마는 라이트로 고정 */
  useEffect(() => {
    const root = document.documentElement
    const prev = root.getAttribute('data-theme')
    const wasDark = root.classList.contains('dark')
    root.setAttribute('data-theme', 'light')
    root.classList.remove('dark')
    return () => {
      if (prev) root.setAttribute('data-theme', prev)
      root.classList.toggle('dark', wasDark)
    }
  }, [])

  return (
    <div className="had-page home">
      <header className="had-head">
        <h1>홈 히어로 · 대림절·성탄 감성 포인트 시안</h1>
        <div className="had-controls">
          <label className="had-slider">
            <span>
              날짜 <b>12월 {day}일</b>
            </span>
            <input type="range" min={1} max={25} value={day} onChange={(e) => setDay(Number(e.target.value))} />
          </label>
          <div className="had-seg">
            <button type="button" className={!wide ? 'is-on' : ''} onClick={() => setWide(false)}>모바일 폭</button>
            <button type="button" className={wide ? 'is-on' : ''} onClick={() => setWide(true)}>PC 넓은 카드</button>
          </div>
        </div>
      </header>
      {VARIANTS.map((item) => (
        <section key={item.key} className={`had-row${wide ? ' is-wide' : ''}`}>
          <div className="had-note">
            <h2>{item.label}</h2>
            <p>{item.note}</p>
          </div>
          <HeroCard v={item.key} dark={false} day={day} wide={wide} />
          <HeroCard v={item.key} dark day={day} wide={wide} />
        </section>
      ))}
    </div>
  )
}

export default HeroAdventPreview
