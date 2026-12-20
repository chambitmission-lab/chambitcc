import { useState } from 'react'
import { GLOW_LEVELS } from '../../types/achievement'
import { createPortal } from 'react-dom'
import photoMorning from '../../assets/hero/morning.webp'
import photoAfternoon from '../../assets/hero/afternoon.webp'
import photoEvening from '../../assets/hero/evening.webp'
import photoSpring from '../../assets/hero/spring-morning.webp'
import photoAutumn from '../../assets/hero/autumn-afternoon.webp'
import photoWinter from '../../assets/hero/winter-morning.webp'
import './glowMarkPreview.css'

/**
 * /#/dev/glow-mark — 레벨을 "숫자 없이 빛만" 남에게 보여 주는 시안.
 * ?v=a 후광 | b 등불 점 | c 빛 테두리 (기본 a). 위 탭으로도 바꿀 수 있다.
 * 기도 피드 작성자 줄 · 기도 상세 댓글 · 모임 멤버 목록 세 자리에 같은 표시를 얹어 본다.
 * 익명 기도·익명 댓글에는 아무것도 붙이지 않는다(빛 색으로 누군지 짐작되면 안 됨).
 */

type Variant = 'a' | 'b' | 'c'

const VARIANTS: { id: Variant; label: string; desc: string }[] = [
  { id: 'a', label: 'A 후광', desc: '움직임 없이 고정된 후광. 사진 가장자리 광륜 + 바깥으로 번지는 빛이 레벨이 오를수록 넓고 진해진다.' },
  { id: 'b', label: 'B 등불 점', desc: '이름 옆에 작은 빛 점 하나. Lv.0 은 없음, Lv.7+ 은 천천히 반짝인다.' },
  { id: 'c', label: 'C 빛 테두리', desc: '사진 가장자리에 아주 얇은 빛 선. Lv.7+ 은 빛이 천천히 한 바퀴 돈다.' },
]

// 레벨 색 — GLOW_LEVELS.glowColor 그대로. Lv.6(흰빛)은 라이트에서 안 보여 CSS 변수로 받는다
const levelColor = (lv: number) => (lv === 6 ? 'var(--gm-white)' : GLOW_LEVELS[lv]?.glowColor ?? 'transparent')

interface Person { name: string; lv: number | null; hue: number; photo?: string }

// 표본 프로필 사진 — 실제 사람 사진 대신 앱 히어로 풍경을 돌려 쓴다
const PHOTOS: Record<string, string> = {
  김은혜: photoMorning, 이믿음: photoAfternoon, 정사랑: photoEvening,
  박소망: photoSpring, 최온유: photoAutumn, 오화평: photoWinter,
}

const FEED: (Person & { group: string; time: string; body: string })[] = [
  { name: '김은혜', lv: 9, hue: 210, group: '청년 2부', time: '12분 전', body: '이번 주 면접이 있어요. 떨리지만 맡기고 담대하게 갈 수 있도록 기도 부탁드려요.' },
  { name: '익명', lv: null, hue: 0, group: '', time: '40분 전', body: '가족 관계가 회복되도록 기도해 주세요. 말하기 어려운 상황이라 익명으로 올려요.' },
  { name: '박소망', lv: 2, hue: 150, group: '새가족', time: '1시간 전', body: '교회 나온 지 한 달 됐어요. 말씀이 아직 어렵지만 꾸준히 읽어 보려고 합니다.' },
  { name: '이믿음', lv: 6, hue: 30, group: '찬양팀', time: '3시간 전', body: '어머니 수술이 잘 끝났어요. 함께 기도해 주신 분들 정말 감사합니다.' },
]

const REPLIES: (Person & { text: string })[] = [
  { name: '정사랑', lv: 7, hue: 330, text: '은혜님 면접 위해 오늘 밤 함께 기도할게요 🙏' },
  { name: '최온유', lv: 4, hue: 260, text: '담대함 주시길! 끝나고 꼭 소식 들려주세요.' },
  { name: '익명', lv: null, hue: 0, text: '저도 같은 상황이라 마음이 가네요. 기도합니다.' },
  { name: '한기쁨', lv: 0, hue: 190, text: '아멘! 응원해요.' },
]

