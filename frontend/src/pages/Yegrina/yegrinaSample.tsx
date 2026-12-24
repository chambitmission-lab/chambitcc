// 예그리나 미리보기 공용 표본 (DEV 전용) — 사진은 public/ 의 교회 풍경, 글은 지어낸 것
// 운영 글과 번호가 겹치지 않게 음수 id 를 쓰고, 앱의 캐시와 섞이지 않게 따로 만든 QueryClient 에 심는다.
import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { yegrinaKeys } from '../../hooks/queryKeys'
import type { YegrinaCalendar, YegrinaDocNode, YegrinaFilter, YegrinaMeta, YegrinaPage, YegrinaPost, YegrinaRoom, YegrinaRoomLayout } from '../../types/yegrina'
import { monthEnd } from './yegrinaModel'

const IMG = ['winter', 'autumn', 'summer', 'spring'].flatMap((s) => [
  `/images/visit/scene-${s}-day.webp`,
  `/images/visit/scene-${s}-night.webp`,
])

let photoId = -1
const story = (n: number, taken_on: string, count: number, title: string, body: string | null, place: string | null, is_published = true, room: string | null = null, album: string | null = null): YegrinaPost => ({
  id: -n, taken_on, title, body, place, room, album, is_published,
  photos: Array.from({ length: count }, (_, i) => ({
    id: photoId--, url: IMG[(n - 1 + i) % IMG.length], thumb_url: null, sort_order: i + 1,
  })),
})

const POSTS = [
  story(1, '2026-12-20', 1, '첫눈이 내린 아침', '창을 열었더니 온 동네가 하얗습니다.\n아무도 밟지 않은 길 앞에 한참을 서 있었습니다.', '집 앞 골목', true, 'yegeul'),
  story(9, '2026-12-20', 0, '기다리는 마음', '오늘은 기다림에 대해 생각했습니다.', null, true, 'today'),
  story(10, '2026-12-20', 0, '말씀 앞에서', '짧은 구절을 오래 읽었습니다.', null, true, 'meditation'),
  story(11, '2026-12-19', 2, '긴 글을 읽는 자리', ['본문 / 미리보기 1장 1-2절; “미리보기에 쓰는 지어낸 본문입니다.”', ...Array.from({ length: 6 }, () => '긴 글이 어떻게 앉는지 보려고 지어낸 문단입니다. 줄이 넉넉히 이어져야 읽는 판의 폭과 줄 사이를 가늠할 수 있습니다. '.repeat(4))].join('\n\n'), null, true, 'word'),
  story(2, '2026-12-13', 3, '오랜 벗을 만나고', '세월이 흘러도 웃는 얼굴은 그대로였습니다.', '강화도', true, 'yegeul', '강화도'),
  story(7, '2026-12-06', 0, '새벽에 적은 글', '조용한 새벽에는 작은 소리도 크게 들립니다.\n오늘은 듣는 사람이 되기로 했습니다.', null, true, 'today'),
  story(3, '2026-11-22', 5, '늦가을 산책', '떨어진 잎마다 빛깔이 다릅니다. 하나도 같은 것이 없으니, 지으신 분의 마음이 얼마나 세심하신지요. '.repeat(6), '인천대공원', true, 'yegeul', '우리 동네'),
  story(4, '2026-11-08', 2, '저녁 하늘', null, null),
  story(5, '2026-10-04', 8, '손주들과 보낸 하루', '웃음소리가 아직도 귀에 남아 있습니다.', '바닷가', false, null, '바닷가'),
  story(8, '2025-12-21', 2, '눈 덮인 예배당', '발자국 하나 없는 마당을 보며 처음 이곳에 오던 날을 떠올렸습니다.\n\n눈은 지붕과 담장을 가리지 않고 고르게 덮었습니다. 은혜도 그렇게 내린다고 생각하니 마음이 환해집니다.\n\n오늘은 이 길을 천천히 걷겠습니다.', '교회 마당', true, 'photo'),
  story(6, '2025-05-11', 4, '봄날의 꽃길', '걸음을 늦추니 비로소 보이는 것들이 있습니다.', '공원', true, 'photo'),
  story(15, '2019-06-03', 9, '지어낸 이탈리아 여행', '미리보기에 쓰는 지어낸 글입니다. '.repeat(8), '로마', true, null, '이탈리아'),
  story(16, '2018-04-10', 3, '지어낸 그리스 여행', '미리보기에 쓰는 지어낸 글입니다.', null, true, null, '그리스'),
  story(17, '2017-04-10', 3, '지어낸 성지순례', '미리보기에 쓰는 지어낸 글입니다.', null, true, null, '성지순례'),
  story(18, '2016-02-10', 2, '지어낸 남미 여행', null, null, true, null, '남미'),
  story(19, '2015-05-10', 2, '지어낸 제주도 여행', null, null, true, null, '제주도'),
  story(20, '2014-08-10', 2, '지어낸 선교트립', null, null, true, null, '선교트립'),
  story(14, '2012-04-17', 0, '지어낸 어린 시절 이야기 [2]', '미리보기에 쓰는 지어낸 이야기입니다.\n\n두 번째 문단입니다.', null, false, 'hometown'),
  story(13, '2012-04-16', 3, '지어낸 어린 시절 이야기 [1]', Array.from({ length: 5 }, () => '긴 이야기가 접히고 펼쳐지는 모습을 보려고 지어낸 문단입니다. '.repeat(4)).join('\n\n'), null, true, 'hometown'),
  story(12, '2011-07-26', 1, '지어낸 고향', '마을 앞에 작은 내가 흘렀습니다.', null, true, 'hometown'),
]
// 꾸민 글 표본 — 서식이 읽는 화면에 어떻게 앉는지
const mark = (text: string, type: string, v?: string) => ({ type: 'text', text, marks: [v ? { type, attrs: { v } } : { type }] })
const line = (...content: YegrinaDocNode[]): YegrinaDocNode => ({ type: 'paragraph', content })
const plain = (text: string): YegrinaDocNode => ({ type: 'text', text })
const STYLED = POSTS[4]
STYLED.body_doc = {
  type: 'doc',
  content: [
    line(plain('세월이 흘러도 '), mark('웃는 얼굴은', 'ygrMarker', 'yellow'), plain(' '), mark('그대로였습니다.', 'bold')),
    { type: 'ygrPhoto', attrs: { ref: String(STYLED.photos[1].id), caption: '다시 만난 자리', w: 'full' } },
    { type: 'heading', attrs: { level: 2 }, content: [plain('함께 걸은 길')] },
    line(mark('파란 글씨', 'ygrColor', 'blue'), plain('와 '), mark('손글씨', 'ygrFont', 'pen'), plain(', '), mark('큰 글씨', 'ygrSize', '30'), plain('를 섞어 보았습니다.')),
    { type: 'blockquote', content: [line(plain('오래된 벗은 오래된 길과 같습니다.'))] },
    { type: 'bulletList', content: ['차 한 잔', '긴 이야기'].map((t) => ({ type: 'listItem', content: [line(plain(t))] })) },
  ],
}
const tally = <T extends string>(values: (T | null)[]) =>
  [...new Set(values.filter((v): v is T => v !== null))].map((name) => ({ name, count: values.filter((v) => v === name).length }))
