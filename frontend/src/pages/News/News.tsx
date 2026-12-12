import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import type { Translation } from '../../locales'
import { useThemeArt } from '../../hooks/useThemeArt'
import { NEWS_HERO, OFFERING_HERO, type ThemePair } from '../../utils/themeAssets'
import { useQueryClient } from '@tanstack/react-query'
import { getBulletinDetail } from '../../api/bulletin'
import { useBulletins, bulletinKeys } from '../../hooks/useBulletins'
import { showToast } from '../../utils/toast'
import { newsSeen } from '../../components/layout/NewHeader/components/newsSeen'
import type { Bulletin } from '../../types/bulletin'
// 뷰어 바탕(BulletinOpening)이 뷰어 청크보다 먼저 뜨므로 스타일만 미리 받는다
import './components/InstagramBulletinViewer.css'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import {
  loadBulletinShelf,
  loadBulletinViewer,
  loadBulletinWeekly,
  loadCouncil,
  loadDigitalBulletin,
  loadEventAlbum,
  loadNewFamily,
  loadNoticeArchive,
  loadOffering,
  warmAllNewsTabs,
  warmNewsTab,
} from './newsChunks'
import { warmImage, warmPagesAround } from './components/bulletinWarm'
import { useDigitalBulletin } from '../../hooks/useDigitalBulletin'
import { can } from '../../utils/access'
import NewsSection from './components/NewsSection'
import './news-seg-glass.css'
import './news-hero.css'
import NewsPaperRail from './components/NewsPaperRail'
import { isNewsChristmasSeason } from '../../utils/newsChristmas'
import {
  MegaphoneIcon,
  NoticeBoardIcon,
  BulletinIcon,
  SproutIcon,
  AlbumIcon,
  OfferingBoxIcon,
  CouncilIcon,
  ImagePageIcon,
  ScreenPageIcon,
  SignalIcon,
} from './components/NewsIcons'

// 기본 탭(소식)만 이 청크에 싣고 나머지 탭·주보 뷰어는 열 때 받는다(newsChunks.ts).
// 첫 화면이 뜬 뒤 한가할 때와 탭에 손이 닿을 때 미리 받아 두어 탭 전환은 기다림이 없다
const NoticeArchiveSection = lazy(loadNoticeArchive)
const NewFamilySection = lazy(loadNewFamily)
const EventAlbumSection = lazy(loadEventAlbum)
const CouncilSection = lazy(loadCouncil)
const OfferingSection = lazy(loadOffering)
const BulletinShelf = lazy(loadBulletinShelf)
const BulletinWeekly = lazy(loadBulletinWeekly)
const DigitalBulletin = lazy(loadDigitalBulletin)
const InstagramBulletinViewer = lazy(loadBulletinViewer)

// 성탄 장식(대림절 ~ 12/31) — 그 기간에만 받는 지연 청크. 같은 파일이라 한 번만 받는다
const xmasChunk = () => import('./christmas/NewsChristmas')
const NewsXmasLights = lazy(() => xmasChunk().then((m) => ({ default: m.NewsXmasLights })))
const NewsXmasSegDecor = lazy(() => xmasChunk().then((m) => ({ default: m.NewsXmasSegDecor })))
const NewsXmasHeaderSnow = lazy(() => xmasChunk().then((m) => ({ default: m.NewsXmasHeaderSnow })))
const NewsXmasMarkerSpark = lazy(() => xmasChunk().then((m) => ({ default: m.NewsXmasMarkerSpark })))
const NewsXmasTitleSnow = lazy(() => xmasChunk().then((m) => ({ default: m.NewsXmasTitleSnow })))
const NewsXmasRailLedge = lazy(() => xmasChunk().then((m) => ({ default: m.NewsXmasRailLedge })))

/** 최상위 그룹 — 소식 허브 */
type SectionKey = 'news' | 'notice' | 'bulletin' | 'new-family' | 'event-album' | 'council' | 'offering'
/** 주보 하위 탭 */
type BulletinTabKey = 'image' | 'digital'

