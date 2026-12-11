import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTheme } from '../../contexts/ThemeContext'
import {
  AlbumIcon,
  BulletinIcon,
  CheckIcon,
  CopyIcon,
  CouncilIcon,
  MegaphoneIcon,
  NoticeBoardIcon,
  OfferingBoxIcon,
  SproutIcon,
} from '../News/components/NewsIcons'
import './newsMegaPreviewLab.css'

/**
 * /#/dev/news-mega — 헤더 "소식" 메가 패널 오른쪽 미리보기 칸 개선 시안.
 *   ?v=now | a 머리 글 크게 | b 넘겨보기 | c 이번 주 새 소식
 *   3차(C1 채택 뒤 숫자 크기·시선 정리): c1a 조용한 달력 | c1b 모서리 배지 | c1c 새 글 날만 크게
 *   2차(C 채택 뒤 요일 띠·왼쪽 숫자만): c1 일력 숫자 | c2 주일로 가는 빛줄 | c3 예배당 창 | c4 꼬리표
 * 패널 틀(800px · 왼쪽 탭 240px)은 그대로, 오른쪽 칸 안쪽만 바꾼다. 왼쪽 탭엔 '새 글' 표시만 얹는다.
 * 표본: 실제 11/22 주보(제33권 47호) 표지·쪽, 나머지 글은 지어낸 것. 오늘 = 2026-11-26(목).
 * 행사 사진은 대역(계절 교회 사진), 새가족은 사진 자리만.
 */

const SB = 'https://omkzokuhaxadkfrgklcm.supabase.co/storage/v1/object/public/sermon-audio/bulletins/'

const ISSUES = [
  { id: 37, date: '11월 22일', md: '11.22', no: 47, cover: SB + 'bulletin_37_page_1_thumb_20261120_030115_62a8de73.webp' },
  { id: 33, date: '11월 15일', md: '11.15', no: 46, cover: SB + 'bulletin_33_page_1_thumb_20261113_023516_1880de2c.webp' },
  { id: 30, date: '11월 8일', md: '11.8', no: 45, cover: SB + 'bulletin_30_page_1_20261106_014803_b0c19b41.png' },
  { id: 29, date: '11월 1일', md: '11.1', no: 44, cover: SB + 'bulletin_29_page_1_thumb_20261030_020508_dd18cd1f.webp' },
  { id: 28, date: '10월 25일', md: '10.25', no: 43, cover: SB + 'bulletin_28_page_1_thumb_20261024_181526_520174b9.webp' },
]

const PAGES = [
  'bulletin_37_page_1_thumb_20261120_030115_62a8de73.webp',
  'bulletin_37_page_2_mini_20261120_030115_a7ad5b23.webp',
  'bulletin_37_page_3_mini_20261120_030114_592580ce.webp',
  'bulletin_37_page_4_mini_20261120_030116_7d19a6b3.webp',
  'bulletin_37_page_5_mini_20261120_030125_5fd0d262.webp',
  'bulletin_37_page_6_20261120_030116_c531a88a.png',
  'bulletin_37_page_7_mini_20261120_030128_eb743ee4.webp',
  'bulletin_37_page_8_mini_20261120_030129_7a846ac0.webp',
].map((f) => SB + f)
const PAGE_NAMES = ['표지', '예배 순서', '교회 소식', '교회 소식', '기도 제목', '섬기는 이', '헌금·봉사', '교회 안내']

const SERMON = { title: '가장 좋은 길', ref: '고린도전서 12:31~13:13' }
const HEADLINE = '다음 주일, 직분자 선거 공동의회 — 휴대폰을 꼭 챙기세요'

type TabKey = 'news' | 'notice' | 'bulletin' | 'new-family' | 'event-album' | 'council' | 'offering'
type V = 'now' | 'a' | 'b' | 'c' | 'c1' | 'c1a' | 'c1b' | 'c1c' | 'c2' | 'c3' | 'c4'

/** dow: 0=일(11/22) … 4=목(오늘 11/26). 지난 주일 이전 글은 undefined */
interface Post {
  id: number
  title: string
  body: string
  chip?: string
  d: string
  m: string
  w: string
  md: string
  when: string
  dow?: number
  /** 요일 띠 꼬리표용 짧은 이름 */
  short?: string
}

const NEWS: Post[] = [
  { id: 1, title: '김장 나눔 봉사자를 찾아요', short: '김장 나눔', chip: '봉사', d: '25', m: '11월', w: '수', md: '11.25', when: '어제', dow: 3,
    body: '11월 28일(토) 오전 9시, 교육관 1층에서 김장을 담급니다. 300포기를 담가 홀로 계신 어르신 가정에 나눕니다. 앞치마와 고무장갑만 챙겨 오세요.' },
  { id: 2, title: '성탄 칸타타 연습을 시작합니다', short: '칸타타', chip: '찬양', d: '23', m: '11월', w: '월', md: '11.23', when: '3일 전', dow: 1,
    body: '매주 주일 오후 3시 찬양대실. 올해는 온 세대가 함께 서는 연합 찬양대로 준비합니다. 처음 서 보시는 분도 환영합니다.' },
  { id: 3, title: '추수감사주일 과일 나눔 잘 마쳤습니다', chip: '감사', d: '16', m: '11월', w: '월', md: '11.16', when: '11.16',
    body: '강단에 올려 주신 과일과 곡식은 지역 아동센터 두 곳과 경로당에 전했습니다. 함께해 주셔서 감사합니다.' },
  { id: 4, title: '겨울 성경학교 교사를 모집합니다', chip: '교육', d: '9', m: '11월', w: '월', md: '11.9', when: '11.9',
    body: '1월 둘째 주 유초등부 겨울 성경학교를 섬길 교사와 간식 도우미를 찾습니다. 교육부로 알려 주세요.' },
]

const NOTICE: Post[] = [
  { id: 1, title: '공동의회 전자투표 안내', short: '전자투표', d: '24', m: '11월', w: '화', md: '11.24', when: '2일 전', dow: 2,
    body: '11월 29일 오전 11시 통합예배 후 직분자 선거 공동의회가 열립니다. 전자투표로 진행하니 휴대폰을 꼭 챙겨 주세요. 휴대폰이 없으신 분은 안내석에서 도와드립니다.' },
  { id: 2, title: '주차장 바닥 공사로 일부 구역을 막습니다', short: '주차 공사', d: '23', m: '11월', w: '월', md: '11.23', when: '3일 전', dow: 1,
    body: '11월 30일~12월 4일 지하 1층 B구역 공사. 이 기간 주일에는 건너편 공영주차장을 이용해 주세요. 주차권은 안내석에서 드립니다.' },
  { id: 3, title: '특별새벽기도회 (11.23~27)', d: '20', m: '11월', w: '금', md: '11.20', when: '11.20',
    body: '월~금 새벽 5시 30분 본당. 마치고 1층에서 따뜻한 차를 나눕니다.' },
  { id: 4, title: '교적 정보를 확인해 주세요', d: '13', m: '11월', w: '금', md: '11.13', when: '11.13',
    body: '새해 요람 발간을 앞두고 주소·연락처가 바뀐 분은 사무실로 알려 주세요.' },
]

