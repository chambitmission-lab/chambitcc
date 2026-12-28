// 성경 마을의 소리 — 바람과 물결, 그리고 예수님이 말씀하실 때의 고요.
// 바람과 물결은 Web Audio 로 잡음을 걸러 만들고(바람 = 띠 거른 잡음, 물결 = 낮은 잡음이 밀려왔다 빠지는 숨),
// 사람들 웅성임과 발소리는 녹음을 쓴다(assets/diorama/sounds/README.md). 녹음은 처음 쓸 때 받고, 못 받으면 없이 간다.
// 낭독은 여기서 틀지 않는다(useNarration.ts) — 말씀하실 때는 둘레 소리가 잦아들고, 예수님께 가까이 설수록 더 고요해진다.
// 소리는 첫 손짓 뒤에만 켜진다(브라우저 정책). three 를 끌어오지 않는다.

import crowdUrl from '../../../assets/diorama/sounds/crowd.mp3'
import stepsUrl from '../../../assets/diorama/sounds/steps.mp3'

/** steps.mp3 — 이 간격(초)으로 걸음이 놓여 있다 */
const STEP_SEC = 0.6
const STEP_N = 6
/** 웅성임을 끝에서 처음으로 잇는 길이(초) */
const CROWD_FADE = 2

export interface DioramaSound {
  /** 첫 손짓 뒤에 부른다 — 그때 소리 장치를 연다 */
  unlock: () => void
  setMuted: (m: boolean) => void
  /** 말씀하시는 중 */
  setSpeaking: (on: boolean) => void
  /** storm 거센 바람 / still 바람이 뚝 그친 고요 / undefined 여느 바람 */
  setWind: (w: 'storm' | 'still' | undefined) => void
  /** 둘러앉은 사람들의 웅성임 0~1 — 예수님이 말씀하시면 0(이야기의 crowdAt) */
  setCrowd: (v: number) => void
  /** 풀을 밟는 걸음 하나 — near 내게 가까운 정도 0~1 */
  step: (near: number) => void
  /** 듣는 자리 — near 예수님께 가까운 정도, shore 바닷가에 가까운 정도(0~1) */
  setPlace: (near: number, shore: number) => void
  /** 책장을 넘기는 동안 등 — 잠깐 다 줄인다 */
  setPaused: (on: boolean) => void
  /** 나무 인형이 톡 — 떡을 받았을 때 */
  knock: () => void
  dispose: () => void
}

type Ctor = typeof AudioContext

