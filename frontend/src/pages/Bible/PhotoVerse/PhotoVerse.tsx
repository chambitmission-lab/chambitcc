import { Suspense, lazy, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { markPostcardSent } from '../../../components/share/sharePostcardsShared'
import type { ChangeEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { countPhotoVerse, fetchWallCard } from '../../../api/photoVerse'
import type { PhotoVerseEvent, WallCard } from '../../../api/photoVerse'
import { useLanguage } from '../../../contexts/LanguageContext'
import { useBibleBooks } from '../../../hooks/useBible'
import { useDailyVerse } from '../../../hooks/useDailyVerse'
import { useCurrentWeather } from '../../../hooks/useWeather'
import { isAuthenticated } from '../../../utils/auth'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import { KST_OFFSET_MS } from '../../../utils/kstTime'

// 카드 전용 서체(붓글씨·손글씨·날짜 스탬프)는 이 화면 청크가 로드될 때 받기 시작한다
ensureFontFamily('nanumBrush')
ensureFontFamily('nanumPen')
ensureFontFamily('orbitron')
import VersePickerSheet from './VersePickerSheet'
import { compactReference, getTodayRecommended } from './recommendedVerses'
import type { PickedVerse } from './recommendedVerses'
import { CARD_PRESETS } from './cardPresets'
import type { CardPreset } from './cardPresets'
import { CHURCH_PHOTO_BG_ID, CHURCH_SCENES, churchPlacement, churchSceneKey, churchSceneName, churchSceneSrc, todayChurchScene } from './canvas/churchScene'
import type { ChurchScene } from './canvas/churchScene'
import { BACKGROUNDS, DEFAULT_CARD_STYLE, INK_QUICK_Y, backgroundCss, createBackgroundImage, createCardCanvas, drawSlide, ensureCardFonts, measureImageLuminance } from './photoVerseCanvas'
import type { CardInk, CardRatioId, CardTextBg, CardTextureId, InkQuickPlace, VerseBackground, VerseCardStyle } from './photoVerseCanvas'
import { emptyInkPage, isInkPageEmpty, parseInkPageFile } from '../../Capsule/ink/inkModel'
import type { InkPage } from '../../Capsule/ink/inkModel'
import { PresetStrip } from './components/StyleStrips'
import DetailControls from './components/DetailControls'
import IntroScreen from './components/IntroScreen'
import LockScreenGuide from './components/LockScreenGuide'
import MotionCardSheet from './components/MotionCardSheet'
import KakaoPostcardSheet from './components/KakaoPostcardSheet'
import OccasionSection from './components/OccasionSection'
import PrintOverlay from './components/PrintOverlay'
import VerseEditSheet from './components/VerseEditSheet'
import { pickMotionMime } from './motionCard'
import { MAX_SLIDES, canSplit, splitIntoSlides, suggestedSlideCount } from './slides'
import { verseLinkFromRef } from './verseLink'
import { isResumable, loadDraft, loadInkDraft, saveDraft, saveInkDraft } from './draft'
import ContestInkImport from './components/ContestInkImport'
import { findOccasion } from './occasions'
import { pickMoment } from './momentVerses'
import type { Moment } from './momentVerses'
import type { CardOccasion } from './occasions'
import { IS_BETA } from '../../../config/site.mjs'
import { useRecentSermonPassage } from './churchVerses'
import type { SermonPassage } from './churchVerses'
import { PHOTO_VERSE_TEXTS } from './texts'
import { usePhotoGesture } from './usePhotoGesture'
import { useCardExport } from './useCardExport'
import { useDepthSubject } from './useDepthSubject'
import { useRemixOffer } from './useRemixOffer'
import { buildRemixLink, encodeRemix } from './remix'
import type { RemixStyle } from './remix'
import SermonReadyCard from './components/SermonReadyCard'
import WallSection from './components/WallSection'
import { READY_PRESET, READY_RATIO } from './sermonReady'
import type { ReadyAction } from './sermonReady'
import { useWallMutations } from './useWall'
import { drawPeriod, loadDrawn, seasonBgIds } from './verseDraw'
import type { DrawnVerse } from './verseDraw'
import KakaoIcon from '../../../components/icons/KakaoIcon'
import './PhotoVerse.css'

// 직접 쓰기 종이 — 손글씨 시트와 그 스타일은 쓸 때만 받는다
const InkWriteSheet = lazy(() => import('./components/InkWriteSheet'))
// 말씀 뽑기 — 카드 부채와 뒤집기 연출은 열 때만 받는다
const VerseDrawSheet = lazy(() => import('./components/VerseDrawSheet'))
// 교회 카드 벽 — 모아 보기와 걸기는 열 때만 받는다
const WallSheet = lazy(() => import('./components/WallSheet'))
const WallPostSheet = lazy(() => import('./components/WallPostSheet'))

// 미리보기는 화면용으로 캡 — 저장본·엽서 해상도는 useCardExport 가 정한다
const PREVIEW_MAX_SIDE = 1280
// 카드 벽에 거는 그림 — 휴대폰에서 크게 봐도 또렷하고, 올리는 데 오래 걸리지 않는 크기
const WALL_MAX_SIDE = 1280

// 우리 교회 말씀(설교 본문·올해의 말씀)으로 시작할 때의 룩 — 종이 배경 + 절기 에디션 프레임
const CHURCH_BG_ID = 'cream'
const CHURCH_PRESET_ID = 'season'

/** 한국 시간 기준 날짜 번호 — 상황별 말씀을 하루 단위로 돌려 쓴다 */
const kstDayNumber = (ms: number) => Math.floor((ms + KST_OFFSET_MS) / 86_400_000)


const PhotoVerse = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { language } = useLanguage()
  const lang: 'ko' | 'en' = language === 'en' ? 'en' : 'ko'

  // 다른 화면(예: 기도 완료)에서 말씀을, 설교 화면에서 본문을 미리 실어 보낼 수 있다
  // 필사대회 '내 사진 위에 올리기'는 말씀과 함께 내 글씨(획)를 실어 보낸다
  const routeState = location.state as { presetVerse?: PickedVerse; sermonPassage?: SermonPassage; inkPage?: unknown } | null
  const presetVerse = routeState?.presetVerse
  const routeSermon = routeState?.sermonPassage

  const [photo, setPhoto] = useState<{ url: string; img: HTMLImageElement } | null>(null)
  const [bgId, setBgId] = useState<string | null>(null)
  // 참빛교회 배경에서 고른 계절·낮밤 — null 이면 여는 그날의 장면
  const [churchScene, setChurchScene] = useState<ChurchScene | null>(null)
  const [verse, setVerse] = useState<PickedVerse | null>(
    presetVerse && presetVerse.text && presetVerse.refLabel ? presetVerse : null,
  )
  // 인트로 예시 카드에 쓰는 오늘의 말씀 — 피커의 피처드 카드와 같은 절
  const [todayVerse] = useState(() => getTodayRecommended(Date.now()))
  // 지난번에 만들던 카드 — 스타일은 곧바로 이어 쓰고, 말씀·배경은 '이어서 만들기'로 권한다
  const [draft] = useState(() => loadDraft())
  // 받은 스타일 링크(?remix=) — 지난번 스타일보다 앞선다. 이어서 만들기 제안은 접어 둔다
  const { remixIn, remixOffer, setRemixOffer } = useRemixOffer()
  const [resumeOffer, setResumeOffer] = useState(() =>
    !remixIn && !presetVerse && !routeSermon && isResumable(draft, Date.now()) ? draft : null,
  )
  // 상황별 카드 — 맨 위 손글씨 인사말과, '다른 말씀'으로 돌려 볼 상황의 말씀 순번
  const [greeting, setGreeting] = useState('')
  const [greetingEditing, setGreetingEditing] = useState(false)
  const [occasionId, setOccasionId] = useState<string | null>(null)
  const [occasionVerseIdx, setOccasionVerseIdx] = useState(0)
  const occasion = findOccasion(occasionId)
  // 지금 어울리는 말씀 — 오늘 날씨·절기·시간대로 고른다(사진은 들여다보지 않는다). 날씨를 못 받으면 절기·시간대만으로
  const { weather } = useCurrentWeather()
  const moment = useMemo(() => pickMoment(new Date(), weather?.condition ?? null), [weather?.condition])
  const momentLabel = (m: Moment) => (lang === 'en' ? m.labelEn : m.labelKo)
  // 그 말씀이 카드에 올라가 있는 동안 — 어떤 계기였는지와 '다른 말씀' 순번
  const [momentUsed, setMomentUsed] = useState<{ moment: Moment; idx: number } | null>(null)
  // 우리 교회 말씀 — 최근 주일 설교 본문(설교 화면에서 실어 보냈으면 그 본문)과 올해의 말씀
  const recentSermon = useRecentSermonPassage(lang)
  const sermon = IS_BETA ? null : (routeSermon ?? recentSermon)
  const { data: themeVerseData } = useDailyVerse()
  const themeText = themeVerseData?.verse_text?.trim() ?? ''
  const themeRef = themeVerseData?.verse_reference ? compactReference(themeVerseData.verse_reference) : ''
  // 피커를 설교 본문 목록이 펼쳐진 채로 열지
  const [pickerPassage, setPickerPassage] = useState(false)
  const [style, setStyle] = useState<VerseCardStyle>(() => ({
    ...DEFAULT_CARD_STYLE,
    ...(draft?.style ?? {}),
    ...(remixIn?.style ?? {}),
    // 사진마다 다른 값 — 새 사진은 가운데에서 시작한다
    focus: DEFAULT_CARD_STYLE.focus,
    lang,
  }))
  // 사진/배경에 맞춘 기본 글자색 — 프리셋을 바꿔도 형광펜처럼 룩이 요구하지 않는 한 이 색으로 돌아온다
  const [baseColor, setBaseColor] = useState(DEFAULT_CARD_STYLE.color)
  const [activePreset, setActivePreset] = useState<string | null>(() =>
    remixIn ? remixIn.presetId : draft ? draft.activePreset : CARD_PRESETS[0].id,
  )
  // 여러 장으로 나누기 — 1이면 한 장, 2~4면 캐러셀. previewSlide 는 미리보기 중인 장
  const [slideCount, setSlideCount] = useState(1)
  const [previewSlide, setPreviewSlide] = useState(0)
  // 캔버스 드래그가 옮길 대상 — 자유 레이아웃은 글, 그 밖엔 사진(크롭된 경우)
  const [dragTarget, setDragTarget] = useState<'text' | 'photo'>('text')
  const [showLockGuide, setShowLockGuide] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const [motionOpen, setMotionOpen] = useState(false)
  // 잠금화면으로 바꾸기 전 비율 — 카드로 돌아올 때 되살린다
  const initialRatio = remixIn?.style.ratio ?? draft?.style.ratio
  const cardRatioRef = useRef<CardRatioId>(initialRatio && initialRatio !== 'lock' ? initialRatio : 'original')
  const [canRecordMotion] = useState(() => !!pickMotionMime())
  const { data: bibleBooks } = useBibleBooks()
  const [showDetails, setShowDetails] = useState(false)
  // ── 직접 쓰기(손글씨) — 서체 대신 내가 쓴 획을 사진 위에 얹는다. 획은 사진처럼 이 기기 안에만 있다 ──
  const [routeInk] = useState(() => {
    if (!presetVerse?.refLabel || !routeState?.inkPage) return null
    const page = parseInkPageFile(routeState.inkPage)
    return page && !isInkPageEmpty(page) ? page : null
  })
  const [inkPages, setInkPages] = useState<InkPage[]>(() => [routeInk ?? emptyInkPage()])
  // 손글씨로 보기를 골랐는지, 그리고 그 글씨가 어느 말씀을 따라 쓴 것인지 — 말씀을 바꾸면 서체로 돌아간다
  const [inkOn, setInkOn] = useState(!!routeInk)
  const [inkFor, setInkFor] = useState<string | null>(routeInk ? (presetVerse?.refLabel ?? null) : null)
  const [writing, setWriting] = useState(false)
  // 손글씨를 한 번이라도 건드린 뒤에만 초안을 쓴다 — 들어오자마자 지난 글씨를 지우지 않게
  const inkTouchedRef = useRef(!!routeInk)
  const [signedIn] = useState(() => isAuthenticated())
  const [pickerOpen, setPickerOpen] = useState(false)
  // 말씀 뽑기 — 하루 한 장(연말연시엔 한 해 한 장). 이미 뽑았으면 그 말씀을 다시 보여준다
  const [drawWhen] = useState(() => drawPeriod(Date.now()))
  const [drawn, setDrawn] = useState<DrawnVerse | null>(() => loadDrawn(drawWhen))
  const [drawOpen, setDrawOpen] = useState(false)
  // 폰트 로드 세대 — 구절이 바뀌어 새 서브셋 조각이 로드될 때마다 올라가 다시 그리게 한다
  const [fontsReady, setFontsReady] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  // 교회 카드 벽 — 모아 보기(누른 카드부터, 없으면 목록부터)와 걸기(지금 보이는 장을 그려 둔 캔버스)
  const [wallView, setWallView] = useState<{ card: WallCard | null } | null>(null)
  const [wallPost, setWallPost] = useState<HTMLCanvasElement | null>(null)
  const { added: wallAdded } = useWallMutations()
  // 완성 카드(이번 주 설교 말씀)에서 누른 일 — 카드가 준비되는 대로 한 번 한다
  const pendingReadyRef = useRef<ReadyAction | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const canvasWrapRef = useRef<HTMLDivElement>(null)
  // 예시 카드에서 고른 프리셋 — 배경 이미지가 준비된 뒤 적용한다
  const pendingPresetRef = useRef<CardPreset | null>(null)

  const t = PHOTO_VERSE_TEXTS[language]

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2500)
  }, [])

  // 알림에서 눌러 들어온 길(?wall=<카드>) — 그 카드를 바로 크게 연다. 주소의 꼬리는 지워 뒤로 갔다 와도 다시 열리지 않게
  useEffect(() => {
    const id = Number(new URLSearchParams(location.search).get('wall'))
    if (!signedIn || !Number.isInteger(id) || id <= 0) return
    navigate(location.pathname, { replace: true, state: location.state })
    countPhotoVerse('wall:notice')
    void fetchWallCard(id)
      .then((card) => setWallView({ card }))
      .catch(() => showToast(t.wallGone))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── 쓰임새 세기 — 어디서 들어와 어디까지 갔는지의 횟수만(api/photoVerse.ts) ──
  useEffect(() => {
    countPhotoVerse('open')
    countPhotoVerse(routeSermon ? 'open:sermon' : presetVerse ? 'open:verse' : remixIn ? 'open:remix' : 'open:direct')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // 사진(또는 배경)과 말씀이 처음 만난 순간 = 카드가 됐다
  const madeRef = useRef(false)
  useEffect(() => {
    if (madeRef.current || !photo || !verse) return
    madeRef.current = true
    countPhotoVerse('made')
  }, [photo, verse])
  // 인트로에서 무엇으로 시작했는지 — 편집 중에 사진·배경을 바꾸는 것은 세지 않는다
  const markStart = (how: PhotoVerseEvent) => {
    if (!photo) countPhotoVerse(how)
  }

  // 글자 뒤로 숨기 — 누른 대상을 오려 글자 앞으로 (감성 배경엔 오려낼 대상이 없다)
  const { subjectMask, depthPicking, depthBusy, depthReady, startDepthPick, cancelDepthPick, clearSubject, pickSubjectAt } =
    useDepthSubject({ img: photo?.img ?? null, isBackground: !!bgId, style, canvasWrapRef, t, showToast })

  // 웹폰트(명조/손글씨)가 로드되기 전에 그리면 시스템 폰트로 그려진다.
  // 한글 폰트는 서브셋 조각으로 나뉘어 있어 구절 텍스트를 넘겨 해당 글자의
  // 조각까지 받아오고, 로드가 끝나면 세대를 올려 canvas를 다시 그린다.
  // 인트로 예시 카드도 오늘의 말씀을 그리므로 구절이 없을 땐 그 글자로 받아온다.
  useEffect(() => {
    let cancelled = false
    const v = verse ?? todayVerse
    ensureCardFonts(`${v.text} ${v.refLabel} ${greeting}`).then(() => {
      if (!cancelled) setFontsReady((n) => n + 1)
    })
    return () => {
      cancelled = true
    }
  }, [verse, todayVerse, greeting])

  // 절기 스탬프·서명 언어를 앱 언어와 맞춘다
  useEffect(() => {
    setStyle((s) => (s.lang === lang ? s : { ...s, lang }))
  }, [lang])

  // 선택 해제된 objectURL 정리 (배경의 dataURL revoke는 무해한 no-op)
  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.url)
    }
  }, [photo])

  // 여러 장으로 나누기 — 미리보기·저장·영상이 같은 조각을 쓴다
  // 인사말은 첫 장에만 — 넘겨 보는 카드의 표지처럼. 타이핑 중엔 프리셋 썸네일까지 다시 그리니 한 박자 늦춘다
  const drawnGreeting = useDeferredValue(greeting.trim())
  const inkPage = inkPages[0]
  const hasInk = !!inkPage && !isInkPageEmpty(inkPage)
  const inkActive = inkOn && hasInk && !!verse && inkFor === verse.refLabel
  // 쓰는 동안에는 카드를 다시 그리지 않는다(획마다 썸네일까지 다시 그리게 된다) — 완료로 닫히면 한 번에 올라간다
  const cardInk = useMemo<CardInk | null>(
    () => (inkActive && !writing && inkPage ? { page: inkPage } : null),
    [inkActive, writing, inkPage],
  )
  const slides = useMemo(() => {
    if (!verse) return []
    // 손글씨는 한 장에 쓴 그대로 — 나누지 않는다
    if (cardInk) return [{ text: verse.text, refLabel: verse.refLabel, greeting: drawnGreeting || undefined, ink: cardInk }]
    const list = splitIntoSlides(verse, slideCount)
    return drawnGreeting ? list.map((sl, i) => (i === 0 ? { ...sl, greeting: drawnGreeting } : sl)) : list
  }, [verse, slideCount, drawnGreeting, cardInk])
  // 카드의 말씀이 아직 그 계기로 올린 말씀 그대로일 때만 계기 줄을 보인다(직접 고르거나 상황을 고르면 물러난다)
  const momentOn =
    !!momentUsed && !occasionId && !!verse && momentUsed.moment.verses[momentUsed.idx]?.refLabel === verse.refLabel
  const slideIdx = Math.min(previewSlide, Math.max(0, slides.length - 1))
  const current = slides[slideIdx]
  const isLock = style.ratio === 'lock'

  // 말씀 교체 — 나누기는 한 장으로 돌아간다 (조각 수가 말씀마다 다르다)
  const chooseVerse = useCallback((v: PickedVerse) => {
    setVerse(v)
    setSlideCount(1)
    setPreviewSlide(0)
  }, [])

  // 카드 공유에 곁들일 말씀 링크 — 받은 사람이 카드를 보고 곧바로 그 절을 연다
  // 그 아래 '이 스타일로 나도 만들기' 링크 — 받은 사람이 같은 룩에 자기 사진을 넣는다
  const shareText = useMemo(() => {
    if (!verse) return undefined
    const link = verseLinkFromRef(verse.refLabel, bibleBooks)
    const remix = `${t.remixShareLine}\n${buildRemixLink(style, activePreset, bgId)}`
    return link ? `${verse.refLabel}\n${link}\n\n${remix}` : remix
  }, [verse, bibleBooks, style, activePreset, bgId, t])

  // 상태가 바뀔 때마다 미리보기 다시 그리기
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !photo) return
    drawSlide(canvas, photo.img, current, style, subjectMask)
  }, [photo, current, style, fontsReady, subjectMask])

  // 만들던 카드 기억 — 드래그 중 매 프레임 쓰지 않게 잠깐 모았다가 저장한다
  useEffect(() => {
    if (!verse && !photo) return
    const id = window.setTimeout(
      () => saveDraft({ style, activePreset, verse, bgId, churchScene, slideCount, greeting, occasionId }),
      400,
    )
    return () => window.clearTimeout(id)
  }, [style, activePreset, verse, bgId, churchScene, slideCount, photo, greeting, occasionId])

  // 손글씨 기억 — 쓰는 중에는 저장하지 않는다(획마다 직렬화 수십 KB), 닫히는 순간 한 번
  useEffect(() => {
    if (writing || !inkTouchedRef.current) return
    const id = window.setTimeout(
      () => saveInkDraft(hasInk && inkFor && inkPage ? { refLabel: inkFor, page: inkPage, on: inkOn } : null),
      400,
    )
    return () => window.clearTimeout(id)
  }, [writing, hasInk, inkFor, inkPage, inkOn])

  // 글씨 빠른 자리 — 가로는 가운데로 되돌리고 위·가운데·아래에 붙인다. 그 뒤로는 끌어서 미세하게 옮긴다
  const snapInk = (place: InkQuickPlace) => setStyle((s) => ({ ...s, pos: { x: 0.5, y: INK_QUICK_Y[place] } }))

  // 직접 쓰기 열기 — 다른 말씀을 따라 쓴 글씨가 남아 있으면 새 종이에서 시작한다
  const openInkSheet = () => {
    if (!verse) return
    if (hasInk && inkFor !== verse.refLabel) setInkPages([emptyInkPage()])
    setWriting(true)
  }

  // 완료 — 쓴 글씨가 있으면 그대로 사진 위에 올라간다(없으면 inkActive 가 꺼져 서체 그대로)
  const closeInkSheet = () => {
    inkTouchedRef.current = true
    setWriting(false)
    setInkOn(true)
    setInkFor(verse?.refLabel ?? null)
  }

  // 서체 ↔ 직접 쓰기 — 이 말씀으로 써 둔 글씨가 있으면 바로 바꾸고, 없으면 종이부터 편다
  const pickInkMode = (ink: boolean) => {
    if (!ink) {
      if (inkOn) inkTouchedRef.current = true
      setInkOn(false)
      return
    }
    if (hasInk && verse && inkFor === verse.refLabel) {
      inkTouchedRef.current = true
      setInkOn(true)
    } else openInkSheet()
  }

  // 필사대회에 낸 내 글씨 — 그 말씀과 함께 통째로 가져온다
  const importContestInk = (v: PickedVerse, page: InkPage) => {
    inkTouchedRef.current = true
    chooseVerse(v)
    setOccasionId(null)
    setInkPages([page])
    setInkFor(v.refLabel)
    setInkOn(true)
  }

  // 프리셋 적용 — 비율·언어·위치·글자 크기는 그대로, 룩(레이아웃·필터·서체·질감·프레임)만 바꾼다
  const applyPreset = useCallback(
    (p: CardPreset, color = baseColor) => {
      setStyle((s) => ({ ...s, ...p.style, color: p.style.color ?? color }))
      setActivePreset(p.id)
    },
    [baseColor],
  )

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 사진 재선택도 동작하게
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    try {
      await img.decode()
    } catch {
      URL.revokeObjectURL(url)
      showToast(t.photoFailed)
      return
    }
    markStart(remixOffer ? 'start:remix' : 'start:photo')
    setPhoto({ url, img })
    setBgId(null)
    setResumeOffer(null)
    // 사진 밝기에 맞춘 기본 글자색 — 눈밭·하늘처럼 밝은 사진은 어두운 잉크로 시작해야 읽힌다.
    // 형광펜처럼 어두운 글자가 필요한 룩은 그대로 둔다. 새 사진은 가운데 구도에서 시작한다
    const color = measureImageLuminance(img) > 0.7 ? '#1f1d1a' : '#ffffff'
    setBaseColor(color)
    setStyle((s) => ({ ...s, focus: DEFAULT_CARD_STYLE.focus, color: s.textBg === 'marker' ? s.color : color }))
    // 말씀을 아직 안 골랐으면 지금 어울리는 말씀을 먼저 올려 둔다 — 눈 오는 날 사진엔 눈 말씀이 와 있다
    if (!verse) {
      applyMoment()
      countPhotoVerse('moment:auto')
      showToast(t.momentApplied(momentLabel(moment)))
    }
  }

  const applyMoment = () => {
    setMomentUsed({ moment, idx: moment.start })
    chooseVerse(moment.verses[moment.start])
  }

  // 같은 계기의 다음 말씀으로 — 눈 → 대림절 → 저녁 → 겨울 순으로 이어진다
  const nextMomentVerse = () => {
    if (!momentUsed) return
    const idx = (momentUsed.idx + 1) % momentUsed.moment.verses.length
    setMomentUsed({ moment: momentUsed.moment, idx })
    chooseVerse(momentUsed.moment.verses[idx])
    countPhotoVerse('moment:next')
  }

  // 감성 배경으로 시작/교체 — 장면을 이미지로 만들어 사진과 같은 파이프라인을 탄다.
  // 잠금화면이면 세로로 긴 장면을 따로 그린다 (4:5 장면을 잘라 쓰면 흐릿해진다)
  const pickBackground = async (
    bg: VerseBackground,
    preset?: CardPreset,
    hasVerse = !!verse,
    tall = style.ratio === 'lock',
    scene: ChurchScene | null = churchScene,
  ) => {
    try {
      const img = await createBackgroundImage(bg, tall, scene ?? undefined)
      setPhoto({ url: img.src, img })
      setBgId(bg.id)
      setChurchScene(bg.id === CHURCH_PHOTO_BG_ID ? scene : null)
      setResumeOffer(null)
      // 밝은 배경에서는 어두운 글자로 시작해야 읽힌다
      setBaseColor(bg.textColor)
      const p = preset ?? pendingPresetRef.current
      pendingPresetRef.current = null
      if (p) {
        applyPreset(p, bg.textColor)
      } else {
        const sameChurch = bg.id === CHURCH_PHOTO_BG_ID && bgId === CHURCH_PHOTO_BG_ID
        setStyle((s) => ({
          ...s,
          focus: sameChurch ? s.focus : DEFAULT_CARD_STYLE.focus,
          color: s.textBg === 'marker' ? s.color : bg.textColor,
        }))
      }
      // 예배당 사진은 십자가 탑·간판이 남게 자르고, 말씀은 벽면에 앉힌다 (같은 배경에서 철만 바꿀 땐 옮겨 둔 자리 유지)
      if (bg.id === CHURCH_PHOTO_BG_ID && bgId !== CHURCH_PHOTO_BG_ID) setStyle((s) => ({ ...s, ...churchPlacement(s.ratio) }))
      if (!hasVerse) setPickerOpen(true)
    } catch {
      showToast(t.photoFailed)
    }
  }

  // 인트로 예시 카드 — 그 배경·프리셋·오늘의 말씀으로 곧바로 시작한다
  const startFromSample = (bg: VerseBackground, preset: CardPreset) => {
    markStart('start:sample')
    if (!verse) chooseVerse(todayVerse)
    void pickBackground(bg, preset, true)
  }

  // 지금 어울리는 말씀으로 시작 — 오늘의 예배당 사진(계절·낮밤) 위에 그 말씀을 올린다
  const startMoment = () => {
    // 베타엔 예배당 사진이 없다 — 지금 계절의 배경에서 시작한다
    const bg = BACKGROUNDS.find((b) => b.id === (IS_BETA ? seasonBgIds()[0] : CHURCH_PHOTO_BG_ID))
    if (!bg) return
    markStart('start:moment')
    setOccasionId(null)
    setGreeting('')
    setResumeOffer(null)
    applyMoment()
    void pickBackground(bg, undefined, true, undefined, null)
  }

  // 상황별 카드 — 말씀·인사말·스타일을 한 번에. 내 사진이면 사진은 두고 룩만, 아니면 상황의 배경으로
  const startOccasion = (o: CardOccasion) => {
    const idx = kstDayNumber(Date.now()) % o.verses.length
    markStart(`start:occasion:${o.id}`)
    setOccasionId(o.id)
    setOccasionVerseIdx(idx)
    chooseVerse(o.verses[idx])
    setGreeting(lang === 'en' ? o.greetingEn : o.greetingKo)
    setGreetingEditing(false)
    setResumeOffer(null)
    const preset = CARD_PRESETS.find((p) => p.id === o.presetId)
    // 잠금화면에는 인사말이 들어가지 않으니 카드로 돌아간다
    if (isLock) setStyle((s) => ({ ...s, ratio: cardRatioRef.current }))
    if (photo && !bgId) {
      if (preset) applyPreset(preset)
      return
    }
    const bg = BACKGROUNDS.find((b) => b.id === o.bgId)
    if (bg) void pickBackground(bg, preset, true, false)
    else if (preset) applyPreset(preset)
  }

  // 같은 상황의 다음 말씀으로 — 인사말은 그대로
  const nextOccasionVerse = () => {
    if (!occasion) return
    const n = (occasionVerseIdx + 1) % occasion.verses.length
    setOccasionVerseIdx(n)
    chooseVerse(occasion.verses[n])
  }

  // 뽑은 말씀으로 시작 — 말씀이 놓여 있던 그 배경 그대로. 룩은 지금 스타일(받은 스타일 포함)을 따른다
  const startDrawn = (d: DrawnVerse) => {
    markStart('start:draw')
    setDrawOpen(false)
    setOccasionId(null)
    setGreeting('')
    setResumeOffer(null)
    chooseVerse(d.verse)
    const bg = BACKGROUNDS.find((b) => b.id === d.bgId) ?? BACKGROUNDS[0]
    void pickBackground(bg, undefined, true)
  }

  // 우리 교회 말씀으로 시작 — 말씀이 정해져 있으면(올해의 말씀) 곧바로, 설교면 본문에서 고르게 한다
  const startChurchVerse = (v?: PickedVerse) => {
    markStart(v ? 'start:theme' : 'start:sermon')
    setOccasionId(null)
    setGreeting('')
    setResumeOffer(null)
    if (v) chooseVerse(v)
    const bg = BACKGROUNDS.find((b) => b.id === CHURCH_BG_ID)
    const preset = CARD_PRESETS.find((p) => p.id === CHURCH_PRESET_ID)
    if (bg) void pickBackground(bg, preset, true)
    if (!v) {
      setPickerPassage(true)
      setPickerOpen(true)
    }
  }

  // 설교 화면 '말씀 카드로 담기'로 들어오면 곧바로 본문 고르기부터
  const routeSermonStarted = useRef(false)
  useEffect(() => {
    if (!routeSermon || routeSermonStarted.current) return
    routeSermonStarted.current = true
    startChurchVerse()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeSermon])

  // 이번 주 설교 말씀 완성 카드 — 그 절·우리 교회 사진·4:5 로 곧바로 카드가 되고,
  // 보내기·저장을 눌렀으면 카드가 준비되는 대로 이어서 한다(아래 pendingReady 효과)
  const startSermonReady = (v: PickedVerse, action: ReadyAction) => {
    const bg = BACKGROUNDS.find((b) => b.id === CHURCH_PHOTO_BG_ID)
    if (!bg) return
    markStart('start:sermon_ready')
    setOccasionId(null)
    setGreeting('')
    setResumeOffer(null)
    setRemixOffer(null)
    chooseVerse(v)
    cardRatioRef.current = READY_RATIO
    setStyle((s) => ({ ...s, ratio: READY_RATIO }))
    pendingReadyRef.current = action === 'edit' ? null : action
    void pickBackground(bg, READY_PRESET, true, false, null)
  }

  // 이어서 만들기 — 지난 말씀·나누기를 되살리고, 배경이었으면 그 배경으로 바로, 사진이었으면 사진부터 고른다
  const resumeDraft = () => {
    const d = resumeOffer
    if (!d?.verse) return
    markStart('start:resume')
    setResumeOffer(null)
    setVerse(d.verse)
    setSlideCount(d.slideCount)
    setPreviewSlide(0)
    setGreeting(d.greeting ?? '')
    const o = findOccasion(d.occasionId)
    setOccasionId(o ? o.id : null)
    setOccasionVerseIdx(o ? Math.max(0, o.verses.findIndex((v) => v.refLabel === d.verse.refLabel)) : 0)
    // 그 말씀을 직접 써 둔 글씨가 있으면 함께 되살린다
    const ink = loadInkDraft()
    if (ink && ink.refLabel === d.verse.refLabel) {
      inkTouchedRef.current = true
      setInkPages([ink.page])
      setInkFor(ink.refLabel)
      setInkOn(ink.on)
    }
    const bg = d.bgId ? BACKGROUNDS.find((b) => b.id === d.bgId) : undefined
    if (bg) void pickBackground(bg, undefined, true, undefined, d.churchScene ?? null)
    else fileInputRef.current?.click()
  }

  // 카드 ↔ 잠금화면 — 잠금화면은 9:19.5 세로 비율 + 시계·버튼을 피한 글 자리.
  // 폴라로이드 여백은 배경화면에 어울리지 않아 기본 프레임으로 바꾼다
  const setLockMode = (lock: boolean) => {
    if (lock === isLock) return
    if (lock) cardRatioRef.current = style.ratio
    setStyle((s) => {
      const ratio = lock ? 'lock' : cardRatioRef.current
      return {
        ...s,
        ratio,
        frame: lock && s.frame === 'polaroid' ? 'none' : s.frame,
        ...(bgId === CHURCH_PHOTO_BG_ID ? { focus: churchPlacement(ratio).focus } : null),
      }
    })
    const bg = bgId ? BACKGROUNDS.find((b) => b.id === bgId) : undefined
    if (bg) {
      createBackgroundImage(bg, lock, churchScene ?? undefined)
        .then((img) => setPhoto({ url: img.src, img }))
        .catch(() => undefined)
    }
  }

  // 세부 조정의 비율 — 잠금화면이었으면 카드로 돌아가며 그 비율을 쓴다
  const pickCardRatio = (r: CardRatioId) => {
    cardRatioRef.current = r
    if (isLock) setLockMode(false)
    else setStyle((s) => ({ ...s, ratio: r, ...(bgId === CHURCH_PHOTO_BG_ID ? churchPlacement(r) : null) }))
  }

  // 미리보기 canvas 크기는 사진/프레임이 바뀔 때 맞춘다
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !photo) return
    const sized = createCardCanvas(photo.img, PREVIEW_MAX_SIDE, style.frame, style.ratio)
    if (canvas.width !== sized.width || canvas.height !== sized.height) {
      canvas.width = sized.width
      canvas.height = sized.height
      drawSlide(canvas, photo.img, current, style, subjectMask)
    }
  }, [photo, current, style, subjectMask])

  // 캔버스 제스처 — 글/사진 끌기와 두 손가락 글자 크기 (usePhotoGesture)
  const { canPan, dragMode, onPointerDown, onPointerMove, onPointerUp } = usePhotoGesture({
    hasVerse: !!verse,
    photo: photo?.img ?? null,
    style,
    setStyle,
    dragTarget,
    inkMode: !!cardInk,
  })

  // ── 저장·공유·카카오톡 엽서 (useCardExport) ──
  const {
    saving,
    printed,
    printDeveloped,
    closePrint,
    handleDownload,
    handleShare,
    canShareFile,
    kakaoEnabled,
    kakaoCard,
    openKakaoPostcard,
    closeKakaoPostcard,
    renderCurrent,
  } = useCardExport({
    img: photo?.img ?? null,
    verse,
    slides,
    current,
    style,
    greeting,
    subjectMask,
    shareText,
    t,
    showToast,
  })

  // 완성 카드에서 누른 보내기·저장 — 교회 사진과 말씀이 놓인 뒤 한 번
  useEffect(() => {
    const want = pendingReadyRef.current
    if (!want || !photo || !verse || bgId !== CHURCH_PHOTO_BG_ID) return
    pendingReadyRef.current = null
    if (want === 'kakao') void openKakaoPostcard()
    else if (want === 'share') void handleShare()
    else void handleDownload()
  }, [photo, verse, bgId, openKakaoPostcard, handleShare, handleDownload])

  // ── 교회 카드 벽 ──
  // 걸기 — 지금 미리보기 중인 장을 벽에 걸 크기로 그려 시트에 넘긴다(걸지 말지는 시트에서 묻는다)
  const openWallPost = async () => {
    if (!signedIn) {
      showToast(t.wallPostLogin)
      return
    }
    const canvas = await renderCurrent(WALL_MAX_SIDE)
    if (canvas) setWallPost(canvas)
  }

  // 벽의 카드 스타일로 만들기 — 받은 스타일 링크와 같은 길(룩만 담고 사진·말씀은 내가 고른다)
  const applyWallStyle = (remix: RemixStyle) => {
    countPhotoVerse('wall:remix')
    setWallView(null)
    setStyle((s) => ({ ...s, ...remix.style, focus: DEFAULT_CARD_STYLE.focus, lang }))
    setActivePreset(remix.presetId)
    if (remix.style.ratio && remix.style.ratio !== 'lock') cardRatioRef.current = remix.style.ratio
    if (photo) {
      showToast(t.remixTitle)
      return
    }
    setRemixOffer(remix)
    setResumeOffer(null)
    showToast(t.wallStyleApplied)
    window.scrollTo({ top: 0 })
  }

  // 세부 조정 — 프리셋에서 벗어난 '나만의 조합'이 된다
  const setPartial = (patch: Partial<VerseCardStyle>) => {
    setStyle((s) => ({ ...s, ...patch }))
    setActivePreset(null)
  }

  const toggleTexture = (id: CardTextureId) => {
    setStyle((s) => ({
      ...s,
      textures: s.textures.includes(id) ? s.textures.filter((x) => x !== id) : [...s.textures, id],
    }))
    setActivePreset(null)
  }

  // 형광펜은 밝은 글자와 겹치면 안 읽혀 어두운 글자로 함께 바꿔준다
  const pickTextBg = (textBg: CardTextBg) => {
    setStyle((s) => ({
      ...s,
      textBg,
      color: textBg === 'marker' && s.color !== '#111111' ? '#111111' : s.color,
    }))
    setActivePreset(null)
  }

  // ── 받은 스타일 ──
  const remixBg = remixOffer?.bgId ? (BACKGROUNDS.find((b) => b.id === remixOffer.bgId) ?? null) : null

  // 보낸 사람과 같은 배경으로 — 배경이 글자색을 바꾸지 않게 받은 색을 되돌린다
  const startRemixBg = async () => {
    if (!remixOffer || !remixBg) return
    const { style: rs, presetId } = remixOffer
    markStart('start:remix')
    setRemixOffer(null)
    await pickBackground(remixBg)
    if (rs.color) setStyle((s) => ({ ...s, color: rs.color ?? s.color }))
    setActivePreset(presetId)
  }

  const dismissRemix = () => {
    setRemixOffer(null)
    setStyle({ ...DEFAULT_CARD_STYLE, ...(draft?.style ?? {}), focus: DEFAULT_CARD_STYLE.focus, lang })
    setActivePreset(draft ? draft.activePreset : CARD_PRESETS[0].id)
    cardRatioRef.current = draft?.style.ratio && draft.style.ratio !== 'lock' ? draft.style.ratio : 'original'
  }

  // 이 스타일 나눠 주기 — 이미지 없이 링크만 (PC처럼 파일 공유가 안 되는 곳에서도)
  const copyRemixLink = async () => {
    try {
      await navigator.clipboard.writeText(buildRemixLink(style, activePreset, bgId))
      countPhotoVerse('export:style_link')
      showToast(t.remixCopied)
    } catch {
      showToast(t.remixCopyFailed)
    }
  }

  const bgStrip = (
    <div className="pv-bg-row">
      {BACKGROUNDS.map((bg) => (
        <button
          key={bg.id}
          type="button"
          className={`pv-bg-dot${bgId === bg.id ? ' pv-bg-dot--active' : ''}`}
          aria-label={language === 'ko' ? bg.nameKo : bg.nameEn}
          onClick={() => {
            markStart('start:bg')
            void pickBackground(bg)
          }}
        >
          <span className="pv-bg-dot__swatch" style={{ background: backgroundCss(bg, churchScene ?? undefined) }} />
          <span className="pv-bg-dot__name">{language === 'ko' ? bg.nameKo : bg.nameEn}</span>
        </button>
      ))}
    </div>
  )

  // 참빛교회 배경을 골랐을 때만 — 다른 계절·낮밤으로 바꾸는 줄
  const churchBg = BACKGROUNDS.find((b) => b.id === CHURCH_PHOTO_BG_ID)
  const activeScene = churchScene ?? todayChurchScene()
  const churchSceneStrip = bgId === CHURCH_PHOTO_BG_ID && churchBg && (
    <div className="pv-church-scenes">
      <p className="pv-church-scenes__title">{t.churchSceneTitle}</p>
      <div className="pv-bg-row">
        {CHURCH_SCENES.map((sc) => {
          const on = churchSceneKey(sc) === churchSceneKey(activeScene)
          return (
            <button
              key={churchSceneKey(sc)}
              type="button"
              className={`pv-bg-dot${on ? ' pv-bg-dot--active' : ''}`}
              aria-pressed={on}
              onClick={() => pickBackground(churchBg, undefined, true, undefined, sc)}
            >
              <img className="pv-bg-dot__swatch pv-bg-dot__swatch--photo" src={churchSceneSrc(sc)} alt="" loading="lazy" />
              <span className="pv-bg-dot__name">{churchSceneName(sc, lang)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className="photo-verse bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen">
      {/* lg+: 좁은 폰 프레임을 풀어 편집기 폭을 확보한다.
          캔버스(좌) / 컨트롤(우) 2단 분할은 .pv-editor 미디어쿼리가 담당 */}
      <div className="lg:max-w-[1240px] lg:mx-auto lg:px-5 lg:pt-3 lg:pb-12">
      <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark min-h-screen flex flex-col lg:max-w-none lg:min-h-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-clip">
        {/* Header */}
        <div className="sticky top-14 z-10 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-sm border-b border-border-light dark:border-border-dark">
          <div className="flex items-center gap-3 px-4 h-14">
            <button
              // 홈 나누기·FAB 등 어디서 들어왔든 온 곳으로 돌아간다 — 링크 직접 진입(히스토리 없음)만 /bible로
              onClick={() => (location.key === 'default' ? navigate('/bible') : navigate(-1))}
              aria-label={t.back}
              className="w-8 h-8 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 rounded-full transition-colors"
            >
              <span className="material-icons-round text-[22px]">arrow_back</span>
            </button>
            <h1 className="text-[17px] font-bold text-ink-strong flex-1">
              {t.title}
            </h1>
            {photo && verse && (
              <div className="flex items-center gap-2">
                {kakaoEnabled && (
                  <button
                    type="button"
                    className="pv-share-button pv-share-button--kakao"
                    onClick={openKakaoPostcard}
                    disabled={saving}
                    aria-label={t.kakaoSend}
                    title={t.kakaoSend}
                  >
                    <KakaoIcon size={19} />
                  </button>
                )}
                {canShareFile && (
                  <button
                    type="button"
                    className="pv-share-button"
                    onClick={handleShare}
                    disabled={saving}
                    aria-label={t.share}
                  >
                    <span className="material-icons-round text-[20px]">ios_share</span>
                  </button>
                )}
                <button
                  type="button"
                  className="pv-save-button brand-gradient"
                  onClick={handleDownload}
                  disabled={saving}
                >
                  <span className="material-icons-round text-[18px]">
                    {saving ? 'hourglass_top' : 'download'}
                  </span>
                  {saving ? t.saving : t.save}
                </button>
              </div>
            )}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFile}
        />

        {/* 사진 선택 전 — 인트로 */}
        {!photo && (
          <IntroScreen
            t={t}
            language={language}
            lang={lang}
            sampleVerse={verse ?? todayVerse}
            fontsReady={fontsReady}
            resumeOffer={resumeOffer}
            sermon={sermon}
            themeText={themeText}
            themeRef={themeRef}
            bgStrip={bgStrip}
            onPickPhoto={() => fileInputRef.current?.click()}
            onResume={resumeDraft}
            onDismissResume={() => setResumeOffer(null)}
            onStartOccasion={startOccasion}
            onStartChurchVerse={startChurchVerse}
            onStartSample={startFromSample}
            sermonCard={
              sermon
                ? (fallback) => (
                    <SermonReadyCard
                      t={t}
                      lang={lang}
                      sermon={sermon}
                      baseStyle={style}
                      fontsReady={fontsReady}
                      canKakao={kakaoEnabled}
                      canShareFile={canShareFile}
                      onAction={startSermonReady}
                      onPickOther={() => startChurchVerse()}
                      fallback={fallback}
                    />
                  )
                : null
            }
            wall={signedIn ? <WallSection t={t} onOpen={(card) => setWallView({ card })} /> : null}
            remix={remixOffer ? { bg: remixBg } : null}
            onStartRemixBg={() => void startRemixBg()}
            onDismissRemix={dismissRemix}
            drawPeriod={drawWhen}
            drawn={drawn}
            onOpenDraw={() => setDrawOpen(true)}
            moment={{
              label: momentLabel(moment),
              icon: weather?.icon ?? (moment.hour === 'night' ? 'moon' : 'sun'),
              verse: moment.verses[moment.start],
            }}
            onStartMoment={startMoment}
          />
        )}

        {/* 편집 화면 */}
        {photo && (
          <div className="pv-editor">
            <div className="pv-canvas-wrap" ref={canvasWrapRef}>
              {/* 캔버스 + 잠금화면 겹침 — 겹침이 캔버스 크기를 정확히 따라가도록 한 상자에 묶는다 */}
              <div className={`pv-canvas-stage${isLock ? ' pv-canvas-stage--lock' : ''}`}>
                <canvas
                  ref={canvasRef}
                  className={`pv-canvas${depthPicking ? ' pv-canvas--picking' : ''}`}
                  onPointerDown={depthPicking ? (e) => void pickSubjectAt(e) : onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                />
                {isLock && showLockGuide && !depthPicking && <LockScreenGuide language={language} />}
                {depthPicking && (
                  <div className="pv-depth-pick" role="status">
                    <span className="pv-depth-pick__pill">
                      <span className="material-icons-round text-[16px]">
                        {depthBusy ? 'hourglass_top' : 'touch_app'}
                      </span>
                      <span>
                        {depthBusy ? t.depthFinding : t.depthPick}
                        {depthBusy && !depthReady && <small>{t.depthFirstLoad}</small>}
                      </span>
                    </span>
                    {!depthBusy && (
                      <button type="button" className="pv-depth-pick__cancel" onClick={cancelDepthPick}>
                        {t.depthCancel}
                      </button>
                    )}
                  </div>
                )}
                {isLock && !depthPicking && (
                  <button
                    type="button"
                    className="pv-lock-toggle"
                    aria-pressed={showLockGuide}
                    onClick={() => setShowLockGuide((v) => !v)}
                  >
                    <span className="material-icons-round text-[16px]">
                      {showLockGuide ? 'visibility_off' : 'visibility'}
                    </span>
                    {showLockGuide ? t.lockGuideHide : t.lockGuideShow}
                  </button>
                )}
              </div>
            </div>

            {/* 나눈 장 넘겨 보기 */}
            {slides.length > 1 && (
              <div className="pv-pager" role="tablist" aria-label={t.slidesTitle}>
                <button
                  type="button"
                  className="pv-pager__arrow"
                  aria-label="prev"
                  disabled={slideIdx === 0}
                  onClick={() => setPreviewSlide(slideIdx - 1)}
                >
                  <span className="material-icons-round">chevron_left</span>
                </button>
                {slides.map((s, i) => (
                  <button
                    key={s.refLabel + i}
                    type="button"
                    role="tab"
                    aria-selected={i === slideIdx}
                    aria-label={t.slideOf(i + 1, slides.length)}
                    className={`pv-pager__dot${i === slideIdx ? ' pv-pager__dot--active' : ''}`}
                    onClick={() => setPreviewSlide(i)}
                  />
                ))}
                <button
                  type="button"
                  className="pv-pager__arrow"
                  aria-label="next"
                  disabled={slideIdx === slides.length - 1}
                  onClick={() => setPreviewSlide(slideIdx + 1)}
                >
                  <span className="material-icons-round">chevron_right</span>
                </button>
              </div>
            )}

            {/* 끌기 대상 — 자유 레이아웃이면서 사진이 잘렸을 때만 고른다. 나머지는 알아서 정해진다 */}
            {verse && dragMode && (
              <div className="pv-drag-row">
                {(style.layout === 'classic' || cardInk) && canPan ? (
                  <div className="pv-seg pv-seg--small" role="radiogroup" aria-label={t.dragText}>
                    {(['text', 'photo'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        role="radio"
                        aria-checked={dragTarget === d}
                        className={`pv-seg__item${dragTarget === d ? ' pv-seg__item--active' : ''}`}
                        onClick={() => setDragTarget(d)}
                      >
                        <span className="material-icons-round text-[15px]">{d === 'text' ? 'text_fields' : 'pan_tool'}</span>
                        {d === 'text' ? t.dragText : t.dragPhoto}
                      </button>
                    ))}
                  </div>
                ) : null}
                <p className="pv-drag-hint">
                  {dragMode === 'text' ? t.dragHint : t.photoDragHint}
                  <span className="pv-drag-hint__sub">{t.pinchHint}</span>
                </p>
              </div>
            )}

            {/* lg+에서 우측 컨트롤 열이 되는 묶음 (그 아래 폭에서는 display:contents) */}
            <div className="pv-side">
            {/* 카드 ↔ 잠금화면 — 요즘 가장 많이 쓰는 모양이라 세부 조정에 숨기지 않고 맨 위에 둔다 */}
            <div className="pv-mode" role="radiogroup" aria-label={t.ratioLabel}>
              {([false, true] as const).map((lock) => (
                <button
                  key={String(lock)}
                  type="button"
                  role="radio"
                  aria-checked={isLock === lock}
                  className={`pv-mode__item${isLock === lock ? ' pv-mode__item--active' : ''}`}
                  onClick={() => setLockMode(lock)}
                >
                  <span className="material-icons-round text-[18px]">{lock ? 'smartphone' : 'crop_portrait'}</span>
                  {lock ? t.modeLock : t.modeCard}
                </button>
              ))}
            </div>

            {/* 현재 말씀 + 사진/말씀 교체 */}
            <div className="pv-source-row">
              <button type="button" className="pv-source-chip" onClick={() => setPickerOpen(true)}>
                <span className="material-icons-round text-[16px]">menu_book</span>
                {verse ? verse.refLabel : t.pickVerse}
                <span className="pv-source-chip__action">{verse ? t.changeVerse : ''}</span>
              </button>
              <button
                type="button"
                className="pv-source-chip"
                onClick={() => fileInputRef.current?.click()}
              >
                <span className="material-icons-round text-[16px]">image</span>
                {t.changePhoto}
              </button>
            </div>
            {/* 글씨 넣는 방법 — 서체로 조판하거나, 종이를 펴고 직접 쓴 글씨를 그대로 얹는다 */}
            {verse && (
              <div className="pv-ink">
                <div className="pv-seg pv-seg--wide" role="radiogroup" aria-label={t.inkModeLabel}>
                  {([false, true] as const).map((ink) => (
                    <button
                      key={String(ink)}
                      type="button"
                      role="radio"
                      aria-checked={inkActive === ink}
                      className={`pv-seg__item${inkActive === ink ? ' pv-seg__item--active' : ''}`}
                      onClick={() => pickInkMode(ink)}
                    >
                      <span className="material-icons-round text-[16px]">{ink ? 'draw' : 'text_fields'}</span>
                      {ink ? t.inkWrite : t.inkType}
                    </button>
                  ))}
                </div>
                {inkActive ? (
                  <div className="pv-ink__row">
                    <button type="button" className="pv-edit-chip" onClick={openInkSheet}>
                      <span className="material-icons-round text-[16px]">edit</span>
                      {t.inkRewrite}
                    </button>
                    <div className="pv-seg pv-seg--small" role="radiogroup" aria-label={t.inkPlaceLabel}>
                      {(['top', 'center', 'bottom'] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          role="radio"
                          aria-checked={style.pos.x === 0.5 && style.pos.y === INK_QUICK_Y[p]}
                          className={`pv-seg__item${style.pos.x === 0.5 && style.pos.y === INK_QUICK_Y[p] ? ' pv-seg__item--active' : ''}`}
                          onClick={() => snapInk(p)}
                        >
                          {t.inkPlace[p]}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="pv-section__note">{t.inkHint}</p>
                )}
                {signedIn && (
                  <ContestInkImport
                    t={t}
                    activeRef={inkActive ? inkFor : null}
                    onImport={importContestInk}
                    onFailed={showToast}
                  />
                )}
              </div>
            )}
            {verse && !inkActive && (
              <button type="button" className="pv-edit-chip" onClick={() => setEditOpen(true)}>
                <span className="material-icons-round text-[16px]">edit_note</span>
                {t.editText}
                {verse.originalText && <span className="pv-edit-chip__badge">{t.edited}</span>}
              </button>
            )}

            {/* 스타일 컨트롤 */}
            {verse && (
              <div className="pv-controls">
                {/* 지금 어울리는 말씀이 올라가 있는 동안 — 왜 이 말씀인지 한 줄과, 다른 말씀·직접 고르기 */}
                {momentOn && momentUsed && (
                  <div className="pv-section">
                    <p className="pv-section__title">{t.momentTitle}</p>
                    <p className="pv-section__note pv-moment-note">{t.momentWhy(momentLabel(momentUsed.moment))}</p>
                    <div className="pv-greeting">
                      <button type="button" className="pv-greeting__chip pv-greeting__chip--plain" onClick={nextMomentVerse}>
                        <span className="material-icons-round text-[16px]">autorenew</span>
                        {t.otherVerse}
                      </button>
                      <button type="button" className="pv-greeting__chip pv-greeting__chip--plain" onClick={() => setPickerOpen(true)}>
                        <span className="material-icons-round text-[16px]">search</span>
                        {t.momentPickOwn}
                      </button>
                    </div>
                  </div>
                )}
                <OccasionSection
                  t={t}
                  language={language}
                  occasionId={occasionId}
                  occasion={occasion}
                  greeting={greeting}
                  greetingEditing={greetingEditing}
                  isLock={isLock}
                  onStartOccasion={startOccasion}
                  onGreetingChange={setGreeting}
                  onGreetingEditing={setGreetingEditing}
                  onNextVerse={nextOccasionVerse}
                />

                {/* 스타일 프리셋 — 내 사진으로 그린 실사 썸네일. 한 탭에 완성된 룩 */}
                <div className="pv-section">
                  <p className="pv-section__title">{t.presetTitle}</p>
                  <PresetStrip
                    img={photo.img}
                    verse={current ?? verse}
                    baseColor={baseColor}
                    lang={lang}
                    language={language}
                    active={activePreset}
                    fontsReady={fontsReady}
                    greeting={current?.greeting}
                    ink={cardInk}
                    onSelect={(p) => applyPreset(p)}
                  />
                </div>

                {/* 여러 장으로 나누기 — 긴 말씀일 때만. 캐러셀로 넘겨 보는 카드 */}
                {!inkActive && canSplit(verse) && (
                  <div className="pv-section">
                    <p className="pv-section__title">{t.slidesTitle}</p>
                    <div className="pv-seg pv-seg--wide" role="radiogroup" aria-label={t.slidesTitle}>
                      {Array.from(
                        { length: (verse.parts && !verse.originalText ? Math.min(MAX_SLIDES, verse.parts.length) : MAX_SLIDES) },
                        (_, i) => i + 1,
                      ).map((n) => (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={slideCount === n}
                          className={`pv-seg__item${slideCount === n ? ' pv-seg__item--active' : ''}${n === suggestedSlideCount(verse) && slideCount === 1 ? ' pv-seg__item--hint' : ''}`}
                          onClick={() => {
                            setSlideCount(n)
                            setPreviewSlide(0)
                          }}
                        >
                          {n === 1 ? t.slidesOne : t.slidesN(n)}
                        </button>
                      ))}
                    </div>
                    <p className="pv-section__note">{t.slidesHint}</p>
                  </div>
                )}

                {/* 움직이는 카드 — 녹화를 지원하는 브라우저에서만 */}
                {canRecordMotion && !inkActive && (
                  <button
            type="button"
            className="pv-motion-cta"
            onClick={() => {
              countPhotoVerse('export:motion')
              setMotionOpen(true)
            }}
          >
                    <span className="pv-motion-cta__icon">
                      <span className="material-icons-round">movie</span>
                    </span>
                    <span className="pv-motion-cta__text">
                      <span className="pv-motion-cta__title">{t.motion}</span>
                      <span className="pv-motion-cta__body">{subjectMask ? t.depthMotionNote : t.motionHint}</span>
                    </span>
                    <span className="material-icons-round pv-motion-cta__chevron">chevron_right</span>
                  </button>
                )}

                {/* 글자 뒤로 숨기 — 내 사진일 때만 (감성 배경엔 오려낼 대상이 없다) */}
                {!bgId &&
                  (subjectMask ? (
                    <div className="pv-motion-cta pv-depth-on">
                      <span className="pv-motion-cta__icon">
                        <span className="material-icons-round">layers</span>
                      </span>
                      <span className="pv-motion-cta__text">
                        <span className="pv-motion-cta__title">{t.depthTitle}</span>
                        <span className="pv-motion-cta__body">{t.depthOnHint}</span>
                      </span>
                      <span className="pv-depth-on__actions">
                        <button type="button" className="pv-depth-on__btn" onClick={startDepthPick}>
                          {t.depthRepick}
                        </button>
                        <button type="button" className="pv-depth-on__btn" onClick={clearSubject}>
                          {t.depthOff}
                        </button>
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="pv-motion-cta"
                      onClick={startDepthPick}
                      aria-pressed={depthPicking}
                    >
                      <span className="pv-motion-cta__icon">
                        <span className="material-icons-round">layers</span>
                      </span>
                      <span className="pv-motion-cta__text">
                        <span className="pv-motion-cta__title">{t.depthTitle}</span>
                        <span className="pv-motion-cta__body">{t.depthHint}</span>
                      </span>
                      <span className="material-icons-round pv-motion-cta__chevron">chevron_right</span>
                    </button>
                  ))}

                {/* 교회 카드 벽에 걸기 — 로그인 성도만. 잠금화면은 배경화면이라 걸지 않는다 */}
                {signedIn && !isLock && (
                  <button type="button" className="pv-motion-cta" onClick={() => void openWallPost()}>
                    <span className="pv-motion-cta__icon">
                      <span className="material-icons-round">push_pin</span>
                    </span>
                    <span className="pv-motion-cta__text">
                      <span className="pv-motion-cta__title">{t.wallPost}</span>
                      <span className="pv-motion-cta__body">{t.wallPostHint}</span>
                    </span>
                    <span className="material-icons-round pv-motion-cta__chevron">chevron_right</span>
                  </button>
                )}

                {/* 이 스타일 나눠 주기 — 받은 사람이 같은 룩으로 자기 카드를 만든다 */}
                <button type="button" className="pv-motion-cta" onClick={() => void copyRemixLink()}>
                  <span className="pv-motion-cta__icon">
                    <span className="material-icons-round">style</span>
                  </span>
                  <span className="pv-motion-cta__text">
                    <span className="pv-motion-cta__title">{t.remixCopy}</span>
                    <span className="pv-motion-cta__body">{t.remixCopyHint}</span>
                  </span>
                  <span className="material-icons-round pv-motion-cta__chevron">link</span>
                </button>

                {/* 세부 조정 — 접혀 있다. 프리셋으로 충분한 사람에게는 보이지 않아야 화면이 차분하다 */}
                <button
                  type="button"
                  className={`pv-details-toggle${showDetails ? ' pv-details-toggle--open' : ''}`}
                  aria-expanded={showDetails}
                  onClick={() => setShowDetails((v) => !v)}
                >
                  <span className="material-icons-round text-[18px]">tune</span>
                  {t.details}
                  <span className="material-icons-round pv-details-toggle__chevron">expand_more</span>
                </button>

                {showDetails && (
                  <DetailControls
                    t={t}
                    language={language}
                    lang={lang}
                    img={photo.img}
                    style={style}
                    inkMode={inkActive}
                    onPartial={setPartial}
                    onToggleTexture={toggleTexture}
                    onPickTextBg={pickTextBg}
                    onPickRatio={pickCardRatio}
                    onFontScale={(fontScale) => setStyle((s) => ({ ...s, fontScale }))}
                  />
                )}

                <div className="pv-bg-section">
                  <p className="pv-section__title">{t.bgTitle}</p>
                  {bgStrip}
                  {churchSceneStrip}
                </div>
              </div>
            )}
            </div>{/* /pv-side */}
          </div>
        )}

        {toast && <div className="pv-toast">{toast}</div>}

        {/* 저장 인화 연출 */}
        {printed && (
          <PrintOverlay
            t={t}
            src={printed}
            developed={printDeveloped}
            caption={verse?.refLabel}
            isLock={isLock}
            onClose={closePrint}
            onPostWall={
              signedIn && !isLock
                ? () => {
                    closePrint()
                    void openWallPost()
                  }
                : undefined
            }
          />
        )}

        {pickerOpen && (
          <VersePickerSheet
            sermon={sermon}
            startInPassage={pickerPassage}
            onPick={(picked) => {
              chooseVerse(picked)
              // 직접 고른 말씀은 상황의 '다른 말씀' 순환에서 벗어난다 (인사말은 그대로)
              setOccasionId(null)
              setPickerOpen(false)
              setPickerPassage(false)
            }}
            onClose={() => {
              setPickerOpen(false)
              setPickerPassage(false)
            }}
          />
        )}

        {editOpen && verse && (
          <VerseEditSheet
            text={verse.text}
            originalText={verse.originalText}
            language={language}
            onApply={(text) => {
              if (text !== verse.text) {
                setVerse({ ...verse, text, originalText: verse.originalText ?? verse.text })
                setSlideCount(1)
                setPreviewSlide(0)
              }
              setEditOpen(false)
            }}
            onReset={() => {
              if (verse.originalText) setVerse({ ...verse, text: verse.originalText, originalText: undefined })
              setSlideCount(1)
              setPreviewSlide(0)
              setEditOpen(false)
            }}
            onClose={() => setEditOpen(false)}
          />
        )}

        {drawOpen && (
          <Suspense fallback={null}>
            <VerseDrawSheet
              t={t}
              period={drawWhen}
              drawn={drawn}
              onDrawn={setDrawn}
              onMake={startDrawn}
              onClose={() => setDrawOpen(false)}
            />
          </Suspense>
        )}

        {writing && verse && (
          <Suspense fallback={null}>
            <InkWriteSheet t={t} verse={verse} pages={inkPages} onChange={setInkPages} onClose={closeInkSheet} />
          </Suspense>
        )}

        {wallView && (
          <Suspense fallback={null}>
            <WallSheet
              t={t}
              lang={lang}
              initial={wallView.card}
              onUseStyle={applyWallStyle}
              onToast={showToast}
              onClose={() => setWallView(null)}
            />
          </Suspense>
        )}

        {wallPost && verse && (
          <Suspense fallback={null}>
            <WallPostSheet
              t={t}
              card={wallPost}
              refLabel={current?.refLabel ?? verse.refLabel}
              verseText={current?.text ?? verse.text}
              remix={encodeRemix(style, activePreset, bgId)}
              onPosted={(card) => {
                wallAdded(card)
                setWallPost(null)
                showToast(t.wallPosted)
              }}
              onFailed={showToast}
              onClose={() => setWallPost(null)}
            />
          </Suspense>
        )}

        {motionOpen && photo && verse && slides.length > 0 && (
          <MotionCardSheet
            img={photo.img}
            slides={slides}
            style={style}
            filenameBase={`말씀영상_${verse.refLabel.replace(/[\s:]/g, '_')}`}
            shareText={shareText}
            language={language}
            onClose={() => setMotionOpen(false)}
          />
        )}

        {kakaoCard && verse && (
          <KakaoPostcardSheet
            card={kakaoCard}
            refLabel={verse.refLabel}
            greeting={current?.greeting}
            verseLink={verseLinkFromRef(verse.refLabel, bibleBooks)}
            remixLink={buildRemixLink(style, activePreset, bgId)}
            language={lang}
            onShareFile={canShareFile ? handleShare : undefined}
            onSent={() => {
              countPhotoVerse('export:kakao')
              markPostcardSent()
              closeKakaoPostcard()
            }}
            onFailed={showToast}
            onClose={closeKakaoPostcard}
          />
        )}
      </div>
      </div>
    </div>
  )
}

export default PhotoVerse
