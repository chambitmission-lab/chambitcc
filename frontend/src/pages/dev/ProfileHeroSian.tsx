/**
 * /dev/profile-hero — /profile 맨 위 칭호 히어로(ProfileHeader) 정돈 시안(2026-12-07).
 * 바꾸는 범위는 히어로 안쪽뿐 — 아래 '나의 등불'·'내 기록' 카드는 이음새 확인용 자리표시.
 * 문제: ① 프로필인데 사람이 맨 아래 작은 줄 ② 트로피 삽화+트로피 훈장, No.001+오직 나만+49명 중 1명 중복
 *       ③ 희소성 막대가 진행률 0%로 읽힘 ④ 가운데 6단 ⑤ 아바타 줄에 버튼 4개 ⑥ 서체 3~4종
 * ?v=all(기본) · now(지금) · a(덜어내기) · b(명패) · c(흰 카드)   &device=mobile
 * 라이트·다크는 앱의 주간/야간 모드 단추(좌측 레일 아래)로 바꿔 본다.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { TitleStatus } from '../../api/titles'
import { titleKeys } from '../../hooks/useTitles'
import { TitleGlyph } from '../../components/titles/TitleGlyph'
import { GLOW_LEVELS } from '../../types/achievement'
import { ensureFontFamily } from '../../utils/deferredFonts'
import ProfileHeader from '../Profile/components/ProfileHeader'
import './profileHeroSian.css'

void ensureFontFamily('gaegu')

const ART = '/images/title-bg/bible_conqueror.webp'
const AVATAR = '/images/title-bg/returned_prodigal.webp'
const S = {
  name: '돌아온탕자',
  key: 'bible_conqueror',
  title: '성경 통독의 전설',
  tier: 'LEGENDARY',
  date: '2026.10.31',
  members: 49,
}

const SAMPLE_TITLE = {
  key: S.key,
  name: S.title,
  icon: '🏆',
  category: 'pattern',
  category_label: '읽기 패턴',
  tier: 'legendary',
  description: '창세기 1장부터 요한계시록 마지막 장까지, 66권 전권 완독! 당신의 이름이 전설로 새겨졌습니다.',
  hint: '',
  hidden: false,
  earned: true,
  earned_at: '2026-10-31T00:00:00',
  equipped: true,
  progress: null,
  rarity: { holder_count: 1, holder_rank: 1, member_count: S.members },
} as unknown as TitleStatus

/** 아바타 — 누르면 사진·이름 메뉴 하나로(✕·카메라·연필 세 버튼을 대신한다) */
const AvatarMenu = ({ size, className = '' }: { size: number; className?: string }) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  return (
    <div ref={ref} className={`phs-av ${className}`} style={{ width: size, height: size }}>
      <button type="button" className="phs-av__btn" onClick={() => setOpen((o) => !o)} aria-label="프로필 사진·이름 바꾸기">
        <img src={AVATAR} alt="" />
      </button>
      <span className="phs-av__cam material-icons-round" aria-hidden>photo_camera</span>
      {open && (
        <div className="phs-av__menu" role="menu">
          <button type="button" role="menuitem"><span className="material-icons-round" aria-hidden>photo_camera</span>사진 바꾸기</button>
          <button type="button" role="menuitem"><span className="material-icons-round" aria-hidden>edit</span>닉네임 바꾸기</button>
          <button type="button" role="menuitem" className="is-quiet"><span className="material-icons-round" aria-hidden>delete_outline</span>사진 지우기</button>
        </div>
      )}
    </div>
  )
}

/* ── A. 덜어내기 — 지금의 밤 무대는 그대로, 겹친 것만 걷어낸다 ── */
const SianA = () => (
  <section className="sa">
    <div className="sa-cover"><img src={ART} alt="" draggable={false} /></div>
    <div className="sa-body">
      <p className="sa-eyebrow">{S.tier} · {S.date}</p>
      <h2 className="sa-title">{S.title}</h2>
      <p className="sa-rare"><b>성도 {S.members}명 중 혼자</b> 가진 칭호</p>
      <div className="sa-owner">
        <AvatarMenu size={52} />
        <div className="sa-owner__name">{S.name}</div>
        <button type="button" className="phs-ghost">칭호 바꾸기 ›</button>
      </div>
    </div>
  </section>
)

/* ── B. 명패 — 사람 먼저. 그림 아랫단에 이름표를 얹고 칭호는 이름 아래 한 줄 ── */
const SianB = () => (
  <section className="sb">
    <img className="sb-art" src={ART} alt="" draggable={false} />
    <div className="sb-plate">
      <AvatarMenu size={76} className="sb-av" />
      <div className="sb-who">
        <div className="sb-name">{S.name}</div>
        <button type="button" className="sb-title">
          <TitleGlyph titleKey={S.key} fallback="🏆" className="sb-title__glyph" />
          <span>{S.title}</span>
        </button>
        <p className="sb-meta">성도 {S.members}명 중 혼자 가진 칭호 · {S.date}</p>
      </div>
      <button type="button" className="phs-ghost sb-change">칭호 바꾸기 ›</button>
    </div>
  </section>
)

