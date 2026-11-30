/**
 * 성경 읽기 현황 "그림 두루마리"(2026-11-30) — 카드 위 큰 그림으로 어떤 퍼즐 장면을 띄울지 고르는 규칙.
 * React 밖 순수 함수라 표본으로 바로 확인할 수 있다.
 *
 * 1) 지금 읽는 책에 조각이 있고 이미 모았다면 → 그 책에서 가장 뒤쪽(가장 최근에 지나온) 조각 = "지나온 장면"
 * 2) 지금 읽는 책에 아직 못 모은 조각만 있으면 → 그 책에서 가장 앞쪽 조각 = "다가오는 장면"
 * 3) 지금 읽는 책에 조각이 없으면 → 다 모으지 못한 그림 중 가장 많이 모은 것 = "모으고 있는 그림"
 * 4) 전부 모았으면 → 마지막 그림(빈 무덤의 아침) = "모두 모았어요"
 */
import type { Puzzle, PuzzlePiece } from '../../../../api/puzzles'

export type HeroMode = 'passed' | 'ahead' | 'collecting' | 'allDone'

export interface HeroScene {
  puzzle: Puzzle
  piece: PuzzlePiece | null
  mode: HeroMode
}

export const pickHeroScene = (puzzles: Puzzle[], currentBookNumber: number | undefined): HeroScene | null => {
  if (puzzles.length === 0) return null

  if (currentBookNumber) {
    const inBook = puzzles.flatMap(puzzle =>
      puzzle.pieces.filter(p => p.book === currentBookNumber).map(piece => ({ puzzle, piece })),
    )
    const passed = inBook.filter(x => x.piece.collected).sort((a, b) => b.piece.chapter - a.piece.chapter)[0]
    if (passed) return { ...passed, mode: 'passed' }
    const ahead = inBook.sort((a, b) => a.piece.chapter - b.piece.chapter)[0]
    if (ahead) return { ...ahead, mode: 'ahead' }
  }

  const open = puzzles.filter(p => !p.ready)
  if (open.length === 0) return { puzzle: puzzles[puzzles.length - 1], piece: null, mode: 'allDone' }
  // 같은 수면 성경 순서(목록 순서)가 앞선 그림 — sort 는 안정 정렬이라 원래 순서가 유지된다
  const best = [...open].sort((a, b) => b.collected_count - a.collected_count)[0]
  return { puzzle: best, piece: null, mode: 'collecting' }
}
