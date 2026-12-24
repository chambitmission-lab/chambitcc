// 예그리나(원로목사님 글과 사진) API — 열람도 로그인 필수
import { API_V1 } from '../config/api'
import type {
  YegrinaCalendar,
  YegrinaFamilySection,
  YegrinaFilter,
  YegrinaMeta,
  YegrinaPage,
  YegrinaPost,
  YegrinaPostInput,
  YegrinaRoom,
  YegrinaRoomAction,
} from '../types/yegrina'
import { blobExtension } from '../utils/imageResize'
import { request, requestRaw } from './utils/request'

const BASE = `${API_V1}/yegrina`

const appendFiles = (form: FormData, files: Blob[]) =>
  files.forEach((file, i) => form.append('files', file, `yegrina-${i + 1}.${blobExtension(file)}`))

export const fetchYegrinaPosts = async (page: number, limit: number, filter: YegrinaFilter): Promise<YegrinaPage> => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (filter.day) params.set('day', filter.day)
  if (filter.until) params.set('until', filter.until)
  if (filter.room) params.set('room', filter.room)
  if (filter.album) params.set('album', filter.album)
  if (filter.hasPhotos) params.set('has_photos', 'true')
  if (filter.q) params.set('q', filter.q)
  const body = await request<{ data: YegrinaPage }>(`${BASE}?${params}`, {
    errorMessage: '사진 일기를 불러오지 못했습니다',
  })
  return body.data
}

export const fetchYegrinaMeta = async (): Promise<YegrinaMeta> => {
  const body = await request<{ data: YegrinaMeta }>(`${BASE}/meta`, {
    errorMessage: '글을 불러오지 못했습니다',
  })
  return body.data
}

export const fetchYegrinaCalendar = async (month: string | null): Promise<YegrinaCalendar> => {
  const body = await request<{ data: YegrinaCalendar }>(`${BASE}/calendar${month ? `?month=${month}` : ''}`, {
    errorMessage: '달력을 불러오지 못했습니다',
  })
  return body.data
}

export const fetchYegrinaFamily = async (): Promise<YegrinaFamilySection[]> => {
  const body = await request<{ data: YegrinaFamilySection[] }>(`${BASE}/family`, {
    errorMessage: '가족소개를 불러오지 못했습니다',
  })
  return body.data
}

export const updateYegrinaFamily = async ({ slug, title, body: text }: YegrinaFamilySection): Promise<YegrinaFamilySection> => {
  const body = await request<{ data: YegrinaFamilySection }>(`${BASE}/family/${slug}`, {
    method: 'PUT',
    json: { title, body: text },
    errorMessage: '저장하지 못했습니다',
  })
  return body.data
}

/** 방 고치기 — 무엇을 하든 새 방 목록 전체를 돌려받는다 */
export const sendYegrinaRoomAction = async (action: YegrinaRoomAction): Promise<YegrinaRoom[]> => {
  const url = `${BASE}/rooms`
  const errorMessage = '방을 고치지 못했습니다'
  const send = () => {
    switch (action.type) {
      case 'create':
        return request<{ data: YegrinaRoom[] }>(url, { method: 'POST', json: { name: action.name, layout: action.layout }, errorMessage })
      case 'update':
        return request<{ data: YegrinaRoom[] }>(`${url}/${action.slug}`, { method: 'PUT', json: action.patch, errorMessage })
      case 'order':
        return request<{ data: YegrinaRoom[] }>(`${url}/order`, { method: 'PUT', json: { slugs: action.slugs }, errorMessage })
      case 'delete':
        return request<{ data: YegrinaRoom[] }>(`${url}/${action.slug}`, { method: 'DELETE', errorMessage })
    }
  }
  return (await send()).data
}

export const fetchYegrinaPost = async (id: number): Promise<YegrinaPost> => {
  const body = await request<{ data: YegrinaPost }>(`${BASE}/${id}`, { errorMessage: '글을 불러오지 못했습니다' })
  return body.data
}

export const createYegrinaPost = async (input: YegrinaPostInput, files: Blob[]): Promise<YegrinaPost> => {
  const form = new FormData()
  form.append('title', input.title)
  form.append('body', input.body)
  form.append('taken_on', input.taken_on)
  form.append('place', input.place)
  if (input.room) form.append('room', input.room)
  form.append('album', input.album)
  form.append('is_published', String(input.is_published))
  appendFiles(form, files)
  const body = await request<{ data: YegrinaPost }>(BASE, {
    method: 'POST',
    body: form,
    errorMessage: '사진을 올리지 못했습니다',
  })
  return body.data
}

export const updateYegrinaPost = async (id: number, input: YegrinaPostInput): Promise<YegrinaPost> => {
  const body = await request<{ data: YegrinaPost }>(`${BASE}/${id}`, {
    method: 'PUT',
    json: input,
    errorMessage: '저장하지 못했습니다',
  })
  // 서버가 아직 꾸민 글을 모르면 말없이 버린다 — 저장된 줄 알고 닫지 않게 알린다
  if (input.body_doc && !body.data.body_doc) throw new Error('꾸민 모습을 저장하지 못했어요. 잠시 뒤에 해 주세요.')
  return body.data
}

/** 사진의 최종 상태를 통째로 보낸다 — 원소는 남길 사진 id 또는 files 를 가리키는 'new:N' */
export const syncYegrinaPhotos = async (id: number, order: string[], files: Blob[]): Promise<YegrinaPost> => {
  const form = new FormData()
  form.append('order', JSON.stringify(order))
  appendFiles(form, files)
  const body = await request<{ data: YegrinaPost }>(`${BASE}/${id}/photos`, {
    method: 'PUT',
    body: form,
    errorMessage: '사진을 올리지 못했습니다',
  })
  return body.data
}

export const deleteYegrinaPost = async (id: number): Promise<void> => {
  await requestRaw(`${BASE}/${id}`, { method: 'DELETE', errorMessage: '삭제하지 못했습니다' })
}
