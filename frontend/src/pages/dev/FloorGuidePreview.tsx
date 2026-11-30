import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTheme } from '../../contexts/ThemeContext'
import { CHURCH_SEASON_PHOTO, pairSrc } from '../../utils/themeAssets'
import { getNaturalSeason } from '../../utils/naturalSeason'
import './floorGuidePreview.css'
import b1p1 from '../../assets/floor-guide/b1-1.webp'
import b1p2 from '../../assets/floor-guide/b1-2.webp'
import b1p3 from '../../assets/floor-guide/b1-3.webp'
import b1p4 from '../../assets/floor-guide/b1-4.webp'

/**
 * /#/dev/floor-guide — 새 화면 '교회 층별 안내' 시안 1차.
 *   ?v=a 건물 단면(층을 눌러 보기)
 *     b 무엇을 찾으세요(목적 → 층)
 *     c 사진 층 카드(층마다 사진 한 장)
 *     d 주일 아침 길(처음 온 분 동선)
 *   &frame=1 모바일 폭 iframe.
 * 층 정보는 레거시 '교회 층별 안내' 표 그대로. 4층은 표에 없음(예배실이 높아 5층에 위쪽 입구가 있는 구조로 가정).
 */

type Floor = {
  key: string
  label: string
  short: string
  title: string
  rooms: string[]
  note?: string
  restroom?: boolean
}

const FLOORS: Floor[] = [
  { key: '6', label: '6층', short: '6F', title: '함께 먹는 층', rooms: ['식당', '새가족 교제실'], note: '주일 예배 후 점심을 함께 나눠요.', restroom: true },
  { key: '5', label: '5층', short: '5F', title: '예배실 위층 입구', rooms: ['예배실 입구', '방송실'] },
  { key: '3', label: '3층', short: '3F', title: '예배하는 층', rooms: ['예배실', '로비', '새가족실'], note: '주일 예배는 모두 이곳 예배실(본당)에서 드려요.' },
  { key: '2', label: '2층', short: '2F', title: '모이고 배우는 층', rooms: ['찬양대실', '교역자실', '당회실', '소예배실', '청년부실'], restroom: true },
  { key: '1', label: '1층', short: '1F', title: '들어오는 층', rooms: ['출입구', '토브 카페', '사무실', '영유아부실', '유치부실'], note: '아이와 함께 오셨다면 1층에서 바로 맡길 수 있어요.', restroom: true },
  { key: 'b1', label: '지하 1층', short: 'B1', title: '울림이 있는 층', rooms: ['오르겔 홀'], restroom: true },
  { key: 'b2', label: '지하 2층', short: 'B2', title: '주차하는 층', rooms: ['주차장'], note: '주차장 출입구로 들어와 지하 2층에 대세요.' },
]

const byKey = (k: string) => FLOORS.find((f) => f.key === k)!

/* 층별 사진 — 지금은 지하 1층 오르겔 홀 4장만(제미나이 보정본, 로고 제거). 나머지 층은 촬영 후 채움. */
type Photo = { src: string; cap: string }
const PHOTOS: Record<string, Photo[]> = {
  b1: [
    { src: b1p3, cap: '객석에서 본 무대' },
    { src: b1p2, cap: '홀 앞 쉼터' },
    { src: b1p4, cap: '무대에서 본 객석' },
    { src: b1p1, cap: '조명이 켜진 무대 위' },
  ],
}
const photosOf = (k: string) => PHOTOS[k] ?? []

