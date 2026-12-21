// 성경 라디오 재생 엔진 — 켜기 한 번, 다음 한 번.
// 소리: 기존 오디오북 캐시(R2 mp3 + 절 타이밍)를 resolve 로 미리 받아 두고 누르는 순간 바로 튼다.
//       (iOS 는 손짓 안에서 play() 가 불려야 해서, 누른 뒤에 주소를 물으면 늦는다 — 다음에 틀 두 장을 미리 받아 둔다)
// 읽음 처리는 하지 않는다 — 통독 플랜·칭호·교회 숫자는 그대로다. 오디오북 설정(배속)은 읽기만 한다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getBibleChapter } from '../../../api/bible'
import { countBibleRadio, flushBibleRadioEvents } from '../../../api/bibleRadio'
import { fetchTtsResolve, fetchTtsTimings, getTtsStreamUrl, prewarmTts, type VerseTiming } from '../../../api/bibleTts'
import { safeStorage } from '../../../utils/safeStorage'
import { getAudioSettings } from '../data/audioSettings'
import { CHANNEL_NAMES, isAdventSeason, type ChannelId, type RadioTrack } from './catalog'
import { EARLY_SKIP_SEC, firstPick, learn, planNext, reviveTaste, type Pick, type Taste, type TunerCtx } from './tuner'

const TASTE_KEY = 'chambit:bible-radio-taste-v1'
const VOICE = 'male' as const
/** 소리를 못 받은 장이 이만큼 이어지면 멈춘다(끝없이 넘기지 않게) */
const MAX_ERRORS_IN_A_ROW = 3
const TIMINGS_RETRY_MS = 6000
const TIMINGS_RETRY_MAX = 10

export interface RadioVerse {
  verse: number
  label: string
  text: string
}

interface Prepared {
  url: Promise<{ url: string | null; timings: VerseTiming[] | null }>
  verses: Promise<RadioVerse[]>
  /** 받아 둔 값 — 누르는 순간 기다리지 않고 쓴다 */
  ready: { url: string | null; timings: VerseTiming[] | null } | null
}

