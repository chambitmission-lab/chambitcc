// 사역과 섬김 (/serve) — 참빛선교회 · 봉사 부서 · 교구
//
// 옛 홈페이지 '사역과 섬김' 네 쪽을 옮겨 온 화면(2026-12-04). 데이터는 조직도와 같은 표(church_org_units)라
// 위원회·부서 이름은 /organization 과 늘 같고, 여기선 "누가 섬기는지"(staff)를 함께 보여 준다.
//   - 참빛선교회: 비전 세 가지(아래 상수) + 2026 조직. 팀원 명단은 로그인한 성도에게만 서버가 이름을 준다.
//   - 봉사 부서: 위원회 카드 — 담당자 줄 + 부서마다 섬기는 사람. 접지 않는다(어르신 눈높이: 한 번에 다 보이게).
//   - 교구: 1·2·3교구 담당 교역자와 지구 장로·권사.
// 이름 뒤 A·B·D(동명이인 구분 표시)는 화면에서만 뗀다 — 데이터와 관리자 화면엔 그대로 둔다.
//   - 제자리 캠페인: 2022년 회복 캠페인 편지와 네 가지 회복(CampaignTab). 발자취 2022-06-03 순간과 같은 이야기.
import { useMemo, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Bank,
  Broadcast,
  Buildings,
  Car,
  Church,
  Flower,
  GlobeHemisphereEast,
  GraduationCap,
  HandHeart,
  HandWaving,
  HandsPraying,
  Heart,
  LockSimple,
  Megaphone,
  MusicNotes,
  Palette,
  Users,
  UsersThree,
  type Icon,
} from '../../components/icons/phosphor'
import { useServe } from '../../hooks/useOrganization'
import CampaignTab from './CampaignTab'
import type { OrgUnit, StaffEntry } from '../../types/organization'

// ── 표기 ──────────────────────────────────────────────────────────────

/** '김윤희A' → '김윤희', '박상호B 장로' → '박상호 장로' — 한글 이름 바로 뒤 대문자 한 글자만 뗀다(JPT 같은 이름은 그대로) */
const displayNames = (names: string): string =>
  names.replace(/([가-힣]{2,4})[A-Z](?=$|[\s/·,)])/g, '$1')

const splitPeople = (names: string): string[] =>
  displayNames(names)
    .split(/[\s·,]+/)
    .map((n) => n.trim())
    .filter(Boolean)

// ── 탭 ────────────────────────────────────────────────────────────────

type TabId = 'mission' | 'service' | 'parish' | 'campaign'

// short — 좁은 폰(네 칸)에서 줄바꿈 없이 들어가는 이름
const TABS: { id: TabId; label: string; short: string; icon: Icon }[] = [
  { id: 'mission', label: '참빛선교회', short: '선교회', icon: GlobeHemisphereEast },
  { id: 'service', label: '봉사 부서', short: '봉사 부서', icon: HandHeart },
  { id: 'parish', label: '교구', short: '교구', icon: UsersThree },
  { id: 'campaign', label: '제자리 캠페인', short: '제자리', icon: Heart },
]

const isTab = (v: string | null): v is TabId => TABS.some((t) => t.id === v)

// ── 공통 조각 ─────────────────────────────────────────────────────────

const cardCls =
  'relative rounded-[22px] bg-white dark:bg-card-dark border border-gray-200/80 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.04)]'

/** 섬기는 사람 줄 — 직함은 굵게, 이름은 잉크색으로 크게. 팀원 명단은 이름 알약으로 */
const StaffRows = ({ staff, membersVisible, compact = false }: { staff: StaffEntry[]; membersVisible: boolean; compact?: boolean }) => {
  if (staff.length === 0) return null
  return (
    <dl className={compact ? 'space-y-1' : 'space-y-1.5'}>
      {staff.map((entry, i) =>
        entry.members_only ? (
          <div key={i} className="pt-1.5">
            <dt className="text-[14.5px] font-bold text-gray-700 dark:text-white/75">{entry.role || '함께 섬기는 분'}</dt>
            <dd className="mt-1.5">
              {entry.names ? (
                <span className="flex flex-wrap gap-1.5">
                  {splitPeople(entry.names).map((name, j) => (
                    <span
                      key={j}
                      className="inline-flex items-center h-8 px-3 rounded-full bg-gray-100 dark:bg-white/[0.07] text-[15px] font-medium text-ink-strong"
                    >
                      {name}
                    </span>
                  ))}
                </span>
              ) : !membersVisible ? (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[var(--brand-soft)] text-brand text-[14.5px] font-bold"
                >
                  <LockSimple size={16} weight="bold" />
                  로그인하면 팀원 명단이 보여요
                </Link>
              ) : null}
            </dd>
          </div>
        ) : (
          <div key={i} className="flex items-baseline gap-2.5 min-w-0">
            {entry.role && (
              <dt className="shrink-0 min-w-[4.6em] text-[14.5px] font-bold text-gray-600 dark:text-white/60">{entry.role}</dt>
            )}
            <dd className={`min-w-0 break-keep text-ink-strong ${compact ? 'text-[16px]' : 'text-[16.5px]'} font-semibold leading-snug`}>
              {entry.names ? displayNames(entry.names) : ''}
            </dd>
          </div>
        ),
      )}
    </dl>
  )
}

