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
  spot?: {
    region: RegionKey
    at: LngLat
    below?: boolean
    /** 나라들이 멀리 떨어져 있을 때 한눈에 볼 상자 */
    view?: Box
  }
  /** 사진을 채울 나라(지도 데이터 이름). 여러 나라를 묶은 이름은 목사님 글에 적힌 나라만 — 새 나라 글이 오르면 더한다 */
  lands?: string[]
  /** 색만 입힌다 — 대표 사진이 다른 나라에서 찍은 것일 수 있을 때 */
  tintOnly?: boolean
}

/** 오른쪽 끝은 휴대폰에서 '우리나라' 이름표가 잘리지 않을 만큼 */
export const WORLD: Box = [-96, -42, 169, 68]
/** 부천 — 모든 길이 시작되는 곳 */
export const HOME: LngLat = [126.78, 37.5]

export const REGIONS: Region[] = [
  { key: 'europe', ko: '유럽과 성지', en: 'Europe and the Holy Land', at: [14, 46], box: [-9, 30.5, 41, 55.5] },
  { key: 'asia', ko: '아시아', en: 'Asia', at: [102, 24], box: [84, 7, 124, 46], below: true },
  { key: 'korea', ko: '우리나라', en: 'Korea', at: [127.6, 36.8], box: [122.5, 32.7, 132.5, 42.6] },
  { key: 'south', ko: '남미', en: 'South America', at: [-63, -27], box: [-118, -56, -34, 33] },
]

export const PLACES: Place[] = [
  { name: '이탈리아', en: 'Italy', kind: 'trip', spot: { region: 'europe', at: [12.8, 41.3], below: true }, lands: ['Italy'] },
  { name: '스위스', en: 'Switzerland', kind: 'trip', spot: { region: 'europe', at: [6, 46.6] }, lands: ['Switzerland'] },
  { name: '독일', en: 'Germany', kind: 'trip', spot: { region: 'europe', at: [11, 51.6] }, lands: ['Germany'] },
  { name: '스페인', en: 'Spain', kind: 'trip', spot: { region: 'europe', at: [-3.7, 40.2] }, lands: ['Spain'] },
  { name: '동유럽', en: 'Eastern Europe', kind: 'trip', spot: { region: 'europe', at: [15.2, 47.9] }, lands: ['Austria'] },
  { name: '발칸', en: 'The Balkans', kind: 'trip', spot: { region: 'europe', at: [17.6, 44.5] }, lands: ['Croatia'] },
  { name: '그리스', en: 'Greece', kind: 'trip', spot: { region: 'europe', at: [22.6, 38.6], below: true }, lands: ['Greece'] },
  { name: '터키', en: 'Turkey', kind: 'trip', spot: { region: 'europe', at: [30.2, 39.3] }, lands: ['Turkey'] },
  { name: '성지순례', en: 'Holy Land', kind: 'holy', spot: { region: 'europe', at: [35.1, 31.6] }, lands: ['Israel', 'Palestine', 'Jordan', 'Egypt'], tintOnly: true },
  { name: '중국', en: 'China', kind: 'trip', spot: { region: 'asia', at: [106, 33] }, lands: ['China'] },
  { name: '미얀마', en: 'Myanmar', kind: 'trip', spot: { region: 'asia', at: [95.5, 21.5] }, lands: ['Myanmar'] },
  { name: '아시아', en: 'Asia', kind: 'trip', spot: { region: 'asia', at: [105, 13] }, lands: ['Cambodia', 'Vietnam'] },
  { name: '우리나라', en: 'Korea', kind: 'trip', spot: { region: 'korea', at: [128.9, 35.9] }, lands: ['South Korea'] },
  { name: '인천/부천', en: 'Incheon and Bucheon', kind: 'trip', spot: { region: 'korea', at: [126.7, 37.45] }, lands: ['South Korea'] },
  { name: '제주도', en: 'Jeju', kind: 'trip', spot: { region: 'korea', at: [126.5, 33.4] }, lands: ['South Korea'] },
  { name: '북한', en: 'North Korea', kind: 'trip', spot: { region: 'korea', at: [127.3, 40.8] }, lands: ['North Korea'] },
  { name: '남미', en: 'South America', kind: 'trip', spot: { region: 'south', at: [-63, -27], view: [-118, -56, -34, 33] }, lands: ['Argentina', 'Peru', 'Mexico', 'Cuba'] },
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
