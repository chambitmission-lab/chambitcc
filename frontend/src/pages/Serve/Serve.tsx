// 사역과 섬김 (/serve) — "한 장에 다 보이게" (2026-12-04 개편, 시안 A+B)
//
// 내용은 위원회 열몇 개·부서 수십 개·섬기는 분 백 명 남짓이 전부라, 눌러 들어가는 화면 없이 전부 펼쳐 둔다.
//   - 모바일 = 메뉴판: 붙은 칩을 누르면 그 위원회로 내려가고, 스크롤하면 칩이 따라 켜진다. "부서 — 맡은 분" 한 줄 목록.
//   - PC = 요람 표: 위원회 · 담당 · 부서 · 맡은 분 표 + 왼쪽 목차. 교구는 폰·PC 모두 세 교구 비교표.
//   - 찾기(이름·부서·초성)는 화면을 바꾸지 않고 그 자리에서 거른다 — 찾은 글자만 브랜드 색.
//   - 이름을 누르면 그분이 섬기는 모든 자리가 켜지고 한곳에 모인다(누르면 그 자리로).
//   - 제자리 캠페인은 명단이 아니라 글이라 맨 아래 입구 → ?tab=campaign 읽기 화면.
// 주소: ?q=찾는 말 · ?tab=campaign · (옛 링크) ?tab=mission|service|parish&id= 는 그 자리로 내려간다.
// 데이터는 조직도와 같은 표(church_org_units) — 팀원 명단은 로그인한 성도에게만 서버가 이름을 준다.
import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react'
import { Link, useNavigationType, useSearchParams } from 'react-router-dom'
import { CaretLeft, MagnifyingGlass, X } from '../../components/icons/phosphor'
import { useServe } from '../../hooks/useOrganization'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { smoothScrollToElement } from '../../utils/scrollTo'
import CampaignTab from './CampaignTab'
import { PersonTrace } from './components/Parts'
import { DesktopSheet, DesktopToc } from './components/ServeDesktop'
import { MobileChips, MobileList } from './components/ServeMobile'
import { ServeProvider, type ServeCtx } from './serveContext'
import { buildServeModel, visibleAnchors } from './serveModel'
import { useScrollSpy } from './useScrollSpy'
import './serve.css'

const VERSE = '“각각 은사를 받은 대로 하나님의 여러 가지 은혜를 맡은 선한 청지기 같이 서로 봉사하라”'
/** 앱 헤더 높이(px) — zoom 밖이라 배율과 무관 */
const HEADER = 56

const SearchBox = ({ value, onChange, inputRef }: { value: string; onChange: (v: string) => void; inputRef?: Ref<HTMLInputElement> }) => (
  <label className="sv-q">
    <MagnifyingGlass size={21} weight="bold" />
    <input
      ref={inputRef}
      type="search"
      enterKeyHint="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="이름 · 부서 · 초성(ㄱㅇㄱ)으로 찾기"
      aria-label="이름이나 부서로 찾기"
    />
    {value && (
      <button type="button" onClick={() => onChange('')} aria-label="지우기">
        <X size={14} weight="bold" />
      </button>
    )}
  </label>
)

const Loading = () => (
  <div className="flex justify-center py-20">
    <div className="w-8 h-8 border-2 border-gray-200 dark:border-white/20 border-t-brand rounded-full animate-spin" />
  </div>
)

const BackToServe = () => (
  <Link to="/serve" className="inline-flex items-center gap-0.5 h-11 pl-1 pr-3 rounded-xl text-[16px] font-bold text-brand">
    <CaretLeft size={22} weight="bold" />
    사역과 섬김
  </Link>
)

