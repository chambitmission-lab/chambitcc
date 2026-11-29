import { describe, expect, it } from 'vitest'
import { parseFamilyNews } from './familyNews'

const BODY = `출산 / 최지은 성도(조성호 성도) 득남 (2교구 9지구 이현정 구역, 28여/부부선)
결혼 / 이왕희 집사(김형춘 집사)의 딸 이어진 양 (3교구 15지구 김춘희 구역. 11남/15여)
조용호 성도(맹정호 권사)의 아들 조형준 군 (2교구 6지구 김미화 구역. 7남/15여)
12월 5일(토) 오후 2시, 센트럴파크호텔 웨딩홀 7층 워터폴홀
장례 / 이선숙 권사 모친상 (2교구 8지구 임선옥 구역, 11여)
이남희 집사 부친상 (2교구 6지구 이유정 구역. 24여)`

describe('parseFamilyNews', () => {
  it('머리말로 묶고 끝 괄호는 소속으로, 날짜 줄은 묶음 일시로', () => {
    const g = parseFamilyNews(BODY)!
    expect(g.map(x => [x.label, x.tone, x.entries.length, x.details.length])).toEqual([
      ['출산', 'joy', 1, 0],
      ['결혼', 'joy', 2, 1],
      ['장례', 'sorrow', 2, 0],
    ])
    expect(g[0].entries[0]).toEqual({ text: '최지은 성도(조성호 성도) 득남', meta: '2교구 9지구 이현정 구역 · 28여/부부선' })
    expect(g[1].entries[0].meta).toBe('3교구 15지구 김춘희 구역 · 11남/15여')
    expect(g[1].details[0]).toBe('12월 5일(토) 오후 2시, 센트럴파크호텔 웨딩홀 7층 워터폴홀')
  })

  it('머리말로 시작하지 않는 안내문은 건드리지 않는다', () => {
    expect(parseFamilyNews('다음 주일 오후 2시 제직회가 있습니다.\n본당')).toBeNull()
  })
})
