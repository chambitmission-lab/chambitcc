import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useEscapeKey } from '../../hooks/useEscapeKey'
import { safeStorage } from '../../utils/safeStorage'
import { useLocation, useNavigate } from 'react-router-dom'
import { feedbackHref } from '../../utils/feedbackContext'
import { Sparkle, Check } from '../icons/phosphor'
import { chatViewerKey, getChatbotGreeting, prefetchChatbotGreeting, sendChatbotFeedback, sendChatbotMessage } from '../../api/chatbot'
import { tryGlossaryReply } from './localGlossary'
import type { ChatAction, ChatContext, ChatReply } from '../../types/chatbot'
import { useModalBackButton } from '../../hooks/useModalBackButton'
import { isRoutePreloaded, preloadRoute } from '../../utils/routePreload'
import { OPEN_CHATBOT_EVENT } from '../command/commandEvents'
// 환영 장면은 패널을 열어야 보인다 — lazy 로 분리해 위젯 버튼만 첫 로드에 남긴다.
// 다만 import 는 인사 API 응답을 기다리지 않고 버튼에 손이 갈 때(hover/pointerdown)·여는 즉시 시작한다 —
// 첫 오픈이 "인사 왕복 → 청크 왕복" 직렬이라 두 배로 길었다. 같은 모듈 promise 라 lazy 가 그대로 받아 쓴다.
const loadWelcomeScene = () => import('./WelcomeScene')
const WelcomeGreet = lazy(() => loadWelcomeScene().then((m) => ({ default: m.WelcomeGreet })))
const WelcomeSheet = lazy(() => loadWelcomeScene().then((m) => ({ default: m.WelcomeSheet })))
import { RECOMMENDED } from './recommended'
import { SCENE_IMAGE, SEASON_TONE, currentNaturalSeason, preloadScene, sceneDateLine, useSceneReady } from './seasonScene'
import { useTheme } from '../../contexts/ThemeContext'
import { useChatbotHidden, hideChatbot, hideChatbotForever, showChatbot } from './chatbotVisibility'
import './chatbot.css'
import { ensureFontFamily } from '../../utils/deferredFonts'
import { FEED_TEXT_SCALES, setFeedTextScale, useFeedTextScale, type FeedTextScale } from '../../utils/feedTextScale'

// 손글씨 서체는 이 화면이 쓸 때만 받는다 (src/utils/deferredFonts.ts)
ensureFontFamily('nanumPen')
import avatarDefault from './img/default.webp'
import { BotBubble, TypingDots, WelcomeSheetSkeleton, WelcomeWakeGreet } from './ChatBubbles'

// 규칙 기반 교회 챗봇 "참빛 말씀비서" — 전역 플로팅 위젯.
// 대화 상태는 이 컴포넌트(항상 마운트)에 남아 패널을 닫아도 유지된다.

type Msg =
  | { id: number; role: 'user'; text: string; at: Date }
  // question = 이 답을 부른 사용자 질문 — 있으면 말풍선 아래 👍/👎 를 그린다(인사·도움말·폴백 제외)
  | { id: number; role: 'bot'; reply: ChatReply; question?: string }

let nextId = 1

// 페이지 스크롤 위치 — html/body에 overflow-x:hidden이 걸려 실제 스크롤러가 body다
const scrollTop = () =>
  window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0