const Serve = () => {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab')
  const campaign = tab === 'campaign'
  const desktop = useMediaQuery('(min-width: 1024px)')
  const { data, isLoading, isError } = useServe()
  const model = useMemo(() => (data ? buildServeModel(data) : null), [data])

  // 찾는 말 — 입력은 지역 상태(한글 조합이 끊기지 않게), 주소엔 replace 로 따라 적는다
  const [q, setQ] = useState(() => params.get('q') ?? '')
  const urlQ = params.get('q') ?? ''
  // 주소의 q 가 바깥에서 바뀌면(뒤로가기) 입력칸도 따라간다 — 렌더 중 맞추기
  const [seenUrlQ, setSeenUrlQ] = useState(urlQ)
  if (urlQ !== seenUrlQ) {
    setSeenUrlQ(urlQ)
    setQ(urlQ)
  }
  const changeQ = useCallback(
    (v: string) => {
      setQ(v)
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (v) next.set('q', v)
          else next.delete('q')
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const [who, setWho] = useState<string | null>(null)

  // 붙은 머리(모바일 칩 줄 + 고른 분 띠)의 높이만큼 비켜서 멈춘다
  const stickyRef = useRef<HTMLDivElement>(null)
  const getOffset = useCallback(() => HEADER + (stickyRef.current?.getBoundingClientRect().height ?? 0) + (desktop ? 16 : 6), [desktop])

  const anchors = useMemo(() => (model && !campaign ? visibleAnchors(model, q) : []), [model, campaign, q])
  const active = useScrollSpy(
    useMemo(() => anchors.map((a) => a.id), [anchors]),
    getOffset,
  )

  const jump = useCallback(
    (id: string, instant = false) => {
      const run = () => smoothScrollToElement(document.getElementById(`sv-${id}`), { offset: getOffset(), duration: instant ? 0 : 520 })
      if (document.getElementById(`sv-${id}`)) return run()
      // 찾는 중이라 그 자리가 걸러져 있으면 — 찾기를 풀고 다시 그려진 뒤에 간다
      changeQ('')
      requestAnimationFrame(() => requestAnimationFrame(run))
    },
    [getOffset, changeQ],
  )

  const ctx = useMemo<ServeCtx | null>(() => (model ? { model, q, who, pick: setWho, jump } : null), [model, q, who, jump])

  // 읽기 화면을 오갈 때는 맨 위에서(뒤로가기로 돌아온 때는 ScrollRestoration 이 제자리를 찾아 준다)
  const navType = useNavigationType()
  useEffect(() => {
    if (navType !== 'POP') window.scrollTo(0, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면이 바뀔 때만
  }, [campaign])

  // 옛 링크(?tab=service&id=12 등) — 처음 한 번 그 자리로 내려간다
  const landed = useRef(false)
  useEffect(() => {
    if (!model || landed.current) return
    landed.current = true
    if (navType === 'POP') return
    const id = Number(params.get('id')) || null
    const target = tab === 'mission' || tab === 'parish' ? tab : tab === 'service' ? `c${id ?? model.committees[0]?.unit.id}` : null
    if (target) requestAnimationFrame(() => jump(target, true))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 데이터가 처음 온 때 한 번
  }, [model])

  // PC: '/' 로 찾기 칸
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!desktop) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key !== '/' || e.metaKey || e.ctrlKey || t.closest('input, textarea, [contenteditable="true"]')) return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [desktop])

  const status = isLoading ? (
    <Loading />
  ) : isError || !model ? (
    <p className="py-16 text-center text-[16px] text-gray-500 dark:text-white/55">사역과 섬김을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>
  ) : null
  const nothing = !!q.trim() && anchors.length === 0 && (
    <p className="py-16 text-center text-[16px] leading-relaxed text-gray-500 dark:text-white/55">
      맞는 자리나 사람이 없어요.
      <br />
      초성(ㄱㅇㄱ)으로도 찾아져요.
    </p>
  )

  // ── PC ──
  if (desktop) {
    return (
      <div className="sv-page bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen text-gray-900 dark:text-gray-100 page-stage">
        <div className="max-w-[1240px] mx-auto px-5 pt-3 pb-12">
          <div className="rounded-3xl border border-border-light dark:border-border-dark shadow-2xl bg-background-light dark:bg-background-dark">
            <header className="flex items-end gap-8 px-8 pt-9 pb-6 border-b border-gray-200/80 dark:border-white/[0.08]">
              <div className="min-w-0">
                <p className="text-[13px] font-bold tracking-[0.08em] text-brand">MINISTRY &amp; SERVICE</p>
                <h1 className="mt-1.5 text-[34px] font-extrabold tracking-[-0.04em] text-ink-strong">사역과 섬김</h1>
                <p className="mt-1.5 text-[15.5px] text-gray-600 dark:text-white/65 break-keep">
                  {VERSE} <span className="font-semibold text-brand">베드로전서 4:10</span>
                </p>
              </div>
              {!campaign && (
                <div className="ml-auto w-[400px] shrink-0">
                  <SearchBox value={q} onChange={changeQ} inputRef={searchRef} />
                </div>
              )}
            </header>
            {campaign ? (
              <div className="px-8 pt-5 pb-10">
                <BackToServe />
                <div className="mt-5">
                  <CampaignTab />
                </div>
              </div>
            ) : (
              (status ??
              (ctx && (
                <ServeProvider value={ctx}>
                  <div className="grid grid-cols-[212px_minmax(0,1fr)]">
                    <aside className="border-r border-gray-200/80 dark:border-white/[0.08] px-3 py-5">
                      <div className="sv-rail sticky lg:top-[4.5rem]">
                        <PersonTrace variant="card" />
                        <DesktopToc anchors={anchors} active={active} />
                      </div>
                    </aside>
                    <main className="min-w-0 px-7 pt-6 pb-10">
                      {nothing}
                      <DesktopSheet />
                    </main>
                  </div>
                </ServeProvider>
              )))
            )}
          </div>
        </div>
      </div>
    )
  }

  // ── 모바일 ──
  return (
    <div className="sv-page bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen text-gray-900 dark:text-gray-100 page-stage">
      <div className="max-w-md mx-auto bg-white dark:bg-background-dark min-h-screen pb-24">
        {campaign ? (
          <>
            <div className="px-2 pt-3">
              <BackToServe />
            </div>
            <main className="px-4 pt-4">
              <CampaignTab />
            </main>
          </>
        ) : (
          <>
            <header className="px-[18px] pt-6 pb-3">
              <h1 className="text-[27px] font-extrabold tracking-[-0.04em] text-ink-strong">사역과 섬김</h1>
              <p className="mt-[4px] mb-[14px] text-[15.5px] text-gray-600 dark:text-white/65 break-keep">누가 어디서 섬기는지, 한 장에 다 있어요.</p>
              <SearchBox value={q} onChange={changeQ} />
            </header>
            {status ??
              (ctx && (
                <ServeProvider value={ctx}>
                  <div ref={stickyRef} className="sticky top-14 z-10 bg-white/95 dark:bg-background-dark/95 backdrop-blur-sm border-b border-gray-200/80 dark:border-white/[0.08]">
                    <MobileChips anchors={anchors} active={active} />
                    <PersonTrace variant="bar" />
                  </div>
                  {nothing}
                  <MobileList />
                </ServeProvider>
              ))}
            {model && !q.trim() && (
              <p className="px-[18px] pt-2 text-[14px] leading-relaxed text-gray-500 dark:text-white/50 break-keep">
                {VERSE} <span className="font-semibold text-brand">벧전 4:10</span>
                <br />
                위원회와 부서의 짜임새는{' '}
                <Link to="/organization" className="font-bold text-brand">
                  조직도
                </Link>
                에서 볼 수 있어요.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default Serve