export function createDioramaSound(): DioramaSound {
  let ctx: AudioContext | null = null
  let timer = 0
  let muted = false
  let speaking = false
  let paused = false
  let wind: 'storm' | 'still' | undefined
  let near = 0
  let shore = 0.3
  let crowd = 0
  let crowdGain: GainNode | null = null
  let steps: AudioBuffer | null = null
  let stepI = 0
  let asked = false
  let nodes: {
    master: GainNode
    amb: GainNode
    windLo: GainNode
    windHi: GainNode
    windHiF: BiquadFilterNode
    gust: GainNode
    gustF: BiquadFilterNode
    rumble: GainNode
    sea: GainNode
    foam: GainNode
  } | null = null
  // 바람이 스스로 세졌다 약해지는 느린 숨 — 서로 어긋난 느린 물결 몇 개를 더한다
  const drift = (t: number, a: number, b: number, c: number) => (Math.sin(t * a) + Math.sin(t * b + 1.7) + Math.sin(t * c + 4.1)) / 3

  const build = (ac: AudioContext) => {
    const len = ac.sampleRate * 5
    const white = ac.createBuffer(1, len, ac.sampleRate)
    const brown = ac.createBuffer(1, len, ac.sampleRate)
    const w = white.getChannelData(0)
    const b = brown.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      const x = Math.random() * 2 - 1
      w[i] = x
      last = (last + 0.02 * x) / 1.02
      b[i] = last * 3.5
    }
    // 이음매가 튀지 않게 끝을 처음으로 스르르 잇는다
    const fade = Math.floor(ac.sampleRate * 0.25)
    for (let i = 0; i < fade; i++) {
      const k = i / fade
      w[len - fade + i] = w[len - fade + i] * (1 - k) + w[i] * k
      b[len - fade + i] = b[len - fade + i] * (1 - k) + b[i] * k
    }
    const src = (buf: AudioBuffer, rate = 1) => {
      const s = ac.createBufferSource()
      s.buffer = buf
      s.loop = true
      s.playbackRate.value = rate
      s.start(0, Math.random() * 4)
      return s
    }
    const filt = (type: BiquadFilterType, f: number, q = 0.7) => {
      const n = ac.createBiquadFilter()
      n.type = type
      n.frequency.value = f
      n.Q.value = q
      return n
    }
    const gain = (v = 0) => {
      const g = ac.createGain()
      g.gain.value = v
      return g
    }
    const master = gain(0)
    master.connect(ac.destination)
    const amb = gain(1)
    amb.connect(master)
    // 바람 — 낮은 몸통 + 높낮이가 떠도는 숨결
    const windLo = gain()
    src(white).connect(filt('bandpass', 300, 0.5)).connect(windLo).connect(amb)
    const windHi = gain()
    const windHiF = filt('bandpass', 800, 1.1)
    src(white, 0.9).connect(windHiF).connect(windHi).connect(amb)
    // 거센 바람 — 휘몰아치는 높은 소리와 낮은 울림
    const gust = gain()
    const gustF = filt('bandpass', 1300, 3.5)
    src(white, 1.1).connect(gustF).connect(gust).connect(amb)
    const rumble = gain()
    src(brown, 0.8).connect(filt('lowpass', 140)).connect(rumble).connect(amb)
    // 물결 — 낮게 밀려오는 몸통 + 부서지는 잔물결
    const sea = gain()
    src(brown).connect(filt('lowpass', 620)).connect(sea).connect(amb)
    const foam = gain()
    src(white, 0.8).connect(filt('highpass', 2600)).connect(foam).connect(amb)
    nodes = { master, amb, windLo, windHi, windHiF, gust, gustF, rumble, sea, foam }
  }

  const load = async (ac: AudioContext, url: string) => {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    return ac.decodeAudioData(await res.arrayBuffer())
  }
  /** 끝자락을 앞머리에 겹쳐 이음매 없이 도는 소리로 */
  const looped = (ac: AudioContext, b: AudioBuffer) => {
    const fade = Math.floor(b.sampleRate * CROWD_FADE)
    const len = b.length - fade
    const out = ac.createBuffer(b.numberOfChannels, len, b.sampleRate)
    for (let c = 0; c < b.numberOfChannels; c++) {
      const from = b.getChannelData(c)
      const to = out.getChannelData(c)
      to.set(from.subarray(0, len))
      for (let i = 0; i < fade; i++) {
        const k = (i / fade) * (Math.PI / 2)
        to[i] = from[i] * Math.sin(k) + from[len + i] * Math.cos(k)
      }
    }
    return out
  }
  /** 사람 소리 — 무리가 있는 이야기에서만 받는다 */
  const loadPeople = () => {
    if (asked || !ctx || !nodes || !crowd) return
    asked = true
    const ac = ctx
    const { master } = nodes
    load(ac, crowdUrl)
      .then(b => {
        if (ctx !== ac) return
        const s = ac.createBufferSource()
        s.buffer = looped(ac, b)
        s.loop = true
        crowdGain = ac.createGain()
        crowdGain.gain.value = 0
        s.connect(crowdGain).connect(master)
        s.start(0, Math.random() * 20)
      })
      .catch(() => {})
    load(ac, stepsUrl)
      .then(b => {
        steps = b
      })
      .catch(() => {})
  }

  const mix = () => {
    if (!ctx || !nodes) return
    const now = ctx.currentTime
    const t = now
    const to = (p: AudioParam, v: number, tc = 0.35) => p.setTargetAtTime(v, now, tc)
    const storm = wind === 'storm' ? 1 : 0
    const stillAir = wind === 'still'
    // 바람이 그치면 뚝(짧게), 다시 일 때는 천천히
    const tcWind = stillAir ? 0.18 : 0.6
    const breath = 0.6 + 0.4 * drift(t, 0.23, 0.37, 0.11)
    const base = stillAir ? 0.04 : 0.5 + storm * 0.9
    to(nodes.windLo.gain, 0.085 * base * breath, tcWind)
    to(nodes.windHi.gain, 0.03 * base * (0.55 + 0.45 * drift(t, 0.31, 0.19, 0.53)), tcWind)
    to(nodes.windHiF.frequency, 760 + 260 * drift(t, 0.17, 0.29, 0.07) + storm * 260, 0.8)
    to(nodes.gust.gain, storm * 0.05 * (0.5 + 0.5 * drift(t, 0.9, 0.57, 1.31)), tcWind)
    to(nodes.gustF.frequency, 1250 + 500 * drift(t, 0.7, 0.43, 1.1), 0.5)
    to(nodes.rumble.gain, storm * 0.3, tcWind)
    // 물결 — 7초쯤에 한 번 밀려왔다 빠진다. 바닷가에 가까울수록, 바람이 거셀수록 크다
    const swell = Math.pow(0.5 + 0.5 * Math.sin(t * (storm ? 1.5 : 0.9)), 1.6)
    const seaAmt = (0.25 + 0.75 * shore) * (1 + storm * 1.2) * (stillAir ? 0.6 : 1)
    to(nodes.sea.gain, 0.42 * seaAmt * (0.35 + 0.65 * swell), 0.5)
    to(nodes.foam.gain, 0.016 * seaAmt * Math.pow(0.5 + 0.5 * Math.sin(t * (storm ? 1.5 : 0.9) - 0.9), 3), 0.4)
    // 고요 — 말씀하실 때 둘레 소리가 잦아든다. 가까이 설수록 더 깊이
    loadPeople()
    // 낭독하는 동안에는 말씀 뒤로 물러난다. 예수님이 입을 여시면 금세 멎고, 다시 일 때는 천천히
    if (crowdGain) to(crowdGain.gain, crowd * (speaking ? 0.34 : 0.6) * (0.85 + 0.15 * drift(t, 0.21, 0.33, 0.13)), crowd < 0.05 ? 0.45 : 1.3)
    const hush = speaking ? 0.5 + 0.38 * near : 0
    to(nodes.amb.gain, 1 - hush, speaking ? 0.7 : 1.4)
    to(nodes.master.gain, muted || paused ? 0 : 0.9, 0.3)
  }

  const onVis = () => {
    if (!ctx) return
    if (document.hidden) void ctx.suspend()
    else if (!muted) void ctx.resume()
  }
  document.addEventListener('visibilitychange', onVis)

  return {
    unlock: () => {
      if (ctx || muted) {
        if (ctx && !muted && ctx.state === 'suspended' && !document.hidden) void ctx.resume()
        return
      }
      const AC: Ctor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext
      if (!AC) return
      try {
        ctx = new AC()
        build(ctx)
        mix()
        timer = window.setInterval(mix, 150)
      } catch {
        ctx = null
      }
    },
    setMuted: m => {
      muted = m
      mix()
      // 끈 동안에는 장치도 쉬게 한다
      if (ctx && m)
        window.setTimeout(() => {
          if (muted && ctx) void ctx.suspend()
        }, 900)
    },
    setSpeaking: on => {
      speaking = on
    },
    setWind: w => {
      wind = w
    },
    setCrowd: v => {
      crowd = v
    },
    step: n => {
      if (!ctx || !nodes || !steps || muted || paused || n <= 0 || ctx.state !== 'running') return
      const s = ctx.createBufferSource()
      s.buffer = steps
      // 같은 발소리가 되풀이되지 않게 차례로, 빠르기도 조금씩 다르게
      s.playbackRate.value = 0.92 + Math.random() * 0.16
      const g = ctx.createGain()
      g.gain.value = 0.4 * n * n * (speaking ? 0.6 : 1)
      s.connect(g).connect(nodes.master)
      s.start(0, stepI * STEP_SEC, STEP_SEC * 0.92)
      stepI = (stepI + 1) % STEP_N
    },
    setPlace: (n, s) => {
      near = n
      shore = s
    },
    setPaused: on => {
      paused = on
    },
    knock: () => {
      if (!ctx || !nodes || muted || ctx.state !== 'running') return
      const now = ctx.currentTime
      const o = ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.setValueAtTime(540, now)
      o.frequency.exponentialRampToValueAtTime(330, now + 0.07)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.exponentialRampToValueAtTime(0.22, now + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
      o.connect(g).connect(nodes.master)
      o.start(now)
      o.stop(now + 0.2)
    },
    dispose: () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVis)
      void ctx?.close()
      ctx = null
      nodes = null
      crowdGain = null
      steps = null
    },
  }
}
