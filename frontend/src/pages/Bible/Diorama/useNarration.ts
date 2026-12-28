// 말씀 낭독 — 이야기 한 편의 시계. 오디오북 낭독(절 시각이 함께 온다)에서 이 이야기 구간만 틀고,
// 카메라·연출·자막이 모두 이 시계를 본다. 낭독을 못 받으면 글자 수로 잰 시각으로 소리 없이 흐른다.
//
// 결정적 순간(chapter.act)에는 그 절을 다 읽고 멈춰 서서 손을 기다린다(holding).
import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchTtsResolve } from '../../../api/bibleTts'
import type { Chapter } from './types'

const VOICE = 'male' as const
const TICK_MS = 80
/** 낭독 주소를 이만큼 기다려도 안 오면 소리 없이 시작할 수 있게 한다 */
const SETTLE_MS = 5000
/** 절 사이 무음은 다음 절 시각의 0.6초 앞 ~ 0.15초 뒤(실측). 멈춤이 늦게 먹는 휴대폰에서도
 *  다음 절 첫소리가 새지 않게 무음이 시작되자마자 멈춘다 */
const TAIL = 0.5
/** 멈춘 뒤 다시 틀 자리 — 다음 절 시각의 이만큼 앞(아직 무음) */
const RESUME_LEAD = 0.1

interface Mark {
  v: number
  start: number
  end: number
}
export interface Clock {
  v: number
  f: number
}

/** 낭독 없이 흐를 때 — 소리 내어 읽는 빠르기쯤 */
const silentMarks = (c: Chapter): Mark[] => {
  let t = 0
  return c.verses.map((x) => {
    const start = t
    t += 2.4 + x.text.length * 0.125
    // 끝을 다음 절 시작보다 앞에 둔다 — 같으면 시계가 다음 절로 바로 넘어가 '다 읽은 순간'(머묾·결정적 순간)을 놓친다
    return { v: x.v, start, end: t - TAIL }
  })
}

const voiceMarks = (c: Chapter, timings: { verse: number; start: number }[]): Mark[] | null => {
  const at = new Map(timings.map((x) => [x.verse, x.start]))
  const marks: Mark[] = []
  for (const x of c.verses) {
    const start = at.get(x.v)
    // 끝은 다음 절 첫소리 — 장의 마지막 절이 아니라야 안다
    const next = at.get(x.v + 1)
    if (start === undefined || next === undefined) return null
    marks.push({ v: x.v, start, end: next - TAIL })
  }
  return marks
}

