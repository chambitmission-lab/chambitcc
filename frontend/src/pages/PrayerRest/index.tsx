// 기도멍 — 비 오는 밤 창가. 타이머도, 목표도, 기록도 없는 곳.
//
// 김 서린 창을 바라보며 머물고, 말 못 한 기도를 써서 올려드리면 유리에 손가락 글씨로 나타났다가
// 다시 서리는 김에 지워진다. 쓴 글은 저장하지도, 서버로 보내지도 않는다.
// 건너편 아파트에 불 켜진 창 하나하나가 지금 함께 머무는 사람이다(숫자만, 신원 없음).
//
// 직접 쓰기(2026-12-10) — 유리를 끌면 손가락·펜·마우스 획이 김을 닦는다. 손을 떼고 잠시 조용하면
// 올려드린 것으로 보고, 획은 장면 캔버스에만 있다가 김과 함께 사라진다(점 기록도 남기지 않는다).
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
// 유리에 쓰다 손을 떼고 이만큼 조용하면 올려드린 것으로 본다
const INK_SEAL_MS = 3000
// 이만큼은 끌어야 글씨다 — 그 안쪽은 누르기(불빛 건네기)
const TAP_SLOP_PX = 6

const VERSE = '시시로 저를 의지하고 그 앞에 마음을 토하라'
const VERSE_REF = '시편 62:8'

/** 지금 때 — 장면은 늘 밤 창가지만, 문구는 들어온 시각을 따른다(아침 5~11시·오후 12~17시·밤 그 밖) */
const partOfDay = (d = new Date()) => {
  const h = d.getHours()
  if (h >= 5 && h < 12) return { now: '오늘 아침', calm: '고요한 아침이에요' }
  if (h >= 12 && h < 18) return { now: '오늘 오후', calm: '고요한 오후예요' }
  return { now: '오늘 밤', calm: '고요한 밤이에요' }
}