// 선택 마커 색 — 소식은 기본 브랜드, 나머지는 같은 블루 계열 안에서 한 톤씩만 옮긴다
// (주보: 남색 쪽 · 새가족: 맑은 하늘 쪽 · 행사: 보랏빛 쪽). 정보색 재도입이 아니라 미세 변주.
const SECTIONS: {
  key: SectionKey
  Icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactElement
  labelKey: keyof Translation
  seal?: { from: string; to: string }
}[] = [
  { key: 'news', Icon: MegaphoneIcon, labelKey: 'newsTabNews' },
  // 공지는 소식과 데이터 소스가 다르다(notifications) — 분류 칩이 아니라 이 줄에 둔다
  { key: 'notice', Icon: NoticeBoardIcon, labelKey: 'newsTabNotice', seal: { from: '#4a93f2', to: '#2a6fd6' } },
  { key: 'bulletin', Icon: BulletinIcon, labelKey: 'newsTabBulletin', seal: { from: '#5b8cf0', to: '#3562d9' } },
  { key: 'new-family', Icon: SproutIcon, labelKey: 'newsTabNewFamily', seal: { from: '#45a8f7', to: '#1f86e8' } },
  { key: 'event-album', Icon: AlbumIcon, labelKey: 'newsTabEventAlbum', seal: { from: '#6f86f4', to: '#4d5ee0' } },
  // 당회소식 — 레거시 메뉴 순서(교회소식·주보·새가족·당회소식·헌금)대로 헌금 앞
  { key: 'council', Icon: CouncilIcon, labelKey: 'newsTabCouncil', seal: { from: '#5a7fe8', to: '#3458c9' } },
  { key: 'offering', Icon: OfferingBoxIcon, labelKey: 'newsTabOffering', seal: { from: '#3ea7f0', to: '#1a6fd4' } },
]

// 탭별 히어로 삽화(CSS 배경, news-hero.css·offering.css) — 활성 탭의 쌍만 테마 토글 선요청에 등록한다
const SECTION_ART: Partial<Record<SectionKey, ThemePair>> = {
  news: NEWS_HERO.news,
  'new-family': NEWS_HERO['new-family'],
  'event-album': NEWS_HERO['event-album'],
  offering: OFFERING_HERO,
}

const isSectionKey = (value: string | null): value is SectionKey =>
  value === 'news' ||
  value === 'notice' ||
  value === 'bulletin' ||
  value === 'new-family' ||
  value === 'event-album' ||
  value === 'council' ||
  value === 'offering'


/**
 * 공유 링크로 주보를 여는 동안의 자리 — 뷰어(InstagramBulletinViewer)와 같은 포털·같은 바탕색.
 * 상세가 도착하면 뷰어가 같은 자리에 그대로 겹쳐 떠서 화면이 바뀌는 느낌 없이 쪽만 나타난다.
 * 목록 캐시에 표지 썸네일이 있으면 뷰어처럼 표지 색을 번지게 깐다.
 */
const BulletinOpening = ({ thumbnail }: { thumbnail?: string }) =>
  createPortal(
    <div className="instagram-viewer" aria-busy="true">
      <div className="bv-amb" aria-hidden="true">
        {thumbnail && <div className="bv-amb-layer" style={{ backgroundImage: `url("${thumbnail}")` }} />}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/60 border-t-transparent rounded-full animate-spin" />
      </div>
    </div>,
    document.body,
  )

