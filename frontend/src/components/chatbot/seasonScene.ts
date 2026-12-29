import { useEffect, useState } from 'react'
import { getNaturalSeason, type NaturalSeason } from '../../utils/naturalSeason'
import { computeAdventStart, getCurrentSeason } from '../../utils/churchCalendar'

import gSpringDay from '../../assets/hero/greeting-spring-day.webp'
import gSpringNight from '../../assets/hero/greeting-spring-night.webp'
import gSummerDay from '../../assets/hero/greeting-summer-day.webp'
import gSummerNight from '../../assets/hero/greeting-summer-night.webp'
import gAutumnDay from '../../assets/hero/greeting-autumn-day.webp'
import gAutumnNight from '../../assets/hero/greeting-autumn-night.webp'
import gWinterDay from '../../assets/hero/greeting-winter-day.webp'
import gWinterNight from '../../assets/hero/greeting-winter-night.webp'
import betaDay from '../../assets/situation-moods/rest-light.webp'
import betaNight from '../../assets/situation-moods/rest-dark.webp'
import { IS_BETA } from '../../config/site.mjs'

/**
 * 참비 웰컴 "창가 풍경" — 계절 교회 그림(/greeting 히어로와 같은 8장) + 계절 입자 + 바탕 톤.
 * 계절 입자는 /visit·/worship 과 같은 LetterSeasonFx(깊이별 눈·바람·내려앉아 녹기) — SCENE_FX_AMOUNT 로 양을 덜어 낸다.
 * 라이트=낮 그림, 다크=밤 그림(/greeting 과 같은 규칙). 계절은 자연 계절(월 기준).
 *
 * 바탕 톤(SEASON_TONE) — 시안 dev/chatbot-season?v=a4〔시안 화면은 2026-12-18 정리 — git 기록〕 에서 비교한 네 가지:
 *   ground 그림 땅빛 · sky 하늘빛 · blur 그림 비침 · plain 담백한 흰 바탕
 * 색 값은 chatbot.css `.cb-panel[data-cb-season]` 블록에 있다(그림에서 뽑은 평균색을 옅게 섞음).
 */

export type SceneTone = 'ground' | 'sky' | 'blur' | 'plain'
export const SEASON_TONE: SceneTone = 'blur'

/** 창 안 계절 입자 양 — LetterSeasonFx 기본(겨울 64개, 모바일은 그 절반)의 몇 배. 패널 창이 작아 0.4 */
export const SCENE_FX_AMOUNT = 0.4

// 계절 그림에는 교회 건물과 간판이 있다 — 베타에선 양이 쉬는 그림 한 벌로 바꾼다
const BETA_SCENE = { day: betaDay, night: betaNight }

export const SCENE_IMAGE: Record<NaturalSeason, { day: string; night: string }> = IS_BETA ? {
  spring: BETA_SCENE, summer: BETA_SCENE, autumn: BETA_SCENE, winter: BETA_SCENE,
} : {
  spring: { day: gSpringDay, night: gSpringNight },
  summer: { day: gSummerDay, night: gSummerNight },
  autumn: { day: gAutumnDay, night: gAutumnNight },
  winter: { day: gWinterDay, night: gWinterNight },
}

// ── 그림 미리 받기 ──────────────────────────────────────────────
// 그림(1918×820, 약 200KB)을 패널이 뜬 뒤에 받기 시작하면 바탕이 한 박자 늦게 붙는다.
// 버튼에 손이 갈 때 받아 디코드까지 끝내 두고(held 로 붙잡아 디코드 캐시 유지), 패널은 준비 여부만 묻는다.
const sceneLoaded = new Set<string>()
const scenePending = new Map<string, Promise<void>>()
const held: HTMLImageElement[] = []

export const preloadScene = (url: string): Promise<void> => {
  if (sceneLoaded.has(url)) return Promise.resolve()
  let p = scenePending.get(url)
  if (!p) {
    const img = new Image()
    img.src = url
    const done =
      typeof img.decode === 'function'
        ? img.decode()
        : new Promise<void>((resolve) => {
            img.onload = () => resolve()
            img.onerror = () => resolve()
          })
    p = done
      .catch(() => undefined) // 못 받아도 화면은 그대로 뜬다(땅빛 바탕)
      .then(() => {
        sceneLoaded.add(url)
        scenePending.delete(url)
        held.push(img)
      })
    scenePending.set(url, p)
  }
  return p
}

/** 그림이 바로 그릴 수 있는 상태인지 — enabled(패널 열림)일 때만 받기 시작한다. 이미 받아 뒀으면 첫 렌더부터 true */
export const useSceneReady = (url: string, enabled: boolean): boolean => {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!enabled || sceneLoaded.has(url)) return
    let alive = true
    void preloadScene(url).then(() => {
      if (alive) setLoadedUrl(url)
    })
    return () => {
      alive = false
    }
  }, [url, enabled])
  return sceneLoaded.has(url) || loadedUrl === url
}

/** 인사 아래 계절 한 줄 — 날짜에 묶이지 않는 말만 */
export const SEASON_LINE: Record<NaturalSeason, { day: string; night: string }> = {
  spring: { day: IS_BETA ? '벚꽃이 활짝 피는 봄이에요.' : '교회 앞 벚꽃 길이 활짝 열렸어요.', night: '꽃내음이 남아 있는 봄밤이에요.' },
  summer: { day: '초록이 짙은 여름, 시원한 물 한 잔 챙기세요.', night: '반딧불이 날아다니는 여름밤이에요.' },
  autumn: { day: IS_BETA ? '단풍이 곱게 물드는 가을이에요.' : '교회 마당에 단풍이 곱게 들었어요.', night: '선선한 가을밤, 감사가 깊어지는 계절이에요.' },
  winter: { day: '눈 소식이 기다려지는 겨울이에요.', night: '고요하고 포근한 겨울밤이에요.' },
}

export const currentNaturalSeason = (): NaturalSeason => getNaturalSeason(new Date())

const WEEKDAY = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const ORDINAL = ['첫째', '둘째', '셋째', '넷째']
const DAY_MS = 86_400_000

/** "12월 10일 목요일 · 대림절 둘째 주" — 교회력이 연중이면 날짜만 */
export const sceneDateLine = (now = new Date()): string => {
  const date = `${now.getMonth() + 1}월 ${now.getDate()}일 ${WEEKDAY[now.getDay()]}`
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let church = ''
  switch (getCurrentSeason(now)) {
    case 'advent': {
      const start = computeAdventStart(now.getFullYear())
      const week = Math.floor((today.getTime() - start.getTime()) / (7 * DAY_MS))
      church = `대림절 ${ORDINAL[Math.min(3, Math.max(0, week))]} 주`
      break
    }
    case 'christmas':
      church = '성탄 절기'
      break
    case 'epiphany':
      church = '주현절'
      break
    case 'lent':
      church = '사순절'
      break
    case 'easter':
      church = '부활 절기'
      break
  }
  return church ? `${date} · ${church}` : date
}
