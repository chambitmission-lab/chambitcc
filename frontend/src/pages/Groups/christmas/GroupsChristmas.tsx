// /groups 성탄 장식(대림절 ~ 12/31, utils/groupsChristmas.ts) — 그 기간에만 받는 지연 청크.
// 2026-12-16 시안 A3 확정(dev/groups-xmas?v=a3〔시안 화면은 2026-12-18 정리 — git 기록〕):
//  - 머리말 위 /news 와 같은 전나무 가지·금종·전구 줄
//  - 무대(PC)·펼친 카드(모바일)·방 목록 판 윗변에 눈 쌓임, 무대 판 안에 눈이 내려 바닥에 앉는다
//  - 무대 오른쪽 위 눈더미에 꼬마 트리 셋 + 선물, 방 목록 판 위엔 산타 모자 쓴 눈사람(별을 들고 손 흔듦·누르면 인사)
//  - 고른 방 큰 커버 윗변엔 눈, 중보 모드 재생 버튼(흰 동그라미)이 산타 모자를 '쓴다'
//    (커버·목록 커버에 씌운 모자는 "앞에 붙인 것 같다"로 반려 — 모자는 동그란 머리에만)
//  - 들어오면 눈사람이 손을 돌려 눈 마법을 모았다가 날려 가운데 큰 트리의 꺼진 별을 켠다(castMagic)
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import LetterSeasonFx from '../../Ministry/LetterSeasonFx'
import { NewsXmasLights, SnowLedge, Tree } from '../../News/christmas/NewsChristmas'
import giftsImg from '../../../assets/hero/xmas-gifts.webp'
import treeImg from '../../../assets/news/xmas-tree.webp'
import { castMagic, stopMagic, type MagicEnd } from './castMagic'
import { SantaHatArt, XmasDefs } from './xmasArt'
import './groupsChristmas.css'

// 그림(모자·그라데이션 정의)은 xmasArt, 눈 마법 캔버스는 castMagic — 이 파일은 움직이는 장식과 /groups 에 꽂는 묶음
export { HeadHat, HeadHatArt, SantaHatArt, XmasDefs } from './xmasArt'

// 트리·선물 그림은 utils/groupsChristmas.ts 의 loadGroupsXmas 가 이 청크와 나란히 받아 디코드해 둔다

// ── 판 안 눈 ───────────────────────────────────────
/** afterStar: 트리 별이 켜진 뒤에야 눈이 내리기 시작한다(/groups 첫 인사 — 별이 켜지며 눈이 오는 순서) */
export const CardSnow = ({ amount = 0.8, afterStar = false }: { amount?: number; afterStar?: boolean }) => {
  // 콜백 ref 로 판·바닥 띠가 붙은 뒤에만 눈을 그린다(LetterSeasonFx 는 RefObject 를 받는다)
  const [box, setBox] = useState<HTMLSpanElement | null>(null)
  const [ground, setGround] = useState<HTMLSpanElement | null>(null)
  const boxRef = useMemo(() => ({ current: box }), [box])
  const groundRef = useMemo(() => ({ current: ground }), [ground])
  const lit = useStarLit(afterStar)
  // 이미 켜진 화면(방을 펼쳐 다시 마운트 등)에선 바로, 방금 켜졌으면 별이 번쩍인 뒤 한 박자 쉬고 내린다
  const [snowing, setSnowing] = useState(lit)
  // 별이 방금 켜져 시작하는 눈은 판 위에서부터 내려온다(이미 켜진 화면은 내리던 눈 그대로)
  const [fromTop] = useState(!lit)
  useEffect(() => {
    if (!lit || snowing) return
    const t = window.setTimeout(() => setSnowing(true), SNOW_AFTER_LIT_MS)
    return () => window.clearTimeout(t)
  }, [lit, snowing])
  return (
    <span ref={setBox} className="gx-snow" aria-hidden>
      <span ref={setGround} className="gx-snow__ground" />
      {snowing && box && ground && <LetterSeasonFx season="winter" boxRef={boxRef} targetRef={groundRef} amount={amount} fromTop={fromTop} />}
    </span>
  )
}

