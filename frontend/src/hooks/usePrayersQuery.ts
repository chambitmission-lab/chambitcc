// React Query를 사용한 Prayer 데이터 관리
import { useEffect, useRef } from 'react'
import { markPostcardSent } from '../components/share/sharePostcardsShared'
import { useMutation, useQueryClient, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  fetchPrayers,
  createPrayer,
  fetchPrayerDetail,
  answerPrayer,
  updatePrayerAnswer,
  cancelPrayerAnswer,
} from '../api/prayer'
import { usePrayerToggle } from './usePrayerToggle'
import { invalidateGroupStats } from './useGroups'
import type { MutationFeedback } from './mutationFeedback'
import type { PrayerListCache } from '../types/queryCache'
import { getCurrentUser } from '../utils/auth'
import { createRetry } from '../config/queryClient'
import { refetchIfFewPages, trimInfiniteQuery } from '../utils/infiniteQueryTrim'
import { preserveListOrder } from '../utils/preserveListOrder'
import type { RequestPriority } from '../api/utils/request'
import type { SortType, Prayer, CreatePrayerRequest, PrayerFilterType } from '../types/prayer'
import { profileKeys } from './queryKeys'

// Query Keys - 사용자별로 다른 캐시 사용
export const prayerKeys = {
  all: ['prayers'] as const,
  lists: () => [...prayerKeys.all, 'list'] as const,
  list: (
    sort: SortType,
    groupId?: number | null,
    filter?: PrayerFilterType | null,
    username?: string | null,
    isAnswered?: boolean,
  ) =>
    [
      ...prayerKeys.lists(),
      sort,
      groupId ?? 'all',
      filter ?? 'all',
      username || 'anonymous',
      isAnswered === undefined ? 'any' : isAnswered ? 'answered' : 'unanswered',
    ] as const,
  details: () => [...prayerKeys.all, 'detail'] as const,
  /** 사용자 무관 prefix — setQueriesData/invalidate 용. setQueryData 에는 쓰지 않는다(완전 키가 아니다) */
  detailPrefix: (prayerId: number) => [...prayerKeys.details(), prayerId] as const,
  detail: (prayerId: number, username?: string | null) =>
    [...prayerKeys.detailPrefix(prayerId), username || 'anonymous'] as const,
  replies: (prayerId: number) => [...prayerKeys.all, prayerId, 'replies'] as const,
  /** 카드 '함께 묵상' 모달용 추천 구절 — 목록 응답에는 개수만 오고 전문은 여기서 따로 받는다 */
  verses: (prayerId: number) => [...prayerKeys.detailPrefix(prayerId), 'verses'] as const,
  answeredCount: () => [...prayerKeys.all, 'answeredCount'] as const,
  mineLatest: () => [...prayerKeys.all, 'mine', 'latest-one'] as const,
}

const PAGE_SIZE = 20
const LIST_STALE_MS = 1000 * 60 * 5
const LIST_GC_MS = 1000 * 60 * 60 * 2
/** 등록 후 서버 백그라운드(MyMemory 번역 + Gemini 구절 추천)가 끝나기를 기다리는 시간 */
const ENRICH_SETTLE_MS = 8000

/**
 * 목록 한 페이지를 받아 캐시에 넣을 모양으로 다듬는다 — 훅의 queryFn 과 아래 prefetch 가 공유.
 * is_owner 는 서버 값을 믿지 않고 로그인 여부로 한 번 더 깎는다(비로그인은 항상 false).
 */
const fetchPrayerListPage = async (
  pageParam: number,
  sort: SortType,
  groupId: number | null | undefined,
  filter: PrayerFilterType | null | undefined,
  isAnswered: boolean | undefined,
  username: string | null | undefined,
  priority: RequestPriority,
) => {
  const response = await fetchPrayers(pageParam, PAGE_SIZE, sort, groupId, filter, isAnswered, { priority })
  const items: Prayer[] = response.data.items.map((prayer: Prayer) => ({
    ...prayer,
    is_owner: username ? prayer.is_owner : false,
  }))
  return { ...response, data: { ...response.data, items } }
}

