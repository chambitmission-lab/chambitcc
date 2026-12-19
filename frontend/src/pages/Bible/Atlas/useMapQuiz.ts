import { useCallback, useMemo, useState } from 'react'
import type { AtlasJourney, AtlasRef } from './atlasTypes'
import { PLACES, placeLabel } from './data/places'
import { uniquePlaceIds } from './data/journeys'
import { shuffle } from '../../../utils/random'

// 지도 퀴즈 — "이 일이 일어난 곳은 어디일까요?"
//
// 난이도 정책: 질문과 보기는 쉽게, 해설은 깊이 있게. 그래서
//  - 보기는 3개, 그것도 지도 위에 반짝이는 핀으로만 (읽을 게 없다)
//  - 문제는 그 장소의 사건 문장을 그대로 쓴다 (새로 외울 것이 없다)
//  - 틀려도 정답 핀을 부드럽게 알려 주고, 그때 본문 링크와 배경 설명을 붙인다
//
// 문제 문장에 장소 이름이 들어 있으면 답이 그대로 노출되므로 그런 사건은 뺀다.
//
// 문제는 두 종류다.
//  - where: "이 일이 일어난 곳은?" — 장소와 사건을 잇는다
//  - next : "여기서 다음으로 향한 곳은?" — 순서를 잇는다. 초보자가 어려워하는 것이
//           지명만이 아니라 "순서가 안 잡힌다"는 것이라, 걸어보기로 본 흐름을 한 번 더 묻는다.
//           출발 지점은 지도에 이름과 함께 남겨 둔다(MapCanvas quizAnchor).

const QUESTION_COUNT = 5
const CHOICE_COUNT = 3
/** 순서 문제는 많아야 이만큼 — 주인공은 여전히 "어디서 일어났나"다 */
const NEXT_QUESTION_MAX = 2

export interface QuizQuestion {
  kind: 'where' | 'next'
  /** next 문제의 출발 지점 — 지도에 이름과 함께 남는다 */
  anchor?: string
  /** 정답 장소 슬러그 */
  answer: string
  /** 지도에서 반짝일 후보들 (정답 포함, 섞여 있다) */
  choices: string[]
  /** 문제 문장 */
  prompt: string
  /** 해설에 붙일 본문 */
  ref: AtlasRef
}

/** 이 여정으로 낼 수 있는 문제 만들기 */
export const buildQuestions = (journey: AtlasJourney): QuizQuestion[] => {
  const placeIds = uniquePlaceIds(journey)

  const pool: QuizQuestion[] = []
  for (const id of placeIds) {
    const place = PLACES[id]
    if (!place?.events?.length) continue
    for (const event of place.events) {
      // 문장에 지명이 들어 있으면 답이 새어 나간다
      if (event.text.includes(place.name)) continue
      const others = placeIds.filter((other) => other !== id)
      if (others.length < CHOICE_COUNT - 1) continue
      pool.push({
        kind: 'where',
        answer: id,
        choices: shuffle([id, ...shuffle(others).slice(0, CHOICE_COUNT - 1)]),
        prompt: event.text,
        ref: event.ref,
      })
      break // 한 장소에서 한 문제만 — 같은 곳이 반복되면 지루하다
    }
  }

  // 순서 문제 — 본문(ref)이 있는 구간만, 그리고 답이 처음 가 보는 곳일 때만 낸다
  // (되짚어 가는 구간은 "아까 그곳"이라 지도에서 고르는 재미가 없다)
  const nextPool: QuizQuestion[] = []
  journey.stops.forEach((stop, i) => {
    const prev = journey.stops[i - 1]
    if (!prev || !stop.ref || prev.place === stop.place) return
    if (journey.stops.findIndex((s) => s.place === stop.place) !== i) return
    const from = PLACES[prev.place]
    if (!from || !PLACES[stop.place]) return
    const others = placeIds.filter((other) => other !== stop.place && other !== prev.place)
    if (others.length < CHOICE_COUNT - 1) return
    nextPool.push({
      kind: 'next',
      anchor: prev.place,
      answer: stop.place,
      choices: shuffle([stop.place, ...shuffle(others).slice(0, CHOICE_COUNT - 1)]),
      prompt: `「${prev.title}」 — ${placeLabel(from)}에서 다음으로 향한 곳은 어디일까요?`,
      ref: stop.ref,
    })
  })

  const nextPicked = shuffle(nextPool).slice(0, NEXT_QUESTION_MAX)
  const wherePicked = shuffle(pool).slice(0, QUESTION_COUNT - nextPicked.length)
  // where 가 모자란 여정(장소가 적은 여정)은 순서 문제로 채운다
  const fill = shuffle(nextPool.filter((q) => !nextPicked.includes(q))).slice(
    0,
    QUESTION_COUNT - nextPicked.length - wherePicked.length,
  )
  return shuffle([...wherePicked, ...nextPicked, ...fill])
}

export interface MapQuiz {
  active: boolean
  questions: QuizQuestion[]
  index: number
  current?: QuizQuestion
  /** 이번 문제에서 사용자가 고른 답 (아직이면 null) */
  picked: string | null
  correctCount: number
  /** 마지막 문제까지 답을 마쳤는가 */
  done: boolean
  start: () => void
  stop: () => void
  /** 지도에서 핀을 눌렀을 때 — 퀴즈 중이면 답으로 받는다 */
  pick: (placeId: string) => void
  next: () => void
}

export const useMapQuiz = (journey: AtlasJourney): MapQuiz => {
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [correctCount, setCorrectCount] = useState(0)

  // 여정이 바뀌면 진행 중이던 퀴즈는 접는다 — 다른 지도에 문제만 남으면 이상하다
  const [forJourney, setForJourney] = useState(journey.id)
  if (forJourney !== journey.id) {
    setForJourney(journey.id)
    setQuestions([])
    setIndex(0)
    setPicked(null)
    setCorrectCount(0)
  }

  const start = useCallback(() => {
    setQuestions(buildQuestions(journey))
    setIndex(0)
    setPicked(null)
    setCorrectCount(0)
  }, [journey])

  const stop = useCallback(() => {
    setQuestions([])
    setPicked(null)
  }, [])

  const current = questions[index]

  const pick = useCallback(
    (placeId: string) => {
      if (!current || picked) return
      setPicked(placeId)
      if (placeId === current.answer) setCorrectCount((n) => n + 1)
    },
    [current, picked]
  )

  const next = useCallback(() => {
    setPicked(null)
    setIndex((i) => i + 1)
  }, [])

  const done = questions.length > 0 && index >= questions.length

  return useMemo(
    () => ({
      active: questions.length > 0,
      questions,
      index,
      current,
      picked,
      correctCount,
      done,
      start,
      stop,
      pick,
      next,
    }),
    [questions, index, current, picked, correctCount, done, start, stop, pick, next]
  )
}