// ── 첫 인사: 눈사람이 손을 흔들어 트리 별을 켠다 ───────────────
// 화면에 들어오면 눈사람이 별 든 손을 크게 흔들고, 그 별빛이 포물선을 그리며 날아가 꺼져 있던 트리 꼭대기 별을 켠다.
// 눈사람과 트리는 서로 다른 판에 있어 화면 좌표로 잇는다(fixed 불티). 눈사람이 안 보이면 트리가 스스로 켜진다.
const LIT_EVENT = 'gx-star-lit'
// 첫 인사는 화면에 들어올 때 한 번만 — 모바일에서 방을 펼치면 눈사람이 다른 카드로 옮겨 다시 마운트되는데,
// 그때마다 마법이 또 날아가던 것을 막는다. 화면을 떠나면(머리말 장식 언마운트) 풀려서 다시 들어올 때 또 논다
let introPlayed = false
let starLit = false
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
/** 별이 켜진 뒤 눈이 내리기 시작할 때까지 — 별이 번쩍이는 동안은 기다린다 */
const SNOW_AFTER_LIT_MS = 700
/** 눈사람이 안 보이는 화면에서 별이 스스로 켜질 때까지 */
const LIT_FALLBACK_MS = 5200
/** 트리 별이 켜졌는가 — wait=false 거나 움직임 줄이기면 처음부터 켜진 것으로 본다.
 *  눈사람 별빛이 닿거나(LIT_EVENT), 눈사람이 없어 기다리다 지치면(폴백) 켜진다.
 *  폴백도 같은 신호를 쏴서 트리와 눈이 함께 움직이고, 뒤에 마운트되는 것들이 다시 기다리지 않는다 */
const useStarLit = (wait: boolean) => {
  const [lit, setLit] = useState(() => !wait || reducedMotion() || starLit)
  useEffect(() => {
    if (lit) return
    const on = () => setLit(true)
    window.addEventListener(LIT_EVENT, on)
    const fallback = window.setTimeout(() => {
      starLit = true
      window.dispatchEvent(new Event(LIT_EVENT))
    }, LIT_FALLBACK_MS)
    return () => {
      window.removeEventListener(LIT_EVENT, on)
      window.clearTimeout(fallback)
    }
  }, [lit])
  return lit
}
const visible = (el: Element | null): el is HTMLElement => {
  if (!el) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}
/** 트리 별 자리(트리 그림 안 56.8%, 10.6%) */
const starPoint = (tree: HTMLElement) => {
  const r = tree.getBoundingClientRect()
  return { x: r.left + r.width * 0.568, y: r.top + r.height * 0.106 }
}
// ── 트리 ────────────────────────────────────────────
/** 트리 — 마우스를 올리면 살랑 흔들린다(/news 트리 그림 그대로).
 *  introStar: 별이 꺼진 채 시작해 눈사람 별빛(LIT_EVENT)이 닿으면 켜진다 */
export const WiggleTree = ({ height, className = '', introStar = false }: { height: number; className?: string; introStar?: boolean }) => {
  const [n, setN] = useState(0)
  const lit = useStarLit(introStar)
  const w = Math.round((height * 187) / 280)
  return (
    <span
      key={n}
      className={`gx-tree ${n ? 'is-wiggle' : ''} ${introStar ? (lit ? 'is-star-on' : 'is-star-off') : ''} ${className}`}
      style={{ height, width: w }}
      data-gx-star-target={introStar ? '' : undefined}
      onPointerEnter={() => setN((x) => x + 1)}
      onClick={() => setN((x) => x + 1)}
    >
      <Tree height={height} className="gx-tree__inner" />
      {introStar && (
        <>
          {/* 불 꺼진 트리 — 같은 그림을 통째로 어둡고 옅게 덮는다. 켜지면 스르르 걷히며 트리 전체가 환해진다 */}
          <span className="gx-tree__unlit" aria-hidden>
            <img src={treeImg} alt="" style={{ height, width: w }} draggable={false} />
          </span>
          {lit && <span className="gx-tree__ignite" aria-hidden />}
        </>
      )}
    </span>
  )
}

/** 트리 발치 눈더미 — 한 덩어리로 낮게 깔린 둔덕. 둥근 덩이를 줄지어 겹치던 것은 윗선이 올록볼록해
 *  솜뭉치처럼 보여 반려(2026-12-16) — 길고 완만한 굴곡 하나로, 양 끝은 판 윗변 눈에 스르르 잦아든다 */
const DRIFT_PATH =
  'M-6 19 C14 18.8 24 16 40 13.8 C54 11.8 64 12.6 80 11.2 C98 9.8 108 8.6 126 9 C144 9.4 152 11 170 10.6 C186 10.2 196 11.8 210 13.8 C226 16 236 18.8 256 19 L256 24 L-6 24 Z'
