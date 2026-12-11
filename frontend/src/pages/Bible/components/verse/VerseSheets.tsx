import type { VerseBookmark } from '../../../../api/bibleBookmark'
import type { GlossaryEntry } from '../../data/bibleGlossary'
import type { CrossLink } from '../../data/crossRefs'
import type { MessiahHit } from '../../data/messiah'
import { lazyModal } from '../../../../utils/lazyModal'
// 전부 "탭해야 열리는" 시트·모달 — 절마다 렌더되는 컴포넌트라 읽기 화면 청크에서 뗀다
const VerseBookmarkModal = lazyModal(() => import('../VerseBookmarkModal'))
const VerseNoteSheet = lazyModal(() => import('../VerseNoteSheet'))
const WordNoteSheet = lazyModal(() => import('../WordNoteSheet'))
const GlossarySheet = lazyModal(() => import('../GlossarySheet'))
const CrossRefSheet = lazyModal(() => import('../CrossRefSheet'))
const MessiahSheet = lazyModal(() => import('../MessiahSheet'))
import type { WordSheetState } from './useWordSelection'

interface VerseSheetsProps {
  verseId: number
  /** "창세기 1:1" 형태 — 모달·시트 제목에 공통으로 쓰인다 */
  verseReference: string
  verseText: string
  bookmark: VerseBookmark | null | undefined

  showBookmarkModal: boolean
  onCloseBookmarkModal: () => void

  wordSheet: WordSheetState | null
  onCloseWordSheet: () => void

  glossaryEntry: GlossaryEntry | null
  onCloseGlossary: () => void

  /** 연결 구절 시트 — 넘겨 볼 묶음과 시작 위치 */
  crossLink: { links: CrossLink[]; index: number } | null
  onCloseCrossLink: () => void

  /** 약속과 성취 — 열려 있으면 이 절에 달린 약속들, 닫혀 있으면 null */
  messiahHits: MessiahHit[] | null
  onCloseMessiah: () => void

  showNoteSheet: boolean
  onCloseNoteSheet: () => void
  /** 노트 읽기 시트에서 "수정"을 누르면 편집 모달로 전환 */
  onEditNote: () => void
}

/** 절 하나에서 열릴 수 있는 모달·하단 시트 묶음. 열림 상태는 부모가 들고 있다. */
const VerseSheets = ({
  verseId,
  verseReference,
  verseText,
  bookmark,
  showBookmarkModal,
  onCloseBookmarkModal,
  wordSheet,
  onCloseWordSheet,
  glossaryEntry,
  onCloseGlossary,
  crossLink,
  onCloseCrossLink,
  messiahHits,
  onCloseMessiah,
  showNoteSheet,
  onCloseNoteSheet,
  onEditNote,
}: VerseSheetsProps) => (
  <>
    {/* 북마크/묵상 모달 */}
    {showBookmarkModal && (
      <VerseBookmarkModal
        verseId={verseId}
        verseReference={verseReference}
        verseText={verseText}
        existing={bookmark ?? null}
        onClose={onCloseBookmarkModal}
      />
    )}

    {/* 단어 뜻/메모 시트 - 단어 선택 또는 밑줄 단어 탭으로 열림 */}
    {wordSheet && (
      <WordNoteSheet
        verseId={verseId}
        verseReference={verseReference}
        verseText={verseText}
        initialWord={wordSheet.initialWord}
        charStart={wordSheet.charStart}
        charEnd={wordSheet.charEnd}
        existing={wordSheet.existing}
        onClose={onCloseWordSheet}
      />
    )}

    {/* 인물·지명 사전 시트 — 점선 칩을 탭했을 때 */}
    {glossaryEntry && <GlossarySheet entry={glossaryEntry} onClose={onCloseGlossary} />}

    {/* 연결 구절 시트 — 구약 인용·평행 본문 칩을 탭했을 때 */}
    {crossLink && (
      <CrossRefSheet links={crossLink.links} initialIndex={crossLink.index} onClose={onCloseCrossLink} />
    )}

    {/* 약속과 성취 시트 — 금빛·푸른빛 배지를 탭했을 때 */}
    {messiahHits && messiahHits.length > 0 && (
      <MessiahSheet
        promises={messiahHits.map((h) => h.promise)}
        currentSide={messiahHits[0].side}
        onClose={onCloseMessiah}
      />
    )}

    {/* 묵상 노트 읽기 시트 - 수정 누르면 편집 모달로 전환 */}
    {showNoteSheet && bookmark?.note && (
      <VerseNoteSheet
        verseReference={verseReference}
        verseText={verseText}
        bookmark={bookmark}
        onEdit={onEditNote}
        onClose={onCloseNoteSheet}
      />
    )}
  </>
)

/**
 * 절 시트 청크를 한꺼번에 미리 받아둔다 — 본문이 뜨면 사전 칩·밑줄 단어가 곧 눌릴 수 있어서.
 * 장 목록(VerseList)이 idle 시간에 한 번 부른다. 이미 받았으면 아무 일도 안 한다.
 * (별도 named export 대신 컴포넌트에 붙인 이유: 이 파일이 컴포넌트만 내보내야 HMR이 온전하다)
 */
VerseSheets.preload = () => {
  void GlossarySheet.preload()
  void CrossRefSheet.preload()
  void MessiahSheet.preload()
  void WordNoteSheet.preload()
  void VerseNoteSheet.preload()
  void VerseBookmarkModal.preload()
}

export default VerseSheets