export function useNarration(chapter: Chapter, muted: boolean) {
  const [verseIdx, setVerseIdx] = useState(0)
  /** 절의 어디쯤인지 — 0.25 단위(연출이 절 중간에 바뀌는 자리) */
  const [quarter, setQuarter] = useState(0)
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [holding, setHolding] = useState(false)
  const [acted, setActed] = useState(false)
  const [ended, setEnded] = useState(false)
  /** 낭독을 받았는지 정해졌다 — 시작 단추를 열어도 된다 */
  const [settled, setSettled] = useState<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const voice = useRef<{ id: string; url: string; marks: Mark[] } | null>(null)
  const run = useRef({
    marks: [] as Mark[],
    voiced: false,
    /** 소리 없이 흐를 때의 시각 */
    t: 0,
    playing: false,
    /** 이 시각까지 쉰다(절 뒤의 틈) */
    restUntil: 0,
    rested: new Set<number>(),
    acted: false,
    holding: false,
    ended: false,
  })
  const clockRef = useRef<Clock | null>(null)
  const silentRef = useRef<() => void>(() => {})
  const chapterRef = useRef(chapter)
  useEffect(() => {
    chapterRef.current = chapter
  }, [chapter])

  useEffect(() => {
    let gone = false
    voice.current = null
    const settle = () => {
      if (!gone) setSettled(chapter.id)
    }
    const late = window.setTimeout(settle, SETTLE_MS)
    fetchTtsResolve(chapter.bookNumber, chapter.ch, VOICE)
      .then((r) => {
        const marks = r.url && r.timings ? voiceMarks(chapter, r.timings.verses) : null
        if (!gone && marks && r.url) voice.current = { id: chapter.id, url: r.url, marks }
      })
      .catch(() => {
        /* 소리 없이 간다 */
      })
      .finally(settle)
    return () => {
      gone = true
      window.clearTimeout(late)
    }
  }, [chapter])

  // 오디오 하나를 끝까지 쓴다 — iOS 는 손짓에서 한 번 튼 그 오디오만 나중에 저절로 이어 틀 수 있다
  useEffect(() => {
    const a = new Audio()
    a.preload = 'auto'
    audioRef.current = a
    // 듣는 도중 소리가 끊기면 그 자리에서부터 소리 없이 잇는다
    const onError = () => {
      const r = run.current
      if (!a.src || !r.voiced) return
      toSilent()
    }
    const toSilent = () => {
      const r = run.current
      const at = clockRef.current
      r.marks = silentMarks(chapterRef.current)
      r.voiced = false
      const m = r.marks.find((x) => x.v === at?.v) ?? r.marks[0]
      r.t = m.start + (at?.f ?? 0) * (m.end - m.start)
    }
    silentRef.current = toSilent
    a.addEventListener('error', onError)
    // 전화·다른 앱이 소리를 멈췄다 — 화면도 함께 멈춘다
    const onPause = () => {
      const r = run.current
      if (r.voiced && r.playing && !r.restUntil && !r.holding && !r.ended) {
        r.playing = false
        setPlaying(false)
      }
    }
    a.addEventListener('pause', onPause)
    return () => {
      a.removeEventListener('error', onError)
      a.removeEventListener('pause', onPause)
      a.pause()
      a.removeAttribute('src')
      a.load()
      audioRef.current = null
    }
  }, [])
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted
  }, [muted])

  const sound = useCallback((on: boolean) => {
    const a = audioRef.current
    const r = run.current
    if (!a || !r.voiced) return
    if (on) void a.play().catch(() => silentRef.current())
    else a.pause()
  }, [])

  /** 절 끝에서 멈추고, 다음 절 바로 앞 무음에 바늘을 옮겨 둔다 — 다시 틀 때 말이 잘리거나 겹치지 않게 */
  const park = useCallback(
    (i: number) => {
      sound(false)
      const a = audioRef.current
      const r = run.current
      const next = r.marks[i + 1]
      if (a && r.voiced && next) a.currentTime = next.start - RESUME_LEAD
    },
    [sound],
  )

  // ── 시계
  useEffect(() => {
    if (!started) return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(0.5, (now - last) / 1000)
      last = now
      const r = run.current
      if (r.ended || !r.marks.length) return
      if (r.restUntil && r.playing && now >= r.restUntil) {
        r.restUntil = 0
        const lastMark = r.marks[r.marks.length - 1]
        if (clockRef.current?.v === lastMark.v) {
          r.ended = true
          r.playing = false
          setPlaying(false)
          setEnded(true)
          return
        }
        sound(true)
      }
      if (!r.playing || r.restUntil || r.holding) return
      if (!r.voiced) r.t += dt
      const t = r.voiced ? (audioRef.current?.currentTime ?? 0) : r.t
      let i = 0
      while (i < r.marks.length - 1 && t >= r.marks[i + 1].start) i++
      const m = r.marks[i]
      const f = Math.max(0, Math.min(1, (t - m.start) / (m.end - m.start)))
      clockRef.current = { v: m.v, f }
      setVerseIdx(i)
      setQuarter(Math.floor(f * 4) / 4)
      if (t < m.end) return
      // 절을 다 읽었다 — 결정적 순간이면 손을 기다리고, 아니면 정해 둔 만큼 머문다
      const c = chapterRef.current
      if (c.act?.v === m.v && !r.acted) {
        r.holding = true
        setHolding(true)
        park(i)
        return
      }
      const isLast = i === r.marks.length - 1
      const rest = c.rest?.[m.v] ?? 0
      if (!r.rested.has(m.v) && (rest || isLast)) {
        r.rested.add(m.v)
        r.restUntil = now + Math.max(rest, 0.1) * 1000
        park(i)
      }
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [started, sound, park])

  /** 시작 — 손짓 안에서 불러야 소리가 난다 */
  const start = useCallback(() => {
    const r = run.current
    const v = voice.current?.id === chapter.id ? voice.current : null
    r.marks = v?.marks ?? silentMarks(chapter)
    r.voiced = !!v
    r.t = 0
    r.restUntil = 0
    r.rested.clear()
    r.acted = r.holding = r.ended = false
    r.playing = true
    clockRef.current = { v: r.marks[0].v, f: 0 }
    setVerseIdx(0)
    setQuarter(0)
    setActed(false)
    setHolding(false)
    setEnded(false)
    setStarted(true)
    setPlaying(true)
    const a = audioRef.current
    if (v && a) {
      const from = v.marks[0].start
      const src = `${v.url}#t=${from.toFixed(2)}`
      if (a.src !== src) a.src = src
      else a.currentTime = from
      a.addEventListener(
        'loadedmetadata',
        () => {
          if (a.currentTime < from - 1) a.currentTime = from
        },
        { once: true },
      )
      sound(true)
    }
  }, [chapter, sound])

  /** 시작 화면으로 되돌린다(다음 이야기로 넘길 때) */
  const reset = useCallback(() => {
    audioRef.current?.pause()
    const r = run.current
    r.playing = r.holding = r.acted = r.ended = false
    r.restUntil = 0
    clockRef.current = null
    setStarted(false)
    setPlaying(false)
    setHolding(false)
    setActed(false)
    setEnded(false)
    setVerseIdx(0)
    setQuarter(0)
  }, [])

  const toggle = useCallback(() => {
    const r = run.current
    if (r.ended) return
    r.playing = !r.playing
    setPlaying(r.playing)
    if (!r.holding && !r.restUntil) sound(r.playing)
    // 쉬는 틈에 멈췄다 — 다시 틀면 곧장 다음 절로
    if (r.restUntil && r.playing) r.restUntil = performance.now() + 200
  }, [sound])

  const seek = useCallback(
    (i: number) => {
      const r = run.current
      const m = r.marks[Math.max(0, Math.min(r.marks.length - 1, i))]
      if (!m) return
      r.restUntil = 0
      r.holding = false
      for (const x of r.marks) if (x.v >= m.v) r.rested.delete(x.v)
      // 결정적 순간 앞으로 되돌아가면 다시 할 수 있다
      const act = chapterRef.current.act
      if (act && m.v <= act.v) {
        r.acted = false
        setActed(false)
      }
      setHolding(false)
      r.t = m.start
      if (r.voiced && audioRef.current) audioRef.current.currentTime = m.start + 0.01
      clockRef.current = { v: m.v, f: 0 }
      setVerseIdx(r.marks.indexOf(m))
      setQuarter(0)
      r.playing = true
      setPlaying(true)
      sound(true)
    },
    [sound],
  )

  /** 손을 내밀었다 — 받은 것을 볼 틈을 주고 이어 읽는다 */
  const act = useCallback((waitSec: number) => {
    const r = run.current
    r.acted = true
    r.holding = false
    r.playing = true
    r.rested.add(chapterRef.current.act?.v ?? 0)
    r.restUntil = performance.now() + waitSec * 1000
    setActed(true)
    setHolding(false)
    setPlaying(true)
  }, [])

  const clock = useCallback(() => clockRef.current, [])

  return { verse: chapter.verses[verseIdx] ?? chapter.verses[0], verseIdx, quarter, started, playing, holding, acted, ended, settled: settled === chapter.id, clock, start, reset, toggle, seek, act }
}