type VKey = 'a' | 'b' | 'c' | 'd' | 'c1' | 'c2' | 'c3' | 'c4'
const VARIANTS: { key: VKey; label: string; note: string }[] = [
  { key: 'c1', label: 'C1 갤러리 카드', note: 'C를 다듬은 기본형. 층 카드마다 큰 사진 + 아래 작은 사진 줄(눌러서 바꿔 보기). 사진이 아직 없는 층은 빈 점선 대신 얇은 한 줄 카드로 접어 화면이 휑하지 않게. 위 층 번호를 누르면 그 층으로 바로 이동 — 지금은 B1만 사진이 있어요.' },
  { key: 'c2', label: 'C2 층 고르고 큰 사진', note: '왼쪽(모바일은 위) 층 목록에서 고르면 오른쪽 큰 사진 무대가 바뀐다. 사진은 넘겨 보기(모바일 손가락으로 밀기). 한 화면에 한 층만 보여 어르신도 덜 헷갈린다. 처음엔 B1이 열려 있음.' },
  { key: 'c3', label: 'C3 걸어서 둘러보기', note: '엘리베이터에서 내린 순서대로 사진을 이어 붙였다. "내리면 → 문을 열면 → 무대에 서면" — 처음 가는 사람이 실제로 보게 될 장면 순서라 길 찾기가 된다. 사진 아래 한 줄 설명은 큰 글씨.' },
  { key: 'c4', label: 'C4 매거진 펼침', note: '층 하나를 잡지 한 면처럼. 넓은 사진 위에 큰 층 숫자(B1)와 이름, 아래는 큰 사진 1 + 작은 사진 2 모자이크. 가장 "요즘 스타일"이지만 사진이 3장 이상 있어야 살아난다.' },
]
const LEGACY_VARIANTS: { key: VKey; label: string; note: string }[] = [
  { key: 'a', label: 'A 건물 단면', note: '박물관·백화점 층 안내처럼 건물을 옆에서 자른 그림. 층을 누르면 옆(모바일은 아래)에 그 층 방들이 나온다. 예배실은 3층부터 5층까지 한 덩어리로 그려 "5층은 위쪽 입구"가 한눈에 보인다.' },
  { key: 'b', label: 'B 무엇을 찾으세요', note: '공항 안내판처럼 "층"이 아니라 "하려는 일"로 먼저 고른다. 처음 온 분은 방 이름(당회실·오르겔 홀)을 모르니 "예배드리러·아이 맡기러·밥 먹으러"로 묻고, 답은 큰 층 숫자 하나로. 전체 층 표는 아래에 그대로.' },
  { key: 'c', label: 'C 사진 층 카드', note: '층마다 사진 한 장 + 방 이름. 가장 정직하고 어르신도 쉽다. 단, 지금은 내부 사진이 없어 점선 자리로 둠 — 실제로 쓰려면 층별 대표 사진 6~7장 촬영이 필요하다. 1층만 교회 바깥 사진으로 채워 봄.' },
  { key: 'd', label: 'D 주일 아침 길', note: '처음 온 분의 주일 아침 동선(주차 → 1층 → 아이 맡기기 → 3층 예배 → 6층 점심)을 길 하나로 이어 보여준다. /worship "주일 아침 길"과 같은 이야기 방식. 나머지 층은 아래 접은 목록.' },
]

/* ─────────── 공통 조각 ─────────── */
const Chip = ({ children, strong }: { children: React.ReactNode; strong?: boolean }) => (
  <span className={`fg-chip${strong ? ' is-strong' : ''}`}>{children}</span>
)

const Extras = () => (
  <div className="fg-extras">
    <div>
      <b>화장실</b>
      <span>지하 1층 · 1층 · 2층 · 6층 — 복도 끝</span>
    </div>
    <div>
      <b>주차장</b>
      <span>주차장 출입구 → 지하 2층</span>
    </div>
  </div>
)

