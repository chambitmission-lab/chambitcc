// 성경 라디오(/bible/radio) — "뭐 읽을지 고민하지 마세요. 그냥 틀기만 하세요."
// 2026-12-21 1차(시안 C '예배당 방송'): 참빛교회 계절 사진이 방송국, 켜기 한 번·다음 한 번, 본문은 지금 한 절만 크게.
// 2차: 장 통째가 아니라 장면 한 토막씩 — 토막을 틀 때 어떤 장면인지 한마디를 먼저 띄운다.
// 반응을 보려는 단계라 정식 메뉴(성경 도크·레일)엔 넣지 않는다 — 홈 배너(기간 한정)·성경 허브 타일·나눈 링크로 들어온다.
// 어느 길로 들어왔는지(from:*)와 그 길로 들어와 켰는지(start:*)를 센다. 화면 위 '의견 보내기'를 늘 둔다.
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { countBibleRadio, radioSourceOf } from '../../../api/bibleRadio'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import { feedbackHref } from '../../../utils/feedbackContext'
import { getNaturalSeason } from '../../../utils/naturalSeason'
import { CHANNEL_NAMES, visibleChannels } from './catalog'
import { useRadio } from './useRadio'
import './Radio.css'

/** 마지막으로 센 방문(location.key) — 개발 모드의 이중 마운트가 같은 방문을 두 번 세지 않게 */
let countedVisit: string | null = null

const mmss = (s: number) => (isFinite(s) && s > 0 ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00')

/** 긴 절은 글씨를 한 단계씩 줄인다 — 그래도 어르신이 읽을 크기 아래로는 내리지 않는다 */
const verseSize = (text: string) => (text.length <= 44 ? 'is-xl' : text.length <= 84 ? 'is-lg' : text.length <= 130 ? 'is-md' : 'is-sm')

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

export default function RadioPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const r = useRadio()
  // 들어온 길 — 들어온 때의 것으로 굳힌다
  const [source] = useState(() => radioSourceOf(location.state, location.search))
  useEffect(() => {
    if (!source || countedVisit === location.key) return
    countedVisit = location.key
    countBibleRadio(`from:${source}`)
  }, [source, location.key])
  const turnOn = () => {
    if (source) countBibleRadio(`start:${source}`)
    r.turnOn()
  }
  const channels = useMemo(() => visibleChannels(r.advent), [r.advent])
  const ci = Math.max(0, channels.indexOf(r.channel))

  // 사진은 들어온 때의 계절·낮밤 — 듣는 동안 바뀌지 않는다
  const photo = useMemo(() => {
    const now = new Date()
    const hour = now.getHours()
    return `/images/visit/scene-${getNaturalSeason(now)}-${hour >= 7 && hour < 17 ? 'day' : 'night'}-m.webp`
  }, [])

  useEffect(() => {
    void ensureFontFamily('gowunBatang')
  }, [])

  const { track, why } = r.pick
  const air = !r.on ? '방송 준비됨' : r.stopped ? '잠시 끊겼어요' : r.waiting ? '소리를 받아오는 중' : r.playing ? (r.intro ? '이어서 들려드릴 말씀' : '참빛교회에서 들려드립니다') : '잠시 멈춤'
  const progress = r.dur > 0 ? Math.min(1, r.time / r.dur) : 0

  return (
    <div className={'bradio' + (r.on ? ' is-on' : '') + (r.on && r.playing ? ' is-playing' : '')}>
      <div className="bradio-col">
        <div className="bradio-photo">
          <img src={photo} alt="참빛교회" />
          <div className="bradio-top">
            <button type="button" className="bradio-back" onClick={() => navigate('/bible')} aria-label="성경으로 돌아가기">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <span className="bradio-air" role="status"><i />{air}</span>
            <button type="button" className="bradio-feedback" onClick={() => navigate(feedbackHref('/bible/radio'))}>의견 보내기</button>
          </div>
        </div>

        <div className="bradio-body">
          <div className="bradio-dial">
            <button type="button" onClick={() => r.pickChannel(channels[(ci + channels.length - 1) % channels.length])} aria-label="이전 채널">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <div key={r.channel} aria-live="polite">
              <em>채널 {ci + 1} / {channels.length}</em>
              <b>{CHANNEL_NAMES[r.channel]}</b>
            </div>
            <button type="button" onClick={() => r.pickChannel(channels[(ci + 1) % channels.length])} aria-label="다음 채널">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>

          {r.on ? (
            <>
              <div className="bradio-ref" key={track.key}>
                <b>{track.ref}</b>
                <span>{track.title}</span>
                {/* 어떤 장면인지 한마디 — 듣는 내내 제목 아래에 둔다(낭독이 곧바로 시작해 따로 띄울 틈이 없다) */}
                {track.lead && <p>{track.lead}</p>}
              </div>
              <div className="bradio-verse" key={track.key + ':' + (r.verse?.verse ?? 0)}>
                {r.stopped ? (
                  <p className="is-md is-plain">{r.stopped}</p>
                ) : r.verse ? (
                  <p className={verseSize(r.verse.text)}><sup>{r.verse.label}</sup>{r.verse.text}</p>
                ) : (
                  <p className="is-xl is-title">{track.title}</p>
                )}
              </div>
              <p className="bradio-why">{why}</p>
              <div className="bradio-progress" aria-hidden="true">
                <span>{mmss(r.time)}</span>
                <i><b style={{ transform: `scaleX(${progress})` }} /></i>
                <span>{mmss(r.dur)}</span>
              </div>
              <div className="bradio-keys">
                <button type="button" className="bradio-key" onClick={r.toggle}>
                  <PlayIcon playing={r.playing} />
                  <span>{r.playing ? '멈춤' : '듣기'}</span>
                </button>
                <button type="button" className="bradio-key bradio-key-next" onClick={r.next}>
                  <NextIcon />
                  <span>다음</span>
                </button>
              </div>
            </>
          ) : (
            <div className="bradio-off">
              <p>뭐 읽을지 고민하지 마세요.<br />그냥 틀기만 하세요.</p>
              <button type="button" className="bradio-switch" onClick={turnOn}>
                <b>ON</b>
                <span>누르면 바로 들려드려요</span>
              </button>
              <small>{why}</small>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
