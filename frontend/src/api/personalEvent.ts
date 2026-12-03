// 내 일정 API — /events 달력에 직접 적어 둔 한 줄. 전부 로그인 필수, 본인 것만 오간다
import { request, requestRaw } from './utils/request'

export interface PersonalEvent {
  id: number
  title: string
  /** 서울 달력 날짜 'YYYY-MM-DD' */
  event_date: string
  /** 'HH:MM'(24시간) — 없으면 시각 없는 그날의 메모 */
  start_time: string | null
}

/** 하루에 적을 수 있는 줄 수 — 서버(personal_event_service.MAX_PER_DAY)와 같은 값 */
export const MAX_PERSONAL_PER_DAY = 10

export interface PersonalEventInput {
  title: string
  event_date: string
  start_time: string | null
}

export const getPersonalEvents = async (startDate: string, endDate: string): Promise<PersonalEvent[]> =>
  request<PersonalEvent[]>('/my-schedule', {
    query: { start_date: startDate, end_date: endDate },
    auth: 'required',
    errorMessage: '내 일정을 불러오지 못했습니다',
  })

export const createPersonalEvent = async (data: PersonalEventInput): Promise<PersonalEvent> =>
  request<PersonalEvent>('/my-schedule', {
    method: 'POST',
    json: data,
    auth: 'required',
    errorMessage: '일정을 적어 두지 못했습니다',
  })

export const updatePersonalEvent = async (id: number, data: PersonalEventInput): Promise<PersonalEvent> =>
  request<PersonalEvent>(`/my-schedule/${id}`, {
    method: 'PATCH',
    json: data,
    auth: 'required',
    errorMessage: '일정을 고치지 못했습니다',
  })

export const deletePersonalEvent = async (id: number): Promise<void> => {
  await requestRaw(`/my-schedule/${id}`, {
    method: 'DELETE',
    auth: 'required',
    errorMessage: '일정을 지우지 못했습니다',
  })
}
