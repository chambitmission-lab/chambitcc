import { useCallback, useEffect, useRef, useState } from 'react'
import type { AtlasJourney } from './atlasTypes'
import { PLACES } from './data/places'
import { project } from './projection'
import { safeStorage } from '../../../utils/safeStorage'

/**
 * "걸어보기" 재생 엔진.
 *
 * 이 화면의 핵심 장치다. 글을 한 줄도 읽지 않아도 경로가 자라나는 것만 보면
 * 여정의 흐름이 들어오게 만드는 것이 목적이라, 두 가지를 지킨다.
 *  - 구간 길이에 따라 이동 시간이 달라진다 (먼 바닷길은 실제로 오래 걸린 느낌)
 *  - 지점에 도착하면 잠깐 멈춘다 (자막을 읽을 틈)
 *
 * 되짚어 가는 구간(이미 들른 장소)은 짧게 지나간다 — 같은 설명을 두 번
 * 기다리게 하면 지루해진다.
 */

const MIN_LEG_MS = 780
const MAX_LEG_MS = 2200
const DWELL_MS = 1100
const DWELL_REVISIT_MS = 600

/**
 * 걷는 속도 — 기본 속도는 자막 두 줄을 읽기에 빠듯하다는 사람이 있고(특히 어르신),
 * 두 번째 보는 사람에게는 느리다. 이동과 멈춤 시간을 같은 배율로 늘이고 줄인다.
 */
export type PlaySpeed = 'slow' | 'normal' | 'fast'
const SPEED_FACTOR: Record<PlaySpeed, number> = { slow: 0.55, normal: 1, fast: 1.8 }
const SPEED_ORDER: PlaySpeed[] = ['slow', 'normal', 'fast']
export const SPEED_LABEL: Record<PlaySpeed, string> = { slow: '느리게', normal: '보통', fast: '빠르게' }
// 기기 취향이라 계정이 아니라 기기에 둔다
const SPEED_KEY = 'bible-atlas-speed-v1'

const loadSpeed = (): PlaySpeed => {
  const saved = safeStorage.get(SPEED_KEY)
  return saved === 'slow' || saved === 'fast' ? saved : 'normal'
}

const prefersReducedMotion = () => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export interface JourneyPlayer {
  /** 도달한 지점 index */
  index: number
  /** index → index+1 구간의 진행도 0~1 */
  legProgress: number
  playing: boolean
  /** 한 번이라도 재생했는가 — 첫 화면의 문구를 가른다 */
  hasPlayed: boolean
  /** 재생을 마치고 마지막 지점에 서 있는가 */
  finished: boolean
  toggle: () => void
  play: () => void
  pause: () => void
  restart: () => void
  skipToEnd: () => void
  /** 특정 지점으로 건너뛰기 (목록에서 탭) */
  seekTo: (index: number) => void
  /** 그 지점부터 걷기 시작 (이어 걷기) */
  playFrom: (index: number) => void
  speed: PlaySpeed
  /** 느리게 → 보통 → 빠르게 → 느리게 */
  cycleSpeed: () => void
}

interface JourneyPlayerOptions {
  /**
   * 걸어서 지점에 닿았을 때(출발점 포함). 건너뛰기(seekTo·skipToEnd)에서는 부르지 않는다 —
   * "걸어서 도착한 곳"에만 도장을 찍기 위한 자리다.
   */
  onArrive?: (index: number) => void
}