/**
 * 지금 보고 있는 정렬의 반대쪽(관심순↔최신순) 첫 페이지를 미리 받아 둔다.
 *
 * 배경: 정렬 전환은 쿼리 키가 바뀌어 캐시가 없으므로 매번 서버 왕복이다. 요청 단독은 100ms
 * 남짓이지만 홈 마운트 직후·탭 복귀처럼 위젯 요청이 몰린 틈에 누르면 백엔드(단일 프로세스)
 * 큐 뒤에 서서 1.5초 넘게 스켈레톤이 떴다. 목록이 그려진 뒤 한가할 때 11KB 를 받아 두면
 * 전환이 즉시 된다. 'normal' 우선순위라 콜드 진입의 핵심 요청 게이트는 그대로 기다린다.
 * 이미 캐시가 있고 아직 fresh 면 react-query 가 요청을 내지 않는다.
 */
export const prefetchOtherSortFirstPage = (
  queryClient: ReturnType<typeof useQueryClient>,
  sort: SortType,
  groupId?: number | null,
  filter?: PrayerFilterType | null,
  isAnswered?: boolean,
): Promise<void> => {
  const otherSort: SortType = sort === 'popular' ? 'latest' : 'popular'
  const { username } = getCurrentUser()
  return queryClient.prefetchInfiniteQuery({
    queryKey: prayerKeys.list(otherSort, groupId, filter, username, isAnswered),
    queryFn: () => fetchPrayerListPage(1, otherSort, groupId, filter, isAnswered, username, 'normal'),
    initialPageParam: 1,
    staleTime: LIST_STALE_MS,
    gcTime: LIST_GC_MS,
    // pages 를 안 주면 첫 페이지 하나만 받는다
  })
}

// Infinite Query Hook
/**
 * 기도 목록 훅의 화면 피드백 — 훅은 캐시만 다루고 문구는 호출부가 정한다.
 * (pages/Home/components/prayerFeedback.ts 의 prayerToastFeedback 이 기본 조합)
 */
export interface PrayerFeedback {
  /** 기도했어요 토글 — 서버 메시지를 그대로 받는다 */
  toggle?: { onSuccess?: (message: string) => void; onError?: (message: string) => void }
  create?: MutationFeedback<unknown, CreatePrayerRequest>
  answer?: MutationFeedback<unknown, { prayerId: number; testimony: string; isUpdate?: boolean }>
  cancelAnswer?: MutationFeedback<unknown, { prayerId: number }>
}

/**
 * 기도 등록 mutation — 목록 구독 없이 "쓰기"만 한다.
 *
 * 작성 시트가 usePrayersInfinite 를 통째로 쓰면 시트를 열 때마다 목록 옵저버가 하나 더 붙어,
 * 홈이 '내 기도' 같은 필터 탭일 때 보이지도 않는 전체 첫 페이지를 받아 오고, 낙관적 삽입도
 * 그 보이지 않는 키에 들어갔다. 시트는 이 훅에 "화면이 보고 있는 키"(sort·groupId·filter·
 * isAnswered)를 그대로 넘겨 임시 카드가 지금 보는 목록 맨 위에 꽂히게 한다.
 */
