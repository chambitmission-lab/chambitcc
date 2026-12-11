import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { showToast } from '../../utils/toast'
import { deleteColumn, getColumn, markColumnRead } from '../../api/column'
import { isAuthenticated } from '../../utils/auth'
import type { Column } from '../../types/column'
import { useColumnAmen, useColumns } from './useColumns'
import MinistryHeader from './MinistryHeader'
import ColumnFeed from './ColumnFeed'
import ColumnReaderModal from './ColumnReaderModal'
import DeleteColumnDialog from './DeleteColumnDialog'
import { can } from '../../utils/access'
import { lazyModal } from '../../utils/lazyModal'
import { preloadBudget, scheduleAfterFirstScreen } from '../../utils/idlePreload'

// 편지 쓰기 화면(서식 바·템플릿·미리보기)은 관리자만 여는 것이라 별도 청크로 뗀다.
// 읽기만 하는 성도는 내려받지 않는다
const ColumnEditorModal = lazyModal(() => import('./ColumnEditorModal'))

/** 새 컬럼 기본값 — 날짜는 오늘 */
const newColumnDraft = (): Partial<Column> => ({
  title: '',
  author: '',
  role: '',
  date: new Date().toISOString().split('T')[0],
  content: '',
  is_active: true,
})

/**
 * 목양칼럼 페이지. 데이터(useColumns)와 열림 상태만 들고,
 * 목록(ColumnFeed — 편지 도착 표지·지난 호)·읽기(ColumnReaderModal)·편집(ColumnEditorModal)에 나눠준다.
 */