/* ─────────── A 건물 단면 ─────────── */
const A = () => {
  const [sel, setSel] = useState('3')
  const f = byKey(sel)
  const rowFor = (k: string) => FLOORS.findIndex((x) => x.key === k) + 1
  return (
    <section className="fg-a">
      <div className="fg-a-head">
        <p className="fg-eyebrow">교회 층별 안내</p>
        <h2>층을 눌러 보세요</h2>
      </div>
      <div className="fg-a-body">
        <div className="fg-building" role="list">
          <div className="fg-roof" aria-hidden="true">
            <span className="fg-cross" />
          </div>
          <div className="fg-floors">
            {FLOORS.map((x) => (
              <button
                key={x.key}
                role="listitem"
                onClick={() => setSel(x.key)}
                className={`fg-slab${x.key === sel || (sel === '5' && x.key === '3') ? ' is-on' : ''}${x.key.startsWith('b') ? ' is-under' : ''}`}
                style={{ gridRow: rowFor(x.key) }}
              >
                <span className="fg-slab-no">{x.short}</span>
                <span className="fg-slab-name">{x.key === '3' || x.key === '5' ? '' : x.rooms.slice(0, 3).join(' · ')}</span>
              </button>
            ))}
            {/* 예배실: 3층~5층 한 덩어리 */}
            <button
              className={`fg-sanctuary${sel === '3' || sel === '5' ? ' is-on' : ''}`}
              style={{ gridRow: `${rowFor('5')} / ${rowFor('3') + 1}` }}
              onClick={() => setSel('3')}
            >
              <span className="fg-sanct-up">5층 위쪽 입구 · 방송실</span>
              <span className="fg-sanct-main">예배실</span>
              <span className="fg-sanct-low">3층 로비 · 새가족실</span>
            </button>
            <div className="fg-ground" style={{ gridRow: rowFor('b1') }} aria-hidden="true" />
          </div>
        </div>
        <article className="fg-a-detail">
          <div className="fg-a-no">{f.short}</div>
          <p className="fg-a-label">{f.label}</p>
          <h3>{f.title}</h3>
          {f.note && <p className="fg-a-note">{f.note}</p>}
          <div className="fg-chips">
            {f.rooms.map((r, i) => (
              <Chip key={r} strong={i === 0}>
                {r}
              </Chip>
            ))}
          </div>
          {f.restroom && <p className="fg-a-rest">이 층 복도 끝에 화장실이 있어요.</p>}
          <div className="fg-photo-slot">이 층 사진 자리</div>
        </article>
      </div>
      <Extras />
    </section>
  )
}

/* ─────────── B 무엇을 찾으세요 ─────────── */
const TASKS = [
  { key: 'worship', q: '예배드리러 왔어요', floor: '3', a: '3층 예배실', sub: '엘리베이터로 3층. 로비를 지나면 예배실이에요. 5층은 위쪽 자리 입구예요.' },
  { key: 'kids', q: '아이를 맡기려고요', floor: '1', a: '1층 영유아부실 · 유치부실', sub: '출입구로 들어오면 같은 층에 있어요. 초등부 이상은 사무실에 물어봐 주세요.' },
  { key: 'first', q: '처음 왔어요', floor: '3', a: '3층 새가족실', sub: '예배 후 새가족실에서 반갑게 맞아 드려요. 6층 새가족 교제실에서 식사도 함께해요.' },
  { key: 'eat', q: '밥 · 차 한 잔', floor: '6', a: '6층 식당 · 1층 토브 카페', sub: '점심은 6층 식당, 커피는 1층 출입구 옆 토브 카페.' },
  { key: 'rest', q: '화장실', floor: '1', a: '지하 1층 · 1 · 2 · 6층', sub: '네 층 모두 복도 끝에 있어요. 3층에서는 2층이 가장 가까워요.' },
  { key: 'park', q: '주차', floor: 'b2', a: '지하 2층 주차장', sub: '주차장 출입구로 들어와 지하 2층에 대고 엘리베이터로 올라오세요.' },
] as const