const MEMBERS: Person[] = [
  { name: '김은혜', lv: 9, hue: 210 },
  { name: '정사랑', lv: 7, hue: 330 },
  { name: '이믿음', lv: 6, hue: 30 },
  { name: '최온유', lv: 4, hue: 260 },
  { name: '박소망', lv: 2, hue: 150 },
  { name: '한기쁨', lv: 0, hue: 190 },
  { name: '오화평', lv: 10, hue: 100 },
]

function Avatar({ p, v, size = 36, onTap }: { p: Person; v: Variant; size?: number; onTap?: () => void }) {
  if (p.lv === null) {
    return (
      <span className="gm-anon" style={{ width: size, height: size }}>
        <span className="material-icons-outlined" style={{ fontSize: size * 0.5 }}>person</span>
      </span>
    )
  }
  const lv = p.lv
  const style = {
    '--gm-c': levelColor(lv),
    '--gm-k': String(lv / 10),
    width: size,
    height: size,
  } as React.CSSProperties
  return (
    <button
      type="button"
      className={`gm-av gm-av--${v}${lv >= 7 ? ' is-high' : ''}${lv === 0 ? ' is-zero' : ''}`}
      style={style}
      onClick={onTap}
      aria-label={`${p.name} 빛 보기`}
    >
      {PHOTOS[p.name] ? (
        <img className="gm-av__face" src={PHOTOS[p.name]} alt="" draggable={false} />
      ) : (
        <span className="gm-av__face" style={{ background: `hsl(${p.hue} 45% 62%)`, fontSize: size * 0.38 }}>
          {p.name.slice(-2)}
        </span>
      )}
    </button>
  )
}

function Dot({ p, v, onTap }: { p: Person; v: Variant; onTap?: () => void }) {
  if (v !== 'b' || p.lv === null || p.lv === 0) return null
  return (
    <button
      type="button"
      className={`gm-dot${p.lv >= 7 ? ' is-high' : ''}`}
      style={{ '--gm-c': levelColor(p.lv), '--gm-k': String(p.lv / 10) } as React.CSSProperties}
      onClick={onTap}
      aria-label={`${p.name} 빛 보기`}
    />
  )
}

function Popover({ p, onClose }: { p: Person; onClose: () => void }) {
  if (p.lv === null) return null
  const level = GLOW_LEVELS[p.lv]
  return (
    <div className="gm-pop-dim" onClick={onClose}>
      <div className="gm-pop" onClick={(e) => e.stopPropagation()}>
        <span className="gm-pop__lamp" style={{ '--gm-c': levelColor(p.lv) } as React.CSSProperties} />
        <div className="gm-pop__name">{p.name}님의 빛</div>
        <div className="gm-pop__title">{level.name}</div>
        <p className="gm-pop__line">말씀·기도·나눔으로 꾸준히 걸어온 만큼 밝아져요</p>
        <button type="button" className="gm-pop__close" onClick={onClose}>닫기</button>
      </div>
    </div>
  )
}

/** 프로필 사진 확대 — 실제 AvatarZoomModal(검은 80% 배경·340px 원)과 같은 틀에 후광만 얹었다.
 *  아래 칩으로 같은 사진의 레벨만 바꿔 비교한다 */
