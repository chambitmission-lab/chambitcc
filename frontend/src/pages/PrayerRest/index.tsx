// 기도멍 — 비 오는 밤 창가. 타이머도, 목표도, 기록도 없는 곳.
//
// 김 서린 창을 바라보며 머물고, 말 못 한 기도를 써서 올려드리면 유리에 손가락 글씨로 나타났다가
// 다시 서리는 김에 지워진다. 쓴 글은 저장하지도, 서버로 보내지도 않는다.
// 건너편 아파트에 불 켜진 창 하나하나가 지금 함께 머무는 사람이다(숫자만, 신원 없음).
//
// 2026-11-22 시안 셋(촛불·창가·물가) 중 창가 확정 — 향로·촛불은 재도입하지 않는다.
//
// 함께(2026-12-08) — 글은 여전히 나가지 않고 행위만 오간다(useVigilTogether · 서버 prayer_rest 신호):
//  ① 누군가 올려드리면 건너편 창 하나가 잠깐 밝아진다 ② 불 켜진 창을 누르면 누군가에게 불빛이 전해진다
//  ③ 나갈 때 다음 사람을 위해 불을 켜두고 갈 수 있다. 비로그인은 ①을 보기만 한다.
//  props.together 는 시연(/#/dev/prayer-rest-together)이 흉내 낸 값을 넣는 자리다.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import WindowScene from './scenes/WindowScene'
import type { SceneHandle } from './scenes/types'
import type { VigilTogether } from './together'
import { useVigilPresence } from './useVigilPresence'
import { useVigilTogether } from './useVigilTogether'
import { useModalBackButton } from '../../hooks/useModalBackButton'
import { useAmbience } from '../PrayerFocus/useAmbience'
import { useWakeLock } from '../PrayerFocus/useWakeLock'
import './PrayerRest.css'

// 손대지 않으면 버튼·글상자가 스르르 숨고 장면만 남는다
const HIDE_CHROME_MS = 7000
// 글이 다 쓰이고 한동안 머물 즈음까지 한 줄이 머문다
const HEARD_MS = 8000
// 함께 소식 한 줄이 머무는 시간
const NOTICE_MS = 7000
// 창턱에 내려앉는 불빛은 이만큼까지만 보인다
const GIFT_MAX = 7
// 불을 켜두었다는 한 줄을 읽고 나갈 여유
const LEAVE_DONE_MS = 2400
// 이만큼은 머문 사람에게만 나갈 때 묻는다 — 잠깐 들렀다 나가는 길은 막지 않는다
const ASK_LIGHT_AFTER_MS = 15000

const VERSE = '시시로 저를 의지하고 그 앞에 마음을 토하라'
const VERSE_REF = '시편 62:8'

/** 함께 머무는 사람 한 줄 — 건너편 불 켜진 창이 곧 사람 수 */
const vigilLine = (others: number, mine: boolean, kept: number) => {
  const total = others + (mine ? 1 : 0)
  if (others === 0) {
    if (kept > 0) return '먼저 다녀간 누군가 당신을 위해 불을 켜두고 갔어요'
    return mine ? '오늘 밤, 당신이 먼저 이 창가에 왔어요' : '고요한 밤이에요'
  }
  return `지금 ${total}명이 함께 깨어 있어요`
}

const vigilSub = (others: number, kept: number, canAct: boolean) => {
  if (others > 0) {
    return canAct
      ? '불 켜진 창을 누르면, 그 사람을 위한 기도가 전해져요'
      : '건너편 불 켜진 창 하나하나가 지금 함께 머무는 사람이에요'
  }
  return kept > 0 ? '건너편에 켜진 금빛 창이 그 불빛이에요' : ''
}

interface PrayerRestProps {
  together?: VigilTogether
}

