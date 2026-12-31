import { useState, type MouseEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../../../contexts/LanguageContext'
import { useTheme } from '../../../contexts/ThemeContext'
import { useBibleChapterInfinite } from '../../../hooks/useBible'
import { useSituationCategories, useSituationVerses } from '../../../hooks/useSituation'
import type { SituationCategory } from '../../../types/situation'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import { getGuestLastRead, type GuestLastRead } from '../../../utils/guestLastRead'
import { preloadRoute } from '../../../utils/routePreload'
import pathPcLight from '../../../assets/landing-beta/path-pc-light.webp'
import pathPcDark from '../../../assets/landing-beta/path-pc-dark.webp'
import pathMobileLight from '../../../assets/landing-beta/path-m-light.webp'
import pathMobileDark from '../../../assets/landing-beta/path-m-dark.webp'
import storyArt from '../../Bible/Story/img/thumb/creation.webp'
import radioArt from '../../Bible/Story/img/thumb/lost.webp'
import atlasArt from '../../Bible/Story/img/thumb/exodus.webp'
import cardArt from '../../../assets/situation-moods/thankful-light-sm.webp'
import parableArt from '../../../assets/parables/good-samaritan-light-sm.webp'
import bibleArt from '../../Bible/Story/img/thumb/sermon.webp'
import { Reveal } from '../components/shared'
import '../Landing.css'
import './BetaLanding.css'

// 베타(config/site.mjs) 동안 비로그인 방문자가 만나는 첫 화면 — 교회 소개 대신 "성경이 처음인 사람"에게 말을 건다.
// 원래 랜딩(../Landing.tsx)은 그대로 있고, 어느 쪽을 그릴지는 routes/HomeGate.tsx 가 고른다.
// '문장으로 읽는 화면'(2026-12-31): 말씀이 제목이고, 메뉴도 가입도 문장 속 파란 단어다. 큰 글씨는 고운바탕,
// 버튼·작은 안내는 Pretendard — 카드와 알약 버튼을 늘어놓지 않는다.
ensureFontFamily('gowunBatang')

// 처음 온 사람은 돌아온 아들 이야기(누가복음 15:11~)에서 시작한다. 제목은 그 이야기의 20절 한 대목 —
// 고정 문구라 본문을 기다리지 않고 바로 뜬다(영어는 퍼블릭 도메인 WEB)
const FIRST_READ_PATH = '/bible/42/15'
const FIRST_READ_VERSE = 11
const FIRST_LINE = {
  ko: '아직도 거리가 먼데 아버지가 그를 보고 측은히 여겨 달려가',
  en: 'While he was still far off, his father saw him',
}

const MOOD_COUNT = 6

type Door = { path: string; art: string; ko: [string, string, string]; en: [string, string, string] }
// [앞말, 누르는 단어, 뒷말]
const DOORS: Door[] = [
  { path: '/bible', art: bibleArt, ko: ['성경은 ', '읽어', '도 좋고,'], en: ['You can ', 'read', ' the Bible,'] },
  { path: '/bible/story', art: storyArt, ko: ['', '이야기', '로 만나도 좋고,'], en: ['meet it in ', 'stories', ','] },
  { path: '/bible/radio', art: radioArt, ko: ['', '라디오', '로 들어도 좋아요.'], en: ['or hear it on the ', 'radio', '.'] },
  { path: '/bible/atlas', art: atlasArt, ko: ['', '지도', '를 따라 걷다가'], en: ['Walk along the ', 'map', ','] },
  { path: '/bible/parables', art: parableArt, ko: ['', '비유', '에 머물렀다가'], en: ['linger on a ', 'parable', ','] },
  { path: '/bible/photo-verse', art: cardArt, ko: ['', '말씀 카드', '로 간직해 보세요.'], en: ['and keep a ', 'verse card', '.'] },
]

const warm = (path: string) => ({
  onPointerEnter: () => void preloadRoute(path),
  onPointerDown: () => void preloadRoute(path),
})

/** 앱 안 이동 링크 — 새 탭으로 열기(⌘·Ctrl·Shift)는 브라우저에 맡긴다 */
const GoLink = ({ path, className, children }: { path: string; className: string; children: ReactNode }) => {
  const navigate = useNavigate()
  const onClick = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    navigate(path)
  }
  return (
    <a href={path} className={className} onClick={onClick} {...warm(path)}>
      {children}
    </a>
  )
}

