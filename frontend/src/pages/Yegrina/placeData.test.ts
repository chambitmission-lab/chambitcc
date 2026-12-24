import { describe, expect, it } from 'vitest'
import countries from 'world-atlas/countries-50m.json'
import { PLACES, REGIONS, visitedPlaces } from './placeData'

describe('다녀온 길의 자리', () => {
  it('사진이 있고 자리를 아는 사진첩만 보인다', () => {
    const places = visitedPlaces([
      { name: '남미', count: 1 },
      { name: '이탈리아', count: 2, cover_url: 'a.webp' },
      { name: '스위스', count: 1, cover_url: null },
      { name: '우리 동네', count: 3, cover_url: 'b.webp' },
    ])
    expect(places.map((p) => [p.name, p.cover])).toEqual([['이탈리아', 'a.webp'], ['남미', null]])
  })

  it('사진을 채울 나라는 모두 지도 데이터에 있는 이름이다', () => {
    const names = new Set(countries.objects.countries.geometries.map((g) => g.properties.name))
    for (const land of PLACES.flatMap((p) => p.lands ?? [])) expect(names.has(land), land).toBe(true)
  })

  it('이름이 겹치지 않고, 모든 자리가 제 상자 안에 있다', () => {
    expect(new Set(PLACES.map((p) => p.name)).size).toBe(PLACES.length)
    for (const { name, spot } of PLACES) {
      if (!spot) continue
      const [west, south, east, north] = REGIONS.find((r) => r.key === spot.region)!.box
      const [lng, lat] = spot.at
      expect(lng > west && lng < east && lat > south && lat < north, name).toBe(true)
    }
  })
})