const DRIFT_SPARKS: [number, number][] = [[48, 10], [116, 8.4], [170, 9.2], [205, 12]]

/** 꼬마 트리 숲 + 선물 */
export const TreeGrove = ({ scale = 1, intro = false }: { scale?: number; intro?: boolean }) => (
  <span className="gx-grove" style={{ '--sc': scale } as CSSProperties}>
    <WiggleTree height={Math.round(64 * scale)} className="is-small" />
    <WiggleTree height={Math.round(112 * scale)} introStar={intro} />
    <img src={giftsImg} alt="" className="gx-gifts" style={{ height: Math.round(52 * scale) }} />
    <WiggleTree height={Math.round(80 * scale)} className="is-mid" />
    <span className="gx-grove__drift" aria-hidden>
      <svg viewBox="0 0 250 22" preserveAspectRatio="none">
        {/* 둥근 눈덩이만 — 판 아래로 길게 흘러내리던 줄기·물방울은 윗변 눈의 고드름과 겹쳐 어색해 뺐다(2026-12-16) */}
        {/* 아랫변은 판 윗변 눈 속에 묻는다 */}
        <path d={DRIFT_PATH} fill="url(#gxLump)" mask="url(#gxDriftMask)" />
        {DRIFT_SPARKS.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="0.9" className="gx-grove__spark" style={{ animationDelay: `${i * 0.9}s` }} />
        ))}
      </svg>
    </span>
  </span>
)

/** 큰 커버 윗변에 소복한 눈 — 카드 안 커버 자리(부모 기준 좌표)에 얹는다 */
export const CoverSnow = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <span className="gx-coversnow" style={{ left: x, top: y, width: size }} aria-hidden>
    <SnowLedge rich radius={size > 150 ? 14 : 10} height={size > 150 ? 10 : 8} seed={size} glints={size > 150 ? 3 : 2} />
  </span>
)

