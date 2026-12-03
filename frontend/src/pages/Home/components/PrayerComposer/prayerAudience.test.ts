import { describe, expect, it } from 'vitest'
import {
  PASTOR_AUDIENCE,
  PRIVATE_AUDIENCE,
  PUBLIC_AUDIENCE,
  audienceGroupId,
  audiencePayload,
  changeAudience,
  groupAudience,
  initialVisibility,
  isSecretAudience,
  restoreVisibility,
  visibilityToDraft,
  type PrayerAudience,
  type PrayerVisibility,
} from './prayerAudience'

const ROOM: PrayerAudience = { kind: 'group', groupId: 7 }
const ALL: PrayerAudience[] = [PUBLIC_AUDIENCE, ROOM, PRIVATE_AUDIENCE, PASTOR_AUDIENCE]

describe('initialVisibility', () => {
  it('홈에서 열면 전체 공개·익명', () => {
    expect(initialVisibility(null)).toEqual({ audience: PUBLIC_AUDIENCE, isAnonymous: true })
    expect(initialVisibility(undefined)).toEqual({ audience: PUBLIC_AUDIENCE, isAnonymous: true })
  })
  it('기도방에서 열면 그 방·익명', () => {
    expect(initialVisibility(7)).toEqual({ audience: ROOM, isAnonymous: true })
  })
})

describe('changeAudience', () => {
  it('목사님과 함께를 고르면 실명이 기본', () => {
    for (const from of ALL) {
      expect(changeAudience({ audience: from, isAnonymous: true }, PASTOR_AUDIENCE)).toEqual({
        audience: PASTOR_AUDIENCE,
        isAnonymous: false,
      })
    }
  })

  it('목사님과 함께에서 빠져나오면 반드시 익명으로 돌아간다', () => {
    const pastorRealName: PrayerVisibility = { audience: PASTOR_AUDIENCE, isAnonymous: false }
    for (const to of [PUBLIC_AUDIENCE, ROOM, PRIVATE_AUDIENCE]) {
      expect(changeAudience(pastorRealName, to)).toEqual({ audience: to, isAnonymous: true })
    }
  })

  it('그 밖의 전환은 익명 여부를 건드리지 않는다', () => {
    for (const from of [PUBLIC_AUDIENCE, ROOM, PRIVATE_AUDIENCE]) {
      for (const to of [PUBLIC_AUDIENCE, ROOM, PRIVATE_AUDIENCE]) {
        for (const isAnonymous of [true, false]) {
          expect(changeAudience({ audience: from, isAnonymous }, to)).toEqual({ audience: to, isAnonymous })
        }
      }
    }
  })
})

describe('audiencePayload', () => {
  it('전체 공개는 아무것도 보내지 않는다', () => {
    expect(audiencePayload(PUBLIC_AUDIENCE)).toEqual({
      group_id: undefined, is_private: undefined, shared_with_pastor: undefined,
    })
  })
  it('기도방은 group_id 만', () => {
    expect(audiencePayload(ROOM)).toEqual({ group_id: 7, is_private: undefined, shared_with_pastor: undefined })
  })
  it('나만 보기는 is_private 만', () => {
    expect(audiencePayload(PRIVATE_AUDIENCE)).toEqual({
      group_id: undefined, is_private: true, shared_with_pastor: undefined,
    })
  })
  it('목사님과 함께는 is_private + shared_with_pastor, 방은 없다', () => {
    expect(audiencePayload(PASTOR_AUDIENCE)).toEqual({
      group_id: undefined, is_private: true, shared_with_pastor: true,
    })
  })
})

describe('helpers', () => {
  it('isSecretAudience — 나만 보기·목사님과 함께', () => {
    expect(ALL.map(isSecretAudience)).toEqual([false, false, true, true])
  })
  it('audienceGroupId', () => {
    expect(ALL.map(audienceGroupId)).toEqual([null, 7, null, null])
  })
  it('groupAudience — 방이 없으면 전체 공개', () => {
    expect(groupAudience(null)).toEqual(PUBLIC_AUDIENCE)
    expect(groupAudience(0)).toEqual(PUBLIC_AUDIENCE)
    expect(groupAudience(3)).toEqual({ kind: 'group', groupId: 3 })
  })
})

describe('초안 저장·복원', () => {
  it('저장 형식은 예전 그대로', () => {
    expect(visibilityToDraft({ audience: PASTOR_AUDIENCE, isAnonymous: false })).toEqual({
      isAnonymous: false, isPrivate: true, sharedWithPastor: true, groupId: null,
    })
    expect(visibilityToDraft({ audience: ROOM, isAnonymous: true })).toEqual({
      isAnonymous: true, isPrivate: false, sharedWithPastor: false, groupId: 7,
    })
  })

  it('홈에서 열면 저장했던 그대로 돌아온다', () => {
    for (const audience of ALL) {
      for (const isAnonymous of [true, false]) {
        const saved: PrayerVisibility = { audience, isAnonymous }
        expect(restoreVisibility(initialVisibility(null), visibilityToDraft(saved), false)).toEqual(saved)
      }
    }
  })

  it('기도방에서 열면 초안의 방 대신 지금 방이 우선', () => {
    const draft = visibilityToDraft({ audience: { kind: 'group', groupId: 99 }, isAnonymous: false })
    expect(restoreVisibility(initialVisibility(7), draft, true)).toEqual({ audience: ROOM, isAnonymous: false })
  })

  it('기도방에서 열어도 공개 초안이면 지금 고른 범위의 방을 따른다', () => {
    const draft = visibilityToDraft({ audience: PUBLIC_AUDIENCE, isAnonymous: true })
    expect(restoreVisibility(initialVisibility(7), draft, true).audience).toEqual(ROOM)
    // 방 칩을 꺼 둔 상태였다면 전체 공개
    expect(
      restoreVisibility({ audience: PUBLIC_AUDIENCE, isAnonymous: true }, draft, true).audience,
    ).toEqual(PUBLIC_AUDIENCE)
  })

  it('비밀 초안은 기도방에서 열어도 비밀로 남는다', () => {
    const priv = visibilityToDraft({ audience: PRIVATE_AUDIENCE, isAnonymous: true })
    const pastor = visibilityToDraft({ audience: PASTOR_AUDIENCE, isAnonymous: false })
    expect(restoreVisibility(initialVisibility(7), priv, true).audience).toEqual(PRIVATE_AUDIENCE)
    expect(restoreVisibility(initialVisibility(7), pastor, true)).toEqual({
      audience: PASTOR_AUDIENCE, isAnonymous: false,
    })
  })

  it('어긋난 초안(목사님 표시만 있고 비밀 표시가 없음)도 목사님과 함께로 정리한다', () => {
    const broken = { isAnonymous: false, isPrivate: false, sharedWithPastor: true, groupId: 5 }
    const restored = restoreVisibility(initialVisibility(null), broken, false)
    expect(restored.audience).toEqual(PASTOR_AUDIENCE)
    expect(audiencePayload(restored.audience).group_id).toBeUndefined()
  })
})
