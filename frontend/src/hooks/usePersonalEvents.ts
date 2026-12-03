// 내 일정(/events 달력에 직접 적은 한 줄) — 조회와 적기·고치기·지우기
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
    // 달을 넘기면 조회 기간(키)이 바뀐다 — 새로 받는 동안 직전 기간의 메모를 그대로 둔다.
    // 인접 달은 기간이 한 달씩 겹쳐서, 넘긴 달의 손글씨가 비었다가 뒤늦게 적히지 않는다
    placeholderData: keepPreviousData,
  })

type Snapshot = [readonly unknown[], PersonalEvent[] | undefined][]

// 서버가 주는 순서 그대로 — 날짜순, 같은 날은 시각 이른 순(시각 없는 메모는 뒤)
const byWhen = (a: PersonalEvent, b: PersonalEvent): number =>
  a.event_date.localeCompare(b.event_date) ||
  (a.start_time ?? '99:99').localeCompare(b.start_time ?? '99:99') ||
  a.id - b.id

/**
 * 저장(새로 적기·고치기) — id 가 있으면 고치기.
 * 서버가 돌려준 한 줄을 받아 둔 목록에 바로 끼워 넣고 나서 편집 칸을 닫는다 — 닫힌 뒤 다시 받아 오는 동안
 * 옛 줄이 잠깐 보였다가 바뀌며 화면이 두 번 덜컹이지 않게. 다시 받기는 뒤에서 조용히 맞춰 보는 용도다
 */
export const useSavePersonalEvent = (onDone?: () => void) => {
  const qc = useQueryClient()
  return useMutation<PersonalEvent, Error, { id?: number; data: PersonalEventInput; doneMessage?: string }>({
    mutationFn: ({ id, data }) => (id ? updatePersonalEvent(id, data) : createPersonalEvent(data)),
    onSuccess: (saved, { doneMessage }) => {
      for (const query of qc.getQueryCache().findAll({ queryKey: personalEventKeys.all })) {
        const [, start, end] = query.queryKey as [string, string?, string?]
        if (!start || !end) continue
        qc.setQueryData<PersonalEvent[]>(query.queryKey, (old) => {
          if (!old) return old
          const rest = old.filter((p) => p.id !== saved.id)
          const inRange = saved.event_date >= start && saved.event_date <= end
          return inRange ? [...rest, saved].sort(byWhen) : rest
        })
      }
      onDone?.()
      // 다른 날로 옮기면 펼친 날에서 줄이 사라진다 — 어디로 갔는지 알려 준다
      if (doneMessage) showToast(doneMessage)
      void qc.invalidateQueries({ queryKey: personalEventKeys.all })
    },
    onError: (err) => showToast(err.message, 'error'),
  })
}

/**
 * 지우기 — 누르는 즉시 목록에서 빼고 편집 칸을 닫는다(낙관적 갱신).
 * 응답을 기다렸다 닫으면 지운 줄이 잠깐 되살아났다가 다시 받기 뒤에 사라져 화면이 두 번 덜컹인다.
 * 실패하면 원래 목록으로 되돌리고 알린다
 */
export const useDeletePersonalEvent = (onDone?: () => void) => {
  const qc = useQueryClient()
  return useMutation<void, Error, number, { prev: Snapshot }>({
    mutationFn: deletePersonalEvent,
    onMutate: async (id) => {
      // 진행 중이던 조회가 뒤늦게 도착해 지운 줄을 되살리지 않게
      await qc.cancelQueries({ queryKey: personalEventKeys.all })
      const prev = qc.getQueriesData<PersonalEvent[]>({ queryKey: personalEventKeys.all })
      qc.setQueriesData<PersonalEvent[]>({ queryKey: personalEventKeys.all }, (old) =>
        old?.filter((p) => p.id !== id),
      )
      onDone?.()
      return { prev }
    },
    onError: (err, _id, ctx) => {
      for (const [key, data] of ctx?.prev ?? []) qc.setQueryData(key, data)
      showToast(err.message, 'error')
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: personalEventKeys.all })
    },
  })
}
