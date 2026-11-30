/**
 * /dev/reading-summary — /bible "성경 읽기 현황" 카드 개편 시안(2026-11-30).
 * 1차(책꽂이·오솔길 창·한 줄 띠) → 2차(B 변형) → 3차(글로 말하기) 모두 "밋밋·개성 없음".
 * 4차: 참빛 고유 재료 = 말씀 퍼즐 그림 10장(천지창조→부활). "읽은 만큼 그림이 살아난다".
 * 조각 수는 실제 /puzzles 응답(collected_count/total_pieces)을 그대로 쓸 수 있다 — 여기선 표본.
 * ?v=now(지금) · p1(그림 두루마리) · p2(말씀 갤러리) · p3(다가오는 장면)
 */
import { useState, type CSSProperties } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import ReadingSummaryCard from '../Bible/components/bookSelector/ReadingSummaryCard'
import { puzzleKeys } from '../../hooks/usePuzzles'
import type { Puzzle, PuzzlesPayload } from '../../api/puzzles'
import { useSearchParams } from 'react-router-dom'
import { BookOpen, MapTrifold, HandsPraying, ChartPieSlice } from '../../components/icons/phosphor'
import BookListRow from '../Bible/components/bookSelector/BookListRow'
import { BOOK_SELECTOR_TEXTS } from '../Bible/components/bookSelector/bookSelectorTexts'
import { PUZZLE_IMAGES } from '../../api/puzzles'
import type { BibleBook } from '../../types/bible'
import '../Bible/BibleStudy.css'
import './readingSummaryRedesign.css'

const BOOKS: [string, number][] = [
  ['창세기', 50], ['출애굽기', 40], ['레위기', 27], ['민수기', 36], ['신명기', 34], ['여호수아', 24],
  ['사사기', 21], ['룻기', 4], ['사무엘상', 31], ['사무엘하', 24], ['열왕기상', 22], ['열왕기하', 25],
  ['역대상', 29], ['역대하', 36], ['에스라', 10], ['느헤미야', 13], ['에스더', 10], ['욥기', 42],
  ['시편', 150], ['잠언', 31], ['전도서', 12], ['아가', 8], ['이사야', 66], ['예레미야', 52],
  ['예레미야애가', 5], ['에스겔', 48], ['다니엘', 12], ['호세아', 14], ['요엘', 3], ['아모스', 9],
  ['오바댜', 1], ['요나', 4], ['미가', 7], ['나훔', 3], ['하박국', 3], ['스바냐', 3], ['학개', 2],
  ['스가랴', 14], ['말라기', 4], ['마태복음', 28], ['마가복음', 16], ['누가복음', 24], ['요한복음', 21],
  ['사도행전', 28], ['로마서', 16], ['고린도전서', 16], ['고린도후서', 13], ['갈라디아서', 6],
  ['에베소서', 6], ['빌립보서', 4], ['골로새서', 4], ['데살로니가전서', 5], ['데살로니가후서', 3],
  ['디모데전서', 6], ['디모데후서', 4], ['디도서', 3], ['빌레몬서', 1], ['히브리서', 13], ['야고보서', 5],
  ['베드로전서', 5], ['베드로후서', 3], ['요한일서', 5], ['요한이서', 1], ['요한삼서', 1], ['유다서', 1],
  ['요한계시록', 22],
]

// 표본 — 스크린샷 수치(101장 · 구약 7 · 신약 13)에 맞춘 읽기 기록. 지금 마가복음 7장 차례
const READ: Record<number, number> = { 1: 50, 2: 15, 19: 2, 40: 13, 41: 6, 42: 9, 43: 6 }
const CURRENT = 41
const RESUME_CH = 7

const books: BibleBook[] = BOOKS.map(([name, ch], i) => ({
  id: i + 1,
  book_number: i + 1,
  book_name_ko: name,
  book_name_en: name,
  testament: i < 39 ? 'OLD' : 'NEW',
  chapter_count: ch,
}))
const TOTAL = books.reduce((s, b) => s + b.chapter_count, 0)
const READ_ALL = Object.values(READ).reduce((s, n) => s + n, 0)
const RATE = Math.round((READ_ALL / TOTAL) * 100)
const LEFT = TOTAL - READ_ALL
const currentName = BOOKS[CURRENT - 1][0]

