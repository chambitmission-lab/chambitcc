// 성경 라디오(/bible/radio) — "뭐 읽을지 고민하지 마세요. 그냥 틀기만 하세요."
// 2026-12-24 '한 줄 예고편'(개편 시안 A): 토막마다 그림 한 장·제 색 한 판·궁금해지는 한 줄. 위로 넘기면 다음 이야기.
// 켜기 전에 넘기는 건 구경(소리·횟수·취향 그대로), 켠 뒤에 넘기는 건 '다음'이다. 아래로 되돌리면 지나온 토막을 다시 튼다.
// 들은 뒤 이어지는 것·선곡·소개 한마디는 useRadio/tuner 그대로 — 여긴 그리기만 한다.
// 어느 길로 들어왔는지(from:*)와 그 길로 들어와 켰는지(start:*)를 센다. 화면 위 '의견 보내기'를 늘 둔다.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { countBibleRadio, radioSourceOf } from '../../../api/bibleRadio'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { canKakaoShare, loadKakaoShare } from '../../../utils/kakaoShare'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import { feedbackHref } from '../../../utils/feedbackContext'
import { formatRemain } from '../hooks/useAudioSleepTimer'
import { CHANNEL_NAMES, RADIO_SERIES, sceneGroupsOf, visibleGroups, type ChannelGroup, type ChannelId, type RadioTrack } from './catalog'
import { POSTER_COLORS, channelArt, colorAfter, posterOf } from './posters'
import { CARD_SIZE, kakaoCard, radioReturnPath, readPath, sceneStart, shareSceneKakao, shareSceneLink } from './radioShare'
import { isSampled, type Pick } from './tuner'
import { useRadio, type RadioStart, type RadioVerse } from './useRadio'
import './Radio.css'

/** 마지막으로 센 방문(location.key) — 개발 모드의 이중 마운트가 같은 방문을 두 번 세지 않게 */
let countedVisit: string | null = null

/** 넘기던 손이 멎고 이만큼 지나면 그 장으로 본다 */
const SETTLE_MS = 160

/** 긴 절은 글씨를 한 단계씩 줄인다 — 그래도 어르신이 읽을 크기 아래로는 내리지 않는다 */
const verseSize = (text: string) => (text.length <= 44 ? 'is-xl' : text.length <= 84 ? 'is-lg' : text.length <= 130 ? 'is-md' : 'is-sm')

const ICONS = { play: 'M8 5v14l11-7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z' }
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>
)
const Line = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="is-line"><path d={d} /></svg>
)

const tone = (color: number) => ({ '--bg': POSTER_COLORS[color].bg, '--ink': POSTER_COLORS[color].ink }) as CSSProperties

const CHANNEL_LINES: Record<ChannelId, string> = {
  today: '듣는 대로 맞춰 골라 드려요',
  advent: '천사의 소식부터 박사들까지',
  week: '예루살렘 입성부터 부활의 아침까지',
  jesus: '열두 살 성전에서 승천까지',
  story: '요셉, 모세, 삼손, 다윗, 다니엘, 요나, 룻',
  wonder: '나귀가 말하고 쇠도끼가 떠오르고',
  night: '켜 두고 주무세요. 30분 뒤에 저절로 꺼져요',
  meet: '우물가에서, 나무 위에서, 스물한 번의 만남',
  parable: '누구에게, 왜 하신 이야기일까요',
  peter: '넘어졌다 다시 일어선 사람, 열아홉 장면',
  elijah: '까마귀가 떡을 나르고 불수레가 지나가고, 스물네 장면',
  rebuild: '무너진 성벽 앞에 선 느헤미야, 열여섯 장면',
  esther: '왕후가 된 에스더, 열한 장면',
  psalm: '노래와 기도 열여섯 편',
  paul: '다메섹에서 로마까지',
  tour: '창세기부터 요한계시록까지, 처음이라면 여기부터',
  promise: '구약의 약속, 이루어진 자리',
  song: '있었던 일, 그때의 시편',
}
/** 묶음 바탕색(POSTER_COLORS 자리) — 이웃한 묶음끼리 겹치지 않게 */
const GROUP_COLORS: Record<ChannelGroup['id'], number> = { now: 0, line: 3, pair: 0, person: 1, piece: 2 }

