import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BookOpenText,
  CaretRight,
  Church,
  Flame,
  Flower,
  GraduationCap,
  HandHeart,
  Leaf,
  MapPin,
  Moon,
  PaperPlaneTilt,
  Plant,
  Quotes,
  Snowflake,
  Sparkle,
  Sun,
  UserCircle,
  UsersThree,
  X,
  type Icon,
} from '../../components/icons/phosphor'
import SeasonFx, { type FxKind, type FxMode } from './chatbotSeasonFx'
import './chatbotSeasonLab.css'

import gSpringDay from '../../assets/hero/greeting-spring-day.webp'
import gSpringNight from '../../assets/hero/greeting-spring-night.webp'
import gSummerDay from '../../assets/hero/greeting-summer-day.webp'
import gSummerNight from '../../assets/hero/greeting-summer-night.webp'
import gAutumnDay from '../../assets/hero/greeting-autumn-day.webp'
import gAutumnNight from '../../assets/hero/greeting-autumn-night.webp'
import gWinterDay from '../../assets/hero/greeting-winter-day.webp'
import gWinterNight from '../../assets/hero/greeting-winter-night.webp'
import cSpringDay from '../../assets/hero/church-spring-day.webp'
import cSpringNight from '../../assets/hero/church-spring-night.webp'
import cSummerDay from '../../assets/hero/church-summer-day.webp'
import cSummerNight from '../../assets/hero/church-summer-night.webp'
import cAutumnDay from '../../assets/hero/church-autumn-day.webp'
import cAutumnNight from '../../assets/hero/church-autumn-night.webp'
import cWinterDay from '../../assets/hero/church-winter-day.webp'
import cWinterNight from '../../assets/hero/church-winter-night.webp'
import offSpring from '../../assets/hero/church-spring-night-off.webp'
import offSummer from '../../assets/hero/church-summer-night-off.webp'
import offAutumn from '../../assets/hero/church-autumn-night-off.webp'
import offWinter from '../../assets/hero/church-winter-night-off.webp'
import glowSpring from '../../assets/hero/church-spring-night-glow.webp'
import glowSummer from '../../assets/hero/church-summer-night-glow.webp'
import glowAutumn from '../../assets/hero/church-autumn-night-glow.webp'
import glowWinter from '../../assets/hero/church-winter-night-glow.webp'
import chambiJoy from '../../components/chatbot/img/joy.webp'
import chambiTalking from '../../components/chatbot/img/talking.webp'

/**
 * /#/dev/chatbot-season — 참비 첫 화면(WelcomeScene) 전면 개편 시안 + 사계절 테마.
 *   ?v=all|a|b|c|d  &s=spring|summer|autumn|winter  &t=day|night  &device=mobile|pc  &fx=once|gentle|off
 *   A 창가 풍경   — 계절 교회 그림이 창이 되고, 아래에서 카드 시트가 올라온다 (Apple 날씨·Calm)
 *   B 먼저 말 거는 참비 — 대시보드 대신 대화로 시작, 답은 큰 버튼으로 고른다 (토스 고객센터·카카오톡 버튼형 답장)
 *   C 교회 마당 불빛 — 실제 예배당 사진에 십자가 불이 켜지고, 메뉴는 큰 글씨 목록 (구글 네스트 허브 앰비언트)
 *   D 오늘 한 장     — 일력 한 장이 넘어가며 오늘의 말씀·절기를 보여준다 (일력·Apple 저널)
 * 표본 데이터만 쓴다.
 */

type Season = 'spring' | 'summer' | 'autumn' | 'winter'
type Tod = 'day' | 'night'
type Variant = 'a' | 'b' | 'c' | 'd'

const SCENE: Record<Season, Record<Tod, string>> = {
  spring: { day: gSpringDay, night: gSpringNight },
  summer: { day: gSummerDay, night: gSummerNight },
  autumn: { day: gAutumnDay, night: gAutumnNight },
  winter: { day: gWinterDay, night: gWinterNight },
}
const PHOTO: Record<Season, Record<Tod, string>> = {
  spring: { day: cSpringDay, night: cSpringNight },
  summer: { day: cSummerDay, night: cSummerNight },
  autumn: { day: cAutumnDay, night: cAutumnNight },
  winter: { day: cWinterDay, night: cWinterNight },
}
const LIT: Record<Season, { off: string; glow: string }> = {
  spring: { off: offSpring, glow: glowSpring },
  summer: { off: offSummer, glow: glowSummer },
  autumn: { off: offAutumn, glow: glowAutumn },
  winter: { off: offWinter, glow: glowWinter },
}

