import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ensureFontFamily } from '../../utils/deferredFonts'
import { SHOW_STORIES as S, type ShowStory } from './bibleRadioShowSample'
import './bibleRadioShowPreview.css'

/**
 * /#/dev/bible-radio-show — 성경 라디오 전면 개편 시안(2026-12-24). 네 시안을 나란히, ?v=a|b|c|d 는 하나만 크게.
 * a 한 줄 예고편 · b 따라온 양 · c 맞혀 보며 듣기 · d 불 켜지는 창
 * 소개 한마디와 본문 낭독은 운영 소리를 그대로 튼다(표본 6편). 서버로 보내는 것은 없다.
 */
const imgs = import.meta.glob('../Bible/Story/img/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const art = (name: string) => imgs['../Bible/Story/img/' + name + '.webp']
const minutes = (s: ShowStory) => Math.max(1, Math.round((s.end - s.start) / 60)) + '분'
const vars = (o: Record<string, string | number>) => o as CSSProperties
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 네 시안이 한 화면에 있어도 소리는 하나만 */
let speaking: HTMLAudioElement | null = null

/* ── 재생 엔진(시안용): 소개 한마디 → 본문 토막 ── */
function useShow(holdMs: number | null) {
  const ref = useRef<HTMLAudioElement | null>(null)
  if (!ref.current && typeof Audio !== 'undefined') {
    ref.current = new Audio()
    ref.current.preload = 'none'
  }
  const [i, setI] = useState(0)
  const [on, setOn] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [body, setBody] = useState(false)
  const [t, setT] = useState(0)
  const [ended, setEnded] = useState(false)
  const [done, setDone] = useState<string[]>([])
  const now = useRef({ i: 0, body: false, ended: false })
  const timer = useRef(0)

  const play = useCallback(() => {
    const a = ref.current!
    if (speaking && speaking !== a) speaking.pause()
    speaking = a
    void a.play().catch(() => setPlaying(false))
  }, [])

  const startBody = useCallback(() => {
    const a = ref.current!
    const s = S[now.current.i]
    now.current.body = true
    setBody(true)
    setT(s.start)
    a.src = s.url + '#t=' + s.start
    a.addEventListener('loadedmetadata', () => {
      if (Math.abs(a.currentTime - s.start) > 1) a.currentTime = s.start
    }, { once: true })
    play()
  }, [play])

  const go = useCallback((n: number, sound = true) => {
    const a = ref.current!
    window.clearTimeout(timer.current)
    const next = (n + S.length) % S.length
    now.current = { i: next, body: false, ended: false }
    setI(next)
    setBody(false)
    setEnded(false)
    setT(S[next].start)
    if (!sound) return a.pause()
    setOn(true)
    a.src = S[next].lead
    play()
  }, [play])

  const finish = useCallback(() => {
    if (now.current.ended) return
    now.current.ended = true
    const s = S[now.current.i]
    ref.current!.pause()
    setT(s.end)
    setEnded(true)
    setDone((d) => (d.includes(s.id) ? d : [...d, s.id]))
    if (holdMs !== null) timer.current = window.setTimeout(() => go(now.current.i + 1), holdMs)
  }, [go, holdMs])

  useEffect(() => {
    const a = ref.current!
    const onTime = () => {
      if (!now.current.body || now.current.ended) return
      const s = S[now.current.i]
      if (a.currentTime < s.start - 1) return
      setT(a.currentTime)
      if (a.currentTime >= s.end) finish()
    }
    const onEnd = () => (now.current.body ? finish() : startBody())
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    a.addEventListener('timeupdate', onTime)
    a.addEventListener('ended', onEnd)
    a.addEventListener('play', onPlay)
    a.addEventListener('pause', onPause)
    return () => {
      window.clearTimeout(timer.current)
      a.pause()
      a.removeEventListener('timeupdate', onTime)
      a.removeEventListener('ended', onEnd)
      a.removeEventListener('play', onPlay)
      a.removeEventListener('pause', onPause)
    }
  }, [finish, startBody])

  const s = S[i]
  const verse = body ? [...s.verses].reverse().find((v) => v.s <= t + 0.2) ?? s.verses[0] : null

  return {
    i, s, on, playing, body, verse, ended, done, go,
    p: body ? Math.min(1, Math.max(0, (t - s.start) / (s.end - s.start))) : 0,
    toggle: () => {
      if (!on || ended) return go(i)
      if (ref.current!.paused) play()
      else ref.current!.pause()
    },
    next: () => go(i + 1),
    /** 시안 확인용 — 다음 절로 건너뛴다 */
    hop: () => {
      if (!on || ended) return go(ended ? i + 1 : i)
      if (!now.current.body) return startBody()
      const v = s.verses.find((x) => x.s > ref.current!.currentTime + 0.3)
      if (!v) return finish()
      ref.current!.currentTime = v.s
      setT(v.s)
      play()
    },
  }
}
type Show = ReturnType<typeof useShow>

/* ── 공용 조각 ── */
const Icon = ({ d }: { d: 'play' | 'pause' | 'next' | 'back' }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={'rs-i is-' + d}>
    <path d={{ play: 'M8 5v14l11-7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z', next: 'M5 5v14l9-7zM16 5h3v14h-3z', back: 'M15 5l-7 7 7 7' }[d]} />
  </svg>
)

function Top({ r }: { r: Show }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="rs-top">
        <button type="button" aria-label="성경으로 돌아가기"><Icon d="back" /></button>
        <button type="button" className="rs-pick" aria-expanded={open} onClick={() => setOpen(!open)}>이야기 고르기</button>
        <button type="button">의견 보내기</button>
      </div>
      {open && (
        <div className="rs-sheet" role="dialog" aria-label="이야기 고르기">
          {S.map((x, n) => (
            <button type="button" key={x.id} className={n === r.i ? 'is-now' : ''} onClick={() => { setOpen(false); r.go(n) }}>
              <img src={art(x.img)} alt="" />
              <span><b>{x.title}</b>{x.ref}</span>
            </button>
          ))}
          <button type="button" className="rs-sheet-x" onClick={() => setOpen(false)}>닫기</button>
        </div>
      )}
    </>
  )
}

