import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * /#/dev/plan-list-text — /bible/plans '플랜 둘러보기' 텍스트 주인공 시안 (2026-12-19).
 *   ?v=a 차례 · b 소개 글 · c 큰 제목 · d 글자 타일 · e 펼친 지면 · f 첫 장+목록 · g 길이로 묶은 서가 · all 7개
 *   (기본: 2차 E·F·G 와 비교용 B·C)
 * 그라데이션 커버·도장·아이콘을 걷어내고 제목·부제·소개 글로 고르게 한다. 표본은 실제 공개 플랜 5개.
 */

interface P { id: number; title: string; subtitle: string; description: string; level: string; category: string; days: number; people: number; done: number }
const PLANS: P[] = [
  { id: 1, title: '성경과 친해지기', subtitle: '7일 동안 짧게, 매일 한 본문', description: "성경이 처음이거나 다시 시작하고 싶은 분을 위한 7일 입문 플랜입니다. 하루 한 본문씩 짧게 읽으며 '읽는 습관'의 첫 단추를 끼워보세요.", level: '입문', category: '습관', days: 7, people: 5, done: 3 },
  { id: 2, title: '요한복음 깊이 읽기', subtitle: '30일, 복음서 한 권 완독', description: '예수님이 누구신지, 왜 믿어야 하는지를 가장 분명하게 보여주는 요한복음을 30일 동안 한 권 통째로 읽습니다. 하루 한 장 분량으로 그리스도를 만나보세요.', level: '초급', category: '복음서', days: 30, people: 3, done: 3 },
  { id: 3, title: '구원의 큰 그림', subtitle: '90일 성경 개관 — 창조에서 새 하늘까지', description: '창조와 타락에서 시작해 그리스도와 새 하늘 새 땅까지, 성경 전체를 관통하는 구속사의 큰 흐름을 90일 핵심 본문으로 따라갑니다. 성경의 숲을 한눈에 보고 싶은 분께 권합니다.', level: '중급', category: '개관', days: 90, people: 3, done: 0 },
  { id: 4, title: '신약 통독', subtitle: '120일, 마태복음부터 요한계시록까지', description: "신약 27권을 마태복음부터 요한계시록까지 한 권도 빠짐없이 120일 동안 통독합니다. 하루 약 두 장 분량으로, 90일 개관에서 본 '숲'을 지나 이제 복음서와 사도행전, 서신서를 깊이 정독하며 그리스도와 초대 교회의 이야기를 끝까지 따라가 보세요.", level: '고급', category: '통독', days: 120, people: 0, done: 0 },
  { id: 5, title: '성경 일독', subtitle: '365일, 창세기부터 요한계시록까지', description: '성경 66권 1,189장 전체를 1년 동안 하루 3~4장씩 순서대로 통독합니다. 창조에서 새 하늘 새 땅까지, 하나님의 이야기를 처음부터 끝까지 내 눈으로 직접 읽어내는 일독의 여정을 시작해보세요.', level: '고급', category: '통독', days: 365, people: 1, done: 1 },
]
const TAGS = ['입문', '습관', '초급', '복음서', '중급', '개관', '고급', '통독']
const LEVEL_N: Record<string, number> = { 입문: 1, 초급: 1, 중급: 2, 고급: 3 }
const peopleText = (n: number) => (n > 0 ? n + '명 함께 읽는 중' : '첫 번째로 시작해 보세요')
// 기간을 사람 말로 — 숫자만 크게 두면 '도장판' 같은 설명 없이도 읽힌다
const span = (d: number) => (d >= 365 ? '1년' : d >= 28 && d % 30 === 0 ? d / 30 + '달' : d + '일')

const Chevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-gray-300 dark:text-white/25"><polyline points="9 18 15 12 9 6" /></svg>
)

// 필터 — 알약 칩 대신 글자 탭(밑줄). 텍스트 주인공 화면에서 칩 덩어리가 시선을 먼저 뺏지 않게
const TextTabs = ({ tag, setTag }: { tag: string | null; setTag: (t: string | null) => void }) => (
  <div className="flex gap-4 overflow-x-auto px-5 border-b border-gray-100 dark:border-white/[0.06] [scrollbar-width:none]">
    {[null, ...TAGS].map((t) => {
      const on = tag === t
      return (
        <button key={t ?? 'all'} type="button" onClick={() => setTag(t)}
          className={'shrink-0 py-2.5 text-[14px] font-bold tracking-[-0.02em] border-b-2 -mb-px transition-colors ' + (on ? 'border-ink-strong text-ink-strong' : 'border-transparent text-gray-400 dark:text-white/40')}>
          {t ?? '전체'}
        </button>
      )
    })}
  </div>
)

