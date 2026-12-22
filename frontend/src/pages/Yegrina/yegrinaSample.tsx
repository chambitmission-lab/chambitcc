// 예그리나 미리보기 공용 표본 (DEV 전용) — 사진은 public/ 의 교회 풍경, 글은 지어낸 것
// 운영 글과 번호가 겹치지 않게 음수 id 를 쓰고, 앱의 캐시와 섞이지 않게 따로 만든 QueryClient 에 심는다.
import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { yegrinaKeys } from '../../hooks/queryKeys'
import type { YegrinaMeta, YegrinaPage, YegrinaPost } from '../../types/yegrina'

const IMG = ['winter', 'autumn', 'summer', 'spring'].flatMap((s) => [
  `/images/visit/scene-${s}-day.webp`,
  `/images/visit/scene-${s}-night.webp`,
])

let photoId = -1
const story = (n: number, taken_on: string, count: number, title: string, body: string | null, place: string | null, is_published = true): YegrinaPost => ({
  id: -n, taken_on, title, body, place, is_published,
  photos: Array.from({ length: count }, (_, i) => ({
    id: photoId--, url: IMG[(n - 1 + i) % IMG.length], thumb_url: null, sort_order: i + 1,
  })),
})

const POSTS = [
  story(1, '2026-12-20', 1, '첫눈이 내린 아침', '창을 열었더니 온 동네가 하얗습니다.\n아무도 밟지 않은 길 앞에 한참을 서 있었습니다.', '집 앞 골목'),
  story(2, '2026-12-13', 3, '오랜 벗을 만나고', '세월이 흘러도 웃는 얼굴은 그대로였습니다.', '강화도'),
  story(7, '2026-12-06', 0, '새벽에 적은 글', '조용한 새벽에는 작은 소리도 크게 들립니다.\n오늘은 듣는 사람이 되기로 했습니다.', null),
  story(3, '2026-11-22', 5, '늦가을 산책', '떨어진 잎마다 빛깔이 다릅니다. 하나도 같은 것이 없으니, 지으신 분의 마음이 얼마나 세심하신지요. '.repeat(6), '인천대공원'),
  story(4, '2026-11-08', 2, '저녁 하늘', null, null),
  story(5, '2026-10-04', 8, '손주들과 보낸 하루', '웃음소리가 아직도 귀에 남아 있습니다.', '바닷가', false),
  story(8, '2025-12-21', 2, '눈 덮인 예배당', '발자국 하나 없는 마당을 보며 처음 이곳에 오던 날을 떠올렸습니다.', '교회 마당'),
  story(6, '2025-05-11', 4, '봄날의 꽃길', '걸음을 늦추니 비로소 보이는 것들이 있습니다.', '공원'),
]
const META: YegrinaMeta = {
  years: [2026, 2025],
  total_posts: POSTS.length,
  total_photos: POSTS.reduce((n, p) => n + p.photos.length, 0),
  can_write: true,
}

const makeClient = () => {
  const client = new QueryClient()
  // 먼 훗날 받은 것으로 적어 두면 낡지 않아 서버에 다시 묻지 않는다
  const options = { updatedAt: Date.now() + 1000 * 60 * 60 * 24 }
  client.setQueryData(yegrinaKeys.meta(), META, options)
  for (const year of [null, ...META.years]) {
    const items = POSTS.filter((p) => year === null || p.taken_on.startsWith(String(year)))
    const page: YegrinaPage = { items, page: 1, limit: 10, total: items.length }
    client.setQueryData(yegrinaKeys.posts(year), { pages: [page], pageParams: [1] }, options)
  }
  return client
}

const YegrinaSample = ({ children }: { children: ReactNode }) => {
  const [client] = useState(makeClient)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

export default YegrinaSample