/* ── C. 흰 카드 — 아래 '나의 등불'과 같은 카드 문법. 그림은 카드 머리 띠로 ── */
const SianC = () => (
  <div className="sc-wrap">
    <section className="sc">
      <div className="sc-banner">
        <img src={ART} alt="" draggable={false} />
        <span className="sc-banner__stamp">{S.date} 수훈</span>
      </div>
      <div className="sc-body">
        <AvatarMenu size={88} className="sc-av" />
        <div className="sc-row">
          <div className="sc-who">
            <div className="sc-name">{S.name}</div>
            <div className="sc-title">
              <span className="sc-medal" aria-hidden><TitleGlyph titleKey={S.key} fallback="🏆" /></span>
              <b>{S.title}</b>
              <i>{S.tier}</i>
            </div>
            <p className="sc-meta">성도 {S.members}명 중 혼자 가진 칭호</p>
          </div>
          <button type="button" className="sc-change">칭호 바꾸기</button>
        </div>
      </div>
    </section>
  </div>
)

const Now = () => {
  const qc = useQueryClient()
  if (!qc.getQueryData(titleKeys.equipped())) qc.setQueryData(titleKeys.equipped(), SAMPLE_TITLE)
  return <ProfileHeader username="prodigal" fullName={S.name} avatarUrl={AVATAR} glowLevel={GLOW_LEVELS[5]} />
}

/** 히어로 아래 실제 카드 자리 — 이음새(어두운 무대 → 흰 카드)를 같이 보려고 */
const BelowStub = () => (
  <div className="phs-below">
    <div className="phs-card">
      <small>나의 등불</small>
      <strong>구원의 별까지 왔어요.<br /><em>다음 단계까지 14%</em></strong>
    </div>
    <div className="phs-card">
      <small>내 기록</small>
      <div className="phs-card__row"><span>총 기도</span><b>222번</b></div>
      <div className="phs-card__row"><span>이번 주 기도</span><b>0번</b></div>
    </div>
  </div>
)

const VARIANTS: { id: string; label: string; note: string; node: () => ReactNode }[] = [
  { id: 'now', label: '지금', note: '비교용 — 현재 화면', node: () => <Now /> },
  {
    id: 'a', label: 'A · 덜어내기',
    note: '밤 무대·손글씨 칭호는 그대로. 훈장·희소성 막대·설명·상자 테두리만 걷어내고 한 문장으로. 변화가 가장 작은 안.',
    node: () => <SianA />,
  },
  {
    id: 'b', label: 'B · 명패',
    note: '사람 먼저. 그림은 통째로 살리고 아랫단에 사진·이름을 크게, 칭호는 이름 아래 한 줄. 히어로 높이가 절반.',
    node: () => <SianB />,
  },
  {
    id: 'c', label: 'C · 흰 카드',
    note: '아래 카드들과 같은 흰 카드. 그림은 머리 띠, 칭호는 작은 훈장 한 줄. 가장 차분하고 토스 미니멀과 이어짐.',
    node: () => <SianC />,
  },
]

const ProfileHeroSian = () => {
  const [params, setParams] = useSearchParams()
  const v = params.get('v') || 'all'
  const mobile = params.get('device') === 'mobile'

  const set = (k: string, val: string | null) => {
    const next = new URLSearchParams(params)
    if (val === null) next.delete(k)
    else next.set(k, val)
    setParams(next, { replace: true })
  }
  const shown = v === 'all' ? VARIANTS : VARIANTS.filter((x) => x.id === v)

  return (
    <div className="phs-page">
      <div className="phs-bar">
        {[{ id: 'all', label: '전체' }, ...VARIANTS].map((x) => (
          <button key={x.id} type="button" className={v === x.id ? 'is-on' : ''} onClick={() => set('v', x.id)}>{x.label}</button>
        ))}
        <span className="phs-bar__gap" />
        <button type="button" className={mobile ? 'is-on' : ''} onClick={() => set('device', mobile ? null : 'mobile')}>모바일 폭</button>      </div>

      {shown.map((x) => (
        <div key={x.id} className="phs-block">
          <div className="phs-label"><b>{x.label}</b><span>{x.note}</span></div>
          <div className={`phs-frame ${mobile ? 'phs-frame--m' : ''}`}>
            {x.node()}
            <BelowStub />
          </div>
        </div>
      ))}
    </div>
  )
}

export default ProfileHeroSian
