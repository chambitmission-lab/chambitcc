import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../../../contexts/LanguageContext'
import { CrosshairIcon, ExpandIcon, LockIcon, MapIcon, MinusIcon, MoveIcon, PinIcon, PlusIcon } from '../icons'

/**
 * 카카오맵 — 레거시 홈페이지가 주던 "여기 어디쯤이구나"의 안심을 되돌려 놓는다.
 *
 * 마우스가 있는 화면(PC)에서는 그 자리에서 바로 끌어 움직이고 휠·+/− 로 확대한다.
 * 손가락 화면(모바일)에서는 한 손가락 끌기가 페이지 스크롤을 가로채므로 평소엔
 * 잠가 두고(표면 전체가 카카오맵으로 가는 버튼), '지도 움직이기'를 눌렀을 때만
 * 끌기·핀치·+/− 를 푼다. 지도 밖을 누르거나 '고정하기'를 누르면 다시 잠긴다.
 */

const KAKAO_JS_KEY = import.meta.env.VITE_KAKAO_JS_KEY as string | undefined

type KakaoNamespace = {
  maps: {
    load: (cb: () => void) => void
    LatLng: new (lat: number, lng: number) => unknown
    Map: new (el: HTMLElement, opts: Record<string, unknown>) => KakaoMap
    event: { addListener: (target: unknown, type: string, cb: () => void) => void }
    Marker: new (opts: Record<string, unknown>) => unknown
    CustomOverlay: new (opts: Record<string, unknown>) => unknown
  }
}

type KakaoMap = {
  setDraggable: (v: boolean) => void
  setZoomable: (v: boolean) => void
  getLevel: () => number
  setLevel: (level: number, opts?: { animate?: boolean }) => void
  setMinLevel: (level: number) => void
  setMaxLevel: (level: number) => void
  getCenter: () => { getLat: () => number; getLng: () => number }
  panTo: (latlng: unknown) => void
}

/** level 3 ≈ 100m 축척 — 레거시 홈페이지가 보여주던 '골목까지 보이는' 거리감 */
const HOME_LEVEL = 3
const MIN_LEVEL = 1
/** 8 ≈ 부천·인천·서울 서남부가 한 장에 — 그보다 멀리는 '크게 보기'의 몫 */
const MAX_LEVEL = 8

/** 마우스로 끄는 화면인가 — 손가락 화면에서는 지도 끌기가 페이지 스크롤을 가로챈다 */
const canExploreInPlace = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches

let sdkPromise: Promise<KakaoNamespace> | null = null