/** 산타 모자 쓴 눈사람 — 별을 든 손을 흔들고, 누르면 꾸벅 인사 */
export const Snowman = ({ size = 58, intro = false }: { size?: number; intro?: boolean }) => {
  const [bow, setBow] = useState(0)
  const [waving, setWaving] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const h = size * 1.24
  // 첫 인사 — 손을 빙글빙글 돌려 눈 마법을 모았다가, 휙 뻗는 순간 트리 별로 날려 보낸다
  useEffect(() => {
    if (!intro || reducedMotion() || introPlayed) return
    const t1 = window.setTimeout(() => {
      if (!visible(root.current)) return
      introPlayed = true
      setWaving(true)
    }, 650)
    const t2 = window.setTimeout(() => {
      // 눈사람(누르면 인사)·트리(올리면 흔들림)는 key 로 다시 마운트되니 프레임마다 다시 찾는다.
      // anchor 는 흔들림 애니메이션이 없는 자리 틀(seat) — 스크롤로 밀린 양만 잰다
      const findTree = () => [...document.querySelectorAll('[data-gx-star-target]')].find(visible) ?? null
      if (!visible(root.current) || !findTree()) return
      const corner = (el: Element | null | undefined) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        return r.width ? { x: r.left, y: r.top } : null
      }
      const src: MagicEnd = {
        at: () => {
          const r = root.current?.querySelector('.gx-snowman__star')?.getBoundingClientRect()
          return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null
        },
        anchor: () => corner(root.current?.parentElement),
      }
      const dst: MagicEnd = {
        at: () => {
          const tree = findTree()
          return tree ? starPoint(tree) : null
        },
        anchor: () => corner(findTree()?.closest('.gx-tree-seat')),
      }
      castMagic(src, dst, () => {
        starLit = true
        window.dispatchEvent(new Event(LIT_EVENT))
      })
    }, 650 + 250)
    const t3 = window.setTimeout(() => setWaving(false), 650 + 2000)
    return () => [t1, t2, t3].forEach((t) => window.clearTimeout(t))
  }, [intro])
  return (
    <span ref={root} key={bow} className={`gx-snowman ${bow ? 'is-bow' : ''} ${waving ? 'is-intro' : ''}`} style={{ width: size, height: h }} onClick={() => setBow((x) => x + 1)} role="presentation">
      <svg viewBox="0 0 60 74" width={size} height={h} overflow="visible">
        {/* 왼팔(아래로) */}
        <path d="M19 40 L7 46 M10.5 44.4 L8 41 M9.5 45 L6 47.5" stroke="#6b4428" strokeWidth="1.7" strokeLinecap="round" fill="none" />
        {/* 몸 — 아래·가운데 */}
        <circle cx="30" cy="56" r="14.5" fill="url(#gxSnowBody)" />
        <path d="M19 62 C23 68 37 69 42 61" stroke="#b9cbe3" strokeWidth="1.4" fill="none" opacity="0.7" strokeLinecap="round" />
        <circle cx="30" cy="39" r="11" fill="url(#gxSnowBody)" />
        <path d="M22 44 C25 48 35 48 38 43" stroke="#b9cbe3" strokeWidth="1.2" fill="none" opacity="0.6" strokeLinecap="round" />
        {/* 석탄 단추 */}
        {[39.5, 45, 53.5].map((y) => (
          <g key={y}>
            <circle cx="30" cy={y} r="1.5" fill="#2e3440" />
            <circle cx="29.5" cy={y - 0.5} r="0.45" fill="#8892a6" />
          </g>
        ))}
        {/* 오른팔 — 별을 들고 흔든다 */}
        <g className="gx-snowman__arm-r">
          <path d="M40 37 L50 28 M47 30.5 L50.5 32 M48.5 29.4 L48 26" stroke="#6b4428" strokeWidth="1.7" strokeLinecap="round" fill="none" />
          <g transform="translate(51.5 24.5)">
            <g className="gx-snowman__star">
              <circle r="5.5" fill="#ffd66b" opacity="0.35" />
              <path d="M0 -4.6 L1.25 -1.5 L4.4 -1.4 L1.9 0.6 L2.8 3.8 L0 2 L-2.8 3.8 L-1.9 0.6 L-4.4 -1.4 L-1.25 -1.5 Z" fill="#f7c948" stroke="#fff3c4" strokeWidth="0.5" strokeLinejoin="round" />
            </g>
          </g>
        </g>
        {/* 머리 */}
        <g className="gx-snowman__head">
          <circle cx="30" cy="21.5" r="9.5" fill="url(#gxSnowBody)" />
          {/* 눈썹·눈 */}
          <path d="M25 16.6 Q26.4 15.6 27.8 16.4 M32.2 16.4 Q33.6 15.6 35 16.6" stroke="#4c566a" strokeWidth="0.7" fill="none" strokeLinecap="round" />
          <ellipse cx="26.6" cy="19.4" rx="1.3" ry="1.6" fill="#2b2f3a" />
          <ellipse cx="33.4" cy="19.4" rx="1.3" ry="1.6" fill="#2b2f3a" />
          <circle cx="27" cy="18.8" r="0.5" fill="#fff" />
          <circle cx="33.8" cy="18.8" r="0.5" fill="#fff" />
          <ellipse cx="24.4" cy="23.6" rx="2.1" ry="1.3" fill="#ff98a4" opacity="0.65" />
          <ellipse cx="35.6" cy="23.6" rx="2.1" ry="1.3" fill="#ff98a4" opacity="0.65" />
          {/* 당근 코 */}
          <path d="M30 21 C33 21 37 21.8 39.6 22.7 C37 23.4 33 23.9 30 24 Z" fill="url(#gxCarrot)" />
          <path d="M33 21.4 L33.4 23.7 M35.6 21.9 L35.8 23.4" stroke="#c4521d" strokeWidth="0.45" />
          {/* 석탄 미소 */}
          {[[26.4, 26.2], [28.1, 27.2], [30, 27.6], [31.9, 27.2], [33.6, 26.2]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="0.62" fill="#2b2f3a" />
          ))}
          {/* 산타 모자 — 커버 모자와 같은 그림 */}
          <svg x="17.5" y="-4" width="29" height="25.4" viewBox="0 0 64 56" overflow="visible" transform="rotate(-8 30 12)">
            <SantaHatArt />
          </svg>
        </g>
        {/* 목도리 — 줄무늬·매듭·술 */}
        <path d="M20.6 29.4 Q30 34 39.4 29.4 L39 33 Q30 37.6 21 33 Z" fill="#2f8f5b" />
        {[24, 28, 32, 36].map((x) => (
          <path key={x} d={`M${x} ${x < 30 ? 30.6 + (30 - x) * 0.1 : 30.6 + (x - 30) * 0.1} l0.4 3.6`} stroke="#fff" strokeWidth="1" opacity="0.85" />
        ))}
        <path d="M34 32.6 L37.4 43.4 L33.4 44 L31.4 33.6 Z" fill="#2f8f5b" />
        <path d="M33.2 37 L36 36.6 M33.9 40 L36.8 39.6" stroke="#fff" strokeWidth="0.9" opacity="0.85" />
        <path d="M33.6 44 l-0.3 2 M35 43.8 l-0.1 2.1 M36.4 43.6 l0.1 2" stroke="#2f8f5b" strokeWidth="0.8" strokeLinecap="round" />
        <circle cx="33.4" cy="32.6" r="1.8" fill="#267a4c" />
      </svg>
    </span>
  )
}

