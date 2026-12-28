// 성경 속 그 자리 · 오병이어 — 앞서 앉은 성도가 남긴 떡을 받고, 다음 성도에게 떡을 남긴다.
// 누가 건넸는지는 서버가 내려주지 않는다. 글도 오가지 않는다(정해 둔 인사의 열쇠만).
import type { Blessing } from '../pages/Bible/Diorama/stories/blessings'
import { request, requestRaw } from './utils/request'

export interface DioramaBread {
  id: number
  blessing: string
}

export interface DioramaBreadTable {
  /** 이번에 내가 받을 떡 */
  waiting: DioramaBread | null
  /** 이번 주(월~주일) 성도들이 건넨 떡 */
  week: number
  /** 오늘 내가 건넨 떡 */
  mine: DioramaBread | null
  /** 내가 건넨 떡 가운데 가장 최근에 전해진 것 */
  delivered: DioramaBread | null
}

export const getDioramaBread = (): Promise<DioramaBreadTable> =>
  request<DioramaBreadTable>('/bible-diorama/bread', { errorMessage: '떡을 불러오지 못했어요' })

export const giveDioramaBread = (blessing: Blessing): Promise<DioramaBreadTable> =>
  request<DioramaBreadTable>('/bible-diorama/bread', {
    method: 'POST',
    auth: 'required',
    json: { blessing },
    errorMessage: '떡을 건네지 못했어요',
  })

export const takeDioramaBread = (id: number): Promise<void> =>
  requestRaw(`/bible-diorama/bread/${id}/take`, {
    method: 'POST',
    auth: 'required',
    errorMessage: '떡을 받지 못했어요',
  }).then(() => undefined)
