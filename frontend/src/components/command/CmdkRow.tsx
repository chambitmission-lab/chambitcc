// ⌘K 검색 결과 한 줄 — 아이콘 + 제목 + 한 줄 설명 (+ 최근·순위 배지)
import type { ReactNode } from 'react'
import { useLanguage } from '../../contexts/LanguageContext'
import { GLOSSARY_TYPE_LABEL } from '../../pages/Bible/data/bibleGlossary'
import chambiAvatar from '../chatbot/img/default.webp'
import { NAV_ICONS } from '../layout/NewHeader/components/NavIcons'
import type { PageEntry } from './commandIndex'
import { type Row } from './cmdkRows'

/** 메뉴 항목 아이콘 — NAV_ICONS 가 없으면 Phosphor duotone */
export const EntryIcon = ({ entry, className }: { entry: PageEntry; className: string }) => {
  if (entry.icon) {
    const I = NAV_ICONS[entry.icon]
    return <I className={className} />
  }
  if (entry.glyph) {
    const G = entry.glyph
    return <G size={20} className={className} weight="duotone" color="currentColor" aria-hidden="true" />
  }
  return null
}

const ICON = 'w-[20px] h-[20px] lg:w-6 lg:h-6'

interface Props {
  row: Row
  idx: number
  active: boolean
  /** 최근에 연 곳 */
  recent: boolean
  /** 많이 찾는 순위(있으면) */
  rank?: number
  onHover: (row: Row, idx: number) => void
  onRun: (row: Row) => void
}

const CmdkRow = ({ row, idx, active, recent, rank, onHover, onRun }: Props) => {
  const { language, t } = useLanguage()
  const ko = language === 'ko'
  const iconBox = `w-9 h-9 lg:w-12 lg:h-12 rounded-xl lg:rounded-[14px] flex items-center justify-center shrink-0 ${active ? 'bg-[var(--brand-soft-strong)] text-brand' : 'bg-black/[0.04] dark:bg-white/[0.07] text-ink'}`

  // 종류마다 다른 건 아이콘·제목·설명뿐 — 틀은 하나
  let icon: ReactNode = null
  let title: ReactNode = null
  let desc = ''
  // 설명 줄 자르기 — 메뉴 설명·안내 문구는 truncate, 본문(절·뜻풀이)은 line-clamp
  let clamp = 'line-clamp-1'
  if (row.kind === 'page') {
    icon = <span className={iconBox}><EntryIcon entry={row.entry} className={ICON} /></span>
    title = ko ? row.entry.label.ko : row.entry.label.en
    desc = ko ? row.entry.desc.ko : row.entry.desc.en
    clamp = 'truncate'
  } else if (row.kind === 'glossary') {
    icon = (
      <span className={iconBox}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={ICON} aria-hidden>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
          <path d="M4 20.5V5.5M8 7.5h8M8 11h5" />
        </svg>
      </span>
    )
    title = (
      <>
        {row.entry.name}
        <span className="ml-1.5 text-[11px] lg:text-[13px] font-semibold text-ink-muted">{GLOSSARY_TYPE_LABEL[row.entry.type]}</span>
      </>
    )
    desc = row.entry.desc
  } else if (row.kind === 'ask') {
    icon = <img src={chambiAvatar} alt="" className="w-9 h-9 lg:w-12 lg:h-12 rounded-full shrink-0" draggable={false} />
    title = <>{t('cmdkAskChambi')}: “{row.message}”</>
    desc = t('cmdkAskChambiDesc')
    clamp = 'truncate'
  } else if (row.kind === 'ref' || row.kind === 'verse' || row.kind === 'sermon') {
    const I = row.kind === 'sermon' ? NAV_ICONS.sermon : NAV_ICONS.bible
    icon = <span className={iconBox}><I className={ICON} /></span>
    title = row.label
    desc = row.desc
  } else {
    // 최근·많이 찾는·메뉴에 없는 곳은 첫 화면에서 저마다의 모양(칩·순위 줄·메뉴 칸)으로 그린다
    return null
  }

  return (
    <button
      type="button"
      data-idx={idx}
      onMouseEnter={() => onHover(row, idx)}
      onClick={() => onRun(row)}
      className={`w-full flex items-center gap-3 lg:gap-4 px-3 lg:px-4 py-2.5 lg:py-3 rounded-xl lg:rounded-2xl text-left transition-colors ${active ? 'bg-[var(--brand-soft)]' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'}`}
    >
      {icon}
      <span className="min-w-0 flex-1">
        <span className={`block text-[14px] lg:text-[18px] leading-tight ${active ? 'text-brand font-bold' : 'text-ink-strong font-semibold'}`}>{title}</span>
        <span className={`block mt-0.5 lg:mt-1 text-[12px] lg:text-[15px] text-ink-muted ${clamp}`}>{desc}</span>
      </span>
      {row.kind !== 'glossary' && row.kind !== 'ask' && (
        <>
          {recent && <span className="cmdk-badge shrink-0">{t('cmdkBadgeRecent')}</span>}
          {rank && <span className="cmdk-badge cmdk-badge--hot shrink-0">{t('cmdkBadgePopular').replace('{n}', String(rank))}</span>}
        </>
      )}
      {active && <span className="cmdk-kbd shrink-0 hidden sm:inline-flex">↵</span>}
    </button>
  )
}

export default CmdkRow