// 그림에서 직접 뽑은 평균색 — 바닥(아래 15%)·하늘(왼쪽 위)
const PICKED: Record<Season, Record<Tod, { ground: string; sky: string }>> = {
  spring: { day: { ground: '#b4937c', sky: '#5ba7fa' }, night: { ground: '#6d4f53', sky: '#0c2d71' } },
  summer: { day: { ground: '#81846d', sky: '#4696ee' }, night: { ground: '#3c4c56', sky: '#042772' } },
  autumn: { day: { ground: '#be8357', sky: '#77b7f9' }, night: { ground: '#763b25', sky: '#1b336b' } },
  winter: { day: { ground: '#bcc3de', sky: '#7cb7f9' }, night: { ground: '#566494', sky: '#04255c' } },
}

export type Tone = 'now' | 'ground' | 'sky' | 'blur' | 'plain'
const TONES: [Tone, string, string][] = [
  ['now', '지금(1차)', '계절마다 정한 분홍·민트·살구·하늘 틴트'],
  ['ground', 'T1 그림 땅빛', '그림 아래쪽 땅 색을 아주 옅게 이어 받아요 — 봄은 따뜻한 미색, 가을은 리넨, 겨울은 눈빛'],
  ['sky', 'T2 하늘빛', '그림 하늘색을 아주 옅게 — 네 계절 모두 맑은 하늘 한 톤, 계절은 그림이 말해요'],
  ['blur', 'T3 그림 비침', '그림을 흐리게 깔고 반투명 흰 판을 얹어요 — 색을 고르지 않고 그림 색이 그대로 비쳐요'],
  ['plain', 'T4 담백한 흰 바탕', '바탕은 계절과 상관없이 같은 회백색, 계절은 그림과 작은 강조색만'],
]

const toneStyle = (tone: Tone, season: Season, tod: Tod): CSSProperties => {
  const c = PICKED[season][tod]
  const night = tod === 'night'
  switch (tone) {
    case 'ground':
      return { '--tint': night ? `color-mix(in srgb, ${c.ground} 16%, #11141b)` : `color-mix(in srgb, ${c.ground} 9%, #fcfcfa)` } as CSSProperties
    case 'sky':
      return { '--tint': night ? `color-mix(in srgb, ${c.sky} 22%, #0e121b)` : `color-mix(in srgb, ${c.sky} 6%, #fdfdfe)` } as CSSProperties
    case 'plain':
      return { '--tint': night ? '#14161c' : '#f6f7f9' } as CSSProperties
    case 'blur':
      return { '--tint': night ? 'rgba(14, 18, 28, 0.72)' : 'rgba(255, 255, 255, 0.72)' } as CSSProperties
    default:
      return {}
  }
}

type SeasonMeta = {
  label: string
  icon: Icon
  // 표본 날짜·교회력
  month: number
  date: number
  weekday: string
  church: string
  dday: string
  line: Record<Tod, string>
  fx: Record<Tod, FxKind>
}

const META: Record<Season, SeasonMeta> = {
  spring: {
    label: '봄', icon: Flower, month: 4, date: 16, weekday: '목요일',
    church: '부활절 둘째 주', dday: '부활의 기쁨 50일',
    line: { day: '교회 앞 벚꽃 길이 활짝 열렸어요.', night: '꽃내음이 남아 있는 봄밤이에요.' },
    fx: { day: 'petal', night: 'petal' },
  },
  summer: {
    label: '여름', icon: Sun, month: 7, date: 15, weekday: '수요일',
    church: '성령강림 후 여덟째 주', dday: '여름성경학교 D-10',
    line: { day: '초록이 짙은 여름, 시원한 물 한 잔 챙기세요.', night: '반딧불이 날아다니는 여름밤이에요.' },
    fx: { day: 'mote', night: 'firefly' },
  },
  autumn: {
    label: '가을', icon: Leaf, month: 11, date: 3, weekday: '화요일',
    church: '추수감사 절기', dday: '추수감사주일 D-12',
    line: { day: '교회 마당에 단풍이 곱게 들었어요.', night: '선선한 가을밤, 감사가 깊어지는 계절이에요.' },
    fx: { day: 'leaf', night: 'leaf' },
  },
  winter: {
    label: '겨울', icon: Snowflake, month: 12, date: 10, weekday: '목요일',
    church: '대림절 둘째 주', dday: '성탄까지 15일',
    line: { day: '눈 소식이 있는 대림절 둘째 주예요.', night: '성탄을 기다리는 고요한 겨울밤이에요.' },
    fx: { day: 'snow', night: 'snow' },
  },
}