/** 카드 모양이 듣는 법을 말한다 — 이어 듣는 채널은 필름, 짝지어 듣는 채널은 맞붙은 두 장, 나머지는 한 장 */
function ChannelTile({ channel, isNow, onPick }: { channel: ChannelId; isNow: boolean; onPick: (c: ChannelId) => void }) {
  const art = channelArt(channel)
  return (
    <button type="button" className={'bradio-tile' + (art.length > 2 ? ' is-wide' : '') + (isNow ? ' is-now' : '')} aria-current={isNow || undefined} onClick={() => onPick(channel)}>
      <span className={'bradio-tile-art' + (art.length === 2 ? ' is-pair' : '')} aria-hidden="true">
        {art.map((a, i) => <img key={i} src={a.img} alt="" style={{ objectPosition: a.x + '% 50%' }} />)}
      </span>
      <span className="bradio-tile-text"><b>{CHANNEL_NAMES[channel]}</b>{isNow ? '지금 이 채널이에요' : CHANNEL_LINES[channel]}</span>
    </button>
  )
}

/** 아래에서 올라오는 판 — 채널 고르기와 저절로 꺼짐이 함께 쓴다 */
function Sheet({ title, label, onClose, children }: { title: string; label: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  useModalBackButton(onClose)
  // 듣는 동안 부모가 자주 다시 그려진다 — 초점은 열릴 때 한 번만 옮기고, 지금 채널이 아래에 있으면 보이게 내린다
  useEffect(() => {
    box.current?.focus()
    box.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="bradio-sheet-back" onClick={onClose}>
      <div className="bradio-sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={box} onClick={(e) => e.stopPropagation()}>
        <div className="bradio-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="bradio-sheet-x" onClick={onClose}>닫기</button>
        </div>
        {children}
      </div>
    </div>
  )
}

function ChannelSheet({ groups, now, onPick, onClose }: { groups: ChannelGroup[]; now: ChannelId; onPick: (c: ChannelId) => void; onClose: () => void }) {
  return (
    <Sheet title="어떻게 들을까요?" label="채널 고르기" onClose={onClose}>
      {groups.map((g) => (
        <section key={g.id} className={'bradio-group is-' + g.id} style={tone(GROUP_COLORS[g.id])} aria-label={g.title || '오늘은'}>
          {g.title && <h3>{g.title}<span>{g.hint}</span></h3>}
          <div className="bradio-tiles">
            {g.channels.map((c) => <ChannelTile key={c} channel={c} isNow={c === now} onPick={onPick} />)}
          </div>
        </section>
      ))}
    </Sheet>
  )
}

/** 장면 목록 — 들은 곳과 지금 장면이 보이고, 누르면 그 장면부터 튼다 */
function SceneSheet({ channel, now, heard, onPick, onClose }: { channel: ChannelId; now: RadioTrack; heard: ReadonlySet<string>; onPick: (t: RadioTrack) => void; onClose: () => void }) {
  const groups = sceneGroupsOf(channel, now.seriesId)
  const all = groups.flatMap((g) => g.scenes)
  const title = channel === 'today' ? (RADIO_SERIES.find((s) => s.id === now.seriesId)?.name ?? '') : CHANNEL_NAMES[channel]
  const done = all.filter((s) => heard.has(s.track.key)).length
  return (
    <Sheet title={title} label={title + ' 장면 목록'} onClose={onClose}>
      <p className="bradio-scenes-sum">{all.length}장면{done > 0 && ` 가운데 ${done}장면 들었어요`}</p>
      {groups.map((g, i) => (
        <section key={i} className="bradio-scenes" aria-label={g.title || undefined}>
          {g.title && <h3>{g.title}</h3>}
          <ul>
            {g.scenes.map(({ track, tag }) => {
              const isNow = track.key === now.key
              return (
                <li key={track.key}>
                  <button type="button" aria-current={isNow || undefined} onClick={() => onPick(track)}>
                    <span><b>{track.title}</b>{tag && tag + ' · '}{track.ref}</span>
                    {isNow ? <em>지금</em> : heard.has(track.key) && <em>들음</em>}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Sheet>
  )
}

/** 이 장면 보내기 — 카톡 카드로, 또는 링크로 */
function SendSheet({ track, onClose }: { track: RadioTrack; onClose: () => void }) {
  // PC 는 카톡 창이 팝업이라 누르기 전에 받아 둬야 막히지 않는다
  useEffect(() => {
    if (canKakaoShare()) void loadKakaoShare().catch(() => {})
  }, [])
  const card = kakaoCard(track)
  return (
    <Sheet title="이 장면 보내기" label="이 장면 보내기" onClose={onClose}>
      <div className="bradio-send">
        <img src={card.image} width={CARD_SIZE.width} height={CARD_SIZE.height} alt={posterOf(track).hook.join(' ')} />
        <p><b>{track.title}</b>{track.ref}</p>
      </div>
      <div className="bradio-sleep">
        {canKakaoShare() && <button type="button" className="is-off is-kakao" onClick={() => void shareSceneKakao(track)}>카카오톡으로 보내기</button>}
        <button type="button" className="is-off" onClick={() => void shareSceneLink(track)}>링크로 보내기</button>
      </div>
    </Sheet>
  )
}

const SLEEP_CHOICES = [10, 20, 30, 60]
function SleepSheet({ minutes, onPick, onClose }: { minutes: number | null; onPick: (m: number | null) => void; onClose: () => void }) {
  return (
    <Sheet title="언제 끌까요?" label="저절로 꺼짐" onClose={onClose}>
      <div className="bradio-sleep">
        {SLEEP_CHOICES.map((m) => <button key={m} type="button" aria-pressed={minutes === m} onClick={() => onPick(m)}>{m}분 뒤</button>)}
        <button type="button" className="is-off" aria-pressed={minutes === null} onClick={() => onPick(null)}>끄지 않고 계속 듣기</button>
      </div>
    </Sheet>
  )
}

/** 개발 서버에서만 — 철에만 보이는 채널을 미리 본다(/#/bible/radio?on=2027-03-26). 운영에서는 늘 오늘이다 */
const previewDate = (search: string): Date | undefined => {
  if (!import.meta.env.DEV) return undefined
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(new URLSearchParams(search).get('on') ?? '')
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : undefined
}

interface Page {
  pick: Pick
  color: number
}
interface RadioSectionProps {
  pick: Pick
  color: number
  /** 지금 장 — 나머지는 누를 수 없다 */
  current: boolean
  /** 지금 장과 그 앞뒤 — 그림을 받아 둔다 */
  near: boolean
  /** 소리가 나오는 장. 아래 값들은 이 장에만 온다 */
  live: boolean
  verse: RadioVerse | null
  stopped: string | null
  playing: boolean
  waiting: boolean
  progress: number
  sleepLeft: number | null
  /** 오늘의 추천에서 맛보기로 나온 장이면 그 채널 이름 — 눌러 그 채널에 머문다 */
  joinName: string | null
  onJoin: () => void
  onList: () => void
  onSend: () => void
  onRead: () => void
  onPlay: (live: boolean) => void
  onSleep: () => void
}
/** 한 장. 듣는 동안 시각이 흐를 때마다 화면이 다시 그려진다 — 지나온 장과 예고는 건드리지 않고 소리 나는 장만 다시 그린다 */
const RadioSection = memo(({ pick, color, current, near, live, verse, stopped, playing, waiting, progress, sleepLeft, joinName, onJoin, onList, onSend, onRead, onPlay, onSleep }: RadioSectionProps) => {
  const { track, why, resumed } = pick
  const poster = posterOf(track)
  return (
    <section className={live ? 'is-live' : ''} style={tone(color)} inert={!current}>
      <div className="bradio-art">{near && <img src={poster.img} alt="" style={{ objectPosition: poster.x + '% 50%' }} />}
        <div className="bradio-tools">
          {joinName && <button type="button" className="is-join" onClick={onJoin}>‘{joinName}’ 채널로 계속 듣기</button>}
          <button type="button" aria-haspopup="dialog" aria-label="이 장면 보내기" onClick={onSend}>보내기</button>
          <button type="button" aria-label={track.ref + ' 본문 읽기'} onClick={onRead}>본문 읽기</button>
          <button type="button" aria-haspopup="dialog" aria-label="장면 목록 보기" onClick={onList}>목록</button>
        </div>
      </div>
      <div className="bradio-text">
        {track.stage && (
          <p className="bradio-stage"><b>{track.stage.label}</b><span aria-label={`${track.stage.of}${track.stage.unit} 중 ${track.stage.at}번째`}>{track.stage.at} / {track.stage.of}{track.stage.unit === '쌍' && '쌍'}</span></p>
        )}
        <h1>{poster.hook.map((line, n) => <span key={n}>{line} </span>)}</h1>
        {live ? (
          <>
            <p className="bradio-ref">{track.title}<span>{track.ref}</span></p>
            <div className="bradio-verse" key={track.key + ':' + (verse?.verse ?? 0)}>
              {stopped ? (
                <p className="is-md" role="alert">{stopped}</p>
              ) : verse ? (
                <p className={verseSize(verse.text)}><sup>{verse.label}</sup>{verse.text}</p>
              ) : (
                <p className={track.lead.length > 50 ? 'is-md' : 'is-lg'}>{track.lead || why}</p>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="bradio-ref">{track.ref}</p>
            <p className="bradio-why">{track.stage && !resumed ? track.lead : why}</p>
          </>
        )}
      </div>
      <div className="bradio-controls">
        <button type="button" className="bradio-play" onClick={() => onPlay(live)}>
          <Icon name={live && playing ? 'pause' : 'play'} />
          {!live ? resumed ? '이어서 듣기' : (track.kind === 'psalm' ? '들어보기' : '무슨 일인지 들어보기') : playing ? (waiting ? '소리를 받아오는 중' : '멈춤') : '이어 듣기'}
          {live && <i aria-hidden="true" style={{ transform: `scaleX(${progress})` }} />}
        </button>
        {live && (
          <button type="button" className="bradio-moon" aria-haspopup="dialog" aria-label={sleepLeft === null ? '저절로 꺼짐 정하기' : formatRemain(sleepLeft) + ' 뒤에 저절로 꺼짐, 바꾸기'} onClick={onSleep}>
            <Line d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
            {sleepLeft === null ? '꺼짐 예약' : formatRemain(sleepLeft)}
          </button>
        )}
      </div>
    </section>
  )
})

const pageOf = (pick: Pick, prev: Page | null): Page => ({ pick, color: colorAfter(posterOf(pick.track).color, prev ? prev.color : null) })

export default function RadioPage() {
  const navigate = useNavigate()
  const location = useLocation()
  // 새로고침·뒤로 오기(POP)면 듣던 자리에서 잇는다 — 배너의 토막으로 되돌리지 않는다
  const pushed = useNavigationType() !== 'POP'
  // 받은 장면 링크이거나 본문을 읽고 돌아온 것이면 그 장면부터
  const [linked] = useState(() => sceneStart(location.search))
  const r = useRadio(previewDate(location.search), linked ?? (pushed ? (location.state as { start?: RadioStart } | null)?.start : null))
  // 읽고 나면 주소에서 지운다 — 새로고침하면 받은 장면이 아니라 듣던 자리에서 잇게(라우터를 깨우지 않고 주소만 바꾼다)
  useEffect(() => {
    if (window.location.hash.includes('scene=')) window.history.replaceState(window.history.state, '', '#/bible/radio')
  }, [])
  // 들어온 길 — 들어온 때의 것으로 굳힌다
  const [source] = useState(() => radioSourceOf(location.state, location.search))
  useEffect(() => {
    if (!source || countedVisit === location.key) return
    countedVisit = location.key
    countBibleRadio(`from:${source}`)
  }, [source, location.key])
  useEffect(() => {
    void ensureFontFamily('blackHanSans')
  }, [])
  /** 오늘의 추천이 첫 장면만 들려주는 채널 */
  const sampledFrom = r.channel === 'today' && isSampled(r.pick.track) ? (RADIO_SERIES.find((s) => s.id === r.pick.track.seriesId)?.channel ?? null) : null
  const read = () => {
    const track = r.pick.track
    // 뒤로가기로 돌아와도 이 장면이 열리게 지금 자리에 적어 두고 간다
    window.history.replaceState(window.history.state, '', '#' + radioReturnPath(track.key, r.channel))
    navigate(readPath(track, r.channel))
  }
  const turnOn = () => {
    if (source) countBibleRadio(`start:${source}`)
    r.turnOn()
  }
  // 장(RadioSection)에는 바뀌지 않는 단추를 준다 — 누를 때 가장 새 동작을 부른다
  const act = useRef({ turnOn, toggle: r.toggle, join: () => {}, read: () => {} })
  useEffect(() => {
    act.current = { turnOn, toggle: r.toggle, join: () => sampledFrom && r.joinChannel(sampledFrom), read }
  })
  const onRead = useCallback(() => act.current.read(), [])
  const onJoin = useCallback(() => act.current.join(), [])
  const onPlay = useCallback((live: boolean) => (live ? act.current.toggle() : act.current.turnOn()), [])

  const groups = useMemo(() => visibleGroups(r.season), [r.season])
  const [choosing, setChoosing] = useState(false)
  const [sleeping, setSleeping] = useState(false)
  /** 열려 있으면 그때까지 들은 토막들 */
  const [listing, setListing] = useState<ReadonlySet<string> | null>(null)
  const [sending, setSending] = useState<RadioTrack | null>(null)
  const pickRef = useRef(r.pick)
  useEffect(() => {
    pickRef.current = r.pick
  }, [r.pick])
  const openSend = useCallback(() => setSending(pickRef.current.track), [])
  const { heardKeys } = r
  const openList = useCallback(() => setListing(heardKeys()), [heardKeys])
  const openSleep = useCallback(() => setSleeping(true), [])

  // 지나온 장들 — 끝이 늘 지금 장이다. 되돌아가면 그 뒤는 버리고 다음 예고를 새로 붙인다
  const [trail, setTrail] = useState<Page[]>(() => [pageOf(r.pick, null)])
  if (trail[trail.length - 1].pick !== r.pick) {
    const was = trail.findIndex((p) => p.pick === r.pick)
    setTrail(was >= 0 ? trail.slice(0, was + 1) : [...trail, pageOf(r.pick, trail[trail.length - 1])])
  }
  const cur = trail.length - 1
  const now = trail[cur]
  const coming = r.upNext ? pageOf(r.upNext, now) : null
  const pages = coming ? [...trail, coming] : trail

  const goNext = () => {
    if (r.on) r.next()
    else if (r.upNext) r.browse(r.upNext, true)
  }

  // ── 넘기기 — 손으로 넘긴 자리와 지금 장을 맞춘다
  const feed = useRef<HTMLDivElement>(null)
  const settle = useRef(0)
  useLayoutEffect(() => {
    const el = feed.current
    if (!el) return
    const top = cur * el.clientHeight
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (Math.abs(el.scrollTop - top) > 4) el.scrollTo({ top, behavior: calm ? 'auto' : 'smooth' })
  }, [cur])
  const curRef = useRef(cur)
  useEffect(() => {
    curRef.current = cur
  }, [cur])
  useEffect(() => {
    const el = feed.current
    if (!el) return
    // 화면을 돌리거나 주소창이 접히면 높이가 바뀐다 — 지금 장에 다시 붙인다
    const ro = new ResizeObserver(() => {
      window.clearTimeout(settle.current)
      el.scrollTo({ top: curRef.current * el.clientHeight, behavior: 'auto' })
    })
    ro.observe(el)
    return () => {
      ro.disconnect()
      window.clearTimeout(settle.current)
    }
  }, [])
  const onSettle = useRef(() => {})
  useEffect(() => {
    onSettle.current = () => {
      const el = feed.current
      if (!el || !el.clientHeight) return
      const at = Math.round(el.scrollTop / el.clientHeight)
      if (at > cur) goNext()
      else if (at < cur && trail[at]) {
        if (r.on) r.replay(trail[at].pick)
        else r.browse(trail[at].pick, false)
      }
    }
  })
  const onScroll = () => {
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => onSettle.current(), SETTLE_MS)
  }

  const progress = r.dur > 0 ? Math.min(1, r.time / r.dur) : 0

  return (
    <div className="bradio" style={tone(now.color)}>
      <div className="bradio-col">
        <div className="bradio-top">
          <button type="button" className="is-round" onClick={() => navigate('/bible')} aria-label="성경으로 돌아가기"><Line d="M15 5l-7 7 7 7" /></button>
          <button type="button" className="bradio-channel" onClick={() => setChoosing(true)} aria-haspopup="dialog" aria-label={'채널 고르기, 지금은 ' + CHANNEL_NAMES[r.channel]}>
            {CHANNEL_NAMES[r.channel]}<Line d="M6 9l6 6 6-6" />
          </button>
          <button type="button" onClick={() => navigate(feedbackHref('/bible/radio'))}>의견 보내기</button>
        </div>

        <div className="bradio-feed" ref={feed} onScroll={onScroll}>
          {pages.map((page, i) => {
            const live = r.on && i === cur
            return (
              // 예고로 보이던 장이 그대로 지금 장이 된다 — 자리(순서)가 곧 열쇠
              <RadioSection
                key={i} pick={page.pick} color={page.color} current={i === cur} near={Math.abs(i - cur) <= 1} live={live}
                verse={live ? r.verse : null} stopped={live ? r.stopped : null} playing={live && r.playing} waiting={live && r.waiting}
                progress={live ? progress : 0} sleepLeft={live ? r.sleepLeft : null}
                joinName={i === cur && sampledFrom ? CHANNEL_NAMES[sampledFrom] : null} onJoin={onJoin} onList={openList} onSend={openSend} onRead={onRead} onPlay={onPlay} onSleep={openSleep}
              />
            )
          })}
        </div>

        {coming && (
          <button type="button" className="bradio-next" style={tone(coming.color)} onClick={goNext}>
            <span>다음</span>
            <b>{posterOf(coming.pick.track).hook.join(' ')}</b>
            <Line d="M6 15l6-6 6 6" />
          </button>
        )}

        {sending && <SendSheet track={sending} onClose={() => setSending(null)} />}

        {listing && (
          <SceneSheet
            channel={r.channel}
            now={r.pick.track}
            heard={listing}
            onClose={() => setListing(null)}
            onPick={(track) => {
              setListing(null)
              if (r.on && track.key === r.pick.track.key) {
                if (!r.playing) r.toggle()
                return
              }
              if (track.key !== r.pick.track.key) r.pickScene(track)
              if (!r.on) turnOn()
            }}
          />
        )}

        {sleeping && (
          <SleepSheet
            minutes={r.sleepLeft === null ? null : r.sleepMinutes}
            onClose={() => setSleeping(false)}
            onPick={(m) => {
              setSleeping(false)
              r.setSleep(m)
            }}
          />
        )}

        {choosing && (
          <ChannelSheet
            groups={groups}
            now={r.channel}
            onClose={() => setChoosing(false)}
            onPick={(c) => {
              setChoosing(false)
              r.pickChannel(c)
            }}
          />
        )}
      </div>
    </div>
  )
}
