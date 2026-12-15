// /groups 데이터 선요청 — 청크 프리로드(유휴·레일 호버·메뉴)와 같은 시점에 호출된다.
//
// 청크만 받아 두면 진입 뒤에야 내 방 목록(/my)과 둘러보기(/discover)가 나갔다. 백엔드가 직렬에 가까워
// 둘이 줄을 서고, 둘러보기는 홈 묶음에도 없어 늘 콜드라 PC 라이브러리 아래 줄·모바일 선반이 한 박자 늦게 붙었다.
// 커버의 한 단어(Black Han Sans)도 글자가 그려진 뒤에야 폰트 조각을 받아 서체가 바뀌어 보였다 — 여기서 같이 데운다.
import { queryClient } from '../../config/queryClient'
import { fetchDiscoverGroups, fetchMyGroups } from '../../api/group'
import { groupKeys } from '../../hooks/useGroups'
import { ensureFontFamily } from '../../utils/deferredFonts'
import type { GroupListResponse } from '../../types/prayer'
import { groupKeyword } from './utils/groupKeyword'

const STALE_MS = 1000 * 60 * 5 // useMyGroups·useDiscoverGroups 와 같은 값

/** 커버에 실제로 찍힐 글자만 골라 폰트 조각(unicode-range)을 미리 받는다 */
export const warmCoverFont = (lists: Array<GroupListResponse | undefined>): void => {
  if (typeof document === 'undefined' || !document.fonts?.load) return
  const text = [...new Set(lists.flatMap((l) => l?.data.items ?? []).flatMap((g) => [...groupKeyword(g)]))]
    .join('')
    .replace(/\s/g, '')
  if (!text) return
  void ensureFontFamily('blackHanSans')
    .then(() => document.fonts.load('400 40px "Black Han Sans"', text))
    .catch(() => undefined)
}

export const prefetchGroupsList = (): void => {
  // 두 요청을 동기 구간에서 함께 시작한다 — 호출부의 withRequestPriority 가 둘 다에 걸리게
  const my = queryClient.fetchQuery({ queryKey: groupKeys.myGroups(), queryFn: fetchMyGroups, staleTime: STALE_MS })
  const discover = queryClient.fetchQuery({
    queryKey: groupKeys.discover(),
    queryFn: fetchDiscoverGroups,
    staleTime: STALE_MS,
  })
  void Promise.allSettled([my, discover]).then((results) => {
    warmCoverFont(results.map((r) => (r.status === 'fulfilled' ? r.value : undefined)))
  })
}