const NAME = '돌아온탕자'
const VERSE = {
  ref: '에스겔 37장 5절',
  text: '주 여호와께서 이 뼈들에게 말씀하시기를 내가 생기를 너희에게 들어가게 하리니 너희가 살아나리라',
}
const BRIEF = [
  { icon: BookOpenText, text: '오늘 플랜 읽기를 모두 마치셨어요' },
  { icon: Flame, text: '연속 135일 읽으셨어요 — 오늘도 이어가 볼까요?' },
]
type Menu = { title: string; desc: string; icon: Icon; hue: string; soft: string }
const MENU: Menu[] = [
  { title: '예배 안내', desc: '예배 시간·교회 소식', icon: Church, hue: '#b8741f', soft: '#fdf3e3' },
  { title: '오시는 길', desc: '주소·교통·주차', icon: MapPin, hue: '#cc5a28', soft: '#fdeee6' },
  { title: '위로가 필요해요', desc: '지친 마음에 힘이 되는 말씀', icon: HandHeart, hue: '#23855a', soft: '#e6f6ee' },
  { title: '교육·부서', desc: '교육 프로그램·부서 안내', icon: GraduationCap, hue: '#3267c9', soft: '#e8f0fd' },
  { title: '담임목사', desc: '담임목사님 소개·인사말', icon: UserCircle, hue: '#7546b0', soft: '#f2ebfa' },
  { title: '새가족 안내', desc: '처음 오신 분 환영·안내', icon: Plant, hue: '#3a8f43', soft: '#e9f6e9' },
]
const CHIPS = ['교회 주소 알려줘', '주차할 수 있나요?', '청년부는 언제 모여요?', '용서에 대한 성경 구절', '바리새인이 뭐야?']

const hello = (t: Tod) => (t === 'day' ? '좋은 오후예요' : '편안한 저녁이에요')

type Ctx = { season: Season; tod: Tod; pc: boolean; fx: FxMode; play: number; tone?: Tone }

// ── 공통 조각 ──────────────────────────────────────────────────────────
const Header = ({ onImage }: { onImage?: boolean }) => (
  <header className={`csl-head${onImage ? ' is-on-image' : ''}`}>
    <span className="csl-head-badge">
      <Sparkle size={18} weight="fill" />
    </span>
    <strong className="csl-head-name">참비</strong>
    <span className="csl-head-online">
      <i />
      온라인
    </span>
    <span className="csl-head-sp" />
    <span className="csl-head-size" aria-hidden>
      <b>가</b>
      <span>가</span>
      <span className="is-lg">가</span>
    </span>
    <button type="button" className="csl-head-btn" aria-label="닫기">
      <X size={20} />
    </button>
  </header>
)

const InputBar = ({ chips = true }: { chips?: boolean }) => (
  <div className="csl-input">
    <div className="csl-input-row">
      <span className="csl-input-field">궁금한 것을 물어보세요</span>
      <button type="button" className="csl-input-send" aria-label="보내기">
        <PaperPlaneTilt size={20} weight="fill" />
      </button>
    </div>
    {chips && (
      <div className="csl-chips">
        {CHIPS.map((c) => (
          <span key={c} className="csl-chip">
            {c}
          </span>
        ))}
      </div>
    )}
  </div>
)

const menuStyle = (m: Menu) => ({ '--hue': m.hue, '--soft': m.soft }) as CSSProperties

