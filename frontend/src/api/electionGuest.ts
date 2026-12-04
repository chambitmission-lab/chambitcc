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

/** 성도 쪽 요청이 이 시간 안에 안 끝나면 끊는다 — 조회는 훅이 다시 받고, 입장·투표는 다시 누를 수 있게 */
const GUEST_GET_TIMEOUT_MS = 15_000
const GUEST_ACTION_TIMEOUT_MS = 20_000

/** 시간 안에 응답이 없어 끊긴 요청 — 서버에는 닿았을 수도 있다(응답만 못 받은 경우) */
export class GuestTimeoutError extends Error {}

/**
 * 성도는 LTE 로 들어온다 — 한 건물에서 수백 대가 같은 기지국을 쓰면 요청이 응답 없이 매달릴 수 있다.
 * 브라우저는 스스로 끊지 않아 "확인하는 중…"이 몇 분씩 이어지므로 여기서 끊고 할 일을 알려 준다.
 * (AbortSignal.timeout 은 어르신 휴대폰의 오래된 브라우저에 없어 타이머로 한다)
 */
const withGuestTimeout = async <T>(
  run: (signal: AbortSignal) => Promise<T>,
  ms: number,
  message: string,
): Promise<T> => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await run(controller.signal)
  } catch (error) {
    if (controller.signal.aborted) throw new GuestTimeoutError(message)
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/** 입장권으로 부르는 요청 — 로그인 토큰은 싣지 않고(auth: false) 이 휴대폰의 입장권 헤더만 싣는다 */
const guestRequest = <T>(
  path: string,
  options: Omit<RequestOptions, 'auth' | 'headers' | 'signal'>,
  timeoutMessage = '연결이 느려요. 잠시 뒤 다시 불러올게요',
): Promise<T> => {
  const pass = votePass.get()
  const isGet = options.method === undefined || options.method === 'GET'
  return withGuestTimeout(
    (signal) =>
      request<T>(path, {
        ...options,
        signal,
        auth: false,
        headers: pass ? { [VOTE_PASS_HEADER]: pass.token } : {},
      }),
    isGet ? GUEST_GET_TIMEOUT_MS : GUEST_ACTION_TIMEOUT_MS,
    timeoutMessage,
  )
}

// ── 성도 ──────────────────────────────────────────────────────────────

export const enterAsGuest = (data: {
  name: string
  phone_tail: string
  code: string
  assembly_id?: number | null
}): Promise<GuestPass> =>
  withGuestTimeout(
    (signal) =>
      request<GuestPass>('/elections/guest/enter', {
        method: 'POST',
        auth: false,
        json: data,
        signal,
        errorMessage: '입장하지 못했어요',
      }),
    GUEST_ACTION_TIMEOUT_MS,
    // 서버가 입장을 받아 놓고 응답만 못 온 경우엔 다시 눌러도 '이미 입장'으로 막힌다 — 갈 곳을 미리 알려 준다
    '연결이 느려서 확인하지 못했어요. 입장하기를 한 번 더 눌러 주세요. "이미 입장하셨어요"라고 나오면 안내 데스크로 와 주세요',
  )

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
  guestRequest<ElectionDetail>(
    `/elections/guest/elections/${id}/vote`,
    {
      method: 'POST',
      json: { candidate_ids: candidateIds, abstain },
      errorMessage: '투표하지 못했어요',
    },
    // 표가 들어갔는지는 훅이 화면을 다시 받아 맞춘다(useCastGuestVote onError) — 두 번 들어가지는 않는다
    '연결이 느려서 확인하지 못했어요. 화면이 "투표를 마쳤어요"로 바뀌지 않으면 한 번 더 눌러 주세요',
  )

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

export const resetAllGuestEntries = (assemblyId: number): Promise<GuestRoster> =>
  request<GuestRoster>(`/elections/assemblies/${assemblyId}/guests/reset-all`, {
    method: 'POST',
    auth: 'required',
    errorMessage: '입장을 풀지 못했어요',
  })

export const issueGuestPaper =(assemblyId: number, guestId: number): Promise<BulkResult> =>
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
