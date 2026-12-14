import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { StoryVerseRef } from './storyTypes'
import { STORY_ACTS, TOTAL_EPISODES, findEpisode } from './data'
import { GLOSSARY, parseGlossaryText } from './glossary'
import { countMainRead, useStoryProgress } from './storyProgress'
import { StoryGlyph } from './StoryIcons'
import { episodeBodyQuery, useEpisodeBody, useEpisodeVerses, type FetchedRef } from './storyQueries'
import './Story.css'
import { placeForEpisode } from '../Atlas/storyPlaces'
import { storyImage, storyImagePair } from './storyImages'
import { useTheme } from '../../../contexts/ThemeContext'
import { useThemeArt } from '../../../hooks/useThemeArt'

// 테마별 그림이 없는 화에 넘기는 빈 쌍 — useThemeArt 는 active=false 면 아무것도 받지 않는다
const NO_PAIR = { light: '', dark: '' }

// 이 화의 무대를 지도 한 조각으로 보여 주는 카드. 지도 데이터(해안선·장소 사전)가
// 스토리 청크에 딸려 오지 않도록 lazy 로 둔다.
const AtlasPlaceCard = lazy(() => import('../Atlas/components/AtlasPlaceCard'))

// 본문(이야기·절 참조)은 막 단위 청크를 React Query 로 받는다(storyQueries) — 지도에서 미리
// 받아 두면 즉시, 딥링크면 히어로(목차) 먼저 그리고 본문은 한 박자 뒤에 채운다
const NO_REFS: StoryVerseRef[] = []

// 읽는 시간 — 지도 히어로가 "한 편에 3분"이라 약속하므로 화마다 실제 분량으로 보여 준다.
// 본문 400~680자에 원문 맛보기·용어 풋노트까지 천천히 읽는 시간을 분당 200자로 잡는다(2~3분).
const readingMinutes = (paragraphs: string[], why: string) => {
  const chars = [...paragraphs, why].join('').replace(/\s|\{\{[^}]*\}\}/g, '').length
  return Math.max(1, Math.round(chars / 200))
}

// 절 카드 묶음 — 원문 맛보기와 특별편의 약속/성취 칸이 같이 쓴다.
// 절 로드에 실패하면 출처 표기만 남기고 본문 읽기로 안내한다
const VerseCards = ({
  refs,
  fetched,
  loading,
}: {
  refs: StoryVerseRef[]
  fetched: FetchedRef[] | undefined
  loading: boolean
}) => {
  if (loading) return <div className="story-verse story-verse--skeleton" />
  if (!fetched || fetched.length === 0) {
    return (
      <>
        {refs.map(ref => (
          <div key={ref.label} className="story-verse">
            <span className="story-verse__ref">{ref.label}</span>
          </div>
        ))}
      </>
    )
  }
  return (
    <>
      {fetched.map(({ ref, verses }) => (
        <div key={ref.label} className="story-verse">
          <p className="story-verse__text">
            {verses.map((v, i) => {
              // 떨어진 절(창 1:1, 31) 사이에는 "…" — 두 절이 한 문장처럼 읽히지 않게
              const gap = i > 0 && v.verse > verses[i - 1].verse + 1
              return (
                <span key={v.verse}>
                  {i > 0 && ' '}
                  {gap && <span className="story-verse__gap" aria-label="중략">…</span>}
                  <sup className="story-verse__no">{v.verse}</sup>
                  {v.text}
                </span>
              )
            })}
          </p>
          <div className="story-verse__foot">
            <span className="story-verse__ref">{ref.label}</span>
          </div>
        </div>
      ))}
    </>
  )
}

// 특별편 화의 성격 — 신약이 직접 이은 것만 다루되, 말씀 예언과 예표(그림)는 구분해 보여 준다
const PROMISE_KIND = {
  prophecy: { label: '예언', icon: 'record_voice_over', desc: '말씀으로 미리 하신 약속' },
  type: { label: '예표', icon: 'auto_awesome', desc: '사건·제도가 미리 보여 준 그림' },
} as const

