// 살아 있는 성경 마을(시험판) — 같은 장면에 선 다른 성도의 인형
//
// 서버는 인형의 임시 번호·옷 색·자리와 몸짓 신호만 안다(누구인지는 내려주지 않는다. 글·이름은 오가지 않는다).
// 자리는 "가려는 자리" 한 점 — 걷는 모습은 각자 화면에서 재생한다.
import { request, requestRaw } from './utils/request'

export type DioramaGesture = 'amen' | 'pray' | 'praise' | 'joy'

export interface DioramaDoll {
  /** 들어올 때마다 새로 뽑히는 임시 번호(사람과 이어지지 않는다) */
  id: string
  robe: string
  x: number
  z: number
}

/** 오늘(지난 24시간) 이 장면의 여운 — 숫자뿐 */
export interface DioramaEcho {
  /** 함께 들은 사람 수(로그인해 들은 사람은 자신도 포함) */
  heard: number
  /** 올라간 아멘 수 */
  amens: number
}

export interface DioramaPresence {
  me: string
  others: DioramaDoll[]
  /** 나를 뺀 장면 전체 사람 수(others 는 같은 모둠 최대 15명 — 서버가 16명씩 모둠을 짓는다) */
  total: number
  echo?: DioramaEcho
}

/** SSE `bible_diorama` — 같은 장면에 선 사람에게만 온다 */
export type DioramaSignal = { scene: string } & (
  /** heard — 오늘 함께 들은 사람 수(새 사람이 와서 늘었을 수 있다) */
  | ({ kind: 'put'; heard?: number } & DioramaDoll)
  | { kind: 'leave'; id: string }
  | { kind: 'move'; id: string; x: number; z: number }
  /** amens — 아멘일 때만: 오늘 몇 번째 아멘인지 */
  | { kind: 'gesture'; id: string; gesture: DioramaGesture; amens?: number }
)

/** 하트비트 겸 입장 — 옷 색을 바꿨을 때도 이걸로 알린다 */
export const sendDioramaPresence = (body: { scene: string; robe: string; x: number; z: number }): Promise<DioramaPresence> =>
  request<DioramaPresence>('/bible-diorama/presence', {
    method: 'POST',
    auth: 'required',
    json: body,
    errorMessage: '함께 듣는 자리를 알리지 못했습니다',
  })

/** 오늘의 여운(비로그인도 볼 수 있다) */
export const getDioramaEcho = (scene: string): Promise<DioramaEcho> =>
  request<DioramaEcho>('/bible-diorama/echo', {
    auth: false,
    query: { scene },
    errorMessage: '오늘의 여운을 불러오지 못했습니다',
  })

/** 떠나기 — 탭이 닫히는 순간에도 나가야 하므로 keepalive */
export const leaveDiorama = (scene: string): Promise<void> =>
  requestRaw('/bible-diorama/presence', {
    method: 'DELETE',
    auth: 'required',
    query: { scene },
    keepalive: true,
    errorMessage: '떠남을 알리지 못했습니다',
  }).then(() => undefined)

export const sendDioramaMove = (body: { scene: string; x: number; z: number }): Promise<void> =>
  requestRaw('/bible-diorama/move', {
    method: 'POST',
    auth: 'required',
    json: body,
    errorMessage: '자리를 알리지 못했습니다',
  }).then(() => undefined)

export const sendDioramaGesture = (body: { scene: string; gesture: DioramaGesture }): Promise<void> =>
  requestRaw('/bible-diorama/gesture', {
    method: 'POST',
    auth: 'required',
    json: body,
    errorMessage: '몸짓을 알리지 못했습니다',
  }).then(() => undefined)