const COUNCIL: Post[] = [
  { id: 1, title: '12월 성찬식은 12월 20일(주일) 오전 예배에 시행한다', short: '정기당회', chip: '정기당회', d: '22', m: '11월', w: '주일', md: '11.22', when: '4일 전', dow: 0,
    body: '· 성탄 감사예배는 12월 25일 오전 11시 온 세대 연합으로 드린다\n· 송구영신예배는 12월 31일 밤 11시에 드린다\n· 2027년 예산안을 공동의회에 상정한다' },
  { id: 2, title: '직분자 선거 공동의회를 11월 29일에 소집한다', chip: '임시당회', d: '8', m: '11월', w: '주일', md: '11.8', when: '11.8',
    body: '· 투표는 전자투표로 하고 선거관리위원을 세운다\n· 피택자 교육은 1월 둘째 주부터 시작한다' },
  { id: 3, title: '추수감사주일 헌금은 전액 구제에 쓴다', chip: '정기당회', d: '25', m: '10월', w: '주일', md: '10.25', when: '10.25',
    body: '· 지역 아동센터 두 곳과 홀로 계신 어르신 가정을 돕는다' },
]

const FAMILY = [
  { id: 1, name: '박서연', sub: '3교구 · 11.22', greeting: '이사 와서 처음 드린 예배였는데 따뜻하게 맞아 주셔서 감사해요.', hue: 205 },
  { id: 2, name: '이도윤 · 한지우 가정', sub: '청년부 · 11.22', greeting: '', hue: 150 },
  { id: 3, name: '최은지', sub: '2교구 · 11.15', greeting: '', hue: 32 },
]

const ALBUMS = [
  { id: 1, title: '학습·세례·입교식', sub: '11.22 · 사진 24장', src: '/images/visit/scene-winter-day-m.webp' },
  { id: 2, title: '추수감사주일', sub: '11.15 · 사진 58장', src: '/images/visit/scene-autumn-day-m.webp' },
  { id: 3, title: '가을 야외예배', sub: '10.25 · 사진 41장', src: '/images/visit/scene-autumn-night-m.webp' },
]

const ACCOUNTS = [
  { id: 1, label: '십일조', bank: '농협', no: '301-0000-1234-01' },
  { id: 2, label: '감사헌금', bank: '농협', no: '301-0000-1234-02' },
  { id: 3, label: '선교헌금', bank: '국민', no: '123456-00-123456' },
  { id: 4, label: '건축헌금', bank: '신한', no: '100-000-123456' },
]

const TABS: { key: TabKey; label: string; desc: string; Icon: (p: React.SVGProps<SVGSVGElement>) => React.ReactElement; fresh: number }[] = [
  { key: 'news', label: '소식', desc: '교회 소식 모아보기', Icon: MegaphoneIcon, fresh: 2 },
  { key: 'notice', label: '공지', desc: '중요 안내 아카이브', Icon: NoticeBoardIcon, fresh: 2 },
  { key: 'bulletin', label: '주보', desc: '이번 주 주보 · 지난 주보', Icon: BulletinIcon, fresh: 1 },
  { key: 'new-family', label: '새가족', desc: '새로 오신 가족 소개', Icon: SproutIcon, fresh: 2 },
  { key: 'event-album', label: '행사', desc: '행사 사진 앨범', Icon: AlbumIcon, fresh: 1 },
  { key: 'council', label: '당회', desc: '당회 결정사항 공지', Icon: CouncilIcon, fresh: 1 },
  { key: 'offering', label: '헌금', desc: '온라인 헌금 계좌 안내', Icon: OfferingBoxIcon, fresh: 0 },
]

const LIST: Partial<Record<TabKey, Post[]>> = { news: NEWS, notice: NOTICE, council: COUNCIL }

// ── 공통 조각 ─────────────────────────────────────────

const Chip = ({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'new' }) => (
  <span
    className={`shrink-0 text-[11.5px] font-bold px-1.5 py-0.5 rounded-md ${
      tone === 'new'
        ? 'bg-brand text-white'
        : 'bg-white dark:bg-white/[0.08] text-ink ring-1 ring-black/[0.06] dark:ring-white/[0.08]'
    }`}
  >
    {children}
  </span>
)

const Line = ({ children, right, onEnter, on }: { children: ReactNode; right?: ReactNode; onEnter?: () => void; on?: boolean }) => (
  <button
    type="button"
    onMouseEnter={onEnter}
    onFocus={onEnter}
    className={`w-full flex items-center gap-2.5 py-2.5 text-left border-b border-black/[0.05] dark:border-white/[0.06] last:border-0 group ${on ? 'text-brand' : ''}`}
  >
    <span className={`min-w-0 flex-1 flex items-center gap-2 text-[15px] font-medium transition-colors group-hover:text-brand ${on ? 'text-brand font-bold' : 'text-ink-strong'}`}>
      {children}
    </span>
    {right && <span className="shrink-0 text-[12.5px] text-ink-muted tabular-nums">{right}</span>}
  </button>
)

const Cta = ({ children }: { children: ReactNode }) => (
  <button type="button" className="inline-flex items-center gap-1 h-10 px-4 rounded-full bg-brand text-white text-[14.5px] font-bold">
    {children} <span aria-hidden>→</span>
  </button>
)

/** 계좌 줄 — 번호를 크게, 누르면 바로 복사(시안이라 표시만) */
const Accounts = () => {
  const [copied, setCopied] = useState<number | null>(null)
  return (
    <div className="pt-1">
      {ACCOUNTS.map((a) => (
        <div key={a.id} className="flex items-center gap-3 py-2.5 border-b border-black/[0.05] dark:border-white/[0.06] last:border-0">
          <span className="w-[68px] shrink-0 text-[14px] font-bold text-ink-strong">{a.label}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] font-semibold text-ink-muted">{a.bank}</span>
            <span className="block text-[17px] font-bold text-ink-strong tabular-nums tracking-[0.01em]">{a.no}</span>
          </span>
          <button
            type="button"
            onClick={() => setCopied(a.id)}
            className={`shrink-0 inline-flex items-center gap-1 h-9 px-3 rounded-full text-[13.5px] font-bold transition-colors ${
              copied === a.id ? 'bg-brand text-white' : 'bg-white dark:bg-white/[0.08] text-ink-strong ring-1 ring-black/[0.08] dark:ring-white/[0.1] hover:text-brand'
            }`}
          >
            {copied === a.id ? <CheckIcon width={14} height={14} /> : <CopyIcon width={14} height={14} />}
            {copied === a.id ? '복사됨' : '복사'}
          </button>
        </div>
      ))}
      <p className="mt-2.5 text-[13px] text-ink-muted">예금주 참빛교회 · 받는 분에 이름과 헌금 종류를 적어 주세요</p>
    </div>
  )
}

const FamilyTile = ({ f, big }: { f: (typeof FAMILY)[number]; big?: boolean }) => (
  <span
    className="block w-full h-full rounded-xl grid place-items-center"
    style={{ background: `linear-gradient(160deg, hsl(${f.hue} 60% 90%), hsl(${f.hue} 45% 80%))` }}
  >
    <SproutIcon width={big ? 34 : 22} height={big ? 34 : 22} style={{ color: `hsl(${f.hue} 40% 38%)` }} />
  </span>
)

// ── 지금 ──────────────────────────────────────────────

