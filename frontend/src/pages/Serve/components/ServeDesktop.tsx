// PC — 요람 표. 위원회 · 담당 · 부서 · 맡은 분을 진짜 표로, 교구는 세 교구 비교표. 왼쪽 목차가 스크롤을 따라 켜진다.
import { useServeCtx } from '../serveContext'
import { SECTIONS, sectionTint } from '../serveMeta'
import { committeeRows, committeeTitle, isLocked, matchRows, missionLeads, missionRows, parishRows, parishTitle, type Anchor, type Committee, type DeptGroup } from '../serveModel'
import type { OrgUnit } from '../../../types/organization'
import { CampaignEntry, DeptValue, LockLogin, Mark, MissionVision, Names, ParishMatrix, StaffInline } from './Parts'

/** 왼쪽 목차 */
export const DesktopToc = ({ anchors, active }: { anchors: Anchor[]; active: string | null }) => {
  const { jump } = useServeCtx()
  return (
    <nav className="sv-toc" aria-label="섬김의 자리 바로 가기">
      {anchors.map((a, i) => {
        const head = a.section !== anchors[i - 1]?.section ? (a.section === 'campaign' ? '이야기' : a.section === 'mission' ? SECTIONS.mission.sub : SECTIONS[a.section].label) : null
        return (
          <div key={a.id}>
            {head && <p>{head}</p>}
            <button type="button" aria-current={active === a.id} style={sectionTint(a.section)} onClick={() => jump(a.id)}>
              {a.id === 'parish' ? '1 · 2 · 3교구' : a.label}
            </button>
          </div>
        )
      })}
    </nav>
  )
}

const SecHead = ({ title, sub }: { title: string; sub: string }) => (
  <h2 className="sv-sech">
    {title}
    <small>{sub}</small>
  </h2>
)

const dim = (on: boolean) => (on ? undefined : 'sv-dim')

const MissionTables = () => {
  const { model, q } = useServeCtx()
  const society = model.society
  const m = society ? matchRows(society.name, missionRows(model), q) : null
  if (!society || !m) return null
  const leads = missionLeads(model)
  const locked = !model.membersVisible && model.missionDepts.some((d) => d.staff.some(isLocked))
  return (
    <section id="sv-mission" style={sectionTint('mission')}>
      <SecHead title={society.name} sub={SECTIONS.mission.sub} />
      <div className="sv-two">
        <div className="sv-wrap">
          <table className="sv-tb">
            <thead>
              <tr>
                <th scope="col">임원</th>
                <th scope="col">이름을 불러 가며 기도해 주세요</th>
              </tr>
            </thead>
            <tbody>
              {leads.map((s, i) => (
                <tr key={i} className={dim(m[i])}>
                  <td className="sv-rolecell">{s.role}</td>
                  <td>
                    <Names raw={s.names} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <div className="sv-wrap">
            <table className="sv-tb">
              <thead>
                <tr>
                  <th scope="col">선교부</th>
                  <th scope="col">맡은 분</th>
                </tr>
              </thead>
              <tbody>
                {model.missionDepts.map((d, i) => (
                  <tr key={d.id} className={dim(m[leads.length + i])}>
                    <td className="sv-dp">
                      <Mark text={d.name} />
                    </td>
                    <td>
                      <DeptValue dept={d} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {locked && <LockLogin />}
          <MissionVision />
        </div>
      </div>
    </section>
  )
}

type Line = { kind: 'bureau'; g: DeptGroup } | { kind: 'dept'; d: OrgUnit; on: boolean } | { kind: 'none' }

/** 위원회 하나 = tbody 하나. 위원회 이름·담당 칸은 부서 줄 수만큼 세로로 합친다 */
const CommitteeBody = ({ c, m }: { c: Committee; m: boolean[] }) => {
  const lines: Line[] = []
  let i = 0
  for (const g of c.groups) {
    if (g.name) lines.push({ kind: 'bureau', g })
    for (const d of g.depts) lines.push({ kind: 'dept', d, on: m[i++] })
  }
  if (lines.length === 0) lines.push({ kind: 'none' })
  return (
    <tbody id={`sv-c${c.unit.id}`}>
      {lines.map((l, k) => (
        <tr key={k} className={l.kind === 'bureau' ? 'sv-bu' : undefined}>
          {k === 0 && (
            <>
              <th scope="rowgroup" rowSpan={lines.length}>
                <Mark text={c.unit.name} />
              </th>
              <td className="sv-ld" rowSpan={lines.length}>
                <StaffInline staff={c.unit.staff} lines />
              </td>
            </>
          )}
          {l.kind === 'bureau' ? (
            <td colSpan={2}>
              <Mark text={l.g.name ?? ''} />
              {l.g.staff.length > 0 && (
                <>
                  {' · '}
                  <StaffInline staff={l.g.staff} />
                </>
              )}
            </td>
          ) : l.kind === 'dept' ? (
            <>
              <td className={`sv-dp ${l.on ? '' : 'sv-dim'}`}>
                <Mark text={l.d.name} />
              </td>
              <td className={dim(l.on)}>
                <DeptValue dept={l.d} />
              </td>
            </>
          ) : (
            <td colSpan={2} className="sv-none">
              –
            </td>
          )}
        </tr>
      ))}
    </tbody>
  )
}

const ServiceTable = () => {
  const { model, q } = useServeCtx()
  const blocks = model.committees.flatMap((c) => {
    const m = matchRows(committeeTitle(c), committeeRows(c), q)
    return m ? [{ c, m }] : []
  })
  if (blocks.length === 0) return null
  return (
    <section style={sectionTint('service')}>
      <SecHead title={SECTIONS.service.label} sub={`${model.committees.length}개 위원회 · ${model.deptTotal}개 부서 · 섬기고 싶은 자리가 있다면 담당 교역자나 장로님께 말씀해 주세요`} />
      <div className="sv-wrap">
        <table className="sv-tb sv-tb--service">
          <thead>
            <tr>
              <th scope="col">위원회</th>
              <th scope="col">담당 · 임원</th>
              <th scope="col">부서</th>
              <th scope="col">맡은 분</th>
            </tr>
          </thead>
          {blocks.map(({ c, m }) => (
            <CommitteeBody key={c.unit.id} c={c} m={m} />
          ))}
        </table>
      </div>
    </section>
  )
}

const ParishTable = () => {
  const { model, q } = useServeCtx()
  if (model.parishes.length === 0 || !matchRows(parishTitle(model), parishRows(model), q)) return null
  return (
    <section id="sv-parish" style={sectionTint('parish')} className="sv-parish-pc">
      {!q.trim() && <SecHead title={SECTIONS.parish.label} sub={`${SECTIONS.parish.sub} · 교구마다 교역자와 지구 장로·권사가 성도의 삶을 돌보며 함께 기도합니다`} />}
      <div className="sv-wrap">
        <ParishMatrix pc />
      </div>
    </section>
  )
}

export const DesktopSheet = () => {
  const { q } = useServeCtx()
  return (
    <div className="sv-pc">
      <MissionTables />
      <ServiceTable />
      <ParishTable />
      {!q.trim() && <CampaignEntry />}
    </div>
  )
}