/* ── A. 차례 ── 책의 목차처럼: 왼쪽 기간 숫자(명조) · 제목 · 부제. 한 줄에 한 플랜, 훑어 내려가며 고른다 */
const VariantA = ({ plans }: { plans: P[] }) => (
  <ol className="px-5">
    {plans.map((p, i) => (
      <li key={p.id} className={i ? 'border-t border-gray-100 dark:border-white/[0.06]' : ''}>
        <button type="button" className="w-full flex items-baseline gap-4 py-5 text-left active:opacity-60">
          <span className="w-[52px] shrink-0 text-right font-serif-kr text-[26px] font-bold leading-none tracking-[-0.03em] text-brand tabular-nums">
            {p.days}<small className="ml-0.5 text-[12px] font-semibold text-gray-400 dark:text-white/40">일</small>
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[18px] font-extrabold tracking-[-0.03em] text-ink-strong leading-snug break-keep">{p.title}</span>
            <span className="mt-1 block text-[14px] text-gray-500 dark:text-white/55 leading-snug break-keep">{p.subtitle}</span>
            <span className="mt-2 block text-[12.5px] font-semibold text-gray-400 dark:text-white/40">{p.level} · {peopleText(p.people)}</span>
          </span>
          <span className="self-center"><Chevron /></span>
        </button>
      </li>
    ))}
  </ol>
)

/* ── B. 소개 글 ── 카드 한 장 = 짧은 글 한 편. 제목 아래 소개 글 두 줄을 그대로 읽히게 하고, 숫자는 맨 아래 한 줄로 */
const VariantB = ({ plans }: { plans: P[] }) => (
  <div className="px-4 space-y-3">
    {plans.map((p) => (
      <button key={p.id} type="button" className="w-full text-left rounded-[20px] bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07] px-5 pt-5 pb-4 active:scale-[0.985] transition-transform">
        <span className="text-[12.5px] font-bold text-brand tracking-[-0.01em]">{p.category} · {p.level}</span>
        <span className="mt-1.5 block text-[20px] font-extrabold tracking-[-0.03em] text-ink-strong leading-snug break-keep">{p.title}</span>
        <span className="mt-2 block text-[14.5px] leading-[1.65] text-gray-600 dark:text-white/65 line-clamp-2 break-keep">{p.description}</span>
        <span className="mt-4 pt-3 flex items-center gap-2 border-t border-dashed border-gray-200 dark:border-white/[0.08] text-[13px] font-semibold text-gray-500 dark:text-white/50">
          <b className="text-ink-strong font-extrabold tabular-nums">{span(p.days)}</b>
          <i className="not-italic text-gray-300 dark:text-white/20">|</i>
          <span>{peopleText(p.people)}</span>
          <span className="ml-auto"><Chevron /></span>
        </span>
      </button>
    ))}
  </div>
)

/* ── C. 큰 제목 ── 매거진 목록: 제목이 화면 폭을 채운다. 위에 작은 머리말(기간·난이도), 아래 부제. 그림 대신 여백 */
const VariantC = ({ plans }: { plans: P[] }) => (
  <div className="px-5">
    {plans.map((p, i) => (
      <button key={p.id} type="button" className={'w-full text-left py-6 active:opacity-60 ' + (i ? 'border-t border-gray-100 dark:border-white/[0.06]' : '')}>
        <span className="flex items-center gap-2 text-[12.5px] font-bold tracking-[-0.01em]">
          <span className="text-brand">{span(p.days)} 플랜</span>
          <span className="inline-flex gap-[3px]" aria-hidden>
            {[1, 2, 3].map((n) => <i key={n} className={'block w-[5px] h-[5px] rounded-full ' + (n <= (LEVEL_N[p.level] ?? 0) ? 'bg-brand' : 'bg-gray-200 dark:bg-white/[0.15]')} />)}
          </span>
          <span className="text-gray-400 dark:text-white/40">{p.level}</span>
          {p.done > 0 && <span className="ml-auto text-gray-400 dark:text-white/40">{p.done}명 완주</span>}
        </span>
        <span className="mt-2 block text-[26px] font-extrabold tracking-[-0.04em] text-ink-strong leading-[1.25] break-keep">{p.title}</span>
        <span className="mt-1.5 block text-[15px] text-gray-500 dark:text-white/55 leading-snug break-keep">{p.subtitle}</span>
      </button>
    ))}
  </div>
)