const NowPane = ({ tab }: { tab: TabKey }) => {
  const list = LIST[tab]
  if (list)
    return (
      <div>
        {list.slice(0, 4).map((p) => (
          <Line key={p.id} right={p.when}>
            {p.chip && <Chip>{p.chip}</Chip>}
            <span className="truncate">{p.title}</span>
          </Line>
        ))}
      </div>
    )
  if (tab === 'bulletin')
    return (
      <div className="flex gap-4 pt-1">
        <img src={ISSUES[0].cover} alt="" className="shrink-0 w-[112px] aspect-[3/4] object-cover rounded-lg ring-1 ring-black/[0.06] shadow-[0_8px_20px_-12px_rgba(0,0,0,0.4)]" />
        <div className="min-w-0 flex-1">
          <span className="block text-[12.5px] font-semibold text-brand">2026.11.22</span>
          <span className="block mt-0.5 text-[16px] font-bold text-ink-strong">2026년 11월 22일</span>
          <span className="block mt-1 text-[12.5px] text-ink-muted">8쪽</span>
          <div className="mt-2">
            <Line><span className="truncate">2026년 11월 15일</span></Line>
            <Line><span className="truncate">2026년 11월 8일</span></Line>
          </div>
        </div>
      </div>
    )
  if (tab === 'offering')
    return (
      <div>
        {ACCOUNTS.map((a) => (
          <Line key={a.id}>
            <Chip>{a.label}</Chip>
            <span className="truncate">{a.bank} <span className="tabular-nums">{a.no}</span></span>
          </Line>
        ))}
      </div>
    )
  return (
    <div className="grid grid-cols-3 gap-2.5 pt-1">
      {(tab === 'new-family' ? FAMILY : ALBUMS).map((it) => (
        <div key={it.id} className="min-w-0">
          <span className="block aspect-square rounded-xl overflow-hidden bg-black/[0.05]">
            {'src' in it ? <img src={it.src} alt="" className="w-full h-full object-cover" /> : <FamilyTile f={it} />}
          </span>
          <span className="block mt-1.5 text-[14px] font-semibold text-ink-strong truncate">{'title' in it ? it.title : it.name}</span>
          <span className="block text-[12.5px] text-ink-muted truncate">{it.sub}</span>
        </div>
      ))}
    </div>
  )
}

// ── A 머리 글 크게 ────────────────────────────────────
// 강약을 만든다 — 맨 위 한 건은 큰 날짜 숫자 + 제목 + 본문 두 줄, 나머지는 작게.
// 주보는 날짜 중복을 걷고 "이번 주일 말씀·꼭 챙길 일"을 꺼내 보여 준다(디지털 주보 데이터).

const DateBlock = ({ p }: { p: { d: string; m: string; w: string } }) => (
  <span className="shrink-0 w-[62px] text-center">
    <span className="block text-[38px] leading-none font-extrabold text-brand tabular-nums tracking-[-0.03em]">{p.d}</span>
    <span className="block mt-1.5 text-[12.5px] font-bold text-ink-muted">{p.m} · {p.w}</span>
  </span>
)