const News = () => {
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const section: SectionKey = isSectionKey(tabParam) ? tabParam : 'news'
  const activeSection = SECTIONS.find(s => s.key === section)
  // 헤더 소식 패널의 새 글 배지는 "읽으면 사라진다" — 이 탭을 본 시각을 남긴다.
  // 떠날 때도 한 번 더 — 보고 있는 동안 올라온 글까지 읽은 것으로
  useEffect(() => {
    newsSeen.mark(section)
    return () => newsSeen.mark(section)
  }, [section])
  useThemeArt(SECTION_ART[section] ?? NEWS_HERO.news, section in SECTION_ART)
  // 성탄 장식 기간 — 화면이 떠 있는 동안 바뀌지 않게 처음 한 번만 정한다
  const [xmas] = useState(isNewsChristmasSeason)
  // 눈이 내려앉을 탭 막대 눈더미 윗면 · 눈 판 높이를 잴 머리말/탭 막대
  const [segGround, setSegGround] = useState<HTMLSpanElement | null>(null)
  const [headerEl, setHeaderEl] = useState<HTMLElement | null>(null)
  const [segEl, setSegEl] = useState<HTMLDivElement | null>(null)

  // 목록은 React Query 캐시 우선 — 재방문 시 캐시로 즉시 그리고 뒤에서 조용히 갱신
  // 주보 목록을 쓰는 곳은 주보 탭과 PC 오른쪽 레일뿐 — 폰에서 다른 탭을 볼 땐 받지 않는다
  // (목록 요청은 표지 그림·쪽 미리보기까지 줄줄이 불러 소식 목록과 대역폭을 다퉜다)
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const { data: bulletins = [], isLoading: loading, error: listError } = useBulletins(20, section === 'bulletin' || isDesktop)
  const qc = useQueryClient()
  const [selectedBulletin, setSelectedBulletin] = useState<Bulletin | null>(null)
  // 상세를 여는 중인 주보 id — 카드에 busy 표시 + 중복 탭 방지
  const [openingId, setOpeningId] = useState<number | null>(null)
  const [viewMode, setViewMode] = useState<'list' | 'view'>('list')
  // 히어로 쪽 띠에서 고른 쪽 — 뷰어를 그 쪽부터 연다
  const [startPage, setStartPage] = useState(0)
  // 이미지 주보가 기본(2026-11-07 사용자 요청) — 디지털 주보는 옆 탭으로.
  // 챗봇 참비의 "디지털 주보 보기" 칩(/news?tab=bulletin&view=digital)은 그 탭을 바로 연다
  const [tab, setTab] = useState<BulletinTabKey>(() =>
    searchParams.get('view') === 'digital' ? 'digital' : 'image',
  )

  const handleSectionChange = (next: SectionKey) => {
    // replace — 탭 전환마다 히스토리가 쌓여 뒤로가기가 먹통이 되는 걸 막는다
    setSearchParams(next === 'news' ? {} : { tab: next }, { replace: true })
  }

  const handleBulletinClick = async (bulletin: Bulletin, page = 0) => {
    if (openingId !== null) return
    setOpeningId(bulletin.id)
    // 상세를 기다리는 동안 그림부터 받기 시작한다 — 히어로 미리보기(preview)나 지난 상세 캐시에 쪽 목록이
    // 있으면 펼칠 쪽과 옆 쪽, 없으면 표지(= 첫 쪽 읽기용)라도
    const known =
      qc.getQueryData<Bulletin>(bulletinKeys.detail(bulletin.id)) ??
      qc.getQueryData<Bulletin>(bulletinKeys.preview(bulletin.id))
    if (known?.pages?.length) warmPagesAround(known.pages, page)
    else if (page === 0) warmImage(bulletin.cover_url)
    try {
      // fetchQuery 는 staleTime 내 캐시가 있으면 네트워크 없이 즉시 반환 —
      // 한 번 본 주보는 재열람이 바로 열린다
      // 뷰어 청크도 상세와 나란히 — 둘 다 온 뒤에 화면을 바꿔 빈 바탕이 끼지 않는다
      const [detail] = await Promise.all([
        qc.fetchQuery({
          queryKey: bulletinKeys.detail(bulletin.id),
          queryFn: () => getBulletinDetail(bulletin.id),
        }),
        loadBulletinViewer(),
      ])
      setSelectedBulletin(detail)
      setStartPage(page)
      setViewMode('view')
    } catch (error) {
      showToast(error instanceof Error ? error.message : t('newsBulletinOpenFailed'), 'error')
    } finally {
      setOpeningId(null)
    }
  }

  const handleBack = () => {
    setSelectedBulletin(null)
    setViewMode('list')
  }

  // 공유 링크(#/news?tab=bulletin&b=28)로 들어오면 그 주보를 바로 연다 — 한 번만 열리게 파라미터는 지운다.
  // 목록을 기다리지 않는다: 상세는 id 만 있으면 되고, RouteDataPrefetch 가 청크와 나란히 이미 요청해 둬서
  // 대개 캐시에서 바로 나온다. 여는 동안은 소식 목록 대신 뷰어 바탕(아래 BulletinOpening)을 보여
  // "소식 화면에 들렀다가 간다"는 끊김이 없다.
  const deepLinkId = Number(searchParams.get('b')) || null
  const [pendingDeepLink, setPendingDeepLink] = useState<number | null>(deepLinkId)
  useEffect(() => {
    if (!deepLinkId) return
    // 이미 열린 /news 에서 공유 링크로 다시 들어온 경우(알림 등)도 같은 자리를 깐다
    setPendingDeepLink(deepLinkId)
    setSearchParams(
      prev => {
        const next = new URLSearchParams(prev)
        next.delete('b')
        return next
      },
      { replace: true },
    )
    // 목록(최근 20개) 밖의 주보도 상세 조회는 id 만 있으면 된다
    void handleBulletinClick(
      qc.getQueryData<Bulletin[]>(bulletinKeys.list())?.find(b => b.id === deepLinkId) ?? ({ id: deepLinkId } as Bulletin),
    ).finally(() => setPendingDeepLink(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLinkId])

  // 나머지 탭 청크 — 첫 화면이 그려진 뒤 한가할 때 받아 둔다
  useEffect(() => {
    const timer = window.setTimeout(warmAllNewsTabs, 1500)
    return () => window.clearTimeout(timer)
  }, [])

  if (viewMode === 'view' && selectedBulletin) {
    // 마무리 카드의 '지난 주 주보' — 최근 목록(20개)에 지난 주보 연도별 캐시까지 합쳐 날짜순으로 바로 다음 칸.
    // 연도별로 연 옛 주보도, 최근 목록 끝 주보도 그 앞 주를 찾는다
    const known = new Map<number, Bulletin>()
    for (const b of bulletins) known.set(b.id, b)
    for (const [, list] of qc.getQueriesData<Bulletin[]>({ queryKey: [...bulletinKeys.all, 'year'] }))
      for (const b of list ?? []) known.set(b.id, b)
    const ordered = [...known.values()].sort((a, b) => b.bulletin_date.localeCompare(a.bulletin_date))
    const idx = ordered.findIndex(b => b.id === selectedBulletin.id)
    const older = idx >= 0 ? ordered[idx + 1] : undefined
    return (
      <Suspense fallback={<BulletinOpening thumbnail={selectedBulletin.thumbnail_url} />}>
        <InstagramBulletinViewer
          key={selectedBulletin.id}
          bulletin={selectedBulletin}
          initialPage={startPage}
          onClose={handleBack}
          olderBulletin={older}
          onOpenBulletin={b => handleBulletinClick(b)}
          opening={openingId !== null}
        />
      </Suspense>
    )
  }

  if (pendingDeepLink) {
    // 공유 링크로 여는 중 — 뷰어와 같은 바탕을 먼저 깔아 두어, 상세가 오면 그 자리에서 쪽이 떠오른다
    const known = bulletins.find(b => b.id === pendingDeepLink)
    return <BulletinOpening thumbnail={known?.thumbnail_url} />
  }

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] text-gray-900 dark:text-gray-100 page-stage">
      {/* lg+: 좁은 폰 프레임을 풀고 본문(넓은 카드) + 우측 위젯 레일 2컬럼으로.
          좌측 레일 오프셋은 전역 main(App.tsx)이 이미 잡아주므로 여기선
          레일 바로 옆까지 붙는 여백(px-5)만 두어 본문에 시선이 모이게 한다 */}
      <div className="lg:max-w-[1240px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-5 lg:pt-3 lg:pb-12">
      {/* lg:overflow-clip(hidden 아님) — 둥근 모서리는 똑같이 자르면서 스크롤 컨테이너를 만들지 않아
          안쪽 sticky(행사 앨범 2단의 왼쪽 목록)가 화면에 붙는다 */}
      <div className="relative max-w-md mx-auto bg-[var(--app-canvas)] min-h-screen pb-20 lg:max-w-none lg:mx-0 lg:flex-1 lg:min-w-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-clip lg:min-h-0">
        {/* 성탄 — 머리말·탭 막대 위 /worship 눈(일부는 탭 막대 눈더미에 앉는다) */}
        {xmas && (
          <Suspense fallback={null}>
            <NewsXmasHeaderSnow header={headerEl} seg={segEl} ground={segGround} />
          </Suspense>
        )}
        {/* 헤더 — 성탄 기간엔 위에 전구 줄 자리, 오른쪽에 트리 자리를 비운다 */}
        <header
          ref={setHeaderEl}
          className={`relative px-4 pb-2 lg:px-6 lg:pb-3 ${xmas ? 'pt-[30px] lg:pt-10' : 'pt-5 lg:pt-7'}`}
        >
          {xmas && (
            <Suspense fallback={null}>
              <NewsXmasLights />
            </Suspense>
          )}
          <p className="text-brand text-[11.5px] lg:text-[13px] font-bold tracking-[0.12em] uppercase mb-1.5">
            NEWS
          </p>
          <h1 className="text-ink-strong text-[26px] lg:text-[34px] font-bold leading-none tracking-[-0.02em]">
            {xmas ? (
              <span className="relative inline-block">
                {t('newsPageTitle')}
                <Suspense fallback={null}>
                  <NewsXmasTitleSnow text={t('newsPageTitle')} />
                </Suspense>
              </span>
            ) : (
              t('newsPageTitle')
            )}
          </h1>
          <p className={`text-gray-500 dark:text-white/55 text-[13px] lg:text-[16px] lg:text-gray-600 lg:mt-3 mt-2 ${xmas ? 'pr-[90px]' : ''}`}>
            {t('newsPageSubtitle')}
          </p>
        </header>

        {/* 그룹 세그먼트 — 소식 허브 7탭 */}
        <div ref={setSegEl} className="news-seg-wrap relative px-4 pt-2 pb-1 lg:px-6">
          <SegmentTrack
            count={SECTIONS.length}
            index={SECTIONS.findIndex(s => s.key === section)}
            className="news-seg flex p-1"
            markerClassName="seal-marker news-seg__marker rounded-xl [--seal-radius:0.75rem] transition-[transform,background] duration-300"
            markerStyle={
              activeSection?.seal
                ? ({ '--seal-from': activeSection.seal.from, '--seal-to': activeSection.seal.to } as React.CSSProperties)
                : undefined
            }
            markerChildren={
              xmas ? (
                <Suspense fallback={null}>
                  <NewsXmasMarkerSpark />
                </Suspense>
              ) : undefined
            }
            decor={
              xmas ? (
                <Suspense fallback={null}>
                  <NewsXmasSegDecor groundRef={setSegGround} />
                </Suspense>
              ) : undefined
            }
          >
            {SECTIONS.map(s => (
              <button
                key={s.key}
                type="button"
                onClick={() => handleSectionChange(s.key)}
                onPointerEnter={() => warmNewsTab(s.key)}
                onPointerDown={() => warmNewsTab(s.key)}
                onFocus={() => warmNewsTab(s.key)}
                aria-pressed={section === s.key}
                className={[
                  // 탭이 7개라 한 칸이 320px 폭에서 ~43px, 390px 에서도 ~53px 밖에 안 된다. 가장 긴
                  // '새가족'(3글자)이 기준 — 폰 폭(<480px)에선 아이콘을 접고 글자만 남겨 줄이 깨지지 않게 한다.
                  'relative z-10 flex-1 min-w-0 h-10 rounded-xl text-[11.5px] min-[380px]:text-[12px] lg:h-12 lg:text-[15.5px] font-bold transition-colors duration-200',
                  'inline-flex items-center justify-center gap-0.5 min-[400px]:gap-1 lg:gap-1.5 whitespace-nowrap',
                  section === s.key
                    ? 'text-white'
                    : 'text-gray-600 dark:text-white/60 hover:text-brand dark:hover:text-white active:scale-[0.97]',
                ].join(' ')}
              >
                <s.Icon width={14} height={14} className="hidden min-[480px]:block shrink-0 lg:w-[18px] lg:h-[18px]" />
                {t(s.labelKey)}
              </button>
            ))}
          </SegmentTrack>
        </div>

        {/* 교회소식 게시판 */}
        {section === 'news' && <NewsSection />}

        {/* 아래 탭들은 지연 청크 — 대개 미리 받아 둬 자리 표시가 보일 일은 드물다 */}
        <Suspense fallback={<SectionFallback />}>

        {/* 공지 아카이브 — 홈 배너에서 내려간 지난 공지 */}
        {section === 'notice' && <NoticeArchiveSection />}

        {/* 새가족 앨범 */}
        {section === 'new-family' && <NewFamilySection />}

        {/* 행사 앨범 */}
        {section === 'event-album' && <EventAlbumSection />}

        {/* 당회소식 */}
        {section === 'council' && <CouncilSection />}

        {/* 온라인 헌금 안내 */}
        {section === 'offering' && <OfferingSection />}

        {/* 주보 하위 탭 pill */}
        {section === 'bulletin' && (
          <div className="px-4 pt-3 pb-1 lg:px-6 lg:pt-4">
            <SegmentTrack
              count={2}
              index={tab === 'image' ? 0 : 1}
              className="inline-flex p-1 rounded-full bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07] shadow-sm"
              markerClassName="seal-marker rounded-full"
            >
              <TabPill active={tab === 'image'} onClick={() => setTab('image')}>
                <ImagePageIcon width={15} height={15} className="shrink-0 lg:w-[18px] lg:h-[18px]" />
                {t('newsBulletinTabImage')}
              </TabPill>
              <TabPill active={tab === 'digital'} onClick={() => setTab('digital')}>
                <ScreenPageIcon width={15} height={15} className="shrink-0 lg:w-[18px] lg:h-[18px]" />
                {t('newsBulletinTabDigital')}
              </TabPill>
            </SegmentTrack>
          </div>
        )}

        {/* 이미지 주보 */}
        {section === 'bulletin' && tab === 'image' && (
          <div className="px-4 pt-3 pb-8 lg:px-6 lg:pt-4">
            {loading ? (
              <SkeletonCards />
            ) : bulletins.length === 0 ? (
              // 캐시도 없이 실패한 경우와 진짜 빈 목록을 구분한다
              listError ? <ErrorState /> : <EmptyState />
            ) : (
              <BulletinShelf bulletins={bulletins} openingId={openingId} onOpen={handleBulletinClick} />
            )}
          </div>
        )}

        {/* 디지털 주보 */}
        {section === 'bulletin' && tab === 'digital' && (
          <div className="pt-3 pb-8">
            <DigitalBulletinTab
              onOpenPaper={id => {
                const target = id != null ? bulletins.find(b => b.id === id) ?? ({ id } as Bulletin) : bulletins[0]
                if (target) void handleBulletinClick(target)
                else setTab('image')
              }}
            />
          </div>
        )}
        </Suspense>
      </div>

      {/* 우측 위젯 레일 — '참빛 주보 1면'(NewsPaperRail). 본문이 어느 섹션이든
          이번 주 주보로 한 번에 되돌아올 수 있는 길을 열어둔다 */}
      {/* sticky top 은 본문 열의 실제 top(고정 헤더 56px + 컨테이너 lg:pt-3 12px = 68px)과
          같아야 한다. 72px(4.5rem)로 두면 sticky 가 정적 위치보다 아래로 밀어내서
          우측 열만 4px 내려앉는다 */}
      {/* 성탄 기간엔 첫 카드 위 눈 쌓임 자리로 위 여백 16px 을 두고 그만큼 끌어올린다(rail-lift--xmas·top 3.25rem) —
          카드 자체의 위치는 평소와 같다 */}
      {/* 모든 탭이 같은 본문 폭을 쓴다 — 예전엔 디지털 주보만 레일을 숨겨 그 탭만 넓어졌다(2026-11-07) */}
      <aside className={`rail-lift ${xmas ? 'rail-lift--xmas lg:top-[3.25rem]' : 'lg:top-[4.25rem]'} hidden lg:flex lg:w-[312px] lg:shrink-0 lg:flex-col lg:gap-3 lg:sticky lg:max-h-[calc((100dvh-5.25rem)/var(--az,1))] lg:overflow-y-auto scrollbar-hide lg:[&>*]:shrink-0`}>
        {xmas && (
          <Suspense fallback={null}>
            <NewsXmasRailLedge />
          </Suspense>
        )}
        {/* 폰에선 마운트하지 않는다 — 숨겨도 레일의 주보 요청·명조 글꼴이 살아나기 때문 */}
        {isDesktop && <NewsPaperRail
          bulletins={bulletins}
          sections={SECTIONS.filter(sec => sec.key !== section).map(sec => ({ key: sec.key, label: t(sec.labelKey), Icon: sec.Icon }))}
          openingId={openingId}
          onSectionChange={handleSectionChange}
          onBulletinClick={handleBulletinClick}
        />}
      </aside>
      </div>
    </div>
  )
}

