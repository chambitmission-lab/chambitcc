// 성경 라디오 재생 엔진 — 켜기 한 번, 다음 한 번.
// 소리: 기존 오디오북 캐시(R2 mp3 + 절 타이밍)를 resolve 로 미리 받아 두고 누르는 순간 바로 튼다.
//       (iOS 는 손짓 안에서 play() 가 불려야 해서, 누른 뒤에 주소를 물으면 늦는다 — 다음에 틀 두 장을 미리 받아 둔다)
// 소개: 토막을 틀기 전에 어떤 장면인지 한마디를 같은 목소리로 먼저 들려준다(3차) — 화면을 끄고 들어도 장면이 바뀐 걸 알게.
//       소개 소리 → 본문 소리를 한 Audio 로 잇는다(끝남 사건에서 주소만 바꿔 다시 튼다 — 토막에서 토막으로 넘어갈 때와 같은 길).
// 읽음 처리는 하지 않는다 — 통독 플랜·칭호·교회 숫자는 그대로다. 오디오북 설정(배속)은 읽기만 한다.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getBibleChapter } from '../../../api/bible'
import { countBibleRadio, fetchRadioLeads, flushBibleRadioEvents, radioLeadStreamUrl, type RadioLeads } from '../../../api/bibleRadio'
import { fetchTtsResolve, fetchTtsTimings, getTtsStreamUrl, prewarmTts, type VerseTiming } from '../../../api/bibleTts'
import { safeStorage } from '../../../utils/safeStorage'
import { showToast } from '../../../utils/toast'
import { getAudioSettings } from '../data/audioSettings'
import { useAudioSleepTimer } from '../hooks/useAudioSleepTimer'
import { CHANNEL_NAMES, RADIO_SERIES, radioSeasonOf, type ChannelId, type RadioTrack } from './catalog'
import { posterOf } from './posters'
import { TASTE_KEY, loadTaste } from './tasteStore'
import { EARLY_SKIP_SEC, firstPick, learn, openRadio, planNext, segmentOf, startedAt, type Pick, type Taste, type TunerCtx } from './tuner'

const VOICE = 'male' as const
/** 소리를 못 받은 장이 이만큼 이어지면 멈춘다(끝없이 넘기지 않게) */
const MAX_ERRORS_IN_A_ROW = 3
/** '밤에 듣는 성경'은 따로 고르지 않아도 이만큼 뒤에 꺼진다 */
const NIGHT_SLEEP_MIN = 30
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

/** 홈 배너에 보였던 토막 — 배너에서 본 이야기가 그대로 먼저 나오게 한다 */
export interface RadioStart {
  key: string
  why: string
  channel: ChannelId
  resumed?: boolean
}
const startPick = (start: RadioStart | null | undefined): { channel: ChannelId; pick: Pick } | null => {
  const track = start && RADIO_SERIES.flatMap((s) => s.tracks).find((t) => t.key === start.key)
  return track ? { channel: start.channel, pick: { track, why: start.why, resumed: start.resumed } } : null
}

