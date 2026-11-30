import { describe, expect, it } from 'vitest'
import { checkRoster, phoneTail, rowsFromTable, rowsFromText } from './guestRosterParse'

describe('명단 표 읽기', () => {
  it('머리줄의 이름·전화 칸을 찾는다 (순서가 달라도)', () => {
    const rows = rowsFromTable([
      ['구역', '휴대폰', '성명'],
      ['1구역', '010-1234-5678', '김영희'],
      ['', '', ''],
      ['2구역', 1022223333, '박철수'],
    ])
    expect(rows).toEqual([
      { name: '김영희', phone: '010-1234-5678' },
      { name: '박철수', phone: '1022223333' },
    ])
  })

  it('머리줄이 없으면 첫 칸 이름, 둘째 칸 번호', () => {
    expect(rowsFromTable([['김영희', '01012345678']])).toEqual([{ name: '김영희', phone: '01012345678' }])
  })

  it('엑셀에서 복사한 탭 구분 붙여넣기', () => {
    expect(rowsFromText('이름\t전화\n김영희\t010-1234-5678\n박 철수\t010 2222 3333\n')).toEqual([
      { name: '김영희', phone: '010-1234-5678' },
      { name: '박 철수', phone: '010 2222 3333' },
    ])
  })

  it('끝 4자리', () => {
    expect(phoneTail('010-1234-5678')).toBe('5678')
    expect(phoneTail('12')).toBeNull()
    expect(phoneTail('')).toBeNull()
  })
})

describe('명단 검사', () => {
  it('이름+뒷자리 중복은 문제, 동명이인·번호 없음은 안내', () => {
    const check = checkRoster([
      { name: '김영희', phone: '010-1234-5678' },
      { name: '김영희', phone: '010-9999-1111' },
      { name: '김 영희', phone: '5678' },
      { name: '최번호', phone: '' },
      { name: '', phone: '1234' },
    ])
    expect(check.total).toBe(5)
    expect(check.noPhone).toBe(1)
    expect(check.sameName).toBe(1)
    expect(check.problems).toHaveLength(2)
    expect(check.problems[0]).toContain('1·3번째 줄')
  })
})