export const useJourneyPlayer = (
  journey: AtlasJourney,
  options: JourneyPlayerOptions = {},
): JourneyPlayer => {
  const last = journey.stops.length - 1
  const [index, setIndex] = useState(last)
  const [legProgress, setLegProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [hasPlayed, setHasPlayed] = useState(false)
  const [speed, setSpeed] = useState<PlaySpeed>(loadSpeed)

  // 재생 루프는 매 프레임 도는 rAF 라, 바뀔 수 있는 값은 ref 로 읽는다(루프를 다시 걸지 않게)
  const speedRef = useRef(SPEED_FACTOR[speed])
  const onArriveRef = useRef(options.onArrive)
  useEffect(() => {
    speedRef.current = SPEED_FACTOR[speed]
    onArriveRef.current = options.onArrive
  })

  // 구간별 이동 시간 — 지도상 거리에 비례
  const legDurations = useRef<number[]>([])
  useEffect(() => {
    legDurations.current = journey.stops.slice(1).map((stop, i) => {
      const a = PLACES[journey.stops[i].place]
      const b = PLACES[stop.place]
      if (!a || !b) return MIN_LEG_MS
      const pa = project(a.lat, a.lng)
      const pb = project(b.lat, b.lng)
      const d = Math.hypot(pb.x - pa.x, pb.y - pa.y)
      return Math.min(Math.max(700 + d * 6, MIN_LEG_MS), MAX_LEG_MS)
    })
  }, [journey])

  // 여정이 바뀌면 처음 상태(전체 공개)로
  useEffect(() => {
    setIndex(journey.stops.length - 1)
    setLegProgress(0)
    setPlaying(false)
    setHasPlayed(false)
  }, [journey])

  const rafRef = useRef(0)
  const stateRef = useRef({ index: last, leg: 0, dwellLeft: 0, prevTs: 0 })

  // 지금 들고 있는 index·playing 이 어느 여정의 것인가
  const settledJourneyRef = useRef(journey)

  useEffect(() => {
    // ★여정이 바뀐 첫 렌더에서는 index·playing 이 아직 앞 여정의 값이다(초기화는 위 effect 가
    //   방금 예약했다). 그 값으로 루프를 돌리면 새 여정의 엉뚱한 지점에 "도착"을 알린다.
    if (settledJourneyRef.current !== journey) {
      settledJourneyRef.current = journey
      cancelAnimationFrame(rafRef.current)
      return
    }
    if (!playing) {
      cancelAnimationFrame(rafRef.current)
      return
    }
    stateRef.current.index = index
    stateRef.current.leg = legProgress
    stateRef.current.prevTs = 0
    // 지점에 서서 출발하는 것이면 그 자리도 "걸어서 닿은 곳"이다 (구간 중간에서 재개하면 아니다)
    if (legProgress === 0) onArriveRef.current?.(index)

    const tick = (ts: number) => {
      const s = stateRef.current
      // 탭 복귀 시 점프 방지(64ms 상한) 뒤에 속도 배율을 곱한다
      const dt = (s.prevTs ? Math.min(ts - s.prevTs, 64) : 0) * speedRef.current
      s.prevTs = ts

      if (s.index >= last) {
        setPlaying(false)
        return
      }

      if (s.dwellLeft > 0) {
        s.dwellLeft -= dt
      } else {
        const duration = legDurations.current[s.index] ?? MIN_LEG_MS
        s.leg += dt / duration
        if (s.leg >= 1) {
          s.index += 1
          s.leg = 0
          // 이미 들렀던 장소면 짧게 — 되짚어 가는 길
          const placeId = journey.stops[s.index]?.place
          const firstVisit =
            journey.stops.findIndex((stop) => stop.place === placeId) === s.index
          s.dwellLeft = firstVisit ? DWELL_MS : DWELL_REVISIT_MS
          setIndex(s.index)
          setLegProgress(0)
          onArriveRef.current?.(s.index)
          if (s.index >= last) {
            setPlaying(false)
            return
          }
        } else {
          setLegProgress(s.leg)
        }
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
    // index/legProgress 는 시작 시점 값만 필요하다 — 매 프레임 재구독하면 안 된다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, journey, last])

  const play = useCallback(() => {
    setHasPlayed(true)
    if (prefersReducedMotion()) {
      setIndex(last)
      setLegProgress(0)
      return
    }
    setIndex((prev) => {
      // 끝에서 다시 누르면 처음부터
      if (prev >= last) {
        setLegProgress(0)
        return 0
      }
      return prev
    })
    setPlaying(true)
  }, [last])

  const pause = useCallback(() => setPlaying(false), [])

  const toggle = useCallback(() => {
    if (playing) pause()
    else play()
  }, [playing, pause, play])

  const restart = useCallback(() => {
    setHasPlayed(true)
    setIndex(0)
    setLegProgress(0)
    setPlaying(!prefersReducedMotion())
  }, [])

  const skipToEnd = useCallback(() => {
    setHasPlayed(true)
    setPlaying(false)
    setIndex(last)
    setLegProgress(0)
  }, [last])

  const seekTo = useCallback(
    (next: number) => {
      setHasPlayed(true)
      setPlaying(false)
      setIndex(Math.min(Math.max(next, 0), last))
      setLegProgress(0)
    },
    [last]
  )

  const playFrom = useCallback(
    (from: number) => {
      const start = Math.min(Math.max(from, 0), last)
      setHasPlayed(true)
      setIndex(start)
      setLegProgress(0)
      // 모션을 줄인 기기에서는 그 지점에 세워만 둔다 — 한 걸음씩 버튼으로 이어 간다
      setPlaying(!prefersReducedMotion() && start < last)
    },
    [last]
  )

  const cycleSpeed = useCallback(() => {
    setSpeed((prev) => {
      const next = SPEED_ORDER[(SPEED_ORDER.indexOf(prev) + 1) % SPEED_ORDER.length]
      safeStorage.set(SPEED_KEY, next)
      return next
    })
  }, [])

  return {
    index,
    legProgress,
    playing,
    hasPlayed,
    finished: hasPlayed && index >= last && !playing,
    toggle,
    play,
    pause,
    restart,
    skipToEnd,
    seekTo,
    playFrom,
    speed,
    cycleSpeed,
  }
}