const size = (t: string) => (t.length <= 44 ? 'is-l' : t.length <= 84 ? 'is-m' : 'is-s')
function Verse({ r, mark }: { r: Show; mark?: string }) {
  const v = r.verse
  if (!v) return <p className="rs-verse is-l">{r.s.title}</p>
  const at = mark ? v.t.indexOf(mark) : -1
  return (
    <p className={'rs-verse ' + size(v.t)} key={v.n}>
      <sup>{v.n}</sup>
      {at < 0 ? v.t : <>{v.t.slice(0, at)}<mark>{mark}</mark>{v.t.slice(at + mark!.length)}</>}
    </p>
  )
}

const Keys = ({ r, next = '다음 이야기' }: { r: Show; next?: string }) => (
  <div className="rs-keys">
    <button type="button" className="rs-main" onClick={r.toggle}><Icon d={r.playing ? 'pause' : 'play'} />{r.playing ? '멈춤' : '듣기'}</button>
    <button type="button" onClick={r.next}><Icon d="next" />{next}</button>
  </div>
)

/* ── A 한 줄 예고편 ── */
function Trailer({ r }: { r: Show }) {
  const feed = useRef<HTMLDivElement>(null)
  const wait = useRef(0)
  useLayoutEffect(() => {
    const el = feed.current!
    const top = r.i * el.clientHeight
    if (Math.abs(el.scrollTop - top) > 4) el.scrollTo({ top, behavior: calm() ? 'auto' : 'smooth' })
  }, [r.i])
  useEffect(() => () => window.clearTimeout(wait.current), [])
  const onScroll = () => {
    window.clearTimeout(wait.current)
    wait.current = window.setTimeout(() => {
      const el = feed.current
      if (!el) return
      const n = Math.round(el.scrollTop / el.clientHeight)
      if (n !== r.i) r.go(n, r.on)
    }, 160)
  }
  const nx = S[(r.i + 1) % S.length]
  return (
    <div className="rs-a" style={vars({ '--c': r.s.color, '--k': r.s.ink })}>
      <Top r={r} />
      <div className="rs-a-feed" ref={feed} onScroll={onScroll}>
        {S.map((s, n) => {
          const live = n === r.i && r.on
          return (
            <section key={s.id} className={live ? 'is-live' : ''} style={vars({ '--c': s.color, '--k': s.ink })}>
              <img src={art(s.img)} alt="" style={{ objectPosition: s.focus + '% 50%' }} />
              <div className="rs-a-text">
                <h2>{s.hook.map((h) => <span key={h}>{h}</span>)}</h2>
                {live ? <Verse r={r} /> : <p className="rs-a-ref">{s.ref}, {minutes(s)}</p>}
              </div>
              <button type="button" className="rs-a-play" onClick={() => (n === r.i ? r.toggle() : r.go(n))}>
                <Icon d={live && r.playing ? 'pause' : 'play'} />{live ? (r.playing ? '멈춤' : '이어 듣기') : '무슨 일인지 들어보기'}
                {live && <i style={{ transform: 'scaleX(' + r.p + ')' }} />}
              </button>
            </section>
          )
        })}
      </div>
      <button type="button" className="rs-a-next" style={vars({ '--c': nx.color, '--k': nx.ink })} onClick={() => r.go(r.i + 1, r.on)}>
        <span>다음</span><b>{nx.hook.join(' ')}</b>
      </button>
    </div>
  )
}

