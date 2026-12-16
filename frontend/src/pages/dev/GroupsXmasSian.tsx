/**
 * /#/dev/groups-xmas — /groups(내 그룹) 성탄 시즌 시안(2026-12-16). A3 확정·적용(pages/Groups/christmas/GroupsChristmas.tsx).
 * 화면 틀(머리말·왼쪽 방 목록·오른쪽 무대, 모바일 펼친 카드+작은 카드)은 그대로 두고 성탄 레이어만 얹는다.
 * 기간이 지나면(예: 대림절 ~ 12/31) 레이어가 빠져 지금 화면으로 돌아가는 구조를 전제로 한다.
 *   ?v=now | a 첫눈 내린 무대 | b 식구들의 촛불 | c 새벽송 마을 | d 기도가 별이 되는 밤
 *   &w=m (모바일 폭) · &empty=1 (기도 없는 방)
 */
import { useLayoutEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { useTheme } from '../../contexts/ThemeContext'
import type { PrayerGroup } from '../../types/prayer'
import { KeywordCover, RoomCompactCard, RoomHeroCard, RoomStage } from '../Groups/components/RoomLyricCards'
import { NewsXmasLights, SnowLedge, StringLights } from '../News/christmas/NewsChristmas'
import { CardSnow, CoverSnow, HeadHat, Snowman, TreeGrove, WiggleTree, XmasDefs } from '../Groups/christmas/GroupsChristmas'
import { mulberry32 } from '../../utils/random'
import { ensureFontFamily } from '../../utils/deferredFonts'
import '../Groups/groupRoom.css'
import './groupsXmasSian.css'

void ensureFontFamily('blackHanSans')

type VKey = 'now' | 'a' | 'a1' | 'a2' | 'a3' | 'b' | 'c' | 'd'
const VARIANTS: { key: VKey; label: string; note: string; old?: true }[] = [
  { key: 'now', label: '지금', note: '현재 /groups 화면 그대로입니다.' },
  {
    key: 'a1',
    label: 'A1 /news 장식 + 무대 위 트리',
    note: 'A(눈 쌓임·판 안 눈)에 /news 머리말과 똑같은 전나무 가지·붉은 리본·금종·전구 줄을 걸고, 무대 오른쪽 위 눈더미에 /news 트리 한 그루를 세웠습니다. 금종에 마우스를 올리거나 누르면 딸랑 흔들리고, 트리는 마우스를 올리면 살랑 흔들립니다.',
  },
  {
    key: 'a2',
    label: 'A2 + 눈사람 친구',
    note: 'A1 에 귀여움을 더했습니다 — 방 목록 판 위 눈더미에 산타 모자 쓴 눈사람이 별을 들고 손을 흔들고(누르면 꾸벅 인사), 중보 모드 재생 버튼이 산타 모자를 비스듬히 쓰고(마우스를 올리면 모자 방울이 흔들림), 큰 커버 윗변엔 소복한 눈.',
  },
  {
    key: 'a3',
    label: 'A3 + 꼬마 트리 숲·선물',
    note: 'A1 의 트리 한 그루 대신, 무대 윗변 눈더미에 크기가 다른 트리 셋이 옹기종기 서 있고 발치에 선물 꾸러미. 눈사람(산타 모자·별·줄무늬 목도리·당근 코·석탄 단추)과 재생 버튼 산타 모자·큰 커버 눈은 A2 와 같습니다.',
  },
  {
    key: 'a',
    old: true,
    label: 'A 첫눈(1차)',
    note: '/news 성탄 장식과 같은 문법 — 머리말 위 전구 줄, 무대·방 목록 윗변에 소복한 눈, 무대 판 안에는 눈이 내려 바닥에 앉습니다. 사이트 전체 성탄 분위기와 가장 잘 이어지는 안.',
  },
  {
    key: 'b',
    old: true,
    label: 'B 식구들의 촛불',
    note: '성탄 촛불 예배처럼, 오늘 이 방을 위해 기도한 식구 수만큼 무대 아래 촛불이 켜집니다(7명 중 3명 → 셋 켜짐, 넷은 심지만). 판 아래쪽이 촛불빛으로 따뜻해지고, 왼쪽 목록에서도 오늘 불이 켜진 방엔 작은 불꽃.',
  },
  {
    key: 'c',
    old: true,
    label: 'C 새벽송 마을',
    note: '성탄 새벽, 등불 들고 집집마다 찾아가던 새벽송. 무대 아래 눈 덮인 마을의 집 = 식구들, 오늘 기도한 식구 집 창에 불이 켜지고, 작은 등불 하나가 집 사이를 천천히 지나갑니다.',
  },
  {
    key: 'd',
    old: true,
    label: 'D 기도가 별이 되는 밤',
    note: '동방박사를 이끈 별. 무대 오른쪽 하늘에 큰 별 하나, 이번 주 올라온 기도 수만큼 작은 별이 떠서 반짝입니다. 왼쪽 목록에도 새 기도가 있는 방엔 작은 별.',
  },
]

// ── 표본 방 ─────────────────────────────────────────
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString()
const SAMPLE: PrayerGroup[] = [
  {
    id: 3, name: '별빛기도단', description: '맡겨주신 기도제목을 품고 매일 중보하는 방', member_count: 7, prayer_count: 12,
    is_member: true, is_admin: true, created_at: daysAgo(40), new_prayers_week: 5, checkins_today: 3, my_checked_in_today: false,
    theme_verse: { book_name_ko: '요한복음', chapter: 14, verse: 18, text: '내가 너희를 고아와 같이 버려두지 아니하고 너희에게로 오리라' },
    today_faces: [{ name: '은혜' }, { name: '소망' }, { name: '하늘' }],
    recent_prayers: [
      { id: 1, text: '성탄 발표회 준비하는 아이들이 즐겁게 연습하도록', author_name: '김은혜', is_anonymous: false, prayed_count: 4, is_answered: false, created_at: ago(2) },
      { id: 2, text: '어머니 수술이 잘 끝나고 회복되도록 기도해 주세요', author_name: '익명', is_anonymous: true, prayed_count: 6, is_answered: false, created_at: ago(20) },
      { id: 3, text: '이번 겨울 수련회에 처음 오는 친구들 마음이 열리도록', author_name: '박소망', is_anonymous: false, prayed_count: 2, is_answered: false, created_at: ago(30) },
    ],
  },
  { id: 8, name: '기도팟', description: '연습 일정과 섬김을 나누고, 예배를 위해 함께 기도해요', member_count: 5, prayer_count: 4, is_member: true, is_admin: false, created_at: daysAgo(90), new_prayers_week: 0, checkins_today: 0, recent_prayers: [] },
  { id: 13, name: '우리의 기도일기', description: '매주 모여 말씀과 삶을 나누고, 한 주간 서로의 기도를', member_count: 9, prayer_count: 30, is_member: true, is_admin: false, created_at: daysAgo(200), new_prayers_week: 2, checkins_today: 1, recent_prayers: [] },
  { id: 21, name: '믿음의 여정', description: '맡겨주신 기도제목을 품고 매일 중보하는 방', member_count: 4, prayer_count: 8, is_member: true, is_admin: false, created_at: daysAgo(60), new_prayers_week: 1, checkins_today: 2, recent_prayers: [] },
  { id: 34, name: '하나님께 속삭임', description: '함께 기도하고 서로를 응원하는 청년 모임', member_count: 12, prayer_count: 19, is_member: true, is_admin: false, created_at: daysAgo(15), new_prayers_week: 0, checkins_today: 0, recent_prayers: [] },
]

// ── 포털 슬롯 — 실제 카드(article) 안쪽 맨 뒤에 장식을 꽂는다 ──
const Slot = ({ root, selector, children }: { root: HTMLElement | null; selector: string; children: ReactNode }) => {
  const [el, setEl] = useState<Element | null>(null)
  useLayoutEffect(() => {
    setEl(root?.querySelector(selector) ?? null)
  }, [root, selector])
  return el ? createPortal(children, el) : null
}

// ── B: 촛불 ────────────────────────────────────────
const Candle = ({ lit, i, h }: { lit: boolean; i: number; h: number }) => (
  <span className={`gx-candle ${lit ? 'is-lit' : ''}`} style={{ '--h': `${h}px`, '--d': `${(i * 0.37) % 1.6}s` } as CSSProperties}>
    {lit && <span className="gx-candle__glow" />}
    <span className="gx-candle__flame" />
    <span className="gx-candle__wick" />
    <span className="gx-candle__body" />
  </span>
)

const CandleRow = ({ group, small }: { group: PrayerGroup; small?: boolean }) => {
  const total = Math.min(12, group.member_count)
  const lit = Math.min(total, group.checkins_today ?? 0)
  const heights = useMemo(() => {
    const r = mulberry32(group.id * 7)
    return Array.from({ length: total }, () => (small ? 22 : 20) + Math.round(r() * (small ? 12 : 14)))
  }, [group.id, total, small])
  return (
    <div className={`gx-candles ${small ? 'is-m' : ''}`} aria-hidden>
      <div className="gx-candles__row">
        {heights.map((h, i) => (
          <Candle key={i} i={i} h={h} lit={i < lit} />
        ))}
      </div>
      <p className="gx-candles__cap">{lit > 0 ? `오늘 ${lit}명이 촛불을 밝혔어요` : '오늘 첫 촛불을 밝혀 주세요'}</p>
    </div>
  )
}

const Flame = () => (
  <span className="gx-mini-flame" aria-hidden>
    <svg width="9" height="12" viewBox="0 0 10 14">
      <path d="M5 0.5 C6.8 3.6 9 5.6 9 8.6 A4 4 0 0 1 1 8.6 C1 6.2 2.6 4.8 3.4 3.2 C3.8 4.6 4.4 5 5 5.2 C5 3.4 4.6 2 5 0.5Z" fill="currentColor" />
    </svg>
  </span>
)

// ── C: 새벽송 마을 ──────────────────────────────────
const Village = ({ group, width, height }: { group: PrayerGroup; width: number; height: number }) => {
  const n = Math.min(9, group.member_count)
  const lit = Math.min(n, group.checkins_today ?? 0)
  const houses = useMemo(() => {
    const r = mulberry32(group.id * 13 + n)
    // 불 켜진 집은 흩어 둔다
    const order = Array.from({ length: n }, (_, i) => i).sort(() => r() - 0.5)
    const litSet = new Set(order.slice(0, lit))
    const gap = width / n
    return Array.from({ length: n }, (_, i) => {
      const w = 26 + r() * 14
      const hh = 18 + r() * 10
      const x = gap * i + gap / 2 - w / 2 + (r() - 0.5) * 8
      const ground = height - 14 - Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 10
      return { x, w, h: hh, y: ground - hh, lit: litSet.has(i), chimney: r() > 0.55 }
    })
  }, [group.id, n, lit, width, height])
  const hill = `M0 ${height} L0 ${height - 12} Q${width / 2} ${height - 34} ${width} ${height - 12} L${width} ${height} Z`
  return (
    <div className="gx-village" style={{ width, height }} aria-hidden>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible">
        <defs>
          <radialGradient id="gxWin">
            <stop offset="0" stopColor="#ffd98a" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {houses.map((h, i) => {
          const roof = h.h * 0.62
          return (
            <g key={i}>
              {h.chimney && <rect x={h.x + h.w * 0.68} y={h.y - roof * 0.75} width={4} height={roof * 0.6} className="gx-house__body" />}
              <rect x={h.x} y={h.y} width={h.w} height={h.h + 20} className="gx-house__body" />
              <path d={`M${h.x - 4} ${h.y + 1} L${h.x + h.w / 2} ${h.y - roof} L${h.x + h.w + 4} ${h.y + 1} Z`} className="gx-house__roof" />
              <path d={`M${h.x - 5} ${h.y + 1.5} L${h.x + h.w / 2} ${h.y - roof - 1.5} L${h.x + h.w + 5} ${h.y + 1.5} L${h.x + h.w + 1} ${h.y - 1} L${h.x + h.w / 2} ${h.y - roof + 2.5} L${h.x - 1} ${h.y - 1} Z`} className="gx-house__snow" />
              {h.lit && <circle cx={h.x + h.w / 2} cy={h.y + h.h * 0.5} r={16} fill="url(#gxWin)" className="gx-house__halo" style={{ animationDelay: `${i * 0.6}s` }} />}
              <rect x={h.x + h.w / 2 - 4} y={h.y + h.h * 0.5 - 4.5} width={8} height={9} rx={1.2} className={h.lit ? 'gx-win is-lit' : 'gx-win'} />
            </g>
          )
        })}
        <path d={hill} className="gx-hill" />
      </svg>
      <span className="gx-lantern" style={{ '--travel': `${width - 20}px` } as CSSProperties}>
        <span className="gx-lantern__light" />
      </span>
      <p className="gx-village__cap">오늘 불 켜진 집 {lit} / {n}</p>
    </div>
  )
}

const MiniWindow = () => <span className="gx-mini-win" aria-hidden />

// ── D: 별 ──────────────────────────────────────────
const STAR4 = 'M0 -48 C3 -12 12 -3 48 0 C12 3 3 12 0 48 C-3 12 -12 3 -48 0 C-12 -3 -3 -12 0 -48 Z'
const StarSky = ({ group, big = 64, w = 360, h = 230 }: { group: PrayerGroup; big?: number; w?: number; h?: number }) => {
  const count = Math.min(14, group.new_prayers_week ?? 0)
  const stars = useMemo(() => {
    const r = mulberry32(group.id * 31)
    return Array.from({ length: count }, (_, i) => ({
      x: 12 + r() * (w - 24),
      y: 10 + r() * (h - 20),
      s: 7 + r() * 7,
      d: (i * 0.53) % 3.2,
    }))
  }, [group.id, count, w, h])
  return (
    <span className="gx-sky" style={{ width: w, height: h }} aria-hidden>
      {stars.map((s, i) => (
        <svg key={i} className="gx-sky__star" width={s.s} height={s.s} viewBox="-50 -50 100 100" style={{ left: s.x, top: s.y, animationDelay: `${s.d}s` }}>
          <path d={STAR4} fill="currentColor" />
        </svg>
      ))}
      <span className="gx-bigstar" style={{ '--b': `${big}px` } as CSSProperties}>
        <span className="gx-bigstar__halo" />
        <svg width={big} height={big} viewBox="-50 -50 100 100">
          <path d={STAR4} fill="currentColor" />
        </svg>
      </span>
      {count > 0 && <span className="gx-sky__cap">이번 주 기도 {count}줄이 별이 되었어요</span>}
    </span>
  )
}

const MiniStar = () => (
  <svg className="gx-mini-star" width="11" height="11" viewBox="-50 -50 100 100" aria-hidden>
    <path d={STAR4} fill="currentColor" />
  </svg>
)

// ── 무대·카드 장식(변형별) ─────────────────────────────
const StageDecor = ({ v, group }: { v: VKey; group: PrayerGroup }) => {
  if (isA(v)) return <CardSnow amount={0.9} />
  if (v === 'b')
    return (
      <>
        <span className="gx-warm" aria-hidden />
        <CandleRow group={group} />
      </>
    )
  if (v === 'c') return <Village group={group} width={220} height={78} />
  if (v === 'd') return <StarSky group={group} />
  return null
}
const HeroDecor = ({ v, group }: { v: VKey; group: PrayerGroup }) => {
  if (isA(v)) return <CardSnow amount={0.7} />
  if (v === 'b')
    return (
      <>
        <span className="gx-warm" aria-hidden />
        <CandleRow group={group} small />
      </>
    )
  if (v === 'c') return <Village group={group} width={210} height={70} />
  if (v === 'd') return <StarSky group={group} big={40} w={180} h={120} />
  return null
}

const libMark = (v: VKey, g: PrayerGroup) => {
  if (v === 'b' && (g.checkins_today ?? 0) > 0) return <Flame />
  if (v === 'c' && (g.checkins_today ?? 0) > 0) return <MiniWindow />
  if (v === 'd' && (g.new_prayers_week ?? 0) > 0) return <MiniStar />
  return null
}

/** 무대 아래 힌트 줄 끝에 붙는 한 마디 — 장식이 무엇을 세는지 */
const HintTail = ({ v, group }: { v: VKey; group: PrayerGroup }) => {
  const lit = group.checkins_today ?? 0
  const n = group.new_prayers_week ?? 0
  const text =
    v === 'b' ? (lit ? `오늘 촛불 ${lit}개` : '첫 촛불을 밝혀 주세요')
    : v === 'c' ? (lit ? `오늘 불 켜진 집 ${lit}곳` : '아직 불 켜진 집이 없어요')
    : v === 'd' ? (n ? `이번 주 기도 ${n}줄이 별이 되었어요` : '')
    : ''
  return text ? <span className="gx-hint-tail"> · {text}</span> : null
}

// ── A1~A3 귀여운 소품 ──────────────────────────────
const isA = (v: VKey) => v === 'a' || v === 'a1' || v === 'a2' || v === 'a3'
const isA2 = (v: VKey) => v === 'a2' || v === 'a3'
/** 판 윗변 눈 — 기본은 세밀한 눈(2026-12-16), &snow=old 면 예전 눈과 견줘 본다 */
const Ledge = (p: { radius: number; height: number; seed: number; glints: number }) => {
  const [params] = useSearchParams()
  return <SnowLedge {...p} rich={params.get('snow') !== 'old'} />
}

// ── 화면 ───────────────────────────────────────────
const Header = ({ v }: { v: VKey }) => (
  <header className={`gx-header px-4 pt-5 pb-3 flex items-center justify-between gap-3 lg:px-1 lg:pt-2 ${v === 'a' ? 'has-lights' : ''} ${isA(v) && v !== 'a' ? 'gx-header-xmas' : ''}`}>
    {v === 'a' && <StringLights swags={3} sag={12} />}
    {isA(v) && v !== 'a' && <NewsXmasLights />}
    <div className="min-w-0">
      <h1 className="text-ink-strong text-[24px] lg:text-[28px] font-extrabold leading-tight tracking-[-0.035em]">내 그룹</h1>
      <p className="text-gray-500 dark:text-white/55 text-[12.5px] mt-1">5개 그룹에서 함께 기도하고 있어요</p>
    </div>
    <span className="shrink-0 w-10 h-10 rounded-full bg-brand text-white flex items-center justify-center shadow-[0_8px_24px_-8px_var(--brand-glow)]">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    </span>
  </header>
)

const PcScreen = ({ v, groups }: { v: VKey; groups: PrayerGroup[] }) => {
  const [selectedId, setSelectedId] = useState(groups[0].id)
  const selected = groups.find((g) => g.id === selectedId) ?? groups[0]
  const [stageRoot, setStageRoot] = useState<HTMLDivElement | null>(null)
  return (
    <div className="max-w-[1240px] mx-auto px-5 pt-3 pb-12">
      <Header v={v} />
      <div className="grid grid-cols-[300px_minmax(0,1fr)] gap-5 items-start">
        <div className="relative isolate">
          {isA(v) && <Ledge radius={24} height={10} seed={21} glints={3} />}
          {isA2(v) && <span className="gx-snowman-seat"><Snowman size={66} intro={v === 'a3'} /></span>}
        <aside className="rounded-3xl bg-[var(--surface-container)] border border-black/[0.05] dark:border-white/[0.07] p-2.5">
          <p className="px-2 pt-1.5 pb-2 text-[12px] font-bold text-gray-400 dark:text-white/40 tracking-[0.06em]">내 기도방 {groups.length}</p>
          {groups.map((g) => (
            <button key={g.id} type="button" className="gl-lib-item" aria-pressed={g.id === selected.id} onClick={() => setSelectedId(g.id)}>
              <span className="relative flex flex-none">
                <KeywordCover group={g} size={48} radius={8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`flex items-center gap-1.5 text-[14px] font-bold ${g.id === selected.id ? 'text-brand' : 'text-ink-strong'}`}>
                  <span className="truncate">{g.name}</span>
                  {libMark(v, g)}
                </span>
                <span className="block text-[11.5px] text-gray-500 dark:text-white/50 truncate">
                  {g.recent_prayers?.[0]?.text ?? g.description}
                </span>
              </span>
            </button>
          ))}
        </aside>
        </div>
        <div ref={setStageRoot} key={`${v}-${selected.id}`} className={`gx-wrap gx-v-${v}`}>
          {isA(v) && <Ledge radius={26} height={14} seed={11} glints={5} />}
          {(v === 'a1' || v === 'a2') && <span className="gx-tree-seat"><WiggleTree height={120} /></span>}
          {v === 'a3' && <span className="gx-tree-seat"><TreeGrove intro /></span>}
          <RoomStage group={selected} playHat={isA2(v) ? <HeadHat size={56} /> : undefined} />
          {isA2(v) && <CoverSnow x={30} y={26} size={208} />}
          <Slot root={stageRoot} selector=".gl-stage">
            <span className="gx-back">
              <StageDecor v={v} group={selected} />
            </span>
          </Slot>
          <Slot root={stageRoot} selector=".gl-stage-ft .gl-hint">
            <HintTail v={v} group={selected} />
          </Slot>
        </div>
      </div>
    </div>
  )
}

const CompactWrap = ({ v, group, first, onExpand }: { v: VKey; group: PrayerGroup; first: boolean; onExpand: () => void }) => {
  return (
    <div className={`gx-wrap gx-v-${v} is-m is-compact`}>
      {isA(v) && <Ledge radius={22} height={8} seed={group.id} glints={1} />}
      {isA2(v) && first && <span className="gx-snowman-seat is-m"><Snowman size={50} intro={v === 'a3'} /></span>}
      <RoomCompactCard group={group} onExpand={onExpand} />
    </div>
  )
}

const MobileScreen = ({ v, groups }: { v: VKey; groups: PrayerGroup[] }) => {
  const [selectedId, setSelectedId] = useState(groups[0].id)
  const selected = groups.find((g) => g.id === selectedId) ?? groups[0]
  const others = groups.filter((g) => g.id !== selected.id)
  const [heroRoot, setHeroRoot] = useState<HTMLDivElement | null>(null)
  return (
    <div className="gx-phone">
      <div className="gx-phone__screen bg-[var(--app-canvas)]">
        <Header v={v} />
        <div className="px-3.5 space-y-3 pb-10">
          <div ref={setHeroRoot} key={`${v}-${selected.id}`} className={`gx-wrap gx-v-${v} is-m`}>
            {isA(v) && <Ledge radius={22} height={11} seed={5} glints={3} />}
            {(v === 'a1' || v === 'a2') && <span className="gx-tree-seat is-m"><WiggleTree height={78} /></span>}
            {v === 'a3' && <span className="gx-tree-seat is-m"><TreeGrove scale={0.66} intro /></span>}
            <RoomHeroCard group={selected} playHat={isA2(v) ? <HeadHat size={46} /> : undefined} />
            {isA2(v) && <CoverSnow x={14} y={14} size={124} />}
            <Slot root={heroRoot} selector=".gl-hero">
              <span className="gx-back">
                <HeroDecor v={v} group={selected} />
              </span>
            </Slot>
          </div>
          {others.map((g, i) => (
            <CompactWrap key={g.id} v={v} group={g} first={i === 0} onExpand={() => setSelectedId(g.id)} />
          ))}
        </div>
      </div>
    </div>
  )
}

const GroupsXmasSian = () => {
  const [params, setParams] = useSearchParams()
  const v = (VARIANTS.find((x) => x.key === params.get('v'))?.key ?? 'a1') as VKey
  const mobile = params.get('w') === 'm'
  const empty = params.get('empty') === '1'
  const { theme, toggleTheme } = useTheme()
  const groups = useMemo(() => (empty ? SAMPLE.map((g, i) => (i === 0 ? { ...g, recent_prayers: [], new_prayers_week: 0, checkins_today: 0, today_faces: [] } : g)) : SAMPLE), [empty])
  const set = (k: string, val: string | null) => {
    const next = new URLSearchParams(params)
    if (val == null) next.delete(k)
    else next.set(k, val)
    setParams(next, { replace: true })
  }
  const cur = VARIANTS.find((x) => x.key === v)!
  const [replay, setReplay] = useState(0)
  return (
    <div className="min-h-screen bg-[var(--app-canvas)] text-gray-900 dark:text-gray-100 pb-40">
      <XmasDefs />
      {mobile ? <MobileScreen key={`m-${empty}-${replay}`} v={v} groups={groups} /> : <PcScreen key={`pc-${empty}-${replay}`} v={v} groups={groups} />}

      <div className="gx-panel">
        <div className="gx-panel__row">
          {VARIANTS.filter((x) => !x.old).map((x) => (
            <button key={x.key} type="button" className={`gx-chip ${x.key === v ? 'is-on' : ''}`} onClick={() => set('v', x.key)}>
              {x.label}
            </button>
          ))}
          <span className="gx-panel__sep" />
          {VARIANTS.filter((x) => x.old).map((x) => (
            <button key={x.key} type="button" className={`gx-chip is-old ${x.key === v ? 'is-on' : ''}`} onClick={() => set('v', x.key)}>
              {x.label}
            </button>
          ))}
          <span className="gx-panel__sep" />
          <button type="button" className={`gx-chip ${mobile ? 'is-on' : ''}`} onClick={() => set('w', mobile ? null : 'm')}>
            {mobile ? 'PC로' : '모바일로'}
          </button>
          <button type="button" className={`gx-chip ${empty ? 'is-on' : ''}`} onClick={() => set('empty', empty ? null : '1')}>
            {empty ? '기도 있는 방' : '빈 방'}
          </button>
          <button type="button" className={`gx-chip ${params.get('snow') === 'old' ? '' : 'is-on'}`} onClick={() => set('snow', params.get('snow') === 'old' ? null : 'old')}>
            {params.get('snow') === 'old' ? '세밀한 눈으로' : '예전 눈으로'}
          </button>
          {v === 'a3' && (
            <button type="button" className="gx-chip" onClick={() => setReplay((x) => x + 1)}>
              별 켜기 다시 보기
            </button>
          )}
          <button type="button" className="gx-chip" onClick={toggleTheme}>
            {theme === 'dark' ? '라이트로' : '다크로'}
          </button>
        </div>
        <p className="gx-panel__note">{cur.note}</p>
      </div>
    </div>
  )
}

export default GroupsXmasSian