const APane = ({ tab }: { tab: TabKey }) => {
  const list = LIST[tab]
  if (list) {
    const [lead, ...rest] = list
    return (
      <div className="nmp-rise">
        <button type="button" className="w-full flex gap-4 text-left group pt-1 pb-3.5">
          <DateBlock p={lead} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              {lead.dow !== undefined && <Chip tone="new">새 글</Chip>}
              {lead.chip && <Chip>{lead.chip}</Chip>}
            </span>
            <span className="block mt-1.5 text-[18.5px] leading-[1.35] font-bold text-ink-strong group-hover:text-brand transition-colors line-clamp-2">{lead.title}</span>
            <span className="block mt-1.5 text-[14.5px] leading-[1.6] text-ink line-clamp-2 whitespace-pre-line">{lead.body}</span>
          </span>
        </button>
        <div className="border-t border-black/[0.08] dark:border-white/[0.1]">
          {rest.slice(0, 3).map((p) => (
            <Line key={p.id} right={p.dow !== undefined ? p.when : undefined}>
              <span className="shrink-0 w-[46px] text-[13.5px] font-bold text-ink-muted tabular-nums">{p.md}</span>
              <span className="truncate">{p.title}</span>
            </Line>
          ))}
        </div>
      </div>
    )
  }
  if (tab === 'bulletin') {
    const [cur, ...past] = ISSUES
    return (
      <div>
        <div className="flex gap-5 pt-1">
          <img
            src={cur.cover}
            alt=""
            className="nmp-rise shrink-0 w-[128px] aspect-[480/717] object-cover rounded-[5px] shadow-[0_14px_28px_-12px_rgba(20,40,80,.5),0_0_0_1px_rgba(0,0,0,.06)]"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold text-ink-muted tabular-nums">제33권 {cur.no}호 · 8쪽 · 나흘 전</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-[40px] leading-none font-extrabold text-ink-strong tabular-nums tracking-[-0.03em]">{cur.md}</span>
              <span className="text-[15px] font-bold text-ink-strong">주일</span>
            </p>
            <div className="mt-3 pl-3 border-l-2 border-brand">
              <p className="text-[12.5px] font-bold text-brand">이번 주일 말씀</p>
              <p className="mt-0.5 text-[16.5px] font-bold text-ink-strong leading-snug">「{SERMON.title}」</p>
              <p className="text-[13.5px] text-ink-muted">{SERMON.ref}</p>
            </div>
            <p className="mt-2.5 text-[14px] leading-[1.5] text-ink line-clamp-2">
              <b className="text-ink-strong">꼭 챙길 일</b> · {HEADLINE}
            </p>
            <div className="mt-3"><Cta>펼쳐 읽기</Cta></div>
          </div>
        </div>
        <div className="mt-4 pt-3 border-t border-black/[0.08] dark:border-white/[0.1] flex items-center gap-3">
          <span className="shrink-0 text-[12.5px] font-bold text-ink-muted">지난 주보</span>
          {past.map((i) => (
            <button key={i.id} type="button" className="flex items-center gap-2 group">
              <img src={i.cover} alt="" className="w-7 h-10 object-cover rounded-[2px] shadow-sm ring-1 ring-black/[0.06]" />
              <span className="text-[14px] font-bold text-ink-strong tabular-nums group-hover:text-brand transition-colors">{i.md}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }
  if (tab === 'offering') return <Accounts />
  if (tab === 'new-family') {
    const [lead, ...rest] = FAMILY
    return (
      <div className="nmp-rise">
        <div className="flex gap-4 pt-1">
          <span className="shrink-0 w-[120px] h-[120px]"><FamilyTile f={lead} big /></span>
          <div className="min-w-0 flex-1">
            <Chip tone="new">이번 주일 등록</Chip>
            <p className="mt-1.5 text-[19px] font-bold text-ink-strong">{lead.name}</p>
            <p className="text-[13.5px] text-ink-muted">{lead.sub}</p>
            <p className="mt-2 text-[14.5px] leading-[1.6] text-ink line-clamp-2">“{lead.greeting}”</p>
          </div>
        </div>
        <div className="mt-3.5 border-t border-black/[0.08] dark:border-white/[0.1]">
          {rest.map((f) => (
            <Line key={f.id} right={f.sub}>
              <span className="shrink-0 w-7 h-7"><FamilyTile f={f} /></span>
              <span className="truncate">{f.name}</span>
            </Line>
          ))}
        </div>
      </div>
    )
  }
  const [lead, ...rest] = ALBUMS
  return (
    <div className="nmp-rise grid grid-cols-[1.75fr_1fr] gap-2.5 pt-1">
      <button type="button" className="relative rounded-xl overflow-hidden text-left min-h-[236px]">
        <img src={lead.src} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <span className="absolute inset-x-0 bottom-0 p-3.5 pt-10 bg-gradient-to-t from-black/70 to-transparent">
          <span className="block text-[17px] font-bold text-white">{lead.title}</span>
          <span className="block text-[13px] font-semibold text-white/85">{lead.sub}</span>
        </span>
      </button>
      <div className="grid grid-rows-2 gap-2.5">
        {rest.map((a) => (
          <button key={a.id} type="button" className="relative rounded-xl overflow-hidden text-left">
            <img src={a.src} alt="" className="absolute inset-0 w-full h-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 p-2.5 pt-7 bg-gradient-to-t from-black/70 to-transparent">
              <span className="block text-[13.5px] font-bold text-white truncate">{a.title}</span>
              <span className="block text-[12px] text-white/85">{a.sub}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── B 넘겨보기 ────────────────────────────────────────
// 누르지 않고 읽는다 — 미리보기 칸 안에서 한 번 더 올려 보면 그 글·그 쪽이 옆에 펼쳐진다.
// 전환은 제자리 겹침(크로스페이드)뿐, 판은 움직이지 않는다.

const BPane = ({ tab }: { tab: TabKey }) => {
  const [sel, setSel] = useState(0)
  const list = LIST[tab]
  if (list) {
    const p = list[sel]
    return (
      <div className="grid grid-cols-[minmax(0,0.82fr)_minmax(0,1fr)] gap-3.5 flex-1">
        <div>
          {list.slice(0, 4).map((it, i) => (
            <button
              key={it.id}
              type="button"
              onMouseEnter={() => setSel(i)}
              onFocus={() => setSel(i)}
              className={`relative w-full text-left rounded-lg pl-3 pr-2 py-2.5 transition-colors ${i === sel ? 'bg-white dark:bg-white/[0.07] shadow-sm' : ''}`}
            >
              {i === sel && <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-brand" />}
              <span className={`block text-[14.5px] leading-snug line-clamp-2 ${i === sel ? 'font-bold text-ink-strong' : 'font-medium text-ink'}`}>{it.title}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-ink-muted tabular-nums">
                {it.dow !== undefined && <span className="w-1.5 h-1.5 rounded-full bg-brand" />}
                {it.when}
              </span>
            </button>
          ))}
        </div>
        <article key={p.id} className="nmp-fade rounded-xl bg-white dark:bg-white/[0.06] ring-1 ring-black/[0.05] dark:ring-white/[0.08] px-4 py-3.5 flex flex-col">
          <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-ink-muted tabular-nums">
            {p.chip && <Chip>{p.chip}</Chip>}
            {p.m} {p.d}일 {p.w === '주일' ? '주일' : `${p.w}요일`}
          </p>
          <p className="mt-1.5 text-[17px] leading-[1.4] font-bold text-ink-strong">{p.title}</p>
          <p className="mt-2 text-[14.5px] leading-[1.7] text-ink line-clamp-6 whitespace-pre-line">{p.body}</p>
          <p className="mt-auto pt-3 text-[13.5px] font-bold text-brand">이어서 읽기 →</p>
        </article>
      </div>
    )
  }
  if (tab === 'bulletin')
    return (
      <div className="flex gap-4 pt-1">
        <div className="shrink-0 w-[176px]">
          <div className="relative aspect-[480/717] rounded-[5px] overflow-hidden bg-white shadow-[0_14px_28px_-12px_rgba(20,40,80,.5),0_0_0_1px_rgba(0,0,0,.06)]">
            <img key={sel} src={PAGES[sel]} alt="" className="nmp-fade absolute inset-0 w-full h-full object-cover" />
          </div>
        </div>
        <div className="min-w-0 flex-1 flex flex-col">
          <p className="text-[12.5px] font-bold text-ink-muted tabular-nums">11월 22일 주일 · 제33권 47호</p>
          <p className="mt-0.5 flex items-baseline gap-1.5">
            <span className="text-[30px] leading-none font-extrabold text-brand tabular-nums">{sel + 1}</span>
            <span className="text-[14px] font-bold text-ink-muted">/ 8쪽</span>
            <span className="ml-1 text-[16px] font-bold text-ink-strong">{PAGE_NAMES[sel]}</span>
          </p>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {PAGES.map((src, i) => (
              <button key={i} type="button" onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} className="text-center">
                <img
                  src={src}
                  alt=""
                  className={`w-full aspect-[3/4.2] object-cover rounded-[3px] bg-white ${i === sel ? 'ring-2 ring-brand' : 'ring-1 ring-black/[0.08] opacity-85'}`}
                />
                <span className={`block mt-0.5 text-[11.5px] font-bold tabular-nums ${i === sel ? 'text-brand' : 'text-ink-muted'}`}>{i + 1}</span>
              </button>
            ))}
          </div>
          <div className="mt-auto pt-2.5 flex items-center justify-between">
            <Cta>{sel === 0 ? '처음부터 읽기' : `${sel + 1}쪽부터 읽기`}</Cta>
            <span className="text-[13px] font-semibold text-ink-muted">지난 주보 11.15 · 11.8 · 11.1</span>
          </div>
        </div>
      </div>
    )
  if (tab === 'offering') return <Accounts />
  const items = tab === 'new-family' ? FAMILY : ALBUMS
  const it = items[sel]
  return (
    <div className="grid grid-cols-[1.5fr_1fr] gap-3.5 pt-1 flex-1">
      <div key={it.id} className="nmp-fade relative rounded-xl overflow-hidden min-h-[236px]">
        {'src' in it ? <img src={it.src} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <span className="absolute inset-0"><FamilyTile f={it} big /></span>}
        {'greeting' in it && it.greeting && (
          <span className="absolute inset-x-0 bottom-0 p-3.5 text-[14px] leading-[1.55] font-semibold text-ink-strong bg-white/80 backdrop-blur-sm">“{it.greeting}”</span>
        )}
      </div>
      <div>
        {items.map((x, i) => (
          <button
            key={x.id}
            type="button"
            onMouseEnter={() => setSel(i)}
            onFocus={() => setSel(i)}
            className={`relative w-full text-left rounded-lg pl-3 pr-2 py-2.5 ${i === sel ? 'bg-white dark:bg-white/[0.07] shadow-sm' : ''}`}
          >
            {i === sel && <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-brand" />}
            <span className={`block text-[15px] truncate ${i === sel ? 'font-bold text-ink-strong' : 'font-medium text-ink'}`}>{'title' in x ? x.title : x.name}</span>
            <span className="block text-[12.5px] text-ink-muted">{x.sub}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── C 이번 주 새 소식 ─────────────────────────────────
// 교회의 한 주는 주일에서 주일까지 — 지난 주일 뒤로 무엇이 새로 올라왔는지부터 말해 준다.
// 열 때 한 번: 숫자가 굴러 올라오고, 글이 올라온 요일에 불이 차례로 켜진다.

const DOW = ['주일', '월', '화', '수', '목', '금', '토']
const TODAY = 4

const useCountUp = (to: number) => {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setN(to)
    let i = 0
    const id = window.setInterval(() => {
      i += 1
      setN(i)
      if (i >= to) window.clearInterval(id)
    }, 160)
    return () => window.clearInterval(id)
  }, [to])
  return n
}

type Mark = { dow: number; label: string }
type SV = 'c' | 'c1' | 'c1a' | 'c1b' | 'c1c' | 'c2' | 'c3' | 'c4'
const DATES = [22, 23, 24, 25, 26, 27, 28]
const countOn = (marks: Mark[], i: number) => marks.filter((m) => m.dow === i).length
const litOrder = (marks: Mark[], i: number) => [...new Set(marks.map((m) => m.dow))].sort().indexOf(i)
const stripBox = 'rounded-xl bg-white dark:bg-white/[0.06] ring-1 ring-black/[0.05] dark:ring-white/[0.08]'

/** 1차 C — 작은 점 */
const StripDots = ({ marks }: { marks: Mark[] }) => (
  <div className={`grid grid-cols-7 px-2 py-2.5 ${stripBox}`}>
    {DOW.map((w, i) => {
      const lit = countOn(marks, i) > 0
      return (
        <span key={w} className={`flex flex-col items-center gap-1.5 ${i > TODAY ? 'opacity-35' : ''}`}>
          <span className={`text-[12.5px] font-bold ${i === TODAY ? 'text-brand' : 'text-ink-muted'}`}>{i === TODAY ? '오늘' : w}</span>
          <span
            className={`w-3 h-3 rounded-full ${lit ? 'nmp-lit bg-brand' : i === TODAY ? 'ring-2 ring-brand' : 'bg-black/[0.09] dark:bg-white/[0.14]'}`}
            style={lit ? { animationDelay: `${litOrder(marks, i) * 180 + 120}ms` } : undefined}
          />
        </span>
      )
    })}
  </div>
)

/** C1 일력 숫자 — 점 대신 날짜 숫자가 주인공. 글 올라온 날은 파란 칸 + 건수, 오늘은 꽉 찬 칸 */
const StripCalendar = ({ marks }: { marks: Mark[] }) => (
  <div className={`grid grid-cols-7 gap-1 p-1.5 ${stripBox}`}>
    {DOW.map((w, i) => {
      const n = countOn(marks, i)
      const today = i === TODAY
      return (
        <span
          key={w}
          className={`relative flex flex-col items-center rounded-[10px] pt-1.5 pb-2 ${
            today ? 'bg-brand text-white' : n ? 'nmp-rise bg-[var(--brand-soft)]' : ''
          } ${i > TODAY ? 'opacity-35' : ''}`}
          style={n && !today ? { animationDelay: `${litOrder(marks, i) * 140 + 80}ms` } : undefined}
        >
          <span className={`text-[12px] font-bold ${today ? 'text-white/90' : i === 0 ? 'text-[#e5484d]' : 'text-ink-muted'}`}>{today ? '오늘' : w}</span>
          <span className={`mt-0.5 text-[25px] leading-none font-extrabold tabular-nums tracking-[-0.02em] ${today ? 'text-white' : n ? 'text-brand' : 'text-ink-strong/55'}`}>
            {DATES[i]}
          </span>
          <span className={`mt-1.5 h-[18px] text-[11.5px] font-extrabold ${n ? (today ? 'text-white' : 'text-brand') : 'text-transparent'}`}>{n ? `새 글 ${n}` : '·'}</span>
        </span>
      )
    })}
  </div>
)

// ── 3차: C1 다듬기 — 숫자를 줄이고 강조는 한 군데(새 글 올라온 날)만 ──

/** C1-1 조용한 달력 — 날짜는 작고 흐리게, 새 글 날만 파란 칸. 오늘은 칸을 채우지 않고 밑줄만 */
const StripQuiet = ({ marks }: { marks: Mark[] }) => (
  <div className={`grid grid-cols-7 gap-1 p-1.5 ${stripBox}`}>
    {DOW.map((w, i) => {
      const n = countOn(marks, i)
      const today = i === TODAY
      return (
        <span
          key={w}
          className={`flex flex-col items-center rounded-[10px] pt-1.5 pb-1.5 ${n ? 'nmp-rise bg-[var(--brand-soft)]' : ''} ${i > TODAY ? 'opacity-40' : ''}`}
          style={n ? { animationDelay: `${litOrder(marks, i) * 140 + 80}ms` } : undefined}
        >
          <span className={`text-[12px] font-bold ${today || n ? 'text-brand' : i === 0 ? 'text-[#e5484d]' : 'text-ink-muted'}`}>{today ? '오늘' : w}</span>
          <span className={`mt-0.5 text-[18px] leading-none tabular-nums ${n ? 'font-extrabold text-brand' : today ? 'font-extrabold text-ink-strong' : 'font-semibold text-ink-muted'}`}>
            {DATES[i]}
          </span>
          <span className="mt-1.5 h-[6px] flex items-center gap-[3px]">
            {n > 0
              ? Array.from({ length: n }, (_, k) => <span key={k} className="w-[6px] h-[6px] rounded-full bg-brand" />)
              : today && <span className="w-4 h-[3px] rounded-full bg-brand" />}
          </span>
        </span>
      )
    })}
  </div>
)

/** C1-2 모서리 배지 — 날짜는 고른 크기, 새 글 건수는 날짜 모서리에 작은 배지로. 오늘은 파란 테 동그라미 */
const StripBadge = ({ marks }: { marks: Mark[] }) => (
  <div className={`grid grid-cols-7 px-1.5 pt-2 pb-2 ${stripBox}`}>
    {DOW.map((w, i) => {
      const n = countOn(marks, i)
      const today = i === TODAY
      return (
        <span key={w} className={`flex flex-col items-center gap-1 ${i > TODAY ? 'opacity-40' : ''}`}>
          <span className={`text-[12px] font-bold ${today ? 'text-brand' : i === 0 ? 'text-[#e5484d]' : 'text-ink-muted'}`}>{today ? '오늘' : w}</span>
          <span
            className={`relative w-[36px] h-[36px] rounded-full grid place-items-center text-[17px] tabular-nums ${
              today ? 'ring-2 ring-brand font-extrabold text-brand' : n ? 'bg-[var(--brand-soft)] font-extrabold text-ink-strong' : 'font-semibold text-ink-muted'
            }`}
          >
            {DATES[i]}
            {n > 0 && (
              <span
                className="nmp-lit absolute -top-1 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand text-white text-[11.5px] font-extrabold grid place-items-center ring-2 ring-white dark:ring-[#2a2a2c]"
                style={{ animationDelay: `${litOrder(marks, i) * 160 + 120}ms` }}
              >
                {n}
              </span>
            )}
          </span>
        </span>
      )
    })}
  </div>
)

/** C1-3 새 글 날만 크게 — 평일은 요일·작은 날짜만, 새 글 올라온 날만 숫자가 커진다 */
const StripOnlyFresh = ({ marks }: { marks: Mark[] }) => (
  <div className={`grid grid-cols-7 items-end px-1.5 pt-2 pb-2 ${stripBox}`}>
    {DOW.map((w, i) => {
      const n = countOn(marks, i)
      const today = i === TODAY
      return (
        <span key={w} className={`flex flex-col items-center ${i > TODAY ? 'opacity-40' : ''}`}>
          {n ? (
            <span className="nmp-rise flex flex-col items-center" style={{ animationDelay: `${litOrder(marks, i) * 140 + 80}ms` }}>
              <span className="text-[22px] leading-none font-extrabold text-brand tabular-nums tracking-[-0.02em]">{DATES[i]}</span>
              <span className="mt-1 text-[11.5px] font-extrabold text-brand">새 글 {n}</span>
            </span>
          ) : (
            <span className={`text-[13.5px] leading-none tabular-nums ${today ? 'font-extrabold text-ink-strong' : 'font-semibold text-ink-muted'}`}>{DATES[i]}</span>
          )}
          <span className={`mt-1.5 w-full text-center pt-1.5 border-t text-[12px] font-bold ${
            n ? 'border-brand text-brand' : today ? 'border-black/[0.08] dark:border-white/[0.1] text-brand' : 'border-black/[0.08] dark:border-white/[0.1] ' + (i === 0 ? 'text-[#e5484d]' : 'text-ink-muted')
          }`}>{today ? '오늘' : w}</span>
        </span>
      )
    })}
  </div>
)

/** C2 주일로 가는 빛줄 — 지난 주일에서 오늘까지 줄이 그어지고, 글 올라온 날에 등이 켜진다(건수는 등 안에) */
const StripLightLine = ({ marks }: { marks: Mark[] }) => (
  <div className={`relative px-2 pt-3 pb-2.5 ${stripBox}`}>
    <span className="absolute left-[calc(100%/14+8px)] right-[calc(100%/14+8px)] top-[27px] h-[3px] rounded-full bg-black/[0.08] dark:bg-white/[0.12]" />
    <span
      className="nmp-draw absolute left-[calc(100%/14+8px)] top-[27px] h-[3px] rounded-full bg-brand origin-left"
      style={{ width: `calc((100% - 100%/7 - 16px) * ${TODAY / 6})` }}
    />
    <div className="relative grid grid-cols-7">
      {DOW.map((w, i) => {
        const n = countOn(marks, i)
        const today = i === TODAY
        return (
          <span key={w} className="flex flex-col items-center">
            <span className="h-[30px] grid place-items-center">
              {n ? (
                <span
                  className="nmp-lit w-[30px] h-[30px] rounded-full bg-brand text-white text-[15px] font-extrabold grid place-items-center tabular-nums"
                  style={{ animationDelay: `${litOrder(marks, i) * 200 + 250}ms` }}
                >
                  {n}
                </span>
              ) : today ? (
                <span className="w-[18px] h-[18px] rounded-full bg-white dark:bg-[#1c1c1e] ring-[3px] ring-brand" />
              ) : (
                <span className={`w-[9px] h-[9px] rounded-full ${i < TODAY ? 'bg-brand' : 'bg-black/[0.16] dark:bg-white/[0.22]'}`} />
              )}
            </span>
            <span className={`mt-1.5 text-[13px] font-bold ${today || n ? 'text-brand' : i > TODAY ? 'text-ink-muted opacity-45' : 'text-ink-muted'}`}>{today ? '오늘' : w}</span>
          </span>
        )
      })}
    </div>
    <p className="mt-1.5 flex justify-between px-2 text-[12px] font-semibold text-ink-muted">
      <span>지난 주일</span>
      <span>다음 주일까지 <b className="text-ink-strong">3일</b></span>
    </p>
  </div>
)

/** C3 예배당 창 — 일곱 창 가운데 글이 올라온 날 창에만 불이 켜진다. 오늘 창은 파란 테 */
const StripWindows = ({ marks }: { marks: Mark[] }) => (
  <div className={`grid grid-cols-7 px-2 pt-3 pb-2.5 ${stripBox}`}>
    {DOW.map((w, i) => {
      const n = countOn(marks, i)
      const today = i === TODAY
      return (
        <span key={w} className={`flex flex-col items-center gap-1.5 ${i > TODAY ? 'opacity-40' : ''}`}>
          <span
            className={`relative w-[34px] h-[44px] rounded-t-full rounded-b-[4px] grid place-items-center overflow-hidden ${
              n ? 'nmp-window' : 'bg-black/[0.07] dark:bg-white/[0.1]'
            } ${today ? 'ring-[2.5px] ring-brand ring-offset-2 ring-offset-white dark:ring-offset-[#2a2a2c]' : ''}`}
            style={n ? { animationDelay: `${litOrder(marks, i) * 220 + 150}ms` } : undefined}
          >
            <span className="absolute inset-y-0 left-1/2 w-px bg-white/50 dark:bg-black/25" />
            <span className="absolute inset-x-0 top-[58%] h-px bg-white/50 dark:bg-black/25" />
            {n > 0 && <span className="relative text-[17px] font-extrabold text-[#6b3d00] tabular-nums">{n}</span>}
          </span>
          <span className={`text-[12.5px] font-bold ${today ? 'text-brand' : n ? 'text-[#a8620a] dark:text-[#ffc965]' : 'text-ink-muted'}`}>{today ? '오늘' : w}</span>
        </span>
      )
    })}
  </div>
)

/** C4 꼬리표 — 어느 요일에 무슨 글이 올라왔는지 이름표가 그 요일 위에 달린다 */
const StripTags = ({ marks }: { marks: Mark[] }) => (
  <div className={`relative px-2 pt-2.5 pb-2.5 ${stripBox}`}>
    <span className="absolute left-4 right-4 bottom-[36px] h-px bg-black/[0.1] dark:bg-white/[0.14]" />
    <div className="relative grid grid-cols-7">
      {DOW.map((w, i) => {
        const mine = marks.filter((m) => m.dow === i)
        const today = i === TODAY
        return (
          <span key={w} className={`flex flex-col items-center ${i > TODAY ? 'opacity-35' : ''}`}>
            <span className="h-[34px] flex items-end">
              {mine[0] && (
                <span
                  className="nmp-drop relative whitespace-nowrap rounded-md bg-brand text-white text-[12.5px] font-extrabold px-1.5 py-1 leading-none"
                  style={{ animationDelay: `${litOrder(marks, i) * 200 + 150}ms` }}
                >
                  {mine[0].label}
                  {mine.length > 1 && ` +${mine.length - 1}`}
                  <span className="absolute left-1/2 -bottom-[4px] -ml-[4px] w-2 h-2 rotate-45 bg-brand" />
                </span>
              )}
            </span>
            <span className={`mt-[7px] w-[11px] h-[11px] rounded-full ${mine.length ? 'bg-brand' : today ? 'bg-white dark:bg-[#1c1c1e] ring-[2.5px] ring-brand' : 'bg-black/[0.14] dark:bg-white/[0.2]'}`} />
            <span className={`mt-1.5 text-[13.5px] ${today ? 'font-extrabold text-brand' : mine.length ? 'font-extrabold text-ink-strong' : 'font-semibold text-ink-muted'}`}>{today ? '오늘' : w}</span>
          </span>
        )
      })}
    </div>
  </div>
)

const STRIPS: Record<SV, (p: { marks: Mark[] }) => React.ReactElement> = {
  c: StripDots,
  c1: StripCalendar,
  c1a: StripQuiet,
  c1b: StripBadge,
  c1c: StripOnlyFresh,
  c2: StripLightLine,
  c3: StripWindows,
  c4: StripTags,
}

const Sentence = ({ n, unit, children }: { n: number; unit: string; children: ReactNode }) => {
  const shown = useCountUp(n)
  return (
    <p className="mt-3 flex items-baseline gap-1.5 text-[16px] font-bold text-ink-strong">
      {children}
      <span className="text-[34px] leading-none font-extrabold text-brand tabular-nums">{shown}</span>
      {unit}
    </p>
  )
}

const CPane = ({ tab, sv }: { tab: TabKey; sv: SV }) => {
  const WeekStrip = STRIPS[sv]
  const list = LIST[tab]
  if (list) {
    const fresh = list.filter((p) => p.dow !== undefined)
    const old = list.filter((p) => p.dow === undefined)
    return (
      <div>
        <WeekStrip marks={fresh.map((p) => ({ dow: p.dow!, label: p.short ?? p.title }))} />
        <Sentence n={fresh.length} unit="건">지난 주일 뒤로 새 글</Sentence>
        <div className="mt-2">
          {fresh.map((p) => (
            <button key={p.id} type="button" className="w-full flex items-start gap-3 py-2 text-left group">
              <span className="shrink-0 w-10 h-10 rounded-full bg-[var(--brand-soft)] text-brand grid place-items-center text-[14px] font-extrabold">{p.w}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-bold text-ink-strong truncate group-hover:text-brand transition-colors">{p.title}</span>
                <span className="block text-[13.5px] text-ink truncate">{p.body.replace(/^· /, '').split('\n')[0]}</span>
              </span>
            </button>
          ))}
        </div>
        {old.length > 0 && (
          <div className="mt-1.5 pt-1 border-t border-black/[0.08] dark:border-white/[0.1]">
            {old.slice(0, 2).map((p) => (
              <Line key={p.id} right={p.md}>
                <span className="truncate text-ink">{p.title}</span>
              </Line>
            ))}
          </div>
        )}
      </div>
    )
  }
  if (tab === 'bulletin') {
    const [cur, ...past] = ISSUES
    return (
      <div>
        <WeekStrip marks={[{ dow: 0, label: '주보' }]} />
        <div className="mt-3.5 flex gap-4">
          <img src={cur.cover} alt="" className="nmp-rise shrink-0 w-[104px] aspect-[480/717] object-cover rounded-[5px] shadow-[0_12px_24px_-12px_rgba(20,40,80,.5),0_0_0_1px_rgba(0,0,0,.06)]" />
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-bold text-ink-strong">이번 주 주보가 나와 있어요</p>
            <p className="mt-0.5 text-[13.5px] text-ink-muted tabular-nums">11월 22일 주일 · 제33권 47호 · 8쪽</p>
            <p className="mt-2 text-[14.5px] leading-[1.55] text-ink">
              말씀 <b className="text-ink-strong">「{SERMON.title}」</b>
              <br />
              다음 주일 <b className="text-ink-strong">직분자 선거 공동의회</b>
            </p>
            <div className="mt-2.5"><Cta>펼쳐 읽기</Cta></div>
          </div>
        </div>
        <div className="mt-3 pt-1 border-t border-black/[0.08] dark:border-white/[0.1] flex gap-4">
          {past.slice(0, 3).map((i) => (
            <span key={i.id} className="py-2 text-[14px] font-semibold text-ink tabular-nums">{i.date}</span>
          ))}
        </div>
      </div>
    )
  }
  if (tab === 'offering') return <Accounts />
  const fam = tab === 'new-family'
  return (
    <div>
      <WeekStrip marks={fam ? [{ dow: 0, label: '새가족' }, { dow: 0, label: '새가족' }] : [{ dow: 0, label: '세례식' }]} />
      {fam ? <Sentence n={2} unit="가정">지난 주일에 오신 새가족</Sentence> : <Sentence n={24} unit="장">지난 주일 세례식 사진</Sentence>}
      <div className="mt-2.5 grid grid-cols-3 gap-2.5">
        {(fam ? FAMILY : ALBUMS).map((it, i) => (
          <div key={it.id} className={`min-w-0 ${fam ? (i < 2 ? '' : 'opacity-60') : i < 1 ? '' : 'opacity-60'}`}>
            <span className="block aspect-[4/3] rounded-xl overflow-hidden">
              {'src' in it ? <img src={it.src} alt="" className="w-full h-full object-cover" /> : <FamilyTile f={it} />}
            </span>
            <span className="block mt-1.5 text-[14px] font-bold text-ink-strong truncate">{'title' in it ? it.title : it.name}</span>
            <span className="block text-[12.5px] text-ink-muted truncate">{it.sub}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── 패널 틀 (운영 NewsMegaPanel 과 같은 치수) ─────────

const NOTES: Record<V, { name: string; note: string }> = {
  now: { name: '지금', note: '제목 한 줄씩. 주보는 날짜가 두 번 나오고, 칸 아래 절반이 빈다.' },
  a: { name: 'A 머리 글 크게', note: '맨 위 한 건만 큰 날짜 숫자 + 본문 두 줄. 주보는 이번 주일 말씀·꼭 챙길 일을 꺼내 보여 준다.' },
  b: { name: 'B 넘겨보기', note: '미리보기 안에서 한 번 더 올려 보면 그 글 본문·그 쪽이 옆에 펼쳐진다. 주보 쪽 번호·글 제목에 마우스를 올려 보세요.' },
  c: { name: 'C 이번 주 새 소식(1차)', note: '주일~주일 요일 띠에 새 글이 올라온 날만 불이 켜지고, 지난 주일 뒤 새 글 수를 먼저 말해 준다. 왼쪽 탭에도 숫자.' },
  c1: { name: 'C1 일력 숫자(2차)', note: '점 대신 날짜 숫자가 주인공. 글이 올라온 날은 파란 칸에 "새 글 N", 오늘은 꽉 찬 파란 칸. 왼쪽은 테 없는 큰 숫자.' },
  c1a: { name: 'C1-1 조용한 달력', note: '날짜 숫자를 줄이고 흐리게. 파란 칸은 새 글 올라온 날뿐이고 건수는 점으로, 오늘은 채우지 않고 밑줄만. 왼쪽은 작은 알약 숫자(올린 탭만 진하게).' },
  c1b: { name: 'C1-2 모서리 배지', note: '날짜는 고른 크기, 건수는 날짜 모서리 작은 배지. 왼쪽 숫자도 오른쪽 끝이 아니라 아이콘 모서리에 붙여 시선이 한 줄로 내려간다.' },
  c1c: { name: 'C1-3 새 글 날만 크게', note: '평일은 작은 날짜만, 새 글 올라온 날만 숫자가 커진다. 왼쪽은 "새 글 2" 한 줄 글자.' },
  c2: { name: 'C2 주일로 가는 빛줄', note: '지난 주일에서 오늘까지 줄이 그어지고 글 올라온 날에 등이 켜진다(건수는 등 안). 왼쪽 숫자도 같은 등.' },
  c3: { name: 'C3 예배당 창', note: '일곱 창 가운데 글이 올라온 날 창에만 불이 켜진다. 왼쪽 숫자도 불 켜진 작은 창. 다크에서 더 잘 보인다.' },
  c4: { name: 'C4 꼬리표', note: '어느 요일에 무슨 글이 올라왔는지 이름표가 요일 위에 달린다. 왼쪽은 "새 글 2" 이름표.' },
}

/** 왼쪽 탭 새 글 숫자 — 시안별 */
const FreshBadge = ({ v, n, order, on }: { v: V; n: number; order: number; on: boolean }) => {
  const delay = { animationDelay: `${order * 90 + 100}ms` }
  if (v === 'c1a')
    return (
      <span className={`shrink-0 min-w-[26px] h-[24px] px-2 rounded-full text-[14px] font-extrabold grid place-items-center tabular-nums transition-colors ${on ? 'bg-brand text-white' : 'bg-[var(--brand-soft)] text-brand'}`}>
        {n}
      </span>
    )
  if (v === 'c1b') return null
  if (v === 'c1c')
    return (
      <span className={`shrink-0 text-[13px] font-bold tabular-nums ${on ? 'text-brand' : 'text-ink-muted'}`}>
        새 글 <b className="text-[15px] font-extrabold text-brand">{n}</b>
      </span>
    )
  if (v === 'c1')
    return (
      <span className="nmp-rise shrink-0 pr-1 text-right leading-none" style={delay}>
        <span className="block text-[27px] font-extrabold text-brand tabular-nums tracking-[-0.03em]">{n}</span>
        <span className="block mt-0.5 text-[10.5px] font-bold text-brand/80">새 글</span>
      </span>
    )
  if (v === 'c2')
    return (
      <span className="nmp-lit shrink-0 w-[32px] h-[32px] rounded-full bg-brand text-white text-[16px] font-extrabold grid place-items-center tabular-nums" style={delay}>
        {n}
      </span>
    )
  if (v === 'c3')
    return (
      <span className="nmp-window shrink-0 relative w-[28px] h-[36px] rounded-t-full rounded-b-[3px] grid place-items-center text-[16px] font-extrabold text-[#6b3d00] tabular-nums" style={delay}>
        {n}
      </span>
    )
  if (v === 'c4')
    return (
      <span className="nmp-drop shrink-0 inline-flex items-baseline gap-1 rounded-lg bg-brand text-white px-2 py-1.5 leading-none" style={delay}>
        <span className="text-[11.5px] font-bold">새 글</span>
        <span className="text-[17px] font-extrabold tabular-nums">{n}</span>
      </span>
    )
  return <span className="shrink-0 min-w-[24px] h-6 px-1.5 rounded-full bg-brand text-white text-[13px] font-extrabold grid place-items-center tabular-nums">{n}</span>
}

const Panel = ({ v }: { v: V }) => {
  const [active, setActive] = useState<TabKey>(v.startsWith('c') ? 'news' : 'bulletin')
  const cur = TABS.find((t) => t.key === active)!
  const isC = v.startsWith('c')
  return (
    <div className="w-[800px] grid grid-cols-[240px_1fr] gap-1.5 rounded-2xl p-2 bg-white dark:bg-[#1c1c1e] ring-1 ring-black/[0.06] dark:ring-white/[0.08] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.35)]">
      <div>
        {TABS.map((tab) => {
          const on = tab.key === active
          return (
            <button
              key={tab.key}
              type="button"
              onMouseEnter={() => setActive(tab.key)}
              onFocus={() => setActive(tab.key)}
              className={`w-full flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${on ? 'bg-[var(--brand-soft)]' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'}`}
            >
              <span className={`relative w-[38px] h-[38px] rounded-xl flex items-center justify-center shrink-0 ${on ? 'bg-[var(--brand-soft-strong)] text-brand' : 'bg-black/[0.04] dark:bg-white/[0.07] text-ink'}`}>
                <tab.Icon className="w-[20px] h-[20px]" />
                {v === 'c1b' && tab.fresh > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-[20px] px-1 rounded-full bg-brand text-white text-[12.5px] font-extrabold grid place-items-center tabular-nums ring-2 ring-white dark:ring-[#1c1c1e]">
                    {tab.fresh}
                  </span>
                )}
                {v !== 'now' && !isC && tab.fresh > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-brand ring-2 ring-white dark:ring-[#1c1c1e]" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[15.5px] leading-tight ${on ? 'text-brand font-bold' : 'text-ink-strong font-semibold'}`}>{tab.label}</span>
                <span className="block mt-1 text-[13px] leading-snug text-ink-muted truncate">{tab.desc}</span>
              </span>
              {isC && tab.fresh > 0 && <FreshBadge v={v} n={tab.fresh} order={TABS.indexOf(tab)} on={on} />}
            </button>
          )
        })}
      </div>
      <div className="min-w-0 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] px-5 py-4 flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[13.5px] font-semibold text-ink-muted">{cur.label}</span>
          <span className="text-[13.5px] font-semibold text-brand">전체 보기 →</span>
        </div>
        <div key={active} className="min-w-0 flex-1 flex flex-col">
          {isC ? <CPane tab={active} sv={v as SV} /> : v === 'a' ? <APane tab={active} /> : v === 'b' ? <BPane tab={active} /> : <NowPane tab={active} />}
        </div>
      </div>
    </div>
  )
}

const NewsMegaPreviewLab = () => {
  const [params, setParams] = useSearchParams()
  const { theme, toggleTheme } = useTheme()
  const v = ((params.get('v') ?? '') in NOTES ? params.get('v') : 'c1a') as V
  const [replay, setReplay] = useState(0)
  return (
    <div className="min-h-screen px-8 py-8">
      <div className="max-w-[860px] mx-auto">
        <h1 className="text-[20px] font-bold text-ink-strong">헤더 “소식” 미리보기 칸 개선 시안</h1>
        <p className="mt-1 text-[14px] text-ink-muted">왼쪽 탭에 마우스를 올려 탭을 바꿔 보세요. 오늘 = 11월 26일(목) 가정 · 주보 표지·쪽만 실제, 글·사진은 표본.</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(Object.keys(NOTES) as V[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setParams({ v: k })}
              className={`h-10 px-4 rounded-full text-[14.5px] font-bold ${k === v ? 'bg-brand text-white' : 'bg-white dark:bg-white/[0.08] text-ink-strong ring-1 ring-black/[0.08] dark:ring-white/[0.1]'}`}
            >
              {NOTES[k].name}
            </button>
          ))}
          <button type="button" onClick={() => setReplay((n) => n + 1)} className="ml-auto h-10 px-4 rounded-full text-[14px] font-bold text-ink-strong ring-1 ring-black/[0.1] dark:ring-white/[0.14]">
            다시 열기
          </button>
          <button type="button" onClick={toggleTheme} className="h-10 px-4 rounded-full text-[14px] font-bold text-ink-strong ring-1 ring-black/[0.1] dark:ring-white/[0.14]">
            {theme === 'dark' ? '라이트' : '다크'}
          </button>
        </div>
        <p className="mt-3 text-[14.5px] leading-[1.6] text-ink">{NOTES[v].note}</p>
        <div className="mt-5">
          <Panel key={`${v}-${replay}`} v={v} />
        </div>
      </div>
    </div>
  )
}

export default NewsMegaPreviewLab