export const useCreatePrayer = (
  sort: SortType = 'popular',
  groupId?: number | null,
  filter?: PrayerFilterType | null,
  isAnswered?: boolean,
  feedback?: PrayerFeedback,
  options?: { beforeInvalidate?: () => void },
) => {
  const queryClient = useQueryClient()
  const currentUser = getCurrentUser()
  // 낙관적 업데이트 키는 반드시 화면 쿼리와 "완전히 같은" 키여야 한다 — username/isAnswered
  // 를 빼먹으면 'anonymous' 자리로 채워진 다른 키에 임시 기도를 써서 즉시 반영이 조용히 죽는다.
  const listKey = prayerKeys.list(sort, groupId, filter, currentUser.username, isAnswered)

  const createMutation = useMutation({
    mutationFn: (data: CreatePrayerRequest) => createPrayer(data),
    onMutate: async (data) => {
      // 진행 중인 쿼리 취소
      await queryClient.cancelQueries({ queryKey: listKey })

      // 이전 데이터 백업
      const previousData = queryClient.getQueryData(listKey)

      // 비밀기도는 '내 기도' 탭에만 존재한다 — 전체/그룹 피드에 낙관적으로 꽂아 넣으면
      // 서버 재조회 때 사라져 "글이 날아갔다"로 보인다
      if (data.is_private && filter !== 'my_prayers') {
        return { previousData }
      }

      // Optimistic Update - 임시 기도 추가. pending 은 서버 응답 전 카드를 눌러
      // 가짜 id 로 상세가 열리는 것을 막는 표시(PrayerArticle 이 본다)
      const tempPrayer: Prayer = {
        id: Date.now(), // 임시 ID
        display_name: data.display_name || '익명',
        title: data.title,
        content: data.content,
        created_at: new Date().toISOString(),
        time_ago: '방금 전',
        prayer_count: 0,
        reply_count: 0,
        is_prayed: false,
        is_owner: true,
        group_id: data.group_id,
        is_private: data.is_private,
        shared_with_pastor: data.shared_with_pastor,
        emotion: data.emotion,
        pending: true,
      }

      queryClient.setQueryData<PrayerListCache>(listKey, (old) => {
        if (!old) return old

        const firstPage = old.pages[0]
        return {
          ...old,
          pages: [
            {
              ...firstPage,
              data: {
                ...firstPage.data,
                items: [tempPrayer, ...firstPage.data.items],
              },
            },
            ...old.pages.slice(1),
          ],
        }
      })

      return { previousData }
    },
    onError: (error: Error, variables, context) => {
      // 에러 시 롤백
      if (context?.previousData) {
        queryClient.setQueryData(listKey, context.previousData)
      }
      feedback?.create?.onError?.(error, variables)
    },
    onSuccess: (data, variables) => {
      feedback?.create?.onSuccess?.(data, variables)
      // 나누기 버튼 소인 — 오늘 한 장 보냈다
      markPostcardSent()

      // 실제 데이터로 갱신 (모든 사용자의 캐시) — 내 글이 제자리에 서도록 서버 순서로 받는다
      options?.beforeInvalidate?.()
      queryClient.invalidateQueries({ queryKey: prayerKeys.lists() })
      // 홈 레일 '오늘의 한 걸음' — 방금 올린 기도가 곧바로 체크되게 내 최근 기도 1건도 새로 받는다
      queryClient.invalidateQueries({ queryKey: prayerKeys.mineLatest() })

      // 번역(상세 '번역' 버튼)과 추천 구절(카드 '함께 묵상')은 서버 백그라운드에서 몇 초 뒤에
      // 채워진다 — 바로 위 재조회는 그 전이라 새 카드에 둘 다 빠져 있다. 한 번 더 받아 붙인다.
      // 목록을 통째로 다시 받지 않고(깊이 내려간 목록은 받은 페이지 수만큼 왕복) 새 기도 한 건만
      // 상세로 받아, 캐시된 목록의 그 카드에 번역·구절 개수만 끼워 넣는다. 순서는 건드리지 않는다.
      const createdId = data?.data?.id
      if (createdId) {
        window.setTimeout(() => {
          void fetchPrayerDetail(createdId)
            .then((detail) => {
              const versesCount = detail.recommended_verses?.verses.length ?? detail.recommended_verses_count
              queryClient.setQueriesData<PrayerListCache>({ queryKey: prayerKeys.lists() }, (old) => {
                // lists() 아래에는 pages 가 없는 캐시도 산다(usePrayerToggle 참고)
                if (!old?.pages) return old
                if (!old.pages.some((page) => page?.data?.items?.some((p) => p.id === createdId))) return old
                return {
                  ...old,
                  pages: old.pages.map((page) => ({
                    ...page,
                    data: {
                      ...page.data,
                      items: page.data.items.map((p) =>
                        p.id === createdId
                          ? {
                              ...p,
                              title_en: detail.title_en ?? p.title_en,
                              content_en: detail.content_en ?? p.content_en,
                              title_ko: detail.title_ko ?? p.title_ko,
                              content_ko: detail.content_ko ?? p.content_ko,
                              original_language: detail.original_language ?? p.original_language,
                              recommended_verses_count: versesCount ?? p.recommended_verses_count,
                            }
                          : p,
                      ),
                    },
                  })),
                }
              })
            })
            .catch(() => {
              // 못 받아도 카드는 그대로 — 다음 재조회 때 채워진다
            })
          void queryClient.invalidateQueries({ queryKey: prayerKeys.detailPrefix(createdId) })
        }, ENRICH_SETTLE_MS)
      }

      // 기도방 통계(기도 수·응답률) 캐시 무효화 — 방 홈에 즉시 반영
      invalidateGroupStats(queryClient)

      // 프로필 캐시 무효화 (내 기도 +1)
      // 'profile' 전체 — detail뿐 아니라 프로필 탭 무한 목록(my-prayers 등)도
      // stale 처리해야 다음 방문 때 새 항목이 반영된다
      queryClient.invalidateQueries({
        queryKey: profileKeys.all,
        refetchType: 'none',
      })
    },
  })

  return {
    createPrayer: (data: CreatePrayerRequest) => createMutation.mutateAsync(data),
    isCreating: createMutation.isPending,
  }
}

