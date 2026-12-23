// 예그리나 훅 (Single Responsibility: 원로목사님 글·사진 조회)
import { useMemo } from 'react'
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { fetchYegrinaCalendar, fetchYegrinaFamily, fetchYegrinaMeta, fetchYegrinaPost, fetchYegrinaPosts } from '../api/yegrina'
import type { YegrinaFilter, YegrinaPost } from '../types/yegrina'
import { yegrinaKeys } from './queryKeys'

const PAGE_SIZE = 20
const FRESH = { staleTime: 1000 * 60 * 2, refetchOnMount: true } as const

export const useYegrinaMeta = (enabled: boolean) =>
  useQuery({ queryKey: yegrinaKeys.meta(), queryFn: fetchYegrinaMeta, enabled, ...FRESH })

export const useYegrinaFamily = () =>
  useQuery({ queryKey: yegrinaKeys.family(), queryFn: fetchYegrinaFamily, ...FRESH })

export const yegrinaCalendarQuery = (month: string | null) => ({
  queryKey: yegrinaKeys.calendar(month),
  queryFn: () => fetchYegrinaCalendar(month),
  ...FRESH,
})

/** month 가 null 이면 가장 최근에 쓴 달. 달을 넘기는 동안 지금 달력을 남겨 둔다 */
export const useYegrinaCalendar = (month: string | null) =>
  useQuery({ ...yegrinaCalendarQuery(month), placeholderData: keepPreviousData })

export const useYegrinaPosts = (filter: YegrinaFilter, enabled: boolean) => {
  const query = useInfiniteQuery({
    queryKey: yegrinaKeys.posts(filter),
    queryFn: ({ pageParam }) => fetchYegrinaPosts(pageParam, PAGE_SIZE, filter),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    enabled,
    ...FRESH,
  })
  const posts = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data])
  return { ...query, posts }
}

/** 한 편. known 은 목록에서 이미 받아 둔 글 — 있으면 바로 그린다 */
export const useYegrinaPost = (id: number, known?: YegrinaPost) =>
  useQuery({
    queryKey: yegrinaKeys.post(id),
    queryFn: () => fetchYegrinaPost(id),
    placeholderData: known,
    ...FRESH,
  })
