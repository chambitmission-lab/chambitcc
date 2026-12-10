// Event 데이터 관리 커스텀 훅 - React Query 기반
import { useMemo } from 'react'
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query'
import { fetchEvents, fetchEventDetail } from '../api/event'
import type { Event, EventCategory } from '../types/event'

const EVENT_PAGE_SIZE = 20
/** /events 달력 — 조회 범위(두 달 남짓)를 한 번에 받는다. 20건씩이면 일정이 20건을 넘는 순간
 *  뒤 페이지를 직렬로 이어받느라 달력 점·머리말이 한 왕복씩 늦는다 (백엔드 상한 200) */
export const EVENT_CALENDAR_PAGE_SIZE = 200
const LIST_STALE = 1000 * 60 * 5 // 5분

// Query Keys
export const eventKeys = {
  all: ['events'] as const,
  lists: () => [...eventKeys.all, 'list'] as const,
  list: (
    startDate?: string,
    endDate?: string,
    category?: EventCategory,
    groupId?: number,
    // 기본(20)이 아닌 페이지 크기는 키를 가른다 — 같은 기간을 다른 크기로 받은 캐시와 페이지가 섞이지 않게
    pageSize: number = EVENT_PAGE_SIZE,
  ) =>
    [
      ...eventKeys.lists(),
      startDate ?? 'all',
      endDate ?? 'all',
      category ?? 'all',
      groupId ?? 'public',
      ...(pageSize === EVENT_PAGE_SIZE ? [] : [`size-${pageSize}`]),
    ] as const,
  /** 내 소그룹 모임(달력 '내 일정' 층) — 목록 접두사 아래라 일정이 바뀌면(lists 무효화) 함께 새로 받는다 */
  mine: (startDate: string, endDate: string) => [...eventKeys.lists(), 'mine', startDate, endDate] as const,
  details: () => [...eventKeys.all, 'detail'] as const,
  detail: (eventId: number) => [...eventKeys.details(), eventId] as const,
}

type EventListPage = Awaited<ReturnType<typeof fetchEvents>>

/** 목록 조회 옵션 — 훅과 선요청(prefetchEventList)이 같은 key·fn·staleTime 을 쓰게 한 곳에 둔다 */
const eventListOptions = (
  startDate?: string,
  endDate?: string,
  category?: EventCategory,
  groupId?: number,
  pageSize: number = EVENT_PAGE_SIZE,
) => ({
  queryKey: eventKeys.list(startDate, endDate, category, groupId, pageSize),
  queryFn: ({ pageParam }: { pageParam: number }) =>
    fetchEvents(startDate, endDate, category, pageParam, pageSize, groupId),
  getNextPageParam: (lastPage: EventListPage, allPages: EventListPage[]) =>
    lastPage.data.items.length < pageSize ? undefined : allPages.length * pageSize,
  initialPageParam: 0,
  staleTime: LIST_STALE,
})

/** 일정 목록 첫 페이지 선요청 — 화면 청크와 나란히 띄운다. 신선한 캐시가 있으면 요청하지 않는다.
 *  받은(또는 캐시에 있던) 첫 페이지 일정을 돌려준다 — 실패하면 빈 배열 */
export const prefetchEventList = async (
  qc: QueryClient,
  startDate: string,
  endDate: string,
  pageSize: number = EVENT_PAGE_SIZE,
): Promise<Event[]> => {
  const options = eventListOptions(startDate, endDate, undefined, undefined, pageSize)
  await qc.prefetchInfiniteQuery(options)
  const data = qc.getQueryData<InfiniteData<EventListPage, number>>(options.queryKey)
  return data?.pages[0]?.data.items ?? []
}

export const useEvents = (
  startDate?: string,
  endDate?: string,
  category?: EventCategory,
  groupId?: number,
  // 기간·카테고리가 바뀔 때 이전 데이터를 유지한 채 뒤에서 교체할지 (달력 월 이동용).
  // 켜면 새 조회 동안 스켈레톤 대신 직전 화면이 그대로 보인다. 그룹 상세처럼
  // "다른 대상의 데이터가 잠깐이라도 보이면 안 되는" 화면에서는 끈 채로 둔다.
  keepPrevious = false,
  pageSize: number = EVENT_PAGE_SIZE,
) => {
  const queryClient = useQueryClient()

  const query = useInfiniteQuery({
    ...eventListOptions(startDate, endDate, category, groupId, pageSize),
    // refetchOnMount/refetchOnWindowFocus 는 전역 기본을 따른다 — 캐시를 먼저
    // 그리되 stale 이면 백그라운드로 재조회. 여기서 false 로 끄면 캐시(7일 persist)가
    // 한 번 잡힌 뒤 새로 등록된 일정이 사용자 화면에 반영될 계기가 없다.
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  })

  // 데이터가 그대로면 같은 배열을 돌려준다 — 렌더마다 새 배열이면 호출부의 useMemo([events])가 전부 헛돈다
  const pages = query.data?.pages
  const events = useMemo(() => pages?.flatMap(page => page.data.items) ?? [], [pages])

  return {
    events,
    loading: query.isLoading,
    error: query.error?.message ?? null,
    hasMore: query.hasNextPage,
    // 다음 페이지를 받아오는 중 (자동 드레인/더보기 버튼의 중복 호출 방지용)
    loadingMore: query.isFetchingNextPage,
    // 지금 보이는 events 가 이전 키의 잔상(placeholder)인지 — 새 기간을 받는 중
    isPlaceholder: query.isPlaceholderData,
    loadMore: () => query.fetchNextPage(),
    refresh: () => queryClient.invalidateQueries({
      queryKey: eventKeys.list(startDate, endDate, category, groupId, pageSize),
    }),
  }
}

const DETAIL_STALE = 1000 * 60 * 5

const fetchEventDetailData = async (eventId: number) => {
  const response = await fetchEventDetail(eventId)
  return response.success ? response.data : null
}

/** 일정 상세 선요청 — 목록 카드 터치·호버, 딥링크 진입(RouteDataPrefetch)에서 청크와 나란히 띄운다.
 *  useEventDetail 과 같은 key·fn·staleTime 이라 화면이 뜨면 캐시를 그대로 이어받고, 신선하면 요청하지 않는다 */
export const prefetchEventDetail = (qc: QueryClient, eventId: number): void => {
  if (!(eventId > 0)) return
  void qc.prefetchQuery({
    queryKey: eventKeys.detail(eventId),
    queryFn: () => fetchEventDetailData(eventId),
    staleTime: DETAIL_STALE,
  })
}

// 이벤트 상세 조회 훅
export const useEventDetail = (eventId: number) => {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: eventKeys.detail(eventId),
    queryFn: () => fetchEventDetailData(eventId),
    enabled: !!eventId,
    staleTime: DETAIL_STALE,
  })

  return {
    event: query.data ?? null,
    loading: query.isLoading,
    error: query.error?.message ?? null,
    refresh: () => queryClient.invalidateQueries({
      queryKey: eventKeys.detail(eventId),
    }),
  }
}