const Together = () => (
  <div className="csl-together">
    <span className="csl-together-ic">
      <UsersThree size={22} />
    </span>
    <span className="csl-together-copy">
      <b>함께하는 우리</b>
      <span>이번 주 3명이 참비와 함께 기도하고 있어요</span>
    </span>
    <CaretRight size={18} className="csl-caret" />
  </div>
)

// ── A 창가 풍경 ─────────────────────────────────────────────────────────
const SianA = ({ season, tod, pc, fx, play, tone = 'now' }: Ctx) => {
  const m = META[season]
  return (
    <div className={`csl-a csl-tone-${season} is-tone-${tone}`} key={play} style={toneStyle(tone, season, tod)}>
      {tone === 'blur' && <div className="csl-a-blur" style={{ backgroundImage: `url(${SCENE[season][tod]})` }} />}
      <div className="csl-a-scene" style={{ backgroundImage: `url(${SCENE[season][tod]})` }} />
      <SeasonFx kind={m.fx[tod]} mode={fx} playKey={`${play}-${season}-${tod}`} />
      <Header onImage />
      <div className="csl-scroll">
        <div className="csl-a-greet">
          <span className="csl-a-date">
            {m.month}월 {m.date}일 {m.weekday} · {m.church}
          </span>
          <h2>
            {NAME}님,
            <br />
            {hello(tod)}
          </h2>
          <p>{m.line[tod]}</p>
        </div>

        <section className="csl-a-sheet">
          <div className="csl-a-chambi">
            <span className="csl-a-bubble">필요한 걸 물어보세요!</span>
            <img src={chambiJoy} alt="" />
          </div>

          <button type="button" className="csl-a-verse">
            <span className="csl-kicker">
              <Quotes size={16} weight="fill" /> 오늘의 말씀
            </span>
            <span className="csl-a-verse-text">{VERSE.text}</span>
            <span className="csl-a-verse-ref">
              {VERSE.ref}
              <CaretRight size={14} />
            </span>
          </button>

          <div className="csl-brief">
            {BRIEF.map((b) => (
              <div key={b.text} className="csl-brief-row">
                <b.icon size={20} />
                <span>{b.text}</span>
                <CaretRight size={16} className="csl-caret" />
              </div>
            ))}
          </div>

          <h3 className="csl-a-title">무엇을 도와드릴까요?</h3>
          <div className={`csl-a-grid${pc ? ' is-pc' : ''}`}>
            {MENU.map((it) => (
              <button key={it.title} type="button" className="csl-a-tile" style={menuStyle(it)}>
                <span className="csl-a-tile-ic">
                  <it.icon size={26} weight="duotone" />
                </span>
                <b>{it.title}</b>
                <span>{it.desc}</span>
              </button>
            ))}
          </div>
          <Together />
        </section>
      </div>
      <InputBar />
    </div>
  )
}

// ── B 먼저 말 거는 참비 ──────────────────────────────────────────────────
const TYPING_GAP = 900

