// 중보 릴레이 — 매주 멤버 한 명이 "이번 주의 이름"이 되어 자동 순환.
// 서버 상태 없이 결정적으로 계산: 같은 주엔 모두에게 같은 사람이 보인다 (가입순 정렬 → KST 주차 % 인원수)
import type { GroupMember } from '../../../types/prayer'
import { KST_OFFSET_MS } from '../../../utils/kstTime'

// KST 기준 epoch 주 번호 (1970-01-01이 목요일 → +3일 보정하면 월요일 시작 주)
const kstWeekIndex = (): number => {
  const days = Math.floor((Date.now() + KST_OFFSET_MS) / 86400000)
  return Math.floor((days + 3) / 7)
}

/** 릴레이 순서 = 가입순(같으면 user_id) */
export const relayOrder = (members: GroupMember[]): GroupMember[] =>
  [...members].sort((a, b) => {
    const t = new Date(a.joined_at).getTime() - new Date(b.joined_at).getTime()
    return t !== 0 ? t : a.user_id - b.user_id
  })

/** 이번 주 차례의 순서 인덱스 — 두 명 미만이면 -1(릴레이 없음) */
export const relayIndex = (count: number): number => (count < 2 ? -1 : kstWeekIndex() % count)
