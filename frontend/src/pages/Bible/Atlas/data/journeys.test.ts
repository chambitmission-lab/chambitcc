import { describe, expect, it } from 'vitest'
import { JOURNEYS, ALL_JOURNEY_PLACE_IDS } from './journeys'
import { PLACES } from './places'
import { MAP_BBOX } from '../projection'
import { buildQuestions } from '../useMapQuiz'

// 여정·장소 데이터는 손으로 쓴다 — 슬러그 오타 하나면 핀이 (0,0)에 찍히거나
// 도장 분모가 어긋난다. 화면에서 눈으로 찾기 전에 여기서 잡는다.
describe('지도여행 데이터', () => {
  it('첫 여정은 아브라함이고 id 는 겹치지 않는다', () => {
    expect(JOURNEYS[0].id).toBe('abraham')
    expect(new Set(JOURNEYS.map((j) => j.id)).size).toBe(JOURNEYS.length)
  })

  it('모든 지점의 장소가 사전에 있고 슬러그가 id 와 같다', () => {
    for (const [key, place] of Object.entries(PLACES)) {
      expect(place.id, key).toBe(key)
      // 백엔드 스키마(bible_atlas.py PLACE_ID_RE)와 같은 규약
      expect(key).toMatch(/^[a-z0-9][a-z0-9-]{0,63}$/)
    }
    for (const journey of JOURNEYS) {
      for (const stop of journey.stops) {
        expect(PLACES[stop.place], `${journey.id} → ${stop.place}`).toBeDefined()
      }
    }
  })

  it('장소는 지도 상자 안에 있다', () => {
    for (const id of ALL_JOURNEY_PLACE_IDS) {
      const place = PLACES[id]
      expect(place.lng, id).toBeGreaterThan(MAP_BBOX.west)
      expect(place.lng, id).toBeLessThan(MAP_BBOX.east)
      expect(place.lat, id).toBeGreaterThan(MAP_BBOX.south)
      expect(place.lat, id).toBeLessThan(MAP_BBOX.north)
    }
  })

  it('같은 장소가 연달아 나오지 않는다 (길이 0 인 구간은 그릴 수 없다)', () => {
    for (const journey of JOURNEYS) {
      journey.stops.forEach((stop, i) => {
        if (i > 0) expect(stop.place, `${journey.id} #${i}`).not.toBe(journey.stops[i - 1].place)
      })
    }
  })

  it('본문 참조는 1~66권 안이고 라벨이 있다', () => {
    const refs = [
      ...JOURNEYS.flatMap((j) => j.stops.flatMap((s) => (s.ref ? [s.ref] : []))),
      ...Object.values(PLACES).flatMap((p) => (p.events ?? []).map((e) => e.ref)),
    ]
    for (const ref of refs) {
      expect(ref.book, ref.label).toBeGreaterThanOrEqual(1)
      expect(ref.book, ref.label).toBeLessThanOrEqual(66)
      expect(ref.chapter, ref.label).toBeGreaterThanOrEqual(1)
      expect(ref.label.length).toBeGreaterThan(0)
    }
  })

  it('어느 여정이든 퀴즈를 다섯 문제 낼 수 있다', () => {
    for (const journey of JOURNEYS) {
      const questions = buildQuestions(journey)
      expect(questions.length, journey.id).toBe(5)
      for (const q of questions) {
        expect(q.choices, journey.id).toContain(q.answer)
        expect(new Set(q.choices).size, journey.id).toBe(3)
        if (q.kind === 'next') expect(q.choices).not.toContain(q.anchor)
      }
    }
  })
})
