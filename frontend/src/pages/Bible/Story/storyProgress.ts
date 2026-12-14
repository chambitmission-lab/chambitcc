import { useCallback, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getStoryProgress, markStoryEpisodeRead } from '../../../api/bibleStory'
import { isAuthenticated } from '../../../utils/auth'
import { scheduleTitleEvaluation } from '../../../utils/titleUnlockBus'
import { sessionStore } from '../../../utils/tokenStore'
import { safeStorage } from '../../../utils/safeStorage'

// 스토리 모드 진행 상태 — 읽은 에피소드 id 목록.
//
// 로그인 사용자는 서버(bible_story_progress)가 단일 출처다.
// 예전에는 localStorage 뿐이라 세션이 만료돼 user_username 이 사라지거나
// (iOS 홈화면 PWA 의 7일 ITP 정리처럼) 브라우저가 저장소를 비우면 42화 진행이
// 통째로 사라졌다. 그 재발을 막는 것이 서버 저장의 이유다.
//
// 비로그인(게스트)은 계정이 없으니 여전히 기기 로컬에만 남는다. 로그인 시
// 게스트 기록을 서버로 합치지는 않는다(로그인 이후 기록만 영속).
const GUEST_READ_KEY = 'bible-story-read-v1'
// 완주 축하 연출은 한 번만 (연출 상태라 로컬 보관)
const CELEBRATED_KEY = 'bible-story-celebrated-v1'

export const STORY_PROGRESS_KEY = ['bible', 'story-progress'] as const

// 특별편 화 id 접두사 — 같은 진행 저장소를 쓰지만 본편 42화 진행·완주에는 세지 않는다.
// 약속의 실 'promise-' · 바울의 길 'paul-'(본편 9막 'paul' 화는 하이픈이 없어 본편으로 남는다).
// 백엔드 칭호 집계(titles/registry.STORY_SPECIAL_ID_PREFIXES)도 같은 접두사로 거른다.
export const SPECIAL_ID_PREFIXES = ['promise-', 'paul-'] as const

export const isMainEpisodeId = (id: string): boolean =>
  !SPECIAL_ID_PREFIXES.some(prefix => id.startsWith(prefix))

/** 본편(42화) 중 읽은 화 수 — 화 데이터를 import 하지 않아 허브 청크가 가볍게 유지된다 */
export const countMainRead = (ids: Iterable<string>): number => {
  let n = 0
  for (const id of ids) if (isMainEpisodeId(id)) n++
  return n
}

const userKey = (base: string): string => {
  try {
    const username = sessionStore.get('username')
    return username ? `${base}:${username}` : base
  } catch {
    return base
  }
}

const loadGuestReadIds = (): Set<string> => {
  const arr = safeStorage.getJson(GUEST_READ_KEY)
  return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [])
}

// 저장 실패(시크릿 모드 등)는 조용히 무시 — 세션 내 상태로만 동작
const saveGuestReadIds = (ids: Set<string>) => {
  safeStorage.setJson(GUEST_READ_KEY, [...ids])
}

export const hasCelebrated = (): boolean => {
  try {
    return localStorage.getItem(userKey(CELEBRATED_KEY)) === '1'
  } catch {
    return true
  }
}

export const markCelebrated = () => {
  safeStorage.set(userKey(CELEBRATED_KEY), '1')
}

/**
 * 읽음 상태 훅 — 로그인이면 서버, 아니면 로컬.
 *
 * 서버 목록은 React Query 캐시를 공유하므로 지도/에피소드/성경 허브가 같은 값을 본다.
 * 읽음 처리는 낙관적 반영 후 POST(멱등) — 실패 시 재조회로 서버 상태에 맞춘다.
 */
export const useStoryProgress = (enabled: boolean = true) => {
  const authed = isAuthenticated()
  const queryClient = useQueryClient()

  const { data: serverIds, isError } = useQuery({
    queryKey: STORY_PROGRESS_KEY,
    queryFn: getStoryProgress,
    // enabled=false 면 서버 조회만 미룬다(캐시가 있으면 그대로 보인다) — /bible 장 화면처럼 진도를 안 쓰는 곳
    enabled: authed && enabled,
    staleTime: 1000 * 60 * 5,
  })

  const [guestIds, setGuestIds] = useState<Set<string>>(loadGuestReadIds)

  const readIds = useMemo(
    () => (authed ? new Set(serverIds ?? []) : guestIds),
    [authed, serverIds, guestIds]
  )
  // 서버 목록이 아직 안 왔는지 — 딥링크로 지도에 바로 들어오면 빈 목록으로 "1화부터 시작하기"를
  // 그렸다가 응답 뒤 "이어서 읽기"로 바뀌어 깜빡였다. 실패하면 빈 목록 그대로 보여 준다(막지 않는다)
  const ready = !authed || !enabled || serverIds !== undefined || isError

  const { mutate } = useMutation({
    mutationFn: markStoryEpisodeRead,
    // 멱등 POST 라 순단에는 재시도가 안전하다 — 여기서 놓치면 진행이 조용히 사라진다
    retry: 2,
    retryDelay: attempt => Math.min(1000 * 2 ** attempt, 8000),
    onSuccess: ids => {
      queryClient.setQueryData(STORY_PROGRESS_KEY, ids)
      // 마지막 42화 완주가 '초보 딱지 뗀 자' 해금으로 이어지므로, 읽기·플랜과 동일하게
      // 칭호 평가를 예약한다 (전역 TitleUnlockHost 가 팝업 처리)
      scheduleTitleEvaluation()
    },
    onError: () => {
      // 낙관적 반영을 서버 실제 상태로 되돌린다
      queryClient.invalidateQueries({ queryKey: STORY_PROGRESS_KEY })
    },
  })

  const markRead = useCallback(
    (id: string) => {
      if (!authed) {
        setGuestIds(prev => {
          if (prev.has(id)) return prev
          const next = new Set(prev)
          next.add(id)
          saveGuestReadIds(next)
          return next
        })
        return
      }

      const prev = queryClient.getQueryData<string[]>(STORY_PROGRESS_KEY)
      if (prev?.includes(id)) return
      queryClient.setQueryData<string[]>(STORY_PROGRESS_KEY, [...(prev ?? []), id])
      mutate(id)
    },
    [authed, mutate, queryClient]
  )

  return { readIds, markRead, ready }
}
