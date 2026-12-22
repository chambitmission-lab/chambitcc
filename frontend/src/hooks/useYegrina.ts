// 예그리나 훅 (Single Responsibility: 원로목사님 사진 일기 조회)
import { useMemo } from 'react'
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { fetchYegrinaMeta, fetchYegrinaPosts } from '../api/yegrina'
import { yegrinaKeys } from './queryKeys'

const PAGE_SIZE = 10

export const useYegrinaMeta = (enabled: boolean) =>
  useQuery({
    queryKey: yegrinaKeys.meta(),
    queryFn: fetchYegrinaMeta,
    enabled,
    staleTime: 1000 * 60 * 2,
    refetchOnMount: true,
  })

export const useYegrinaPosts = (year: number | null, enabled: boolean) => {
  const query = useInfiniteQuery({
    queryKey: yegrinaKeys.posts(year),
    queryFn: ({ pageParam }) => fetchYegrinaPosts(pageParam, PAGE_SIZE, year),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    enabled,
    staleTime: 1000 * 60 * 2,
    refetchOnMount: true,
    // 연도를 바꿔도 새 결과가 올 때까지 지금 목록을 남겨 둔다
    placeholderData: keepPreviousData,
  })
  const posts = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data])
  return { ...query, posts }
}
