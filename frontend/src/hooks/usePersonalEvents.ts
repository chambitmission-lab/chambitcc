// 내 일정(/events 달력에 직접 적은 한 줄) — 조회와 적기·고치기·지우기
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createPersonalEvent,
  deletePersonalEvent,
  getPersonalEvents,
  updatePersonalEvent,
  type PersonalEvent,
  type PersonalEventInput,
} from '../api/personalEvent'
import { showToast } from '../utils/toast'
import { personalEventKeys } from './queryKeys'

export { personalEventKeys }

export const usePersonalEvents = (startDate: string, endDate: string, enabled = true) =>
  useQuery({
    queryKey: personalEventKeys.range(startDate, endDate),
    queryFn: () => getPersonalEvents(startDate, endDate),
    enabled,
    staleTime: 1000 * 60 * 5,
    // 백엔드가 아직 이 기능을 모르면(404) 달력의 나머지는 그대로 두고 조용히 비워 둔다
    retry: false,
  })

/** 저장(새로 적기·고치기) — id 가 있으면 고치기 */
export const useSavePersonalEvent = (onDone?: () => void) => {
  const qc = useQueryClient()
  return useMutation<PersonalEvent, Error, { id?: number; data: PersonalEventInput }>({
    mutationFn: ({ id, data }) => (id ? updatePersonalEvent(id, data) : createPersonalEvent(data)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: personalEventKeys.all })
      onDone?.()
    },
    onError: (err) => showToast(err.message, 'error'),
  })
}

export const useDeletePersonalEvent = (onDone?: () => void) => {
  const qc = useQueryClient()
  return useMutation<void, Error, number>({
    mutationFn: deletePersonalEvent,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: personalEventKeys.all })
      onDone?.()
    },
    onError: (err) => showToast(err.message, 'error'),
  })
}
