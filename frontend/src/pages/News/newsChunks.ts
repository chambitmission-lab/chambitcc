// /news 탭별 지연 청크 — 첫 진입에는 기본 탭(소식 게시판)만 받는다.
//
// 예전엔 News 청크가 7개 탭과 주보 뷰어를 전부 정적으로 끌어와, 소식 목록 하나를 그리는 데
// 파일 38개(gzip 116KB)를 다 받을 때까지 화면이 뜨지 않았다(2026-12-04).
// 로더를 한 곳에 모아 둔 이유: 화면(News.tsx 의 lazy)·진입 선요청(prefetch.ts)·탭 호버 예열이
// 같은 함수를 써야 같은 청크를 한 번만 받는다.
export const loadNoticeArchive = () => import('./components/NoticeArchiveSection')
export const loadNewFamily = () => import('./components/NewFamilySection')
export const loadEventAlbum = () => import('./components/EventAlbumSection')
export const loadCouncil = () => import('./components/CouncilSection')
export const loadOffering = () => import('./components/OfferingSection')
export const loadBulletinShelf = () => import('./components/BulletinShelf')
export const loadBulletinWeekly = () => import('./components/bulletinWeekly/BulletinWeekly')
export const loadDigitalBulletin = () => import('./components/DigitalBulletin')
export const loadBulletinViewer = () => import('./components/InstagramBulletinViewer')

/** 탭 키 → 그 탭을 그리는 데 필요한 청크. 소식 탭은 News 청크에 들어 있어 받을 것이 없다 */
const TAB_CHUNKS: Record<string, (() => Promise<unknown>)[]> = {
  notice: [loadNoticeArchive],
  // 주보 — 이미지 주보 책장이 기본, 디지털 주보는 옆 탭(view=digital)
  bulletin: [loadBulletinShelf],
  'new-family': [loadNewFamily],
  'event-album': [loadEventAlbum],
  council: [loadCouncil],
  offering: [loadOffering],
}

/** 탭 청크 예열 — 실패는 삼킨다(실제로 열 때 lazy 가 다시 시도한다) */
export const warmNewsTab = (tab: string | null | undefined): void => {
  for (const load of TAB_CHUNKS[tab ?? ''] ?? []) void load().catch(() => undefined)
}

/** 나머지 탭 전부 — 첫 화면이 뜬 뒤 한가할 때 한 번 */
export const warmAllNewsTabs = (): void => {
  for (const tab of Object.keys(TAB_CHUNKS)) warmNewsTab(tab)
  void loadBulletinWeekly().catch(() => undefined)
  void loadBulletinViewer().catch(() => undefined)
}
