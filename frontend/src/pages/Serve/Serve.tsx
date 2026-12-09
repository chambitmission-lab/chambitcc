// 사역과 섬김 (/serve) — 탭 + 타일 (2026-12-04 6차 개편, 시안 A)
//
// 앞선 "한 장에 다 펼친 메뉴판·요람 표"는 글자만 빽빽하고 네 갈래가 끝없이 이어져 답답했다.
//   - 위 세그먼트 탭으로 네 갈래(선교회·봉사·교구·제자리)를 나눠, 한 번에 보이는 양을 줄인다. 첫 탭은 봉사.
//   - 위원회 = 흰 카드, 부서 = 회색 타일. 큰 제목 / 작은 회색 보조로 위계를 세운다.
//   - 찾기(이름·부서·초성)를 치면 탭과 상관없이 네 갈래 전체에서 맞는 것만 모은다 — 찾은 글자만 브랜드 색.
//   - 눌러 들어가는 화면·아바타·노란 형광은 쓰지 않는다(앞서 반려).
// 폰·PC 는 같은 트리 — PC(lg)에서 위원회 카드 2열 · 타일 3열 · 교구 3열로 넓어진다.
// 주소: ?tab=mission|service|parish|campaign · ?q=찾는 말 · (옛 링크) ?tab=service&id= 는 그 위원회로 내려간다.
// 데이터는 조직도와 같은 표(church_org_units) — 팀원 명단은 로그인한 성도에게만 서버가 이름을 준다.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigationType, useSearchParams } from 'react-router-dom'
import { MagnifyingGlass, X } from '../../components/icons/phosphor'
import { useServe } from '../../hooks/useOrganization'
import { getPageScroller, smoothScrollToElement } from '../../utils/scrollTo'
import { MissionView, ParishView, ServiceView } from './components/Parts'
import { ServeProvider, type ServeCtx } from './serveContext'
import { SECTIONS, sectionTint } from './serveMeta'
import { buildServeModel, visibleAnchors, type SectionId } from './serveModel'
import './serve.css'

// 제자리 캠페인은 네 번째 탭 — 눌렀을 때만 받는다(장면 연출 CSS 가 커서 첫 진입 묶음에서 뺀다)
const CampaignTab = lazy(() => import('./CampaignTab'))
/** 찾는 말을 주소에 따라 적는 간격(ms) — 글자마다 적으면 라우터가 매번 화면 전체를 다시 그린다 */
const URL_Q_DELAY = 250

const VERSE = '“각각 은사를 받은 대로 하나님의 여러 가지 은혜를 맡은 선한 청지기 같이 서로 봉사하라”'
/** 앱 헤더 높이(px) — zoom 밖이라 배율과 무관 */
const HEADER = 56

const TABS: { id: SectionId; label: string }[] = [
  { id: 'mission', label: '선교회' },
  { id: 'service', label: '봉사' },
  { id: 'parish', label: '교구' },
  { id: 'campaign', label: '제자리' },
]
const isTab = (v: string | null): v is SectionId => TABS.some((t) => t.id === v)

const Loading = () => (
  <div className="flex justify-center py-20">
    <div className="w-8 h-8 border-2 border-gray-200 dark:border-white/20 border-t-brand rounded-full animate-spin" />
  </div>
)

