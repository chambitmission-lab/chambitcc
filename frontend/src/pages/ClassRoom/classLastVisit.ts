// 반 알림장을 마지막으로 연 시각(이 기기) — 목록 카드의 "새 글 N" 기준.
// 상세(ClassHome)에 들어올 때 기록하고, 목록은 그 뒤에 올라온 이번 주 글만 센다.
import { safeStorage } from '../../utils/safeStorage'

const key = (classId: number) => `class_last_visit_v1_${classId}`

export const classLastVisit = {
  get(classId: number): number | null {
    const v = safeStorage.getJson(key(classId))
    return typeof v === 'number' ? v : null
  },
  mark(classId: number) {
    safeStorage.setJson(key(classId), Date.now())
  },
}
