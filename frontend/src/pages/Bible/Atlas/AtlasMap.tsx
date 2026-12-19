import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import BibleBottomNav from '../../../components/bible/BibleBottomNav'
import BibleSideRail from '../../../components/bible/BibleSideRail'
import MapCanvas from './components/MapCanvas'
import PlaceSheet from './components/PlaceSheet'
import DistanceSheet from './components/DistanceSheet'
import PassportSheet from './components/PassportSheet'
import QuizPanel from './components/QuizPanel'
import { ALL_JOURNEY_PLACE_IDS, JOURNEYS, getJourney, uniquePlaceIds } from './data/journeys'
import { PLACES, placeLabel } from './data/places'
import { distanceFeelOf, formatKm, journeyTotalsOf, totalsSentence } from './distanceFeel'
import {
  hasCelebratedJourney,
  loadQuizPerfect,
  loadResume,
  markJourneyCelebrated,
  markQuizPerfect,
  saveResume,
  useAtlasProgress,
} from './atlasProgress'
import { SPEED_LABEL, useJourneyPlayer } from './useJourneyPlayer'
import type { AtlasJourney, AtlasRef } from './atlasTypes'
import { useTodayReadings } from '../../../hooks/useBiblePlan'
import { isAuthenticated } from '../../../utils/auth'
import { useMapQuiz } from './useMapQuiz'
import shepherdUrl from '../../../assets/atlas/shepherd.webp'
import { PAUL_BY_JOURNEY } from '../Story/data/paulLinks'
import './Atlas.css'

/** '창세기 12:1' → '창세기 12장' (시편만 '편') */
const chapterLabel = (ref: AtlasRef): string =>
  `${ref.label.replace(/:\d+.*$/, '')}${ref.book === 19 ? '편' : '장'}`

interface SeekBarProps {
  count: number
  index: number
  /** 걸어보기 전에는 채움도 손잡이도 없다 */
  started: boolean
  pct: number
  color: string
  onSeek: (index: number) => void
}

/**
 * 진행 바 — 지도와 자막을 가르는 선이자, 끌어서 지점을 오가는 손잡이.
 * 선은 3px 그대로지만 누르는 자리는 위아래로 넉넉히 넓힌다(Atlas css .atl-seek::before).
 */
const SeekBar = ({ count, index, started, pct, color, onSeek }: SeekBarProps) => {
  const dragging = useRef(false)
  const lastSent = useRef(-1)

  const seekAt = (el: HTMLElement, clientX: number) => {
    if (count <= 1) return
    // 비율만 쓰므로 PC 글씨 크기 zoom(--az) 과 무관하다
    const rect = el.getBoundingClientRect()
    const t = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1)
    const next = Math.round(t * (count - 1))
    // 끄는 동안 같은 지점을 프레임마다 다시 보내지 않는다
    if (next === lastSent.current) return
    lastSent.current = next
    onSeek(next)
  }

  return (
    <div
      className="atl-seek"
      role="slider"
      tabIndex={0}
      aria-label="여정 진행 — 끌어서 지점을 옮깁니다"
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={index + 1}
      aria-valuetext={`${count}곳 중 ${index + 1}번째 지점`}
      onPointerDown={(e) => {
        dragging.current = true
        lastSent.current = -1
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          // 캡처 없이도 바 위에서는 계속 따라온다
        }
        seekAt(e.currentTarget, e.clientX)
      }}
      onPointerMove={(e) => {
        if (dragging.current) seekAt(e.currentTarget, e.clientX)
      }}
      onPointerUp={() => {
        dragging.current = false
      }}
      onPointerCancel={() => {
        dragging.current = false
      }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        // 화면 전체 단축키(←/→)와 겹쳐 두 걸음 가지 않게
        e.stopPropagation()
        onSeek(Math.min(Math.max(index + (e.key === 'ArrowRight' ? 1 : -1), 0), count - 1))
      }}
    >
      <div className="atl-seek__fill" style={{ width: `${pct}%`, background: color }} />
      {started && (
        <span
          className="atl-seek__thumb"
          style={{ left: `clamp(6px, ${pct}%, calc(100% - 6px))`, background: color }}
          aria-hidden
        />
      )}
    </div>
  )
}

/**
 * 성경 지도여행 — 지도 위에서 이야기를 따라 걷는 화면.
 *
 * 초보자가 성경을 어려워하는 세 가지(지명이 낯설다 / 순서가 안 잡힌다 / 남
 * 얘기 같다)를 지도 하나로 건드리는 것이 목표다. 그래서 화면의 무게 중심은
 * 목록이 아니라 지도이고, 첫 행동은 읽기가 아니라 "걸어보기" 재생이다.
 *
 * 구조는 스토리 모드(/bible/story)와 같다 — 콘텐츠는 정적 데이터, 진행만 서버.
 */