const ROOM_NAMES: [string, string, YegrinaRoomLayout][] = [
  ['today', '오늘방', 'text'], ['yegeul', '예글방', 'text'], ['meditation', '말씀 묵상방', 'short'], ['photo', '사진과묵상', 'photo'],
  ['word', '말씀방', 'text'], ['pastoral', '목회방', 'text'], ['hometown', '나의 살던 곳', 'text'],
]
const ROOMS: YegrinaRoom[] = ROOM_NAMES.map(([slug, name, layout]) => ({
  slug, name, name_en: null, layout, is_hidden: false, count: POSTS.filter((p) => p.room === slug).length, can_delete: false,
}))
const META: YegrinaMeta = {
  years: [...new Set(POSTS.map((p) => Number(p.taken_on.slice(0, 4))))],
  total_posts: POSTS.length,
  total_photos: POSTS.reduce((n, p) => n + p.photos.length, 0),
  shelf: ROOMS,
  albums: tally(POSTS.map((p) => p.album)).map((a) => ({ ...a, cover_url: POSTS.find((p) => p.album === a.name)?.photos[0]?.url ?? null, photo_count: POSTS.filter((p) => p.album === a.name).reduce((n, p) => n + p.photos.length, 0), titles: POSTS.filter((p) => p.album === a.name).map((p) => p.title) })),
  can_write: true,
  can_manage: true,
}
const MONTHS = [...new Set(POSTS.map((p) => p.taken_on.slice(0, 7)))]

const calendarOf = (month: string): YegrinaCalendar => ({
  month,
  days: [...new Set(POSTS.map((p) => p.taken_on))].filter((d) => d.startsWith(month)).sort().map((date) => {
    const list = POSTS.filter((p) => p.taken_on === date)
    return { date, count: list.length }
  }),
  prev: MONTHS.find((m) => m < month) ?? null,
  next: [...MONTHS].reverse().find((m) => m > month) ?? null,
})

const makeClient = () => {
  const client = new QueryClient()
  // 먼 훗날 받은 것으로 적어 두면 낡지 않아 서버에 다시 묻지 않는다
  const options = { updatedAt: Date.now() + 1000 * 60 * 60 * 24 }
  const seedList = (filter: YegrinaFilter, items: YegrinaPost[]) => {
    const page: YegrinaPage = { items, page: 1, limit: 20, total: items.length }
    client.setQueryData(yegrinaKeys.posts(filter), { pages: [page], pageParams: [1] }, options)
  }
  client.setQueryData(yegrinaKeys.meta(), META, options)
  client.setQueryData(yegrinaKeys.calendar(null), calendarOf(MONTHS[0]), options)
  for (const month of [...MONTHS, '2026-12', '2025-12']) client.setQueryData(yegrinaKeys.calendar(month), calendarOf(month), options)
  for (const post of POSTS) {
    client.setQueryData(yegrinaKeys.post(post.id), post, options)
    seedList({ day: post.taken_on }, POSTS.filter((p) => p.taken_on === post.taken_on))
  }
  client.setQueryData(yegrinaKeys.family(), [
    { slug: 'greeting', title: '첫인사', body: '찾아와 주셔서 고맙습니다.\n천천히 둘러보고 가세요.' },
    { slug: 'couple', title: '우리 두 사람', body: '미리보기에 쓰는 지어낸 글입니다.' },
  ], options)
  seedList({}, POSTS)
  for (const until of [...MONTHS.map(monthEnd), ...POSTS.map((p) => p.taken_on)]) seedList({ until }, POSTS.filter((p) => p.taken_on <= until))
  for (const album of [undefined, ...META.albums.map((a) => a.name)]) {
    seedList({ hasPhotos: true, album }, POSTS.filter((p) => p.photos.length > 0 && (!album || p.album === album)))
  }
  for (const { slug: room } of ROOMS) seedList({ room }, POSTS.filter((p) => p.room === room))
  return client
}

const YegrinaSample = ({ children }: { children: ReactNode }) => {
  const [client] = useState(makeClient)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

export default YegrinaSample
