import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ensureFontFamily } from '../../utils/deferredFonts'
import { RADIO_STATIONS, type RadioStation } from './bibleRadioSample'
import './bibleRadioPreview.css'

/**
 * /#/dev/bible-radio — 성경 라디오 1차 시안 (2026-12-21). ?v=a 갈색 다이얼 · b 그림 라디오 · c 예배당 방송
 * 기획 요지: "뭐 읽을지 고민하지 마세요, 그냥 틀기만 하세요" — 켜기 한 번, 다음 한 번.
 * 소리는 운영 R2 에 이미 있는 낭독(표본 6장)을 그대로 틀고, 본문은 절 타이밍에 맞춰 가사처럼 올라간다.
 * 넘김/끝까지 듣기에 따라 다음 곡 갈래가 바뀌는 것은 화면에서만 흉내 낸다(서버 기록 없음).
 */

const imgs = import.meta.glob('../Bible/Story/img/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const art = (name: string) => imgs['../Bible/Story/img/' + name + '.webp']

const CHANNELS = ['오늘의 추천', '성탄 이야기', '옛이야기', '시편', '바울의 길'] as const
type Channel = (typeof CHANNELS)[number]
const KIND_LABEL: Record<RadioStation['kind'], string> = { story: '옛이야기', psalm: '시편', gospel: '복음서', paul: '바울 이야기' }

const mmss = (s: number) => (isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00')

/* ── 라디오 엔진(시안용) ───────────────────────── */
function useRadio() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [channel, setChannel] = useState<Channel>('오늘의 추천')
  const [station, setStation] = useState<RadioStation>(RADIO_STATIONS[0])
  const [on, setOn] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [dur, setDur] = useState(0)
  const [why, setWhy] = useState('대림절이라 성탄 이야기부터 틀어 드려요')
  const startedAt = useRef(0)

  if (!audioRef.current && typeof Audio !== 'undefined') {
    audioRef.current = new Audio()
    audioRef.current.preload = 'none'
  }

  const tune = useCallback((s: RadioStation, autoplay: boolean) => {
    const a = audioRef.current!
    setStation(s)
    setTime(0)
    setDur(0)
    a.src = s.url
    startedAt.current = Date.now()
    if (autoplay) void a.play().catch(() => setPlaying(false))
  }, [])

  // 다음 — 금방 넘기면 다른 갈래로, 오래 들었으면 같은 갈래를 한 번 더(시안: 화면에서만)
  const next = useCallback((ended = false) => {
    const a = audioRef.current!
    const heard = a.currentTime
    const pool = channel === '오늘의 추천' ? RADIO_STATIONS : RADIO_STATIONS.filter((s) => s.channel === channel)
    const others = pool.filter((s) => s.id !== station.id)
    let pick: RadioStation
    if (channel !== '오늘의 추천') {
      const i = pool.findIndex((s) => s.id === station.id)
      pick = pool[(i + 1) % pool.length]
      setWhy(pool.length > 1 ? channel + ' 채널을 이어서 들려드려요' : '이 채널은 한 곡이라 처음부터 다시 들려드려요')
    } else if (!ended && heard < 30) {
      const diff = others.filter((s) => s.kind !== station.kind)
      pick = diff[Math.floor(Math.random() * diff.length)]
      setWhy(KIND_LABEL[station.kind] + ' 쪽을 금방 넘기셔서 ' + KIND_LABEL[pick.kind] + ' 쪽을 틀었어요')
    } else {
      const same = others.filter((s) => s.kind === station.kind)
      pick = same.length ? same[0] : others[Math.floor(Math.random() * others.length)]
      setWhy(same.length ? KIND_LABEL[station.kind] + ' 쪽을 오래 들으셔서 하나 더 틀었어요' : '가끔은 다른 갈래도 들려드려요')
    }
    tune(pick, true)
  }, [channel, station, tune])

  const turnOn = useCallback(() => {
    setOn(true)
    tune(station, true)
  }, [station, tune])

  const toggle = useCallback(() => {
    const a = audioRef.current!
    if (!on) return turnOn()
    if (a.paused) void a.play()
    else a.pause()
  }, [on, turnOn])

  const pickChannel = useCallback((c: Channel) => {
    setChannel(c)
    const pool = c === '오늘의 추천' ? RADIO_STATIONS : RADIO_STATIONS.filter((s) => s.channel === c)
    setWhy(c === '오늘의 추천' ? '듣는 대로 맞춰서 골라 드려요' : c + ' 채널로 돌렸어요')
    setOn(true)
    tune(pool[0], true)
  }, [tune])

  const nextRef = useRef(next)
  nextRef.current = next
  useEffect(() => {
    const a = audioRef.current!
    const onTime = () => setTime(a.currentTime)
    const onDur = () => setDur(a.duration || 0)
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onEnd = () => nextRef.current(true)
    a.addEventListener('timeupdate', onTime)
    a.addEventListener('durationchange', onDur)
    a.addEventListener('play', onPlay)
    a.addEventListener('pause', onPause)
    a.addEventListener('ended', onEnd)
    return () => {
      a.pause()
      a.removeAttribute('src')
      a.removeEventListener('timeupdate', onTime)
      a.removeEventListener('durationchange', onDur)
      a.removeEventListener('play', onPlay)
      a.removeEventListener('pause', onPause)
      a.removeEventListener('ended', onEnd)
    }
  }, [])

  // 잠금화면·차량 화면 조작(재생·다음)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !on) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title: station.title,
      artist: station.ref,
      album: '참빛 성경 라디오 · ' + channel,
      artwork: [{ src: art(station.img), sizes: '1200x675', type: 'image/webp' }],
    })
    navigator.mediaSession.setActionHandler('nexttrack', () => nextRef.current())
    navigator.mediaSession.setActionHandler('play', () => void audioRef.current?.play())
    navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause())
  }, [station, channel, on])

  const active = useMemo(() => {
    let idx = -1
    for (let i = 0; i < station.verses.length; i++) {
      const s = station.verses[i].s
      if (s != null && s <= time + 0.15) idx = i
      else break
    }
    return idx
  }, [station, time])

  return { channel, station, on, playing, time, dur, why, active, next: () => next(), toggle, turnOn, pickChannel }
}
type Radio = ReturnType<typeof useRadio>

