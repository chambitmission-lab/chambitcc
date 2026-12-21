import { lazy, Suspense, useMemo, type CSSProperties } from 'react'
import { useTickingNow } from '../../hooks/useTickingNow'
import { useLanguage } from '../../contexts/LanguageContext'
import { useAboutContent } from '../../hooks/useAboutContent'
import { useTheme } from '../../contexts/ThemeContext'
import { useThemeArt } from '../../hooks/useThemeArt'
import { VISIT_HERO, VISIT_SCENE_PAIR, visitSceneFor } from '../../utils/themeAssets'
import { EditableText } from '../../components/AboutEditor'
import { showToast } from '../../utils/toast'
import { useWorshipServices } from '../../hooks/useWorshipServices'
import { soonestService } from '../../utils/worshipSchedule'
import { writeToClipboard } from '../Bible/components/verseCopy'
import ChurchMap from './components/ChurchMap'
import TransportInfo from './components/TransportInfo'
import HeroWalk from './components/HeroWalk'
import HeroFalling from '../../components/scenery/HeroFalling'
import InviteCard from './components/InviteCard'
import LeaveNowCard from './components/LeaveNowCard'
import { KeyText } from './components/SayText'
import { parseCoords } from './geo'
import { ChurchIcon, CopyIcon, KakaoMapIcon, NaverMapIcon, PhoneIcon, PinIcon, StoreIcon, SubwayIcon, TmapIcon } from './icons'
import './Visit.css'
import { can } from '../../utils/access'
import { isNewsChristmasSeason } from '../../utils/newsChristmas'

// 겨울 히어로 성탄 트리 — 대림절 ~ 12/31 에만 받는 지연 청크(xmas/HeroXmasTree)
const HeroXmasTree = lazy(() => import('./xmas/HeroXmasTree'))

/** 히어로 하늘 — /worship 과 같은 --worship-sky-* 토큰을 시각으로 고른다 */
const moodOfHour = (h: number): 'dawn' | 'day' | 'dusk' | 'night' => {
  if (h < 8) return 'dawn'
  if (h < 17) return 'day'
  if (h < 20) return 'dusk'
  return 'night'
}

/**
 * 오시는 길 — 지도 한 장으로 안심시키고, 나머지는 필요한 사람만 펼쳐 본다.
 *
 * 방문자가 정말 원하는 건 셋뿐이다: 여기가 어디인지, 주소·전화, 그리고 길찾기.
 * 그래서 지도 카드가 맨 위에 오고 교통·주차 안내는 접어 두었다.
 */
/** 히어로 교회 사진 — public/images/visit/church-{day,night}.webp (RGBA 1600x800, scripts/build_visit_hero.py).
 *  교회만 담긴 투명 배경 레이어: 왼쪽 동 벽에서 알파가 0→1 로 올라 배경(CSS)에서 스며 나온다.
 *  라이트=낮, 다크=밤. 비우면 /about 사진을 쓴다 */
const VISIT_HERO_IMAGES = VISIT_HERO

