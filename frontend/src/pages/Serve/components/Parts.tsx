// 사역과 섬김 — 탭 + 타일 (2026-12-04 6차 개편, 시안 A)
//   위원회 = 흰 카드(선화 아이콘 · 담당은 작은 회색), 부서 = 회색 타일(부서 굵게 · 맡은 분 아래).
//   선교회 = 청록 히어로(비전) + 임원 가로 넘김 + 선교부 타일. 교구 = 교구별 카드, 장로·권사는 이름 알약.
//   찾는 중이면 맞는 카드·타일만 남기고, 찾은 글자만 브랜드 색.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, LockSimple } from '../../../components/icons/phosphor'
import type { OrgUnit, StaffEntry } from '../../../types/organization'
import { useServeCtx } from '../serveContext'
import { sectionTint } from '../serveMeta'
import {
  committeeRows,
  committeeTitle,
  has,
  isLocked,
  matchIndex,
  matchRows,
  missionLeads,
  missionRows,
  parishCell,
  parishRoles,
  parishRows,
  parishTitle,
  parseNames,
  plainNames,
  splitRoster,
  visibleStaff,
  type Committee,
} from '../serveModel'
import { ServeIcon, committeeIcon } from './ServeIcons'

/** 찾은 글자만 브랜드 색으로 */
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

/** 맡은 분들 — '부장 양순옥 · 담당 김영숙 전도사' */
const StaffLine = ({ staff }: { staff: StaffEntry[] }) => (
  <>
    {visibleStaff(staff).map((s, i) => (
      <span key={i}>
        {i > 0 && <span className="sv-sep">·</span>}
        {s.role && <em className="sv-role">{s.role}</em>}
        <Mark text={plainNames(s.names)} />
      </span>
    ))}
  </>
)

