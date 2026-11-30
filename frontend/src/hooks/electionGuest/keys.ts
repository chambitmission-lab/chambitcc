// 명단 투표 쿼리 키. 성도 쪽(home·detail)은 실시간 동기화(utils/electionGuestLiveSync)와 같은 키를 쓰고,
// 관리자 쪽(roster·entry)은 선거 캐시 아래에 둔다 — 선거를 통째로 무효화하면 함께 다시 받는다.
import { GUEST_ALL_KEY, guestDetailKey, guestHomeKey } from '../../utils/electionGuestLiveSync'
import { electionKeys } from '../useElections'

export const guestKeys = {
  all: GUEST_ALL_KEY,
  home: guestHomeKey,
  detail: guestDetailKey,
  roster: (assemblyId: number) => [...electionKeys.all, 'guest-roster', assemblyId] as const,
  entry: (assemblyId: number) => [...electionKeys.all, 'entry', assemblyId] as const,
}
