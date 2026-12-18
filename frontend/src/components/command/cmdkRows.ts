// ⌘K 팔레트의 행 — ↑↓ 커서가 지나는 한 줄. 첫 화면(최근·많이 찾는·메뉴에 없는 곳)과 검색 결과가 같은 목록에 담긴다.
import type { CmdkKind } from '../../api/cmdk'
import type { GlossaryEntry } from '../../pages/Bible/data/bibleGlossary'
import type { PageEntry } from './commandIndex'
import type { RecentItem } from './commandRecent'

export type Trend = 'up' | 'down' | 'same' | 'new'

export type Row =
  | { kind: 'recent'; id: string; item: RecentItem }
  | { kind: 'popular'; id: string; rank: number; label: string; to: string; itemKind: CmdkKind; trend: Trend; delta: number; entry?: PageEntry }
  | { kind: 'menu'; id: string; entry: PageEntry }
  | { kind: 'page'; id: string; entry: PageEntry }
  | { kind: 'ref'; id: string; label: string; desc: string; to: string }
  | { kind: 'verse'; id: string; label: string; desc: string; to: string }
  | { kind: 'sermon'; id: string; label: string; desc: string; to: string }
  | { kind: 'glossary'; id: string; entry: GlossaryEntry; to: string }
  | { kind: 'ask'; id: string; message: string }

export type RowOf<K extends Row['kind']> = Extract<Row, { kind: K }>
export type IndexedRow<R extends Row = Row> = { row: R; idx: number }

// 행의 이동 목적지 — run(이동)과 hover(청크 프리로드)가 같은 규칙을 쓴다
export const rowTarget = (row: Row): string =>
  row.kind === 'page' || row.kind === 'menu' ? row.entry.to
  : row.kind === 'recent' ? row.item.to
  : row.kind === 'ask' ? '/'
  : row.to