// ── /groups 에 꽂는 묶음 ──────────────────────────────
/** 머리말 위 가지·금종·전구 줄(+ 모자·눈사람 그라데이션 정의) — 머리말(position: relative) 맨 앞에 */
export const GroupsXmasHeader = () => {
  useEffect(
    () => () => {
      stopMagic()
      introPlayed = false
      starLit = false
    },
    [],
  )
  return (
    <>
      <XmasDefs />
      <NewsXmasLights />
    </>
  )
}

/** PC 방 목록 판 — 윗변 눈 + 눈사람. 판을 감싼(position 있는) 틀 안에 */
export const GroupsXmasLibrary = () => (
  <>
    <SnowLedge rich radius={24} height={10} seed={21} glints={3} />
    <span className="gx-snowman-seat">
      <Snowman size={66} intro />
    </span>
  </>
)

/** 무대(PC) / 펼친 카드(모바일) 바깥 — 윗변 눈 + 트리 숲 + 큰 커버 윗변 눈.
 *  snowman(모바일): 참여한 방이 하나뿐이면 눈사람이 설 다음 카드(GroupsXmasCompactOuter)가 없어
 *  눈사람도, 별 켜는 첫 인사도 사라졌다(2026-12-18) — 그땐 펼친 카드 아래 같은 자리에 작은 눈더미를 깔고 세운다 */
export const GroupsXmasStageOuter = ({ mobile = false, snowman = false }: { mobile?: boolean; snowman?: boolean }) =>
  mobile ? (
    <>
      <SnowLedge rich radius={22} height={11} seed={5} glints={3} />
      <span className="gx-tree-seat is-m">
        <TreeGrove scale={0.66} intro />
      </span>
      {snowman && (
        <span className="gx-snowman-seat is-solo">
          <Snowman size={50} intro />
          <svg className="gx-snowman-mound" viewBox="0 0 84 16" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id="gxMound" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="nx-ledge__hi" />
                <stop offset="1" className="nx-ledge__lo" />
              </linearGradient>
            </defs>
            <path d="M0 16 C10 15.6 16 9 30 6.4 C40 4.6 50 4.4 58 6.8 C70 10 74 15.6 84 16 Z" fill="url(#gxMound)" />
          </svg>
        </span>
      )}
    </>
  ) : (
    <>
      <SnowLedge rich radius={26} height={14} seed={11} glints={5} />
      <span className="gx-tree-seat">
        <TreeGrove intro />
      </span>
    </>
  )

/** 큰 커버 윗변 눈 — RoomStage/RoomHeroCard 의 coverDecor 로 커버 틀 안(0,0)에 얹는다.
 * 예전엔 바깥에서 고정 좌표(30,26)로 얹어, PC 창을 줄여 표어가 줄바꿈되면(밴드가 아래 정렬이라)
 * 커버만 내려가고 눈은 제자리에 떠 있었다(2026-12-17) */
export const GroupsXmasCoverSnow = ({ mobile = false }: { mobile?: boolean }) => (
  <CoverSnow x={0} y={0} size={mobile ? 124 : 208} />
)

/** 카드 판 안 맨 뒤 — 내리는 눈 */
export const GroupsXmasCardBack = ({ amount }: { amount: number }) => (
  <span className="gx-back">
    <CardSnow amount={amount} afterStar />
  </span>
)

/** 모바일 작은 카드 바깥 — 윗변 눈(+ 첫 카드엔 눈사람) */
export const GroupsXmasCompactOuter = ({ seed, snowman }: { seed: number; snowman?: boolean }) => (
  <>
    <SnowLedge rich radius={22} height={8} seed={seed} glints={1} />
    {snowman && (
      <span className="gx-snowman-seat is-m">
        <Snowman size={50} intro />
      </span>
    )}
  </>
)