const DeptTile = ({ dept }: { dept: OrgUnit }) => {
  const { q } = useServeCtx()
  const [open, setOpen] = useState(false)
  const { lead, roster } = splitRoster(dept.staff)
  // 명단 속 이름으로 찾았으면 그 이름이 보이게 펼쳐 둔다
  const found = roster.some((s) => has(plainNames(s.names), q))
  const wide = roster.length > 0 && (open || found)
  return (
    <div className={wide ? 'sv-tile sv-tile--wide' : 'sv-tile'}>
      <b>
        <Mark text={dept.name} />
      </b>
      <span>
        <StaffLine staff={lead} />
        {dept.note && (
          <small>
            <Mark text={dept.note} />
          </small>
        )}
        {lead.length === 0 && !dept.note && <span className="sv-none">–</span>}
      </span>
      {wide && (
        <dl className="sv-roster">
          {roster.map((s, i) => (
            <div key={i}>
              <dt>{s.role}</dt>
              <dd>
                <Mark text={plainNames(s.names)} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {roster.length > 0 && !found && (
        <button type="button" className="sv-roster-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? '명단 접기' : '명단 보기'}
        </button>
      )}
    </div>
  )
}

const LockLogin = () => (
  <Link to="/login" className="sv-lock">
    <LockSimple size={15} weight="bold" />
    로그인하면 팀원 명단도 보여요
  </Link>
)

// ── 봉사 부서 ─────────────────────────────────────────────────────────

const CommitteeCard = ({ c, on }: { c: Committee; on: boolean[] }) => {
  const { model, q } = useServeCtx()
  const locked = !model.membersVisible && !q.trim() && c.depts.some((d) => d.staff.some(isLocked))
  let i = 0
  return (
    <article id={`sv-c${c.unit.id}`} className="sv-card" style={sectionTint('service')}>
      <header className="sv-card-h">
        <ServeIcon name={committeeIcon(c.unit.name)} />
        <div className="min-w-0">
          <h3>
            <Mark text={c.unit.name} />
          </h3>
          {visibleStaff(c.unit.staff).length > 0 && (
            <p>
              <StaffLine staff={c.unit.staff} />
            </p>
          )}
        </div>
        <span className="sv-cnt">{c.depts.length}개 부서</span>
      </header>
      {c.groups.map((g, gi) => {
        const depts = g.depts.filter(() => on[i++])
        if (depts.length === 0) return null
        return (
          <div key={gi}>
            {g.name && (
              <p className="sv-lab sv-lab--c">
                <Mark text={g.name} />
                {visibleStaff(g.staff).length > 0 && (
                  <span className="sv-lab-staff">
                    {' · '}
                    <StaffLine staff={g.staff} />
                  </span>
                )}
              </p>
            )}
            <div className="sv-tiles">
              {depts.map((d) => (
                <DeptTile key={d.id} dept={d} />
              ))}
            </div>
          </div>
        )
      })}
      {locked && <LockLogin />}
    </article>
  )
}

/** 찾는 말에 맞는 위원회(와 그 안의 맞는 부서) */
const useCommitteeMatches = () => {
  const { model, q } = useServeCtx()
  return model.committees.flatMap((c) => {
    const on = matchRows(committeeTitle(c), committeeRows(c), q)
    return on ? [{ c, on }] : []
  })
}

export const ServiceView = ({ shortcuts }: { shortcuts?: boolean }) => {
  const { model, jump } = useServeCtx()
  const list = useCommitteeMatches()
  if (list.length === 0) return null
  return (
    <>
      {shortcuts && (
        <>
          <p className="sv-intro">
            {model.committees.length}개 위원회 · {model.deptTotal}개 부서 — 섬기고 싶은 자리가 있다면 담당 교역자나 장로님께 말씀해 주세요.
          </p>
          <nav className="sv-jump" aria-label="위원회 바로 가기">
            {model.committees.map((c) => (
              <button key={c.unit.id} type="button" onClick={() => jump(`c${c.unit.id}`)}>
                {c.unit.name.replace(/위원회$/, '')}
              </button>
            ))}
          </nav>
        </>
      )}
      <div className="sv-masonry">
        {list.map(({ c, on }) => (
          <CommitteeCard key={c.unit.id} c={c} on={on} />
        ))}
      </div>
    </>
  )
}

// ── 참빛선교회 ────────────────────────────────────────────────────────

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

const MissionHero = ({ name }: { name: string }) => {
  const [open, setOpen] = useState(false)
  return (
    <div className="sv-hero">
      <small>보내는 교회</small>
      <h2>{name}</h2>
      <ol>
        {MISSION_VISION.map(([title, body]) => (
          <li key={title}>
            {title}
            {open && <p>{body}</p>}
          </li>
        ))}
      </ol>
      <div className="sv-hero-links">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? '접기' : '비전 전문 읽기'}
        </button>
        <Link to="/mission">
          선교사 보기 <ArrowRight size={14} weight="bold" />
        </Link>
      </div>
    </div>
  )
}

export const MissionView = () => {
  const { model, q } = useServeCtx()
  const society = model.society
  const on = society ? matchRows(society.name, missionRows(model), q) : null
  if (!society || !on) return null
  const searching = !!q.trim()
  const leads = missionLeads(model)
  const depts = model.missionDepts.filter((_, i) => on[leads.length + i])
  // 임원은 사람 한 분씩 — '이사' 여섯 분도 각자 알약 하나
  const people = leads.flatMap((s, i) =>
    on[i]
      ? parseNames(s.names).map((p) => ({ role: s.role, text: p.kind === 'text' ? p.text : p.name, title: p.kind === 'person' ? p.title : '' }))
      : [],
  )
  const locked = !model.membersVisible && model.missionDepts.some((d) => d.staff.some(isLocked))
  return (
    <div className="sv-mission" style={sectionTint('mission')}>
      {!searching && <MissionHero name={society.name} />}
      <article id="sv-mission" className="sv-card">
        {searching && (
          <header className="sv-card-h">
            <ServeIcon name="globe" />
            <h3>
              <Mark text={society.name} />
            </h3>
          </header>
        )}
        {people.length > 0 && (
          <>
            <p className="sv-lab">임원 · 이름을 불러 가며 기도해 주세요</p>
            <div className="sv-ppl">
              {people.map((p, i) => (
                <div key={i} className="sv-pp">
                  <em>{p.role}</em>
                  <b>
                    <Mark text={p.text} />
                    {p.title && <i>{p.title}</i>}
                  </b>
                </div>
              ))}
            </div>
          </>
        )}
        {depts.length > 0 && (
          <>
            <p className="sv-lab">선교부 {model.missionDepts.length}</p>
            <div className="sv-tiles">
              {depts.map((d) => (
                <DeptTile key={d.id} dept={d} />
              ))}
            </div>
          </>
        )}
        {locked && !searching && <LockLogin />}
      </article>
    </div>
  )
}

// ── 교구 ──────────────────────────────────────────────────────────────

export const ParishView = () => {
  const { model, q } = useServeCtx()
  const ps = model.parishes
  if (ps.length === 0 || !matchRows(parishTitle(model), parishRows(model), q)) return null
  const roles = parishRoles(ps)
  const [lead, ...rest] = roles
  return (
    <>
      {!q.trim() && <p className="sv-intro">교구마다 교역자와 지구 장로·권사가 성도의 삶을 돌보며 함께 기도합니다.</p>}
      <div id="sv-parish" className="sv-parishes" style={sectionTint('parish')}>
        {ps.map((p) => (
          <article key={p.id} className="sv-card">
            <header className="sv-card-h">
              <ServeIcon name="home" />
              <div className="min-w-0">
                <h3 className="sv-h3-lg">
                  <Mark text={p.name} />
                </h3>
                {lead && parishCell(p, lead) && (
                  <p>
                    <Mark text={plainNames(parishCell(p, lead))} />
                  </p>
                )}
              </div>
            </header>
            {rest.map((role) => {
              const names = parseNames(parishCell(p, role))
              if (names.length === 0) return null
              return (
                <div key={role}>
                  <p className="sv-lab">{role}</p>
                  <div className="sv-pills">
                    {names.map((n, i) => (
                      <span key={i}>
                        <Mark text={n.kind === 'text' ? n.text : n.name} />
                      </span>
                    ))}
                  </div>
                </div>
              )
            })}
            {p.note && <p className="sv-note">{p.note}</p>}
          </article>
        ))}
      </div>
    </>
  )
}
