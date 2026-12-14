import { describe, expect, it } from 'vitest'
import { act01 } from './act01'
import { act02 } from './act02'
import { act03 } from './act03'
import { act04 } from './act04'
import { act05 } from './act05'
import { act06 } from './act06'
import { act07 } from './act07'
import { act08 } from './act08'
import { act09 } from './act09'
import { act10 } from './act10'
import { paulAct } from './paul'
import { promiseAct } from './promise'
import { STORY_TOC, paulToc, promiseToc } from './toc'
import { PAUL_BY_JOURNEY, PAUL_BY_LETTER } from './paulLinks'
import { isMainEpisodeId } from '../storyProgress'
import type { StoryAct, StoryActToc } from '../storyTypes'

// toc.ts 는 생성 파일이다 — 본문 파일을 고치고 `npm run gen:story-toc` 를 잊으면 여기서 어긋난 자리가 보인다
const project = (act: StoryAct): StoryActToc => ({
  act: act.act,
  ...(act.badge !== undefined ? { badge: act.badge } : {}),
  title: act.title,
  subtitle: act.subtitle,
  emoji: act.emoji,
  range: act.range,
  episodes: act.episodes.map(e => ({
    id: e.id,
    emoji: e.emoji,
    title: e.title,
    hook: e.hook,
    ...(e.promise ? { promiseKind: e.promise.kind } : {}),
    ...(e.paul ? { period: e.paul.period } : {}),
  })),
})

const BODIES = [act01, act02, act03, act04, act05, act06, act07, act08, act09, act10]

describe('story toc (생성 파일) ↔ 본문 파일 동기', () => {
  it('본편 10막 목차가 본문과 같다', () => {
    expect(STORY_TOC).toEqual(BODIES.map(project))
  })

  it('특별편 목차가 본문과 같다', () => {
    expect(promiseToc).toEqual(project(promiseAct))
    expect(paulToc).toEqual(project(paulAct))
  })

  it('화 id 는 전역 유일하고 특별편만 제 접두사로 시작한다', () => {
    const main = BODIES.flatMap(a => a.episodes.map(e => e.id))
    const promise = promiseAct.episodes.map(e => e.id)
    const paul = paulAct.episodes.map(e => e.id)
    const all = [...main, ...promise, ...paul]
    expect(new Set(all).size).toBe(all.length)
    expect(promise.every(id => id.startsWith('promise-'))).toBe(true)
    expect(paul.every(id => id.startsWith('paul-'))).toBe(true)
    // 본편은 전부 본편으로, 특별편은 전부 본편 밖으로 — 9막 'paul' 화가 'paul-' 에 걸리지 않는지까지
    expect(main.every(isMainEpisodeId)).toBe(true)
    expect([...promise, ...paul].some(isMainEpisodeId)).toBe(false)
  })

  it('바울의 길 역방향 연결표(paulLinks.ts)가 본문과 같다', () => {
    const letters: Record<number, string> = {}
    const journeys: Record<string, string> = {}
    for (const e of paulAct.episodes) {
      for (const l of e.paul?.letters ?? []) letters[l.book] = e.id
      if (e.paul?.journey) journeys[e.paul.journey.id] = e.id
    }
    expect(Object.fromEntries(Object.entries(PAUL_BY_LETTER).map(([b, v]) => [b, v.episodeId]))).toEqual(
      Object.fromEntries(Object.entries(letters).map(([b, id]) => [b, id]))
    )
    expect(Object.fromEntries(Object.entries(PAUL_BY_JOURNEY).map(([j, v]) => [j, v.episodeId]))).toEqual(journeys)
    // 바울 서신 13권(로마서 45 ~ 빌레몬서 57)이 빠짐없이 한 화에 이어진다
    expect(Object.keys(PAUL_BY_LETTER).map(Number).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 13 }, (_, i) => 45 + i)
    )
  })
})
