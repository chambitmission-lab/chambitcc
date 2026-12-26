import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ensureFontFamily } from '../../utils/deferredFonts'
import { CHANNEL_NAMES, RADIO_SERIES, type ChannelId, type RadioTrack } from '../Bible/Radio/catalog'
import { POSTER_COLORS, colorAfter, posterOf } from '../Bible/Radio/posters'
import RadioHomeBanner from '../Home/components/RadioHomeBanner'
import './radioHomePreview.css'

/**
 * /#/dev/radio-home — 홈 기도 목록의 성경 라디오 카드 개편 시안 (2026-12-26).
 *   ?v=a 오늘의 예고편 · b 이야기 고르기 · c 홈에서 바로 듣기 · 없으면 지금 배너와 나란히
 * 그림·한 줄·바탕색은 라디오 화면(posters.ts)의 것 그대로. C 의 재생은 흉내(소리 없음)다.
 */

const tone = (color: number) => ({ '--bg': POSTER_COLORS[color].bg, '--ink': POSTER_COLORS[color].ink }) as CSSProperties
const firstOf = (c: ChannelId): RadioTrack => RADIO_SERIES.find((s) => s.channel === c)!.tracks[0]
const byKey = (key: string): RadioTrack => RADIO_SERIES.flatMap((s) => s.tracks).find((t) => t.key === key) ?? firstOf('advent')