const SectionTitle = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
  <div className="px-1 mb-3">
    <h2 className="text-[20px] lg:text-[22px] font-extrabold tracking-[-0.02em] text-ink-strong">{children}</h2>
    {sub && <p className="mt-1 text-[15px] leading-relaxed text-gray-600 dark:text-white/65 break-keep">{sub}</p>}
  </div>
)

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="py-16 text-center text-[16px] text-gray-500 dark:text-white/55">{children}</p>
)

// ── 참빛선교회 ────────────────────────────────────────────────────────

const MISSION_VISION: { title: string; body: string }[] = [
  {
    title: "참빛선교회는 '선교의 동력'을 일으키는 비전이 되고자 합니다",
    body: '선교는 선택된 소수의 사람들이 하는 것이 아니라, 부름 받은 교회 공동체 전체가 하는 것입니다. 어린아이부터 장년에 이르기까지, 목사나 선교사만이 아니라 우리 모두가 해야만 하고 할 수 있는 것입니다. 모두가 참여할 수 있는 참빛선교회가 되었으면 합니다.',
  },
  {
    title: '참빛선교회는 소통과 공유에 힘쓰는 선교회가 되고자 합니다',
    body: '선교회는 특정인들의 모임이 아니라, 참빛교회 공동체를 이루는 지체들과 선교를 소통하고 공유해야 할 것입니다.',
  },
  {
    title: '참빛선교회는 소속감을 가지고 동역하고자 합니다',
    body: "무엇보다 선교를 위한 중보기도의 동역이 필요합니다. 교회의 연합을 깨뜨리기 위해 사탄은 '의심과 분리, 방관 혹은 대안 없는 비판'도 사용할 것입니다. 담임목사님과 참빛선교회 임원, 부장, 팀장, 팀원들을 위해 계속 중보기도해 주시고, 애정 어린 격려와 참여로 함께 참빛선교회의 미래를 만들어 가 주시기를 부탁드립니다.",
  },
]

const ORDINALS = ['첫째', '둘째', '셋째']