export const useRadio = () => {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const ctx = useMemo<TunerCtx>(() => ({ advent: isAdventSeason(), rand: Math.random }), [])
  const tasteRef = useRef<Taste>(reviveTaste(safeStorage.getJson(TASTE_KEY)))
  const prepared = useRef(new Map<string, Prepared>())
  const planRef = useRef<{ onDone: Pick; onSkip: Pick } | null>(null)
  const errorsRef = useRef(0)
  const fellBackRef = useRef(false)
  const minsRef = useRef({ last: 0, carry: 0 })

  const [channel, setChannel] = useState<ChannelId>('today')
  const [pick, setPick] = useState<Pick>(() => firstPick('today', tasteRef.current, ctx))
  const [on, setOn] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [time, setTime] = useState(0)
  const [dur, setDur] = useState(0)
  const [verses, setVerses] = useState<RadioVerse[]>([])
  const [timings, setTimings] = useState<VerseTiming[] | null>(null)
  const [stopped, setStopped] = useState<string | null>(null)

  const channelRef = useRef(channel)
  channelRef.current = channel
  const pickRef = useRef(pick)
  pickRef.current = pick

  if (!audioRef.current && typeof Audio !== 'undefined') {
    audioRef.current = new Audio()
    audioRef.current.preload = 'auto'
  }

  /** 한 장의 소리 주소·타이밍·본문을 미리 받아 둔다(한 번만) */
  const prepare = useCallback((track: RadioTrack): Prepared => {
    const had = prepared.current.get(track.key)
    if (had) return had
    const entry: Prepared = {
      ready: null,
      url: fetchTtsResolve(track.book, track.chapter, VOICE)
        .then((r) => ({ url: r.url, timings: r.timings?.verses ?? null }))
        .catch(() => ({ url: null, timings: null }))
        .then((r) => {
          entry.ready = r
          // 아직 낭독이 없는 장이면 미리 만들어 달라고 해 둔다(차례가 오기 전에 끝나도록)
          if (!r.url) void prewarmTts(track.book, track.chapter, VOICE)
          return r
        }),
      verses: getBibleChapter(track.book, track.chapter)
        .then((c) =>
          c.verses
            .filter((v) => v.text && v.text.trim())
            .map((v) => ({ verse: v.verse, label: v.verse_label || String(v.verse), text: v.text })),
        )
        .catch(() => {
          prepared.current.delete(track.key)
          return []
        }),
    }
    prepared.current.set(track.key, entry)
    return entry
  }, [])

  const saveTaste = (taste: Taste) => {
    tasteRef.current = taste
    safeStorage.setJson(TASTE_KEY, taste)
  }

  /** 들은 시간(분)을 모아 센다 — 소리 시각이 앞으로 간 만큼만 */
  const countMinutes = (now: number) => {
    const m = minsRef.current
    const step = now - m.last
    m.last = now
    if (step <= 0 || step > 5) return
    m.carry += step
    if (m.carry >= 60) {
      countBibleRadio('mins', Math.floor(m.carry / 60))
      m.carry %= 60
    }
  }

  /** 이 장을 튼다 — 손짓 안에서 불려야 하므로 기다리지 않는다 */
  const tune = useCallback(
    (next: Pick, c: ChannelId) => {
      const a = audioRef.current
      if (!a) return
      const track = next.track
      const entry = prepare(track)
      fellBackRef.current = !entry.ready?.url
      minsRef.current.last = 0
      setPick(next)
      setTime(0)
      setDur(0)
      setStopped(null)
      setWaiting(true)
      setVerses([])
      setTimings(entry.ready?.timings ?? null)
      a.src = entry.ready?.url ?? getTtsStreamUrl(track.book, track.chapter, VOICE)
      const rate = getAudioSettings().rate
      a.defaultPlaybackRate = rate
      a.playbackRate = rate
      void a.play().catch(() => setPlaying(false))
      countBibleRadio(`play:${track.key}`)

      const plan = planNext(c, track, tasteRef.current, ctx)
      planRef.current = plan
      prepare(plan.onDone.track)
      prepare(plan.onSkip.track)

      void entry.verses.then((v) => {
        if (pickRef.current.track.key === track.key) setVerses(v)
      })
      void entry.url.then((r) => {
        if (pickRef.current.track.key === track.key && r.timings) setTimings(r.timings)
      })
    },
    [ctx, prepare],
  )

  /** 지금 나오던 장을 떠난다 — 횟수를 세고 취향을 고친다 */
  const leave = useCallback((how: 'done' | 'skip' | 'switch') => {
    const a = audioRef.current
    if (!a) return
    const track = pickRef.current.track
    const heard = how === 'done' ? a.duration || a.currentTime : a.currentTime
    const duration = a.duration || 0
    if (how === 'done') countBibleRadio(`done:${track.key}`)
    if (how === 'skip') {
      countBibleRadio(`skip:${track.key}`)
      if (heard < EARLY_SKIP_SEC) countBibleRadio(`early:${track.key}`)
    }
    saveTaste(learn(tasteRef.current, track, how, heard, duration))
  }, [])

  const next = useCallback(() => {
    const plan = planRef.current
    if (!plan) return
    leave('skip')
    tune(plan.onSkip, channelRef.current)
  }, [leave, tune])

  const turnOn = useCallback(() => {
    setOn(true)
    countBibleRadio('on')
    tune(pickRef.current, channelRef.current)
  }, [tune])

  const toggle = useCallback(() => {
    const a = audioRef.current
    if (!a) return
    if (a.paused) void a.play().catch(() => setPlaying(false))
    else a.pause()
  }, [])

  const pickChannel = useCallback(
    (c: ChannelId) => {
      if (c === channelRef.current) return
      const wasOn = !!audioRef.current?.src
      if (wasOn) leave('switch')
      setChannel(c)
      channelRef.current = c
      countBibleRadio(`tune:${c}`)
      const first = firstPick(c, tasteRef.current, ctx)
      if (wasOn) tune(first, c)
      else {
        setPick(first)
        prepare(first.track)
      }
    },
    [ctx, leave, prepare, tune],
  )

  // 처음 틀 장을 미리 받아 둔다 — '켜기'가 바로 소리로 이어지게
  useEffect(() => {
    prepare(pickRef.current.track)
  }, [prepare])

  const latest = useRef({ next, tune, leave })
  latest.current = { next, tune, leave }

  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const onTime = () => {
      setTime(a.currentTime)
      countMinutes(a.currentTime)
    }
    const onDur = () => setDur(isFinite(a.duration) ? a.duration : 0)
    const onPlay = () => setPlaying(true)
    const onPlaying = () => {
      setWaiting(false)
      errorsRef.current = 0
    }
    const onPause = () => setPlaying(false)
    const onWaiting = () => setWaiting(true)
    const onEnded = () => {
      const plan = planRef.current
      if (!plan) return
      latest.current.leave('done')
      latest.current.tune(plan.onDone, channelRef.current)
    }
    const onError = () => {
      if (!a.src) return
      const track = pickRef.current.track
      // R2 파일이 사라졌으면(본문 수정으로 해시가 바뀜) 서버가 만들어 주는 길로 한 번 더
      if (!fellBackRef.current) {
        fellBackRef.current = true
        a.src = getTtsStreamUrl(track.book, track.chapter, VOICE)
        void a.play().catch(() => setPlaying(false))
        return
      }
      errorsRef.current += 1
      const plan = planRef.current
      if (!plan || errorsRef.current >= MAX_ERRORS_IN_A_ROW) {
        setWaiting(false)
        setPlaying(false)
        setStopped('소리를 받아오지 못했어요. 잠시 뒤에 다시 눌러 주세요.')
        return
      }
      latest.current.tune({ track: plan.onDone.track, why: '방금 말씀은 소리를 받지 못해 다음으로 넘어왔어요' }, channelRef.current)
    }
    a.addEventListener('timeupdate', onTime)
    a.addEventListener('durationchange', onDur)
    a.addEventListener('play', onPlay)
    a.addEventListener('playing', onPlaying)
    a.addEventListener('pause', onPause)
    a.addEventListener('waiting', onWaiting)
    a.addEventListener('ended', onEnded)
    a.addEventListener('error', onError)
    return () => {
      a.removeEventListener('timeupdate', onTime)
      a.removeEventListener('durationchange', onDur)
      a.removeEventListener('play', onPlay)
      a.removeEventListener('playing', onPlaying)
      a.removeEventListener('pause', onPause)
      a.removeEventListener('waiting', onWaiting)
      a.removeEventListener('ended', onEnded)
      a.removeEventListener('error', onError)
      a.pause()
      a.removeAttribute('src')
      a.load()
      flushBibleRadioEvents()
    }
  }, [])

  // 낭독을 그 자리에서 만드는 장(캐시 없음)은 타이밍이 뒤늦게 온다 — 몇 번만 다시 묻는다
  const trackKey = pick.track.key
  useEffect(() => {
    if (!on || timings) return
    const track = pickRef.current.track
    let tries = 0
    const id = setInterval(() => {
      tries += 1
      if (tries > TIMINGS_RETRY_MAX) return clearInterval(id)
      void fetchTtsTimings(track.book, track.chapter, VOICE)
        .then((r) => {
          if (r && r.verses.length > 0 && pickRef.current.track.key === track.key) {
            setTimings(r.verses)
            if (!r.partial) clearInterval(id)
          }
        })
        .catch(() => {})
    }, TIMINGS_RETRY_MS)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, trackKey, timings === null])

  // 잠금화면·차량 화면의 재생/다음 단추
  useEffect(() => {
    if (!on || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const ms = navigator.mediaSession
    try {
      ms.metadata = new MediaMetadata({
        title: pick.track.title,
        artist: pick.track.ref,
        album: '참빛 성경 라디오 · ' + CHANNEL_NAMES[channel],
        artwork: [{ src: new URL('/images/visit/church-night.webp', location.origin).href, type: 'image/webp' }],
      })
      ms.setActionHandler('play', () => void audioRef.current?.play())
      ms.setActionHandler('pause', () => audioRef.current?.pause())
      ms.setActionHandler('nexttrack', () => latest.current.next())
    } catch {
      // 지원하지 않는 동작 이름 — 무시
    }
  }, [on, pick, channel])

  /** 지금 낭독 중인 절(없으면 null — 장 머리말을 읽는 첫 2~3초, 또는 타이밍이 아직 없음) */
  const verse = useMemo<RadioVerse | null>(() => {
    if (!timings || verses.length === 0) return null
    let now: number | null = null
    for (const t of timings) {
      if (t.start <= time + 0.15) now = t.verse
      else break
    }
    if (now === null) return null
    return verses.find((v) => v.verse === now) ?? null
  }, [timings, verses, time])

  return { channel, pick, on, playing, waiting, time, dur, verse, hasTimings: !!timings, stopped, advent: ctx.advent, turnOn, toggle, next, pickChannel }
}
