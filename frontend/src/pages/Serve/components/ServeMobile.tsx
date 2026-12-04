// 모바일 — 메뉴판. 붙은 칩을 누르면 그 자리로, 내리면 칩이 따라 켜진다. 전부 펼친 "부서 — 맡은 분" 한 줄 목록.
import { useEffect, useRef, type ReactNode } from 'react'
import { useServeCtx } from '../serveContext'
import { SECTIONS, sectionTint } from '../serveMeta'
import { committeeRows, committeeTitle, isLocked, matchRows, missionLeads, missionRows, parishRows, parishTitle, type Anchor, type Committee } from '../serveModel'
import { CampaignEntry, DeptValue, LockLogin, Mark, MissionVision, Names, ParishMatrix, StaffInline } from './Parts'

/** 붙은 칩 줄 — 지금 보는 블록의 칩이 켜지고 가운데로 온다 */
export const MobileChips = ({ anchors, active }: { anchors: Anchor[]; active: string | null }) => {
  const { jump } = useServeCtx()
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = bar.current
    const chip = active ? el?.querySelector<HTMLElement>(`[data-id="${active}"]`) : null
    if (el && chip) el.scrollTo({ left: chip.offsetLeft - el.clientWidth / 2 + chip.clientWidth / 2, behavior: 'smooth' })
  }, [active])
  return (
    <div ref={bar} className="sv-chips" role="navigation" aria-label="섬김의 자리 바로 가기">
      {anchors.map((a) => (
        <button key={a.id} type="button" data-id={a.id} className="sv-chip" aria-current={active === a.id} style={sectionTint(a.section)} onClick={() => jump(a.id)}>
          {a.id === 'mission' ? '선교회' : a.id === 'campaign' ? '제자리' : a.label}
        </button>
      ))}
    </div>
  )
}

const Row = ({ label, role, children }: { label: ReactNode; role?: boolean; children: ReactNode }) => (
  <div className="sv-row">
    <b className={role ? 'is-role' : undefined}>{label}</b>
    <span>{children}</span>
  </div>
)

const MissionBlock = () => {
  const { model, q } = useServeCtx()
  const society = model.society
  const m = society ? matchRows(society.name, missionRows(model), q) : null
  if (!society || !m) return null
  const searching = !!q.trim()
  const leads = missionLeads(model)
  const locked = !model.membersVisible && model.missionDepts.some((d) => d.staff.some(isLocked))
  return (
    <>
      {!searching && (
        <p className="sv-glabel" style={sectionTint('mission')}>
          {SECTIONS.mission.sub}
        </p>
      )}
      <section id="sv-mission" className="sv-blk" style={sectionTint('mission')}>
        <h2 className="sv-h2">
          <Mark text={society.name} />
        </h2>
        {!searching && <MissionVision />}
        {!searching && <p className="sv-sub">임원 · 이름을 불러 가며 기도해 주세요</p>}
        {leads.map((s, i) => m[i] && (
          <Row key={i} role label={s.role}>
            <Names raw={s.names} />
          </Row>
        ))}
        {!searching && <p className="sv-sub">선교부</p>}
        {model.missionDepts.map((d, i) => m[leads.length + i] && (
          <Row key={d.id} label={<Mark text={d.name} />}>
            <DeptValue dept={d} />
          </Row>
        ))}
        {locked && !searching && <LockLogin />}
      </section>
    </>
  )
}

const CommitteeBlock = ({ c }: { c: Committee }) => {
  const { q } = useServeCtx()
  const m = matchRows(committeeTitle(c), committeeRows(c), q)
  if (!m) return null
  let i = 0
  return (
    <section id={`sv-c${c.unit.id}`} className="sv-blk" style={sectionTint('service')}>
      <h2 className="sv-h2">
        <Mark text={c.unit.name} />
      </h2>
      {c.unit.staff.length > 0 && (
        <p className="sv-leads">
          <StaffInline staff={c.unit.staff} />
        </p>
      )}
      {c.groups.map((g, gi) => {
        const rows = g.depts.map((d) => ({ d, on: m[i++] })).filter((r) => r.on)
        if (rows.length === 0) return null
        return (
          <div key={gi}>
            {g.name && (
              <p className="sv-sub">
                <Mark text={g.name} />
                {g.staff.length > 0 && (
                  <>
                    {' · '}
                    <StaffInline staff={g.staff} />
                  </>
                )}
              </p>
            )}
            {rows.map(({ d }) => (
              <Row key={d.id} label={<Mark text={d.name} />}>
                <DeptValue dept={d} />
              </Row>
            ))}
          </div>
        )
      })}
    </section>
  )
}

export const MobileList = () => {
  const { model, q } = useServeCtx()
  const searching = !!q.trim()
  return (
    <>
      <MissionBlock />
      {!searching && model.committees.length > 0 && (
        <div className="sv-glabel" style={sectionTint('service')}>
          {SECTIONS.service.label} · {model.committees.length}개 위원회 {model.deptTotal}개 부서
          <p>섬기고 싶은 자리가 있다면 담당 교역자나 장로님께 말씀해 주세요.</p>
        </div>
      )}
      {model.committees.map((c) => (
        <CommitteeBlock key={c.unit.id} c={c} />
      ))}
      {!searching && model.parishes.length > 0 && (
        <p className="sv-glabel" style={sectionTint('parish')}>
          {SECTIONS.parish.label} · {SECTIONS.parish.sub}
        </p>
      )}
      {model.parishes.length > 0 && matchRows(parishTitle(model), parishRows(model), q) && (
        <section id="sv-parish" className="sv-blk sv-blk--flush" style={sectionTint('parish')}>
          <ParishMatrix />
        </section>
      )}
      {!searching && (
        <div className="sv-blk sv-blk--end">
          <CampaignEntry />
        </div>
      )}
    </>
  )
}