export const usePrayersInfinite = (
  sort: SortType = 'popular',
  groupId?: number | null,
  filter?: PrayerFilterType | null,
  isAnswered?: boolean,
  feedback?: PrayerFeedback,
) => {
  const queryClient = useQueryClient()
  // 매 렌더링마다 최신 사용자 정보 가져오기 (장시간 후 재접속 대응)
  const currentUser = getCurrentUser()

  // 로그인 필요한 필터인지 확인
  const requiresAuth = filter === 'my_prayers' || filter === 'prayed_by_me' || filter === 'pastoral'
  const isAuthenticated = !!currentUser.username

  const infiniteListKey = prayerKeys.list(sort, groupId, filter, currentUser.username, isAnswered)

  // 첫 페이지를 다시 받을 때 서버 순서를 그대로 쓸지(true) 화면 순서를 지킬지(false).
  // 기본은 "지킨다" — 복원된 캐시 뒤의 백그라운드 재조회, 탭 복귀, 다른 훅의 invalidate 는
  // 모두 카운트·기도 여부만 맞추면 되고 읽던 카드가 자리를 바꾸면 안 된다.
  // 사용자가 직접 새로 받는 refresh() 와 이 훅의 등록·응답 뮤테이션만 서버 순서를 요청한다.
  // (정렬·필터 전환은 키가 바뀌어 캐시가 없으므로 자연히 서버 순서)
  const useServerOrderRef = useRef(false)
  const requestServerOrder = () => {
    useServerOrderRef.current = true
  }

  // 무한 스크롤 쿼리
  const query = useInfiniteQuery({
    queryKey: infiniteListKey,
    queryFn: async ({ pageParam = 1, queryKey }) => {
      // 첫 화면의 핵심 요청 — 홈 콜드 마운트에서 다른 위젯 요청보다 먼저 나간다(utils/requestPriority)
      const response = await fetchPrayerListPage(
        pageParam, sort, groupId, filter, isAnswered, currentUser.username, 'critical',
      )
      let itemsWithRecalculatedOwner: Prayer[] = response.data.items

      // 첫 페이지 재조회: 화면에 있던 순서를 지킨다(utils/preserveListOrder 참고).
      // 뒤 페이지는 스크롤로 받는 새 데이터라 그대로 둔다.
      if (pageParam === 1) {
        const cachedFirstPage = queryClient.getQueryData<PrayerListCache>(queryKey)?.pages?.[0]?.data?.items
        if (cachedFirstPage && cachedFirstPage.length > 0 && !useServerOrderRef.current) {
          itemsWithRecalculatedOwner = preserveListOrder(cachedFirstPage, itemsWithRecalculatedOwner)
        }
        useServerOrderRef.current = false
      }
      
      return {
        ...response,
        data: {
          ...response.data,
          items: itemsWithRecalculatedOwner,
        },
      }
    },
    enabled: !requiresAuth || isAuthenticated, // 로그인 필요한 필터는 로그인 시에만 활성화
    getNextPageParam: (lastPage, allPages) => {
      // 서버의 has_next를 신뢰. 없으면(구버전 응답) 페이지 크기로 추론
      const hasNext = lastPage.data.has_next ?? lastPage.data.items.length === 20
      return hasNext ? allPages.length + 1 : undefined
    },
    initialPageParam: 1,
    staleTime: 1000 * 60 * 5, // 5분간 fresh (캐시 활용)
    gcTime: 1000 * 60 * 60 * 2, // 2시간 메모리 유지 (무한스크롤 데이터 누적 방지)
    // 캐시를 즉시 그리되 stale이면 백그라운드 재조회 — persist로 복원된
    // 지난 세션 목록의 is_prayed 가 액션 전까지 안 갱신되던 문제 방지.
    // (PWA 백그라운드 복귀는 remount 가 아니라 focus 로만 감지된다)
    // 단, 무한 쿼리 refetch 는 받은 페이지 전부를 순차 재요청한다 — 10페이지 내려간 뒤
    // 탭 복귀 = 10번 왕복. 페이지가 적을 때만 자동 갱신하고, 깊이 내려간 목록은 그대로 둔다
    // (반응 카운트는 SSE 가 실시간으로 맞추고, is_prayed 는 다음 마운트 때 새로 받는다).
    refetchOnMount: refetchIfFewPages(2),
    refetchOnWindowFocus: refetchIfFewPages(2),
    retry: createRetry(2), // 전역(1회)보다 여유 있게 재시도
  })

  // 지난 세션에서 깊이 내려간 목록이 persist 로 복원되면 첫 마운트(맨 위)에서
  // 앞 페이지만 남기고 잘라 한 번만 새로 받는다 — 위 판정이 막은 "전부 재요청"의 대안
  const trimmedRef = useRef(false)
  useEffect(() => {
    if (trimmedRef.current) return
    trimmedRef.current = true
    const pages = (queryClient.getQueryData(infiniteListKey) as { pages?: unknown[] } | undefined)?.pages
    if (pages && pages.length > 2) {
      trimInfiniteQuery(queryClient, infiniteListKey, 1)
      void queryClient.invalidateQueries({ queryKey: infiniteListKey, exact: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 첫 마운트 1회
  }, [])

  // 기도 토글 훅 사용 (Dependency Inversion)
  const { togglePrayer: handleToggle, isToggling } = usePrayerToggle({
    username: currentUser.username,
    onSuccess: feedback?.toggle?.onSuccess,
    onError: feedback?.toggle?.onError,
  })

  // 기도 생성 — 목록 훅과 분리된 useCreatePrayer 를 같은 키로 쓴다(아래 참고).
  // 이 훅의 피드 인스턴스에서 올리면 재조회가 서버 순서를 따르도록 한다
  const { createPrayer: createPrayerFn, isCreating } = useCreatePrayer(
    sort, groupId, filter, isAnswered, feedback, { beforeInvalidate: requestServerOrder },
  )

  // 응답 등록 Mutation (응답의 전당)
  // - 등록/수정 모두 처리: 이미 응답된 기도면 PUT, 아니면 POST
  const answerMutation = useMutation({
    mutationFn: async ({
      prayerId,
      testimony,
      isUpdate,
    }: {
      prayerId: number
      testimony: string
      isUpdate?: boolean
    }) => {
      if (isUpdate) {
        return updatePrayerAnswer(prayerId, testimony)
      }
      return answerPrayer(prayerId, testimony)
    },
    onSuccess: (data, variables) => {
      feedback?.answer?.onSuccess?.(data, variables)

      // 모든 기도 목록 캐시 무효화 (응답의 전당 포함)
      // refetchType: 'all' — 비활성 list 쿼리(예: 응답의 전당에서 액션한
      //   뒤 진입할 메인 홈 피드)도 함께 refetch 시켜야 응답 상태가
      //   페이지 간 동기화된다. 기본값 'active'는 현재 마운트된 쿼리만
      //   refetch하고 비활성 쿼리는 stale 마크만 되며, useInfiniteQuery
      //   의 refetchOnMount:false 와 결합되면 다음 마운트에도 옛 캐시가
      //   그대로 노출되는 문제가 있었다.
      requestServerOrder()
      queryClient.invalidateQueries({
        queryKey: prayerKeys.lists(),
        refetchType: 'all',
      })

      // 상세 캐시도 무효화 (해당 기도 카드)
      queryClient.invalidateQueries({
        queryKey: prayerKeys.detail(variables.prayerId, currentUser.username),
      })

      // 기도방 통계(응답률 진행바) 캐시 무효화 — 방 홈에 즉시 반영
      invalidateGroupStats(queryClient)

      // 프로필 캐시도 무효화 (응답한 기도 수가 통계에 영향)
      // 'profile' 전체 — detail뿐 아니라 프로필 탭 무한 목록(my-prayers 등)도
      // stale 처리해야 다음 방문 때 새 항목이 반영된다
      queryClient.invalidateQueries({
        queryKey: profileKeys.all,
        refetchType: 'none',
      })
    },
    onError: (error: Error, variables) => {
      feedback?.answer?.onError?.(error, variables)
    },
  })

  // 응답 취소 Mutation
  const cancelAnswerMutation = useMutation({
    mutationFn: ({ prayerId }: { prayerId: number }) => cancelPrayerAnswer(prayerId),
    onSuccess: (data, variables) => {
      feedback?.cancelAnswer?.onSuccess?.(data, variables)

      // refetchType: 'all' — answerMutation 참조. 응답 취소 후
      // 다른 페이지(메인 홈/응답의 전당)로 이동했을 때도 즉시 반영되도록.
      requestServerOrder()
      queryClient.invalidateQueries({
        queryKey: prayerKeys.lists(),
        refetchType: 'all',
      })
      queryClient.invalidateQueries({
        queryKey: prayerKeys.detail(variables.prayerId, currentUser.username),
      })
      // 기도방 통계(응답률 진행바) 캐시 무효화
      invalidateGroupStats(queryClient)
      // 'profile' 전체 — detail뿐 아니라 프로필 탭 무한 목록(my-prayers 등)도
      // stale 처리해야 다음 방문 때 새 항목이 반영된다
      queryClient.invalidateQueries({
        queryKey: profileKeys.all,
        refetchType: 'none',
      })
    },
    onError: (error: Error, variables) => {
      feedback?.cancelAnswer?.onError?.(error, variables)
    },
  })

  // 모든 페이지의 prayers를 flat하게 변환
  const prayers = query.data?.pages.flatMap(page => page.data.items) ?? []

  // 필터 기준 전체 건수 (가장 최근에 받은 페이지의 total이 최신)
  const lastLoadedPage = query.data?.pages[query.data.pages.length - 1]
  const total = lastLoadedPage?.data.total ?? 0

  // 기도 토글 핸들러 (Open/Closed: 기존 인터페이스 유지하면서 새 구현 사용)
  const handlePrayerToggle = async (prayerId: number): Promise<void> => {
    const prayer = prayers.find(p => p.id === prayerId)
    if (prayer) {
      await handleToggle(prayerId, prayer.is_prayed)
    }
  }

  return {
    prayers,
    total,
    loading: query.isLoading,
    error: query.error instanceof Error ? query.error.message : null,
    hasMore: query.hasNextPage,
    sort,
    loadMore: query.fetchNextPage,
    isFetchingMore: query.isFetchingNextPage,
    handlePrayerToggle,
    isToggling,
    createPrayer: createPrayerFn,
    isCreating,
    answerPrayer: (prayerId: number, testimony: string) =>
      answerMutation.mutateAsync({ prayerId, testimony }),
    updatePrayerAnswer: (prayerId: number, testimony: string) =>
      answerMutation.mutateAsync({ prayerId, testimony, isUpdate: true }),
    cancelPrayerAnswer: (prayerId: number) =>
      cancelAnswerMutation.mutateAsync({ prayerId }),
    isAnswering: answerMutation.isPending,
    isCancellingAnswer: cancelAnswerMutation.isPending,
    // 사용자가 직접 새로 받는 경우 — 이때만 관심순이 실제 순서로 다시 선다
    refresh: () => {
      requestServerOrder()
      return queryClient.invalidateQueries({
        queryKey: prayerKeys.list(sort, groupId, filter, currentUser.username, isAnswered),
      })
    },
  }
}


// 기도 상세 조회 Hook
export const usePrayerDetail = (
  prayerId: number,
  initialData?: Prayer,
  feedback?: Pick<PrayerFeedback, 'toggle'>,
) => {
  const queryClient = useQueryClient()
  const currentUser = getCurrentUser()

  // 기도 상세 조회 - 사용자별 캐시 키 사용
  const query = useQuery({
    queryKey: prayerKeys.detail(prayerId, currentUser.username),
    queryFn: async () => {
      const data = await fetchPrayerDetail(prayerId)
      
      // 클라이언트에서 is_owner 재계산 (보안 강화)
      // 백엔드 응답을 신뢰하되, 클라이언트에서도 검증
      const recalculatedIsOwner = currentUser.username 
        ? data.is_owner 
        : false
      
      return {
        ...data,
        is_owner: recalculatedIsOwner,
      }
    },
    enabled: !!prayerId,
    staleTime: 1000 * 60 * 10, // 10분간 fresh (사용자별 캐시로 is_owner 문제 해결)
    gcTime: 1000 * 60 * 30, // 30분간 메모리 유지 (가비지 컬렉션 시간)
    // 목록 쿼리와 동일 — stale 캐시는 백그라운드에서 조용히 갱신
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    initialData: initialData ? {
      ...initialData,
      // initialData의 is_owner도 재계산
      is_owner: currentUser.username ? initialData.is_owner : false,
    } : undefined,
    // 목록 카드에서 넘겨받은 값은 '바로 그리기'용일 뿐 — 상세 전용 필드(함께 기도한 얼굴 prayed_by 등)가 없다.
    // 0(=아주 오래된 데이터)으로 두면 카드 내용은 즉시 보이고 상세는 열 때 한 번 받아 온다
    initialDataUpdatedAt: 0,
  })

  // 기도 토글 훅 사용 (Dependency Inversion)
  const { togglePrayer: handleToggle, isToggling } = usePrayerToggle({
    prayerId, // 상세 페이지용
    username: currentUser.username,
    onSuccess: feedback?.toggle?.onSuccess,
    onError: feedback?.toggle?.onError,
  })

  // 기도 토글 핸들러
  const handlePrayerToggle = () => {
    if (query.data) {
      handleToggle(prayerId, query.data.is_prayed)
    }
  }

  return {
    prayer: query.data,
    loading: query.isLoading,
    error: query.error?.message ?? null,
    handlePrayerToggle,
    isToggling,
    refresh: () => queryClient.invalidateQueries({ 
      queryKey: prayerKeys.detail(prayerId, currentUser.username) 
    }),
  }
}
