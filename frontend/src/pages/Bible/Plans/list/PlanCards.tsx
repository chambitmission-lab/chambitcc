// 플랜 카드 — 섹션 제목 · 비주얼 · 둘러보기 서가(길이로 묶은 글 목록) · 스켈레톤.
// 읽는 중 플랜은 JourneyBoard(말씀 오솔길), 오늘 분량은 TodayHero 가 맡는다.

import type { PlanSummary } from '../../../../types/biblePlan'
import { accentGradient } from '../planVisuals'
import { PlanGlyph } from '../PlanIcons'

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
  <h3 className="text-[15px] lg:text-[20px] lg:mb-6 font-extrabold text-ink-strong tracking-[-0.02em] mb-5 px-0.5">
    {children}
  </h3>
)

// 카드 비주얼(감성 그래픽): accent 그라데이션 + 글로우 + 선화 표식.
// size: feed = 격자 카드의 5:4 커버 / thumb = 가로형 카드의 정사각 썸네일.
// (가로형에 쓰던 104px 세로 띠는 3:2 사진의 빈 여백만 잘려 '반쪽'으로 보여 폐기했다.
//  사진은 온전한 비율로 보일 때만 사진으로 읽힌다.)
const PlanVisual = ({
  plan,
  size,
}: {
  plan: PlanSummary
  size: 'feed' | 'thumb'
}) => {
  const grad = accentGradient(plan.accent)

  // accent 그라데이션 + 선화 표식. (플랜별 수채 커버 사진은 화면마다 배경이 바뀌는
  // 인상을 줘 폐기했다 — 사진 대신 블루 패밀리 안에서만 톤을 변주한다)
  // 격자(feed)에서는 오브젝트를 작게 두고 그라데이션 여백을 넉넉히 남긴다
  const mainGlyph = size === 'feed' ? 34 : 24
  const markGlyph = size === 'feed' ? 78 : 46
  const markOpacity = size === 'feed' ? 'opacity-[0.16]' : 'opacity-[0.2]'

  return (
    <div className={`relative h-full w-full overflow-hidden bg-gradient-to-br ${grad} text-white`}>
      {/* 밝은 하이라이트 글로우 — 카드가 '눌러도 되는 활성 상태'로 읽히도록 충분히 밝게 */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_28%_22%,rgba(255,255,255,0.48),transparent_60%)]" />
      {/* 하단 살짝 어둡게 (표식 입체감) — 과하면 비활성처럼 보여 최소한만 */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" />
      {/* 워터마크 표식 — 같은 선화를 크게 눕혀 배경 결로 쓴다 */}
      <span
        className={`absolute -right-3 -bottom-5 ${markOpacity} rotate-12 pointer-events-none`}
      >
        <PlanGlyph emoji={plan.emoji} size={markGlyph} />
      </span>
      {/* 중앙 표식 */}
      <span className="absolute inset-0 flex items-center justify-center drop-shadow-[0_5px_14px_rgba(0,0,0,0.3)]">
        <PlanGlyph emoji={plan.emoji} size={mainGlyph} />
      </span>
    </div>
  )
}

// 난이도 점 — 입문·초급 1 / 중급 2 / 고급 3. 모르는 값이면 점 없이 글자만
const LEVEL_DOTS: Record<string, number> = { 입문: 1, 초급: 1, 중급: 2, 고급: 3 }

// 둘러보기 '길이로 묶은 서가' (2026-12 텍스트 주인공 개편, 시안 G — /#/dev/plan-list-text).
// 그라데이션 커버·기간 도장·절취선 쿠폰을 걷어내고 제목·소개 글로 고르게 한다.
// 고르는 기준을 '얼마나 걸리나'로 세 묶음에 말해 주고, 안에서는 큰 제목 + 소개 두 줄.
const SHELF_GROUPS: { title: string; note: string; test: (days: number) => boolean }[] = [
  { title: '가볍게 시작하기', note: '한 달 안에 끝나요', test: (d) => d <= 30 },
  { title: '큰 흐름 잡기', note: '석 달, 성경의 숲을 봐요', test: (d) => d > 30 && d <= 90 },
  { title: '끝까지 통독하기', note: '한 권도 빠짐없이', test: (d) => d > 90 },
]

