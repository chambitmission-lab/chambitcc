// 홈 성경 라디오 카드 — 진짜 라디오 사진(라이트 아침·다크 밤) 위에 눌렀을 때 나올 이야기 한 줄을 얹는다.
// 사진의 주파수 창은 비어 있고 눈금·바늘·불빛은 CSS 가 그린다(자리는 사진에서 잰 %). 카드 비율은 사진 비율과 같아야 어긋나지 않는다.
// 라디오 편성표가 무거워 RadioHomeBanner 가 지연 로드한다.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import dark from '../../../assets/home/radio-dark.webp'
import light from '../../../assets/home/radio-light.webp'
import { useTheme } from '../../../contexts/ThemeContext'
import { preloadRoute } from '../../../utils/routePreload'
import { CHANNEL_NAMES, RADIO_SERIES, radioSeasonOf } from '../../Bible/Radio/catalog'
import { posterOf } from '../../Bible/Radio/posters'
import { loadTaste } from '../../Bible/Radio/tasteStore'
import { openRadio } from '../../Bible/Radio/tuner'
import './RadioHomeCard.css'

const PATH = '/bible/radio'
/** 버튼이 눌리고 불이 들어오는 걸 보여 준 뒤 라디오로 넘어간다 */
const PRESS_MS = 420

interface Props {
  onClose: () => void
  /** 시안 화면에서 두 테마를 나란히 볼 때만 준다 */
  forceTheme?: 'light' | 'dark'
}

const RadioHomeCard = ({ onClose, forceTheme }: Props) => {
  const navigate = useNavigate()
  const { theme } = useTheme()
  const look = forceTheme ?? (theme === 'dark' ? 'dark' : 'light')
  // 라디오 화면이 처음 틀 것과 같은 규칙으로 고르고, 고른 것을 그대로 넘긴다
  const [{ channel: opened, pick }] = useState(() => {
    const season = radioSeasonOf()
    return openRadio(loadTaste(), { advent: season.advent, weekDay: season.weekDay, rand: Math.random }, season)
  })
  const { track, why, resumed } = pick
  const channel = RADIO_SERIES.find((s) => s.id === track.seriesId)?.channel ?? 'today'
  const hook = posterOf(track).hook
  const pre = () => void preloadRoute(PATH)

  const [pressed, setPressed] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const turnOn = () => {
    if (pressed) return
    pre()
    setPressed(true)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    timer.current = window.setTimeout(() => {
      setPressed(false)
      navigate(PATH, { state: { from: 'home', start: { key: track.key, why, channel: opened, resumed } } })
    }, calm ? 0 : PRESS_MS)
  }

  return (
    <div className={'radio-home is-' + look + (pressed ? ' is-on' : '')}>
      <img className="radio-home-photo" src={look === 'dark' ? dark : light} alt="" width={1200} height={514} decoding="async" />
      <span className="radio-home-dial" aria-hidden="true"><i /><b /></span>
      <div className="radio-home-words">
        <p className="radio-home-brand">성경 라디오</p>
        <p className="radio-home-hook">{hook.map((line, i) => <span key={i}>{line} </span>)}</p>
      </div>
      <p className="radio-home-channel">{CHANNEL_NAMES[channel]}</p>
      <button
        type="button"
        className="radio-home-open"
        aria-label={'성경 라디오 듣기, ' + hook.join(' ')}
        onClick={turnOn}
        onMouseEnter={pre}
        onTouchStart={pre}
      />
      {/* 스피커에 달린 재생 버튼 — 누르는 곳은 카드 전체(위 단추)이고, 이건 함께 눌려 보이는 그림이다 */}
      <span className="radio-home-play" aria-hidden="true"><i /><i /><b><svg viewBox="0 0 24 24"><path d="M8.5 5v14l11-7z" /></svg></b></span>
      <button type="button" className="radio-home-close" aria-label="라디오 안내 닫기" onClick={onClose}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  )
}

export default RadioHomeCard
