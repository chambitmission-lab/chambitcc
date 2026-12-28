import { describe, expect, it } from 'vitest'
import type { OrgUnit, ServeData } from '../../types/organization'
import { buildServeModel, choseong, committeeRows, committeeTitle, matchIndex, matchRows, parseNames, placeAnchor, plainNames, shapeCommittee, splitRoster, visibleAnchors } from './serveModel'

const unit = (over: Partial<OrgUnit>): OrgUnit => ({
  id: 1, parent_id: null, name: '', unit_type: 'department', sort_order: 0, is_active: true, note: null, area: 'org', staff: [], children: [], ...over,
})
const staff = (role: string, names: string | null, members_only = false) => ({ role, names, members_only })

describe('parseNames', () => {
  it('묶음 끝 직함은 묶음 전체에, 이름마다 붙은 직함은 그 사람에', () => {
    expect(plainNames('구하서 · 천영구 장로 / 김장겸 집사')).toBe('구하서 장로 · 천영구 장로 · 김장겸 집사')
    expect(plainNames('남성민 목사 · 김은정 전도사')).toBe('남성민 목사 · 김은정 전도사')
  })
  it('동명이인 표시(A·B)를 떼고, 예배 부 접두는 따로 둔다', () => {
    expect(parseNames('박상호B 장로')).toEqual([{ kind: 'person', name: '박상호', title: '장로', prefix: '' }])
    expect(parseNames('김영기 / 2부 김영기')[1]).toEqual({ kind: 'person', name: '김영기', title: '', prefix: '2부' })
  })
  it('모임 이름은 사람으로 쪼개지 않는다', () => {
    expect(parseNames('아가페 중창단')).toEqual([{ kind: 'text', text: '아가페 중창단' }])
    expect(parseNames('임현옥 / 은퇴장로회')[1]).toEqual({ kind: 'text', text: '은퇴장로회' })
    expect(parseNames('참빛선교중보기도방 회원')[0].kind).toBe('text')
    // '허명회'처럼 '회'로 끝나는 이름은 사람
    expect(parseNames('윤금자 · 허명회 권사').map((p) => p.kind)).toEqual(['person', 'person'])
  })
})

describe('shapeCommittee', () => {
  it('담당자 없는 국 하나뿐이면 머리말을 생략하고, 국 아닌 부서는 한 묶음으로', () => {
    const c = shapeCommittee(unit({ unit_type: 'committee', children: [unit({ unit_type: 'bureau', name: '예배국', children: [unit({ name: '안내부' })] })] }))
    expect(c.groups[0].name).toBeNull()
    const d = shapeCommittee(unit({ unit_type: 'committee', children: [unit({ id: 2, name: '가' }), unit({ id: 3, name: '나' })] }))
    expect(d.groups).toHaveLength(1)
    expect(d.depts.map((x) => x.name)).toEqual(['가', '나'])
  })
})

describe('splitRoster', () => {
  it('긴 명단만 접어 두고 짧은 명단은 그대로 보인다', () => {
    const names = Array.from({ length: 21 }, (_, i) => `김가${String.fromCharCode(0xac00 + i * 28)}`).join(' ')
    const long = splitRoster([staff('부장', '강민자'), staff('대원', names, true)])
    expect(long.lead.map((s) => s.role)).toEqual(['부장'])
    expect(long.roster.map((s) => s.role)).toEqual(['대원'])
    expect(splitRoster([staff('부장', '강민자'), staff('팀원', '김윤정 김작', true)]).roster).toEqual([])
  })
})

describe('찾기', () => {
  const data: ServeData = {
    mission: [unit({ name: '참빛선교회', unit_type: 'committee', area: 'mission', staff: [staff('총무', '오기석')], children: [unit({ id: 9, name: '해외선교부', staff: [staff('팀원', null, true)] })] })],
    committees: [
      unit({ id: 4, name: '찬양위원회', unit_type: 'committee', staff: [staff('총무', '김영기')], children: [unit({ id: 22, name: '밝은빛 찬양대', staff: [staff('', '정병휘')] })] }),
      unit({ id: 7, name: '관리위원회', unit_type: 'committee', staff: [staff('위원장', '김영기')], children: [] }),
    ],
    parishes: [unit({ id: 30, name: '1교구', area: 'parish', staff: [staff('담당', '남성민 목사')] })],
    members_visible: false,
  } as ServeData
  const model = buildServeModel(data)

  it('초성으로 이름을 찾는다', () => {
    expect(choseong('김영기')).toBe('ㄱㅇㄱ')
    expect(matchIndex('밝은빛 찬양대', 'ㅊㅇ')).toBe(4)
    // 김영기 님이 있는 두 위원회만 남는다
    expect(visibleAnchors(model, 'ㄱㅇㄱ').map((a) => a.id)).toEqual(['c4', 'c7'])
  })
  it('한 사람이 섬기는 모든 자리와 찾아갈 블록', () => {
    const places = model.people.get('김영기')?.places ?? []
    expect(places.map((p) => p.unit)).toEqual(['찬양위원회', '관리위원회'])
    expect(places.map(placeAnchor)).toEqual(['c4', 'c7'])
    expect(model.people.get('남성민')?.places[0]).toMatchObject({ section: 'parish', role: '담당 교역자', parishId: 30 })
    expect(placeAnchor(model.people.get('남성민')!.places[0])).toBe('parish')
  })
  it('제목이 맞으면 줄 전부, 아니면 맞는 줄만, 없으면 블록째 숨긴다', () => {
    const c = model.committees[0]
    expect(matchRows(committeeTitle(c), committeeRows(c), '찬양위')).toEqual([true])
    expect(matchRows(committeeTitle(c), committeeRows(c), '정병휘')).toEqual([true])
    expect(matchRows(committeeTitle(c), committeeRows(c), '주차')).toBeNull()
    // 부서가 없는 위원회도 제목으로 찾으면 남는다
    expect(matchRows(committeeTitle(model.committees[1]), [], '관리')).toEqual([])
  })
  it('찾지 않을 때는 선교회·위원회·교구·캠페인 순서로 전부', () => {
    expect(visibleAnchors(model, '').map((a) => a.id)).toEqual(['mission', 'c4', 'c7', 'parish', 'campaign'])
    expect(visibleAnchors(model, '1교구').map((a) => a.id)).toEqual(['parish'])
  })
})