const Serve = () => {
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('tab')
  const tab: SectionId = isTab(rawTab) ? rawTab : 'service'
  const { data, isLoading, isError } = useServe()
  const model = useMemo(() => (data ? buildServeModel(data) : null), [data])

  // 찾는 말 — 입력은 지역 상태(한글 조합이 끊기지 않게), 주소엔 입력이 잠깐 멎었을 때 replace 로 따라 적는다
  const [q, setQ] = useState(() => params.get('q') ?? '')
  const urlQ = params.get('q') ?? ''
  const [seenUrlQ, setSeenUrlQ] = useState(urlQ)
  // 내가 주소에 적은 값 — 그 값이 주소에 뒤늦게 반영될 때 그새 더 친 글자를 되돌리지 않게 구분한다
  const [ownQ, setOwnQ] = useState(urlQ)
  if (urlQ !== seenUrlQ) {
    setSeenUrlQ(urlQ)
    // 뒤로가기·바깥 링크처럼 남이 바꾼 주소만 입력 칸에 옮긴다
    if (urlQ !== ownQ) setQ(urlQ)
  }
  const patch = useCallback(
    (next: Record<string, string | null>) =>
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(next)) {
            if (v) p.set(k, v)
            else p.delete(k)
          }
          return p
        },
        { replace: true },
      ),
    [setParams],
  )
  const urlQTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(urlQTimer.current), [])
  const changeQ = useCallback(
    (v: string) => {
      setQ(v)
      window.clearTimeout(urlQTimer.current)
      urlQTimer.current = window.setTimeout(() => {
        setOwnQ(v)
        patch({ q: v || null })
      }, URL_Q_DELAY)
    },
    [patch],
  )
  const searching = !!q.trim()

  // 붙은 탭 줄 높이만큼 비켜서 멈춘다
  const segRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLElement>(null)
  const getOffset = useCallback(() => HEADER + (segRef.current?.getBoundingClientRect().height ?? 0) + 8, [])

  const jump = useCallback(
    (id: string) => smoothScrollToElement(document.getElementById(`sv-${id}`), { offset: getOffset() }),
    [getOffset],
  )

  // 탭을 바꾸면 찾기를 풀고, 내려와 있었다면 탭 줄이 맨 위에 붙는 자리로 올린다
  const pickTab = (id: SectionId) => {
    window.clearTimeout(urlQTimer.current)
    setQ('')
    setOwnQ('')
    patch({ tab: id === 'service' ? null : id, q: null, id: null })
    const head = headRef.current
    const scroller = getPageScroller()
    if (!head || !scroller) return
    const bottom = head.getBoundingClientRect().bottom
    if (bottom < HEADER) requestAnimationFrame(() => (scroller.scrollTop += bottom - HEADER))
  }

  const ctx = useMemo<ServeCtx | null>(() => (model ? { model, q, jump } : null), [model, q, jump])

  // 옛 링크(?tab=service&id=12) — 처음 한 번 그 위원회로 내려간다
  const navType = useNavigationType()
  const landed = useRef(false)
  useEffect(() => {
    if (!model || landed.current) return
    landed.current = true
    const id = Number(params.get('id')) || null
    if (navType === 'POP' || tab !== 'service' || !id) return
    requestAnimationFrame(() => requestAnimationFrame(() => smoothScrollToElement(document.getElementById(`sv-c${id}`), { offset: getOffset(), duration: 0 })))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 데이터가 처음 온 때 한 번
  }, [model])

  // PC: '/' 로 찾기 칸
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key !== '/' || e.metaKey || e.ctrlKey || t.closest('input, textarea, [contenteditable="true"]')) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // 찾는 중 — 갈래마다 맞는 게 있나(머리말·빈 안내에 쓴다)
  const hits = useMemo(() => {
    if (!model || !searching) return null
    const ids = new Set(visibleAnchors(model, q).map((a) => a.section))
    return { mission: ids.has('mission'), service: ids.has('service'), parish: ids.has('parish') }
  }, [model, q, searching])

  const body = (() => {
    if (isLoading) return <Loading />
    if (isError || !model || !ctx)
      return <p className="py-16 text-center text-[16px] text-gray-500 dark:text-white/55">사역과 섬김을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
    if (hits) {
      if (!hits.mission && !hits.service && !hits.parish)
        return (
          <p className="sv-empty">
            맞는 자리나 사람이 없어요.
            <br />
            초성(ㄱㅇㄱ)으로도 찾아져요.
          </p>
        )
      return (
        <ServeProvider value={ctx}>
          {(['mission', 'service', 'parish'] as const).map((s) =>
            hits[s] ? (
              <section key={s} className="sv-found" style={sectionTint(s)}>
                <h2 className="sv-found-h">{SECTIONS[s].label}</h2>
                {s === 'mission' ? <MissionView /> : s === 'service' ? <ServiceView /> : <ParishView />}
              </section>
            ) : null,
          )}
        </ServeProvider>
      )
    }
    if (tab === 'campaign')
      return (
        <Suspense fallback={<Loading />}>
          <CampaignTab />
        </Suspense>
      )
    return (
      <ServeProvider value={ctx}>
        {tab === 'mission' ? <MissionView /> : tab === 'parish' ? <ParishView /> : <ServiceView shortcuts />}
      </ServeProvider>
    )
  })()

  return (
    <div className="sv-page bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen text-gray-900 dark:text-gray-100 page-stage">
      <div className="sv-wrap">
        <header className="sv-head" ref={headRef}>
          <div className="min-w-0">
            <h1>사역과 섬김</h1>
            <p>
              {model ? `위원회 ${model.committees.length} · 부서 ${model.deptTotal} · 교구 ${model.parishes.length} — ` : ''}누가 어디서 섬기는지
            </p>
          </div>
          <label className="sv-q">
            <MagnifyingGlass size={21} weight="bold" />
            <input
              ref={searchRef}
              type="search"
              enterKeyHint="search"
              value={q}
              onChange={(e) => changeQ(e.target.value)}
              placeholder="이름 · 부서 · 초성(ㄱㅇㄱ)으로 찾기"
              aria-label="이름이나 부서로 찾기"
            />
            {q && (
              <button type="button" onClick={() => changeQ('')} aria-label="지우기">
                <X size={14} weight="bold" />
              </button>
            )}
          </label>
        </header>
        <div className="sv-seg" ref={segRef}>
          <div role="tablist" aria-label="사역과 섬김 갈래">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={!searching && tab === t.id} onClick={() => pickTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <main className="sv-body">{body}</main>
        {!searching && tab !== 'campaign' && (
          <p className="sv-foot">
            {VERSE} <span>벧전 4:10</span>
            <br />
            위원회와 부서의 짜임새는{' '}
            <Link to="/organization" className="font-bold text-brand">
              조직도
            </Link>
            에서 볼 수 있어요.
          </p>
        )}
      </div>
    </div>
  )
}

export default Serve