/* ── D. 글자 타일 ── 2열 격자는 유지하되 커버 그림 대신 '기간'을 큰 글자로. 색은 왼쪽 위 짧은 막대 하나만 */
const VariantD = ({ plans }: { plans: P[] }) => (
  <div className="px-4 grid grid-cols-2 gap-3">
    {plans.map((p) => (
      <button key={p.id} type="button" className="flex flex-col text-left rounded-[18px] bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07] p-4 min-h-[188px] active:scale-[0.97] transition-transform">
        <span className="block w-5 h-[3px] rounded-full bg-brand" />
        <span className="mt-3 text-[34px] font-extrabold leading-none tracking-[-0.05em] text-ink-strong tabular-nums">
          {p.days}<small className="ml-0.5 text-[14px] font-bold tracking-[-0.02em] text-gray-400 dark:text-white/40">일</small>
        </span>
        <span className="mt-3 block text-[16px] font-extrabold tracking-[-0.03em] text-ink-strong leading-snug break-keep line-clamp-2">{p.title}</span>
        <span className="mt-1 block text-[12.5px] text-gray-500 dark:text-white/50 leading-snug break-keep line-clamp-2">{p.subtitle}</span>
        <span className="mt-auto pt-3 text-[12px] font-semibold text-gray-400 dark:text-white/40">{p.level} · {p.people > 0 ? p.people + '명 함께' : '첫 시작'}</span>
      </button>
    ))}
  </div>
)


/* ══ 2차 — B(소개 글) + C(큰 제목) 장점 합치기 ══
 * C 에서: 큰 제목이 주인공 · 머리말 한 줄(기간·난이도 점) · 카드 없는 여백
 * B 에서: 소개 글이 읽힌다 · 맨 아래 메타 한 줄(함께 읽는 사람)
 * 보완: 기간은 '하루 얼마나'로 함께 말해 준다 · 난이도는 점 + 글자 · 소개 글은 2줄로 자르되 리듬 있게 */

// 하루 분량 — 표본 문구(실제 적용 시 백엔드 day_count/장 수로 계산하거나 관리자 입력)
const DAILY: Record<number, string> = { 1: '하루 한 본문', 2: '하루 한 장', 3: '하루 핵심 본문', 4: '하루 약 두 장', 5: '하루 3~4장' }

const LevelDots = ({ level }: { level: string }) => (
  <span className="inline-flex gap-[3px]" aria-hidden>
    {[1, 2, 3].map((n) => <i key={n} className={'block w-[5px] h-[5px] rounded-full ' + (n <= (LEVEL_N[level] ?? 0) ? 'bg-brand' : 'bg-gray-200 dark:bg-white/[0.15]')} />)}
  </span>
)

const Kicker = ({ p }: { p: P }) => (
  <span className="flex items-center gap-2 text-[12.5px] font-bold tracking-[-0.01em]">
    <span className="text-brand">{span(p.days)}</span>
    <span className="text-gray-300 dark:text-white/20">·</span>
    <span className="text-gray-500 dark:text-white/55">{DAILY[p.id]}</span>
    <span className="ml-auto flex items-center gap-1.5 text-gray-400 dark:text-white/40"><LevelDots level={p.level} />{p.level}</span>
  </span>
)

const Together = ({ p }: { p: P }) => (
  <span className="text-[12.5px] font-semibold text-gray-400 dark:text-white/40">
    {p.people > 0 ? <><b className="font-bold text-gray-600 dark:text-white/65">{p.people}명</b>이 함께 읽는 중{p.done > 0 && <> · {p.done}명 완주</>}</> : '아직 아무도 시작하지 않았어요 — 첫 번째가 되어 보세요'}
  </span>
)

/* ── E. 펼친 지면 ── 카드 없이 C 의 큰 제목 + B 의 소개 글 두 줄. 신문 지면처럼 구분선과 여백만 */
const VariantE = ({ plans }: { plans: P[] }) => (
  <div className="px-5">
    {plans.map((p, i) => (
      <button key={p.id} type="button" className={'group w-full text-left py-6 active:opacity-60 ' + (i ? 'border-t border-gray-100 dark:border-white/[0.06]' : '')}>
        <Kicker p={p} />
        <span className="mt-2.5 block text-[24px] font-extrabold tracking-[-0.04em] text-ink-strong leading-[1.25] break-keep">{p.title}</span>
        <span className="mt-2 block text-[14.5px] leading-[1.7] text-gray-600 dark:text-white/60 line-clamp-2 break-keep">{p.description}</span>
        <span className="mt-3 flex items-center gap-2"><Together p={p} /><span className="ml-auto text-[13px] font-bold text-brand opacity-80 group-hover:opacity-100">자세히 →</span></span>
      </button>
    ))}
  </div>
)