/* 말씀 그림 10장 — 성경 순서. got = 모은 조각(표본), 조각은 3×3=9 로 그린다 */
type Scene = { key: string; title: string; where: string; got: number }
const SCENES: Scene[] = [
  { key: 'creation', title: '천지창조', where: '창세기 1장', got: 9 },
  { key: 'noah', title: '노아의 방주', where: '창세기 6~9장', got: 9 },
  { key: 'abraham', title: '아브라함의 믿음', where: '창세기 22장', got: 7 },
  { key: 'red_sea', title: '홍해를 건너다', where: '출애굽기 14장', got: 5 },
  { key: 'david', title: '다윗과 골리앗', where: '사무엘상 17장', got: 0 },
  { key: 'daniel', title: '사자 굴의 다니엘', where: '다니엘 6장', got: 0 },
  { key: 'nativity', title: '예수님 나심', where: '마태·누가복음', got: 6 },
  { key: 'five_loaves', title: '오병이어', where: '마가복음 6장', got: 8 },
  { key: 'cross', title: '십자가', where: '마가복음 15장', got: 1 },
  { key: 'resurrection', title: '부활의 아침', where: '마가복음 16장', got: 0 },
]
const PIECES = 9
const DONE = SCENES.filter(s => s.got >= PIECES).length
const GOT_ALL = SCENES.reduce((s, x) => s + x.got, 0)
const img = (key: string) => PUZZLE_IMAGES[key]
const sceneOf = (key: string) => SCENES.find(s => s.key === key)!

/** 그림 위 3×3 조각 가림막 — 모은 조각은 맑게, 못 모은 조각은 흐린 종이빛. 모은 조각이 하나씩 피어난다 */
const Veil = ({ got, order = 'reading' }: { got: number; order?: 'reading' }) => {
  // 조각이 열리는 순서 — 가운데부터 퍼지면 그림의 주인공이 먼저 보인다
  const OPEN = order === 'reading' ? [4, 1, 3, 5, 7, 0, 2, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8]
  const open = new Set(OPEN.slice(0, got))
  return (
    <span className="pz-veil" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, i) => (
        <span
          key={i}
          className={`pz-veil__cell${open.has(i) ? ' is-open' : ''}`}
          style={{ '--d': `${OPEN.indexOf(i) * 70}ms` } as CSSProperties}
        />
      ))}
    </span>
  )
}

const Tile = ({ s, size, current }: { s: Scene; size?: 'sm' | 'md'; current?: boolean }) => (
  <span
    className={`pz-tile pz-tile--${size ?? 'md'}${s.got >= PIECES ? ' is-done' : ''}${current ? ' is-current' : ''}`}
    style={{ backgroundImage: `url(${img(s.key)})` }}
    title={`${s.title} · ${s.got}/${PIECES}조각`}
  >
    {s.got < PIECES && <Veil got={s.got} />}
  </span>
)

const MapLink = ({ light }: { light?: boolean }) => (
  <button type="button" className={`pz-map${light ? ' pz-map--light' : ''}`}>
    <MapTrifold size="1.05em" weight="duotone" color="currentColor" aria-hidden="true" />
    지도
  </button>
)