/** 절 길이는 스무 자에서 백 자 넘게까지 제각각 — 자르지 않고 글자 크기로 맞춘다 */
const lineSize = (text: string): 'xl' | 'l' | 'm' | 's' =>
  text.length <= 36 ? 'xl' : text.length <= 60 ? 'l' : text.length <= 100 ? 'm' : 's'

const HeroCopy = ({ line, note, action, readPath, to, ko }: { line: string; note: string; action: string; readPath: string; to: string; ko: boolean }) => {
  const navigate = useNavigate()
  return (
    <div className="bl-hero__copy">
      <h1 className="bl-hero__title" data-size={lineSize(line)} aria-busy={!line}>{line}</h1>
      <p className="bl-hero__note">{note}</p>
      <div className="bl-hero__actions">
        <button type="button" className="bl-btn" onClick={() => navigate(to)} {...warm(readPath)}>{action}</button>
        <GoLink path="/bible/story" className="bl-link">{ko ? '쉬운 이야기로 읽기' : 'Read it as a story'}</GoLink>
      </div>
    </div>
  )
}

const FirstVisitCopy = ({ ko }: { ko: boolean }) => (
  <HeroCopy
    ko={ko}
    line={ko ? FIRST_LINE.ko : FIRST_LINE.en}
    note={ko ? '누가복음 15장, 돌아온 아들 이야기' : 'Luke 15, the son who came home'}
    action={ko ? '이 이야기 읽기' : 'Read this story'}
    readPath={FIRST_READ_PATH}
    to={`${FIRST_READ_PATH}?verse=${FIRST_READ_VERSE}`}
  />
)

/** 다시 온 사람 — 지난번에 펼친 장의 첫 절이 제목. 읽기 화면과 같은 쿼리라 이어 읽기를 누르면 본문이 이미 와 있다 */
const ReturningCopy = ({ last, ko }: { last: GuestLastRead; ko: boolean }) => {
  const { data, isError } = useBibleChapterInfinite(last.book, last.chapter)
  const page = data?.pages[0]
  const verse = page?.verses.find((v) => !v.merged_into)
  const unit = last.book === 19 ? '편' : '장'
  const note = page
    ? ko ? `${page.book_name_ko} ${last.chapter}${unit}, 지난번에 읽던 곳` : `${page.book_name_en} ${last.chapter}, where you left off`
    : ko ? '지난번에 읽던 곳' : 'Where you left off'
  const fallback = isError || (page && !verse) ? (ko ? '읽던 곳부터 이어 볼까요' : 'Pick up where you left off') : ''
  const path = `/bible/${last.book}/${last.chapter}`
  return <HeroCopy ko={ko} line={verse?.text ?? fallback} note={note} action={ko ? '이어서 읽기' : 'Keep reading'} readPath={path} to={path} />
}