const Ministry = () => {
  const { language } = useLanguage()
  const isAdminUser = can('content:manage')

  const [appliedQuery, setAppliedQuery] = useState('')
  const [selectedColumn, setSelectedColumn] = useState<Column | null>(null)
  // 편집 모달 — null이면 닫힘, 객체면 그 초기값으로 열림(id 있으면 수정)
  const [editorDraft, setEditorDraft] = useState<Partial<Column> | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const { columns, allColumns, loading, syncColumnsCache, patchColumnCache } = useColumns(appliedQuery)

  const handleAmen = useColumnAmen(patchColumnCache, language)

  // 편지를 열어 보면 읽음을 남긴다(로그인만, 서버가 멱등) — 표지의 '읽으셨어요'·'먼저 읽은 성도 N명'이 이 값을 쓴다.
  // 실패해도 읽기엔 지장이 없으니 조용히 넘긴다
  const openedId = selectedColumn?.id
  useEffect(() => {
    if (openedId == null || selectedColumn?.is_read || !isAuthenticated()) return
    markColumnRead(openedId)
      .then((res) => patchColumnCache(openedId, { is_read: res.is_read, read_count: res.read_count }))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedId])

  // 공유 엽서 링크(/c/{id} → #/ministry?c={id})로 들어오면 그 편지를 바로 연다.
  // 목록이 오면 거기서 찾고, 목록 밖(오래된 편지)이면 한 편만 따로 받는다
  const [searchParams, setSearchParams] = useSearchParams()
  const deepLinkId = Number(searchParams.get('c')) || null
  useEffect(() => {
    if (!deepLinkId || loading) return
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('c')
        return next
      },
      { replace: true },
    )
    const listed = allColumns.find((c) => c.id === deepLinkId)
    if (listed) {
      setSelectedColumn(listed)
      return
    }
    getColumn(deepLinkId)
      .then((column) => {
        if (column.is_active) setSelectedColumn(column)
      })
      .catch(() => showToast(language === 'ko' ? '편지를 찾지 못했어요' : 'Letter not found', 'error'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLinkId, loading])

  // 관리자에겐 '글쓰기' 버튼이 늘 보이므로, 첫 화면이 끝난 뒤 편집기 청크를 미리 받아 둔다
  // (미리 받아두지 않으면 첫 클릭에 Suspense 스로틀로 빈 화면이 잠깐 뜬다)
  useEffect(() => {
    if (!isAdminUser || preloadBudget() !== 'full') return
    return scheduleAfterFirstScreen(ColumnEditorModal.preload, { settleMs: 1000 })
  }, [isAdminUser])

  // ── 관리자 동작 ───────────────────────────────────────────────────
  const handleEdit = (column: Column) => {
    setEditorDraft(column)
    setSelectedColumn(null)
  }

  const handleSaved = (saved: Column, isNew: boolean) => {
    syncColumnsCache((prev) => (isNew ? [saved, ...prev] : prev.map((c) => (c.id === saved.id ? saved : c))))
    setEditorDraft(null)
  }

  const handleDelete = async () => {
    if (!selectedColumn?.id) return
    try {
      await deleteColumn(selectedColumn.id)
      syncColumnsCache((prev) => prev.filter((c) => c.id !== selectedColumn.id))
      showToast('목양컬럼이 삭제되었습니다', 'success')
      setSelectedColumn(null)
      setShowDeleteConfirm(false)
    } catch (error) {
      console.error('Failed to delete column:', error)
      showToast('삭제에 실패했습니다', 'error')
    }
  }

  // ── 파생 데이터 ───────────────────────────────────────────────────
  // 검색 중에는 피처드 없이 전부 인덱스 행으로
  const featured = !appliedQuery && columns.length > 0 ? columns[0] : null
  const restColumns = featured ? columns.slice(1) : columns

  // 호수 — 지금까지 쌓인 편지 중 몇 번째인지(가장 오래된 편지가 1호). 검색 중에도 전체 목록 기준
  const issueIndex = new Map(allColumns.map((c, i) => [c.id, allColumns.length - i]))
  const issueNumberOf = (column: Column) => issueIndex.get(column.id) ?? 0

  // 상세 하단 이어읽기 — 다음(더 최신)·이전(더 과거) 편지
  const selectedIdx = selectedColumn ? columns.findIndex((c) => c.id === selectedColumn.id) : -1
  const newerColumn = selectedIdx > 0 ? columns[selectedIdx - 1] : null
  const olderColumn = selectedIdx >= 0 && selectedIdx < columns.length - 1 ? columns[selectedIdx + 1] : null
  // 아멘 수는 캐시 쪽이 최신이므로, 읽기 화면은 목록 캐시의 같은 편지를 본다
  const liveSelected = selectedColumn ? (columns.find((c) => c.id === selectedColumn.id) ?? selectedColumn) : null

  return (
    <div className="bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen page-stage home-lift">
      {/* lg+: 좁은 폰 프레임을 풀고 한 칸 넓은 매거진 — 표지(편지 도착)가 폭을 다 쓴다.
          (예전 우측 위젯 레일의 목사님·편지함·밑줄 문장은 표지와 '밑줄 그은 문장'으로 옮겨 갔다)
          좌측 레일 오프셋은 전역 main(App.tsx)이 잡아주므로 여기선 px-5만 둔다 */}
      <div className="lg:max-w-[1240px] lg:mx-auto lg:px-5 lg:pt-3 lg:pb-12">
        {/* lg+: 셸(배경·테두리·라운드)을 걷어낸다 — 안쪽이 전부 feed-card라 셸까지 두면
            스테이지 → 셸 → 헤더 띠 → 카드로 톤이 다른 층이 겹쳐 "상자 속 상자"가 된다 */}
        <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark min-h-screen lg:max-w-none lg:mx-0 lg:bg-transparent lg:dark:bg-transparent lg:border-0 lg:min-h-0">
          <MinistryHeader
            language={language}
            isAdminUser={isAdminUser}
            onQueryChange={setAppliedQuery}
            onAddNew={() => setEditorDraft(newColumnDraft())}
          />

          <ColumnFeed
            language={language}
            loading={loading}
            appliedQuery={appliedQuery}
            featured={featured}
            restColumns={restColumns}
            issueNumberOf={issueNumberOf}
            coverPaused={!!liveSelected || !!editorDraft}
            onOpen={setSelectedColumn}
          />

          {liveSelected && (
            <ColumnReaderModal
              language={language}
              column={liveSelected}
              issueNumber={issueNumberOf(liveSelected)}
              newerColumn={newerColumn}
              olderColumn={olderColumn}
              isAdminUser={isAdminUser}
              onClose={() => setSelectedColumn(null)}
              onNavigate={setSelectedColumn}
              onAmen={(c) => void handleAmen(c)}
              onEdit={handleEdit}
              onDeleteRequest={() => setShowDeleteConfirm(true)}
            />
          )}

          {/* 편집기는 body 포털 — PC 글씨 크기 zoom(<main data-app-scale>) 밖에 띄운다.
              Tiptap 의 커서·팝오버 좌표 계산이 zoom 과 어긋나고, 편집기엔 자체 글자 크기 조절이 있다 */}
          {editorDraft &&
            createPortal(
              <ColumnEditorModal
                language={language}
                initial={editorDraft}
                onSaved={handleSaved}
                onClose={() => setEditorDraft(null)}
              />,
              document.body,
            )}

          {showDeleteConfirm && (
            <DeleteColumnDialog language={language} onConfirm={handleDelete} onClose={() => setShowDeleteConfirm(false)} />
          )}
        </div>
      </div>
    </div>
  )
}

export default Ministry