// {{용어}} 풋노트가 섞인 문단 렌더
const GlossaryText = ({ text, onTerm }: { text: string; onTerm: (term: string) => void }) => (
  <>
    {parseGlossaryText(text).map((seg, i) =>
      seg.term ? (
        <button key={i} type="button" className="story-term" onClick={() => onTerm(seg.term!)}>
          {seg.text}
        </button>
      ) : (
        <span key={i}>{seg.text}</span>
      )
    )}
  </>
)

/**
 * 처음 만나는 성경 — 에피소드 읽기 화면.
 * 이야기 → 왜 중요할까 → 원문 맛보기(실제 성경 절 + 본문 딥링크) → 다음 화 예고.
 * 하단 "다음 이야기" CTA가 현재 화를 읽음 처리하고 다음 화로 넘어간다.
 */
const StoryEpisode = () => {
  const navigate = useNavigate()
  const { episodeId = '' } = useParams<{ episodeId: string }>()
  const { readIds, markRead } = useStoryProgress()
  // 열린 용어 풋노트 — 화 id에 묶어 두면 다른 화로 이동할 때 자연히 닫힌다 (이펙트 리셋 불필요)
  const [openTermFor, setOpenTermFor] = useState<{ id: string; term: string } | null>(null)
  const openTerm = openTermFor?.id === episodeId ? openTermFor.term : null
  const setOpenTerm = (term: string | null) =>
    setOpenTermFor(term ? { id: episodeId, term } : null)

  const found = findEpisode(episodeId)
  const queryClient = useQueryClient()
  const { data: body } = useEpisodeBody(episodeId)

  // 특별편처럼 라이트·다크 두 장이 있는 화 — 마운트 동안 쌍을 등록해 테마 토글 직전에
  // 반대 테마 그림을 미리 받게 한다(ThemeContext). 공용 한 장인 본편 화는 등록하지 않는다
  const { theme } = useTheme()
  // 쌍 객체는 화가 바뀔 때만 새로 만든다 — useThemeArt 가 pair 를 의존성으로 등록·해제한다
  const foundEpisodeId = found?.episode.id
  const heroPair = useMemo(
    () => (foundEpisodeId ? storyImagePair(foundEpisodeId) : undefined),
    [foundEpisodeId]
  )
  useThemeArt(heroPair ?? NO_PAIR, !!heroPair)

  // 잘못된 id로 진입하면 지도(목차)로
  useEffect(() => {
    if (!found) navigate('/bible/story', { replace: true })
  }, [found, navigate])

  // 화가 바뀌면 맨 위부터 (여러 스크롤 컨테이너 모두 처리)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }, [episodeId])

  // 다음(과 이전) 화 일러스트를 미리 받아 둔다 — 화를 넘길 때 히어로가 한 박자 늦게
  // 나타나던 원인. 그림 한 장이 20~70KB라 앞뒤 한 장씩이면 충분히 가볍다.
  // 이전/다음 화는 이 화가 속한 묶음(본편 42화 또는 특별편) 안에서만 오간다
  const series = found?.series
  const isSpecial = !!found?.special
  useEffect(() => {
    const idx = found?.index
    if (idx === undefined || !series) return
    const timer = window.setTimeout(() => {
      for (const step of [1, -1]) {
        const neighbor = series[idx + step]
        if (!neighbor) continue
        const url = storyImage(neighbor.id, theme)
        if (url) new Image().src = url
        // 막 경계를 넘는 다음 화는 본문 청크가 다르다 — 같은 막이면 이미 받은 모듈이라 즉시 끝난다
        void queryClient.prefetchQuery(episodeBodyQuery(neighbor.id)).catch(() => undefined)
      }
      // 마지막 화 — 다음은 지도의 완주 상영회(lazy 청크)
      if (!series[idx + 1] && !isSpecial) void import('./StoryFinale').catch(() => undefined)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [found?.index, series, theme, queryClient, isSpecial])

  // PC 키보드 넘기기 — ← 이전 화, → 다음 화(다음 이야기 버튼과 같이 읽음 처리), Esc 용어 닫기.
  // 입력 중이거나 조합키를 누른 경우엔 건드리지 않는다
  const prevId = found && series && found.index > 0 ? series[found.index - 1].id : null
  const nextId =
    found && series && found.index + 1 < series.length ? series[found.index + 1].id : null
  const foundId = found?.episode.id
  // 지도로 나갈 때 — 특별편은 지도의 제 특별편 구역으로 스크롤해 돌아간다(StoryMap 이 state 를 읽음)
  const special = found?.special ?? null
  const specialSection = special?.sectionId
  const goMap = useCallback(
    () => navigate('/bible/story', specialSection ? { state: { scrollTo: specialSection } } : undefined),
    [navigate, specialSection]
  )
  useEffect(() => {
    if (!foundId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (e.key === 'Escape') {
        setOpenTermFor(null)
      } else if (e.key === 'ArrowLeft' && prevId) {
        navigate(`/bible/story/${prevId}`)
      } else if (e.key === 'ArrowRight') {
        markRead(foundId)
        if (nextId) navigate(`/bible/story/${nextId}`)
        else goMap()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [foundId, prevId, nextId, markRead, navigate, goMap])

  // 끝까지 읽으면 자동 읽음 — 예전엔 '다음 이야기' 버튼에만 묶여 있어 다 읽고 뒤로가기·지도로
  // 나가면 기록이 안 남았고, 42화는 '완주하기'를 눌러야만 완주로 잡혔다. 본문 끝 표식이
  // 화면에 1.2초 머물면 읽음으로 본다(스크롤이 휙 지나가는 건 제외)
  const endRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = endRef.current
    if (!foundId || !el || typeof IntersectionObserver === 'undefined') return
    let timer = 0
    const io = new IntersectionObserver(
      entries => {
        const visible = entries.some(e => e.isIntersecting)
        if (visible && !timer) {
          timer = window.setTimeout(() => {
            markRead(foundId)
            io.disconnect()
          }, 1200)
        } else if (!visible && timer) {
          window.clearTimeout(timer)
          timer = 0
        }
      },
      { threshold: 0.6 }
    )
    io.observe(el)
    return () => {
      window.clearTimeout(timer)
      io.disconnect()
    }
  }, [foundId, markRead])

  // 특별편은 구약 약속 + 신약 성취를 한 번에 받아 앞뒤로 나눈다 (같은 장은 fetch 안에서 한 번만 요청).
  // 본문이 오기 전엔 참조를 모르니 절 조회도 기다린다(훅이 enabled 로 막는다)
  const oldRefs = body?.verseRefs ?? NO_REFS
  const fulfillRefs = body?.promise?.fulfillRefs ?? NO_REFS
  const { data: fetchedAll, isLoading: versesLoading } = useEpisodeVerses(
    episodeId,
    body ? [...oldRefs, ...fulfillRefs] : undefined
  )
  const versesPending = !body || versesLoading
  const fetchedRefs: FetchedRef[] | undefined = fetchedAll?.slice(0, oldRefs.length)
  const fetchedFulfill: FetchedRef[] | undefined = fetchedAll?.slice(oldRefs.length)

  if (!found || !series) return null
  const { episode, act, index } = found
  // 이 화의 무대 — 지도에 찍을 자리가 있는 화에만 값이 있다 (storyPlaces.ts)
  const atlasPlaceId = placeForEpisode(episode.id)
  const isRead = readIds.has(episode.id)
  const nextEp = index + 1 < series.length ? series[index + 1] : null
  const prevEp = index > 0 ? series[index - 1] : null
  const actLabel = act.badge ?? `${act.act}막`
  const unit = special ? '편' : '화'
  // 진행 카드 — 본편은 42화 기준(특별편 읽음은 빼고), 특별편은 특별편 화 수 기준
  const seriesRead = special ? series.filter(e => readIds.has(e.id)).length : countMainRead(readIds)
  const seriesTotal = special ? series.length : TOTAL_EPISODES
  // 성격 칩·'약속과 성취' 틀은 목차에 있어 본문보다 먼저 그린다. 성취 한 줄만 본문에서
  const promiseKind = episode.promiseKind
  const promise = body?.promise
  const paul = body?.paul

  const goRead = () => {
    if (!body) return
    const { book, chapter, verse } = body.readLink
    // 출처를 붙여 보낸다 — 장 화면이 '처음 만나는 성경으로 돌아가기' 칩을 띄운다
    const q = new URLSearchParams({ from: 'story', ep: episode.id })
    if (verse) q.set('verse', String(verse))
    navigate(`/bible/${book}/${chapter}?${q}`)
  }

  const minutes = body ? readingMinutes(body.story, body.why) : null

  const goNext = () => {
    markRead(episode.id)
    if (nextEp) navigate(`/bible/story/${nextEp.id}`)
    else goMap()
  }

  return (
    <div className="bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen page-stage">
      {/* lg+: 읽는 화면. 본문은 한 줄이 너무 길어지지 않게 760px 까지만 넓히고(글씨는 Story.css lg
          블록에서 19px 로 키운다), 옆에 여정 목차 레일을 둔다. 폭을 px 로 못박지 않는 건 헤더 '가'
          글씨 크기(zoom)를 키워도 옆으로 넘치지 않게 하려는 것.
          overflow-hidden은 주지 않는다 — 하단 CTA 바가 sticky로 붙어야 하기 때문 */}
      <div className="lg:max-w-[1180px] lg:mx-auto lg:flex lg:items-start lg:justify-center lg:gap-6 lg:px-6 lg:pt-4 lg:pb-12">
      <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark min-h-screen pb-32 lg:max-w-[760px] lg:flex-1 lg:min-w-0 lg:mx-0 lg:min-h-0 lg:pb-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl">
        {/* 헤더 */}
        {/* 하단 실선을 두지 않는다 — 예전 #root overflow-x:hidden 시절 sticky 가 붙지 않아 바가 반투명
            앱 헤더 밑을 지날 때 실선만 비쳐 "중간에 끊긴 선"처럼 보였다. 이제 헤더 바로 아래(top-14)에 붙는다 */}
        <div className="sticky top-14 z-10 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-sm lg:rounded-t-3xl">
          <div className="flex items-center gap-3 px-4 h-14 lg:h-16 lg:px-6">
            <button
              onClick={goMap}
              className="w-8 h-8 lg:w-10 lg:h-10 flex items-center justify-center text-gray-500 dark:text-gray-400 rounded-full lg:hover:bg-[var(--brand-soft)] lg:hover:text-brand transition-colors"
              aria-label="여정 지도로 돌아가기"
            >
              <span className="material-icons-round text-[22px] lg:text-[24px]">arrow_back</span>
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="text-[15px] lg:text-[18px] font-bold text-ink-strong truncate">
                {actLabel} · {act.title}
              </h1>
            </div>
            <span className="flex-shrink-0 text-[12px] lg:text-[15px] font-bold tabular-nums text-gray-400 dark:text-white/45 lg:text-gray-500">
              {index + 1} / {seriesTotal}
              <span className="hidden lg:inline">{unit}</span>
            </span>
          </div>
        </div>

        {/* 타이틀 — 일러스트가 있는 화는 이모지 대신 장면 그림이 히어로가 된다 */}
        <div className="story-ep__hero">
          {storyImage(episode.id, theme) ? (
            <img
              key={episode.id}
              className="story-ep__img"
              src={storyImage(episode.id, theme)}
              alt=""
              decoding="async"
              fetchPriority="high"
            />
          ) : (
            <div className="story-ep__emoji"><StoryGlyph emoji={episode.emoji} size={40} /></div>
          )}
          <div className="story-ep__hook">{episode.hook}</div>
          <h2 className="story-ep__title">{episode.title}</h2>
          <div className="story-ep__meta">
            {minutes !== null && (
              <span className="story-ep__meta-item">
                <span className="material-icons-round text-[13px]">schedule</span>약 {minutes}분
              </span>
            )}
            <span className="story-ep__meta-item">
              <span className="material-icons-round text-[13px]">menu_book</span>{act.range}
            </span>
            {promiseKind && (
              <span
                className="story-ep__meta-item story-ep__meta-item--kind"
                title={PROMISE_KIND[promiseKind].desc}
              >
                <span className="material-icons-round text-[13px]">{PROMISE_KIND[promiseKind].icon}</span>
                {PROMISE_KIND[promiseKind].label}
              </span>
            )}
            {episode.period && (
              <span className="story-ep__meta-item story-ep__meta-item--kind" title="성경이 연도를 직접 적지 않아 대략으로 표시해요">
                <span className="material-icons-round text-[13px]">history</span>
                {episode.period}
              </span>
            )}
            {isRead && (
              <span className="story-ep__meta-item story-ep__meta-item--read">
                <span className="material-icons-round text-[13px]">check_circle</span>읽은 이야기
              </span>
            )}
          </div>
        </div>

        {/* 지금 성경 어디쯤 — 모바일은 "1 / 42화" 숫자뿐이라 위치감이 없었다. 10막 점 띠로
            이 화가 성경 전체의 어느 구간인지 보여 준다(PC 는 오른쪽 레일이 같은 역할).
            특별편은 10막 바깥 묶음이라 띠를 두지 않는다 */}
        {!special && (
        <div className="story-ep__acts" role="group" aria-label={`전체 ${STORY_ACTS.length}막 중 ${act.act}막 ${act.title}`}>
          {STORY_ACTS.map(a => {
            const state = a.act < act.act ? 'past' : a.act === act.act ? 'now' : 'next'
            return (
              <button
                key={a.act}
                type="button"
                className={`story-ep__act story-ep__act--${state}`}
                onClick={() => navigate(`/bible/story/${a.episodes[0].id}`)}
                title={`${a.act}막 · ${a.title}`}
                aria-current={state === 'now' ? 'step' : undefined}
              >
                <span className="story-ep__act-dot" />
                {state === 'now' && <span className="story-ep__act-label">{a.act}막 · {a.title}</span>}
              </button>
            )
          })}
        </div>
        )}

        {/* 이야기 본문 — 막 청크가 아직이면 문단 자리만 잡아 둔다(히어로는 이미 서 있다) */}
        <div className="story-ep__body">
          {body
            ? body.story.map((para, i) => (
                <p key={i} className="story-ep__para">
                  <GlossaryText text={para} onTerm={setOpenTerm} />
                </p>
              ))
            : [0, 1, 2, 3].map(i => <div key={i} className="story-ep__para story-ep__para--skeleton" aria-hidden />)}
        </div>

        {/* 왜 중요할까 */}
        <div className="story-ep__why">
          <span className="story-ep__why-label">
            <span className="material-icons-round text-[14px]">lightbulb</span>왜 중요할까
          </span>
          {body ? (
            <p className="story-ep__why-text">
              <GlossaryText text={body.why} onTerm={setOpenTerm} />
            </p>
          ) : (
            <div className="story-ep__para story-ep__para--skeleton" aria-hidden />
          )}
        </div>

        {/* 원문 맛보기 — 특별편은 '구약의 약속 → 신약의 성취' 한 쌍으로 */}
        <div className={`story-ep__verses ${promiseKind ? 'story-promise' : ''}`}>
          <span className="story-ep__verses-label">
            <span className="material-icons-round text-[14px]">{promiseKind ? 'link' : 'format_quote'}</span>
            {promiseKind ? '약속과 성취' : '원문 맛보기'}
          </span>
          {promiseKind ? (
            <>
              <div className="story-promise__half">
                <span className="story-promise__tag">구약의 약속</span>
                <VerseCards refs={oldRefs} fetched={fetchedRefs} loading={versesPending} />
              </div>
              <div className="story-promise__joint" aria-hidden>
                <span className="story-promise__knot">
                  <span className="material-icons-round">south</span>
                </span>
              </div>
              <div className="story-promise__half story-promise__half--fulfill">
                <span className="story-promise__tag story-promise__tag--fulfill">신약의 성취</span>
                {promise && <p className="story-promise__note">{promise.fulfillNote}</p>}
                <VerseCards refs={fulfillRefs} fetched={fetchedFulfill} loading={versesPending} />
              </div>
            </>
          ) : (
            <VerseCards refs={oldRefs} fetched={fetchedRefs} loading={versesPending} />
          )}
          {body && (
            <button className="story-ep__readlink" onClick={goRead}>
              <span className="material-icons-round text-[17px]">menu_book</span>
              성경에서 직접 읽기 · {body.readLink.label}
              <span className="material-icons-round text-[15px]">chevron_right</span>
            </button>
          )}
        </div>

        {/* 바울의 길 — 이 시기에 쓴 편지와 지도 여정. 편지를 누르면 그 책 1장으로 간다 */}
        {paul && (paul.letters?.length || paul.journey) && (
          <div className="story-paul">
            {paul.letters && paul.letters.length > 0 && (
              <>
                <span className="story-ep__verses-label">
                  <span className="material-icons-round text-[14px]">mail</span>이 무렵 쓴 편지
                </span>
                <div className="story-paul__letters">
                  {paul.letters.map(l => (
                    <button
                      key={l.book}
                      type="button"
                      className="story-paul__letter"
                      onClick={() => navigate(`/bible/${l.book}/1?${new URLSearchParams({ from: 'story', ep: episode.id })}`)}
                    >
                      <span className="story-paul__letter-title">{l.title}</span>
                      <span className="story-paul__letter-note">{l.note}</span>
                      <span className="material-icons-round story-paul__letter-chev">chevron_right</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {paul.journey && (
              <button
                type="button"
                className="story-ep__readlink"
                onClick={() => navigate(`/bible/atlas?j=${paul.journey!.id}`)}
              >
                <span className="material-icons-round text-[17px]">route</span>
                지도에서 이 길 따라가기 · {paul.journey.label}
                <span className="material-icons-round text-[15px]">chevron_right</span>
              </button>
            )}
          </div>
        )}

        {/* 이 이야기가 일어난 곳 — 지도에 찍을 자리가 있는 화에만 붙는다 */}
        {atlasPlaceId && (
          <div className="story-ep__where">
            <p className="story-ep__where-label">이 이야기가 일어난 곳</p>
            <Suspense fallback={null}>
              <AtlasPlaceCard placeId={atlasPlaceId} />
            </Suspense>
          </div>
        )}

        {/* 다음 화 예고 */}
        {body?.teaser && nextEp && (
          <div className="story-ep__teaser">
            <span className="story-ep__teaser-label">
              다음 이야기 · <StoryGlyph emoji={nextEp.emoji} size={14} /> {nextEp.title}
            </span>
            <p className="story-ep__teaser-text">{body.teaser}</p>
          </div>
        )}

        {/* 본문 끝 표식 — 자동 읽음 관찰 대상 (예고 카드 아래, 바 위) */}
        <div ref={endRef} className="story-ep__end" aria-hidden />

        {/* 하단 고정 바 */}
        <div className="story-ep__bar">
          <div className="story-ep__bar-inner">
            {/* 이전 이야기 — PC 에서만. 모바일은 지도로 돌아가 고르는 흐름을 유지한다 */}
            {prevEp && (
              <button
                className="story-ep__bar-prev"
                onClick={() => navigate(`/bible/story/${prevEp.id}`)}
                title={`이전 이야기 · ${prevEp.title}`}
              >
                <span className="material-icons-round text-[20px]">arrow_back</span>
                이전
              </button>
            )}
            <button
              className="story-ep__bar-map"
              onClick={goMap}
              aria-label="여정 지도"
            >
              <span className="material-icons-round text-[20px]">map</span>
            </button>
            <button className="story-ep__bar-next" onClick={goNext}>
              {nextEp ? (
                <>
                  다음 이야기
                  {/* PC 는 바가 넓어 다음 화 제목까지 보여 준다 */}
                  <span className="story-ep__bar-next-title">· {nextEp.title}</span>
                  <span className="material-icons-round text-[18px]">arrow_forward</span>
                </>
              ) : special ? (
                <>
                  특별편 마치기
                  <span className="material-icons-round text-[18px]">check</span>
                </>
              ) : (
                <>
                  여정 완주하기
                  <span className="material-icons-round text-[18px]">celebration</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 용어 풋노트 */}
        {openTerm && GLOSSARY[openTerm] && (
          <>
            <div className="story-gloss-backdrop" onClick={() => setOpenTerm(null)} />
            <div className="story-gloss" role="dialog" aria-label={`${openTerm} 뜻`}>
              <div className="story-gloss__term">{openTerm}</div>
              <p className="story-gloss__def">{GLOSSARY[openTerm]}</p>
            </div>
          </>
        )}
      </div>

      {/* 우측 위젯 레일 (lg+) — 전자책 목차처럼 이 막의 화 목록과 여정 진행을 옆에 둔다.
          글씨 '아주 크게'에서 화면보다 길어지면 레일 안에서만 스크롤한다 */}
      <aside
        className="hidden lg:flex lg:w-[300px] xl:w-[320px] lg:shrink-0 lg:flex-col lg:gap-3 lg:sticky lg:top-[4.5rem] lg:overflow-y-auto lg:pb-2"
        style={{ maxHeight: 'calc((100vh - 5.5rem) / var(--az, 1))' }}
      >
        <section className="rounded-2xl p-5 bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] shadow-sm dark:shadow-none">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[14px] font-bold text-gray-600 dark:text-white/60">
              {special ? actLabel : '전체 여정'}
            </span>
            <span className="text-[16px] font-extrabold text-brand tabular-nums">
              {seriesRead} / {seriesTotal}{unit}
            </span>
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-gray-100 dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-500"
              style={{ width: `${Math.round((seriesRead / seriesTotal) * 100)}%` }}
            />
          </div>
          <button
            type="button"
            onClick={goMap}
            className="mt-4 w-full h-11 rounded-xl border border-[var(--card-border)] text-[15px] font-bold text-ink-strong hover:text-brand hover:border-[var(--brand-soft-strong)] hover:bg-[var(--brand-soft)] transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <span className="material-icons-round text-[19px]">map</span>
            여정 지도 보기
          </button>
        </section>

        <section className="rounded-2xl p-3 bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] shadow-sm dark:shadow-none">
          <p className="px-2 pt-1 pb-2 text-[14px] font-bold text-gray-600 dark:text-white/60 [word-break:keep-all]">
            {actLabel} · {act.title}
          </p>
          <div className="flex flex-col">
            {act.episodes.map((ep) => {
              const current = ep.id === episode.id
              const read = readIds.has(ep.id)
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => navigate(`/bible/story/${ep.id}`)}
                  aria-current={current ? 'page' : undefined}
                  className={`flex items-center gap-2.5 px-2 py-2.5 rounded-xl text-left transition-colors ${
                    current ? 'bg-[var(--brand-soft-strong)]' : 'hover:bg-[var(--brand-soft)]'
                  }`}
                >
                  <span className="shrink-0 w-6 grid place-items-center text-brand"><StoryGlyph emoji={ep.emoji} size={18} /></span>
                  <span
                    className={`flex-1 min-w-0 text-[15px] leading-snug [word-break:keep-all] ${
                      current ? 'font-bold text-brand' : 'font-semibold text-ink-strong'
                    }`}
                  >
                    {ep.title}
                  </span>
                  {read && !current && (
                    <span className="material-icons-round shrink-0 text-[18px] text-emerald-500">
                      check
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* 키보드 넘기기 안내 — 마우스 없이도 한 화씩 넘길 수 있다는 걸 알려 준다 */}
        <p className="px-2 text-[13px] leading-relaxed text-gray-500 dark:text-white/50 flex items-center gap-1.5 flex-wrap">
          <kbd className="px-1.5 py-0.5 rounded-md border border-gray-300 dark:border-white/20 bg-white dark:bg-white/5 font-sans text-[12px] font-bold">←</kbd>
          <kbd className="px-1.5 py-0.5 rounded-md border border-gray-300 dark:border-white/20 bg-white dark:bg-white/5 font-sans text-[12px] font-bold">→</kbd>
          키로 이전·다음 이야기
        </p>
      </aside>
      </div>
    </div>
  )
}

export default StoryEpisode
