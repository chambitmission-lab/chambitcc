// 다녀온 길의 자리 — 사진첩 이름을 지도 위 한 점과 잇는다. 새 곳을 다녀오시면 여기에 한 줄 더한다
import type { YegrinaMeta } from '../../types/yegrina'

export type LngLat = [lng: number, lat: number]
export type Box = [west: number, south: number, east: number, north: number]
export type RegionKey = 'europe' | 'asia' | 'korea' | 'south'
export type PlaceKind = 'trip' | 'holy' | 'mission'

export interface Region {
  key: RegionKey
  ko: string
  en: string
  at: LngLat
  /** 가까이 볼 때 다 들어와야 하는 상자 */
  box: Box
  /** 사진을 자리 아래에 둔다 — 이웃과 겹치지 않게 */
  below?: boolean
}

export interface Place {
  /** 사진첩 이름 그대로 */
  name: string
  en: string
  kind: PlaceKind
  /** 한 나라가 아닌 선교지 사진첩은 자리가 없다 — 이름으로만 고른다 */
  spot?: { region: RegionKey; at: LngLat; below?: boolean }
  /** 색칠할 나라(지도 데이터 이름). 여러 나라를 묶은 이름은 어디를 다녀오셨는지 몰라 비워 둔다 */
  lands?: string[]
}

export const WORLD: Box = [-92, -42, 152, 68]
/** 부천 — 모든 길이 시작되는 곳 */
export const HOME: LngLat = [126.78, 37.5]

export const REGIONS: Region[] = [
  { key: 'europe', ko: '유럽과 성지', en: 'Europe and the Holy Land', at: [14, 46], box: [-9, 29, 41, 57] },
  { key: 'asia', ko: '아시아', en: 'Asia', at: [102, 24], box: [84, 7, 124, 46], below: true },
  { key: 'korea', ko: '우리나라', en: 'Korea', at: [127.6, 36.8], box: [122.5, 32.6, 132.5, 43.2] },
  { key: 'south', ko: '남미', en: 'South America', at: [-60, -14], box: [-90, -50, -30, 14] },
]

export const PLACES: Place[] = [
  { name: '이탈리아', en: 'Italy', kind: 'trip', spot: { region: 'europe', at: [12.3, 42.6], below: true }, lands: ['Italy'] },
  { name: '스위스', en: 'Switzerland', kind: 'trip', spot: { region: 'europe', at: [6.6, 46.4] }, lands: ['Switzerland'] },
  { name: '독일', en: 'Germany', kind: 'trip', spot: { region: 'europe', at: [11, 51.6] }, lands: ['Germany'] },
  { name: '스페인', en: 'Spain', kind: 'trip', spot: { region: 'europe', at: [-3.7, 40.2] }, lands: ['Spain'] },
  { name: '동유럽', en: 'Eastern Europe', kind: 'trip', spot: { region: 'europe', at: [20, 51] } },
  { name: '발칸', en: 'The Balkans', kind: 'trip', spot: { region: 'europe', at: [20.2, 44.6] } },
  { name: '그리스', en: 'Greece', kind: 'trip', spot: { region: 'europe', at: [22.6, 38.6], below: true }, lands: ['Greece'] },
  { name: '터키', en: 'Turkey', kind: 'trip', spot: { region: 'europe', at: [33.5, 39] }, lands: ['Turkey'] },
  { name: '성지순례', en: 'Holy Land', kind: 'holy', spot: { region: 'europe', at: [35.1, 31.6] }, lands: ['Israel', 'Palestine'] },
  { name: '중국', en: 'China', kind: 'trip', spot: { region: 'asia', at: [106, 33] }, lands: ['China'] },
  { name: '미얀마', en: 'Myanmar', kind: 'trip', spot: { region: 'asia', at: [95.5, 21.5] }, lands: ['Myanmar'] },
  { name: '아시아', en: 'Asia', kind: 'trip', spot: { region: 'asia', at: [105, 14.5] } },
  { name: '우리나라', en: 'Korea', kind: 'trip', spot: { region: 'korea', at: [128.9, 35.9] }, lands: ['South Korea'] },
  { name: '인천/부천', en: 'Incheon and Bucheon', kind: 'trip', spot: { region: 'korea', at: [126.7, 37.45] }, lands: ['South Korea'] },
  { name: '제주도', en: 'Jeju', kind: 'trip', spot: { region: 'korea', at: [126.5, 33.4] }, lands: ['South Korea'] },
  { name: '북한', en: 'North Korea', kind: 'trip', spot: { region: 'korea', at: [126.6, 40] }, lands: ['North Korea'] },
  { name: '남미', en: 'South America', kind: 'trip', spot: { region: 'south', at: [-60, -14] } },
  { name: '선교트립', en: 'Mission trips', kind: 'mission' },
  { name: '선교지 탐방', en: 'Mission field visits', kind: 'mission' },
  { name: '선교지 사진', en: 'Mission field photos', kind: 'mission' },
]

export type VisitedPlace = Place & { cover: string | null }

/** 사진이 있는 사진첩만. 옛 서버는 대표 사진을 알려 주지 않는다(undefined) — 그때는 이름만 보인다 */
export const visitedPlaces = (albums: YegrinaMeta['albums']): VisitedPlace[] =>
  PLACES.flatMap((place) => {
    const album = albums.find((a) => a.name === place.name)
    return album && album.cover_url !== null ? [{ ...place, cover: album.cover_url ?? null }] : []
  })