const MoodRow = ({ mood, open, onToggle, ko }: { mood: SituationCategory; open: boolean; onToggle: () => void; ko: boolean }) => {
  // 펼친 마음의 말씀만 받는다 — /bible/situation 과 같은 쿼리
  const { data, isError } = useSituationVerses(mood.id, open)
  const verse = data?.verses[0]
  const panelId = `bl-mood-${mood.id}`
  return (
    <div className="bl-mood">
      <h3>
        <button type="button" className="bl-mood__name" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
          {mood.name}
          <span className="bl-mood__sign" aria-hidden="true" />
        </button>
      </h3>
      <div id={panelId} className="bl-mood__panel" data-open={open} inert={!open}>
        <div className="bl-mood__clip">
          <div className="bl-mood__body" aria-busy={open && !data && !isError}>
            {verse && (
              <>
                <p className="bl-mood__verse">{verse.text}</p>
                <p className="bl-mood__ref">{verse.book_name_ko} {verse.chapter}:{verse.verse}</p>
              </>
            )}
            {(verse || isError || data) && (
              <GoLink path={`/bible/situation?c=${mood.id}`} className="bl-link">{ko ? '이 마음에 건네는 말씀 더 보기' : 'More verses for this'}</GoLink>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const Moods = ({ moods, ko }: { moods: SituationCategory[]; ko: boolean }) => {
  const [openId, setOpenId] = useState<number | null>(moods[0].id)
  return (
    <Reveal as="section" className="bl-section">
      <h2 className="bl-label">{ko ? '지금 마음에 가까운 말을 눌러 보세요' : 'Tap the one closest to how you feel'}</h2>
      <div className="bl-moods">
        {moods.map((m) => (
          <MoodRow key={m.id} mood={m} ko={ko} open={openId === m.id} onToggle={() => setOpenId((id) => (id === m.id ? null : m.id))} />
        ))}
      </div>
      <GoLink path="/bible/situation" className="bl-link">{ko ? '다른 마음도 보기' : 'See more'}</GoLink>
    </Reveal>
  )
}

const BetaLanding = () => {
  const { language } = useLanguage()
  const { theme } = useTheme()
  const ko = language === 'ko'
  const dark = theme === 'dark'
  const { data: situations } = useSituationCategories()
  const [last] = useState(getGuestLastRead)
  const moods = (situations ?? []).filter((c) => c.verse_count > 0).slice(0, MOOD_COUNT)

  return (
    <div className="bl page-stage">
      <section className="bl-hero">
        {/* 빛을 따라 걷는 길(시편 119:105) — 1024px 부터 가로 그림, 그 아래는 세로 그림 */}
        <picture key={theme}>
          <source media="(min-width: 1024px)" srcSet={dark ? pathPcDark : pathPcLight} />
          <img src={dark ? pathMobileDark : pathMobileLight} alt="" className="bl-hero__art" fetchPriority="high" />
        </picture>
        {last ? <ReturningCopy last={last} ko={ko} /> : <FirstVisitCopy ko={ko} />}
      </section>

      <div className="bl-wrap">
        {moods.length > 0 && <Moods moods={moods} ko={ko} />}

        <Reveal as="section" className="bl-section">
          <h2 className="bl-say">
            {DOORS.map((d) => {
              const [before, word, after] = ko ? d.ko : d.en
              return (
                <span key={d.path} className="bl-say__line">
                  {before}
                  <GoLink path={d.path} className="bl-word">
                    <img src={d.art} alt="" loading="lazy" className="bl-word__art" />
                    {word}
                  </GoLink>
                  {after}{' '}
                </span>
              )
            })}
          </h2>
        </Reveal>
      </div>

      <section className="bl-join">
        <Reveal className="bl-wrap">
          <h2 className="bl-say bl-say--join">
            <span className="bl-say__line">{ko ? '읽던 곳을 남기려면 ' : 'To keep your place, '}<GoLink path="/register" className="bl-word">{ko ? '가입하기' : 'sign up'}</GoLink>{' '}</span>
            <span className="bl-say__line">{ko ? '이미 함께라면 ' : 'Already with us? '}<GoLink path="/login" className="bl-word">{ko ? '로그인' : 'Log in'}</GoLink>{' '}</span>
            <span className="bl-say__line">{ko ? '먼저 둘러보려면 ' : 'Just looking? See '}<GoLink path="/feed" className="bl-word">{ko ? '기도 나눔' : 'the prayers'}</GoLink></span>
          </h2>
          <p className="bl-join__note">
            {ko ? '가입은 무료이고, 기도제목은 이름을 가리고 올릴 수 있어요.' : 'Signing up is free, and you can share prayer requests anonymously.'}
          </p>
        </Reveal>
      </section>
    </div>
  )
}

export default BetaLanding