const SianB = ({ season, tod, fx, play }: Ctx) => {
  const m = META[season]
  const msgs: ReactNode[] = [
    <>
      {NAME}님, {hello(tod)}.
    </>,
    <>
      {m.line[tod]}
      <br />
      <span className="csl-b-mark">{m.dday}</span>
    </>,
    <div className="csl-b-verse">
      <span className="csl-kicker">
        <Quotes size={15} weight="fill" /> 오늘 붙잡을 말씀
      </span>
      <span className="csl-b-verse-text">{VERSE.text}</span>
      <span className="csl-b-verse-ref">{VERSE.ref}</span>
      <span className="csl-b-verse-btn">말씀 펼쳐 보기</span>
    </div>,
    <>
      오늘 플랜 읽기도 다 마치셨네요.
      <br />
      <b className="csl-b-num">135일</b>째 이어 읽고 계세요!
    </>,
    <>무엇을 도와드릴까요?</>,
  ]
  const [shown, setShown] = useState(0)
  const [more, setMore] = useState(false)
  useEffect(() => {
    setShown(0)
    setMore(false)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      setShown(msgs.length + 1)
      return
    }
    const ids = Array.from({ length: msgs.length + 1 }, (_, i) => window.setTimeout(() => setShown(i + 1), 350 + i * TYPING_GAP))
    return () => ids.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, season, tod])

  const scrollRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scrollRef.current
    if (el && shown > 1) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [shown, more])

  const typing = shown < msgs.length
  const answers = more ? MENU : MENU.slice(0, 4)

  return (
    <div className={`csl-b csl-tone-${season}`}>
      <SeasonFx kind={m.fx[tod]} mode={fx} playKey={`${play}-${season}-${tod}`} />
      <Header />
      <div className="csl-scroll" ref={scrollRef}>
        <div className="csl-b-window" style={{ backgroundImage: `url(${SCENE[season][tod]})` }}>
          <span className="csl-b-season">
            <m.icon size={15} weight="fill" />
            {m.month}월 {m.date}일 {m.weekday}
          </span>
        </div>
        <div className="csl-b-who">
          <img src={chambiTalking} alt="" />
          <span>
            <b>참비</b>
            <small>참빛교회 안내 친구</small>
          </span>
        </div>

        <div className="csl-b-thread">
          {msgs.slice(0, shown).map((node, i) => (
            <div key={i} className="csl-b-msg">
              {node}
            </div>
          ))}
          {typing && (
            <div className="csl-b-msg csl-b-typing" aria-label="참비가 입력 중">
              <i />
              <i />
              <i />
            </div>
          )}
        </div>

        {shown > msgs.length && (
          <div className="csl-b-answers">
            {answers.map((it, i) => (
              <button key={it.title} type="button" className="csl-b-answer" style={{ ...menuStyle(it), animationDelay: `${i * 70}ms` }}>
                <span className="csl-b-answer-ic">
                  <it.icon size={24} weight="duotone" />
                </span>
                <span className="csl-b-answer-copy">
                  <b>{it.title}</b>
                  <span>{it.desc}</span>
                </span>
                <CaretRight size={18} className="csl-caret" />
              </button>
            ))}
            {!more && (
              <button type="button" className="csl-b-more" onClick={() => setMore(true)}>
                다른 것도 보기 ({MENU.length - 4})
              </button>
            )}
          </div>
        )}
      </div>
      <InputBar chips={false} />
    </div>
  )
}

// ── C 교회 마당 불빛 ─────────────────────────────────────────────────────
const SianC = ({ season, tod, pc, fx, play }: Ctx) => {
  const m = META[season]
  const [on, setOn] = useState(false)
  useEffect(() => {
    setOn(false)
    const id = window.setTimeout(() => setOn(true), 60)
    return () => clearTimeout(id)
  }, [play, season, tod])
  return (
    <div className={`csl-c csl-tone-${season}${pc ? ' is-pc' : ''}`}>
      <Header />
      <div className="csl-scroll">
        <div className="csl-c-layout">
          <div className={`csl-c-photo${on ? ' is-on' : ''}`}>
            <div className="csl-c-lit">
              <img className="csl-c-lit-photo" src={PHOTO[season][tod]} alt="" />
              {tod === 'night' && (
                <>
                  <img className="csl-c-lit-off" src={LIT[season].off} alt="" />
                  <img className="csl-c-lit-glow" src={LIT[season].glow} alt="" />
                </>
              )}
            </div>
            <SeasonFx kind={m.fx[tod]} mode={fx} playKey={`${play}-${season}-${tod}`} />
            <div className="csl-c-cap">
              <span className="csl-c-kicker">오늘의 참빛교회</span>
              <strong>{m.church}</strong>
              <span className="csl-c-sub">
                {m.dday} · 이번 주일 오전 11시 예배
              </span>
            </div>
            <div className="csl-c-chambi">
              <span className="csl-c-bubble">어서 오세요, {NAME}님!</span>
              <img src={chambiJoy} alt="" />
            </div>
          </div>

          <div className="csl-c-body">
            <div className="csl-c-verse">
              <Quotes size={22} weight="fill" className="csl-c-q" />
              <p>{VERSE.text}</p>
              <span>{VERSE.ref}</span>
            </div>

            <div className="csl-brief is-c">
              {BRIEF.map((b) => (
                <div key={b.text} className="csl-brief-row">
                  <b.icon size={20} />
                  <span>{b.text}</span>
                  <CaretRight size={16} className="csl-caret" />
                </div>
              ))}
            </div>

            <h3 className="csl-c-title">참비에게 물어보세요</h3>
            <div className="csl-c-list">
              {MENU.map((it) => (
                <button key={it.title} type="button" className="csl-c-row" style={menuStyle(it)}>
                  <span className="csl-c-row-ic">
                    <it.icon size={26} />
                  </span>
                  <span className="csl-c-row-copy">
                    <b>{it.title}</b>
                    <span>{it.desc}</span>
                  </span>
                  <CaretRight size={18} className="csl-caret" />
                </button>
              ))}
            </div>
            <Together />
          </div>
        </div>
      </div>
      <InputBar />
    </div>
  )
}

