import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BETA } from '../../../config/site.mjs'
import { useLanguage } from '../../../contexts/LanguageContext'
import { useTheme } from '../../../contexts/ThemeContext'
import { useBibleChapterInfinite } from '../../../hooks/useBible'
import { useSituationCategories } from '../../../hooks/useSituation'
import { getGuestLastRead } from '../../../utils/guestLastRead'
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
import { Reveal, SectionHeader } from '../components/shared'
import '../Landing.css'
import './BetaLanding.css'

// 베타(config/site.mjs) 동안 비로그인 방문자가 만나는 첫 화면 — 교회 소개 대신 "성경이 처음인 사람"에게 말을 건다.
// 원래 랜딩(../Landing.tsx)은 그대로 있고, 어느 쪽을 그릴지는 routes/HomeGate.tsx 가 고른다.
// 흐름: 한 문장과 성경 본문 몇 절(바로 이어 읽기) → 지금 마음에 맞는 말씀 → 성경에 들어가는 여섯 길 → 함께 기도 → 가입

// 처음 온 사람에게 펼쳐 둘 본문 — 돌아온 아들(누가복음 15:11~). 다시 온 사람은 읽던 장의 첫머리를 본다
const FIRST_PASSAGE = { book: 42, chapter: 15, verse: 11 }
const PREVIEW_VERSES = 3

const DOORS = [
  { path: '/bible', art: bibleArt, ko: ['성경 읽기', '어려운 낱말은 눌러 뜻을 보고, 눈이 피곤하면 들으면서.'], en: ['Read the Bible', 'Tap a hard word for its meaning, or listen along.'] },
  { path: '/bible/story', art: storyArt, ko: ['처음 만나는 성경', '창조부터 마지막 약속까지, 3분씩 42화 이야기로 읽어요.'], en: ['Bible stories', 'From creation to the last promise, in 42 three-minute episodes.'] },
  { path: '/bible/radio', art: radioArt, ko: ['성경 라디오', '켜 두기만 하세요. 성경 이야기를 한 장면씩 들려드려요.'], en: ['Bible radio', 'Just turn it on and listen, one scene at a time.'] },
  { path: '/bible/atlas', art: atlasArt, ko: ['성경 지도여행', '그 일이 어디에서 일어났는지, 지도 위를 따라 걸어요.'], en: ['Bible atlas', 'Follow the stories across the map.'] },
  { path: '/bible/parables', art: parableArt, ko: ['예수님의 비유', '잃어버린 양, 돌아온 아들. 짧지만 오래 남는 이야기들.'], en: ['Parables of Jesus', 'Short stories that stay with you.'] },
  { path: '/bible/photo-verse', art: cardArt, ko: ['말씀 카드', '마음에 든 한 구절을 사진 카드로 만들어 간직해요.'], en: ['Verse cards', 'Keep a verse you love as a picture.'] },
]

const warm = (path: string) => ({
  onPointerEnter: () => void preloadRoute(path),
  onPointerDown: () => void preloadRoute(path),
})