function Zoom({ p, onClose }: { p: Person; onClose: () => void }) {
  const [lv, setLv] = useState(p.lv ?? 0)
  const level = GLOW_LEVELS[lv]
  const photo = PHOTOS[p.name]
  return createPortal(
    <div className="gmz-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <figure className="gmz-figure" onClick={(e) => e.stopPropagation()}>
        <div
          className={`gmz-halo${lv === 0 ? ' is-zero' : ''}`}
          style={{ '--gm-c': levelColor(lv), '--gm-k': String(lv / 10) } as React.CSSProperties}
        >
          {photo ? (
            <img className="gmz-photo" src={photo} alt="" draggable={false} />
          ) : (
            <span className="gmz-photo gmz-photo--initial" style={{ background: `hsl(${p.hue} 45% 62%)` }}>
              {p.name.slice(-2)}
            </span>
          )}
          <span className="gmz-rim" />
        </div>
        <figcaption className="gmz-cap">
          <span className="gmz-name">{p.name}</span>
          {lv > 0 && (
            <span className="gmz-lamp" style={{ '--gm-c': levelColor(lv) } as React.CSSProperties}>
              <i />{level.name}
            </span>
          )}
        </figcaption>
      </figure>
      <div className="gmz-chips" onClick={(e) => e.stopPropagation()}>
        <span className="gmz-chips__label">시안용 — 레벨 바꿔 보기</span>
        <div className="gmz-chips__row">
          {GLOW_LEVELS.map((l) => (
            <button key={l.level} type="button" className={l.level === lv ? 'is-on' : ''}
              style={{ '--gm-c': levelColor(l.level) } as React.CSSProperties}
              onClick={() => setLv(l.level)}>
              {l.level}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default function GlowMarkPreview() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const [v, setV] = useState<Variant>((['a', 'b', 'c'].includes(q.get('v') ?? '') ? q.get('v') : 'a') as Variant)
  const [tapped, setTapped] = useState<Person | null>(null)
  const cur = VARIANTS.find((x) => x.id === v)!

  return (
    <div className="gm-root">
      <div className="gm-wrap">
        <header className="gm-head">
          <h1>레벨 빛 표시 시안</h1>
          <p>숫자·레벨 이름은 남에게 보이지 않고, 빛의 색과 세기만 보여요. 빛을 누르면 그 사람의 등불 이름이 나와요.</p>
          <p><b>A 후광</b>에서 사진을 누르면 프로필 사진 확대 화면에 후광이 함께 떠요(김은혜 Lv.9 추천).</p>
          <div className="gm-tabs" role="tablist">
            {VARIANTS.map((x) => (
              <button key={x.id} type="button" role="tab" aria-selected={v === x.id}
                className={v === x.id ? 'is-on' : ''} onClick={() => setV(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
          <p className="gm-desc">{cur.desc}</p>
        </header>

        <section>
          <div className="gm-label">① 홈 기도 피드 — 작성자 줄</div>
          <div className="gm-feed">
            {FEED.map((p, i) => (
              <article key={i} className="feed-card gm-card">
                <div className="gm-row">
                  <Avatar p={p} v={v} onTap={() => setTapped(p)} />
                  <div className="gm-meta">
                    <span className="gm-name">{p.lv === null ? '익명' : p.name}</span>
                    <Dot p={p} v={v} onTap={() => setTapped(p)} />
                    <span className="gm-time">{p.time}</span>
                    {p.group && <span className="gm-group">{p.group}</span>}
                  </div>
                </div>
                <p className="gm-body">{p.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section>
          <div className="gm-label">② 기도 상세 — 함께 기도한 댓글</div>
          <div className="feed-card gm-card gm-replies">
            {REPLIES.map((p, i) => (
              <div key={i} className="gm-reply">
                <Avatar p={p} v={v} size={30} onTap={() => setTapped(p)} />
                <div>
                  <div className="gm-meta">
                    <span className="gm-name gm-name--sm">{p.lv === null ? '익명' : p.name}</span>
                    <Dot p={p} v={v} onTap={() => setTapped(p)} />
                  </div>
                  <p className="gm-reply__text">{p.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="gm-label">③ 모임(/groups) — 멤버 목록</div>
          <div className="feed-card gm-card gm-members">
            {MEMBERS.map((p, i) => (
              <div key={i} className="gm-member">
                <Avatar p={p} v={v} size={44} onTap={() => setTapped(p)} />
                <div className="gm-meta gm-meta--center">
                  <span className="gm-name gm-name--sm">{p.name.slice(1)}</span>
                  <Dot p={p} v={v} onTap={() => setTapped(p)} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="gm-label">참고 — 레벨별 빛 (Lv.0 → Lv.10, 본인 프로필에서만 숫자가 보임)</div>
          <div className="feed-card gm-card gm-ladder">
            {GLOW_LEVELS.map((l) => {
              const p = { name: l.name, lv: l.level, hue: 220 }
              return (
                <div key={l.level} className="gm-step">
                  <Avatar p={p} v={v} size={34} onTap={() => setTapped(p)} />
                  <Dot p={p} v={v} />
                  <span className="gm-step__lv">{l.level}</span>
                </div>
              )
            })}
          </div>
        </section>
      </div>
      {tapped && (v === 'a' && tapped.lv !== null
        ? <Zoom p={tapped} onClose={() => setTapped(null)} />
        : <Popover p={tapped} onClose={() => setTapped(null)} />)}
    </div>
  )
}