// ── D 오늘 한 장 ─────────────────────────────────────────────────────────
const SianD = ({ season, tod, pc, fx, play }: Ctx) => {
  const m = META[season]
  return (
    <div className={`csl-d csl-tone-${season}${pc ? ' is-pc' : ''}`} key={`${play}-${season}-${tod}`}>
      <div className="csl-d-bg" style={{ backgroundImage: `url(${SCENE[season][tod]})` }} />
      <SeasonFx kind={m.fx[tod]} mode={fx} playKey={`${play}-${season}-${tod}`} />
      <Header onImage />
      <div className="csl-scroll">
        <div className="csl-d-layout">
          <div className="csl-d-pad">
            <article className="csl-d-page">
              <div className="csl-d-page-top">
                <span>2026년 {m.month}월</span>
                <span>{m.weekday}</span>
              </div>
              <div className="csl-d-num">{m.date}</div>
              <div className="csl-d-church">
                <m.icon size={16} weight="fill" />
                {m.church} · {m.dday}
              </div>
              <hr />
              <p className="csl-d-verse">{VERSE.text}</p>
              <span className="csl-d-ref">{VERSE.ref}</span>
              <div className="csl-d-note">
                <img src={chambiJoy} alt="" />
                <span>
                  {NAME}님, {hello(tod)}!
                  <br />
                  <b>135일째</b> 말씀을 이어 읽고 계세요.
                </span>
              </div>
            </article>
            {/* 넘어가는 어제 장 — 열 때 한 번 */}
            <div className="csl-d-prev" aria-hidden>
              <div className="csl-d-page-top">
                <span>2026년 {m.month}월</span>
              </div>
              <div className="csl-d-num">{m.date - 1}</div>
            </div>
          </div>

          <div className="csl-d-side">
            <h3 className="csl-d-title">참비에게 부탁하기</h3>
            <div className="csl-d-grid">
              {MENU.map((it) => (
                <button key={it.title} type="button" className="csl-d-btn" style={menuStyle(it)}>
                  <span className="csl-d-btn-ic">
                    <it.icon size={26} weight="duotone" />
                  </span>
                  <b>{it.title}</b>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <InputBar />
    </div>
  )
}

// ── 시안 표 ─────────────────────────────────────────────────────────────
const SIANS: { key: Variant; name: string; bench: string; note: string; C: (c: Ctx) => ReactNode }[] = [
  {
    key: 'a',
    name: 'A 창가 풍경',
    bench: 'Apple 날씨 · Calm',
    note: '계절 교회 그림이 창문처럼 위를 채우고, 카드 시트가 올라와요. 메뉴는 2열 큰 타일.',
    C: SianA,
  },
  {
    key: 'b',
    name: 'B 먼저 말 거는 참비',
    bench: '토스 고객센터 · 카카오톡 버튼형 답장',
    note: '대시보드 대신 참비가 말을 걸어요. 답은 글씨 큰 버튼으로 고르기만 하면 돼요.',
    C: SianB,
  },
  {
    key: 'c',
    name: 'C 교회 마당 불빛',
    bench: '구글 네스트 허브 앰비언트',
    note: '실제 예배당 사진, 밤엔 십자가 불이 켜져요. 메뉴는 한 줄씩 큰 글씨 목록.',
    C: SianC,
  },
  {
    key: 'd',
    name: 'D 오늘 한 장',
    bench: '일력 · Apple 저널',
    note: '열면 어제 장이 넘어가고 오늘 날짜·절기·말씀이 한 장에. 부탁은 3×2 버튼.',
    C: SianD,
  },
]

const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter']
type View = Variant | 'all' | 'a4'

export default function ChatbotSeasonLab() {
  const [sp, setSp] = useSearchParams()
  const v = (sp.get('v') as View) || 'a4'
  const season = (sp.get('s') as Season) || 'winter'
  const tod = (sp.get('t') as Tod) || 'day'
  const pc = sp.get('device') === 'pc'
  const fx = (sp.get('fx') as FxMode) || 'once'
  const [play, setPlay] = useState(0)

  const set = (k: string, val: string) => {
    const next = new URLSearchParams(sp)
    next.set(k, val)
    setSp(next, { replace: true })
    setPlay((p) => p + 1)
  }

  const tone = (sp.get('tone') as Tone) || 'ground'
  const list = v === 'all' ? SIANS : SIANS.filter((s) => s.key === v)
  const ctx: Ctx = { season, tod, pc: pc && v !== 'all', fx, play }

  return (
    <div className="csl-lab">
      <div className="csl-bar">
        <div className="csl-seg">
          {(['a4', 'all', 'a', 'b', 'c', 'd'] as const).map((k) => (
            <button key={k} type="button" className={v === k ? 'is-on' : ''} onClick={() => set('v', k)}>
              {k === 'a4' ? 'A 사계절 바탕색' : k === 'all' ? '1차 모두 보기' : SIANS.find((s) => s.key === k)!.name}
            </button>
          ))}
        </div>
        <div className="csl-seg">
          {SEASONS.map((s) => {
            const I = META[s].icon
            return (
              <button key={s} type="button" className={season === s ? 'is-on' : ''} onClick={() => set('s', s)}>
                <I size={16} weight="fill" /> {META[s].label}
              </button>
            )
          })}
        </div>
        <div className="csl-seg">
          <button type="button" className={tod === 'day' ? 'is-on' : ''} onClick={() => set('t', 'day')}>
            <Sun size={16} weight="fill" /> 낮
          </button>
          <button type="button" className={tod === 'night' ? 'is-on' : ''} onClick={() => set('t', 'night')}>
            <Moon size={16} weight="fill" /> 밤
          </button>
        </div>
        <div className="csl-seg">
          {(
            [
              ['once', '효과: 열 때 한 번'],
              ['gentle', '효과: 은은히 계속'],
              ['off', '효과 끄기'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" className={fx === k ? 'is-on' : ''} onClick={() => set('fx', k)}>
              {l}
            </button>
          ))}
        </div>
        {v === 'a4' && (
          <div className="csl-seg">
            {TONES.map(([k, l]) => (
              <button key={k} type="button" className={tone === k ? 'is-on' : ''} onClick={() => set('tone', k)}>
                {l}
              </button>
            ))}
          </div>
        )}
        {v !== 'all' && v !== 'a4' && (
          <div className="csl-seg">
            <button type="button" className={!pc ? 'is-on' : ''} onClick={() => set('device', 'mobile')}>
              모바일
            </button>
            <button type="button" className={pc ? 'is-on' : ''} onClick={() => set('device', 'pc')}>
              PC 넓게
            </button>
          </div>
        )}
        <button type="button" className="csl-replay" onClick={() => setPlay((p) => p + 1)}>
          다시 열기
        </button>
      </div>

      {v === 'a4' && (
        <p className="csl-tone-note">
          <b>{TONES.find((t) => t[0] === tone)![1]}</b> — {TONES.find((t) => t[0] === tone)![2]}
        </p>
      )}
      <div className="csl-stage">
        {v === 'a4' &&
          SEASONS.map((se) => (
            <figure key={se} className="csl-fig">
              <figcaption>
                <b>{META[se].label}</b>
              </figcaption>
              <div className={`csl-frame${tod === 'night' ? ' is-night' : ''}`}>
                <SianA {...ctx} season={se} tone={tone} />
              </div>
            </figure>
          ))}
        {v !== 'a4' && list.map((s) => (
          <figure key={s.key} className="csl-fig">
            <figcaption>
              <b>{s.name}</b>
              <span className="csl-bench">참고: {s.bench}</span>
              <span className="csl-note">{s.note}</span>
            </figcaption>
            <div className={`csl-frame${ctx.pc ? ' is-pc' : ''}${tod === 'night' ? ' is-night' : ''}`}>
              <s.C {...ctx} />
            </div>
          </figure>
        ))}
      </div>
    </div>
  )
}