// ── Segment Track ────────────────────────────────
// 선택 표시를 배경 페이드가 아니라 트랙 위를 미끄러지는 마커로 준다(/bible 구약·신약 세그먼트와 같은 감각).
// 자식 버튼들은 flex-1 로 폭이 균등해야 마커 위치가 맞는다. 트랙 좌우 패딩은 0.25rem(p-1) 기준.
const SegmentTrack = ({
  count,
  index,
  className,
  markerClassName,
  markerStyle,
  markerChildren,
  decor,
  children,
}: {
  count: number
  index: number
  className: string
  markerClassName: string
  /** 마커 색 변주용 CSS 변수(--seal-from/--seal-to) 등 */
  markerStyle?: React.CSSProperties
  /** 마커 위에 얹는 것(성탄 별빛) */
  markerChildren?: React.ReactNode
  /** 트랙 위에 얹는 장식(성탄 눈 쌓임·트리) — 트랙 기준 absolute */
  decor?: React.ReactNode
  children: React.ReactNode
}) => (
  <div className={`relative isolate ${className}`}>
    {decor}
    <span
      aria-hidden="true"
      className={`absolute z-0 top-1 bottom-1 left-1 transition-transform duration-300 ease-[cubic-bezier(0.34,1.3,0.5,1)] will-change-transform motion-reduce:transition-none ${markerClassName}`}
      style={{
        ...markerStyle,
        width: `calc((100% - 0.5rem) / ${count})`,
        transform: `translateX(${Math.max(index, 0) * 100}%)`,
      }}
    >
      {markerChildren}
    </span>
    {children}
  </div>
)

