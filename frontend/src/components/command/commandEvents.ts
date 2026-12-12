// ⌘K 팔레트·챗봇을 여는 전역 이벤트 이름과 헬퍼 (컴포넌트 파일과 분리 — fast refresh)
import { POPULAR_STALE_MS, fetchCmdkPopular } from '../../api/cmdk'
import { queryClient } from '../../config/queryClient'
import { cmdkKeys } from '../../hooks/queryKeys'

export const OPEN_SEARCH_EVENT = 'chambit:open-search'
export const OPEN_CHATBOT_EVENT = 'chambit:open-chatbot'
export const openCommandPalette = (query?: string) =>
  window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT, { detail: query ? { query } : undefined }))

// 팔레트 청크는 lazy — 트리거에 마우스가 올라오거나 포커스될 때 미리 받아둔다(한 번만).
// 첫 화면의 "많이 찾는" 순위도 같이 받아, 열자마자 순위가 그려지게 한다
// (받은 지 5분이 안 됐으면 요청하지 않고, 실패해도 조용히 넘어간다 — 열 때 팔레트가 다시 묻는다)
let preloaded = false
export const preloadCommandPalette = () => {
  void queryClient.prefetchQuery({ queryKey: cmdkKeys.popular(), queryFn: fetchCmdkPopular, staleTime: POPULAR_STALE_MS, retry: false })
  if (preloaded) return
  preloaded = true
  void import('./CommandPalette')
}

export const isMacLike = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