const MissionTab = ({ units, membersVisible }: { units: OrgUnit[]; membersVisible: boolean }) => {
  const society = units[0]
  return (
    <div className="space-y-8">
      <section className={`${cardCls} overflow-hidden`}>
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--brand-soft)] via-transparent to-transparent pointer-events-none" />
        <div className="relative px-5 py-6 lg:px-8 lg:py-8">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white dark:bg-white/10 text-brand shadow-sm">
            <GlobeHemisphereEast size={32} weight="duotone" />
          </span>
          <h2 className="mt-4 text-[22px] lg:text-[26px] font-extrabold tracking-[-0.02em] text-ink-strong">참빛선교회를 소개합니다</h2>
          <p className="mt-2 text-[16px] leading-[1.75] text-gray-700 dark:text-white/75 break-keep">
            선교적인 교회로서 우리 참빛교회가 하나님의 뜻에 부합하도록, 아래 세 가지 바람을 담아 함께 참빛선교회를 만들어 가고자 합니다.
          </p>
          <ol className="mt-6 space-y-5">
            {MISSION_VISION.map((v, i) => (
              <li key={i} className="flex gap-3.5">
                <span className="shrink-0 mt-0.5 inline-flex items-center justify-center h-8 px-2.5 rounded-full bg-brand text-white text-[14px] font-bold">
                  {ORDINALS[i]}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[17.5px] lg:text-[18.5px] font-bold leading-snug text-ink-strong break-keep">{v.title}</h3>
                  <p className="mt-1.5 text-[16px] leading-[1.75] text-gray-700 dark:text-white/75 break-keep">{v.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link
            to="/mission"
            className="mt-7 inline-flex items-center gap-2 h-12 px-5 rounded-2xl bg-brand hover:bg-brand-dim text-white text-[16px] font-bold transition-colors"
          >
            우리가 보내고 기도하는 선교사 보기
            <ArrowRight size={18} weight="bold" />
          </Link>
        </div>
      </section>

      {!society ? (
        <Empty>선교회 조직이 아직 등록되지 않았어요</Empty>
      ) : (
        <section>
          <SectionTitle sub="선교회를 위해 이름을 불러 가며 기도해 주세요.">{society.name} 조직</SectionTitle>
          {society.staff.length > 0 && (
            <div className={`${cardCls} px-5 py-5 lg:px-7`}>
              <StaffRows staff={society.staff} membersVisible={membersVisible} />
            </div>
          )}
          <div className="mt-4 grid gap-3 lg:grid-cols-2 lg:items-start">
            {society.children.map((dept) => (
              <article key={dept.id} className={`${cardCls} px-5 py-5`}>
                <h3 className="inline-flex items-center h-9 px-3.5 rounded-xl bg-[var(--brand-soft-strong)] text-brand text-[17px] font-extrabold">
                  {dept.name}
                </h3>
                {dept.note && <p className="mt-2 text-[15px] text-gray-600 dark:text-white/65 break-keep">{dept.note}</p>}
                <div className="mt-3">
                  <StaffRows staff={dept.staff} membersVisible={membersVisible} />
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

// ── 봉사 부서 ─────────────────────────────────────────────────────────

// 위원회 얼굴 — 이름 앞글자로 고른다(새 위원회는 사람들 아이콘)
const ICON_PROPS = { size: 26, weight: 'duotone' } as const
const COMMITTEE_ICONS: [string, ReactNode][] = [
  ['예배', <Church {...ICON_PROPS} />],
  ['기도', <HandsPraying {...ICON_PROPS} />],
  ['찬양', <MusicNotes {...ICON_PROPS} />],
  ['전도', <Megaphone {...ICON_PROPS} />],
  ['새가족', <HandWaving {...ICON_PROPS} />],
  ['문화', <Palette {...ICON_PROPS} />],
  ['멀티미디어', <Broadcast {...ICON_PROPS} />],
  ['재정', <Bank {...ICON_PROPS} />],
  ['관리', <Buildings {...ICON_PROPS} />],
  ['주차', <Car {...ICON_PROPS} />],
  ['경조', <Flower {...ICON_PROPS} />],
  ['봉사', <HandHeart {...ICON_PROPS} />],
  ['기관', <UsersThree {...ICON_PROPS} />],
  ['교육', <GraduationCap {...ICON_PROPS} />],
]

const committeeIcon = (name: string): ReactNode => COMMITTEE_ICONS.find(([k]) => name.startsWith(k))?.[1] ?? <Users {...ICON_PROPS} />

/** 부서 한 줄 — 이름 왼쪽, 섬기는 사람 오른쪽(모바일은 아래로) */
const DeptRow = ({ unit, membersVisible }: { unit: OrgUnit; membersVisible: boolean }) => (
  <li className="py-3 first:pt-0 last:pb-0 lg:grid lg:grid-cols-[minmax(0,10.5em)_1fr] lg:gap-3 lg:items-baseline">
    <div className="text-[16px] font-bold text-ink-strong break-keep">{unit.name}</div>
    <div className="mt-1 lg:mt-0 min-w-0">
      {unit.staff.length > 0 && <StaffRows staff={unit.staff} membersVisible={membersVisible} compact />}
      {unit.note && <p className="text-[15px] text-gray-600 dark:text-white/65 break-keep">{unit.note}</p>}
    </div>
  </li>
)

const CommitteeCard = ({ c, membersVisible }: { c: OrgUnit; membersVisible: boolean }) => {
  const groups = c.children
  return (
    <article id={`serve-c-${c.id}`} className={`${cardCls} px-5 py-5 lg:px-6 scroll-mt-24`}>
      <header className="flex items-center gap-3.5">
        <span className="shrink-0 w-12 h-12 rounded-2xl bg-[var(--brand-soft)] text-brand grid place-items-center">
          {committeeIcon(c.name)}
        </span>
        <h3 className="text-[20px] font-extrabold tracking-[-0.02em] text-ink-strong break-keep">{c.name}</h3>
      </header>

      {c.staff.length > 0 && (
        <div className="mt-4 rounded-2xl bg-gray-50 dark:bg-white/[0.04] px-4 py-3.5">
          <StaffRows staff={c.staff} membersVisible={membersVisible} />
        </div>
      )}

      {groups.length > 0 && (
        <div className="mt-4 space-y-4">
          {/* 국은 담당자가 있거나(청년사역위원회) 여럿일 때만 머리말로 — 하나뿐인 '예배국'은 부서를 바로 보인다 */}
          {groups.map((g) =>
            g.unit_type === 'bureau' && (g.staff.length > 0 || groups.filter((x) => x.unit_type === 'bureau').length > 1) ? (
              <div key={g.id}>
                <h4 className="text-[15.5px] font-extrabold text-brand">{g.name}</h4>
                {g.staff.length > 0 && (
                  <div className="mt-1.5">
                    <StaffRows staff={g.staff} membersVisible={membersVisible} compact />
                  </div>
                )}
                <ul className="mt-2.5 divide-y divide-gray-200/70 dark:divide-white/[0.07]">
                  {g.children.map((d) => (
                    <DeptRow key={d.id} unit={d} membersVisible={membersVisible} />
                  ))}
                </ul>
              </div>
            ) : (
              <ul key={g.id} className="divide-y divide-gray-200/70 dark:divide-white/[0.07]">
                {(g.unit_type === 'bureau' ? g.children : [g]).map((d) => (
                  <DeptRow key={d.id} unit={d} membersVisible={membersVisible} />
                ))}
              </ul>
            ),
          )}
        </div>
      )}
    </article>
  )
}

const ServiceTab = ({ committees, membersVisible }: { committees: OrgUnit[]; membersVisible: boolean }) => {
  if (committees.length === 0) return <Empty>봉사 부서가 아직 등록되지 않았어요</Empty>
  const jump = (id: number) => document.getElementById(`serve-c-${id}`)?.scrollIntoView({ block: 'start' })
  return (
    <div>
      <SectionTitle sub="위원회마다 함께 섬기는 분들이에요. 섬기고 싶은 자리가 있다면 담당 교역자나 장로님께 말씀해 주세요.">
        참빛 봉사 부서
      </SectionTitle>
      {/* 바로 가기 — 위원회가 열 개가 넘어 긴 스크롤 대신 */}
      <nav aria-label="위원회 바로 가기" className="flex flex-wrap gap-2 px-1 mb-5">
        {committees.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => jump(c.id)}
            className="h-9 px-3.5 rounded-full bg-white dark:bg-white/[0.06] border border-gray-200 dark:border-white/10 text-[14.5px] font-semibold text-gray-700 dark:text-white/80 hover:border-[var(--brand-glow)] hover:text-brand transition-colors"
          >
            {c.name.replace(/위원회$/, '')}
          </button>
        ))}
      </nav>
      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        {committees.map((c) => (
          <CommitteeCard key={c.id} c={c} membersVisible={membersVisible} />
        ))}
      </div>
    </div>
  )
}

// ── 교구 ──────────────────────────────────────────────────────────────

const ParishTab = ({ parishes, membersVisible }: { parishes: OrgUnit[]; membersVisible: boolean }) => {
  if (parishes.length === 0) return <Empty>교구가 아직 등록되지 않았어요</Empty>
  return (
    <div>
      <SectionTitle sub="교구마다 교역자와 지구 장로·권사가 성도의 삶을 돌보며 함께 기도합니다.">교구 소개</SectionTitle>
      <div className="grid gap-3 lg:grid-cols-3 lg:items-start">
        {parishes.map((p) => {
          const num = p.name.match(/\d+/)?.[0]
          return (
            <article key={p.id} className={`${cardCls} px-5 py-5`}>
              <header className="flex items-end gap-2">
                {num ? (
                  <>
                    <span className="text-[44px] leading-none font-black tabular-nums text-brand">{num}</span>
                    <span className="pb-1 text-[20px] font-extrabold text-ink-strong">교구</span>
                  </>
                ) : (
                  <span className="text-[22px] font-extrabold text-ink-strong">{p.name}</span>
                )}
              </header>
              {p.note && <p className="mt-2 text-[15px] text-gray-600 dark:text-white/65 break-keep">{p.note}</p>}
              <div className="mt-4 space-y-3">
                {p.staff.map((entry, i) => (
                  <div key={i}>
                    <p className="text-[14.5px] font-bold text-gray-600 dark:text-white/60">{entry.role}</p>
                    {entry.members_only ? (
                      <StaffRows staff={[entry]} membersVisible={membersVisible} />
                    ) : (
                      <p className="mt-1.5 flex flex-wrap gap-1.5">
                        {splitPeople(entry.names ?? '').map((name, j, all) =>
                          // '목사'·'전도사' 같은 직함은 앞 이름에 붙여 한 알약으로
                          /^(목사|전도사|장로|권사|집사)$/.test(name) ? null : (
                            <span
                              key={j}
                              className="inline-flex items-center h-9 px-3 rounded-full bg-gray-100 dark:bg-white/[0.07] text-[16px] font-semibold text-ink-strong"
                            >
                              {name}
                              {/^(목사|전도사|장로|권사|집사)$/.test(all[j + 1] ?? '') && (
                                <span className="ml-1 text-[14px] font-medium text-gray-600 dark:text-white/60">{all[j + 1]}</span>
                              )}
                            </span>
                          ),
                        )}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

// ── 페이지 ────────────────────────────────────────────────────────────

const Serve = () => {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: TabId = isTab(raw) ? raw : 'mission'
  const { data, isLoading, isError } = useServe()

  const counts = useMemo<Record<TabId, number>>(
    () => ({
      mission: data?.mission[0]?.children.length ?? 0,
      service: data?.committees.length ?? 0,
      parish: data?.parishes.length ?? 0,
      campaign: 0,
    }),
    [data],
  )

  const select = (id: TabId) => setParams(id === 'mission' ? {} : { tab: id }, { replace: true })

  return (
    <div className="bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen text-gray-900 dark:text-gray-100 page-stage">
      {/* 섬기는 사람들·발자취와 같은 PC 틀 — 1240px(좌우 px-5) 안의 둥근 패널 */}
      <div className="lg:max-w-[1240px] lg:mx-auto lg:px-5 lg:pt-3 lg:pb-12">
      <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark min-h-screen pb-24 lg:max-w-none lg:mx-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:min-h-0">
        <header className="px-4 pt-6 pb-4 lg:px-8 lg:pt-9">
          <p className="text-[13px] font-bold tracking-[0.08em] text-brand">MINISTRY &amp; SERVICE</p>
          <h1 className="mt-2 text-[28px] lg:text-[34px] font-extrabold tracking-[-0.03em] text-ink-strong">사역과 섬김</h1>
          <p className="mt-2.5 text-[16px] lg:text-[17px] leading-relaxed text-gray-700 dark:text-white/75 break-keep">
            각각 받은 은사대로 서로 섬기며, 선교와 봉사와 돌봄으로 함께 교회를 세워 갑니다.
          </p>
          <p className="mt-2 text-[14.5px] text-gray-600 dark:text-white/60 break-keep">
            “각각 은사를 받은 대로 하나님의 여러 가지 은혜를 맡은 선한 청지기 같이 서로 봉사하라” <span className="font-semibold text-brand">베드로전서 4:10</span>
          </p>
        </header>

        <div role="tablist" aria-label="사역과 섬김" className="px-4 lg:px-8">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-gray-100 dark:bg-white/[0.06]">
            {TABS.map(({ id, label, short, icon: TabIcon }) => {
              const on = id === tab
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => select(id)}
                  className={`h-12 lg:h-14 px-1 rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap text-[15px] sm:text-[15.5px] lg:text-[17px] font-bold transition-colors ${
                    on ? 'bg-white dark:bg-card-dark text-brand shadow-sm' : 'text-gray-600 dark:text-white/65 hover:text-ink-strong'
                  }`}
                >
                  <TabIcon size={20} weight={on ? 'fill' : 'regular'} className="hidden sm:block" />
                  <span className="sm:hidden">{short}</span>
                  <span className="hidden sm:inline">{label}</span>
                  {!isLoading && counts[id] > 0 && (
                    <span className={`hidden lg:inline text-[14px] tabular-nums ${on ? 'text-brand/70' : 'text-gray-400 dark:text-white/40'}`}>{counts[id]}</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <main className="px-4 pt-6 lg:px-8 lg:pt-8 lg:pb-4">
          {tab === 'campaign' ? (
            <CampaignTab />
          ) : isLoading ? (
            <div className="flex justify-center py-20">
              <div className="w-8 h-8 border-2 border-gray-200 dark:border-white/20 border-t-brand rounded-full animate-spin" />
            </div>
          ) : isError || !data ? (
            <Empty>사역과 섬김을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</Empty>
          ) : tab === 'mission' ? (
            <MissionTab units={data.mission} membersVisible={data.members_visible} />
          ) : tab === 'service' ? (
            <ServiceTab committees={data.committees} membersVisible={data.members_visible} />
          ) : (
            <ParishTab parishes={data.parishes} membersVisible={data.members_visible} />
          )}
          {tab === 'service' && (
            <p className="mt-6 px-1 text-[15px] text-gray-600 dark:text-white/60 break-keep">
              위원회와 부서의 짜임새는{' '}
              <Link to="/organization" className="font-bold text-brand underline-offset-2 hover:underline">
                조직도
              </Link>
              에서 한눈에 볼 수 있어요.
            </p>
          )}
        </main>
      </div>
      </div>
    </div>
  )
}

export default Serve