const B = () => {
  const [t, setT] = useState<string>('worship')
  const task = TASKS.find((x) => x.key === t)!
  const f = byKey(task.floor)
  return (
    <section className="fg-b">
      <p className="fg-eyebrow">교회 층별 안내</p>
      <h2>어디로 가시나요?</h2>
      <div className="fg-b-tasks">
        {TASKS.map((x) => (
          <button key={x.key} onClick={() => setT(x.key)} className={`fg-b-task${x.key === t ? ' is-on' : ''}`}>
            {x.q}
          </button>
        ))}
      </div>
      <div className="fg-b-answer">
        <div className="fg-b-big">
          <span>{f.short}</span>
        </div>
        <div>
          <p className="fg-b-a">{task.a}</p>
          <p className="fg-b-sub">{task.sub}</p>
        </div>
      </div>
      <h3 className="fg-b-all">모든 층 보기</h3>
      <ul className="fg-b-table">
        {FLOORS.map((x) => (
          <li key={x.key} className={x.key === task.floor ? 'is-on' : ''}>
            <span className="fg-b-no">{x.label}</span>
            <span className="fg-b-rooms">{x.rooms.join(', ')}</span>
          </li>
        ))}
      </ul>
      <Extras />
    </section>
  )
}

/* ─────────── C 사진 층 카드 ─────────── */
const C = () => {
  const { theme } = useTheme()
  const outside = pairSrc(CHURCH_SEASON_PHOTO[getNaturalSeason(new Date())], theme)
  return (
    <section className="fg-c">
      <p className="fg-eyebrow">교회 층별 안내</p>
      <h2>층마다 한 장씩, 미리 둘러보세요</h2>
      <nav className="fg-c-index">
        {FLOORS.map((x) => (
          <a key={x.key} href={`#fg-c-${x.key}`} onClick={(e) => { e.preventDefault(); document.getElementById(`fg-c-${x.key}`)?.scrollIntoView({ block: 'start' }) }}>
            {x.short}
          </a>
        ))}
      </nav>
      <div className="fg-c-list">
        {FLOORS.map((x) => (
          <article key={x.key} id={`fg-c-${x.key}`} className="fg-c-card">
            {x.key === '1' ? (
              <img src={outside} alt="참빛교회 바깥 모습" className="fg-c-photo" />
            ) : (
              <div className="fg-c-photo is-slot">
                <span>{x.label} 사진</span>
                <small>{x.rooms[0]} 모습 한 장</small>
              </div>
            )}
            <div className="fg-c-text">
              <p className="fg-c-no">{x.label}</p>
              <h3>{x.title}</h3>
              <div className="fg-chips">
                {x.rooms.map((r, i) => (
                  <Chip key={r} strong={i === 0}>
                    {r}
                  </Chip>
                ))}
              </div>
              {x.note && <p className="fg-c-note">{x.note}</p>}
            </div>
          </article>
        ))}
      </div>
      <Extras />
    </section>
  )
}

/* ─────────── D 주일 아침 길 ─────────── */
const STEPS = [
  { floor: 'b2', time: '도착', title: '지하 2층에 주차해요', sub: '주차장 출입구로 들어와 지하 2층. 엘리베이터로 올라와요.' },
  { floor: '1', time: '들어서면', title: '1층 출입구 · 토브 카페', sub: '안내 위원이 맞아 드려요. 커피 한 잔은 토브 카페에서.' },
  { floor: '1', time: '아이와 함께라면', title: '1층 영유아부실 · 유치부실', sub: '같은 층이라 멀리 가지 않아도 돼요.' },
  { floor: '3', time: '예배', title: '3층 예배실', sub: '로비를 지나 예배실로. 처음 오셨다면 예배 후 새가족실에 들러 주세요.' },
  { floor: '6', time: '예배 후', title: '6층 식당에서 점심', sub: '새가족 교제실도 6층에 있어요. 함께 식사해요.' },
]