/** 사용자 메시지 옆에 붙는 시각 — "오후 8:30" */
const timeLabel = (d: Date) => {
  const h = d.getHours()
  const m = d.getMinutes().toString().padStart(2, '0')
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}`
}

// ── PC(lg+) 노안 배려 ─────────────────────────────────────────
// 글씨 크기는 기도 피드와 같은 저장소(utils/feedTextScale)를 쓴다 — 한 번 키우면 피드·참비가 함께 따라온다.
// 실제 크기는 chatbot.css 의 `.cb-panel[data-cb-scale]` lg 블록이 <html data-text-scale> 의 --pc-zoom 을
// --cbs 배율로 받아 계산한다 — 패널은 구독하지 않고 속성은 "PC 규칙 적용" 표지로만 둔다. 모바일은 그대로.
const SCALE_GLYPH_PX: Record<FeedTextScale, number> = { base: 13, large: 16, xlarge: 19 }
const SCALE_NAME: Record<FeedTextScale, string> = { base: '글씨 보통', large: '글씨 크게', xlarge: '글씨 아주 크게' }

// 넓게 보기 — 코너 패널 대신 화면 가운데 큰 창. 이 기기에만 기억한다.
const WIDE_KEY = 'chatbot-wide'
const readWide = () => safeStorage.get(WIDE_KEY) === '1'

const isDesktop = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches

const ScaleToggle = () => {
  const scale = useFeedTextScale()
  return (
    <div role="group" aria-label="글씨 크기" className="cb-scale hidden lg:flex">
      {FEED_TEXT_SCALES.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => setFeedTextScale(s)}
          aria-pressed={scale === s}
          aria-label={SCALE_NAME[s]}
          title={SCALE_NAME[s]}
          className="cb-scale-btn focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
          style={{ fontSize: SCALE_GLYPH_PX[s] }}
        >
          가
        </button>
      ))}
    </div>
  )
}

// 퇴장 애니메이션 길이(chatbot.css cb-pop-out) — animationend 가 안 오는 경우(motion-reduce)의 보험
const CLOSE_MS = 200

const ChatbotWidget = () => {
  const [open, setOpen] = useState(false)
  // 닫히는 중 — open 은 false 지만 패널을 한 박자 더 그려 페이드아웃한다
  const [closing, setClosing] = useState(false)
  const closeTimerRef = useRef<number | null>(null)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const greetedRef = useRef(false)
  // 인사를 받을 때의 사람 — 로그인·로그아웃·계정 전환을 알아채 이전 사람의 개인 답을 지운다
  const greetedWhoRef = useRef<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const [wide, setWide] = useState(readWide)
  const toggleWide = useCallback(() => {
    setWide((v) => {
      safeStorage.set(WIDE_KEY, v ? '0' : '1') // 기억만 못 할 뿐 화면은 바뀐다
      return !v
    })
  }, [])

  // 창가 풍경 그림 — 버튼에 손이 갈 때(hover/pointerdown) 청크와 함께 미리 받아 디코드해 둔다.
  // 패널이 뜬 뒤에 받기 시작하면 바탕이 한 박자 늦게 붙어 이질감이 났다. 계절별 색은 chatbot.css .cb-panel[data-cb-season]
  const { theme } = useTheme()
  const sceneSeason = currentNaturalSeason()
  const sceneUrl = SCENE_IMAGE[sceneSeason][theme === 'dark' ? 'night' : 'day']
  const sceneReady = useSceneReady(sceneUrl, open)
  const warmWelcome = useCallback(() => {
    void loadWelcomeScene()
    void preloadScene(sceneUrl)
  }, [sceneUrl])

  // 인증 화면, 명단 투표(로그인 없이 쓰는 화면)에서는 위젯을 숨긴다
  const hidden = ['/login', '/register', '/oauth/kakao'].includes(location.pathname) || location.pathname.startsWith('/vote')

  // 닫기 — 즉시 언마운트하지 않고 퇴장 애니메이션(is-closing)을 재생한 뒤 내린다.
  // 모든 닫기 경로(×, 배경, Escape, 뒤로가기, 링크 이동)가 이 함수를 지난다.
  const finishClose = useCallback(() => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = null
    setClosing(false)
  }, [])
  const closePanel = useCallback(() => {
    setOpen(false)
    setClosing(true)
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = window.setTimeout(finishClose, CLOSE_MS + 40)
  }, [finishClose])
  const openPanel = useCallback(() => {
    finishClose()
    setOpen(true)
  }, [finishClose])
  useEffect(() => () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
  }, [])

  // 마지막 맥락 — 맥락이 실린 답(장·절·광고 목록·설교 목록)이 올 때 갈아 끼우고, 다음 질문에 되돌려 보낸다.
  // 맥락 없는 답(예배 시간 등)이 끼어도 지우지 않되, 봇 답 6번이 지나면 묵은 것으로 보고 버린다 — "다음 장"이
  // 한참 전 장으로 튀지 않게. "새로 시작"은 비운다
  const lastContextRef = useRef<{ ctx: ChatContext; turn: number } | null>(null)
  const botTurnRef = useRef(0)
  const CONTEXT_MAX_AGE_TURNS = 6
  const appendReplies = useCallback((replies: ChatReply[], question?: string) => {
    botTurnRef.current += 1
    const withCtx = [...replies].reverse().find((r) => r.context)
    if (withCtx?.context) lastContextRef.current = { ctx: withCtx.context, turn: botTurnRef.current }
    setMsgs((prev) => [
      ...prev,
      ...replies.map((reply) => ({ id: nextId++, role: 'bot' as const, reply, question })),
    ])
  }, [])
  const currentContext = useCallback((): ChatContext | null => {
    const last = lastContextRef.current
    if (!last || botTurnRef.current - last.turn >= CONTEXT_MAX_AGE_TURNS) return null
    return last.ctx
  }, [])

  // 인사 + 메뉴 — 처음 열 때, 그리고 "새로 시작"에서 다시 받아온다
  const loadGreeting = useCallback(() => {
    greetedRef.current = true
    greetedWhoRef.current = chatViewerKey()
    warmWelcome()
    setLoading(true)
    getChatbotGreeting()
      .then((res) => appendReplies(res.replies))
      .catch(() =>
        appendReplies([
          {
            kind: 'fallback',
            text: '지금은 연결이 원활하지 않아요. 잠시 후 다시 열어주세요.',
            verses: [],
            actions: [],
            expression: 'sorry',
          },
        ]),
      )
      .finally(() => setLoading(false))
  }, [appendReplies, warmWelcome])

  useEffect(() => {
    if (!open || greetedRef.current) return
    loadGreeting()
  }, [open, loadGreeting])

  // 계정이 바뀌었으면(로그인 화면을 다녀오면 라우트가 바뀐다) 대화를 비운다 — 인사의 이름·브리핑,
  // "내 기도" 같은 답이 다음 사람 화면에 남지 않게. 열려 있으면 새 사람 기준으로 다시 인사한다
  useEffect(() => {
    if (!greetedRef.current || greetedWhoRef.current === chatViewerKey()) return
    setMsgs([])
    greetedRef.current = false
    if (open) loadGreeting()
  }, [open, location.pathname, loadGreeting])

  // 외부(⌘K 팔레트 등)에서 "참비에게 물어보기" — 패널을 열고, 인사가 끝나면 질문을 보낸다
  const pendingRef = useRef<string | null>(null)
  useEffect(() => {
    const onOpen = (e: Event) => {
      const message = (e as CustomEvent<{ message?: string }>).detail?.message?.trim()
      if (message) pendingRef.current = message
      openPanel()
    }
    window.addEventListener(OPEN_CHATBOT_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_CHATBOT_EVENT, onOpen)
  }, [openPanel])

  // 모바일에서 아래로 스크롤하는 동안 FAB을 오른쪽으로 접어둔다 — 읽는 화면을 가리지 않게.
  // 위로 올리거나 최상단이면 다시 나온다. PC(lg+)는 코너 위젯이라 항상 노출.
  // 이 앱의 실제 스크롤러는 window가 아니라 body(ScrollRestoration 주석 참고)라
  // scroll은 document에서 capture로 받고 위치도 body/html 기준으로 읽는다.
  const [tucked, setTucked] = useState(false)
  useEffect(() => {
    setTucked(false)
    if (open) return
    let last = scrollTop()
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const y = scrollTop()
        const delta = y - last
        if (Math.abs(delta) < 6) return
        last = y
        setTucked(y > 140 && delta > 0)
      })
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true })
      if (raf) cancelAnimationFrame(raf)
    }
  }, [open, location.pathname])

  // FAB 숨기기 — 롱프레스(모바일)/hover(PC)로 × 배지를 꺼내 누른다.
  // 기본은 이번 방문만 숨김이라 새로고침하면 참비가 다시 나온다(chatbotVisibility 참고).
  const fabHidden = useChatbotHidden()
  const [peek, setPeek] = useState(false)      // × 배지 노출
  const [snack, setSnack] = useState(false)    // 숨긴 직후 되돌리기 스낵바
  const pressRef = useRef<number | null>(null)
  const longPressedRef = useRef(false)

  // 롱프레스 0.45초 → × 배지. 손을 떼면 타이머만 정리하고 배지는 남긴다.
  const startPress = useCallback(() => {
    if (!greetedRef.current) {
      prefetchChatbotGreeting()
    }
    warmWelcome()
    longPressedRef.current = false
    pressRef.current = window.setTimeout(() => {
      longPressedRef.current = true
      setPeek(true)
    }, 450)
  }, [warmWelcome])
  const endPress = useCallback(() => {
    if (pressRef.current) window.clearTimeout(pressRef.current)
    pressRef.current = null
  }, [])
  useEffect(() => () => endPress(), [endPress])

  // 배지를 꺼낸 채 방치하면 4초 뒤 다시 접는다 (모바일에는 hover-out 이 없다)
  useEffect(() => {
    if (!peek) return
    const t = window.setTimeout(() => setPeek(false), 4000)
    return () => window.clearTimeout(t)
  }, [peek])

  // 스낵바는 7초 뒤 스스로 사라진다 — 그대로 두면 "이번 방문만 숨김"이 유지된다
  useEffect(() => {
    if (!snack) return
    const t = window.setTimeout(() => setSnack(false), 7000)
    return () => window.clearTimeout(t)
  }, [snack])

  const dismissFab = useCallback(() => {
    setPeek(false)
    hideChatbot()
    setSnack(true)
  }, [])

  // 인사 한 통만 있고 아직 대화가 없으면 = 환영 화면
  const welcomeReply =
    msgs.length === 1 && msgs[0].role === 'bot' && msgs[0].reply.actions.length >= 2
      ? msgs[0].reply
      : null
  // 첫 인사를 기다리는 중 — 대화가 비어 있는 동안은(여는 첫 프레임 포함, loading 이 켜지기 전에도) 웰컴 틀을 그린다.
  // 전에는 loading 을 함께 봐서 첫 프레임이 대화 크롬 → 뼈대 → 창가 풍경으로 세 번 바뀌었다
  const welcomePending = msgs.length === 0
  // 창가 풍경 틀(계절 바탕·투명 헤더·그림)은 인사를 기다리는 동안에도 같은 모양 — 응답이 와도 바탕이 다시 깔리지 않는다
  const welcomeChrome = welcomeReply !== null || welcomePending

  // 새 메시지·로딩 변화 시 맨 아래로 (환영 화면은 씬이 보이도록 맨 위)
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = welcomeChrome ? 0 : el.scrollHeight
  }, [msgs, loading, open, welcomeChrome, wide])

  // PC 는 열자마자 바로 타이핑할 수 있게 입력창에 포커스 (모바일은 키보드가 화면을 덮으니 하지 않는다)
  useEffect(() => {
    if (open && isDesktop()) inputRef.current?.focus({ preventScroll: true })
  }, [open])

  // 새로 시작 — 대화를 비우고 인사(웰컴 화면)부터 다시 받는다
  const restart = useCallback(() => {
    if (loading) return
    setMsgs([])
    lastContextRef.current = null
    loadGreeting()
  }, [loading, loadGreeting])

  // 뒤로가기(안드로이드/브라우저)는 앱 종료·페이지 이동 대신 패널만 닫는다
  useModalBackButton(closePanel, open)

  useEscapeKey(closePanel, open)

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || loading) return
      setMsgs((prev) => [...prev, { id: nextId++, role: 'user', text: trimmed, at: new Date() }])
      setInput('')
      setLoading(true)
      try {
        // 성경 사전이 답할 수 있는 질문("바리새인이 뭐야")은 서버 왕복 없이 바로 답한다
        const local = await tryGlossaryReply(trimmed)
        if (local) {
          appendReplies([local], trimmed)
          return
        }
        const res = await sendChatbotMessage(trimmed, currentContext())
        appendReplies(res.replies, trimmed)
      } catch {
        appendReplies([
          {
            kind: 'fallback',
            text: '메시지를 전달하지 못했어요. 네트워크를 확인하고 다시 시도해 주세요.',
            verses: [],
            actions: [],
            expression: 'sorry',
          },
        ])
      } finally {
        setLoading(false)
        inputRef.current?.focus()
      }
    },
    [loading, appendReplies, currentContext],
  )

  // 보류된 외부 질문은 인사(greeting) 로딩이 끝난 뒤 보낸다
  useEffect(() => {
    if (!open || loading || !pendingRef.current) return
    const msg = pendingRef.current
    pendingRef.current = null
    void send(msg)
  }, [open, loading, send])

  // 링크 이동 — 라우터(v7)는 화면 전환을 startTransition 으로 돌려 lazy 청크가 올 때까지 이전 화면을
  // 붙잡는다. 패널부터 닫으면 그 사이 뒤의 화면(예: 프로필)이 드러나 "프로필 갔다가 /growth" 처럼
  // 두 번 이동해 보였다 — 청크를 먼저 받고, 라우트를 바꾼 다음 패널을 걷는다. 패널은 퇴장
  // 애니메이션(closePanel) 동안 남아 있어 그 아래서 새 화면이 자리 잡고, 걷히면서 바로 드러난다
  // ("패널 닫힘 → 잠깐 이전 화면 → 새 화면" 두 박자가 아니라 한 동작). 받는 동안 연타는 한 번만.
  const linkPendingRef = useRef(false)
  const onAction = useCallback(
    async (a: ChatAction) => {
      if (a.type === 'link') {
        if (linkPendingRef.current) return
        // 의견 보내기는 참비를 연 화면을 함께 싣는다 — "어느 화면에서 그랬는지"를 성도가 적지 않아도 되게
        const to = a.value === '/feedback' ? feedbackHref(location.pathname, location.search) : a.value
        linkPendingRef.current = true
        try {
          if (!isRoutePreloaded(to)) await preloadRoute(to)
        } finally {
          linkPendingRef.current = false
        }
        // 패널이 쌓아 둔 뒤로가기 엔트리(같은 화면)를 목적지로 바꿔 끼운다 — push 하면 그 엔트리가
        // 고아로 남아 목적지에서 뒤로가기를 두 번 눌러야 원래 화면으로 돌아간다
        const replace = window.history.state?.modalBack != null
        navigate(to, { replace })
        closePanel()
      } else {
        void send(a.value)
      }
    },
    [navigate, send, closePanel, location.pathname, location.search],
  )

  if (hidden) return null

  return (
    <>
      {/* 플로팅 버튼 — 모바일에선 하단 독 위, 데스크톱에선 우하단.
          롱프레스(모바일)/hover(PC)로 × 배지가 나오고, 누르면 이번 방문 동안 숨긴다 */}
      {!open && !closing && !fabHidden && (
        <div
          className={`cb-fab-wrap fixed right-4 bottom-[calc(6.25rem+env(safe-area-inset-bottom)+var(--chat-fab-lift,0rem))] lg:bottom-6 lg:right-6 z-[95] transition-[bottom,transform,opacity] duration-300 motion-reduce:transition-none ${
            tucked ? 'translate-x-[130%] opacity-0 pointer-events-none' : ''
          } lg:translate-x-0 lg:opacity-100 lg:pointer-events-auto ${peek ? 'is-peek' : ''}`}
        >
          <button
            type="button"
            aria-label="참비 챗봇 열기"
            onClick={() => {
              // 롱프레스로 배지를 꺼낸 직후의 클릭은 패널을 열지 않는다
              if (longPressedRef.current) {
                longPressedRef.current = false
                return
              }
              openPanel()
            }}
            onPointerDown={startPress}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'mouse') return
              if (!greetedRef.current) prefetchChatbotGreeting()
              warmWelcome()
            }}
            onPointerUp={endPress}
            onPointerLeave={endPress}
            onPointerCancel={endPress}
            onContextMenu={(e) => e.preventDefault()}
            className="cb-fab block h-14 w-14 overflow-hidden rounded-full shadow-lg ring-2 ring-white/25 transition-transform duration-200 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand motion-reduce:transition-none"
          >
            <img src={avatarDefault} alt="" className="h-full w-full object-cover" draggable={false} />
          </button>

          <button
            type="button"
            aria-label="참비 숨기기"
            title="숨기기"
            onClick={dismissFab}
            className="cb-fab-x focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
          >
            <svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}

      {/* 숨긴 직후 스낵바 — 되돌리기 / 계속 숨기기(기기 영구) */}
      {snack && (
        <div className="cb-snack" role="status">
          <div className="cb-snack-text">
            <strong>참비를 숨겼어요</strong>
            <span>새로고침하면 다시 나와요</span>
          </div>
          <div className="cb-snack-actions">
            <button
              type="button"
              className="cb-snack-btn"
              onClick={() => {
                hideChatbotForever()
                setSnack(false)
              }}
            >
              계속 숨기기
            </button>
            <button
              type="button"
              className="cb-snack-btn is-primary"
              onClick={() => {
                showChatbot()
                setSnack(false)
              }}
            >
              되돌리기
            </button>
          </div>
        </div>
      )}

      {/* 뒤 배경 딤+블러 — 해석 패널과 같은 문법. 탭하면 닫힌다.
          PC(lg+)는 코너 위젯이라 화면 전체를 어둡게 하지 않는다 — 넓게 보기일 때만 딤.
          z 는 모바일 하단 독(NewHome .bottom-dock-anchor z-100)보다 위여야 독까지 덮인다 —
          98/99 였을 때 독만 딤 위로 떠 활성처럼 보였다. 헤더 메뉴 드로어(z-105)보다는 아래. */}
      {(open || closing) && (
        <div
          className={`cb-backdrop ${closing ? 'is-closing' : ''} fixed inset-0 z-[102] bg-black/55 backdrop-blur-[2px] ${wide ? 'lg:bg-black/40' : 'lg:hidden'}`}
          onClick={closePanel}
          aria-hidden="true"
        />
      )}

      {/* 채팅 패널 — 닫히는 동안(closing)도 한 박자 남아 페이드아웃한다 */}
      {(open || closing) && (
        <div
          role="dialog"
          aria-label="참비"
          aria-hidden={closing || undefined}
          data-cb-scale="" /* 값 없음 — 배율은 <html data-text-scale> 에서 CSS 로 상속 */
          onAnimationEnd={(e) => {
            if (closing && e.target === e.currentTarget) finishClose()
          }}
          data-cb-season={welcomeChrome ? sceneSeason : undefined}
          className={`cb-panel ${wide ? 'is-wide' : ''} ${closing ? 'is-closing' : ''} ${welcomeChrome ? `is-season is-tone-${SEASON_TONE}` : ''} fixed z-[103] left-2 right-2 sm:left-auto sm:right-4 lg:right-6 bottom-[calc(6.75rem+env(safe-area-inset-bottom))] lg:bottom-6 sm:w-[380px] h-[min(600px,calc(100dvh-8.5rem))] flex flex-col overflow-hidden rounded-2xl border border-border-light dark:border-border-dark bg-surface shadow-2xl animate-pop-in motion-reduce:animate-none`}
        >
          {/* 창가 풍경 '그림 비침' 톤 — 디지털 주보 히어로(bulletinShelf .bsf-amb)와 같은 Apple Music 문법:
              그림을 크게 흐려 채도를 올려 깔고, 다 받은 뒤에 서서히 켠다(그 전엔 그림 땅빛 바탕).
              미리 받아 둔 그림이면(sceneReady) 첫 프레임부터 켜진 채로 뜬다 */}
          {welcomeChrome && SEASON_TONE === 'blur' && (
            <img src={sceneUrl} alt="" aria-hidden className={`cb-panel-amb ${sceneReady ? 'is-ready' : ''}`} />
          )}
          {/* 헤더 — 웰컴 화면에선 배경과 한 덩어리(투명), 대화 중엔 흰 크롬 */}
          <div
            className={`flex items-center justify-between px-3.5 py-3 ${
              welcomeChrome ? 'cb-header-welcome' : 'cb-header-welcome cb-header-chat'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="cb-spark" aria-hidden>
                <Sparkle size={20} weight="duotone" />
              </span>
              <p className="cb-title m-0">참비</p>
              <span className="cb-online">온라인</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ScaleToggle />
              <button
                type="button"
                aria-label={wide ? '작게 보기' : '넓게 보기'}
                aria-pressed={wide}
                title={wide ? '작게 보기' : '넓게 보기'}
                onClick={toggleWide}
                className="cb-hbtn cb-hbtn-wide focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              >
                {wide ? (
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
                    <path d="M8 3v5H3M12 17v-5h5M8 8 2.5 2.5M12 12l5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden>
                    <path d="M12 3h5v5M8 17H3v-5M17 3l-5.5 5.5M3 17l5.5-5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
              {!welcomeChrome && (
                <button
                  type="button"
                  aria-label="대화 새로 시작"
                  title="새로 시작"
                  onClick={restart}
                  className="cb-hbtn focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                    <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    <path d="M13.6 2.6v3.2h-3.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
              <button
                type="button"
                aria-label="챗봇 닫기"
                onClick={closePanel}
                className="cb-hbtn focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              >
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M2.5 2.5l11 11M13.5 2.5l-11 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          </div>

          {/* 메시지 목록 */}
          <div
            ref={listRef}
            className={`flex-1 overflow-y-auto flex flex-col ${welcomeChrome ? '' : 'cb-chat gap-3.5 px-3.5 py-4'}`}
          >
            {welcomeChrome ? (
              // 창가 풍경 틀 — 그림·인사 자리·시트는 인사를 기다리는 동안에도 같은 DOM 이라 등장 연출이 한 번만 돈다.
              // 응답·청크가 오면 틀 안의 내용만 바뀐다(자는 참비 → 깨어난 참비)
              <div className="cb-welcome cb-sw" aria-busy={welcomeReply ? undefined : true}>
                <div
                  className={`cb-sw-scene ${sceneReady ? 'is-ready' : ''}`}
                  style={{ backgroundImage: `url(${sceneUrl})` }}
                  aria-hidden
                />
                <section className="cb-sw-greet">
                  <span className="cb-sw-date">{sceneDateLine()}</span>
                  {welcomeReply ? (
                    <Suspense fallback={<WelcomeWakeGreet />}>
                      <WelcomeGreet reply={welcomeReply} />
                    </Suspense>
                  ) : (
                    <WelcomeWakeGreet />
                  )}
                </section>
                <div className="cb-sw-sheet">
                  {welcomeReply ? (
                    <Suspense fallback={<WelcomeSheetSkeleton />}>
                      <WelcomeSheet reply={welcomeReply} onAction={onAction} onAsk={(q) => void send(q)} />
                    </Suspense>
                  ) : (
                    <WelcomeSheetSkeleton />
                  )}
                </div>
              </div>
            ) : (
              msgs.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="self-end flex items-end gap-2 max-w-[88%]">
                    <span className="cb-user-meta">
                      {timeLabel(m.at)} <Check size={12} weight="bold" />
                    </span>
                    <div className="cb-user-msg">{m.text}</div>
                  </div>
                ) : (
                  <BotBubble
                    key={m.id}
                    reply={m.reply}
                    onAction={onAction}
                    onRate={
                      m.question
                        ? (helpful) =>
                            sendChatbotFeedback({
                              message: m.question as string,
                              helpful,
                              kind: m.reply.kind,
                              answer: m.reply.text ?? undefined,
                            })
                        : undefined
                    }
                  />
                ),
              )
            )}
            {loading && !welcomePending && <div className={welcomeReply ? 'px-3 py-3' : ''}><TypingDots /></div>}
          </div>

          {/* 입력창 */}
          <form
            className={`cb-inputbar flex items-center gap-2 px-3 py-2.5 ${welcomeChrome ? 'is-welcome' : ''}`}
            onSubmit={(e) => {
              e.preventDefault()
              void send(input)
            }}
          >
            <span className="cb-spark cb-spark-input" aria-hidden>
              <Sparkle size={18} weight="duotone" />
            </span>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="궁금한 것을 물어보세요..."
              maxLength={300}
              // min-w-0 필수: input 은 size 속성(기본 20자) 기준 고유 폭이 있어 min-width:auto 로는
              // 좁은 화면에서 줄어들지 않는다 → 행이 넘쳐 전송 버튼이 패널(overflow-hidden) 밖으로 잘렸다
              className="cb-input min-w-0 flex-1 rounded-full bg-surface-container px-4 py-2.5 text-[14px] text-ink placeholder:text-ink-muted outline-none border border-transparent transition-[border-color,box-shadow] duration-200 focus:border-[rgba(49,130,246,0.4)] focus:shadow-[0_0_0_3px_var(--brand-soft-strong),0_0_14px_var(--brand-glow)]"
            />
            <button
              type="submit"
              aria-label="보내기"
              disabled={!input.trim() || loading}
              className="cb-send flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-brand-on shadow-[0_3px_10px_var(--brand-soft-strong)] transition-opacity disabled:opacity-40 disabled:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
              style={{ background: 'var(--brand)' }}
            >
              <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden>
                <path
                  d="M17.5 10 3.2 3.6a.4.4 0 0 0-.55.5L4.6 10l-1.95 5.9a.4.4 0 0 0 .55.5Z"
                  fill="currentColor"
                />
                <path d="M4.6 10h6.6" stroke="var(--brand)" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </button>
          </form>
          {welcomeReply && (
            <div className="cb-chips">
              {RECOMMENDED.map((q) => (
                <button key={q} type="button" className="cb-chip" onClick={() => void send(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )
}

export default ChatbotWidget