// 기간을 사람 말로 — 7일 / 1달 / 3달 / 4달 / 1년
const spanLabel = (d: number) => (d >= 365 && d % 365 === 0 ? d / 365 + '년' : d >= 30 && d % 30 === 0 ? d / 30 + '달' : d + '일')

const ShelfPlanRow = ({ plan, onClick }: { plan: PlanSummary; onClick: () => void }) => {
  const people = plan.participant_count ?? 0
  const dots = plan.level ? LEVEL_DOTS[plan.level] : undefined
  const blurb = plan.description?.trim() || plan.subtitle
  const meta = [plan.level, plan.category].filter(Boolean).join(' · ')
  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full text-left py-4 lg:py-5 border-b border-gray-100 dark:border-white/[0.06] transition-opacity active:opacity-60"
    >
      <span className="flex items-baseline gap-3">
        <span className="min-w-0 text-[21px] lg:text-[25px] font-extrabold tracking-[-0.04em] text-ink-strong leading-tight break-keep transition-colors group-hover:text-brand">
          {plan.title}
        </span>
        <span className="ml-auto shrink-0 text-[13px] lg:text-[15px] font-bold text-brand tabular-nums">
          {spanLabel(plan.total_days)}
        </span>
      </span>
      {blurb && (
        <span className="mt-1.5 block text-[14px] lg:text-[16px] leading-[1.65] text-gray-600 dark:text-white/60 line-clamp-2 break-keep">
          {blurb}
        </span>
      )}
      <span className="mt-2 flex items-center gap-2 text-[12.5px] lg:text-[14px] font-semibold text-gray-400 dark:text-white/40">
        {dots != null && (
          <span className="inline-flex gap-[3px]" aria-hidden>
            {[1, 2, 3].map((n) => (
              <i key={n} className={'block w-[5px] h-[5px] rounded-full ' + (n <= dots ? 'bg-brand' : 'bg-gray-200 dark:bg-white/[0.15]')} />
            ))}
          </span>
        )}
        {meta && <span>{meta}</span>}
        <span className="ml-auto">{people > 0 ? people.toLocaleString() + '명 함께' : '첫 시작'}</span>
      </span>
    </button>
  )
}

const PlanShelf = ({ plans, onOpen }: { plans: PlanSummary[]; onOpen: (plan: PlanSummary) => void }) => (
  <div className="space-y-7 lg:space-y-10">
    {SHELF_GROUPS.map((g) => {
      const list = plans.filter((p) => g.test(p.total_days))
      if (!list.length) return null
      return (
        <section key={g.title}>
          <header className="flex items-baseline gap-2 pb-2 border-b-2 border-gray-800 dark:border-white/60">
            <h4 className="font-serif-kr text-[19px] lg:text-[22px] font-bold tracking-[-0.02em] text-ink-strong">{g.title}</h4>
            <span className="text-[12.5px] lg:text-[14px] font-semibold text-gray-400 dark:text-white/40">{g.note}</span>
          </header>
          <div className="lg:grid lg:grid-cols-2 lg:gap-x-10">
            {list.map((plan) => (
              <ShelfPlanRow key={plan.id} plan={plan} onClick={() => onOpen(plan)} />
            ))}
          </div>
        </section>
      )
    })}
  </div>
)

const PlanSkeletons = () => (
  <div className="px-4 pt-10 lg:px-7 animate-pulse">
    <div className="h-4 w-24 rounded bg-gray-100 dark:bg-white/[0.06] mb-5" />
    <div className="h-5 w-32 rounded bg-gray-200/70 dark:bg-white/[0.07] mb-3" />
    {Array.from({ length: 3 }).map((_, i) => (
      <div key={i} className="py-4 border-b border-gray-100 dark:border-white/[0.06] space-y-2.5">
        <div className="h-5 w-1/2 rounded bg-gray-200/70 dark:bg-white/[0.07]" />
        <div className="h-3 w-full rounded bg-gray-100 dark:bg-white/[0.05]" />
        <div className="h-3 w-4/5 rounded bg-gray-100 dark:bg-white/[0.05]" />
      </div>
    ))}
  </div>
)

// ── 같은 화면의 형제 모듈이 쓴다 ──
export { SectionTitle, ShelfPlanRow, PlanShelf, PlanSkeletons, PlanVisual }
