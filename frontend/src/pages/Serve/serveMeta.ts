// 사역과 섬김 — 갈래(이름·색)
import type { CSSProperties } from 'react'
import type { SectionId } from './serveModel'

export const SECTIONS: Record<SectionId, { label: string; sub: string; color: string }> = {
  mission: { label: '참빛선교회', sub: '보내는 교회', color: 'var(--sv-mission)' },
  service: { label: '봉사 부서', sub: '세우는 교회', color: 'var(--sv-service)' },
  parish: { label: '교구', sub: '돌보는 교회', color: 'var(--sv-parish)' },
  campaign: { label: '제자리 캠페인', sub: '다시 일어서는 교회', color: 'var(--sv-campaign)' },
}
export const isSection = (v: string | null): v is SectionId => !!v && v in SECTIONS

/** 갈래 색을 --c 로 넘기는 style */
export const tint = (color: string): CSSProperties => ({ '--c': color }) as CSSProperties
export const sectionTint = (s: SectionId) => tint(SECTIONS[s].color)