/** SDK 는 앱 전체에서 한 번만 로드한다 (다시 방문해도 script 태그가 늘지 않는다) */
const loadKakaoSdk = (key: string): Promise<KakaoNamespace> => {
  if (sdkPromise) return sdkPromise

  sdkPromise = new Promise<KakaoNamespace>((resolve, reject) => {
    const win = window as unknown as { kakao?: KakaoNamespace }
    if (win.kakao?.maps?.LatLng) {
      resolve(win.kakao)
      return
    }

    const ID = 'kakao-maps-sdk'
    const existing = document.getElementById(ID) as HTMLScriptElement | null
    const script = existing ?? document.createElement('script')

    script.addEventListener(
      'load',
      () => {
        // autoload=false 라 여기서 명시적으로 maps 모듈을 깨운다
        win.kakao?.maps.load(() => resolve(win.kakao as KakaoNamespace))
      },
      { once: true },
    )
    script.addEventListener('error', () => reject(new Error('kakao sdk load failed')), {
      once: true,
    })

    if (!existing) {
      script.id = ID
      script.async = true
      script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${key}&autoload=false`
      document.head.appendChild(script)
    }
  })

  return sdkPromise
}

interface ChurchMapProps {
  /** 교회 좌표 — 없으면 지도 대신 안내 카드를 보여준다 */
  coords: { lat: number; lng: number } | null
  /** 마커 옆에 붙는 짧은 이름 */
  pinLabel: string
  /** 지도를 눌렀을 때 (카카오맵 열기) */
  onOpen: () => void
}

const ChurchMap = ({ coords, pinLabel, onOpen }: ChurchMapProps) => {
  const { t } = useLanguage()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const boxRef = useRef<HTMLDivElement | null>(null)
  const [status, setStatus] = useState<'idle' | 'ready' | 'failed'>('idle')
  const [live] = useState(canExploreInPlace)
  /** 손가락 화면에서 '지도 움직이기'로 잠금을 풀었는가 */
  const [unlocked, setUnlocked] = useState(false)
  const mapRef = useRef<{ map: KakaoMap; center: unknown } | null>(null)
  const [level, setLevel] = useState(HOME_LEVEL)
  /** 교회 자리에서 벗어났는가 — '교회로 돌아오기'를 그때만 보여준다 */
  const [away, setAway] = useState(false)

  // 키나 좌표가 없으면 지도를 시도조차 하지 않는다 — 렌더 시점에 결론이 나는 값이라
  // 상태로 끌어들이지 않고 그대로 쓴다
  const mappable = Boolean(KAKAO_JS_KEY && coords)
  const view = mappable ? status : 'failed'

  useEffect(() => {
    if (!KAKAO_JS_KEY || !coords) return

    let alive = true
    loadKakaoSdk(KAKAO_JS_KEY)
      .then((kakao) => {
        const box = boxRef.current
        if (!alive || !box) return

        const center = new kakao.maps.LatLng(coords.lat, coords.lng)
        const map = new kakao.maps.Map(box, { center, level: HOME_LEVEL })
        // 손가락 화면에서는 끌기·핀치 모두 잠근 채 시작한다 (페이지 스크롤을 붙잡는다).
        // 푸는 일은 아래 unlocked 이펙트가 맡는다.
        map.setZoomable(live)
        map.setDraggable(live)
        map.setMinLevel(MIN_LEVEL)
        map.setMaxLevel(MAX_LEVEL)
        mapRef.current = { map, center }
        setUnlocked(false)

        // idle 은 손으로 끌었을 때만 오고 버튼 확대·돌아오기(코드로 움직임)에는 오지 않아
        // 중심·축척 변화도 함께 듣는다. 값이 그대로면 setState 가 리렌더를 건너뛴다.
        const sync = () => {
          if (!alive) return
          const c = map.getCenter()
          const lv = map.getLevel()
          setLevel(lv)
          setAway(
            lv !== HOME_LEVEL ||
              Math.abs(c.getLat() - coords.lat) > 0.0002 ||
              Math.abs(c.getLng() - coords.lng) > 0.0002,
          )
        }
        for (const type of ['idle', 'zoom_changed', 'center_changed']) {
          kakao.maps.event.addListener(map, type, sync)
        }

        // 이름표는 마커 옆이 아니라 상단 글래스 바가 맡는다 (지도 위 라벨 중복·여백 문제)
        new kakao.maps.Marker({ map, position: center })

        setStatus('ready')
      })
      .catch(() => {
        if (alive) setStatus('failed')
      })

    return () => {
      alive = false
      mapRef.current = null
    }
  }, [coords, live])

  // 손가락 화면: 잠금을 풀고 잠글 때마다 끌기·핀치를 따라 켜고 끈다
  useEffect(() => {
    if (live) return
    const m = mapRef.current?.map
    if (!m) return
    m.setDraggable(unlocked)
    m.setZoomable(unlocked)
  }, [live, unlocked])

  // 풀어 둔 채 지도 밖을 누르면(= 다시 페이지를 읽으러 가면) 조용히 잠근다
  useEffect(() => {
    if (!unlocked) return
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setUnlocked(false)
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [unlocked])

  const zoomBy = (delta: number) => {
    const m = mapRef.current?.map
    if (!m) return
    const next = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, m.getLevel() + delta))
    m.setLevel(next, { animate: true })
  }

  const goHome = () => {
    const ref = mapRef.current
    if (!ref) return
    ref.map.setLevel(HOME_LEVEL)
    ref.map.panTo(ref.center)
  }

  const explorable = (live || unlocked) && view === 'ready'

  return (
    <div
      ref={rootRef}
      className={`visit-map${view === 'ready' ? ' is-ready' : ''}${explorable ? ' visit-map--live' : ''}`}
    >
      <div className="visit-map-canvas" ref={boxRef} aria-hidden="true" />

      {view !== 'ready' && (
        <div className="visit-map-placeholder">
          <MapIcon size={26} />
          {view === 'failed' && <span>{t('visitMapUnavailable')}</span>}
        </div>
      )}

      {/* 상단 글래스 바 — 여기가 어디인지(핀 라벨) */}
      {view === 'ready' && pinLabel && (
        <div className="visit-map-bar visit-map-bar--top">
          <span className="visit-map-glass visit-map-glass--label" aria-hidden="true">
            <PinIcon size={13} strokeWidth={2.2} />
            <span>{pinLabel}</span>
          </span>
          <span className="visit-map-bar-group">
            {/* 움직였을 때만 — 길을 잃지 않게 교회 자리로 되돌리는 손잡이.
                잠근 뒤에도 남겨 둔다 (누르기만 하는 버튼이라 스크롤을 붙잡지 않는다) */}
            {away && (
              <button type="button" className="visit-map-glass visit-map-ctl visit-map-home" onClick={goHome}>
                <CrosshairIcon size={14} />
                <span>{t('visitMapRecenter')}</span>
              </button>
            )}
            {/* 손가락 화면 전용 — 눌러서 풀고, 다시 눌러 잠근다 */}
            {!live && (
              <button
                type="button"
                className={`visit-map-glass visit-map-ctl visit-map-unlock${unlocked ? ' is-on' : ''}`}
                onClick={() => setUnlocked((v) => !v)}
                aria-pressed={unlocked}
              >
                {unlocked ? <LockIcon size={14} /> : <MoveIcon size={14} />}
                <span>{t(unlocked ? 'visitMapLock' : 'visitMapUnlock')}</span>
              </button>
            )}
          </span>
        </div>
      )}

      {/* 확대·축소 — 휠로도 되지만 어르신께는 눈에 보이는 버튼이 먼저다 */}
      {explorable && (
        <div className="visit-map-zoom">
          <button
            type="button"
            className="visit-map-glass visit-map-ctl"
            onClick={() => zoomBy(-1)}
            disabled={level <= MIN_LEVEL}
            aria-label={t('visitMapZoomIn')}
          >
            <PlusIcon size={16} strokeWidth={2.2} />
          </button>
          <button
            type="button"
            className="visit-map-glass visit-map-ctl"
            onClick={() => zoomBy(1)}
            disabled={level >= MAX_LEVEL}
            aria-label={t('visitMapZoomOut')}
          >
            <MinusIcon size={16} strokeWidth={2.2} />
          </button>
        </div>
      )}

      {/* 잠긴 손가락 화면: 표면 전체가 카카오맵으로 가는 버튼.
          마우스 화면·풀어 둔 손가락 화면: 표면은 지도에 내주고 '크게 보기' 필만 눌린다
          (map.css .visit-map--live) */}
      <button
        type="button"
        className="visit-map-tap"
        onClick={onOpen}
        aria-label={t('visitOpenBigMap')}
      >
        <span className="visit-map-bar visit-map-bar--bottom">
          <span className="visit-map-glass visit-map-glass--muted">Kakao Map</span>
          <span className="visit-map-glass visit-map-chip">
            <ExpandIcon size={14} />
            <span>{t('visitOpenBigMap')}</span>
          </span>
        </span>
      </button>
    </div>
  )
}

export default ChurchMap