/* ── F. 첫 장 + 목록 ── 맨 위 한 편은 '오늘의 추천'으로 소개 글 전문 + 시작 버튼(B 를 키움),
 * 나머지는 큰 제목 + 부제 + 소개 한 줄(C 를 다듬음). 처음 온 사람이 고민 없이 시작하게 */
const VariantF = ({ plans }: { plans: P[] }) => {
  const [first, ...rest] = plans
  return (
    <div>
      <div className="mx-4 rounded-[22px] bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07] px-5 pt-5 pb-5">
        <span className="text-[12px] font-extrabold tracking-[0.02em] text-brand">처음이라면 여기서부터</span>
        <span className="mt-2 block text-[26px] font-extrabold tracking-[-0.04em] text-ink-strong leading-[1.22] break-keep">{first.title}</span>
        <span className="mt-1 block text-[14px] font-semibold text-gray-500 dark:text-white/55 break-keep">{first.subtitle}</span>
        <p className="mt-3.5 font-serif-kr text-[15px] leading-[1.8] tracking-[-0.01em] text-gray-700 dark:text-white/70 break-keep">{first.description}</p>
        <div className="mt-4 flex items-center gap-3">
          <button type="button" className="px-5 py-2.5 rounded-full bg-brand text-white text-[14px] font-bold active:scale-95 transition-transform">{span(first.days)} 시작하기</button>
          <Together p={first} />
        </div>
      </div>
      {rest.length > 0 && <p className="px-5 pt-8 pb-1 text-[13px] font-bold text-gray-400 dark:text-white/40">더 깊이 읽고 싶다면</p>}
      <div className="px-5">
        {rest.map((p, i) => (
          <button key={p.id} type="button" className={'w-full flex items-start gap-3 text-left py-5 active:opacity-60 ' + (i ? 'border-t border-gray-100 dark:border-white/[0.06]' : '')}>
            <span className="flex-1 min-w-0">
              <Kicker p={p} />
              <span className="mt-2 block text-[21px] font-extrabold tracking-[-0.035em] text-ink-strong leading-snug break-keep">{p.title}</span>
              <span className="mt-1 block text-[14px] leading-[1.6] text-gray-500 dark:text-white/55 line-clamp-1 break-keep">{p.description}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

/* ── G. 길이로 묶은 서가 ── 태그 대신 '얼마나 걸리나'로 3묶음(짧게 · 한 권 · 끝까지).
 * 묶음 머리말이 고르는 기준을 말로 알려 주고, 안에서는 E 지면 문법(큰 제목 + 소개 두 줄) */
const GROUPS = [
  { title: '가볍게 시작하기', note: '한 달 안에 끝나요', test: (p: P) => p.days <= 30 },
  { title: '큰 흐름 잡기', note: '석 달, 성경의 숲을 봐요', test: (p: P) => p.days > 30 && p.days <= 90 },
  { title: '끝까지 통독하기', note: '한 권도 빠짐없이', test: (p: P) => p.days > 90 },
]
const VariantG = ({ plans }: { plans: P[] }) => (
  <div className="space-y-2">
    {GROUPS.map((g) => {
      const list = plans.filter(g.test)
      if (!list.length) return null
      return (
        <section key={g.title} className="px-5 pt-3">
          <header className="flex items-baseline gap-2 pb-1">
            <h4 className="font-serif-kr text-[19px] font-bold tracking-[-0.02em] text-ink-strong">{g.title}</h4>
            <span className="text-[12.5px] font-semibold text-gray-400 dark:text-white/40">{g.note}</span>
          </header>
          {list.map((p) => (
            <button key={p.id} type="button" className="w-full text-left py-4 border-t border-gray-100 dark:border-white/[0.06] active:opacity-60 first-of-type:border-t-2 first-of-type:border-ink-strong/80">
              <span className="flex items-baseline gap-3">
                <span className="text-[22px] font-extrabold tracking-[-0.04em] text-ink-strong leading-tight break-keep">{p.title}</span>
                <span className="ml-auto shrink-0 text-[13px] font-bold text-brand tabular-nums">{span(p.days)}</span>
              </span>
              <span className="mt-1.5 block text-[14px] leading-[1.65] text-gray-600 dark:text-white/60 line-clamp-2 break-keep">{p.description}</span>
              <span className="mt-2 flex items-center gap-2 text-[12.5px] font-semibold text-gray-400 dark:text-white/40"><LevelDots level={p.level} />{p.level} · {DAILY[p.id]}<span className="ml-auto">{p.people > 0 ? p.people + '명 함께' : '첫 시작'}</span></span>
            </button>
          ))}
        </section>
      )
    })}
  </div>
)

const VARIANTS = {
  a: { name: 'A. 차례', note: '책 목차처럼 기간 숫자 + 제목 + 부제, 훑어 내려가며 고르기', C: VariantA },
  b: { name: 'B. 소개 글', note: '카드마다 소개 글 두 줄을 그대로 읽게, 숫자는 맨 아래 한 줄', C: VariantB },
  c: { name: 'C. 큰 제목', note: '매거진 목록 — 제목이 폭을 채우고 그림 대신 여백', C: VariantC },
  d: { name: 'D. 글자 타일', note: '2열 격자 유지, 커버 그림 대신 기간을 큰 글자로', C: VariantD },
  e: { name: 'E. 펼친 지면', note: 'C의 큰 제목 + B의 소개 두 줄, 카드 없이 구분선·여백만. 머리말에 기간·하루 분량·난이도', C: VariantE },
  f: { name: 'F. 첫 장 + 목록', note: '맨 위 추천 한 편은 소개 전문(명조)+시작 버튼, 나머지는 큰 제목 + 소개 한 줄', C: VariantF },
  g: { name: 'G. 길이로 묶은 서가', note: '"얼마나 걸리나"로 3묶음, 묶음 머리말이 고르는 기준을 말해 줌', C: VariantG },
} as const
type Key = keyof typeof VARIANTS

const Phone = ({ k }: { k: Key }) => {
  const [tag, setTag] = useState<string | null>(null)
  const v = VARIANTS[k]
  const plans = tag ? PLANS.filter((p) => p.level === tag || p.category === tag) : PLANS
  return (
    <div className="w-[390px] shrink-0">
      <p className="mb-2 px-1 text-[15px] font-extrabold text-ink-strong">{v.name}</p>
      <p className="mb-3 px-1 text-[12.5px] text-gray-500 dark:text-white/50 break-keep">{v.note}</p>
      <div className="rounded-[28px] overflow-hidden border border-gray-200 dark:border-white/[0.08] bg-background-light dark:bg-background-dark pb-8 shadow-xl">
        <h3 className="px-5 pt-7 pb-3 text-[22px] font-extrabold tracking-[-0.03em] text-ink-strong">플랜 둘러보기</h3>
        <TextTabs tag={tag} setTag={setTag} />
        <div className="pt-4">
          {plans.length ? <v.C plans={plans} /> : <p className="py-10 text-center text-[13px] text-gray-400">이 태그의 플랜이 아직 없어요</p>}
        </div>
      </div>
    </div>
  )
}

export default function PlanListTextPreview() {
  const [sp, setSp] = useSearchParams()
  const v = sp.get('v') as Key | 'all' | null
  const keys: Key[] = v && v !== 'all' && v in VARIANTS ? [v] : v === 'all' ? (Object.keys(VARIANTS) as Key[]) : (['e', 'f', 'g', 'b', 'c'] as Key[])
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggleDark = () => {
    document.documentElement.classList.toggle('dark', !dark)
    setDark(!dark)
  }
  return (
    <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-black p-6">
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <b className="mr-2 text-[16px] text-ink-strong">/bible/plans 둘러보기 — 텍스트 주인공 시안</b>
        {(['new', 'all', 'e', 'f', 'g', 'a', 'b', 'c', 'd'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setSp(k === 'new' ? {} : { v: k })}
            className={'px-3 py-1.5 rounded-full text-[13px] font-bold ' + ((v ?? 'new') === k ? 'bg-brand text-white' : 'bg-white dark:bg-white/10 text-gray-600 dark:text-white/70')}>
            {k === 'new' ? '2차(E·F·G + B·C)' : k === 'all' ? '전체 7개' : VARIANTS[k].name}
          </button>
        ))}
        <button type="button" onClick={toggleDark} className="ml-2 px-3 py-1.5 rounded-full text-[13px] font-bold bg-gray-800 text-white dark:bg-white dark:text-gray-900">
          {dark ? '라이트로' : '다크로'}
        </button>
      </div>
      <div className="flex gap-8 overflow-x-auto pb-6 items-start">
        {keys.map((k) => <Phone key={k} k={k} />)}
      </div>
    </div>
  )
}
