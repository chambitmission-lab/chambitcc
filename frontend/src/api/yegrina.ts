// 예그리나(원로목사님 사진 일기) API — 열람도 로그인 필수
import { API_V1 } from '../config/api'
import type { YegrinaMeta, YegrinaPage, YegrinaPost, YegrinaPostInput } from '../types/yegrina'
import { blobExtension } from '../utils/imageResize'
import { request, requestRaw } from './utils/request'

const BASE = `${API_V1}/yegrina`

const appendFiles = (form: FormData, files: Blob[]) =>
  files.forEach((file, i) => form.append('files', file, `yegrina-${i + 1}.${blobExtension(file)}`))

export const fetchYegrinaPosts = async (page: number, limit: number, year: number | null): Promise<YegrinaPage> => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (year !== null) params.set('year', String(year))
  const body = await request<{ data: YegrinaPage }>(`${BASE}?${params}`, {
    errorMessage: '사진 일기를 불러오지 못했습니다',
  })
  return body.data
}

export const fetchYegrinaMeta = async (): Promise<YegrinaMeta> => {
  const body = await request<{ data: YegrinaMeta }>(`${BASE}/meta`, {
    errorMessage: '사진 일기를 불러오지 못했습니다',
  })
  return body.data
}

export const createYegrinaPost = async (input: YegrinaPostInput, files: Blob[]): Promise<YegrinaPost> => {
  const form = new FormData()
  form.append('title', input.title)
  form.append('body', input.body)
  form.append('taken_on', input.taken_on)
  form.append('place', input.place)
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