/** 함께 머무는 사람 한 줄 — 건너편 불 켜진 창이 곧 사람 수 */
const vigilLine = (others: number, mine: boolean, kept: number) => {
  const total = others + (mine ? 1 : 0)
  if (others === 0) {
    if (kept > 0) return '먼저 다녀간 누군가 당신을 위해 불을 켜두고 갔어요'
    const pod = partOfDay()
    return mine ? `${pod.now}, 당신이 먼저 이 창가에 왔어요` : pod.calm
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
  // 유리에 손으로 쓰는 중 — 버튼·글상자를 숨겨 창을 비워 준다
  const [writing, setWriting] = useState(false)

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
  const heardTimer = useRef<number | undefined>(undefined)
  const say = useCallback((msg: string) => {
    setNotice(msg)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_MS)
  }, [])
  useEffect(
    () => () => {
      window.clearTimeout(noticeTimer.current)
      window.clearTimeout(leaveTimer.current)
      window.clearTimeout(heardTimer.current)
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

  // 올려드렸다는 것만 알린다 — 글(글씨)은 어디로도 보내지 않는다
  const announceOffered = () => {
    setHeardCount(null)
    void together.onOffer().then(setHeardCount)
    setHeard(true)
    // 연달아 올려드리면 앞선 타이머가 새 안내를 일찍 끄지 않게 다시 건다
    window.clearTimeout(heardTimer.current)
    heardTimer.current = window.setTimeout(() => setHeard(false), HEARD_MS)
  }
  const announceRef = useRef(announceOffered)
  useEffect(() => {
    announceRef.current = announceOffered
  })

  const offer = () => {
    const ta = textareaRef.current
    const value = text.trim()
    if (!ta || !value) return
    sceneRef.current?.offer({ text: value })
    // 글상자에서는 즉시 지운다 — 이제 글은 장면 안에 있다
    setText('')
    ta.blur()
    announceOffered()
  }

  // ── 유리에 직접 쓰기 — 끌면 글씨, 제자리에서 누르면 불빛 건네기(쓰는 중에는 점).
  //    손을 떼고 잠시 조용하면 올려드린 것으로 본다. 획은 장면 캔버스에만 있다가 김과 함께 사라진다
  const inkPtr = useRef<{ id: number; x: number; y: number; started: boolean } | null>(null)
  const writingRef = useRef(false)
  const draggedRef = useRef(false)
  const sealTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(sealTimer.current), [])

  const beginWriting = () => {
    window.clearTimeout(sealTimer.current)
    if (writingRef.current) return
    writingRef.current = true
    setWriting(true)
    setOverWindow(false)
  }

  const scheduleSeal = () => {
    window.clearTimeout(sealTimer.current)
    sealTimer.current = window.setTimeout(() => {
      writingRef.current = false
      setWriting(false)
      if (sceneRef.current?.inkSeal()) announceRef.current()
      wake()
    }, INK_SEAL_MS)
  }

  const penPressure = (e: { pointerType: string; pressure: number }) =>
    e.pointerType === 'pen' ? Math.max(0.06, Math.min(1, e.pressure || 0.5)) : null

  const onRootPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    wake()
    if (inkPtr.current || exit || overChrome(e.target)) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (!sceneRef.current?.onGlass(e.clientX, e.clientY)) return
    // 다음 획을 준비하는 동안에는 올려드리지 않는다
    window.clearTimeout(sealTimer.current)
    inkPtr.current = { id: e.pointerId, x: e.clientX, y: e.clientY, started: false }
    draggedRef.current = false
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* 이미 끝난 포인터 */
    }
  }

  const onRootPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = inkPtr.current
    if (!p || p.id !== e.pointerId) return
    inkPtr.current = null
    if (p.started) {
      sceneRef.current?.inkEnd()
    } else if (writingRef.current && e.type === 'pointerup') {
      // 쓰는 중의 톡 — 마침표·점
      sceneRef.current?.inkBegin(p.x, p.y, penPressure(e))
      sceneRef.current?.inkEnd()
    }
    if (writingRef.current) scheduleSeal()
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
    // 글씨를 긋고 난 뒤의 클릭·쓰는 중의 톡은 불빛 건네기가 아니다
    if (draggedRef.current || writingRef.current) {
      draggedRef.current = false
      return
    }
    if (!canAct || overChrome(e.target)) return
    const hit = sceneRef.current?.hitTest(e.clientX, e.clientY)
    if (hit == null) return
    sceneRef.current?.bless(hit)
    together.onBless()
    setOverWindow(false)
    say('그 창에 불빛을 건넸어요 · 누구인지는 서로 몰라요')
  }

  const onRootPointerMove = (e: React.PointerEvent) => {
    const p = inkPtr.current
    if (p && p.id === e.pointerId) {
      const scene = sceneRef.current
      if (!scene) return
      if (!p.started) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < TAP_SLOP_PX) return
        p.started = true
        draggedRef.current = true
        beginWriting()
        scene.inkBegin(p.x, p.y, penPressure(e))
      }
      // 한 프레임에 묶여 온 점까지 다 받아야 빠르게 그어도 획이 각지지 않는다
      const ne = e.nativeEvent
      const batch = typeof ne.getCoalescedEvents === 'function' ? ne.getCoalescedEvents() : []
      for (const ev of batch.length ? batch : [ne]) scene.inkMove(ev.clientX, ev.clientY, penPressure(ev))
      return
    }
    if (!canAct || e.pointerType !== 'mouse' || writingRef.current) return
    setOverWindow(!overChrome(e.target) && sceneRef.current?.hitTest(e.clientX, e.clientY) != null)
  }

  const sub = notice ?? vigilSub(vigil.others, kept, canAct)

  return (
    <div
      className={`pr-root is-window ${chromeHidden || writing ? 'is-quiet' : ''} ${writing ? 'is-writing' : ''} ${overWindow ? 'is-over-window' : ''}`}
      onPointerDown={onRootPointerDown}
      onClick={onRootClick}
      onPointerMove={onRootPointerMove}
      onPointerUp={onRootPointerUp}
      onPointerCancel={onRootPointerUp}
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
                    ? `${partOfDay().now} 이 창가의 첫 기도예요`
                    : `${partOfDay().now} 이 창가에서 ${heardCount}번째로 올라간 기도예요`}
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
            placeholder="말로 꺼내지 못한 기도를 여기 적거나, 창에 손으로 직접 써 보세요"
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