/* ── 가사처럼 올라가는 본문 ───────────────────── */
function Lyrics({ r, anchor = 0.42, className = '' }: { r: Radio; anchor?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [y, setY] = useState(0)
  const idx = Math.max(r.active, 0)
  useLayoutEffect(() => {
    const el = box.current
    const line = el?.querySelector<HTMLElement>('[data-i="' + idx + '"]')
    if (!el || !line) return
    setY(el.clientHeight * anchor - line.offsetTop - line.offsetHeight / 2)
  }, [idx, r.station.id, anchor])
  return (
    <div className={'brd-lyrics ' + className} ref={box} aria-live="off">
      <div className="brd-lyrics-roll" key={r.station.id} style={{ transform: 'translateY(' + y + 'px)' }}>
        {r.station.verses.map((v, i) => (
          <p key={v.n} data-i={i} className={i === r.active ? 'is-now' : i < r.active ? 'is-past' : ''}>
            <sup>{v.n}</sup>
            {v.t}
          </p>
        ))}
      </div>
    </div>
  )
}

const PlayIcon = ({ playing }: { playing: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
  </svg>
)
const NextIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 5v14l9-7zM16 5h3v14h-3z" />
  </svg>
)

function Channels({ r }: { r: Radio }) {
  return (
    <div className="brd-channels" role="tablist" aria-label="채널">
      {CHANNELS.map((c) => (
        <button key={c} role="tab" aria-selected={r.channel === c} className={r.channel === c ? 'is-on' : ''} onClick={() => r.pickChannel(c)}>
          {c}
        </button>
      ))}
    </div>
  )
}

function Progress({ r }: { r: Radio }) {
  const p = r.dur ? Math.min(1, r.time / r.dur) : 0
  return (
    <div className="brd-progress">
      <span>{mmss(r.time)}</span>
      <i><b style={{ transform: 'scaleX(' + p + ')' }} /></i>
      <span>{mmss(r.dur)}</span>
    </div>
  )
}

/* ── A. 갈색 다이얼 ─────────────────────────────
 * 성경 66권이 곧 주파수 눈금. 바늘이 지금 들리는 책 위로 미끄러진다. 그림 없이 글자·선·색(닳은 성경책 갈색+금박)만. */
const BAND = [
  { at: 1, label: '창세기' }, { at: 19, label: '시편' }, { at: 40, label: '마태복음' }, { at: 66, label: '계시록' },
]
const pos = (book: number) => ((book - 1) / 65) * 100

function DialRadio({ r }: { r: Radio }) {
  return (
    <div className={'brd-a' + (r.on ? ' is-on' : '')}>
      <header className="brd-a-top">
        <span className="brd-a-brand">참빛 성경 라디오</span>
        <span className="brd-a-lamp">{r.on ? (r.playing ? '들려드리는 중' : '잠시 멈춤') : '꺼짐'}</span>
      </header>

      <div className="brd-a-now" key={r.station.id}>
        <em>{r.station.channel}</em>
        <h1>{r.station.title}</h1>
        <p>{r.station.ref}</p>
      </div>

      <div className="brd-a-dial" aria-hidden="true">
        <div className="brd-a-ticks">
          {Array.from({ length: 66 }, (_, i) => (
            <i key={i} className={BAND.some((b) => b.at === i + 1) ? 'is-major' : ''} style={{ left: pos(i + 1) + '%' }} />
          ))}
        </div>
        <div className="brd-a-labels">
          {BAND.map((b) => (
            <span key={b.at} style={{ left: pos(b.at) + '%' }}>{b.label}</span>
          ))}
        </div>
        <div className="brd-a-needle" style={{ left: pos(r.station.book) + '%' }}><b>{r.station.bookName}</b></div>
      </div>

      {r.on ? (
        <>
          <Lyrics r={r} className="brd-a-lyrics" />
          <p className="brd-why">{r.why}</p>
          <Progress r={r} />
          <div className="brd-a-keys">
            <button className="brd-key brd-key-play" onClick={r.toggle} aria-label={r.playing ? '멈춤' : '재생'}><PlayIcon playing={r.playing} /></button>
            <button className="brd-key brd-key-next" onClick={r.next}><NextIcon /><span>다음</span></button>
          </div>
          <Channels r={r} />
        </>
      ) : (
        <div className="brd-a-off">
          <p>뭐 읽을지 고민하지 마세요.<br />그냥 틀기만 하세요.</p>
          <button className="brd-on-btn" onClick={r.turnOn}><PlayIcon playing={false} /><span>라디오 켜기</span></button>
        </div>
      )}
    </div>
  )
}

/* ── B. 그림 라디오 ─────────────────────────────
 * '처음 만나는 성경' 삽화가 화면 가득 천천히 움직이고, 본문이 그 위로 가사처럼 올라간다. 다음을 누르면 그림이 넘어간다. */
function PictureRadio({ r }: { r: Radio }) {
  return (
    <div className={'brd-b' + (r.on ? ' is-on' : '')}>
      <div className="brd-b-art" key={r.station.id}>
        <img src={art(r.station.img)} alt="" />
      </div>
      <div className="brd-b-shade" />
      <header className="brd-b-top">
        <span>참빛 성경 라디오</span>
        <b>{r.channel}</b>
      </header>
      <div className="brd-b-body">
        <div className="brd-b-now" key={r.station.id}>
          <h1>{r.station.title}</h1>
          <p>{r.station.ref}</p>
        </div>
        {r.on ? (
          <>
            <Lyrics r={r} className="brd-b-lyrics" anchor={0.5} />
            <p className="brd-why">{r.why}</p>
            <Progress r={r} />
            <div className="brd-b-keys">
              <button className="brd-key brd-key-play" onClick={r.toggle} aria-label={r.playing ? '멈춤' : '재생'}><PlayIcon playing={r.playing} /></button>
              <button className="brd-key brd-key-next" onClick={r.next}><NextIcon /><span>다음</span></button>
            </div>
            <Channels r={r} />
          </>
        ) : (
          <div className="brd-b-off">
            <p>고르지 않아도 됩니다.<br />켜면 들려드려요.</p>
            <button className="brd-on-btn" onClick={r.turnOn}><PlayIcon playing={false} /><span>라디오 켜기</span></button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ── C. 예배당 방송 ─────────────────────────────
 * 참빛교회 겨울 밤 사진이 방송국. 켜면 사진이 밝아지고, 본문은 지금 한 절만 아주 크게 — 운전 중에도 한눈에. 단추는 둘뿐, 크게. */
function ChapelRadio({ r }: { r: Radio }) {
  const v = r.station.verses[Math.max(r.active, 0)]
  const ci = CHANNELS.indexOf(r.channel)
  return (
    <div className={'brd-c' + (r.on ? ' is-on' : '')}>
      <div className="brd-c-photo">
        <img src="/images/visit/scene-winter-night-m.webp" alt="눈 내린 밤의 참빛교회" />
        <span className="brd-c-air"><i />{r.on ? '참빛교회에서 들려드립니다' : '방송 준비됨'}</span>
      </div>
      <div className="brd-c-body">
        <div className="brd-c-dialrow">
          <button onClick={() => r.pickChannel(CHANNELS[(ci + CHANNELS.length - 1) % CHANNELS.length])} aria-label="이전 채널">‹</button>
          <div key={r.channel}><em>채널</em><b>{r.channel}</b></div>
          <button onClick={() => r.pickChannel(CHANNELS[(ci + 1) % CHANNELS.length])} aria-label="다음 채널">›</button>
        </div>
        {r.on ? (
          <>
            <div className="brd-c-ref" key={r.station.id}>{r.station.ref} · {r.station.title}</div>
            <div className="brd-c-verse" key={r.station.id + v.n}>
              <p><sup>{v.n}</sup>{v.t}</p>
            </div>
            <p className="brd-why">{r.why}</p>
            <div className="brd-c-keys">
              <button className="brd-c-key" onClick={r.toggle}><PlayIcon playing={r.playing} /><span>{r.playing ? '멈춤' : '듣기'}</span></button>
              <button className="brd-c-key brd-c-key-next" onClick={r.next}><NextIcon /><span>다음</span></button>
            </div>
          </>
        ) : (
          <div className="brd-c-off">
            <p>뭐 읽을지 고민하지 마세요.</p>
            <button className="brd-c-switch" onClick={r.turnOn}><b>ON</b><span>누르면 바로 들려드려요</span></button>
          </div>
        )}
      </div>
    </div>
  )
}

const VARIANTS = [
  { v: 'a', name: 'A 갈색 다이얼' },
  { v: 'b', name: 'B 그림 라디오' },
  { v: 'c', name: 'C 예배당 방송' },
]

export default function BibleRadioPreview() {
  const [sp, setSp] = useSearchParams()
  const v = sp.get('v') || 'a'
  useEffect(() => {
    void ensureFontFamily('gowunBatang')
  }, [])
  return (
    <div className="brd-stage">
      <nav className="brd-switch" aria-label="시안 고르기">
        {VARIANTS.map((x) => (
          <button key={x.v} className={v === x.v ? 'is-on' : ''} onClick={() => setSp({ v: x.v })}>{x.name}</button>
        ))}
      </nav>
      <div className="brd-phone" key={v}>
        <Variant v={v} />
      </div>
    </div>
  )
}

// 시안을 바꾸면 통째로 다시 만들어 소리도 끊는다
function Variant({ v }: { v: string }) {
  const r = useRadio()
  if (v === 'b') return <PictureRadio r={r} />
  if (v === 'c') return <ChapelRadio r={r} />
  return <DialRadio r={r} />
}