const BetaLanding = () => {
  const navigate = useNavigate()
  const { language } = useLanguage()
  const { theme } = useTheme()
  const ko = language === 'ko'
  const { data: situations } = useSituationCategories()
  const [last] = useState(getGuestLastRead)
  const passage = last ? { ...last, verse: 1 } : FIRST_PASSAGE
  // 읽기 화면과 같은 쿼리라, 이어 읽기를 누르면 본문이 이미 와 있다
  const { data: chapterData, isError } = useBibleChapterInfinite(passage.book, passage.chapter)
  const firstPage = chapterData?.pages[0]
  const verses = (firstPage?.verses ?? []).filter((v) => !v.merged_into && v.verse >= passage.verse).slice(0, PREVIEW_VERSES)
  const bookName = firstPage ? (ko ? firstPage.book_name_ko : firstPage.book_name_en) : ''
  const place = bookName ? (ko ? `${bookName} ${passage.chapter}${passage.book === 19 ? '편' : '장'}` : `${bookName} ${passage.chapter}`) : ''
  const readPath = `/bible/${passage.book}/${passage.chapter}`
  const openPassage = () => navigate(last ? readPath : `${readPath}?verse=${passage.verse}`)
  const readLabel = last
    ? ko ? `${place} 이어 읽기`.trim() : `Continue ${place}`.trim()
    : ko ? '이어서 읽기' : 'Keep reading'

  return (
    <div className="bg-background-light dark:bg-background-dark min-h-screen page-stage">
      <section className="bl-hero">
        {/* 빛을 따라 걷는 길(시편 119:105) — 1024px 부터 가로 그림, 그 아래는 세로 그림 */}
        <picture key={theme}>
          <source media="(min-width: 1024px)" srcSet={theme === 'dark' ? pathPcDark : pathPcLight} />
          <img src={theme === 'dark' ? pathMobileDark : pathMobileLight} alt="" className="bl-hero__art" fetchPriority="high" />
        </picture>
        <div className="bl-hero__copy">
          <p className="bl-hero__kicker">{ko ? `${BETA.name} 베타` : `${BETA.nameEn} beta`}</p>
          <h1 className="bl-hero__title">
            {last ? (ko ? '다시 오셨네요' : 'Welcome back') : ko ? '성경이 처음이어도\n괜찮아요' : 'New to the Bible?\nStart right here'}
          </h1>
          <p className="bl-hero__body">
            {last
              ? ko ? '지난번에 펼친 곳이에요.' : 'This is where you left off.'
              : ko ? '아버지를 떠났다가 돌아온 아들 이야기예요.\n여기서부터 읽어 보세요.' : 'The story of a son who left home and came back.\nStart reading here.'}
          </p>
          {!isError && (
            <div className="bl-passage" aria-busy={!firstPage}>
              {place && <p className="bl-passage__ref">{place}</p>}
              {verses.map((v) => (
                <p key={v.id} className="bl-passage__verse">
                  <sup>{v.verse_label ?? v.verse}</sup>
                  {v.text}
                </p>
              ))}
            </div>
          )}
          <div className="bl-hero__actions">
            <button type="button" className="bl-btn bl-btn--main" onClick={openPassage} {...warm(readPath)}>
              {readLabel}
            </button>
            <button type="button" className="bl-btn" onClick={() => navigate('/bible/story')} {...warm('/bible/story')}>
              {ko ? '쉬운 이야기로 읽기' : 'Read it as a story'}
            </button>
          </div>
          <p className="bl-hero__note">{ko ? '가입하지 않아도 읽고 들을 수 있어요' : 'No sign-up needed to read or listen'}</p>
        </div>
      </section>

      <div className="max-w-[1040px] mx-auto px-5 pb-20">
        {situations && situations.length > 0 && (
          <Reveal as="section" className="mt-14">
            <SectionHeader title={ko ? '지금 마음이 어떠세요?' : 'How are you today?'} />
            <div className="flex flex-wrap gap-2">
              {situations.slice(0, 12).map((c) => (
                <button key={c.id} type="button" className="bl-chip" onClick={() => navigate(`/bible/situation?c=${c.id}`)} {...warm('/bible/situation')}>
                  {c.name}
                </button>
              ))}
            </div>
            <p className="mt-3 text-[14px] text-ink-muted">{ko ? '하나 고르면 그 마음에 건네는 말씀을 보여드려요.' : 'Pick one and we will find a verse for it.'}</p>
          </Reveal>
        )}

        <section className="mt-16">
          <Reveal><SectionHeader title={ko ? '성경으로 들어가는 여섯 길' : 'Six ways into the Bible'} /></Reveal>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DOORS.map((d, i) => {
              const [title, body] = ko ? d.ko : d.en
              return (
                <Reveal key={d.path} className="h-full" delay={(i % 3) * 60}>
                  <a href={d.path} className="bl-door" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); navigate(d.path) }} {...warm(d.path)}>
                    <img src={d.art} alt="" loading="lazy" className="bl-door__art" />
                    <span className="bl-door__copy">
                      <span className="bl-door__title">{title}</span>
                      <span className="bl-door__body">{body}</span>
                    </span>
                  </a>
                </Reveal>
              )
            })}
          </div>
        </section>

        <Reveal as="section" className="mt-16">
          <div className="bl-join">
            <h2 className="bl-join__title">{ko ? '혼자 읽다가, 함께 기도하고 싶어지면' : 'When you want company'}</h2>
            <p className="bl-join__body">
              {ko
                ? '가입하면 읽은 곳이 이어지고, 기도제목을 나누며 서로 기도할 수 있어요. 이름을 가리고 올려도 됩니다.'
                : 'Sign up to keep your place, share prayer requests and pray for each other. You can post anonymously.'}
            </p>
            <div className="bl-hero__actions">
              <button type="button" className="bl-btn bl-btn--main" onClick={() => navigate('/register')} {...warm('/register')}>{ko ? '무료로 가입하기' : 'Sign up free'}</button>
              <button type="button" className="bl-btn" onClick={() => navigate('/login')} {...warm('/login')}>{ko ? '로그인' : 'Log in'}</button>
              <button type="button" className="bl-btn" onClick={() => navigate('/feed')} {...warm('/feed')}>{ko ? '기도 나눔 먼저 보기' : 'See the prayer feed'}</button>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  )
}

export default BetaLanding
