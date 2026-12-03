// 기도 공개 범위 — 전체 공개 / 기도방 / 나만 보기 / 목사님과 함께 중 정확히 하나.
// 예전엔 isPrivate·sharedWithPastor·selectedGroupId 세 값을 setter 끼리 맞춰 들고 있었는데,
// 값 하나로 두어 "목사님과 함께인데 기도방도 골라짐" 같은 조합이 아예 생기지 않게 한다.
// 서버 payload·기기 초안의 모양은 그대로다(아래 변환 함수가 맞춰 준다).

export type PrayerAudience =
  | { kind: 'public' }
  | { kind: 'group'; groupId: number }
  | { kind: 'private' }
  | { kind: 'pastor' }

export const PUBLIC_AUDIENCE: PrayerAudience = { kind: 'public' }
export const PRIVATE_AUDIENCE: PrayerAudience = { kind: 'private' }
export const PASTOR_AUDIENCE: PrayerAudience = { kind: 'pastor' }

/** 기도방 id → 범위. 방이 없으면(null·undefined·0) 전체 공개 */
export const groupAudience = (groupId: number | null | undefined): PrayerAudience =>
  groupId ? { kind: 'group', groupId } : PUBLIC_AUDIENCE

/** 공개 범위와 익명 여부 — 범위를 바꾸면 익명 기본값이 따라 움직이므로 한 묶음으로 든다 */
export interface PrayerVisibility {
  audience: PrayerAudience
  isAnonymous: boolean
}

/** 처음 열었을 때 — 기도방에서 열면 그 방, 아니면 전체 공개. 익명이 기본 */
export const initialVisibility = (groupId: number | null | undefined): PrayerVisibility => ({
  audience: groupAudience(groupId),
  isAnonymous: true,
})

/**
 * 공개 범위를 바꾼다.
 * - 목사님과 함께: 누구의 기도인지 알아야 돌볼 수 있으므로 고르는 순간 실명이 기본(익명 전환 가능)
 * - 목사님과 함께에서 빠져나올 때: 익명 기본값으로 되돌린다 — 실명이 켜진 채 전체 공개로 넘어가는 사고 방지
 * - 그 밖의 전환: 익명 여부는 건드리지 않는다
 */
export const changeAudience = (prev: PrayerVisibility, next: PrayerAudience): PrayerVisibility => {
  if (next.kind === 'pastor') return { audience: next, isAnonymous: false }
  return {
    audience: next,
    isAnonymous: prev.audience.kind === 'pastor' ? true : prev.isAnonymous,
  }
}

/** 성도에게는 없는 글인가 — 나만 보기·목사님과 함께 (서버의 is_private) */
export const isSecretAudience = (audience: PrayerAudience): boolean =>
  audience.kind === 'private' || audience.kind === 'pastor'

/** 선택된 기도방 id (기도방 범위가 아니면 null) */
export const audienceGroupId = (audience: PrayerAudience): number | null =>
  audience.kind === 'group' ? audience.groupId : null

/** 등록 요청에 실을 값 — 해당 없는 항목은 보내지 않는다(undefined) */
export const audiencePayload = (
  audience: PrayerAudience,
): { group_id?: number; is_private?: true; shared_with_pastor?: true } => ({
  group_id: audience.kind === 'group' ? audience.groupId : undefined,
  is_private: isSecretAudience(audience) ? true : undefined,
  shared_with_pastor: audience.kind === 'pastor' ? true : undefined,
})

/** 기기 초안에 남기는 공개 범위 — 예전 저장 형식 그대로 */
export interface DraftVisibility {
  isAnonymous: boolean
  isPrivate: boolean
  sharedWithPastor: boolean
  groupId: number | null
}

export const visibilityToDraft = ({ audience, isAnonymous }: PrayerVisibility): DraftVisibility => ({
  isAnonymous,
  isPrivate: isSecretAudience(audience),
  sharedWithPastor: audience.kind === 'pastor',
  groupId: audienceGroupId(audience),
})

/**
 * 초안의 공개 범위를 되살린다. 익명 여부는 저장된 그대로(전환 규칙을 다시 태우지 않는다).
 * 기도방 탭에서 연 시트(openedInRoom)는 그 방이 우선 — 초안의 방은 홈에서 연 경우에만 되살린다.
 * 단, 초안이 비밀 기도였다면 어디서 열었든 비밀이 이긴다(방에 올라가면 안 되는 글).
 */
export const restoreVisibility = (
  current: PrayerVisibility,
  draft: DraftVisibility,
  openedInRoom: boolean,
): PrayerVisibility => {
  const audience: PrayerAudience = draft.sharedWithPastor
    ? PASTOR_AUDIENCE
    : draft.isPrivate
      ? PRIVATE_AUDIENCE
      : openedInRoom
        ? groupAudience(audienceGroupId(current.audience))
        : groupAudience(draft.groupId)
  return { audience, isAnonymous: draft.isAnonymous }
}
