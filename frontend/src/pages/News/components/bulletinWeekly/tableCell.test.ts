import { describe, expect, it } from 'vitest'
import { parseTableCell } from './tableCell'

describe('parseTableCell', () => {
  it('① 묶음과 1. 묶음을 나눈다', () => {
    const d = parseTableCell(
      '① 교회사무실 비치된 신청서로 신청 ② 발급된 증명서 수령하여 제출 하시면 됩니다. 1. 전자기부급 발급을 2026년분부터 발급하려 하였으나 2027년분 부터 발급하기로 하였습니다. 2. 2027년분부터 전자기부발급을 원하신신 이름으로만 발급하오니 우측내용 참고하세요.',
    )!
    expect(d.groups).toHaveLength(2)
    expect(d.groups[0].items.map((x) => x.n)).toEqual([1, 2])
    expect(d.groups[0].items[1].text).toBe('발급된 증명서 수령하여 제출 하시면 됩니다.')
    expect(d.groups[0].heading).toBeUndefined()
    expect(d.groups[1].heading).toBeUndefined()
    expect(d.groups[1].items[1].text.startsWith('2027년분부터')).toBe(true)
  })

  it('줄표는 하위 줄, 번호 재시작은 새 묶음 + 붙은 소제목 분리', () => {
    const d = parseTableCell(
      '① 국세청으로 전자발급 ② 전자발급을 위해 개인정보 동의해 주셔야 합니다. - 주민번호, 성명, 주소 - 미동의시 발급안됨 전자발급을 위한 필수 내용 ① 현금자명으로만 발급(법인세법 시행령 155조의 2) - 발급 받으려 하시는분으로 헌금하셔야 합니다 - 타인명의 발급불가 ② 위반시 불성실가산세 처벌(법인세법 제 75조 4)',
    )!
    expect(d.groups).toHaveLength(2)
    expect(d.groups[0].items[1].subs).toEqual(['주민번호, 성명, 주소', '미동의시 발급안됨'])
    expect(d.groups[1].heading).toBe('전자발급을 위한 필수 내용')
    expect(d.groups[1].items[0].subs).toEqual(['발급 받으려 하시는분으로 헌금하셔야 합니다', '타인명의 발급불가'])
    expect(d.groups[1].items[1].text).toBe('위반시 불성실가산세 처벌(법인세법 제 75조 4)')
  })

  it('날짜·평범한 칸은 건드리지 않는다', () => {
    expect(parseTableCell('2026.01.01.~2026.12.31')).toBeNull()
    expect(parseTableCell('수기(종이)발급')).toBeNull()
    expect(parseTableCell('① 2027.01.02.~03.09 ② 2027.05.01.~05.31')!.groups[0].items).toHaveLength(2)
  })
})