// ── Tab Pill ─────────────────────────────────────
const TabPill = ({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) => (
  <button
    type="button"
    onClick={onClick}
    className={[
      'relative z-10 flex-1 px-4 h-9 rounded-full text-[12.5px] lg:h-11 lg:px-6 lg:text-[15.5px] font-bold whitespace-nowrap transition-colors duration-200',
      'inline-flex items-center justify-center gap-1.5',
      active ? 'text-white' : 'text-gray-600 dark:text-white/65 hover:text-gray-900 dark:hover:text-white',
    ].join(' ')}
  >
    {children}
  </button>
)

// ── Skeleton / Empty ─────────────────────────────
/** 디지털 주보 — 모두에게 넘겨보기, 관리자는 편집 화면(인라인 편집·PC 편집기)으로 바꿔 볼 수 있다 */
const DigitalBulletinTab = ({ onOpenPaper }: { onOpenPaper: (bulletinId: number | null) => void }) => {
  const { t } = useLanguage()
  const { isLoading } = useDigitalBulletin()
  const isAdmin = can('content:manage')
  const [mode, setMode] = useState<'read' | 'edit'>('read')

  if (isLoading) {
    return (
      <div className="px-4 lg:px-6">
        <div className="h-[520px] rounded-3xl bg-gray-200/70 dark:bg-white/[0.06] animate-pulse" />
      </div>
    )
  }
  return (
    <>
      {isAdmin && (
        <div className="px-4 lg:px-6 mb-3 flex justify-end">
          <div className="inline-flex p-1 rounded-full bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07]">
            {(['read', 'edit'] as const).map(m => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={[
                  'px-3.5 h-8 lg:h-9 rounded-full text-[12.5px] lg:text-[14px] font-bold transition-colors',
                  mode === m ? 'bg-brand text-white' : 'text-gray-600 dark:text-white/60 hover:text-brand',
                ].join(' ')}
              >
                {t(m === 'read' ? 'newsStoryReadView' : 'newsStoryEditView')}
              </button>
            ))}
          </div>
        </div>
      )}
      {mode === 'edit' && isAdmin ? <DigitalBulletin /> : <BulletinWeekly onOpenPaper={onOpenPaper} />}
    </>
  )
}

