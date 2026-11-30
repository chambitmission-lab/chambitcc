// 명단 투표 API — 앱 계정 없이 스크린 QR + 이름·번호 뒷자리로 입장해 투표한다.
//
// 성도 쪽은 로그인 토큰을 싣지 않고(auth: false) 입장권 헤더(X-Vote-Pass)만 싣는다.
// 입장권이 없거나 데스크에서 '입장 풀기'를 하면 서버가 403 을 준다(401 이 아니라 로그인 갱신 흐름을 건드리지 않는다).
// 관리자·선관위원 쪽(명단 올리기·입장 화면·안내 데스크)은 평소처럼 로그인으로 부른다.
import type {
  BulkResult,
  ElectionDetail,
  EntryScreen,
  GuestHome,
  GuestPass,
  GuestRoster,
  GuestRow,
} from '../types/election'
import { request, type RequestOptions } from './utils/request'
import { votePass } from '../utils/votePass'

export const VOTE_PASS_HEADER = 'X-Vote-Pass'

/** 입장권으로 부르는 요청 — 로그인 토큰은 싣지 않고(auth: false) 이 휴대폰의 입장권 헤더만 싣는다 */
const guestRequest = <T>(path: string, options: Omit<RequestOptions, 'auth' | 'headers'>): Promise<T> => {
  const pass = votePass.get()
  return request<T>(path, { ...options, auth: false, headers: pass ? { [VOTE_PASS_HEADER]: pass.token } : {} })
}

// ── 성도 ──────────────────────────────────────────────────────────────

export const enterAsGuest = (data: {
  name: string
  phone_tail: string
  code: string
  assembly_id?: number | null
}): Promise<GuestPass> =>
  request<GuestPass>('/elections/guest/enter', {
    method: 'POST',
    auth: false,
    json: data,
    errorMessage: '입장하지 못했어요',
  })

export const getGuestHome = (): Promise<GuestHome> =>
  guestRequest<GuestHome>('/elections/guest/home', {
    priority: 'high',
    errorMessage: '투표 목록을 불러오지 못했어요',
  })

export const getGuestElection = (id: number): Promise<ElectionDetail> =>
  guestRequest<ElectionDetail>(`/elections/guest/elections/${id}`, {
    priority: 'high',
    errorMessage: '투표를 불러오지 못했어요',
  })

export const castGuestVote = (id: number, candidateIds: number[], abstain = false): Promise<ElectionDetail> =>
  guestRequest<ElectionDetail>(`/elections/guest/elections/${id}/vote`, {
    method: 'POST',
    json: { candidate_ids: candidateIds, abstain },
    errorMessage: '투표하지 못했어요',
  })

// ── 관리자·선관위원 ───────────────────────────────────────────────────

export const getGuestRoster = (assemblyId: number): Promise<GuestRoster> =>
  request<GuestRoster>(`/elections/assemblies/${assemblyId}/guests`, {
    auth: 'required',
    errorMessage: '명단을 불러오지 못했어요',
  })

export const saveGuestRoster = (assemblyId: number, rows: GuestRow[]): Promise<GuestRoster> =>
  request<GuestRoster>(`/elections/assemblies/${assemblyId}/guests`, {
    method: 'PUT',
    auth: 'required',
    json: { rows },
    errorMessage: '명단을 저장하지 못했어요',
  })

export const resetGuestEntry = (assemblyId: number, guestId: number): Promise<GuestRoster> =>
  request<GuestRoster>(`/elections/assemblies/${assemblyId}/guests/${guestId}/reset`, {
    method: 'POST',
    auth: 'required',
    errorMessage: '입장을 풀지 못했어요',
  })

export const issueGuestPaper = (assemblyId: number, guestId: number): Promise<BulkResult> =>
  request<BulkResult>(`/elections/assemblies/${assemblyId}/guests/${guestId}/paper`, {
    method: 'POST',
    auth: 'required',
    errorMessage: '투표용지를 기록하지 못했어요',
  })

export const cancelGuestPaper = (assemblyId: number, guestId: number): Promise<BulkResult> =>
  request<BulkResult>(`/elections/assemblies/${assemblyId}/guests/${guestId}/paper`, {
    method: 'DELETE',
    auth: 'required',
    errorMessage: '투표용지 교부를 되돌리지 못했어요',
  })

export const getEntryScreen = (assemblyId: number): Promise<EntryScreen> =>
  request<EntryScreen>(`/elections/assemblies/${assemblyId}/entry`, {
    auth: 'required',
    errorMessage: '입장 화면을 불러오지 못했어요',
  })

export const setEntryOpen = (assemblyId: number, open: boolean): Promise<EntryScreen> =>
  request<EntryScreen>(`/elections/assemblies/${assemblyId}/entry`, {
    method: 'PUT',
    auth: 'required',
    json: { open },
    errorMessage: open ? '입장을 열지 못했어요' : '입장을 닫지 못했어요',
  })
