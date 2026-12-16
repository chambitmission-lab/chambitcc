import { Suspense, lazy, useCallback, useEffect, useMemo, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ALL_EPISODES,
  SPECIALS,
  STORY_ACTS,
  TOTAL_EPISODES,
  nextUnread,
  nextUnreadIn,
  type SpecialKey,
} from './data'
import type { StoryEpisodeToc } from './storyTypes'
import { useStoryProgress } from './storyProgress'
import { StoryGlyph } from './StoryIcons'
import { warmEpisode, warmEpisodeShell } from './storyWarm'
import { useVerseScroll } from '../hooks/useVerseScroll'
import { useTheme } from '../../../contexts/ThemeContext'
import { preloadBudget, scheduleAfterFirstScreen } from '../../../utils/idlePreload'
import './Story.css'

// 완주 상영회·벽화 — 42화를 다 읽은 사람만 보는 화면이라 지도 청크에 싣지 않는다(코드+CSS 약 9KB).
// 마지막 화에 닿으면(아래 유휴 예열) 미리 받아 두어 완주 순간엔 바로 뜬다
const StoryFinale = lazy(() => import('./StoryFinale'))
const warmFinale = () => void import('./StoryFinale').catch(() => undefined)

// 화 번호(1~42) — 맵의 카드 격자와 레일에서 순서를 보여 준다
const EPISODE_NO = new Map(ALL_EPISODES.map((e, i) => [e.id, i + 1]))

// 특별편마다 다른 안내 문구 — 묶음 데이터(목차)는 data/index.ts SPECIALS, 화면 말은 여기
const SPECIAL_COPY: Record<
  SpecialKey,
  {
    ctaTitle: (total: number) => string
    ctaIdle: string
    intro: ReactNode
    nodeMeta: (ep: StoryEpisodeToc) => string | undefined
  }
> = {
  promise: {
    ctaTitle: total => `구약에 숨은 메시아의 신호 ${total}편`,
    ctaIdle: '창세기 3장부터 말라기까지, 약속이 이루어진 자리를 따라가요',
    intro: (
      <>
        <p>
          구약에는 오실 메시아를 가리키는 신호가 곳곳에 놓여 있습니다. 한 편마다{' '}
          <b>구약의 약속</b>과 그것이 이루어진 <b>신약의 성취</b>를 나란히 보여 드려요.
          신약 성경이 직접 이어 준 말씀만 골랐습니다.
        </p>
        <div className="story-special-intro__legend">
          <span>
            <span className="material-icons-round">record_voice_over</span>
            <b>예언</b> 말씀으로 미리 하신 약속
          </span>
          <span>
            <span className="material-icons-round">auto_awesome</span>
            <b>예표</b> 사건·제도가 미리 보여 준 그림
          </span>
        </div>
      </>
    ),
    nodeMeta: ep => (ep.promiseKind ? (ep.promiseKind === 'prophecy' ? '예언' : '예표') : undefined),
  },
  paul: {
    ctaTitle: total => `박해자에서 사도로, 바울의 생애 ${total}편`,
    ctaIdle: '스데반의 돌무더기부터 마지막 편지까지, 열세 편지가 쓰인 자리를 따라가요',
    intro: (
      <>
        <p>
          사도행전의 길과 바울의 열세 편지를 한 사람의 생애로 이어 읽어요. 한 편마다 그 시기에 쓴{' '}
          <b>편지</b>와 지도 위의 <b>여정</b>을 함께 보여 드려요.
        </p>
        <div className="story-special-intro__legend">
          <span>
            <span className="material-icons-round">mail</span>
            <b>편지</b> 그 무렵 쓴 서신으로 바로 가기
          </span>
          <span>
            <span className="material-icons-round">info</span>
            연도는 대략이에요. 성경에 없는 이야기는 따로 밝혀 두었어요
          </span>
        </div>
      </>
    ),
    nodeMeta: ep => ep.period || undefined,
  },
}

/**
 * 처음 만나는 성경 — 여정 맵.
 * 성경 전체를 10막 42화의 연속극처럼 훑는 스토리 모드의 목차 화면.
 * 진행 상태는 계정에 저장(비로그인은 기기 로컬), 순서는 권장일 뿐 잠금은 없다.
 */