/* ── B 따라온 양 ── */
function Sheep({ r }: { r: Show }) {
  const s = r.s
  const heard = r.verse ? s.verses.filter((v) => v.n <= r.verse!.n && s.says[v.n]).pop() : undefined
  const line = r.ended ? '다음엔 또 어디로 가 볼까요?' : heard ? s.says[heard.n] : '쉿, 이제 시작해요.'
  return (
    <div className="rs-b">
      <Top r={r} />
      {r.on ? (
        <>
          <div className="rs-b-art"><img src={art(s.img)} alt={s.title} style={{ objectPosition: s.sq + '% 50%' }} /></div>
          <div className="rs-b-slot"><p className="rs-b-say" key={line} style={vars({ '--x': s.sheep + '%' })}>{line}</p></div>
          <div className="rs-b-body">
            <h2>{s.title}<span>{s.ref}</span></h2>
            <Verse r={r} />
          </div>
          <div className="rs-bar"><i style={{ transform: 'scaleX(' + r.p + ')' }} /></div>
          <Keys r={r} />
        </>
      ) : (
        <div className="rs-b-off">
          <h2>성경 이야기마다<br />양 한 마리가<br />따라왔습니다</h2>
          <button type="button" onClick={() => r.go(r.i)} aria-label="양과 함께 듣기">
            <span className="rs-b-face" style={{ backgroundImage: 'url(' + art('paul-europe') + ')' }} />
            <b>같이 들어요</b>
          </button>
          <p>누르면 바로 시작해요</p>
        </div>
      )}
    </div>
  )
}

/* ── C 맞혀 보며 듣기 ── */
function Quiz({ r }: { r: Show }) {
  const [picked, setPicked] = useState<Record<string, number>>({})
  const [right, setRight] = useState<string[]>([])
  const s = r.s
  const mine = picked[s.id]
  const started = r.on && (r.playing || r.body || mine !== undefined)
  const at = s.verses.find((v) => v.n === s.quiz.verse)!
  const open = !!r.verse && r.verse.n >= s.quiz.verse
  const ok = mine === s.quiz.a
  useEffect(() => {
    if (open && ok) setRight((x) => (x.includes(s.id) ? x : [...x, s.id]))
  }, [open, ok, s.id])
  const choose = (n: number) => { setPicked((x) => ({ ...x, [s.id]: n })); r.go(r.i) }
  const ask = () => { const n = (r.i + 1) % S.length; setPicked((x) => { const y = { ...x }; delete y[S[n].id]; return y }); r.go(n, false) }
  return (
    <div className="rs-c">
      <Top r={r} />
      <div className="rs-c-art"><img src={art(s.img)} alt="" /></div>
      <div className="rs-c-score" aria-label={'맞힌 이야기 ' + right.length + '개'}>
        <span>맞힌 이야기 <b>{right.length}</b></span>
        {S.map((x) => <i key={x.id} className={right.includes(x.id) ? 'is-on' : ''} />)}
      </div>
      {!started ? (
        <div className="rs-c-ask">
          <h2>{s.quiz.q}</h2>
          <div>{s.quiz.opts.map((o, n) => <button type="button" key={o} onClick={() => choose(n)}>{o}</button>)}</div>
          <p>고르면 이야기가 시작돼요. 답은 듣다 보면 나와요.</p>
          <button type="button" className="rs-c-just" onClick={() => choose(-1)}>그냥 들을래요</button>
        </div>
      ) : (
        <>
          <div className={'rs-c-card' + (open ? ' is-open' : '')} key={open ? 'o' : 'q'} role="status">
            {open ? <><b>{mine === -1 ? '답이 나왔어요' : ok ? '맞았어요!' : '아, 이거였네요'}</b><span>{s.quiz.opts[s.quiz.a]}</span></>
              : <><b>{s.quiz.q}</b><span>{mine === undefined || mine < 0 ? '들으면서 찾아보세요' : '내 답: ' + s.quiz.opts[mine]}</span></>}
          </div>
          <Verse r={r} mark={s.quiz.mark} />
          <div className="rs-c-line">
            <div className="rs-bar"><i style={{ transform: 'scaleX(' + r.p + ')' }} /></div>
            <em className={open ? 'is-open' : ''} style={{ left: ((at.s - s.start) / (s.end - s.start)) * 100 + '%' }}>답</em>
          </div>
          <div className="rs-keys">
            <button type="button" className="rs-main" onClick={r.toggle}><Icon d={r.playing ? 'pause' : 'play'} />{r.playing ? '멈춤' : r.ended ? '다시 듣기' : '듣기'}</button>
            <button type="button" onClick={ask}><Icon d="next" />다음 문제</button>
          </div>
        </>
      )}
    </div>
  )
}