const Visit = () => {
  const { t } = useLanguage()
  const { tx, heroBackgroundUrl } = useAboutContent()
  const { theme } = useTheme()
  // 히어로 사진 — /visit 전용 자산(왼쪽 하늘 여백 + 오른쪽 교회 구도)을 테마에 맞춰 고르고,
  // 없으면 /about 의 교회 사진으로 대체한다
  const heroImage = VISIT_HERO_IMAGES[theme] || heroBackgroundUrl
  // 전면 풍경 — 계절·테마별 가로 사진(desktop.css .has-scene)이 컷아웃 대신 무대 전체에 깔린다
  const heroScene = visitSceneFor(theme)
  const showXmasTree = heroScene?.season === 'winter' && isNewsChristmasSeason()

  // 반대 테마 사진을 한가할 때 미리 받아 둔다 — 토글 크로스페이드 순간에 빈 화면이 끼지 않도록
  useThemeArt(VISIT_SCENE_PAIR)
  const isAdminUser = can('content:manage')

  // 예배 시간표는 홈·/worship 과 같은 캐시(useWorshipServices) — 못 불러와도 오시는 길 자체는
  // 쓸 수 있어야 하므로 실패하면 빈 배열로 조용히 넘긴다
  const { data: services = [] } = useWorshipServices()
  // "다음 예배까지" 문구는 분 단위라 30초 갱신이면 충분하다(탭이 숨겨진 동안은 멈춤)
  const nowMs = useTickingNow(30_000)
  const now = useMemo(() => new Date(nowMs), [nowMs])

  const next = useMemo(() => soonestService(services, now), [services, now])

  const address = tx('visitAddress').trim()
  const postcode = tx('visitPostcode').trim()
  const phone = tx('visitPhone').trim()
  const mapQuery = tx('visitMapQuery').trim() || address
  const pinLabel = tx('visitMapPinLabel').trim()
  const coords = parseCoords(tx('visitCoords').trim())

  // 지도 앱에는 이름이 아니라 좌표를 넘긴다. 이름 검색(link/search)은 검색 결과
  // 화면으로 떨어져 교회가 중심에 오지 않는다. 좌표가 없을 때만 검색으로 물러선다.
  const place = encodeURIComponent(pinLabel || mapQuery)
  const kakaoSearchUrl = `https://map.kakao.com/link/search/${encodeURIComponent(mapQuery)}`
  const kakaoMapUrl = coords
    ? `https://map.kakao.com/link/map/${place},${coords.lat},${coords.lng}`
    : kakaoSearchUrl
  const kakaoRouteUrl = coords
    ? `https://map.kakao.com/link/to/${place},${coords.lat},${coords.lng}`
    : kakaoSearchUrl
  const naverUrl = `https://map.naver.com/p/search/${encodeURIComponent(mapQuery)}`

  const openWeb = (url: string) => window.open(url, '_blank', 'noopener')

  // T맵은 웹 길찾기 URL 이 없어 앱 스킴으로 연다. 앱이 없으면 아무 일도 일어나지
  // 않으므로, 화면이 그대로 남아 있으면 웹 지도로 대신 보내 버튼이 먹통이 되지 않게 한다.
  const openTmap = () => {
    let handled = false
    const cancel = () => {
      handled = true
    }
    window.addEventListener('pagehide', cancel, { once: true })
    document.addEventListener('visibilitychange', cancel, { once: true })
    setTimeout(() => {
      if (!handled && document.visibilityState === 'visible') openWeb(kakaoRouteUrl)
    }, 1200)
    window.location.href = coords
      ? `tmap://route?goalname=${place}&goalx=${coords.lng}&goaly=${coords.lat}`
      : `tmap://search?name=${encodeURIComponent(mapQuery)}`
  }

  const copyAddress = () => {
    const text = postcode ? `(${postcode}) ${address}` : address
    writeToClipboard(text).then((ok) => {
      showToast(ok ? t('visitCopied') : t('visitCopyFailed'), ok ? 'success' : 'error')
    })
  }

  const routeSteps = (
    [
      { key: 1, icon: <SubwayIcon size={17} strokeWidth={2} /> },
      { key: 2, icon: <StoreIcon size={17} strokeWidth={2} /> },
      { key: 3, icon: <ChurchIcon size={17} strokeWidth={2} /> },
    ] as const
  )
    .map(({ key, icon }) => {
      const titleKey = `visitRouteStep${key}Title` as const
      const descKey = `visitRouteStep${key}Desc` as const
      return { key, icon, titleKey, descKey, title: tx(titleKey).trim(), desc: tx(descKey).trim(), last: false }
    })
    .filter((s) => s.title || isAdminUser)
    .map((s, i, arr) => ({ ...s, first: i === 0, last: i === arr.length - 1 }))

  const walkStation = routeSteps.find((s) => s.key === 1)?.title
  const walkLine = routeSteps.find((s) => s.key === 1)?.desc.match(/\d+/)?.[0]
  const walkAlley = (() => {
    const step = routeSteps.find((s) => s.key === 2)
    return step?.desc || step?.title
  })()
  const walkTime = routeSteps.find((s) => s.key === 3)?.desc

  const mood = moodOfHour(next ? Math.floor(next.occ.startMin / 60) : now.getHours())

  return (
    <div className="visit-page page-stage">
      <div className="visit-shell">
        <div className="visit-body">
          {/* Hero — 레퍼런스 구도(2026-09-03): 매트한 배경(낮=하늘·햇살 / 밤=남색·금빛) 위에
              왼쪽 글자 + 길찾기 CTA, 오른쪽에서 교회가 배경에서 스며 나온다. 사진(RGBA)은 교회만 담고
              배경·글로우·나뭇가지·동심원은 전부 CSS. 모바일은 글자 위 / 교회 아래-오른쪽으로 세로 구도 */}
          <header
            className={`visit-hero visit-hero--${mood}${heroImage ? ' has-photo' : ''}${heroScene ? ' has-scene' : ''}`}
            data-scene-ink={heroScene?.ink}
            data-scene-season={heroScene?.season}
            data-scene-ink-m={heroScene ? (heroScene.inkMobile ?? heroScene.ink) : undefined}
            style={heroScene ? ({ '--visit-scene': `url(${heroScene.src})` } as CSSProperties) : undefined}
          >
            <div className="visit-hero-stage">
              <div className="visit-hero-deco" aria-hidden="true" />
              <div className="visit-hero-branch" aria-hidden="true" />
              {/* 건물 컷아웃 — 풍경 사진이 깔리면 안 그린다(숨겨도 내려받기는 일어나므로) */}
              {heroImage && !heroScene && (
                <div className="visit-hero-photo" aria-hidden="true">
                  <img className="visit-hero-img" src={heroImage} alt="" decoding="async" fetchPriority="high" />
                </div>
              )}
              {/* 걷는 길(PC 만) — 역 → 골목 → 1층 입구를 발자국으로. 문구는 아래 경로 레일과 같은 편집 문구 */}
              {/* 내려앉는 것들 — 라이트 풍경일 때만: 봄 벚꽃잎·가을 낙엽·겨울 눈송이(components/scenery/heroFalling.css), 여름은 없음 */}
              {/* 성탄 트리 — 겨울 풍경 사진의 왼쪽 흰 동 벽에. 밤=전구, 낮=별 틀·와이어 뼈대만 */}
              {showXmasTree && (
                <Suspense fallback={null}>
                  <HeroXmasTree theme={theme} />
                </Suspense>
              )}
              {theme === 'light' && <HeroFalling season={heroScene?.season} />}
              {heroImage && <HeroWalk goal={heroScene?.goal} sceneAspect={heroScene?.aspect} snow={heroScene?.season === 'winter'} station={walkStation} line={walkLine} alley={walkAlley} time={walkTime} />}
              <div className="visit-hero-body">
                <span className="visit-hero-label">
                  <PinIcon size={13} strokeWidth={2.2} />
                  {t('visitLabel')}
                </span>
                <h1 className="visit-hero-title">
                  <EditableText fieldKey="visitTitle" isAdmin={isAdminUser}>
                    {tx('visitTitle')}
                  </EditableText>
                </h1>
                <p className="visit-hero-subtitle">
                  {/* 호선·역·분만 굵게 건진다 — 아래 안내 문장과 같은 규칙(SayText) */}
                  <EditableText fieldKey="visitSubtitle" isAdmin={isAdminUser}>
                    <KeyText text={tx('visitSubtitle')} />
                  </EditableText>
                </p>
                {/* 길찾기 — 히어로에서 바로 카카오맵 경로로. 아래 3버튼(카카오/네이버/T맵)은 그대로 */}
                <button type="button" className="visit-hero-cta" onClick={() => openWeb(kakaoRouteUrl)}>
                  <span>{t('visitHeroCta')}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14" />
                    <path d="M13 6l6 6-6 6" />
                  </svg>
                </button>
              </div>
            </div>

            {/* 경로 요약 — 역 → 골목 → 교회. 제목이 비어 있는 칸은 숨긴다.
                --route-count: 진행선이 첫 점~마지막 점 중심에서 정확히 끝나도록 칼럼 수를 CSS에 알린다 */}
            {routeSteps.length > 0 && (
              <ol
                className="visit-route"
                style={{ '--route-count': routeSteps.length } as CSSProperties}
                aria-label={t('visitSubtitle')}
              >
                {routeSteps.map((step) => (
                  <li key={step.key} className={`visit-route-step${step.last ? ' is-last' : ''}`}>
                    {/* 머리말 — 영어 STEP n 대신 출발 · 길목 · 도착 */}
                    <span className="visit-route-num">
                      {step.last ? t('visitRouteArrive') : step.first ? t('visitRouteStart') : t('visitRouteVia')}
                    </span>
                    <span className="visit-route-dot">{step.icon}</span>
                    <strong className="visit-route-title">
                      <EditableText fieldKey={step.titleKey} isAdmin={isAdminUser}>
                        {step.title}
                      </EditableText>
                    </strong>
                    {(step.desc || isAdminUser) && (
                      <span className="visit-route-desc">
                        <EditableText fieldKey={step.descKey} isAdmin={isAdminUser}>
                          {step.desc}
                        </EditableText>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </header>

          {/* 지도 — 레거시가 주던 "여기 어디쯤이구나". 누르면 카카오맵으로 넘어간다 */}
          <ChurchMap coords={coords} pinLabel={pinLabel} onOpen={() => openWeb(kakaoMapUrl)} />

          {/* PC(lg+) 2단 — 좌: 읽는 안내 / 우: 지금 당장 쓰는 것(주소·전화·길찾기).
              래퍼 3개는 lg 미만에서 display:contents 라 모바일은 DOM 순서 그대로 흐른다. */}
          <div className="visit-columns">
            <div className="visit-col-side">
              <section className="visit-actions">
                {/* 주소 · 전화 · 길찾기 — 한 장의 카드. 줄마다 '무엇'(작은 이름표)과 '할 일'(글자 버튼)이 짝을 이룬다.
                    아이콘만 있는 동그란 버튼은 무슨 일을 하는지 눌러 봐야 알아서, 글자를 적은 버튼으로 바꿨다 */}
                <div className="visit-contact">
                  <div className="visit-contact-row">
                    <span className="visit-contact-main">
                      <span className="visit-contact-label">{t('visitAddressLabel')}</span>
                      <span className="visit-contact-value">
                        <EditableText fieldKey="visitAddress" isAdmin={isAdminUser}>
                          {address}
                        </EditableText>
                      </span>
                      {(postcode || isAdminUser) && (
                        <span className="visit-contact-sub">
                          <EditableText fieldKey="visitPostcode" isAdmin={isAdminUser}>
                            {postcode ? `(${postcode})` : ''}
                          </EditableText>
                        </span>
                      )}
                    </span>
                    <button type="button" className="visit-contact-action" onClick={copyAddress}>
                      <CopyIcon size={15} />
                      <span>{t('visitCopyAddress')}</span>
                    </button>
                  </div>

                  {(phone || isAdminUser) && (
                    <div className="visit-contact-row">
                      <span className="visit-contact-main">
                        <span className="visit-contact-label">{t('visitPhoneLabel')}</span>
                        <span className="visit-contact-value">
                          <EditableText fieldKey="visitPhone" isAdmin={isAdminUser}>
                            {phone}
                          </EditableText>
                        </span>
                      </span>
                      {phone && (
                        <a className="visit-contact-action" href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>
                          <PhoneIcon size={15} />
                          <span>{t('visitCall')}</span>
                        </a>
                      )}
                    </div>
                  )}

                  {/* 길찾기 — 실제 내비게이션은 각자 쓰는 앱에 위임한다.
                      T맵은 앱 스킴뿐이라 마우스 화면(PC)에서는 숨긴다(contact.css) */}
                  <div className="visit-contact-row visit-contact-row--maps">
                    <span className="visit-contact-label">{t('visitRouteLabel')}</span>
                    <div className="visit-maps">
                      <button type="button" className="visit-map-btn" onClick={() => openWeb(kakaoRouteUrl)}>
                        <KakaoMapIcon size={22} />
                        <span>{t('visitOpenKakao')}</span>
                      </button>
                      <button type="button" className="visit-map-btn" onClick={() => openWeb(naverUrl)}>
                        <NaverMapIcon size={22} />
                        <span>{t('visitOpenNaver')}</span>
                      </button>
                      <button type="button" className="visit-map-btn visit-map-btn--app" onClick={openTmap}>
                        <TmapIcon size={22} />
                        <span>{t('visitOpenTmap')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* 지금 출발하면 — 다음 예배 카운트다운 + (원하면) 내 위치 기준 어림 소요시간.
                  예배 시간을 아는 페이지라야 "언제 나설까"에 답한다 */}
              <LeaveNowCard church={coords} nextServiceName={next?.service.name} nextServiceInMin={next?.occ.minutes} />
            </div>

            <div className="visit-col-main">
              {/* 교통·주차·처음 오시는 분 — 탭으로 나눠 필요한 안내만 집중해서 본다 */}
              <TransportInfo isAdminUser={isAdminUser} />

              <InviteCard />

              {isAdminUser && <p className="visit-admin-hint">{t('visitAdminHint')}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Visit