const StoryMap = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const { theme } = useTheme()
  const { readIds, ready } = useStoryProgress()

  // 화 카드·이어 읽기 버튼 — 마우스가 올라오면 청크·본문만, 손가락이 닿으면 절·그림까지 미리 받는다
  const warmOn = (id: string) => ({
    onPointerEnter: () => warmEpisodeShell(queryClient, id),
    onPointerDown: () => warmEpisode(queryClient, id, theme),
  })

  // 특별편 화에서 지도로 돌아오면 특별편 구역으로 바로 — HashRouter 라 #앵커 대신 state 로 받는다
  // 브라우저 smooth scrollIntoView 는 모바일에서 소리 없이 실패한다(특별편 카드를 눌러도 안 내려가던 원인).
  // /bible 절 스크롤과 같은 rAF 엔진으로 실제 스크롤러를 직접 움직이고, 고정 헤더 아래(112px)에 맞춘다
  const { scrollVerseIntoView } = useVerseScroll()
  const scrollToSection = useCallback(
    (id: string) => {
      const el = document.getElementById(id)
      if (el) scrollVerseIntoView(el, 'start')
    },
    [scrollVerseIntoView]
  )

  const scrollTo = (location.state as { scrollTo?: string } | null)?.scrollTo
  useEffect(() => {
    if (!scrollTo) return
    const raf = requestAnimationFrame(() => scrollToSection(scrollTo))
    return () => cancelAnimationFrame(raf)
  }, [scrollTo, scrollToSection])

  // 특별편 묶음마다 읽은 수·이어 읽을 화
  const specials = useMemo(
    () =>
      SPECIALS.map(sp => ({
        ...sp,
        copy: SPECIAL_COPY[sp.key],
        read: sp.act.episodes.filter(e => readIds.has(e.id)).length,
        total: sp.act.episodes.length,
        next: nextUnreadIn(sp.act, readIds),
      })),
    [readIds]
  )

  const readCount = useMemo(
    () => STORY_ACTS.reduce((n, a) => n + a.episodes.filter(e => readIds.has(e.id)).length, 0),
    [readIds]
  )
  const next = useMemo(() => nextUnread(readIds), [readIds])
  const started = readCount > 0
  const completed = readCount >= TOTAL_EPISODES
  const pct = Math.round((readCount / TOTAL_EPISODES) * 100)

  // 지도가 그려진 뒤 유휴 시간에 "이어서 읽을" 화를 통째로(청크·본문·절·그림) 받아 둔다 —
  // 지도 방문의 대부분이 그 화로 이어진다. 마지막 화를 앞두면 완주 화면도 같이.
  // 절약 모드·2G 는 건너뛰고, 3G 는 청크·본문만
  const nextId = ready ? next?.id : undefined
  useEffect(() => {
    if (!nextId) return
    return scheduleAfterFirstScreen(() => {
      const budget = preloadBudget()
      if (budget === 'none') return
      if (budget === 'full') warmEpisode(queryClient, nextId, theme)
      else warmEpisodeShell(queryClient, nextId)
      if (readCount >= TOTAL_EPISODES - 1) warmFinale()
    }, { settleMs: 800 })
  }, [nextId, queryClient, theme, readCount])

  // 히어로(진행·이어보기 CTA) — 본문 맨 위. lg+ 에선 가로 배너로 펼쳐진다(Story.css)
  const renderStoryHero = (cls: string) => (
    <div className={cls}>
          {/* 히어로 — 진행 상태에 따라 3가지 얼굴 */}
          {!ready ? (
            // 진행 응답 전 — 제목·본문·버튼 자리만 잡아 둔다. 빈 목록으로 먼저 그리면
            // "1화부터 시작하기" → "이어서 읽기"로 문구가 바뀌어 깜빡인다
            <div className="story-hero story-hero--pending" aria-busy="true">
              <div className="story-hero__main">
                <span className="story-hero__eyebrow">
                  <span className="material-icons-round text-[14px]">auto_stories</span>
                  성경이 처음이신가요?
                </span>
                <div className="story-hero__title story-hero__title--skeleton" />
                <div className="story-hero__text story-hero__text--skeleton" />
              </div>
              <div className="story-hero__side">
                <div className="story-hero__cta story-hero__cta--skeleton" />
                <div className="story-progress">
                  <div className="story-progress__row">
                    <span className="story-progress__label">전체 여정</span>
                    <span className="story-progress__count">— / {TOTAL_EPISODES}화</span>
                  </div>
                  <div className="story-progress__track" />
                </div>
              </div>
            </div>
          ) : completed ? (
            // 완주 — 처음 한 번 10막 추억 상영, 그 뒤로는 42칸 벽화(칸을 누르면 크게 보기)
            <Suspense fallback={null}>
              <StoryFinale />
            </Suspense>
          ) : (
            <div className="story-hero">
              {/* lg+ 에선 __main(글)·__side(버튼·진행)가 좌우로 선다 — 모바일은 그대로 위아래 */}
              <div className="story-hero__main">
              <span className="story-hero__eyebrow">
                <span className="material-icons-round text-[14px]">auto_stories</span>
                성경이 처음이신가요?
              </span>
              <div className="story-hero__title">
                {started
                  ? '이야기가 이어지고 있어요'
                  : '창세기부터 읽다가 포기해 보셨나요?'}
              </div>
              <p className="story-hero__text">
                {started
                  ? `지금까지 ${readCount}화를 읽으셨어요. 하나로 이어지는 이야기라, 순서대로 읽으면 더 재미있어요.`
                  : '성경은 66권의 책이 모인 도서관이자, 처음과 끝이 이어지는 한 편의 거대한 이야기입니다. 본문을 펴기 전에, 그 줄거리를 42개의 짧은 이야기로 먼저 만나 보세요. 한 편에 3분이면 충분해요.'}
              </p>
              </div>
              <div className="story-hero__side">
              {next && (
                <button
                  className="story-hero__cta"
                  onClick={() => navigate(`/bible/story/${next.id}`)}
                  {...warmOn(next.id)}
                >
                  <span className="material-icons-round text-[18px]">
                    {started ? 'play_arrow' : 'flag'}
                  </span>
                  {started ? (
                    <>
                      이어서 읽기 · <StoryGlyph emoji={next.emoji} size={16} /> {next.title}
                    </>
                  ) : (
                    '1화부터 시작하기'
                  )}
                </button>
              )}
              <div className="story-progress">
                <div className="story-progress__row">
                  <span className="story-progress__label">전체 여정</span>
                  <span className="story-progress__count">
                    {readCount} / {TOTAL_EPISODES}화
                  </span>
                </div>
                <div className="story-progress__track">
                  <div className="story-progress__fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
              </div>
            </div>
          )}
    </div>
  )

  // 화 한 줄 — 본편·특별편 공용. 그림 원·카드 없이 번호 + 제목 + 한 줄 소개, 가는 선으로만 나눈다.
  // meta 는 특별편의 갈래(예언·예표, 시기) 같은 덧말
  const renderNode = (ep: StoryEpisodeToc, isCurrent: boolean, no: number, meta?: string) => {
    const read = readIds.has(ep.id)
    return (
      <button
        key={ep.id}
        className={`story-node ${read ? 'story-node--read' : ''} ${
          isCurrent ? 'story-node--current' : ''
        }`}
        onClick={() => navigate(`/bible/story/${ep.id}`)}
        {...warmOn(ep.id)}
      >
        <span className="story-node__num">{String(no).padStart(2, '0')}</span>
        <span className="story-node__body">
          {meta && <span className="story-node__meta">{meta}</span>}
          <span className="story-node__title">{ep.title}</span>
          <span className="story-node__hook">{ep.hook}</span>
        </span>
        {isCurrent ? (
          <span className="story-node__state story-node__state--here">
            여기부터
            <span className="material-icons-round" aria-hidden>arrow_forward</span>
          </span>
        ) : read ? (
          <span className="story-node__state">
            <span className="material-icons-round" aria-hidden>check</span>
            읽음
          </span>
        ) : null}
      </button>
    )
  }

  // 지금 이어 읽을 화가 속한 막 — 우측 바로가기에서 강조한다
  const currentAct = next ? STORY_ACTS.find(a => a.episodes.some(e => e.id === next.id))?.act : undefined

  return (
    <div className="bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen page-stage">
      {/* lg+: 본문(가변 폭) + 우측 레일 2단. 예전엔 본문을 680px 로 묶고 히어로를 312px 레일에
          넣어 PC 가 휴대폰 화면을 옆에 붙여 둔 듯 답답했다. 이제 히어로는 본문 맨 위 가로 배너,
          화 목록은 번호 붙은 카드 격자(Story.css lg 블록)라 점선 경로 대신 "N화" 번호가 순서를 잇는다.
          폭을 px 로 고정하지 않는 건 헤더 '가' 글씨 크기(zoom)를 키워도 옆으로 넘치지 않게 하려는 것 */}
      <div className="lg:max-w-[1280px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-6 lg:pt-4 lg:pb-16">
      <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark min-h-screen pb-10 lg:max-w-none lg:flex-1 lg:min-w-0 lg:mx-0 lg:min-h-0 lg:pb-12 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-hidden">
        {/* 헤더 */}
        {/* 하단 실선을 두지 않는다 — 예전 #root overflow-x:hidden 시절 sticky 가 붙지 않아 바가 반투명
            앱 헤더 밑을 지날 때 실선만 비쳐 "중간에 끊긴 선"처럼 보였다. 모바일은 헤더 바로 아래(top-14)에 붙는다.
            lg+ 는 static — 카드의 overflow-hidden 이 sticky 기준 상자가 되는데 그 상자는 스크롤하지
            않으니, top-14 만큼 바가 그대로 56px 밀려 내려와 1막 머리글을 덮었다 */}
        <div className="sticky top-14 lg:static z-10 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-sm lg:rounded-t-3xl">
          <div className="flex items-center gap-3 px-4 h-14 lg:h-20 lg:px-8 lg:gap-4">
            <button
              onClick={() => navigate('/bible')}
              className="w-8 h-8 lg:w-11 lg:h-11 flex items-center justify-center text-gray-500 dark:text-gray-400 rounded-full lg:hover:bg-[var(--brand-soft)] lg:hover:text-brand transition-colors"
              aria-label="성경으로 돌아가기"
            >
              <span className="material-icons-round text-[22px] lg:text-[26px]">arrow_back</span>
            </button>
            <div>
              <h1 className="text-[17px] lg:text-[24px] font-bold text-ink-strong">처음 만나는 성경</h1>
              <p className="text-[12px] lg:text-[15px] text-gray-500 dark:text-gray-400 mt-0.5">
                성경 전체를 한 편의 이야기로
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 pt-5 lg:px-8 lg:pt-2">
          {renderStoryHero('')}

          {/* 특별편 안내 — 42화 목록 맨 아래에 있어 그냥 두면 아무도 못 찾는다 */}
          {/* 아이콘 상자·색 카드 없이 글로만 — 목차 한 줄처럼 읽히게 */}
          {specials.length > 0 && (
            <nav className="story-specials" aria-label="특별편">
              <div className="story-specials__head">
                <span className="story-specials__kicker">특별편</span>
                <span className="story-specials__note">본편 {TOTAL_EPISODES}화와 따로 읽는 이야기</span>
              </div>
              {specials.map(sp => {
                const done = sp.read === sp.total
                const nextIdx = sp.next ? sp.act.episodes.findIndex(e => e.id === sp.next!.id) : -1
                const sub = done
                  ? '모두 읽었어요. 언제든 다시 펼쳐 보세요'
                  : sp.read > 0 && sp.next
                    ? `이어서 · ${nextIdx + 1}편 ${sp.next.title}`
                    : sp.copy.ctaIdle
                return (
                  <button
                    key={sp.key}
                    type="button"
                    className="story-special-row"
                    onClick={() => scrollToSection(sp.sectionId)}
                  >
                    <span className="story-special-row__name">{sp.act.title}</span>
                    <span className="story-special-row__title">
                      {sp.copy.ctaTitle(sp.total)}
                      <span className="material-icons-round story-special-row__arrow" aria-hidden>
                        south
                      </span>
                    </span>
                    <span className="story-special-row__sub">{sub}</span>
                    <span
                      className={`story-special-row__count ${done ? 'story-special-row__count--done' : ''}`}
                      aria-label={`${sp.total}편 중 ${sp.read}편 읽음`}
                    >
                      {sp.read}
                      <small>/{sp.total}</small>
                    </span>
                  </button>
                )
              })}
              {/* 시험판 — 성경 장면을 3D 모형 마을로 둘러보는 '살아 있는 성경 마을'(/bible/diorama). 의견을 들으려고 연다 */}
              <button type="button" className="story-special-row" onClick={() => navigate('/bible/diorama')}>
                <span className="story-special-row__name">살아 있는 성경 마을</span>
                <span className="story-special-row__title">
                  산상수훈 장면을 둘러보기
                  <span className="material-icons-round story-special-row__arrow" aria-hidden>
                    east
                  </span>
                </span>
                <span className="story-special-row__sub">시험판이에요. 둘러보시고 의견을 들려주세요</span>
                <span className="story-special-row__count story-special-row__count--beta">시험판</span>
              </button>
            </nav>
          )}

          {/* 10막 여정 */}
          {STORY_ACTS.map(act => {
            const done = act.episodes.filter(e => readIds.has(e.id)).length
            return (
              <section key={act.act} id={`story-act-${act.act}`} className="story-act scroll-mt-20">
                <div className="story-act__head">
                  <div className="story-act__titles">
                    <span className="story-act__no">{act.act}막</span>
                    <span className="story-act__title">{act.title}</span>
                    <span className="story-act__range">
                      {act.subtitle} · {act.range}
                    </span>
                  </div>
                  <span
                    className={`story-act__count ${
                      done === act.episodes.length ? 'story-act__count--done' : ''
                    }`}
                  >
                    {done}
                    <small>/{act.episodes.length}</small>
                  </span>
                </div>

                <div className="story-path">
                  {act.episodes.map(ep =>
                    renderNode(ep, next?.id === ep.id, EPISODE_NO.get(ep.id) ?? 0)
                  )}
                </div>
              </section>
            )
          })}

          {/* 특별편 — 본편 42화와 따로 세는 묶음(완주·벽화에 끼지 않는다) */}
          {specials.map(sp => (
            <section key={sp.key} id={sp.sectionId} className="story-act story-act--special scroll-mt-20">
              <div className="story-act__head">
                <div className="story-act__titles">
                  <span className="story-act__no">{sp.act.badge}</span>
                  <span className="story-act__title">{sp.act.title}</span>
                  <span className="story-act__range">
                    {sp.act.subtitle} · {sp.act.range}
                  </span>
                </div>
                <span
                  className={`story-act__count ${sp.read === sp.total ? 'story-act__count--done' : ''}`}
                >
                  {sp.read}
                  <small>/{sp.total}</small>
                </span>
              </div>
              <div className="story-special-intro">{sp.copy.intro}</div>
              <div className="story-path">
                {sp.act.episodes.map((ep, i) =>
                  renderNode(ep, sp.read > 0 && sp.next?.id === ep.id, i + 1, sp.copy.nodeMeta(ep))
                )}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* 우측 위젯 레일 (lg+) — 42화가 길게 이어지는 화면이라 스크롤해 내려가도
          "지금 어디쯤·이어 읽기"와 10막 바로가기가 계속 보여야 한다. 레일이 화면보다 길어지면
          (글씨 '아주 크게') 레일 안에서만 스크롤한다 */}
      <aside
        className="hidden lg:flex lg:w-[300px] xl:w-[330px] lg:shrink-0 lg:flex-col lg:gap-3 lg:sticky lg:top-[4.5rem] lg:overflow-y-auto lg:pb-2"
        style={{ maxHeight: 'calc((100vh - 5.5rem) / var(--az, 1))' }}
      >
        <section className="rounded-2xl p-5 bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] shadow-sm dark:shadow-none">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[14px] font-bold text-gray-600 dark:text-white/60">전체 여정</span>
            <span className="text-[16px] font-extrabold text-brand tabular-nums">
              {readCount} / {TOTAL_EPISODES}화
            </span>
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-gray-100 dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          {next && (
            <button
              type="button"
              onClick={() => navigate(`/bible/story/${next.id}`)}
              {...warmOn(next.id)}
              className="mt-4 w-full flex items-center gap-3 rounded-xl px-3.5 py-3 bg-brand text-white text-left shadow-[0_10px_24px_-12px_var(--brand-glow)] hover:brightness-110 transition"
            >
              <span className="shrink-0 w-9 h-9 rounded-full bg-white/20 grid place-items-center">
                <StoryGlyph emoji={next.emoji} size={18} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[12.5px] font-bold text-white/80">
                  {started ? `이어서 읽기 · ${EPISODE_NO.get(next.id)}화` : '1화부터 시작하기'}
                </span>
                <span className="block text-[15.5px] font-bold leading-snug [word-break:keep-all]">
                  {next.title}
                </span>
              </span>
              <span className="material-icons-round shrink-0 text-[22px]">arrow_forward</span>
            </button>
          )}
        </section>

        <section className="rounded-2xl p-3 bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] shadow-sm dark:shadow-none">
          <p className="px-2 pt-1 pb-2 text-[14px] font-bold text-gray-600 dark:text-white/60">
            10막 바로가기
          </p>
          <div className="flex flex-col">
            {STORY_ACTS.map((act) => {
              const done = act.episodes.filter((e) => readIds.has(e.id)).length
              const allDone = done === act.episodes.length
              const isCurrentAct = act.act === currentAct
              return (
                <button
                  key={act.act}
                  type="button"
                  onClick={() => scrollToSection(`story-act-${act.act}`)}
                  className={`flex items-center gap-3 px-2 py-2.5 rounded-xl text-left transition-colors ${
                    isCurrentAct ? 'bg-[var(--brand-soft)]' : 'hover:bg-[var(--brand-soft)]'
                  }`}
                >
                  <span className="shrink-0 w-9 h-9 rounded-lg grid place-items-center bg-[var(--brand-soft)] text-brand">
                    <StoryGlyph emoji={act.emoji} size={18} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[12px] font-bold text-brand">{act.act}막</span>
                    <span className="block text-[15px] font-semibold leading-snug text-ink-strong [word-break:keep-all]">
                      {act.title}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-[13.5px] font-bold tabular-nums ${
                      allDone ? 'text-emerald-600 dark:text-emerald-300' : 'text-gray-500 dark:text-white/50'
                    }`}
                  >
                    {allDone ? (
                      <span className="material-icons-round text-[20px] align-middle">check_circle</span>
                    ) : (
                      `${done}/${act.episodes.length}`
                    )}
                  </span>
                </button>
              )
            })}
            {/* 특별편 — 10막과 구분선으로 떼어 둔다 */}
            <div className="my-1.5 mx-2 border-t border-gray-200/70 dark:border-white/[0.08]" />
            {specials.map(sp => (
              <button
                key={sp.key}
                type="button"
                onClick={() => scrollToSection(sp.sectionId)}
                className="flex items-center gap-3 px-2 py-2.5 rounded-xl text-left transition-colors hover:bg-[var(--brand-soft)]"
              >
                <span className="shrink-0 w-9 h-9 rounded-lg grid place-items-center bg-[var(--brand-soft)] text-brand">
                  <StoryGlyph emoji={sp.act.emoji} size={18} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[12px] font-bold text-brand">{sp.act.badge}</span>
                  <span className="block text-[15px] font-semibold leading-snug text-ink-strong [word-break:keep-all]">
                    {sp.act.title}
                  </span>
                </span>
                <span
                  className={`shrink-0 text-[13.5px] font-bold tabular-nums ${
                    sp.read === sp.total ? 'text-emerald-600 dark:text-emerald-300' : 'text-gray-500 dark:text-white/50'
                  }`}
                >
                  {sp.read === sp.total ? (
                    <span className="material-icons-round text-[20px] align-middle">check_circle</span>
                  ) : (
                    `${sp.read}/${sp.total}`
                  )}
                </span>
              </button>
            ))}
          </div>
        </section>
      </aside>
      </div>
    </div>
  )
}

export default StoryMap
