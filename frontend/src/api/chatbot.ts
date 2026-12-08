import { API_V1 } from '../config/api'
import type {
  ChatContext,
  ChatbotAnswer,
  ChatbotIntent,
  ChatbotIntentCreate,
  ChatbotStats,
  ChatbotUnanswered,
} from '../types/chatbot'
import { request, requestRaw } from './utils/request'
import { sessionStore, tokenStore } from '../utils/tokenStore'

const BASE = `${API_V1}/chatbot`

const fetchGreeting = () =>
  request<ChatbotAnswer>(`${BASE}/menu`, { errorMessage: '챗봇 연결에 실패했습니다' })

/**
 * 지금 챗봇을 보는 사람 — 로그인 성도의 인사에는 이름·오늘 브리핑이 실리므로
 * 계정이 바뀌면 미리 받은 인사와 대화를 버려야 한다(위젯이 이 값을 비교한다).
 */
export const chatViewerKey = (): string =>
  tokenStore.hasAccess() ? `u:${sessionStore.get('username') ?? ''}` : 'anon'

// 버튼을 누르기 시작(모바일)·올리는(PC) 순간 미리 받아 둔 인사 — 패널이 열릴 때 왕복 없이 쓴다.
// 인사는 시간대 문구라 오래 두지 않고, 한 번 쓰면 버린다("새로 시작"은 새로 받는다).
const GREETING_PREFETCH_TTL_MS = 60_000
let prefetched: { at: number; who: string; promise: Promise<ChatbotAnswer> } | null = null

const freshPrefetch = () =>
  prefetched && Date.now() - prefetched.at < GREETING_PREFETCH_TTL_MS && prefetched.who === chatViewerKey()
    ? prefetched
    : null

export const prefetchChatbotGreeting = (): void => {
  if (freshPrefetch()) return
  const promise = fetchGreeting()
  promise.catch(() => {
    if (prefetched?.promise === promise) prefetched = null
  })
  prefetched = { at: Date.now(), who: chatViewerKey(), promise }
}

/** 위젯을 열었을 때의 첫 인사 + 메뉴 칩 (로그인 시 이름·오늘 브리핑 포함) */
export const getChatbotGreeting = async (): Promise<ChatbotAnswer> => {
  const hit = freshPrefetch()?.promise ?? null
  prefetched = null
  return hit ?? fetchGreeting()
}

/**
 * 메시지 전송 — 로그인 상태면 토큰을 실어 미답변 로그에 질문자가 남는다.
 * context 는 마지막 봇 답의 맥락(ChatReply.context)을 그대로 — "다음 장", "두 번째 광고 자세히"가 풀린다.
 */
export const sendChatbotMessage = async (message: string, context?: ChatContext | null): Promise<ChatbotAnswer> => {
  return request<ChatbotAnswer>(`${BASE}/message`, {
    method: 'POST',
    json: context ? { message, context } : { message },
    errorMessage: '메시지 전송에 실패했습니다',
  })
}

/**
 * 답변 평가(👍/👎) — 👎 는 질문과 함께 관리자 미답변함(저확신)에 남아 답을 고치는 근거가 된다.
 * 실패해도 대화에는 영향이 없어 조용히 넘긴다.
 */
export const sendChatbotFeedback = (payload: {
  message: string
  helpful: boolean
  kind?: string
  answer?: string
}): void => {
  void request<{ ok: boolean }>(`${BASE}/feedback`, {
    method: 'POST',
    json: {
      message: payload.message.slice(0, 300),
      helpful: payload.helpful,
      kind: payload.kind?.slice(0, 40),
      answer: payload.answer?.slice(0, 500),
    },
    errorMessage: '의견을 전하지 못했습니다',
  }).catch(() => undefined)
}

// ── Admin: 하루 집계 ─────────────────────────────────────────────────

export const getChatbotStats = async (days = 14): Promise<ChatbotStats> => {
  return request<ChatbotStats>(`${BASE}/stats?days=${days}`, { errorMessage: '챗봇 통계를 불러오는데 실패했습니다' })
}

// ── Admin: 미답변 질문함 ─────────────────────────────────────────────

export const getChatbotUnanswered = async (): Promise<ChatbotUnanswered[]> => {
  return request<ChatbotUnanswered[]>(`${BASE}/unanswered`, { errorMessage: '미답변 질문을 불러오는데 실패했습니다' })
}

export const updateChatbotUnanswered = async (
  id: number,
  data: { status?: 'open' | 'resolved'; answer?: string },
): Promise<ChatbotUnanswered> => {
  return request<ChatbotUnanswered>(`${BASE}/unanswered/${id}`, {
    method: 'PATCH',
    json: data,
    errorMessage: '질문 처리에 실패했습니다',
  })
}

export const deleteChatbotUnanswered = async (id: number): Promise<void> => {
  await requestRaw(`${BASE}/unanswered/${id}`, { method: 'DELETE', errorMessage: '질문 삭제에 실패했습니다' })
}

// ── Admin: 인텐트 사전 ───────────────────────────────────────────────

export const getChatbotIntents = async (): Promise<ChatbotIntent[]> => {
  return request<ChatbotIntent[]>(`${BASE}/intents`, { errorMessage: '인텐트 목록을 불러오는데 실패했습니다' })
}

export const createChatbotIntent = async (data: ChatbotIntentCreate): Promise<ChatbotIntent> => {
  return request<ChatbotIntent>(`${BASE}/intents`, {
    method: 'POST',
    json: data,
    errorMessage: '인텐트 생성에 실패했습니다',
  })
}

export const updateChatbotIntent = async (
  id: number,
  data: Partial<ChatbotIntentCreate>,
): Promise<ChatbotIntent> => {
  return request<ChatbotIntent>(`${BASE}/intents/${id}`, {
    method: 'PUT',
    json: data,
    errorMessage: '인텐트 수정에 실패했습니다',
  })
}

export const deleteChatbotIntent = async (id: number): Promise<void> => {
  await requestRaw(`${BASE}/intents/${id}`, { method: 'DELETE', errorMessage: '인텐트 삭제에 실패했습니다' })
}
