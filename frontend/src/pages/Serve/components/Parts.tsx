// 함께 쓰는 조각 — 찾은 글자·이름·맡은 분 한 줄·교구 표·선교회 비전·캠페인 입구·고른 분의 자리
import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, LockSimple, X } from '../../../components/icons/phosphor'
import type { OrgUnit, StaffEntry } from '../../../types/organization'
import { useServeCtx } from '../serveContext'
import { SECTIONS, sectionTint } from '../serveMeta'
import { matchIndex, matchRows, parishCell, parishRoles, parishRows, parishTitle, parseNames, placeAnchor, placeLabel, visibleStaff } from '../serveModel'

/** 찾은 글자만 브랜드 색으로 — 줄 바탕은 칠하지 않는다 */
export const Mark = ({ text }: { text: string }) => {
  const { q } = useServeCtx()
  const t = q.trim()
  const i = matchIndex(text, t)
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark className="sv-mark">{text.slice(i, i + t.length)}</mark>
      {text.slice(i + t.length)}
    </>
  )
}

/** 이름들 — 사람은 눌러서 그분의 모든 자리를 켜고, 모임 이름은 글로 */
export const Names = ({ raw }: { raw: string | null | undefined }) => {
  const { who, pick } = useServeCtx()
  return (
    <>
      {parseNames(raw).map((p, i) =>
        p.kind === 'text' ? (
          <span key={i} className="sv-tx">
            <Mark text={p.text} />{' '}
          </span>
        ) : (
          <Fragment key={i}>
            <button type="button" className="sv-nm" aria-pressed={who === p.name} onClick={() => pick(who === p.name ? null : p.name)}>
              {p.prefix && <small>{p.prefix} </small>}
              <Mark text={p.name} />
              {p.title && <i>{p.title}</i>}
            </button>{' '}
          </Fragment>
        ),
      )}
    </>
  )
}

/** 맡은 분들 — '부장 양순옥 · 담당 김영숙 전도사'. lines 면 맡은 일마다 줄을 바꾼다 */
export const StaffInline = ({ staff, lines }: { staff: StaffEntry[]; lines?: boolean }) => (
  <>
    {visibleStaff(staff).map((s, i) => (
      <span key={i} className={lines ? 'block' : undefined}>
        {!lines && i > 0 && <span className="sv-sep">·</span>}
        {s.role && <em className="sv-role">{s.role}</em>}
        <Names raw={s.names} />
      </span>
    ))}
  </>
)

/** 부서 한 줄의 오른쪽 — 맡은 분 + 덧붙임 */
export const DeptValue = ({ dept }: { dept: OrgUnit }) => (
  <>
    <StaffInline staff={dept.staff} />
    {dept.note && <span className="sv-tx">{dept.note}</span>}
  </>
)

export const LockLogin = () => (
  <Link to="/login" className="sv-lock">
    <LockSimple size={15} weight="bold" />
    로그인하면 팀원 명단도 보여요
  </Link>
)

// ── 교구 표 — 세 교구를 나란히 ────────────────────────────────────────

