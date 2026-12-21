// 교회 카드 벽 — 성도들이 직접 건 말씀 카드 목록(로그인 성도만).
// 인트로의 한 줄과 '모두 보기' 시트가 같은 캐시 칸을 쓴다.

import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import type { InfiniteData } from '@tanstack/react-query'
import { deleteWallCard, deleteWallComment, fetchWall, fetchWallComments, postWallComment, reportWallComment, setWallLike } from '../../../api/photoVerse'
import type { WallCard, WallComment, WallPage } from '../../../api/photoVerse'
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

  /** 한 장의 좋아요·댓글 수가 바뀌었다 — 두 목록에서 그 카드만 고친다 */
  const patch = (id: number, change: (card: WallCard) => Partial<WallCard>) => {
    for (const mine of [false, true]) {
      queryClient.setQueryData<InfiniteData<WallPage>>(photoVerseKeys.wall(mine), (prev) =>
        prev
          ? { ...prev, pages: prev.pages.map((p) => ({ ...p, items: p.items.map((c) => (c.id === id ? { ...c, ...change(c) } : c)) })) }
          : prev,
      )
    }
  }

  const like = async (id: number, on: boolean) => {
    const res = await setWallLike(id, on)
    patch(id, () => res)
    return res
  }

  const comment = async (cardId: number, body: string) => {
    const made = await postWallComment(cardId, body)
    queryClient.setQueryData<WallComment[]>(photoVerseKeys.comments(cardId), (prev) => [...(prev ?? []), made])
    patch(cardId, (c) => ({ comment_count: c.comment_count + 1 }))
    return made
  }

  const uncomment = async (cardId: number, commentId: number) => {
    await deleteWallComment(commentId)
    queryClient.setQueryData<WallComment[]>(photoVerseKeys.comments(cardId), (prev) => (prev ?? []).filter((c) => c.id !== commentId))
    patch(cardId, (c) => ({ comment_count: Math.max(0, c.comment_count - 1) }))
  }

  /** 신고한 댓글은 내 화면에서 바로 사라진다(서버도 나에게는 다시 주지 않는다) */
  const report = async (cardId: number, commentId: number) => {
    await reportWallComment(commentId)
    queryClient.setQueryData<WallComment[]>(photoVerseKeys.comments(cardId), (prev) => (prev ?? []).filter((c) => c.id !== commentId))
  }

  return { added, remove, like, comment, uncomment, report }
}

/** 카드 한 장의 댓글 — 크게 볼 때마다 새로 받는다(전역 기본값은 마운트 리페치가 꺼져 있다) */
export const useWallComments = (cardId: number | null) =>
  useQuery({
    queryKey: photoVerseKeys.comments(cardId ?? 0),
    queryFn: () => fetchWallComments(cardId as number),
    enabled: cardId !== null,
    staleTime: 0,
    refetchOnMount: 'always',
  })