const Play = ({ pause = false }: { pause?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={pause ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z'} /></svg>
)
const Close = () => (
  <button type="button" className="rhp-x" aria-label="라디오 안내 닫기">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
  </button>
)
const Hook = ({ track }: { track: RadioTrack }) => <>{posterOf(track).hook.map((l, i) => <span key={i}>{l} </span>)}</>
// 시안에서 연 것은 쓰임새로 세지 않는다
const useOpen = () => {
  const navigate = useNavigate()
  return () => navigate('/bible/radio', { state: { from: 'admin' } })
}

/* A. 오늘의 예고편 — 라디오 첫 화면의 포스터를 홈에 그대로 건다. 누를 곳은 큰 단추 하나 */
function Poster({ track }: { track: RadioTrack }) {
  const p = posterOf(track)
  const open = useOpen()
  return (
    <section className="rhp-a" style={tone(p.color)} aria-label="성경 라디오">
      <div className="rhp-a-art"><img src={p.img} alt="" style={{ objectPosition: p.x + '% 50%' }} /></div>
      <Close />
      <div className="rhp-a-body">
        <h2><Hook track={track} /></h2>
        <p>성경 라디오<span>{track.ref}</span></p>
        <button type="button" className="rhp-a-play" onClick={open}><Play />무슨 일인지 들어보기</button>
      </div>
    </section>
  )
}

/* B. 이야기 고르기 — 채널마다 작은 포스터 한 장, 옆으로 넘겨 끌리는 것을 누른다 */
const SHELF: ChannelId[] = ['advent', 'night', 'tour', 'peter', 'parable']
const SHELF_CARDS = SHELF.reduce<{ c: ChannelId; track: RadioTrack; color: number }[]>((out, c) => {
  const track = firstOf(c)
  return [...out, { c, track, color: colorAfter(posterOf(track).color, out.length ? out[out.length - 1].color : null) }]
}, [])
function Shelf() {
  const open = useOpen()
  return (
    <section className="rhp-b" aria-label="성경 라디오">
      <div className="rhp-b-head"><h2>어떤 이야기를 들어볼까요?</h2><button type="button" onClick={open}>모두 보기</button></div>
      <div className="rhp-b-row">
        {SHELF_CARDS.map(({ c, track, color }) => {
          const p = posterOf(track)
          return (
            <button key={c} type="button" className="rhp-b-card" style={tone(color)} onClick={open}>
              <span className="rhp-b-art"><img src={p.img} alt="" loading="lazy" style={{ objectPosition: p.x + '% 50%' }} /><i><Play /></i></span>
              <b><Hook track={track} /></b>
              <em>{CHANNEL_NAMES[c]}</em>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/* C. 홈에서 바로 듣기 — 화면을 옮기지 않는다. 누르면 카드가 제 색으로 물들고 듣는 말이 크게 뜬다 */
const LINE_SEC = 4
function Inline({ track }: { track: RadioTrack }) {
  const p = posterOf(track)
  const open = useOpen()
  const lines = track.lead.split(/(?<=\.)\s+/).filter(Boolean)
  const total = Math.max(1, lines.length) * LINE_SEC
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [sec, setSec] = useState(0)
  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => setSec((s) => (s + 0.25) % total), 250)
    return () => window.clearInterval(id)
  }, [playing, total])
  return (
    <section className={'rhp-c' + (started ? ' is-on' : '')} style={tone(p.color)} aria-label="성경 라디오">
      <div className="rhp-c-main">
        <img src={p.img} alt="" style={{ objectPosition: p.x + '% 50%' }} />
        <div className="rhp-c-text">
          <p>{started ? track.title : '성경 라디오'}</p>
          <h2><Hook track={track} /></h2>
        </div>
        <button type="button" className="rhp-c-play" aria-label={playing ? '멈춤' : '듣기'} onClick={() => { setStarted(true); setPlaying(!playing) }}><Play pause={playing} /></button>
      </div>
      {started && (
        <div className="rhp-c-now">
          <p key={Math.floor(sec / LINE_SEC)}>{lines[Math.floor(sec / LINE_SEC)] ?? track.title}</p>
          <i aria-hidden="true"><b style={{ transform: `scaleX(${sec / total})` }} /></i>
          <div><span>{track.ref}</span><button type="button" onClick={open}>크게 보기</button></div>
        </div>
      )}
    </section>
  )
}

/** 홈에서 앞뒤에 놓이는 흰 카드 자리 — 카드가 얼마나 눈에 띄는지 보려고 둔다 */
const Around = ({ children }: { children: ReactNode }) => (
  <div className="rhp-home">
    <div className="rhp-ghost"><i /><i /><i /></div>
    {children}
    <div className="rhp-ghost"><i /><i /><i /></div>
    <div className="rhp-ghost"><i /><i /><i /></div>
  </div>
)

const SCENES = [
  { key: '42_2_8', name: '목자들' },
  { key: '40_2_1', name: '동방 박사' },
  { key: '40_14_13', name: '오병이어' },
  { key: '42_15_11', name: '돌아온 아들' },
]

export default function RadioHomePreview() {
  const [sp] = useSearchParams()
  const only = sp.get('v')
  const [scene, setScene] = useState(SCENES[0].key)
  const track = byKey(scene)
  useEffect(() => {
    void ensureFontFamily('blackHanSans')
  }, [])
  const columns: { v: string; name: string; note: string; body: ReactNode }[] = [
    { v: 'now', name: '지금', note: '작은 사진과 안내 문구', body: <div inert><RadioHomeBanner /></div> },
    { v: 'a', name: 'A. 오늘의 예고편', note: '그림과 궁금한 한 줄, 큰 단추 하나', body: <Poster track={track} /> },
    { v: 'b', name: 'B. 이야기 고르기', note: '옆으로 넘겨 끌리는 이야기를 누른다', body: <Shelf /> },
    { v: 'c', name: 'C. 홈에서 바로 듣기', note: '재생 단추를 눌러 보세요(시안이라 소리는 없음)', body: <Inline key={scene} track={track} /> },
  ]
  return (
    <div className="rhp">
      <div className="rhp-scenes" role="group" aria-label="장면 바꿔 보기">
        <span>A·C 장면 바꿔 보기</span>
        {SCENES.map((s) => <button key={s.key} type="button" aria-pressed={scene === s.key} onClick={() => setScene(s.key)}>{s.name}</button>)}
      </div>
      <div className="rhp-cols">
        {columns.filter((c) => !only || c.v === only).map((c) => (
          <div key={c.v} className="rhp-col">
            <h1>{c.name}</h1>
            <p className="rhp-note">{c.note}</p>
            <Around>{c.body}</Around>
          </div>
        ))}
      </div>
    </div>
  )
}