const D = () => {
  const [open, setOpen] = useState(false)
  return (
    <section className="fg-d">
      <p className="fg-eyebrow">교회 층별 안내</p>
      <h2>주일 아침, 이 길로 오세요</h2>
      <ol className="fg-d-path">
        {STEPS.map((s, i) => (
          <li key={i}>
            <span className="fg-d-badge">{byKey(s.floor).short}</span>
            <div>
              <p className="fg-d-time">{s.time}</p>
              <p className="fg-d-title">{s.title}</p>
              <p className="fg-d-sub">{s.sub}</p>
            </div>
          </li>
        ))}
      </ol>
      <button className="fg-d-more" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {open ? '모든 층 접기' : '그 밖의 층도 보기 (2층 · 5층 · 지하 1층)'}
      </button>
      {open && (
        <ul className="fg-b-table">
          {FLOORS.map((x) => (
            <li key={x.key}>
              <span className="fg-b-no">{x.label}</span>
              <span className="fg-b-rooms">{x.rooms.join(', ')}</span>
            </li>
          ))}
        </ul>
      )}
      <Extras />
    </section>
  )
}

/* ─────────── 2차: C 개선안 ─────────── */
const goFloor = (prefix: string, k: string) => document.getElementById(`${prefix}-${k}`)?.scrollIntoView({ block: 'start' })

const FloorIndex = ({ prefix }: { prefix: string }) => (
  <nav className="fg-c-index">
    {FLOORS.map((x) => (
      <a key={x.key} href={`#${prefix}-${x.key}`} className={photosOf(x.key).length ? 'has-photo' : ''} onClick={(e) => { e.preventDefault(); goFloor(prefix, x.key) }}>
        {x.short}
      </a>
    ))}
  </nav>
)