/* ─────────── 지금(비교용, 실제 클래스) ─────────── */
function NowCard() {
  return (
    <section className="reading-summary" data-scene="day">
      <div className="reading-summary__head">
        <div className="reading-summary__heading">
          <span className="reading-summary__badge" aria-hidden="true">
            <BookOpen size="1em" weight="duotone" color="currentColor" />
          </span>
          <span className="reading-summary__heading-text">
            <span className="reading-summary__title">성경 읽기 현황</span>
            <span className="reading-summary__subtitle">말씀을 읽으며 믿음이 자라가요</span>
          </span>
        </div>
        <div className="reading-summary__views">
          <button type="button" className="reading-summary__view active">
            <ChartPieSlice size="1em" weight="duotone" color="currentColor" aria-hidden="true" />
            진행률
          </button>
          <button type="button" className="reading-summary__view">
            <MapTrifold size="1em" weight="duotone" color="currentColor" aria-hidden="true" />
            지도
          </button>
        </div>
      </div>
      <div className="reading-hero">
        <div className="reading-hero__top">
          <div className="reading-hero__stat">
            <span className="reading-hero__label">2독 진행률</span>
            <span className="reading-hero__value">
              {RATE}
              <small>%</small>
            </span>
            <p className="reading-hero__cheer">
              좋은 시작이에요, 한 장씩{' '}
              <span className="reading-hero__cheer-tail">
                이어가요
                <HandsPraying size="1em" weight="duotone" color="currentColor" aria-hidden="true" />
              </span>
            </p>
          </div>
        </div>
        <div className="reading-hero__gauge">
          <div className="reading-hero__meta">
            <span className="reading-hero__read">
              {READ_ALL} / {TOTAL.toLocaleString()}장
            </span>
            <span className="reading-hero__left">남은 {LEFT.toLocaleString()}장</span>
          </div>
          <span className="reading-hero__track" aria-hidden="true">
            <span className="reading-hero__seg" style={{ flex: '929 1 0' }}>
              <span className="reading-hero__fill" style={{ width: '7%' }} />
            </span>
            <span className="reading-hero__seg" style={{ flex: '260 1 0' }}>
              <span className="reading-hero__fill" style={{ width: '13%' }} />
            </span>
          </span>
        </div>
      </div>
    </section>
  )
}

/* ─────────── P1. 그림 두루마리 ───────────
   위: 지금 걷는 책의 장면을 크게(마가복음 → 오병이어 들판). 그림 위 글은 아래 그늘 띠에만.
   아래: 천지창조→부활 10장면 필름 — 읽은 만큼 조각이 맑아진다. 지금 장면에 브랜드 링 */
function Scroll() {
  const hero = sceneOf('five_loaves')
  return (
    <section className="pz pz--scroll" aria-label="성경 읽기 현황">
      <div className="pz-hero" style={{ backgroundImage: `url(${img(hero.key)})` }}>
        <div className="pz-hero__shade" />
        <div className="pz-hero__top">
          <span className="pz-chip">2독째 · {currentName}을 걷는 중</span>
          <MapLink light />
        </div>
        <div className="pz-hero__text">
          <p className="pz-hero__kicker">{hero.where}</p>
          <h2 className="pz-hero__title">오병이어 들판을 지나왔어요</h2>
        </div>
        <div className="pz-hero__pct">
          {RATE}
          <small>%</small>
        </div>
      </div>
      <div className="pz-film">
        {SCENES.map(s => (
          <Tile key={s.key} s={s} size="sm" current={s.key === hero.key} />
        ))}
      </div>
      <div className="pz-foot">
        <span>
          말씀 그림 <b>{DONE}/10</b> 완성 · 조각 {GOT_ALL}/{SCENES.length * PIECES}
        </span>
        <span>
          <b>{READ_ALL}</b> / {TOTAL.toLocaleString()}장
        </span>
      </div>
    </section>
  )
}

/* ─────────── P2. 말씀 갤러리 ───────────
   10장면을 5×2 액자 벽으로 — 완성한 그림은 금빛 액자, 지금 모으는 그림엔 "지금" 꼬리표.
   못 만난 그림은 흐린 종이 아래 숨어 "어디를 읽으면 만나는지"만 적혀 있다 */
function Gallery() {
  return (
    <section className="pz pz--gallery" aria-label="성경 읽기 현황">
      <header className="pz-gal-head">
        <div>
          <p className="pz-eyebrow">2독째 · 말씀 갤러리</p>
          <h2 className="pz-gal-title">읽은 만큼 그림이 살아나요</h2>
        </div>
        <div className="pz-gal-stat">
          <span className="pz-big">
            {RATE}
            <small>%</small>
          </span>
          <span className="pz-gal-sub">
            {READ_ALL} / {TOTAL.toLocaleString()}장
          </span>
        </div>
      </header>
      <ol className="pz-wall">
        {SCENES.map(s => (
          <li key={s.key} className="pz-frame">
            <Tile s={s} current={s.key === 'five_loaves'} />
            {s.key === 'five_loaves' && <span className="pz-now">지금</span>}
            <span className="pz-frame__title">{s.title}</span>
            <span className="pz-frame__sub">{s.got >= PIECES ? '완성' : s.got === 0 ? s.where : `${s.got}/${PIECES}조각`}</span>
          </li>
        ))}
      </ol>
      <div className="pz-foot">
        <span>
          완성한 그림 <b>{DONE}점</b> · 남은 {LEFT.toLocaleString()}장
        </span>
        <MapLink />
      </div>
    </section>
  )
}