export const ParishMatrix = ({ pc }: { pc?: boolean }) => {
  const { model, q } = useServeCtx()
  const ps = model.parishes
  const m = ps.length > 0 ? matchRows(parishTitle(model), parishRows(model), q) : null
  if (!m) return null
  const notes = ps.filter((p) => p.note)
  return (
    <>
      <table className={`sv-mx ${pc ? 'sv-mx--pc' : ''}`}>
        <thead>
          <tr>
            <td />
            {ps.map((p) => (
              <th key={p.id} scope="col">
                <Mark text={p.name} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {parishRoles(ps).map((role, i) => (
            <tr key={role} className={m[i] ? undefined : 'sv-dim'}>
              <th scope="row">{role}</th>
              {ps.map((p) => (
                <td key={p.id}>
                  <Names raw={parishCell(p, role)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {notes.map((p) => (
        <p key={p.id} className="sv-note">
          {p.name} · {p.note}
        </p>
      ))}
    </>
  )
}

// ── 참빛선교회 비전 ───────────────────────────────────────────────────

const MISSION_VISION: [string, string][] = [
  [
    "'선교의 동력'을 일으키는 비전이 되고자 합니다",
    '선교는 선택된 소수의 사람들이 하는 것이 아니라, 부름 받은 교회 공동체 전체가 하는 것입니다. 어린아이부터 장년에 이르기까지, 목사나 선교사만이 아니라 우리 모두가 해야만 하고 할 수 있는 것입니다. 모두가 참여할 수 있는 참빛선교회가 되었으면 합니다.',
  ],
  ['소통과 공유에 힘쓰는 선교회가 되고자 합니다', '선교회는 특정인들의 모임이 아니라, 참빛교회 공동체를 이루는 지체들과 선교를 소통하고 공유해야 할 것입니다.'],
  [
    '소속감을 가지고 동역하고자 합니다',
    "무엇보다 선교를 위한 중보기도의 동역이 필요합니다. 교회의 연합을 깨뜨리기 위해 사탄은 '의심과 분리, 방관 혹은 대안 없는 비판'도 사용할 것입니다. 담임목사님과 참빛선교회 임원, 부장, 팀장, 팀원들을 위해 계속 중보기도해 주시고, 애정 어린 격려와 참여로 함께 참빛선교회의 미래를 만들어 가 주시기를 부탁드립니다.",
  ],
]

/** 세 가지 제목만 먼저, 본문은 펼쳐 읽기 */
export const MissionVision = () => {
  const [open, setOpen] = useState(false)
  return (
    <div className="sv-vision">
      <b>참빛선교회가 꿈꾸는 세 가지</b>
      <ol>
        {MISSION_VISION.map(([title, body]) => (
          <li key={title}>
            {title}
            {open && <p>{body}</p>}
          </li>
        ))}
      </ol>
      <div className="sv-vision-links">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? '접기' : '전문 읽기'}
        </button>
        <Link to="/mission">
          선교사 보기 <ArrowRight size={14} weight="bold" />
        </Link>
      </div>
    </div>
  )
}

// ── 제자리 캠페인 입구 — 명단이 아니라 글이라 읽기 화면을 따로 둔다 ───

const CAMPAIGN_COLORS = ['#e8582f', '#2f9ee8', '#4fae3c', '#d39a0c']

export const CampaignEntry = () => (
  <Link to="/serve?tab=campaign" id="sv-campaign" className="sv-camp">
    <span className="sv-camp-four" aria-hidden>
      {CAMPAIGN_COLORS.map((c) => (
        <i key={c} style={{ background: c }} />
      ))}
    </span>
    <span className="sv-camp-text">
      <b>제자리(RE:) 캠페인</b>
      <span>2022 회복 캠페인 · 담임목사 편지와 네 가지 회복</span>
    </span>
    <span className="sv-camp-go">
      읽기 <ArrowRight size={15} weight="bold" />
    </span>
  </Link>
)

// ── 고른 분이 섬기는 모든 자리 ────────────────────────────────────────

/** bar = 모바일(붙은 칩 줄 아래 띠), card = PC(왼쪽 목차 위) */
export const PersonTrace = ({ variant }: { variant: 'bar' | 'card' }) => {
  const { model, who, pick, jump } = useServeCtx()
  const person = who ? model.people.get(who) : undefined
  if (!person) return null
  return (
    <div className={`sv-trace sv-trace--${variant}`} role="status">
      <p>
        <b>
          {person.name}
          {person.title && <span> {person.title}</span>}
        </b>
        <span>{person.places.length}곳에서 섬겨요</span>
        <button type="button" onClick={() => pick(null)} aria-label="닫기" className="sv-trace-x">
          <X size={15} weight="bold" />
        </button>
      </p>
      <ul>
        {person.places.map((p, i) => (
          <li key={i}>
            <button type="button" onClick={() => jump(placeAnchor(p))} style={sectionTint(p.section)} title={`${SECTIONS[p.section].label}로 가기`}>
              {placeLabel(p)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
