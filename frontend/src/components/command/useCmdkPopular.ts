// ⌘K 첫 화면 "많이 찾는" 순위 — 최근 7일 들어간 횟수. 서버가 5분마다 다시 센다.
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { POPULAR_STALE_MS, fetchCmdkPopular, readSavedCmdkPopular } from '../../api/cmdk'
import { cmdkKeys } from '../../hooks/queryKeys'
import { IS_BETA } from '../../config/site.mjs'
import type { PageEntry } from './commandIndex'
import { isRankedMenu } from './menuVisitPaths'
import { rankVisible } from './popularRank'

// "많이 찾는"이 아직 덜 모였을 때(첫 주) 대신 보여줄 자주 찾는 곳 — 숫자·오르내림 없이
const MIN_POPULAR = 3
const FREQUENT_FALLBACK = IS_BETA ? ['/bible/story', '/bible/situation', '/bible/radio', '/bible/plans', '/bible/photo-verse', '/bible', '/feed'] : ['/worship', '/news?tab=bulletin', '/visit', '/sermon', '/bible', '/events', '/feed']
const POPULAR_LIMIT = 10

export const useCmdkPopular = (open: boolean, pageByTo: Map<string, PageEntry>, ko: boolean) => {
  const { data: popularFresh } = useQuery({
    queryKey: cmdkKeys.popular(),
    queryFn: fetchCmdkPopular,
    enabled: open,
    staleTime: POPULAR_STALE_MS,
    retry: false,
  })
  // 응답이 아직 없거나 실패했으면(재배포 중·느린 망) 마지막으로 받은 순위를 그린다 — 고정 목록으로 떨어지지 않게
  const popularSaved = useMemo(() => (open ? readSavedCmdkPopular() : undefined), [open])
  const popularRaw = popularFresh ?? popularSaved

  // 메뉴 항목은 지금 언어의 이름으로, 볼 수 없는 메뉴(회원 전용·비로그인)와 개인 화면(내 프로필 등)은 건너뛴다
  const popular = useMemo(() => {
    const items = (popularRaw ?? []).filter((x) => !IS_BETA || x.kind !== 'sermon').filter((x) => x.kind !== 'page' || (pageByTo.has(x.key) && isRankedMenu(x.key)))
    if (items.length >= MIN_POPULAR) {
      // 서버는 10개보다 넉넉히 준다 — 걸러낸 뒤 보이는 것끼리 번호·오르내림을 다시 매긴다
      return rankVisible(items, POPULAR_LIMIT).map((x) => {
        const entry = x.kind === 'page' ? pageByTo.get(x.key) : undefined
        return { rank: x.rank, to: x.key, itemKind: x.kind, trend: x.trend, delta: x.delta, entry, label: entry ? (ko ? entry.label.ko : entry.label.en) : x.label }
      })
    }
    return FREQUENT_FALLBACK.flatMap((to) => {
      const entry = pageByTo.get(to)
      return entry ? [{ rank: 0, to, itemKind: 'page' as const, trend: 'same' as const, delta: 0, entry, label: ko ? entry.label.ko : entry.label.en }] : []
    })
  }, [popularRaw, pageByTo, ko])

  // 어제까지 기록이 아직 없으면(집계 첫날) 서버는 전부 'new' 로 준다 — 그땐 비교할 과거가 없으니 오르내림 표시를 그리지 않는다
  // 하나도 안 움직였을 때도(아침 — 오늘 방문이 아직 적다) 그리지 않는다. "–"만 열 줄 서 있으면 고장처럼 보인다
  const hasTrendBaseline = useMemo(
    () => (popularRaw ?? []).some((x) => x.trend !== 'new') && popular.some((x) => x.trend !== 'same'),
    [popularRaw, popular],
  )
  const popularRankByTo = useMemo(() => new Map(popular.filter((x) => x.rank > 0).map((x) => [x.to, x.rank])), [popular])

  return { popular, hasTrendBaseline, popularRankByTo }
}
