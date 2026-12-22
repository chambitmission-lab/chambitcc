// /dev/yegrina — 백엔드·로그인 없이 예그리나 화면을 확인하는 미리보기 (DEV 전용)
// 사진은 public/ 의 교회 풍경을 빌려 쓰고 글은 지어낸 표본이다.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { yegrinaKeys } from '../../hooks/queryKeys'
import type { YegrinaMeta, YegrinaPage, YegrinaPost } from '../../types/yegrina'
import Yegrina from './Yegrina'

const IMG = ['winter', 'autumn', 'summer', 'spring'].flatMap((s) => [
  `/images/visit/scene-${s}-day.webp`,
  `/images/visit/scene-${s}-night.webp`,
])

let photoId = 1
const story = (id: number, taken_on: string, count: number, title: string, body: string | null, place: string | null, is_published = true): YegrinaPost => ({
  id, taken_on, title, body, place, is_published,
  photos: Array.from({ length: count }, (_, i) => ({
    id: photoId++, url: IMG[(id - 1 + i) % IMG.length], thumb_url: null, sort_order: i + 1,
  })),
})

const POSTS = [
  story(1, '2026-12-20', 1, '첫눈이 내린 아침', '창을 열었더니 온 동네가 하얗습니다.\n아무도 밟지 않은 길 앞에 한참을 서 있었습니다.', '집 앞 골목'),
  story(2, '2026-12-13', 3, '오랜 벗을 만나고', '세월이 흘러도 웃는 얼굴은 그대로였습니다.', '강화도'),
  story(3, '2026-11-22', 5, '늦가을 산책', '떨어진 잎마다 빛깔이 다릅니다. 하나도 같은 것이 없으니, 지으신 분의 마음이 얼마나 세심하신지요. '.repeat(6), '인천대공원'),
  story(4, '2026-11-08', 2, '저녁 하늘', null, null),
  story(5, '2026-10-04', 8, '손주들과 보낸 하루', '웃음소리가 아직도 귀에 남아 있습니다.', '바닷가', false),
  story(6, '2025-05-11', 4, '봄날의 꽃길', '걸음을 늦추니 비로소 보이는 것들이 있습니다.', '공원'),
]

const page = (items: YegrinaPost[]): YegrinaPage => ({ items, page: 1, limit: 10, total: items.length })
const META: YegrinaMeta = {
  years: [2026, 2025],
  total_posts: POSTS.length,
  total_photos: POSTS.reduce((n, p) => n + p.photos.length, 0),
  can_write: true,
}

const YegrinaPreview = () => {
  const queryClient = useQueryClient()
  // 렌더 전에 심어야 첫 프레임부터 표본이 보인다
  useState(() => {
    queryClient.setQueryData(yegrinaKeys.meta(), META)
    for (const year of [null, ...META.years]) {
      const items = POSTS.filter((p) => year === null || p.taken_on.startsWith(String(year)))
      queryClient.setQueryData(yegrinaKeys.posts(year), { pages: [page(items)], pageParams: [1] })
    }
    return null
  })
  return <Yegrina preview />
}

export default YegrinaPreview