/* ── D 불 켜지는 창 ── */
function Window({ r }: { r: Show }) {
  const s = r.s
  const lit = r.ended ? 1 : r.p
  return (
    <div className={'rs-d' + (r.playing ? ' is-play' : '')} style={vars({ '--p': lit, '--c': s.color })}>
      <Top r={r} />
      <div className="rs-d-win" key={s.id}>
        <img src={art(s.img)} alt={s.title} style={{ objectPosition: s.focus + '% 50%' }} />
        <img src={art(s.img)} alt="" className="is-lit" style={{ objectPosition: s.focus + '% 50%' }} />
        {!r.on && <button type="button" onClick={() => r.go(r.i)}><Icon d="play" />불 켜기</button>}
      </div>
      <div className="rs-d-body">
        {r.on ? (
          <><h2>{s.title}<span>{s.ref}</span></h2>{r.ended ? <p className="rs-verse is-l">창 하나에 불이 켜졌어요.</p> : <Verse r={r} />}</>
        ) : (
          <><h2 className="is-big">한 편 들을 때마다<br />창 하나에 불이 켜져요</h2><p>끝까지 들으면 그림이 다 보여요</p></>
        )}
      </div>
      {r.on && <Keys r={r} />}
      <div className="rs-d-row">
        {S.map((x, n) => (
          <button type="button" key={x.id} className={(r.done.includes(x.id) ? 'is-lit' : '') + (n === r.i ? ' is-now' : '')} onClick={() => r.go(n)} aria-label={x.title + (r.done.includes(x.id) ? ', 들었어요' : '')}>
            <img src={art(x.img)} alt="" style={{ objectPosition: x.focus + '% 50%' }} />
          </button>
        ))}
      </div>
    </div>
  )
}

const LIST: { v: string; name: string; note: string; hold: number | null; view: (r: Show) => ReactNode }[] = [
  { v: 'a', name: 'A 한 줄 예고편', note: '뒷이야기가 궁금해서 누르게. 위로 넘기면 다음 이야기', hold: 900, view: (r) => <Trailer r={r} /> },
  { v: 'b', name: 'B 따라온 양', note: '그림 속 양이 장면마다 한마디씩 거든다', hold: 2200, view: (r) => <Sheep r={r} /> },
  { v: 'c', name: 'C 맞혀 보며 듣기', note: '먼저 맞혀 보고, 답은 말씀 속에서 확인', hold: null, view: (r) => <Quiz r={r} /> },
  { v: 'd', name: 'D 불 켜지는 창', note: '듣는 만큼 그림이 밝아지고, 다 들은 창이 모인다', hold: 2600, view: (r) => <Window r={r} /> },
]

function Phone({ x, solo, onSolo }: { x: (typeof LIST)[number]; solo: boolean; onSolo: () => void }) {
  const r = useShow(x.hold)
  return (
    <article className="rs-item">
      <header><h1>{x.name}</h1><p>{x.note}</p></header>
      <div className="rs-phone">{x.view(r)}</div>
      <footer>
        <button type="button" onClick={r.hop}>다음 절로 건너뛰기 (시안 확인용)</button>
        <button type="button" onClick={onSolo}>{solo ? '넷 다 보기' : '이것만 보기'}</button>
      </footer>
    </article>
  )
}

export default function BibleRadioShowPreview() {
  const [sp, setSp] = useSearchParams()
  const v = sp.get('v')
  useEffect(() => {
    void ensureFontFamily('blackHanSans')
    void ensureFontFamily('jua')
  }, [])
  const shown = LIST.some((x) => x.v === v) ? LIST.filter((x) => x.v === v) : LIST
  return (
    <div className={'rs-stage' + (shown.length === 1 ? ' is-solo' : '')}>
      {shown.map((x) => <Phone key={x.v} x={x} solo={shown.length === 1} onSolo={() => setSp(shown.length === 1 ? {} : { v: x.v })} />)}
    </div>
  )
}