const AtlasMap = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const journeyId = searchParams.get('j') ?? JOURNEYS[0].id
  const journey = useMemo(() => getJourney(journeyId) ?? JOURNEYS[0], [journeyId])

  const { visitedIds, markVisited } = useAtlasProgress()
  // ★걸어서 닿은 곳에는 도장이 찍힌다. 예전엔 핀 카드를 열어야만 찍혀서, 걸어보기를
  //   끝까지 봐도 도장은 0개였고 완주 축하도 뜨지 않았다 — 이 화면의 첫 행동(걸어보기)과
  //   보상(여권)이 서로 이어져 있지 않았다. 건너뛰기(목록 탭·전체 보기)는 찍지 않는다.
  const player = useJourneyPlayer(journey, {
    onArrive: (index) => {
      const stop = journey.stops[index]
      if (stop) markVisited(stop.place)
      // 끝까지 걸었으면 "이어 걷기"는 더 권할 것이 없다
      if (index >= journey.stops.length - 1) saveResume(journey.id, null)
    },
  })
  const quiz = useMapQuiz(journey)

  // 이어 걷기 — 지난번에 서 있던 지점. 여정을 바꾸면 그 여정의 것으로 다시 읽는다
  // (effect 가 아니라 렌더 중 상태 조정 — 한 프레임이라도 남의 여정 값이 보이지 않게)
  const [resumeAt, setResumeAt] = useState<number | null>(() => loadResume(journey.id))
  const [resumeFor, setResumeFor] = useState(journey.id)
  if (resumeFor !== journey.id) {
    setResumeFor(journey.id)
    setResumeAt(loadResume(journey.id))
  }
  const lastIndex = journey.stops.length - 1
  const resumeOffer =
    !player.hasPlayed && resumeAt != null && resumeAt > 0 && resumeAt < lastIndex ? resumeAt : null

  // 지금 서 있는 지점을 기억해 둔다(중간 지점만 — 처음·끝은 이어 걸을 것이 없다).
  // ★여정이 바뀐 첫 렌더에서는 player 가 아직 앞 여정의 index 를 들고 있다(초기화는
  //   훅 안의 effect 라 한 박자 늦다). 그 값을 새 여정 이름으로 저장하면 안 된다.
  const resumeGuardRef = useRef(journey.id)
  useEffect(() => {
    if (resumeGuardRef.current !== journey.id) {
      resumeGuardRef.current = journey.id
      return
    }
    if (!player.hasPlayed) return
    if (player.index > 0 && player.index < journey.stops.length - 1) {
      saveResume(journey.id, player.index)
    }
  }, [journey, player.index, player.hasPlayed])

  // 지도 퀴즈 만점 여정 — 여권의 별 도장
  const [quizPerfectIds, setQuizPerfectIds] = useState<Set<string>>(loadQuizPerfect)
  const quizPerfect =
    quiz.done && quiz.questions.length > 0 && quiz.correctCount === quiz.questions.length
  useEffect(() => {
    if (!quizPerfect) return
    markQuizPerfect(journey.id)
    setQuizPerfectIds(loadQuizPerfect())
  }, [quizPerfect, journey.id])

  const [activePlaceId, setActivePlaceId] = useState<string | null>(null)
  const [distanceLeg, setDistanceLeg] = useState<number | null>(null)
  const [showPassport, setShowPassport] = useState(false)

  // 모바일에서 이 화면은 자체 스크롤러(.atl-page)다 — 그 안에서만 지도가 sticky 로
  // 붙는다(앱 전역 #root overflow 탓에 body 스크롤에는 sticky 가 먹지 않는다).
  const shellRef = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)

  // 지도가 실제로 화면 위에 붙은 순간에만 그림자를 준다 — 맨 위에서도 그림자가 있으면
  // 지도가 괜히 떠 보인다
  useEffect(() => {
    const el = shellRef.current
    if (!el) return
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        setStuck(el.scrollTop > 6)
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  // 현재 지점이 바뀌면 목록이 따라간다 — 지도(고정)와 목록이 같은 지점을 가리켜야
  // "지금 어디"가 한 화면에서 읽힌다.
  // ★단, 지금 지점이 화면 밖으로 나갔을 때만 움직인다. scrollIntoView 는 고정된
  //   지도에 가린 항목도 "안 보인다"고 보고 매 걸음 스크롤을 걸어 화면이 떨렸다.
  //   여기서는 지도 덩어리 아래의 실제로 보이는 띠를 직접 재서, 이미 보이면 가만히 둔다.
  const listRef = useRef<HTMLDivElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const currentStopRef = useRef<HTMLLIElement>(null)
  const followedRef = useRef<number | null>(null)
  const journeyRef = useRef(journey.id)
  useEffect(() => {
    // 여정을 바꾸면 index 가 마지막 지점으로 초기화된다 — 그걸 따라가면 새 여정을
    // 열자마자 목록이 맨 아래로 튄다. 바뀐 첫 번째는 건너뛰고 목록을 위로 되돌린다.
    if (journeyRef.current !== journey.id) {
      journeyRef.current = journey.id
      followedRef.current = player.index
      if (listRef.current) listRef.current.scrollTop = 0
      // 모바일에서 여정을 바꾸는 자리는 목록 맨 아래(배웅 카드)다 — 페이지까지
      // 되돌리지 않으면 새 여정의 지도를 보지 못한 채 남의 여정 끝에 서 있게 된다
      if (shellRef.current) shellRef.current.scrollTop = 0
      return
    }
    // 첫 렌더에서 스크롤하면 들어오자마자 목록이 지도를 밀어 올린다 — 한 번은 건너뛴다
    if (followedRef.current === null || followedRef.current === player.index) {
      followedRef.current = player.index
      return
    }
    followedRef.current = player.index

    const li = currentStopRef.current
    const desktop = window.innerWidth >= 1024
    // 스크롤하는 주체가 다르다 — PC 는 목록 판, 모바일은 화면 전체(.atl-page)
    const scroller = desktop ? listRef.current : shellRef.current
    if (!li || !scroller) return
    const item = li.getBoundingClientRect()
    const box = scroller.getBoundingClientRect()
    // 모바일에선 고정된 지도 덩어리가 위를 덮고, 하단 독이 아래를 덮는다
    const top = desktop
      ? box.top
      : Math.max(box.top, stickyRef.current?.getBoundingClientRect().bottom ?? box.top)
    const bottom = desktop ? box.bottom : box.bottom - 96
    if (item.top >= top - 2 && item.bottom <= bottom + 2) return
    // rect 는 화면 px, scrollBy 는 스크롤러 자신의 px — PC 글씨 크기 zoom(--az) 안에선 둘이 다르다
    const az = parseFloat(getComputedStyle(scroller).getPropertyValue('--az')) || 1
    scroller.scrollBy({ top: (item.top - top - 8) / az, behavior: 'smooth' })
  }, [player.index, journey.id])

  const currentStop = journey.stops[player.index]
  const currentPlace = currentStop ? PLACES[currentStop.place] : undefined

  // 장소별 방문 순번 — 핀 번호·시트 헤더와 같은 값을 써야 헷갈리지 않는다
  const placeOrder = useMemo(() => {
    const map = new Map<string, number>()
    for (const stop of journey.stops) {
      if (!map.has(stop.place)) map.set(stop.place, map.size + 1)
    }
    return map
  }, [journey])

  const journeyPlaceIds = useMemo(() => uniquePlaceIds(journey), [journey])
  const visitedInJourney = journeyPlaceIds.filter((id) => visitedIds.has(id)).length
  const journeyComplete = visitedInJourney === journeyPlaceIds.length

  // 여권 진척 — 여정을 통틀어 찍은 도장. 헤더의 "여권"이 빈 버튼이 아니라
  // 지금 상태를 가리키게 한다(여권 시트와 같은 분모를 쓴다)
  const totalVisited = ALL_JOURNEY_PLACE_IDS.filter((id) => visitedIds.has(id)).length

  // 여정 완주 축하 — 여정당 최초 1회만 (스토리 모드 완주 연출과 같은 규약)
  useEffect(() => {
    if (!journeyComplete || hasCelebratedJourney(journey.id)) return
    markJourneyCelebrated(journey.id)
    // 축하 효과는 완주 순간에만 필요하다 — canvas-confetti 는 그때 받는다
    // (읽기 화면·플랜과 같은 규약. 첫 진입 청크에 들고 다니지 않는다)
    void import('canvas-confetti').then(({ default: confetti }) =>
      confetti({
        particleCount: 110,
        spread: 78,
        origin: { y: 0.55 },
        colors: [journey.color, '#3182f6', '#facc15'],
      }),
    )
  }, [journeyComplete, journey])

  const activePlace = activePlaceId ? PLACES[activePlaceId] : undefined

  // ?p=<슬러그> 로 들어오면 그 장소 카드를 바로 편다 — 본문의 지명 칩,
  // 스토리 에피소드에서 건너오는 딥링크가 이 자리로 떨어진다.
  const deepLinkPlace = searchParams.get('p')
  const [handledDeepLink, setHandledDeepLink] = useState<string | null>(null)
  if (deepLinkPlace && deepLinkPlace !== handledDeepLink && PLACES[deepLinkPlace]) {
    setHandledDeepLink(deepLinkPlace)
    setActivePlaceId(deepLinkPlace)
  }

  /** 핀 카드를 여는 것이 곧 "방문" — 여권에 도장이 찍힌다.
      참조가 안정적이어야 지점 목록 useMemo 가 유지된다 */
  const openPlace = useCallback(
    (placeId: string) => {
      setActivePlaceId(placeId)
      markVisited(placeId)
    },
    [markVisited],
  )

  /** 한 걸음씩 — 자막 양옆 화살표, PC 에서는 ←/→.
      앞으로 한 걸음은 "걸어서 닿은 것"으로 쳐 도장을 찍는다(자동 재생이 빠른 사람,
      모션을 줄여 둔 기기는 이 버튼으로 걷는다). 뒤로 가기·건너뛰기는 찍지 않는다 */
  const stepBy = (delta: 1 | -1) => {
    const next = !player.hasPlayed
      ? delta > 0
        ? 0
        : lastIndex
      : Math.min(Math.max(player.index + delta, 0), lastIndex)
    player.seekTo(next)
    const stop = journey.stops[next]
    if (delta > 0 && stop) markVisited(stop.place)
  }

  // PC 단축키 — ←/→ 한 걸음, 스페이스 걸어보기/멈추기.
  // 리스너는 한 번만 걸고, 매 렌더 바뀌는 값은 ref 로 읽는다
  const keysRef = useRef({ stepBy, toggle: player.toggle, blocked: false })
  useEffect(() => {
    keysRef.current = {
      stepBy,
      toggle: player.toggle,
      // 시트가 떠 있거나 퀴즈 중이면 지도 뒤에서 여정이 움직이면 안 된다
      blocked: quiz.active || !!activePlaceId || distanceLeg != null || showPassport,
    }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      if (keysRef.current.blocked) return
      const target = e.target instanceof Element ? e.target : null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        keysRef.current.stepBy(e.key === 'ArrowRight' ? 1 : -1)
      } else if (e.key === ' ') {
        // 버튼·핀에 포커스가 있으면 스페이스는 그것을 누르는 키다
        if (target?.closest('button, a, [role="button"], [role="slider"]')) return
        e.preventDefault()
        keysRef.current.toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const openRef = (ref: AtlasRef) => {
    navigate(`/bible/${ref.book}/${ref.chapter}${ref.verse ? `?verse=${ref.verse}` : ''}`)
  }

  /** 지도 퀴즈 — 순서 문제의 출발 지점(이름이 보이는 핀) */
  const quizAnchor = quiz.active && quiz.current?.kind === 'next' ? quiz.current.anchor ?? null : null

  /** 지도에서 핀을 눌렀을 때 — 퀴즈 중이면 답, 아니면 장소 카드 */
  const handlePinTap = (placeId: string) => {
    if (quiz.active) quiz.pick(placeId)
    else openPlace(placeId)
  }

  const startQuiz = () => {
    // 퀴즈는 전체 지도가 보이는 상태에서 풀어야 후보를 고를 수 있다
    player.skipToEnd()
    quiz.start()
  }

  const selectJourney = (id: string) => {
    setSearchParams(id === JOURNEYS[0].id ? {} : { j: id }, { replace: true })
  }

  // 다른 여정의 특정 지점으로 건너가기(오늘 읽기 카드) — 여정을 바꾸면 재생 엔진이
  // 처음 상태로 돌아가므로, 바뀐 뒤에 그 지점으로 옮긴다
  const [pendingStop, setPendingStop] = useState<{ journeyId: string; index: number } | null>(null)
  const seekToStop = player.seekTo
  useEffect(() => {
    if (!pendingStop || pendingStop.journeyId !== journey.id) return
    // 이 effect 는 useJourneyPlayer 의 초기화 effect 보다 뒤에 선언돼 있어 나중에 돈다 —
    // 같은 커밋에서 초기화를 이 값이 덮는다
    seekToStop(pendingStop.index)
    setPendingStop(null)
  }, [pendingStop, journey.id, seekToStop])

  const goToStop = (target: AtlasJourney, index: number) => {
    if (target.id === journey.id) {
      player.seekTo(index)
      return
    }
    setPendingStop({ journeyId: target.id, index })
    selectJourney(target.id)
  }

  // 오늘 읽기(읽기 플랜)와 지도를 잇는다 — 오늘 읽는 장이 어느 여정의 지점과 겹치면
  // "그 말씀은 여기서 일어난 일"이라고 한 줄로 알려 준다. 지금 보는 여정을 먼저 찾는다.
  const authed = isAuthenticated()
  const { data: todayReadings } = useTodayReadings(authed)
  const todayStop = useMemo(() => {
    const items = todayReadings?.items
    if (!items?.length) return null
    const ordered = [journey, ...JOURNEYS.filter((item) => item.id !== journey.id)]
    for (const candidate of ordered) {
      for (const item of items) {
        for (const passage of item.passages ?? []) {
          const index = candidate.stops.findIndex(
            (stop) =>
              !!stop.ref &&
              stop.ref.book === passage.book_number &&
              stop.ref.chapter >= passage.chapter_start &&
              stop.ref.chapter <= passage.chapter_end,
          )
          const ref = candidate.stops[index]?.ref
          if (ref) return { journey: candidate, index, stop: candidate.stops[index], ref }
        }
      }
    }
    return null
  }, [todayReadings, journey])

  // 여정 전체의 길이 — 구간 칩의 숫자를 다 더하면 얼마인지
  const totalsText = useMemo(() => {
    const legs = journey.stops.slice(1).flatMap((stop, i) => {
      const from = PLACES[journey.stops[i].place]
      const to = PLACES[stop.place]
      return from && to ? [{ from, to, bySea: !!stop.sea }] : []
    })
    return totalsSentence(journeyTotalsOf(legs))
  }, [journey])

  // 여정 칩의 진척 — 여권을 열지 않아도 "어디를 다 걸었고 어디가 남았나"가 보이게
  const journeyProgress = useMemo(() => {
    const map = new Map<string, { done: number; total: number }>()
    for (const item of JOURNEYS) {
      const ids = uniquePlaceIds(item)
      map.set(item.id, { done: ids.filter((id) => visitedIds.has(id)).length, total: ids.length })
    }
    return map
  }, [visitedIds])

  // 여정이 열넷이라 칩 줄이 화면보다 길다 — 고른 칩(딥링크·다음 여정 카드로 바뀐 것 포함)이
  // 줄 밖에 있으면 가운데로 데려온다. 가로 스크롤은 값만 바꾼다(모바일은 smooth 를 무시한다)
  const tracksRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = tracksRef.current
    const chip = box?.querySelector<HTMLElement>('.atl-track--on')
    if (!box || !chip) return
    const boxRect = box.getBoundingClientRect()
    const chipRect = chip.getBoundingClientRect()
    if (chipRect.left >= boxRect.left + 12 && chipRect.right <= boxRect.right - 24) return
    const az = parseFloat(getComputedStyle(box).getPropertyValue('--az')) || 1
    box.scrollLeft +=
      (chipRect.left + chipRect.width / 2 - (boxRect.left + boxRect.width / 2)) / az
  }, [journey.id])

  // 목록 끝 배웅 카드가 권하는 다음 여정 — 성경의 시간 순서 그대로 둘.
  // 마지막 여정(로마로)에서는 처음으로 돌아간다(여정은 끊기지 않는다)
  const nextJourneys = useMemo(() => {
    const here = JOURNEYS.findIndex((item) => item.id === journey.id)
    return [1, 2].map((step) => JOURNEYS[(here + step) % JOURNEYS.length])
  }, [journey.id])

  // 아직 걸어보지 않았다면 진행 바는 비어 있어야 한다 — 전체가 그려진 상태와
  // "다 걸었다"는 다른 뜻이다
  const progressPct =
    !player.hasPlayed || journey.stops.length <= 1
      ? 0
      : Math.round((player.index / (journey.stops.length - 1)) * 100)

  const legPlaces =
    distanceLeg != null
      ? {
          from: PLACES[journey.stops[distanceLeg - 1].place],
          to: PLACES[journey.stops[distanceLeg].place],
          bySea: !!journey.stops[distanceLeg].sea,
        }
      : null

  /** 지점 목록 — 탭하면 그 지점으로 건너뛴다.
      ★재생 중에는 legProgress 가 매 프레임 바뀌어 이 화면이 통째로 다시 그려진다.
      목록까지 프레임마다 다시 만들면(항목 20개 × span 여러 개) 고정된 지도와 함께
      화면이 미세하게 떨린다 — 지점이 바뀔 때만 다시 만든다. */
  // 목록 memo 가 player 객체(매 렌더 새로 만들어진다) 대신 실제로 쓰는 값만 보게 한다
  const playerIndex = player.index
  const seekTo = player.seekTo

  const stopList = useMemo(
    () => (
      <ol className="atl-stops" style={{ '--atl-ink': journey.color } as CSSProperties}>
        {journey.stops.map((stop, i) => {
          const place = PLACES[stop.place]
          if (!place) return null
          const reached = i <= playerIndex
          const isCurrent = i === playerIndex
          const revisit = journey.stops.findIndex((s) => s.place === stop.place) !== i
          const prev = i > 0 ? PLACES[journey.stops[i - 1].place] : undefined
          const feel = prev ? distanceFeelOf(prev, place, !!stop.sea) : null
          return (
            <li key={`${stop.place}-${i}`} ref={isCurrent ? currentStopRef : undefined}>
              {/* 구간 거리 — 지점과 지점 사이에 끼워 "얼마나 멀었나"를 계속 보이게 */}
              {feel && feel.km >= 15 && (
                <button type="button" className="atl-leg-chip" onClick={() => setDistanceLeg(i)}>
                  <span className="material-icons-round text-[13px]">
                    {stop.sea ? 'sailing' : 'directions_walk'}
                  </span>
                  {formatKm(feel.km)}km · {feel.mode === 'sail' ? '뱃길' : '걸어서'} {feel.days}일
                  <span className="material-icons-round atl-leg-chip__more">expand_more</span>
                </button>
              )}

              <button
                type="button"
                className={`atl-stop${reached ? ' atl-stop--on' : ''}${
                  isCurrent ? ' atl-stop--current' : ''
                }`}
                onClick={() => seekTo(i)}
              >
                <span className="atl-stop__no">
                  {revisit ? (
                    <span className="material-icons-round text-[14px]">u_turn_left</span>
                  ) : (
                    placeOrder.get(stop.place)
                  )}
                </span>
                <span className="atl-stop__body">
                  <span className="atl-stop__head">
                    <span className="atl-stop__place">{placeLabel(place)}</span>
                    {visitedIds.has(stop.place) && (
                      <span
                        className="atl-stop__stamp"
                        style={{ color: journey.color }}
                        title="방문 도장"
                      >
                        <span className="material-icons-round text-[13px]">check_circle</span>
                      </span>
                    )}
                  </span>
                  <span className="atl-stop__title">{stop.title}</span>
                  <span className="atl-stop__narration">{stop.narration}</span>
                </span>
                <span
                  className="atl-stop__more"
                  onClick={(e) => {
                    e.stopPropagation()
                    openPlace(stop.place)
                  }}
                  role="button"
                  tabIndex={-1}
                  aria-label={`${placeLabel(place)} 자세히`}
                >
                  <span className="material-icons-round text-[18px]">info</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    ),
    [journey, playerIndex, seekTo, visitedIds, placeOrder, openPlace],
  )

  return (
    // 모바일에선 이 화면만 자체 스크롤러다 — 페이지 전체가 스크롤되면 지도가 위로
    // 사라져, 아래 지점 목록을 누를 때마다 다시 위로 올라가 확인해야 했다.
    // 앱 전역(#root overflow) 탓에 body 스크롤에는 sticky 가 붙지 않으므로,
    // 여기서 스크롤 컨테이너를 만들어 그 안에서 지도를 sticky 로 세운다.
    <div
      ref={shellRef}
      className="atl-page bg-[var(--app-canvas)] dark:bg-background-dark text-gray-900 dark:text-gray-100 page-stage"
    >
      <div className="lg:max-w-[1240px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-5 lg:pt-2 lg:pb-12">
        <BibleSideRail active="atlas" />

        <div className="atl-shell max-w-md mx-auto bg-background-light dark:bg-background-dark pb-bottomnav-safe lg:max-w-none lg:mx-0 lg:flex-1 lg:min-w-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:pb-6 lg:overflow-hidden">
          {/* 잉크(2026-12-19) — 여정 칩·지점 번호·걸어보기 버튼의 가장자리 결. 색은 남색이 아니라
              "지금 여정 색"(--atl-ink) 잉크다. 묵상 카드(#med-ink-goo / #med-ink-rough)와 같은 짜임.
              goo = 맺힌 방울(걸어보기), rough = 펜 선·마른 면(칩·보조 버튼), blot = 작은 둥근 방울(지점 번호) */}
          <svg width="0" height="0" className="atl-ink-defs" aria-hidden>
            <filter id="atl-ink-goo" x="-10%" y="-25%" width="120%" height="150%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="b" />
              <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="goo" />
              <feTurbulence type="fractalNoise" baseFrequency="0.1" numOctaves="1" seed="11" result="n" />
              <feDisplacementMap in="goo" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <filter id="atl-ink-rough" x="-6%" y="-22%" width="112%" height="144%">
              <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="5" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <filter id="atl-ink-blot" x="-25%" y="-25%" width="150%" height="150%">
              <feTurbulence type="fractalNoise" baseFrequency="0.13" numOctaves="2" seed="9" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="4.5" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </svg>
          {/* 페이지 헤드 — 타이틀·여권 진척·여정 선택을 한 블록으로 묶는다.
              예전엔 56px 고정 띠(17px 제목 + 부제 두 줄)에 칩 줄이 따로 떠 있어,
              PC에선 제목과 여권 사이가 통째로 비고 모바일에선 두 줄이 눌려 보였다.
              ★판(유리)도 헤어라인도 없다 — 배경 그림 위에 halo 로 선 제목·칩이다.
              껍데기 폭의 유리판은 --atl-gut 만큼 들여 앉은 지도·요약 카드와 좌우선이
              어긋나는 사각 박스가 되어 폐기했다(Atlas.css .atl-head 주석). */}
          <div className="atl-head">
            <div className="atl-head__row">
              {/* ★lg:hidden 은 쓰지 않는다 — Tailwind 유틸리티와 .atl-head__back 은
                  특이도가 같고, 라우트 청크인 Atlas.css 가 나중에 실려 display:flex 가
                  이겼다(PC에 없어야 할 뒤로가기가 보이던 원인). 숨김은 CSS 에서 한다 */}
              <button
                onClick={() => navigate('/bible')}
                className="atl-head__back"
                aria-label="성경으로 돌아가기"
              >
                <span className="material-icons-round">arrow_back</span>
              </button>
              <div className="atl-head__titles">
                <h1 className="atl-head__title">지도여행</h1>
                <p className="atl-head__sub">말씀이 실제로 걸어간 길</p>
              </div>
              {/* 도장 수는 버튼 안에 있다 — 여권 버튼에 이유를 만들어 주는 값이
                  버튼 밖에 따로 떠 있으면 헤더 오른쪽이 두 덩어리로 갈린다 */}
              <button
                type="button"
                className="atl-passport-btn"
                style={{ '--atl-ink': journey.color } as CSSProperties}
                onClick={() => setShowPassport(true)}
                aria-label={`여권 열기 — 도장 ${totalVisited}/${ALL_JOURNEY_PLACE_IDS.length}`}
              >
                <span className="material-icons-outlined">approval</span>
                여권
                <span className="atl-passport-btn__count">
                  {totalVisited}
                  <span className="atl-passport-btn__total">/{ALL_JOURNEY_PLACE_IDS.length}</span>
                </span>
              </button>
            </div>

            {/* 여정 선택 */}
            <div className="atl-tracks" ref={tracksRef}>
              {JOURNEYS.map((item) => {
                const on = item.id === journey.id
                const progress = journeyProgress.get(item.id)
                const done = progress?.done ?? 0
                const total = progress?.total ?? 0
                const complete = total > 0 && done === total
                // 고른 칩은 여정 색 잉크로 채워지므로(map.css .atl-track--on) 안의 표시는 흰색
                const mark = on ? '#fff' : item.color
                return (
                  // 활성 칩의 잉크 색은 여정 색에서 뽑는다 — brand(파랑)를 섞으면
                  // 주황·초록 여정에서 한 칩에 액센트가 둘로 갈린다
                  <button
                    key={item.id}
                    type="button"
                    className={`atl-track${on ? ' atl-track--on' : ''}`}
                    style={on ? ({ '--atl-ink': item.color } as CSSProperties) : undefined}
                    onClick={() => selectJourney(item.id)}
                    title={done > 0 ? `도장 ${done}/${total}` : undefined}
                  >
                    {/* 점 = 아직 / 고리 = 걷는 중(채워진 만큼) / 체크 = 완주.
                        색은 셋 다 여정 색이라 노선 식별자 노릇은 그대로다 */}
                    {complete ? (
                      <span
                        className="material-icons-round atl-track__check"
                        style={{ color: mark }}
                        aria-label="완주"
                        role="img"
                      >
                        check_circle
                      </span>
                    ) : done > 0 ? (
                      <span
                        className="atl-track__ring"
                        style={
                          {
                            '--atl-ring': mark,
                            '--atl-ring-p': `${Math.round((done / total) * 100)}%`,
                          } as CSSProperties
                        }
                        aria-hidden
                      />
                    ) : (
                      <span className="atl-track__dot" style={{ background: mark }} />
                    )}
                    {item.short}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 지도 판 + 지점 목록 — PC(lg+)에선 나란히 놓아 목록을 눌러도 지도가
              그대로 보인다. 모바일에선 위아래로 쌓이고, 지도 덩어리가 sticky 로 남는다. */}
          <div className="atl-body">
            <div className="atl-pane-map">
              {/* 지도와 재생 컨트롤(퀴즈 중엔 문제 패널)은 한 덩어리로 붙어 있어야 한다 —
                  퀴즈의 답은 지도의 핀을 누르는 것이라 문제와 지도가 함께 보여야 한다 */}
              <div ref={stickyRef} className={`atl-sticky${stuck ? ' atl-sticky--stuck' : ''}`}>
                <div className="atl-stage">
                  <MapCanvas
                    journey={journey}
                    revealedIndex={player.index}
                    legProgress={player.legProgress}
                    traveling={player.playing}
                    activePlaceId={activePlaceId}
                    onSelectPlace={handlePinTap}
                    visitedPlaceIds={visitedIds}
                    quizChoices={quiz.active && quiz.current ? quiz.current.choices : null}
                    quizRevealed={
                      quiz.current && quiz.picked
                        ? { answer: quiz.current.answer, picked: quiz.picked }
                        : null
                    }
                    quizAnchor={quizAnchor}
                  />

                  {/* 진행 바 — 지도와 자막을 가르는 선을 겸하고, 끌어서 지점을 오간다 */}
                  <SeekBar
                    count={journey.stops.length}
                    index={player.index}
                    started={player.hasPlayed}
                    pct={progressPct}
                    color={journey.color}
                    onSeek={player.seekTo}
                  />

                  {/* 자막 — 걸어본 뒤에는 지금 지점, 그 전에는 여정 훅.
                      ★지도 위 검은 스크림이 아니라 지도 아래에 덧댄 판이다. 모바일
                      지도는 영화 화면만큼 크지 않아, 스크림이 아래 1/3 을 먹고 그
                      밑에서 여백 삽화가 글자 뒤로 비쳤다.
                      퀴즈 중에는 문제 패널이 아래에 있으므로 자막을 비운다 */}
                  <div
                    className={`atl-caption${player.hasPlayed ? ' atl-caption--nav' : ''}`}
                    hidden={quiz.active}
                  >
                    {player.hasPlayed ? (
                      <>
                        {/* 한 걸음씩 — 자동 재생의 멈춤(1초 남짓)은 자막 두 줄을 읽기에 빠듯하다.
                            자막 양옆에 두어 "지금 지점"을 넘기는 손잡이로 읽히게 한다 */}
                        <button
                          type="button"
                          className="atl-caption__step"
                          onClick={() => stepBy(-1)}
                          disabled={player.index <= 0}
                          aria-label="이전 지점"
                        >
                          <span className="material-icons-round">chevron_left</span>
                        </button>
                        <div className="atl-caption__main" aria-live="polite">
                          <span className="atl-caption__where" style={{ color: journey.color }}>
                            <span className="atl-caption__place">
                              {currentPlace ? placeLabel(currentPlace) : ''}
                            </span>
                            <span className="atl-caption__count">
                              {player.index + 1}/{journey.stops.length}
                            </span>
                            {/* 이 지점의 본문으로 곧장 — 예전엔 ⓘ 로 시트를 열고 사건을 눌러야 했다 */}
                            {currentStop?.ref && (
                              <button
                                type="button"
                                className="atl-caption__ref"
                                onClick={() => currentStop.ref && openRef(currentStop.ref)}
                                aria-label={`${currentStop.ref.label} 본문 읽기`}
                              >
                                <span className="material-icons-round" aria-hidden>
                                  menu_book
                                </span>
                                {currentStop.ref.label}
                              </button>
                            )}
                          </span>
                          <span className="atl-caption__text">{currentStop?.narration}</span>
                        </div>
                        <button
                          type="button"
                          className="atl-caption__step"
                          onClick={() => stepBy(1)}
                          disabled={player.index >= lastIndex}
                          aria-label="다음 지점"
                        >
                          <span className="material-icons-round">chevron_right</span>
                        </button>
                      </>
                    ) : (
                      <div className="atl-caption__main" aria-live="polite">
                        {resumeOffer != null && (
                          <span className="atl-caption__where" style={{ color: journey.color }}>
                            지난번엔 {resumeOffer + 1}번째 지점
                            {PLACES[journey.stops[resumeOffer].place]
                              ? ` · ${placeLabel(PLACES[journey.stops[resumeOffer].place])}`
                              : ''}
                            까지 걸었어요
                          </span>
                        )}
                        <span className="atl-caption__text atl-caption__text--hook">
                          {journey.hook}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 퀴즈 중에는 재생 컨트롤 대신 문제 패널이 온다 */}
                {quiz.active ? (
                  <QuizPanel quiz={quiz} color={journey.color} />
                ) : (
                  <div className="atl-controls">
                    <button
                      type="button"
                      className="atl-play"
                      style={{ '--atl-ink': journey.color } as CSSProperties}
                      onClick={
                        resumeOffer != null ? () => player.playFrom(resumeOffer) : player.toggle
                      }
                    >
                      {/* 잉크 면 + 막 맺힌 방울 — 둘이 goo 필터 안에서 한 덩어리로 붙는다 */}
                      <span className="atl-play__blot" aria-hidden>
                        <i className="atl-play__body" />
                        <i className="atl-play__drop" />
                      </span>
                      <span className="material-icons-round text-[22px]">
                        {player.playing ? 'pause' : player.finished ? 'replay' : 'play_arrow'}
                      </span>
                      {player.playing
                        ? '멈추기'
                        : player.finished
                          ? '다시 걷기'
                          : resumeOffer != null
                            ? '이어 걷기'
                            : '걸어보기'}
                    </button>
                    {/* 걷는 속도 — 누를 때마다 느리게 → 보통 → 빠르게. 기기에 기억된다 */}
                    <button
                      type="button"
                      className="atl-ghost atl-ghost--speed"
                      onClick={player.cycleSpeed}
                      aria-label={`걷는 속도 ${SPEED_LABEL[player.speed]} — 누르면 바뀝니다`}
                      title="걷는 속도"
                    >
                      <span className="material-icons-round" aria-hidden>
                        speed
                      </span>
                      {SPEED_LABEL[player.speed]}
                    </button>
                    {resumeOffer != null ? (
                      // 이어 걷기를 권하는 동안에는 "처음부터"가 이 자리에 선다
                      <button type="button" className="atl-ghost" onClick={player.restart}>
                        처음부터
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="atl-ghost"
                        onClick={player.skipToEnd}
                        disabled={player.finished}
                      >
                        전체 보기
                      </button>
                    )}
                    <button
                      type="button"
                      className="atl-ghost atl-ghost--quiz"
                      onClick={startQuiz}
                      aria-label="지도 퀴즈"
                      title="지도 퀴즈"
                    >
                      <span className="material-icons-outlined">quiz</span>
                    </button>
                  </div>
                )}
              </div>

              {/* 여정 요약 — 예전엔 같은 내용이 우측 레일 카드에도 있었다.
                  레일 자리는 지점 목록이 쓰므로 여정 제목까지 여기로 합친다 */}
              <div className="atl-summary">
                <div className="atl-meta">
                  <span className="atl-meta__era">{journey.era}</span>
                  <span className="atl-meta__dot" aria-hidden>
                    ·
                  </span>
                  <span>{journey.scripture}</span>
                  <span className="atl-meta__dot" aria-hidden>
                    ·
                  </span>
                  <span
                    className={journeyComplete ? 'atl-meta__done' : undefined}
                    style={journeyComplete ? { color: journey.color } : undefined}
                  >
                    도장 {visitedInJourney}/{journeyPlaceIds.length}
                  </span>
                </div>
                <h2 className="atl-subtitle">{journey.title}</h2>
                <p className="atl-tagline">{journey.subtitle}</p>
                {/* 여정 전체의 길이 — 지점을 이은 직선거리라 실제 길은 이보다 길다 */}
                <p className="atl-total" title="지점과 지점을 이은 직선거리를 더한 값입니다">
                  <span className="material-icons-round" aria-hidden>
                    directions_walk
                  </span>
                  {totalsText}
                </p>
                {/* 오늘 읽기(읽기 플랜)에 이 지도의 지점이 들어 있으면 그 자리로 */}
                {todayStop && (
                  <button
                    type="button"
                    className="atl-story-link atl-story-link--today"
                    style={{ color: todayStop.journey.color }}
                    onClick={() => goToStop(todayStop.journey, todayStop.index)}
                  >
                    <span className="material-icons-round" aria-hidden>
                      today
                    </span>
                    <span className="atl-story-link__text">
                      오늘 읽는 {chapterLabel(todayStop.ref)}
                      {todayStop.journey.id !== journey.id ? ` · ${todayStop.journey.short}` : ''} ·{' '}
                      {PLACES[todayStop.stop.place] ? placeLabel(PLACES[todayStop.stop.place]) : ''} 「
                      {todayStop.stop.title}」
                    </span>
                    <span className="material-icons-round" aria-hidden>
                      chevron_right
                    </span>
                  </button>
                )}
                {/* 바울의 여정 — 그 시기를 다룬 이야기(처음 만나는 성경 특별편 '바울의 길')로 */}
                {PAUL_BY_JOURNEY[journey.id] && (
                  <button
                    type="button"
                    className="atl-story-link"
                    style={{ color: journey.color }}
                    onClick={() => navigate(`/bible/story/${PAUL_BY_JOURNEY[journey.id].episodeId}`)}
                  >
                    <span className="material-icons-round" aria-hidden>auto_stories</span>
                    <span className="atl-story-link__text">
                      이 길의 이야기 · 바울의 길 {PAUL_BY_JOURNEY[journey.id].no}편 「{PAUL_BY_JOURNEY[journey.id].title}」
                    </span>
                    <span className="material-icons-round" aria-hidden>chevron_right</span>
                  </button>
                )}
              </div>
            </div>

            {/* 지점 목록 — 탭하면 그 지점으로 건너뛴다 */}
            <div className="atl-pane-list" ref={listRef}>
              <div className="atl-list-head">
                <span className="atl-list-head__title">지점 {journey.stops.length}</span>
                <span className="atl-list-head__hint">누르면 지도가 그곳으로 갑니다</span>
              </div>

              {stopList}

              {/* 사용법 — 예전 우측 레일 카드. 목록 아래 꼬리에 둔다(PC 전용) */}
              <section className="atl-rail-card atl-rail-card--tip atl-tips-card">
                <p className="atl-rail-card__eyebrow">이렇게 보세요</p>
                <ul className="atl-tips">
                  <li>
                    <span className="material-icons-round">play_arrow</span>
                    <span>걸어보기를 누르면 경로가 순서대로 그려지고, 도착한 곳마다 여권에 도장이 찍힙니다.</span>
                  </li>
                  <li>
                    <span className="material-icons-round">place</span>
                    <span>핀을 누르면 그곳에서 일어난 일과 읽을 본문이 열립니다.</span>
                  </li>
                  <li>
                    <span className="material-icons-round">directions_walk</span>
                    <span>구간 거리를 누르면 우리 교회 기준으로 얼마나 먼지 보여 줍니다.</span>
                  </li>
                  <li>
                    <span className="material-icons-round">chevron_right</span>
                    <span>자막 양옆 화살표(키보드 ← →)로 한 걸음씩, 스페이스로 걷기·멈추기.</span>
                  </li>
                  <li>
                    <span className="material-icons-round">sailing</span>
                    <span>점선은 바닷길, 실선은 걸어간 길입니다.</span>
                  </li>
                </ul>
              </section>

              {/* 여정 끝 — 배웅.
                  목록의 마지막 지점 다음은 원래 빈 여백이었다. 다 걸어온 사람에게
                  "여기까지 왔다"를 말해 주고, 곧바로 다음 여정을 고르게 한다.
                  카드 밖(배경 위)에 두어 목자가 잘리지 않고 전신으로 선다. */}
              <section className="atl-farewell">
                <p className="atl-farewell__lead">여기까지 걸어왔습니다</p>
                <p className="atl-farewell__sub">
                  {journey.title} · 지점 {journeyPlaceIds.length}곳 · 도장 {visitedInJourney}/
                  {journeyPlaceIds.length}
                  <br />
                  {totalsText}
                </p>

                <div className="atl-farewell__row">
                  <img
                    className="atl-farewell__art"
                    src={shepherdUrl}
                    alt=""
                    aria-hidden
                    /* 목록 한참 아래에 선 그림이다 — 첫 화면의 지도·배경과 대역폭을 다투지 않게 */
                    loading="lazy"
                    decoding="async"
                  />

                  <div className="atl-farewell__next">
                    <p className="atl-farewell__label">다음 여정</p>
                    {nextJourneys.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="atl-next"
                        onClick={() => selectJourney(item.id)}
                      >
                        <span className="atl-next__dot" style={{ background: item.color }} />
                        <span className="atl-next__text">
                          <span className="atl-next__title">{item.short}</span>
                          <span className="atl-next__sub">{item.subtitle}</span>
                        </span>
                        <span className="material-icons-round atl-next__go">chevron_right</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      className="atl-next atl-next--passport"
                      onClick={() => setShowPassport(true)}
                    >
                      <span className="material-icons-outlined atl-next__stamp">approval</span>
                      <span className="atl-next__text">
                        <span className="atl-next__title">여권 보기</span>
                        <span className="atl-next__sub">
                          도장 {totalVisited}/{ALL_JOURNEY_PLACE_IDS.length}
                        </span>
                      </span>
                      <span className="material-icons-round atl-next__go">chevron_right</span>
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>

      {activePlace && (
        <PlaceSheet
          place={activePlace}
          order={placeOrder.get(activePlace.id)}
          color={journey.color}
          currentJourneyId={journey.id}
          onOpenJourney={(id) => {
            setActivePlaceId(null)
            selectJourney(id)
          }}
          onClose={() => setActivePlaceId(null)}
        />
      )}

      {legPlaces?.from && legPlaces.to && (
        <DistanceSheet
          from={legPlaces.from}
          to={legPlaces.to}
          bySea={legPlaces.bySea}
          color={journey.color}
          onClose={() => setDistanceLeg(null)}
        />
      )}

      {showPassport && (
        <PassportSheet
          visitedIds={visitedIds}
          quizPerfectIds={quizPerfectIds}
          onOpenJourney={(id) => {
            setShowPassport(false)
            selectJourney(id)
          }}
          onClose={() => setShowPassport(false)}
        />
      )}

      <BibleBottomNav active="atlas" />
    </div>
  )
}

export default AtlasMap