/** 탭 청크를 받는 동안의 자리 — 히어로 카드 한 장 크기 */
const SectionFallback = () => (
  <div className="px-4 pt-3 pb-8 lg:px-6 lg:pt-4" aria-busy="true">
    <div className="h-[168px] lg:h-[212px] rounded-3xl bg-gray-200/70 dark:bg-white/[0.06] animate-pulse" />
  </div>
)

// BulletinShelf 와 같은 뼈대 — 히어로(lg 가로 분할) + 커버플로우 세 장
const SkeletonCards = () => (
  <div>
    <div className="h-[520px] lg:h-[404px] rounded-[1.625rem] bg-gray-200/70 dark:bg-white/[0.06] animate-pulse" />
    <div className="mt-7 lg:mt-9 h-6 w-24 rounded-lg bg-gray-200/70 dark:bg-white/[0.06] animate-pulse" />
    <div className="flex justify-center items-center gap-3 pt-6 pb-12">
      <div className="w-[100px] h-[150px] lg:w-[128px] lg:h-[190px] rounded-[10px] bg-gray-200/50 dark:bg-white/[0.04] animate-pulse" />
      <div className="w-[132px] h-[196px] lg:w-[168px] lg:h-[250px] rounded-[10px] bg-gray-200/70 dark:bg-white/[0.06] animate-pulse" />
      <div className="w-[100px] h-[150px] lg:w-[128px] lg:h-[190px] rounded-[10px] bg-gray-200/50 dark:bg-white/[0.04] animate-pulse" />
    </div>
  </div>
)

const ErrorState = () => {
  const { t } = useLanguage()
  return (
  <div className="rounded-2xl bg-white/80 dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] py-12 px-6 text-center">
    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--brand-soft-strong)] text-brand mb-3">
      <SignalIcon width={28} height={28} />
    </div>
    <p className="text-ink-strong text-[14.5px] font-bold mb-1">
      {t('newsBulletinErrorTitle')}
    </p>
    <p className="text-gray-500 dark:text-white/55 text-[12.5px] leading-[1.6]">
      {t('newsBulletinErrorDesc')}
    </p>
  </div>
  )
}

const EmptyState = () => {
  const { t } = useLanguage()
  return (
  <div className="rounded-2xl bg-white/80 dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.08] py-12 px-6 text-center">
    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--brand-soft-strong)] text-brand mb-3">
      <BulletinIcon width={28} height={28} />
    </div>
    <p className="text-ink-strong text-[14.5px] font-bold mb-1">
      {t('newsBulletinEmptyTitle')}
    </p>
    <p className="text-gray-500 dark:text-white/55 text-[12.5px] leading-[1.6]">
      {t('newsBulletinEmptyDesc')}
    </p>
  </div>
  )
}

export default News
