import { useCallback, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { getAtlasProgress, markAtlasPlaceVisited } from '../../../api/bibleAtlas'
import { isAuthenticated } from '../../../utils/auth'
import { scheduleTitleEvaluation } from '../../../utils/titleUnlockBus'
import { sessionStore } from '../../../utils/tokenStore'
import { safeStorage } from '../../../utils/safeStorage'

// 지도여행 방문 기록 — 여권에 찍히는 도장.
//
// 로그인 사용자는 서버(bible_atlas_progress)가 단일 출처다. 모아 온 도장이
// 브라우저 저장소 정리(iOS 홈화면 PWA 의 7일 ITP 등)로 사라지면 이 기능의
// 의미가 통째로 없어지기 때문이다 — 스토리 모드(storyProgress.ts)와 같은 이유,
// 같은 구조로 맞췄다.
//
// 비로그인(게스트)은 계정이 없으니 기기 로컬에만 남는다. 로그인 시 게스트
// 기록을 서버로 합치지는 않는다(로그인 이후 기록만 영속).
const GUEST_VISITED_KEY = 'bible-atlas-visited-v1'
// 여정 완주 축하 연출은 여정당 한 번만 (연출 상태라 로컬 보관)
const CELEBRATED_KEY = 'bible-atlas-celebrated-v1'
// 여정별로 마지막에 서 있던 지점 — "이어 걷기" (기기 로컬. 어디까지 봤는지는 기기마다 다른 게 자연스럽다)
const RESUME_KEY = 'bible-atlas-resume-v1'
// 지도 퀴즈를 전부 맞힌 여정 — 여권의 별 도장 (기기 로컬)
const QUIZ_PERFECT_KEY = 'bible-atlas-quiz-perfect-v1'

export const ATLAS_PROGRESS_KEY = ['bible', 'atlas-progress'] as const
const PROGRESS_STALE_MS = 1000 * 60 * 5

/** 로그인 사용자의 방문 기록을 청크와 나란히 받아 둔다 — useAtlasProgress 와 같은 키·staleTime 이라
 *  화면이 뜨면 캐시를 그대로 이어받는다. 호출부(routePreload)가 로그인 여부를 가린다 */
export const prefetchAtlasProgress = (qc: QueryClient): void => {
  void qc.prefetchQuery({ queryKey: ATLAS_PROGRESS_KEY, queryFn: getAtlasProgress, staleTime: PROGRESS_STALE_MS })
}

const userKey = (base: string): string => {
  try {
    const username = sessionStore.get('username')
    return username ? `${base}:${username}` : base
  } catch {
    return base
  }
}

/** 저장된 문자열 배열을 Set 으로 — 없거나 깨졌으면 빈 Set */
const loadStringSet = (key: string): Set<string> => {
  const arr = safeStorage.getJson(key)
  return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [])
}

const loadGuestVisited = (): Set<string> => loadStringSet(GUEST_VISITED_KEY)

// 저장 실패(시크릿 모드 등)는 조용히 무시 — 세션 내 상태로만 동작
const saveGuestVisited = (ids: Set<string>) => {
  safeStorage.setJson(GUEST_VISITED_KEY, [...ids])
}

const loadCelebrated = (): Set<string> => loadStringSet(userKey(CELEBRATED_KEY))

/** 이 여정의 완주 축하를 이미 봤는가 */
export const hasCelebratedJourney = (journeyId: string): boolean =>
  loadCelebrated().has(journeyId)

export const markJourneyCelebrated = (journeyId: string) => {
  const next = loadCelebrated()
  next.add(journeyId)
  safeStorage.setJson(userKey(CELEBRATED_KEY), [...next])
}

const loadResumeMap = (): Record<string, number> => {
  const raw = safeStorage.getJson(userKey(RESUME_KEY))
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, number> = {}
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0) out[id] = value
  }
  return out
}

/** 이 여정에서 지난번에 서 있던 지점 index — 없으면 null */
export const loadResume = (journeyId: string): number | null => loadResumeMap()[journeyId] ?? null

/** 지금 서 있는 지점을 기억한다. null 이면 지운다(끝까지 걸었을 때) */
export const saveResume = (journeyId: string, index: number | null) => {
  const map = loadResumeMap()
  if (index == null) {
    if (!(journeyId in map)) return
    delete map[journeyId]
  } else {
    if (map[journeyId] === index) return
    map[journeyId] = index
  }
  safeStorage.setJson(userKey(RESUME_KEY), map)
}

/** 지도 퀴즈를 전부 맞힌 여정들 */
export const loadQuizPerfect = (): Set<string> => loadStringSet(userKey(QUIZ_PERFECT_KEY))

export const markQuizPerfect = (journeyId: string) => {
  const next = loadQuizPerfect()
  if (next.has(journeyId)) return
  next.add(journeyId)
  safeStorage.setJson(userKey(QUIZ_PERFECT_KEY), [...next])
}

/**
 * 방문 상태 훅 — 로그인이면 서버, 아니면 로컬.
 *
 * 방문 처리는 낙관적 반영 후 POST(멱등) — 실패 시 재조회로 서버 상태에 맞춘다.
 */
export const useAtlasProgress = () => {
  const authed = isAuthenticated()
  const queryClient = useQueryClient()

  const { data: serverIds } = useQuery({
    queryKey: ATLAS_PROGRESS_KEY,
    queryFn: getAtlasProgress,
    enabled: authed,
    staleTime: PROGRESS_STALE_MS,
  })

  const [guestIds, setGuestIds] = useState<Set<string>>(loadGuestVisited)

  const visitedIds = useMemo(
    () => (authed ? new Set(serverIds ?? []) : guestIds),
    [authed, serverIds, guestIds]
  )

  const { mutate } = useMutation({
    mutationFn: markAtlasPlaceVisited,
    // 멱등 POST 라 순단에는 재시도가 안전하다 — 여기서 놓치면 도장이 조용히 사라진다
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    onSuccess: (ids) => {
      // ★응답으로 덮어쓰지 않고 합친다. 걸어보기는 도착할 때마다 도장을 찍어 요청이
      //   잇달아 나가는데, 앞선 요청의 응답(그 시점의 목록)이 뒤에 낙관적으로 더한
      //   도장을 잠깐 지웠다가 다음 응답에서 되살아나 핀의 체크가 깜빡였다
      queryClient.setQueryData<string[]>(ATLAS_PROGRESS_KEY, (prev) => [
        ...new Set([...(prev ?? []), ...ids]),
      ])
      // 읽기·플랜·스토리와 동일하게 칭호 평가를 예약한다 (전역 TitleUnlockHost 가 팝업 처리)
      scheduleTitleEvaluation()
    },
    onError: () => {
      // 낙관적 반영을 서버 실제 상태로 되돌린다
      queryClient.invalidateQueries({ queryKey: ATLAS_PROGRESS_KEY })
    },
  })

  const markVisited = useCallback(
    (placeId: string) => {
      if (!authed) {
        setGuestIds((prev) => {
          if (prev.has(placeId)) return prev
          const next = new Set(prev)
          next.add(placeId)
          saveGuestVisited(next)
          return next
        })
        return
      }

      const prev = queryClient.getQueryData<string[]>(ATLAS_PROGRESS_KEY)
      if (prev?.includes(placeId)) return
      queryClient.setQueryData<string[]>(ATLAS_PROGRESS_KEY, [...(prev ?? []), placeId])
      mutate(placeId)
    },
    [authed, mutate, queryClient]
  )

  return { visitedIds, markVisited }
}