/* ─────────── P3. 다가오는 장면 ───────────
   지금 자리에서 가장 가까운 다음 장면을 크게, 아직 흐린 채로 — "조금만 더 가면 이 그림이 열린다".
   마가복음 7장 → 15장 십자가까지 9장. 아래엔 지나온 장면 필름 */
function Upcoming() {
  const next = sceneOf('cross')
  const steps = 15 - RESUME_CH + 1
  return (
    <section className="pz pz--upcoming" aria-label="성경 읽기 현황">
      <div className="pz-up">
        <div className="pz-up__art">
          <Tile s={next} />
          <span className="pz-up__count">
            {next.got}/{PIECES}
          </span>
        </div>
        <div className="pz-up__body">
          <p className="pz-eyebrow">다가오는 장면</p>
          <h2 className="pz-up__title">{next.title}</h2>
          <p className="pz-up__line">
            {currentName} 15장까지 <b>{steps}장</b> 남았어요.
            <br />한 장 읽을 때마다 그림이 한 조각씩 열려요.
          </p>
          <div className="pz-steps" aria-label={`${currentName} ${RESUME_CH}장부터 15장까지`}>
            {Array.from({ length: steps }, (_, i) => (
              <span key={i} className={`pz-step${i === 0 ? ' is-here' : ''}${i === steps - 1 ? ' is-goal' : ''}`}>
                {i === 0 ? RESUME_CH : i === steps - 1 ? 15 : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="pz-film pz-film--tight">
        {SCENES.map(s => (
          <Tile key={s.key} s={s} size="sm" current={s.key === next.key} />
        ))}
      </div>
      <div className="pz-foot">
        <span>
          2독 <b>{RATE}%</b> · {READ_ALL} / {TOTAL.toLocaleString()}장
        </span>
        <MapLink />
      </div>
    </section>
  )
}

/* ─────────── 실제 카드 — 진짜 ReadingSummaryCard 에 표본 진행률 + 퍼즐 캐시 ─────────── */
const PUZZLE_ORDER = [4, 1, 3, 5, 7, 0, 2, 6, 8]
const samplePuzzles = (): Puzzle[] =>
  SCENES.map(s => {
    const open = new Set(PUZZLE_ORDER.slice(0, s.got))
    const pieces = Array.from({ length: PIECES }, (_, i) => ({
      index: i,
      book: 0,
      book_name: '',
      chapter: 0,
      label: '',
      read_verses: 0,
      total_verses: 1,
      collected: open.has(i),
    }))
    // 오병이어의 한 조각은 마가복음 6장(지나온 장면), 십자가의 한 조각은 마가복음 15장
    if (s.key === 'five_loaves') Object.assign(pieces[3], { book: 41, book_name: '마가복음', chapter: 6, label: '목자 없는 양 같은 무리' })
    if (s.key === 'cross') Object.assign(pieces[2], { book: 41, book_name: '마가복음', chapter: 15, label: '십자가의 길' })
    const titles: Record<string, string> = {
      creation: '천지를 지으시다', noah: '무지개 언약', abraham: '여호와 이레', red_sea: '홍해를 건너다',
      david: '다윗과 골리앗', daniel: '사자 굴의 다니엘', nativity: '구주가 나셨다', five_loaves: '오병이어',
      cross: '다 이루었다', resurrection: '빈 무덤의 아침',
    }
    return {
      key: s.key, title: titles[s.key], subtitle: '', title_key: '', verse: { book: 1, chapter: 1, verse: 1, book_name: '', text: null },
      pieces, collected_count: s.got, total_pieces: PIECES, ready: s.got >= PIECES, completed: false, completed_at: null, best_seconds: null,
    }
  })
const tp = (read: number, total: number) => ({ read_chapters: read, total_chapters: total, read_verses: 0, total_verses: 0, progress_rate: 0 })
const SAMPLE_PROGRESS = {
  overall: tp(READ_ALL, TOTAL),
  old_testament: tp(67, 929),
  new_testament: tp(34, 260),
  books: [],
  cycle: { current_cycle: 2, current_completed: false, completed_count: 1 },
} as never

function RealCard({ lang }: { lang: 'ko' | 'en' }) {
  const qc = useQueryClient()
  // 첫 렌더 전에 퍼즐 캐시를 채운다(로그인 없이 확인) — staleTime 안이라 다시 받지 않는다
  useState(() => qc.setQueryData<PuzzlesPayload>(puzzleKeys.list(), { puzzles: samplePuzzles(), newly_collected: [] }))
  return (
    <ReadingSummaryCard
      books={books}
      infoMap={new Map()}
      progress={SAMPLE_PROGRESS}
      progressPending={false}
      currentBookNumber={CURRENT}
      onMapSelect={() => {}}
      language={lang}
      t={BOOK_SELECTOR_TEXTS[lang]}
    />
  )
}

const VARIANTS = [
  { id: 'real', name: '실제 카드(적용)', desc: '진짜 ReadingSummaryCard + 표본 데이터' },
  { id: 'now', name: '지금', desc: '비교용 — 운영 화면 그대로' },
  { id: 'p1', name: 'P1. 그림 두루마리', desc: '지금 걷는 장면을 크게 + 10장면 필름' },
  { id: 'p2', name: 'P2. 말씀 갤러리', desc: '10점 액자 벽, 읽은 만큼 그림이 살아남' },
  { id: 'p3', name: 'P3. 다가오는 장면', desc: '다음 그림이 흐리게 기다림 — "9장 남았어요"' },
] as const

export default function ReadingSummaryRedesign() {
  const [params, setParams] = useSearchParams()
  const v = params.get('v') ?? 'p1'
  const t = BOOK_SELECTOR_TEXTS.ko
  const listBooks = books.filter(b => b.book_number >= 40 && b.book_number <= 46)

  return (
    <div className="rsx-page">
      <nav className="rsx-switch">
        {VARIANTS.map(x => (
          <button key={x.id} type="button" className={v === x.id ? 'is-on' : ''} onClick={() => setParams({ v: x.id })}>
            <b>{x.name}</b>
            <span>{x.desc}</span>
          </button>
        ))}
      </nav>

      <div className="rsx-column">
        <div className="rsx-ghost">
          이어 읽기 카드 자리 · {currentName} {RESUME_CH}장
        </div>

        {/* key 로 바꿀 때마다 조각 피어나는 연출을 다시 본다 */}
        <div key={v}>
          {v === 'real' && <RealCard lang={params.get('lang') === 'en' ? 'en' : 'ko'} />}
          {v === 'now' && <NowCard />}
          {v === 'p1' && <Scroll />}
          {v === 'p2' && <Gallery />}
          {v === 'p3' && <Upcoming />}
        </div>

        <div className="bible-books-section">
          <h2 className="section-title" style={{ margin: '0.5rem 0 0.75rem' }}>
            {t.selectBook}
          </h2>
          <div className="books-list">
            {listBooks.map((b, i) => {
              const r = READ[b.book_number] ?? 0
              return (
                <BookListRow
                  key={b.book_number}
                  book={b}
                  index={i}
                  info={{
                    readChapters: r,
                    totalChapters: b.chapter_count,
                    rate: (r / b.chapter_count) * 100,
                    readVerses: 0,
                    totalVerses: 0,
                  }}
                  resume={b.book_number === CURRENT ? ({ chapter: RESUME_CH } as never) : undefined}
                  isCurrent={b.book_number === CURRENT}
                  isNext={false}
                  language="ko"
                  t={t}
                  onSelect={() => {}}
                  peek={{}}
                />
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
