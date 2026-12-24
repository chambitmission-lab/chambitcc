// 사진첩 묶기 — 표지를 지역으로, 한 곳의 사진을 이야기(같은 날 같은 제목)로 묶는다
import type { YegrinaMeta, YegrinaPost } from '../../types/yegrina'
import { PLACES, REGIONS } from './placeData'

type Album = YegrinaMeta['albums'][number]
export interface Cover extends Album { en: string; group: string }
export interface Group { key: string; ko: string; en: string }

const GROUPS: Group[] = [
  ...REGIONS.map(({ key, ko, en }) => ({ key, ko, en })),
  { key: 'mission', ko: '선교지', en: 'Mission fields' },
  { key: 'etc', ko: '그 밖', en: 'Elsewhere' },
]

/** 사진이 있는 사진첩을 지도의 차례대로. 자리를 모르는 이름은 뒤에 '그 밖'으로 */
export const albumCovers = (albums: YegrinaMeta['albums']): Cover[] => {
  const placeOf = (name: string) => PLACES.findIndex((p) => p.name === name)
  const rank = (name: string) => (placeOf(name) < 0 ? PLACES.length : placeOf(name))
  return albums
    .filter((a) => a.cover_url !== null)
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map((a) => {
      const place = PLACES[placeOf(a.name)]
      return { ...a, en: place?.en ?? a.name, group: place ? (place.spot?.region ?? 'mission') : 'etc' }
    })
}

/** 표지가 하나라도 있는 지역 */
export const coverGroups = (covers: Cover[]): Group[] => GROUPS.filter((g) => covers.some((c) => c.group === g.key))

/** 옮겨 온 글의 앞머리 [묶음 이름]과 '베스트 갤러리 /' 는 떼고 보인다 */
export const storyTitle = (title: string): string =>
  title.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/^베스트 갤러리 \/\s*/, '').trim() || title

export interface Shot { post: YegrinaPost; index: number }
export interface Story { key: string; title: string; date: string; shots: Shot[] }

/** 제목을 되풀이한 첫 줄을 뺀 글 — 비어 있으면 사진만 올린 글이다 */
const saidIn = ({ title, body }: YegrinaPost): string => {
  const text = body?.trim() ?? ''
  const head = [title, title.replace(/^\s*\[[^\]]*\]\s*/, '')].find((t) => text.startsWith(t))
  return head ? text.slice(head.length).trim() : text
}

/**
 * 최신순 글을 이야기로 묶는다. 나눠 올린 사진은 한 편처럼 이어서 넘기고,
 * 사진마다 설명이 다르면 제 글을 그대로 달고 있게 둔다.
 * 더 받을 글이 있으면 마지막 이야기는 덜 왔을 수 있어 다음 묶음까지 미룬다
 */
export const groupStories = (posts: YegrinaPost[], hasMore: boolean): Story[] => {
  const map = new Map<string, YegrinaPost[]>()
  for (const post of posts) {
    if (post.photos.length === 0) continue
    const key = `${post.taken_on} ${storyTitle(post.title)}`
    map.set(key, [...(map.get(key) ?? []), post])
  }
  const stories = [...map].map(([key, group]): Story => {
    const told = group.filter((p) => saidIn(p) !== '')
    const whole = told.length <= 1 ? [{ ...(told[0] ?? group[0]), photos: group.flatMap((p) => p.photos) }] : group
    return {
      key,
      title: storyTitle(group[0].title),
      date: group[0].taken_on,
      shots: whole.flatMap((post) => post.photos.map((_, index) => ({ post, index }))),
    }
  })
  return hasMore && stories.length > 1 ? stories.slice(0, -1) : stories
}
