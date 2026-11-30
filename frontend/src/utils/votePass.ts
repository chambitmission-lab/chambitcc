// 명단 투표 입장권 — 이 휴대폰이 받은 입장권을 기억한다(입장 상태 기억).
//
// 서버는 입장권을 처음 입장할 때 한 번만 준다. 잃으면(브라우저 기록 삭제·다른 브라우저) 같은 이름으로
// 다시 들어올 수 없고 안내 데스크에서 '입장 풀기'를 받아야 한다 — 그래서 localStorage 에 둔다.
import type { GuestPass } from '../types/election'
import { safeStorage } from './safeStorage'

const KEY = 'chambit_vote_pass'

const isPass = (v: unknown): v is GuestPass =>
  !!v &&
  typeof (v as GuestPass).token === 'string' &&
  typeof (v as GuestPass).name === 'string' &&
  typeof (v as GuestPass).assembly_id === 'number'

export const votePass = {
  get(): GuestPass | null {
    const raw = safeStorage.get(KEY)
    if (!raw) return null
    try {
      const parsed: unknown = JSON.parse(raw)
      return isPass(parsed) ? parsed : null
    } catch {
      return null
    }
  },
  set(pass: GuestPass): void {
    safeStorage.set(KEY, JSON.stringify(pass))
  },
  clear(): void {
    safeStorage.remove(KEY)
  },
}
