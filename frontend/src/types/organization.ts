// 교회 조직도 타입

// governance = 의결기구(공동의회·당회·제직회…), committee = 위원회,
// bureau = 국(위원회 아래 묶음 헤더), department = 부서
export type OrgUnitType = 'governance' | 'committee' | 'bureau' | 'department'

// 루트가 그려지는 화면 — org=조직도·봉사 부서, mission=참빛선교회, parish=교구 (하위는 루트를 따른다)
export type OrgArea = 'org' | 'mission' | 'parish'

/** 섬기는 사람 한 줄 — role 이 비면 이름만. members_only(팀원 명단)는 로그인하지 않으면 names=null */
export interface StaffEntry {
  role: string
  names: string | null
  members_only: boolean
}

export interface OrgUnit {
  id: number
  parent_id: number | null
  name: string
  unit_type: OrgUnitType
  sort_order: number
  is_active: boolean
  note: string | null
  area: OrgArea
  staff: StaffEntry[]
  children: OrgUnit[]
}

export interface OrgTree {
  governance: OrgUnit[]
  committees: OrgUnit[]
  /** 사역과 섬김 전용 루트 — 조직도 화면은 쓰지 않는다 */
  mission: OrgUnit[]
  parishes: OrgUnit[]
  committee_count: number
  department_count: number
  updated_at: string | null
}

export interface OrgUnitCreate {
  name: string
  unit_type: OrgUnitType
  parent_id?: number | null
  sort_order?: number
  is_active?: boolean
  note?: string | null
  /** 최상위에 만들 때만 — 하위는 부모를 따른다 */
  area?: OrgArea
  staff?: StaffEntry[]
}

export interface OrgUnitUpdate {
  name?: string
  unit_type?: OrgUnitType
  parent_id?: number | null
  sort_order?: number
  is_active?: boolean
  note?: string | null
  staff?: StaffEntry[]
}

export const UNIT_TYPE_LABEL: Record<OrgUnitType, string> = {
  governance: '의결기구',
  committee: '위원회',
  bureau: '국',
  department: '부서',
}

/** 사역과 섬김(/serve) — 참빛선교회 · 봉사 부서(위원회) · 교구 */
export interface ServeData {
  mission: OrgUnit[]
  committees: OrgUnit[]
  parishes: OrgUnit[]
  /** false 면 팀원 명단 이름이 비어 있다 — 로그인 안내를 띄운다 */
  members_visible: boolean
  updated_at: string | null
}