const PrayerRest = ({ together: demo }: PrayerRestProps) => {
  const navigate = useNavigate()
  const sceneRef = useRef<SceneHandle | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const [text, setText] = useState('')
  const [chromeHidden, setChromeHidden] = useState(false)
  const [heard, setHeard] = useState(false)
  const [heardCount, setHeardCount] = useState<number | null>(null)
  const [soundOn, setSoundOn] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [gifts, setGifts] = useState(0)
  const [overWindow, setOverWindow] = useState(false)
  const [exit, setExit] = useState<'ask' | 'done' | null>(null)

  const live = useVigilPresence(!demo)
  const real = useVigilTogether(live, !demo)
  const together = demo ?? real
  const canAct = together.canAct
  const vigil = demo?.othersOverride != null ? { ...live, others: demo.othersOverride, mine: true } : live
  const kept = vigil.others === 0 ? together.kept : 0
  const enteredAt = useRef(0)
  useEffect(() => {
    enteredAt.current = Date.now()
  }, [])
  const litOnce = useRef(false)

  const ambience = useAmbience('rain')
  useWakeLock(true)

  // ── 무접촉 숨김
  const hideTimer = useRef<number | undefined>(undefined)
  const wake = useCallback(() => {
    setChromeHidden(false)
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => {
      const ta = textareaRef.current
      // 쓰는 중이면 숨기지 않는다
      if (ta && (document.activeElement === ta || ta.value.trim())) return
      setChromeHidden(true)
    }, HIDE_CHROME_MS)
  }, [])
  useEffect(() => {
    wake()
    const onAny = () => wake()
    window.addEventListener('pointermove', onAny)
    window.addEventListener('pointerdown', onAny)
    window.addEventListener('keydown', onAny)
    return () => {
      window.clearTimeout(hideTimer.current)
      window.removeEventListener('pointermove', onAny)
      window.removeEventListener('pointerdown', onAny)
      window.removeEventListener('keydown', onAny)
    }
  }, [wake])

  // 전체 화면 동안 뒤 문서가 스크롤되지 않게
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  // ── 함께 소식 한 줄 — 창턱 위 둘째 줄 자리에 잠깐 머문다(버튼·글상자는 깨우지 않는다)
  const noticeTimer = useRef<number | undefined>(undefined)
  const leaveTimer = useRef<number | undefined>(undefined)
  const say = useCallback((msg: string) => {
    setNotice(msg)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_MS)
  }, [])
  useEffect(
    () => () => {
      window.clearTimeout(noticeTimer.current)
      window.clearTimeout(leaveTimer.current)
    },
    [],
  )

  // ① 다른 사람이 올려드렸다 — 건너편 창 하나가 잠깐 밝아진다
  const offerPulse = together.offerPulse
  const seenOffer = useRef(offerPulse)
  useEffect(() => {
    if (offerPulse === seenOffer.current) return
    seenOffer.current = offerPulse
    if (sceneRef.current?.flare()) say('방금 누군가 기도를 올려드렸어요')
  }, [offerPulse, say])

  // ② 누군가 내 창을 보고 기도했다 — 창턱에 불빛 하나가 내려앉는다
  const blessPulse = together.blessPulse
  const seenBless = useRef(blessPulse)
  useEffect(() => {
    if (blessPulse === seenBless.current) return
    seenBless.current = blessPulse
    setGifts((g) => Math.min(GIFT_MAX, g + 1))
    say('누군가 당신의 창을 보고 기도했어요')
  }, [blessPulse, say])

  const leave = (leftLight: boolean) => {
    if (together.onExit) {
      setExit(null)
      together.onExit(leftLight)
      return
    }
    if (window.history.length > 1) navigate(-1)
    else navigate('/')
  }

  const close = () => {
    // 나가기 전에 한 번 묻는다 — 다음 사람을 위해 불을 켜두고 갈지.
    // 잠깐 들렀다 나가는 길, 이미 켜둔 뒤에는 묻지 않는다(시연은 늘 묻는다)
    const stayed = Date.now() - enteredAt.current >= ASK_LIGHT_AFTER_MS
    if (canAct && !exit && !litOnce.current && (together.onExit || stayed)) {
      setExit('ask')
      return
    }
    leave(false)
  }

  // 물어보는 동안 기기 뒤로가기는 시트만 닫는다
  useModalBackButton(() => setExit(null), exit === 'ask')

  // 시트를 닫으면 공유 훅이 쌓아 둔 히스토리 한 칸을 비동기로 되돌린다 — 그게 끝난 뒤에 나가야
  // 뒤로가기가 시트 칸만 지우고 화면에 그대로 남는 일이 없다
  const leaveQuietly = () => {
    setExit(null)
    leaveTimer.current = window.setTimeout(() => leave(false), 120)
  }

  const leaveLight = () => {
    litOnce.current = true
    together.onLeaveLight()
    setExit('done')
    leaveTimer.current = window.setTimeout(() => leave(true), LEAVE_DONE_MS)
  }

  const toggleSound = () => {
    if (soundOn) ambience.pause()
    else ambience.play()
    setSoundOn(!soundOn)
  }

  const offer = () => {
    const ta = textareaRef.current
    const value = text.trim()
    if (!ta || !value) return
    const cs = getComputedStyle(ta)
    const rect = ta.getBoundingClientRect()
    const padL = parseFloat(cs.paddingLeft) || 0
    const padR = parseFloat(cs.paddingRight) || 0
    const padT = parseFloat(cs.paddingTop) || 0
    const fontSize = parseFloat(cs.fontSize) || 16
    const lineHeight = parseFloat(cs.lineHeight) || fontSize * 1.7
    sceneRef.current?.offer({
      text: value,
      left: rect.left + padL,
      top: rect.top + padT - ta.scrollTop,
      width: rect.width - padL - padR,
      font: `${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`,
      lineHeight,
      color: cs.color,
    })
    // 글상자에서는 즉시 지운다 — 이제 글은 장면 안에 있다
    setText('')
    ta.blur()
    // 올려드렸다는 것만 알린다 — 글은 어디로도 보내지 않는다
    setHeardCount(null)
    void together.onOffer().then(setHeardCount)
    setHeard(true)
    window.setTimeout(() => setHeard(false), HEARD_MS)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      offer()
    }
  }

  // ② 불 켜진 창을 누른다 — 버튼·글상자·나가기 시트 위가 아닐 때만
  const overChrome = (target: EventTarget) =>
    !!(target as HTMLElement).closest?.('.pr-top, .pr-compose, .pr-sheet-back')

  const onRootClick = (e: React.MouseEvent) => {
    if (!canAct || overChrome(e.target)) return
    const hit = sceneRef.current?.hitTest(e.clientX, e.clientY)
    if (hit == null) return
    sceneRef.current?.bless(hit)
    together.onBless()
    setOverWindow(false)
    say('그 창에 불빛을 건넸어요 · 누구인지는 서로 몰라요')
  }

  const onRootPointerMove = (e: React.PointerEvent) => {
    if (!canAct || e.pointerType !== 'mouse') return
    setOverWindow(!overChrome(e.target) && sceneRef.current?.hitTest(e.clientX, e.clientY) != null)
  }

  const sub = notice ?? vigilSub(vigil.others, kept, canAct)

  return (
    <div
      className={`pr-root is-window ${chromeHidden ? 'is-quiet' : ''} ${overWindow ? 'is-over-window' : ''}`}
      onPointerDown={wake}
      onClick={onRootClick}
      onPointerMove={onRootPointerMove}
    >
      <WindowScene ref={sceneRef} others={vigil.others} kept={kept} />

      {/* 위 — 닫기 · 제목 · 빗소리 */}
      <header className="pr-top pr-chrome">
        <button type="button" className="pr-icon-btn" onClick={close} aria-label="닫기">
          <span className="material-icons-outlined">close</span>
        </button>
        <h1 className="pr-title font-serif-kr">창가에서</h1>
        <button
          type="button"
          className={`pr-icon-btn ${soundOn ? 'is-on' : ''}`}
          onClick={toggleSound}
          aria-pressed={soundOn}
          aria-label={soundOn ? '빗소리 끄기' : '빗소리 켜기'}
        >
          <span className="material-icons-outlined">{soundOn ? 'volume_up' : 'volume_off'}</span>
        </button>
      </header>

      {/* 말씀 ↔ 올려드린 뒤 한 줄 — 같은 자리에서 교차한다. 자리는 장면마다 다르다 */}
      <div className="pr-under">
        <p className={`pr-verse font-serif-kr pr-chrome-soft ${heard ? 'is-away' : ''}`}>
          {VERSE}
          <span>{VERSE_REF}</span>
        </p>
        <div className={`pr-heard ${heard ? 'is-shown' : ''}`} aria-live="polite">
          {heard && (
            <>
              <p className="font-serif-kr">주님만 읽으셨어요</p>
              <span>김이 다시 서리면 이 글도 사라져요 · 어디에도 남지 않아요</span>
              {heardCount != null && (
                <span className="pr-heard-count font-serif-kr">
                  {heardCount <= 1
                    ? '오늘 밤 이 창가의 첫 기도예요'
                    : `오늘 밤 이 창가에서 ${heardCount}번째로 올라간 기도예요`}
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* 창턱 바로 위 — 함께 깨어 있는 사람 + 함께 소식 한 줄 */}
      <p className={`pws-vigil font-serif-kr pr-chrome-soft ${notice ? 'has-notice' : ''}`} aria-live="polite">
        <span className="pws-vigil-dot" aria-hidden />
        {vigilLine(vigil.others, vigil.mine, kept)}
        {/* 줄 자리는 늘 잡아 둔다 — 소식이 뜰 때 윗줄이 밀리지 않게 */}
        <span key={sub} className={`pws-vigil-sub is-reserved ${notice ? 'is-notice' : ''}`}>
          {sub}
        </span>
      </p>

      {/* 창턱에 내려앉은 불빛 — 누군가 내 창을 보고 기도할 때마다 하나씩 */}
      {gifts > 0 && (
        <div className="pws-gifts" aria-hidden>
          {Array.from({ length: gifts }, (_, i) => (
            <span key={i} className="pws-gift" />
          ))}
        </div>
      )}

      {/* 아래 — 쓰고 올려드리기 */}
      <div className="pr-compose pr-chrome">
        <div className="pr-compose-card">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={wake}
            onKeyDown={onKeyDown}
            rows={3}
            maxLength={600}
            placeholder="말로 꺼내지 못한 기도를 창에 적어 보세요"
            className="pr-textarea font-serif-kr"
            aria-label="올려드릴 기도"
          />
          <div className="pr-compose-foot">
            <span className="pr-compose-note">
              <span className="material-icons-outlined">lock</span>
              저장되지 않아요 · 누구에게도 보이지 않아요
            </span>
            <button type="button" className="pr-offer-btn" onClick={offer} disabled={!text.trim()}>
              올려드리기
            </button>
          </div>
        </div>
      </div>

      {/* 나가기 전 — 다음 사람을 위해 불을 켜두고 갈지 */}
      {exit && (
        <div className="pr-sheet-back" onClick={() => exit === 'ask' && setExit(null)}>
          <div className="pr-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            {exit === 'ask' ? (
              <>
                <span className="pr-sheet-lamp" aria-hidden />
                <p className="pr-sheet-title font-serif-kr">다음에 올 사람을 위해 불을 켜두고 갈까요?</p>
                <p className="pr-sheet-desc">혼자 들어온 누군가가, 건너편에 켜진 창 하나를 보게 돼요</p>
                <div className="pr-sheet-actions">
                  <button type="button" className="pr-sheet-primary" onClick={leaveLight}>
                    켜두고 갈게요
                  </button>
                  <button type="button" className="pr-sheet-ghost" onClick={leaveQuietly}>
                    그냥 나갈게요
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="pr-sheet-lamp is-lit" aria-hidden />
                <p className="pr-sheet-title font-serif-kr">불을 켜두었어요</p>
                <p className="pr-sheet-desc">다음에 오는 사람은 혼자가 아닐 거예요</p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default PrayerRest