/** 큰 사진 + 작은 사진 줄. 사진 바꾸기는 움직임 없이 즉시(어르신 어지러움 배려). */
const Gallery = ({ photos, ratio = '16 / 10' }: { photos: Photo[]; ratio?: string }) => {
  const [i, setI] = useState(0)
  const p = photos[i]
  return (
    <div className="fg-gal">
      <figure className="fg-gal-main" style={{ aspectRatio: ratio }}>
        <img src={p.src} alt={p.cap} />
        <figcaption>
          {p.cap}
          <span>
            {i + 1} / {photos.length}
          </span>
        </figcaption>
      </figure>
      {photos.length > 1 && (
        <div className="fg-gal-thumbs">
          {photos.map((x, n) => (
            <button key={x.src} onClick={() => setI(n)} className={n === i ? 'is-on' : ''} aria-label={x.cap}>
              <img src={x.src} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const C1 = () => (
  <section className="fg-c">
    <p className="fg-eyebrow">교회 층별 안내</p>
    <h2>층마다 미리 둘러보세요</h2>
    <FloorIndex prefix="fg-c1" />
    <div className="fg-c1-list">
      {FLOORS.map((x) => {
        const ph = photosOf(x.key)
        if (!ph.length)
          return (
            <article key={x.key} id={`fg-c1-${x.key}`} className="fg-c1-row">
              <span className="fg-c1-no">{x.short}</span>
              <div>
                <p className="fg-c1-rooms">{x.rooms.join(' · ')}</p>
                <p className="fg-c1-soon">사진 준비 중</p>
              </div>
            </article>
          )
        return (
          <article key={x.key} id={`fg-c1-${x.key}`} className="fg-c1-card">
            <Gallery photos={ph} />
            <div className="fg-c1-text">
              <span className="fg-c1-no is-big">{x.short}</span>
              <p className="fg-c-no">{x.label}</p>
              <h3>{x.rooms[0]}</h3>
              <p className="fg-c-note">찬양 집회·연주회·세미나가 열리는 홀이에요. 홀 앞에는 앉아 기다릴 수 있는 쉼터가 있어요.</p>
              {x.restroom && <p className="fg-c1-rest">이 층 복도 끝에 화장실</p>}
            </div>
          </article>
        )
      })}
    </div>
    <Extras />
  </section>
)

const C2 = () => {
  const [sel, setSel] = useState('b1')
  const f = byKey(sel)
  const ph = photosOf(sel)
  return (
    <section className="fg-c">
      <p className="fg-eyebrow">교회 층별 안내</p>
      <h2>층을 고르면 사진으로 보여 드려요</h2>
      <div className="fg-c2">
        <ul className="fg-c2-rail">
          {FLOORS.map((x) => (
            <li key={x.key}>
              <button onClick={() => setSel(x.key)} className={x.key === sel ? 'is-on' : ''}>
                <b>{x.short}</b>
                <span>{x.rooms[0]}</span>
                {photosOf(x.key).length > 0 && <i aria-label="사진 있음" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="fg-c2-stage">
          {ph.length ? (
            <div className="fg-c2-swipe">
              {ph.map((p) => (
                <figure key={p.src}>
                  <img src={p.src} alt={p.cap} />
                  <figcaption>{p.cap}</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <div className="fg-c2-empty">
              <b>{f.short}</b>
              <span>사진 준비 중</span>
            </div>
          )}
          {ph.length > 1 && <p className="fg-c2-hint">옆으로 밀어서 {ph.length}장 보기</p>}
          <div className="fg-c2-info">
            <p className="fg-c-no">{f.label}</p>
            <h3>{f.rooms.join(' · ')}</h3>
            {f.note && <p className="fg-c-note">{f.note}</p>}
            {f.restroom && <p className="fg-c1-rest">이 층 복도 끝에 화장실</p>}
          </div>
        </div>
      </div>
      <Extras />
    </section>
  )
}

const WALK: Record<string, { n: string; title: string; photo: number }[]> = {
  b1: [
    { n: '엘리베이터에서 내리면', title: '홀 앞 쉼터가 보여요. 문 앞에서 잠시 쉬어 가세요.', photo: 1 },
    { n: '문을 열고 들어서면', title: '계단식 객석 너머로 무대가 보여요.', photo: 0 },
    { n: '무대에 서면', title: '찬양팀·연주자는 여기서 객석을 마주해요.', photo: 2 },
    { n: '조명이 켜지면', title: '집회와 연주회 때는 이렇게 바뀌어요.', photo: 3 },
  ],
}

const C3 = () => {
  const [sel, setSel] = useState('b1')
  const f = byKey(sel)
  const ph = photosOf(sel)
  const steps = WALK[sel]
  return (
    <section className="fg-c">
      <p className="fg-eyebrow">교회 층별 안내</p>
      <h2>걸어서 둘러보기</h2>
      <div className="fg-c3-floors">
        {FLOORS.map((x) => (
          <button key={x.key} onClick={() => setSel(x.key)} className={x.key === sel ? 'is-on' : ''}>
            {x.short}
          </button>
        ))}
      </div>
      <p className="fg-c3-where">
        <b>{f.label}</b> {f.rooms.join(' · ')}
      </p>
      {steps && ph.length ? (
        <ol className="fg-c3-steps">
          {steps.map((s, i) => (
            <li key={i}>
              <img src={ph[s.photo].src} alt={ph[s.photo].cap} />
              <div>
                <p className="fg-c3-n">
                  <span>{i + 1}</span>
                  {s.n}
                </p>
                <p className="fg-c3-t">{s.title}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="fg-c2-empty is-wide">
          <b>{f.short}</b>
          <span>이 층 둘러보기 사진은 준비 중이에요</span>
        </div>
      )}
      <Extras />
    </section>
  )
}

const C4 = () => {
  const [sel, setSel] = useState('b1')
  const f = byKey(sel)
  const ph = photosOf(sel)
  return (
    <section className="fg-c fg-c4">
      <div className="fg-c4-top">
        <p className="fg-eyebrow">교회 층별 안내</p>
        <div className="fg-c3-floors">
          {FLOORS.map((x) => (
            <button key={x.key} onClick={() => setSel(x.key)} className={x.key === sel ? 'is-on' : ''}>
              {x.short}
            </button>
          ))}
        </div>
      </div>
      {ph.length >= 3 ? (
        <>
          <div className="fg-c4-hero">
            <img src={ph[0].src} alt={ph[0].cap} />
            <div className="fg-c4-title">
              <span className="fg-c4-big">{f.short}</span>
              <div>
                <p>{f.label}</p>
                <h2>{f.rooms[0]}</h2>
              </div>
            </div>
          </div>
          <p className="fg-c4-lead">찬양 집회·연주회·세미나가 열리는 홀. 계단식 객석이라 어느 자리에서도 무대가 잘 보여요.</p>
          <div className="fg-c4-bento">
            {ph.slice(1, 4).map((p) => (
              <figure key={p.src}>
                <img src={p.src} alt={p.cap} />
                <figcaption>{p.cap}</figcaption>
              </figure>
            ))}
          </div>
        </>
      ) : (
        <div className="fg-c2-empty is-wide">
          <b>{f.short}</b>
          <span>{f.rooms.join(' · ')} — 사진 준비 중</span>
        </div>
      )}
      <Extras />
    </section>
  )
}

export default function FloorGuidePreview() {
  const [params, setParams] = useSearchParams()
  const { theme, toggleTheme } = useTheme()
  const ALL = [...VARIANTS, ...LEGACY_VARIANTS]
  const v = (ALL.find((x) => x.key === params.get('v')) ?? VARIANTS[0]).key
  const frame = params.get('frame') === '1'
  const page =
    v === 'c1' ? <C1 /> : v === 'c2' ? <C2 /> : v === 'c3' ? <C3 /> : v === 'c4' ? <C4 /> : v === 'a' ? <A /> : v === 'b' ? <B /> : v === 'c' ? <C /> : <D />

  if (frame) return <div className="fg-frame">{page}</div>

  const pill = (on: boolean) =>
    `text-[13px] px-3.5 py-1.5 rounded-full border ${
      on ? 'bg-[var(--brand)] text-white border-transparent font-bold' : 'text-gray-600 dark:text-white/70 border-gray-200 dark:border-white/[0.1]'
    }`

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark pb-20">
      <div className="mx-auto max-w-[1200px] px-5 pt-6">
        <h1 className="text-[18px] font-bold text-ink-strong">새 화면 '교회 층별 안내' — 2차 시안 (C 사진형 개선 · B1 오르겔 홀 샘플)</h1>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {VARIANTS.map((x) => (
            <button key={x.key} onClick={() => setParams({ v: x.key }, { replace: true })} className={pill(x.key === v)}>
              {x.label}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 opacity-70">
          <span className="mr-1 text-[12px] text-gray-500">1차</span>
          {LEGACY_VARIANTS.map((x) => (
            <button key={x.key} onClick={() => setParams({ v: x.key }, { replace: true })} className={pill(x.key === v)}>
              {x.label}
            </button>
          ))}
          <button onClick={toggleTheme} className="ml-2 text-[13px] underline text-gray-500 dark:text-white/55">
            {theme === 'dark' ? '라이트로' : '다크로'}
          </button>
        </div>
        <p className="mt-2 text-[14px] leading-[1.6] text-gray-500 dark:text-white/60 break-keep">{ALL.find((x) => x.key === v)?.note}</p>
      </div>
      <div className="mx-auto mt-5 max-w-[1100px] px-5">{page}</div>
      <figure className="mx-auto mt-12 max-w-[1100px] px-5">
        <figcaption className="mb-2 text-[12px] text-gray-400">모바일 (390)</figcaption>
        <iframe key={`${v}-${theme}`} title="모바일" src={`${window.location.pathname}#/dev/floor-guide?v=${v}&frame=1`} className="fg-phone" />
      </figure>
    </div>
  )
}
