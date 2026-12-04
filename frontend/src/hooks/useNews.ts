// 교회소식 게시판 훅 (Single Responsibility: 소식 목록/상세 조회 캐시)
import { useInfiniteQuery, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { fetchNewsCategories, fetchNewsDetail, fetchNewsList } from '../api/news'
import type { NewsDetail, NewsItem, NewsListResponse } from '../types/news'

export const newsKeys = {
  all: ['church-news'] as const,
  list: (category?: string, search?: string) =>
    ['church-news', 'list', category ?? '', search ?? ''] as const,
  categories: ['church-news', 'categories'] as const,
  detail: (id: number) => ['church-news', 'detail', id] as const,
  /** 홈 레일 '오늘의 일정' 빈자리용 최신 소식 1건 — 같은 루트라 등록·수정 invalidate 가 닿는다 */
  latestOne: ['church-news', 'latest-one'] as const,
}

const NEWS_LIST_STALE = 1000 * 60 * 2
const NEWS_CATEGORIES_STALE = 1000 * 60 * 10
const NEWS_PAGE_SIZE = 10

/** /news 진입 선요청 — 소식 탭 첫 페이지와 분류를 화면 청크와 나란히 띄운다.
 *  useNewsList·useNewsCategories 와 같은 키·같은 queryFn 이라 화면이 캐시를 그대로 이어받는다 */
export const prefetchNewsBoard = (qc: QueryClient): void => {
  void qc.prefetchInfiniteQuery({
    queryKey: newsKeys.list(),
    queryFn: ({ pageParam }) => fetchNewsList(pageParam, NEWS_PAGE_SIZE, {}),
    initialPageParam: 1,
    staleTime: NEWS_LIST_STALE,
  })
  void qc.prefetchQuery({
    queryKey: newsKeys.categories,
    queryFn: fetchNewsCategories,
    staleTime: NEWS_CATEGORIES_STALE,
  })
}

export const useNewsList = (
  options: { category?: string; search?: string; limit?: number } = {},
) => {
  const { category, search, limit = NEWS_PAGE_SIZE } = options

  const query = useInfiniteQuery<NewsListResponse>({
    queryKey: newsKeys.list(category, search),
    queryFn: ({ pageParam = 1 }) =>
      fetchNewsList(pageParam as number, limit, { category, search }),
    getNextPageParam: (lastPage) => {
      const { page, limit: pageLimit, items } = lastPage.data
      return items.length === pageLimit ? page + 1 : undefined
    },
    initialPageParam: 1,
    staleTime: NEWS_LIST_STALE, // 2분 — 관리자 등록/수정/삭제는 useInvalidateNews로 즉시 무효화된다
    refetchOnMount: true,
  })

  const items: NewsItem[] = query.data?.pages.flatMap((p) => p.data.items) ?? []
  const total = query.data?.pages[0]?.data.total ?? 0

  return { ...query, items, total }
}

export const useNewsCategories = () =>
  useQuery({
    queryKey: newsKeys.categories,
    queryFn: fetchNewsCategories,
    staleTime: NEWS_CATEGORIES_STALE,
  })

/** 상세 — 열 때마다 조회수가 오르므로 캐시를 짧게 두고 재요청은 아끼지 않는다 */
export const useNewsDetail = (newsId: number | null) =>
  useQuery<NewsDetail>({
    queryKey: newsKeys.detail(newsId ?? 0),
    queryFn: () => fetchNewsDetail(newsId as number),
    enabled: newsId !== null,
    staleTime: 1000 * 60,
  })

/** 등록·수정·삭제 후 목록/분류를 한 번에 새로고침 (관리 화면에서 호출되므로 비활성 캐시까지 refetch) */
export const useInvalidateNews = () => {
  const queryClient = useQueryClient()
  return () =>
    queryClient.invalidateQueries({ queryKey: newsKeys.all })
}
