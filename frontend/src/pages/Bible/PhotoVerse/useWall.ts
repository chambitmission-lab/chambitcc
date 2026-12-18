// 교회 카드 벽 — 성도들이 직접 건 말씀 카드 목록(로그인 성도만).
// 인트로의 한 줄과 '모두 보기' 시트가 같은 캐시 칸을 쓴다.

import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import type { InfiniteData } from '@tanstack/react-query'
import { deleteWallCard, fetchWall } from '../../../api/photoVerse'
import type { WallCard, WallPage } from '../../../api/photoVerse'
import { photoVerseKeys } from '../../../hooks/queryKeys'

export const useWall = (mine: boolean, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: photoVerseKeys.wall(mine),
    queryFn: ({ pageParam }) => fetchWall(pageParam, mine),
    initialPageParam: null as number | null,
    getNextPageParam: (last: WallPage) => last.next_before,
    enabled,
    staleTime: 1000 * 60 * 2,
  })

export const wallCards = (data: InfiniteData<WallPage> | undefined): WallCard[] =>
  data ? data.pages.flatMap((p) => p.items) : []

/** 카드를 걸거나 내린 뒤 — 두 목록(모두·내가 건 카드)을 함께 맞춘다 */
export const useWallMutations = () => {
  const queryClient = useQueryClient()

  const added = (card: WallCard) => {
    for (const mine of [false, true]) {
      queryClient.setQueryData<InfiniteData<WallPage>>(photoVerseKeys.wall(mine), (prev) =>
        prev && prev.pages.length
          ? { ...prev, pages: [{ ...prev.pages[0], items: [card, ...prev.pages[0].items] }, ...prev.pages.slice(1)] }
          : prev,
      )
    }
    void queryClient.invalidateQueries({ queryKey: photoVerseKeys.walls(), refetchType: 'none' })
  }

  const remove = async (id: number) => {
    await deleteWallCard(id)
    for (const mine of [false, true]) {
      queryClient.setQueryData<InfiniteData<WallPage>>(photoVerseKeys.wall(mine), (prev) =>
        prev ? { ...prev, pages: prev.pages.map((p) => ({ ...p, items: p.items.filter((c) => c.id !== id) })) } : prev,
      )
    }
  }

  return { added, remove }
}