/** now 는 어느 철인지 볼 날짜 — 들어온 때의 것으로 굳힌다 */
export const useRadio = (now?: Date, start?: RadioStart | null) => {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [season] = useState(() => radioSeasonOf(now))
  const ctx = useMemo<TunerCtx>(() => ({ advent: season.advent, weekDay: season.weekDay, rand: Math.random }), [season])
  const tasteRef = useRef<Taste>(loadTaste())
  /** 지금 토막의 소리 구간 — 장 전체면 null */
  const segRef = useRef<{ start: number; end: number | null } | null>(null)
  /** 구간 끝에 닿아 다음으로 넘기는 중(같은 timeupdate 가 두 번 넘기지 않게) */
  const endingRef = useRef(false)
  /** 받아 둔 소개 소리 주소 묶음 — 못 받았으면 null(소개 없이 본문부터) */
  const leadsRef = useRef<RadioLeads | null>(null)
  /** 지금 나오는 소리가 소개 한마디인지 본문인지 */
  const phaseRef = useRef<'lead' | 'body'>('body')
  const prepared = useRef(new Map<string, Prepared>())
  const planRef = useRef<{ onDone: Pick; onSkip: Pick } | null>(null)
  const errorsRef = useRef(0)
  const fellBackRef = useRef(false)
  const minsRef = useRef({ last: 0, carry: 0 })

  // 듣던 채널이 있으면 그 자리에서 연다
  const [opened] = useState(() => startPick(start) ?? openRadio(tasteRef.current, ctx, season))
  const [channel, setChannel] = useState<ChannelId>(opened.channel)
  const [pick, setPick] = useState<Pick>(opened.pick)
  /** 지금 넘기면 나올 것 — 화면 아래에 예고로 미리 보인다 */
  const [upNext, setUpNext] = useState<Pick | null>(null)
  /** 켜기 전에 넘겨 본 자리 — 취향엔 적지 않고, 같은 예고가 되풀이되지 않게만 쓴다 */
  const browsedRef = useRef<Record<string, number>>({})
  const [on, setOn] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [time, setTime] = useState(0)
  const [dur, setDur] = useState(0)
  const [verses, setVerses] = useState<RadioVerse[]>([])
  const [timings, setTimings] = useState<VerseTiming[] | null>(null)
  const [stopped, setStopped] = useState<string | null>(null)
  const [intro, setIntro] = useState(false)

  const channelRef = useRef(channel)
  channelRef.current = channel
  const pickRef = useRef(pick)
  pickRef.current = pick

  if (!audioRef.current && typeof Audio !== 'undefined') {
    audioRef.current = new Audio()
    audioRef.current.preload = 'auto'
    // 개발 서버에서만 — 토막 끝 넘김을 손으로 확인할 때 소리 시각을 옮겨 볼 수 있게
    if (import.meta.env.DEV) (window as unknown as { __radioAudio?: HTMLAudioElement }).__radioAudio = audioRef.current
  }

  // 저절로 꺼짐 — 읽기 화면 오디오북과 같은 수면 타이머(소리를 줄이며 멈춘다)
  /** 누가 켠 타이머인지 — auto 는 '밤에 듣는 성경'이 스스로 켠 것이라 채널을 떠나면 함께 끈다 */
  const armedRef = useRef<'auto' | 'user' | null>(null)
  /** 손으로 껐으면 이 화면에 있는 동안 스스로 켜지 않는다 */
  const sleepOffRef = useRef(false)
  const sleep = useAudioSleepTimer({
    audioRef,
    onExpire: () => {
      armedRef.current = null
    },
    notify: (message) => showToast(message, 'info'),
  })
  const sleepRef = useRef(sleep)
  sleepRef.current = sleep
  const setSleep = useCallback((minutes: number | null) => {
    armedRef.current = minutes === null ? null : 'user'
    sleepOffRef.current = minutes === null
    sleepRef.current.setSleepMinutes(minutes)
  }, [])
  /** 손으로 틀거나 채널을 옮길 때만 부른다 — 소리가 저절로 넘어갈 때 부르면 꺼지던 타이머가 되살아난다 */
  const armNight = useCallback((c: ChannelId) => {
    if (c === 'night') {
      if (armedRef.current || sleepOffRef.current) return
      armedRef.current = 'auto'
      sleepRef.current.setSleepMinutes(NIGHT_SLEEP_MIN)
    } else if (armedRef.current === 'auto') {
      armedRef.current = null
      sleepRef.current.setSleepMinutes(null)
    }
  }, [])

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

  /** 쓰임새 사건에 쓰는 열쇠 — 소개 묶음을 받았다는 건 서버가 토막 열쇠를 아는 판이라는 뜻이다. 아니면 예전처럼 장 단위로 */
  const evKey = (track: RadioTrack) => (leadsRef.current ? track.sceneKey : track.eventKey)

  /** 이 토막 뒤에 틀 두 장을 정하고 소리를 미리 받아 둔다 */
  const planAfter = useCallback(
    (track: RadioTrack, c: ChannelId) => {
      const taste = tasteRef.current
      const plan = planNext(c, track, { ...taste, pos: { ...taste.pos, ...browsedRef.current } }, ctx)
      planRef.current = plan
      setUpNext(plan.onSkip)
      prepare(plan.onDone.track)
      prepare(plan.onSkip.track)
    },
    [ctx, prepare],
  )

  /** 토막의 본문 소리를 튼다 — 소개가 없으면 손짓 안에서, 있으면 소개가 끝난 사건에서 불린다 */
  const startBody = useCallback(
    (track: RadioTrack) => {
      const a = audioRef.current
      if (!a) return
      const entry = prepare(track)
      phaseRef.current = 'body'
      setIntro(false)
      // 소개가 끝나고 본문 소리를 받는 짧은 틈 — '잠시 멈춤'으로 보이지 않게
      setWaiting(true)
      fellBackRef.current = !entry.ready?.url
      minsRef.current.last = 0
      const seg = segmentOf(track, entry.ready?.timings ?? null)
      segRef.current = seg
      endingRef.current = false
      const base = entry.ready?.url ?? getTtsStreamUrl(track.book, track.chapter, VOICE)
      // 토막은 그 자리부터 — 미디어 조각 주소(#t=)로 처음부터 그 지점을 받게 하고, 아래 loadedmetadata 에서 한 번 더 맞춘다
      a.src = seg && seg.start > 0.5 ? base + '#t=' + seg.start.toFixed(2) : base
      const rate = getAudioSettings().rate
      a.defaultPlaybackRate = rate
      a.playbackRate = rate
      void a.play().catch(() => setPlaying(false))
    },
    [prepare],
  )

  /** 이 장을 튼다 — 손짓 안에서 불려야 하므로 기다리지 않는다 */
  const tune = useCallback(
    (next: Pick, c: ChannelId) => {
      const a = audioRef.current
      if (!a) return
      const track = next.track
      const entry = prepare(track)
      minsRef.current.last = 0
      // 화면이 다시 그려지기 전에 아래 약속들이 먼저 끝날 수 있다(소리 사건에서 불린 경우) — 지금 트는 것을 바로 적어 둔다
      pickRef.current = next
      setPick(next)
      setTime(0)
      setDur(0)
      setStopped(null)
      setWaiting(true)
      setVerses([])
      setTimings(entry.ready?.timings ?? null)
      const leads = leadsRef.current
      if (leads && track.key in leads) {
        // 소개 한마디부터 — 끝나면(ended) 본문으로 잇는다. 못 받으면(error) 소개 없이 본문으로
        phaseRef.current = 'lead'
        setIntro(true)
        segRef.current = null
        endingRef.current = false
        a.src = leads[track.key] ?? radioLeadStreamUrl(track.key)
        const rate = getAudioSettings().rate
        a.defaultPlaybackRate = rate
        a.playbackRate = rate
        void a.play().catch(() => setPlaying(false))
      } else {
        startBody(track)
      }
      countBibleRadio(`play:${evKey(track)}`)
      saveTaste(startedAt(tasteRef.current, track, c))

      planAfter(track, c)

      void entry.verses.then((v) => {
        if (pickRef.current.track.key === track.key) setVerses(v)
      })
      void entry.url.then((r) => {
        if (pickRef.current.track.key !== track.key || !r.timings) return
        setTimings(r.timings)
        // 누르는 순간엔 타이밍이 없었다(처음 켠 직후) — 뒤늦게라도 토막 자리로 옮긴다(소개가 나오는 중이면 본문을 틀 때 맞춘다)
        if (phaseRef.current === 'body' && !segRef.current) {
          const late = segmentOf(track, r.timings)
          segRef.current = late
          if (late && a.currentTime < late.start - 1) a.currentTime = late.start
        }
      })
    },
    [planAfter, prepare, startBody],
  )

  /** 지금 나오던 장을 떠난다 — 횟수를 세고 취향을 고친다 */
  const leave = useCallback((how: 'done' | 'skip' | 'switch') => {
    const a = audioRef.current
    if (!a) return
    const track = pickRef.current.track
    // 토막은 토막 길이 기준으로 잰다
    const seg = segRef.current
    // 소개만 듣고 떠났으면 본문은 하나도 안 들은 것이다
    const inBody = phaseRef.current === 'body'
    const from = seg?.start ?? 0
    const until = seg?.end ?? (a.duration || 0)
    const duration = inBody ? Math.max(0, until - from) : 0
    const heard = !inBody ? 0 : how === 'done' ? duration || a.currentTime - from : Math.max(0, a.currentTime - from)
    if (how === 'done') countBibleRadio(`done:${evKey(track)}`)
    if (how === 'skip') {
      countBibleRadio(`skip:${evKey(track)}`)
      if (heard < EARLY_SKIP_SEC) countBibleRadio(`early:${evKey(track)}`)
    }
    saveTaste(learn(tasteRef.current, track, how, heard, duration, channelRef.current))
    // 진짜로 들은 묶음은 저장된 자리를 따른다
    delete browsedRef.current[track.seriesId]
  }, [])

  const next = useCallback(() => {
    const plan = planRef.current
    if (!plan) return
    leave('skip')
    armNight(channelRef.current)
    tune(plan.onSkip, channelRef.current)
  }, [armNight, leave, tune])

  /** 켜기 전에 예고를 넘겨 본다 — 소리도 횟수도 취향도 건드리지 않는다 */
  const browse = useCallback(
    (to: Pick, forward: boolean) => {
      if (forward) {
        const now = pickRef.current.track
        const tracks = RADIO_SERIES.find((s) => s.id === now.seriesId)?.tracks ?? []
        browsedRef.current[now.seriesId] = (tracks.findIndex((t) => t.key === now.key) + 1) % Math.max(1, tracks.length)
      }
      pickRef.current = to
      setPick(to)
      prepare(to.track)
      planAfter(to.track, channelRef.current)
    },
    [planAfter, prepare],
  )

  /** 지나온 토막으로 되돌아가 다시 튼다 */
  const replay = useCallback(
    (to: Pick) => {
      leave('switch')
      armNight(channelRef.current)
      tune(to, channelRef.current)
    },
    [armNight, leave, tune],
  )

  const turnOn = useCallback(() => {
    setOn(true)
    countBibleRadio('on')
    armNight(channelRef.current)
    tune(pickRef.current, channelRef.current)
  }, [armNight, tune])

  const toggle = useCallback(() => {
    const a = audioRef.current
    if (!a) return
    if (a.paused) {
      armNight(channelRef.current)
      void a.play().catch(() => setPlaying(false))
    } else a.pause()
  }, [armNight])

  /** 장면 목록에서 고른 토막 — 켜져 있으면 바로 틀고, 꺼져 있으면 그 토막을 올려 둔다(이어서 turnOn) */
  const pickScene = useCallback(
    (track: RadioTrack) => {
      const to: Pick = { track, why: '고르신 장면을 들려드려요' }
      if (audioRef.current?.src) replay(to)
      else browse(to, false)
    },
    [browse, replay],
  )
  /** 들은 토막 열쇠 — 목록을 열 때 읽는다 */
  const heardKeys = useCallback(() => new Set(tasteRef.current.heard), [])

  /** 맛보기로 듣던 채널에 머문다 — 나오던 소리는 그대로 두고 다음에 틀 것만 그 채널로 바꾼다 */
  const joinChannel = useCallback(
    (c: ChannelId) => {
      setChannel(c)
      channelRef.current = c
      countBibleRadio(`tune:${c}`)
      const track = pickRef.current.track
      if (audioRef.current?.src) saveTaste(startedAt(tasteRef.current, track, c))
      planAfter(track, c)
    },
    [planAfter],
  )

  const pickChannel = useCallback(
    (c: ChannelId) => {
      if (c === channelRef.current) return
      const wasOn = !!audioRef.current?.src
      if (wasOn) leave('switch')
      setChannel(c)
      channelRef.current = c
      countBibleRadio(`tune:${c}`)
      const first = firstPick(c, tasteRef.current, ctx)
      if (wasOn) {
        armNight(c)
        tune(first, c)
      }
      else {
        browse(first, false)
      }
    },
    [armNight, browse, ctx, leave, tune],
  )

  // 처음 틀 장을 미리 받아 둔다 — '켜기'가 바로 소리로 이어지게
  useEffect(() => {
    prepare(pickRef.current.track)
    planAfter(pickRef.current.track, channelRef.current)
    // 소개 소리 주소 묶음 — '켜기'를 누르기 전에 와 있으면 첫 토막부터 소개가 붙는다(늦으면 다음 토막부터)
    void fetchRadioLeads().then((leads) => {
      leadsRef.current = leads
    })
  }, [planAfter, prepare])

  const latest = useRef({ next, tune, leave, startBody })
  latest.current = { next, tune, leave, startBody }

  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const finish = () => {
      const plan = planRef.current
      if (!plan) return
      latest.current.leave('done')
      latest.current.tune(plan.onDone, channelRef.current)
    }
    const onTime = () => {
      sleepRef.current.checkSleepTimer()
      if (phaseRef.current === 'lead') return countMinutes(a.currentTime)
      const seg = segRef.current
      // 토막 끝 — 장의 나머지를 읽지 않고 다음 토막으로
      if (seg?.end != null && a.currentTime >= seg.end && !endingRef.current) {
        endingRef.current = true
        finish()
        return
      }
      setTime(Math.max(0, a.currentTime - (seg?.start ?? 0)))
      countMinutes(a.currentTime)
    }
    const onDur = () => {
      // 소개가 나오는 동안엔 진행 막대를 움직이지 않는다 — 본문 길이는 본문을 틀 때 잰다
      if (phaseRef.current === 'lead') return
      const seg = segRef.current
      const whole = isFinite(a.duration) ? a.duration : 0
      setDur(seg ? Math.max(0, (seg.end ?? whole) - seg.start) : whole)
    }
    /** #t= 를 모르는 브라우저·서버가 만들어 주는 길에서도 토막 자리에서 시작하게 */
    const onMeta = () => {
      const seg = segRef.current
      if (seg && a.currentTime < seg.start - 1) a.currentTime = seg.start
      onDur()
    }
    const onPlay = () => setPlaying(true)
    const onPlaying = () => {
      setWaiting(false)
      errorsRef.current = 0
    }
    const onPause = () => setPlaying(false)
    const onWaiting = () => setWaiting(true)
    const onEnded = () => {
      if (phaseRef.current === 'lead') return latest.current.startBody(pickRef.current.track)
      if (endingRef.current) return
      endingRef.current = true
      finish()
    }
    const onError = () => {
      if (!a.src) return
      const track = pickRef.current.track
      // 소개 소리를 못 받았다 — 소개 없이 본문으로
      if (phaseRef.current === 'lead') return latest.current.startBody(track)
      // R2 파일이 사라졌으면(본문 수정으로 해시가 바뀜) 서버가 만들어 주는 길로 한 번 더
      if (!fellBackRef.current) {
        fellBackRef.current = true
        a.src = getTtsStreamUrl(track.book, track.chapter, VOICE)
        endingRef.current = false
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
    a.addEventListener('loadedmetadata', onMeta)
    a.addEventListener('play', onPlay)
    a.addEventListener('playing', onPlaying)
    a.addEventListener('pause', onPause)
    a.addEventListener('waiting', onWaiting)
    a.addEventListener('ended', onEnded)
    a.addEventListener('error', onError)
    return () => {
      a.removeEventListener('timeupdate', onTime)
      a.removeEventListener('durationchange', onDur)
      a.removeEventListener('loadedmetadata', onMeta)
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
        artwork: [{ src: new URL(posterOf(pick.track).img, location.origin).href, type: 'image/webp' }],
      })
      ms.setActionHandler('play', () => void audioRef.current?.play())
      ms.setActionHandler('pause', () => audioRef.current?.pause())
      ms.setActionHandler('nexttrack', () => latest.current.next())
    } catch {
      // 지원하지 않는 동작 이름 — 무시
    }
  }, [on, pick, channel])
  // 라디오를 떠나면 단추를 거둔다 — 남겨 두면 잠금화면의 '다음'이 이미 떠난 라디오를 다시 튼다
  useEffect(
    () => () => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
      const ms = navigator.mediaSession
      try {
        ms.metadata = null
        ms.setActionHandler('play', null)
        ms.setActionHandler('pause', null)
        ms.setActionHandler('nexttrack', null)
      } catch {
        // 지원하지 않는 동작 이름 — 무시
      }
    },
    [],
  )

  /** 지금 낭독 중인 절(없으면 null — 장 머리말을 읽는 첫 2~3초, 또는 타이밍이 아직 없음) */
  const verse = useMemo<RadioVerse | null>(() => {
    if (intro || !timings || verses.length === 0) return null
    // time 은 토막 기준 — 절은 실제 소리 시각으로 찾는다
    const at = time + (segmentOf(pick.track, timings)?.start ?? 0)
    let now: number | null = null
    for (const t of timings) {
      if (t.start <= at + 0.15) now = t.verse
      else break
    }
    if (now === null) return null
    // 토막 밖의 절(자리를 옮기는 사이 잠깐 스치는 앞 절)은 띄우지 않는다
    const range = pick.track.range
    if (range && (now < range[0] || now > range[1])) return null
    return verses.find((v) => v.verse === now) ?? null
  }, [timings, verses, time, pick, intro])

  return { channel, pick, on, playing, waiting, time, dur, verse, intro, hasTimings: !!timings, stopped, season, upNext, turnOn, toggle, next, browse, replay, pickChannel, joinChannel, pickScene, heardKeys, sleepLeft: sleep.sleepRemainingMs, sleepMinutes: sleep.sleepMinutes, setSleep }
}
