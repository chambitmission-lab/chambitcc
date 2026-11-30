// 당회소식 관리 (admin, /admin/council)
// Single Responsibility: 당회 결정사항 조회와 공개·삭제·올리기·예전 글 가져오기 액션.
// 화면은 CouncilDesk(관리 데스크 — 목록 + 상세 + 성도 화면 미리보기), 올리기·고치기는 CouncilComposer.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { showToast } from '../../utils/toast'
import { confirmDialog } from '../../utils/confirmDialog'
import { can } from '../../utils/access'
import {
  useAdminCouncil,
  useCreateCouncil,
  useDeleteCouncil,
  useImportLegacyCouncil,
  useUpdateCouncil,
} from '../../hooks/useCouncil'
import { councilTitle, type CouncilMeeting, type CouncilPayload } from '../../types/council'
import CouncilDesk from './components/CouncilDesk'
import CouncilComposer from './components/CouncilComposer'

const CouncilManagement = () => {
  const navigate = useNavigate()
  const admin = can('admin:access')

  const { data, isPending, isError } = useAdminCouncil(admin)
  const create = useCreateCouncil()
  const update = useUpdateCouncil()
  const remove = useDeleteCouncil()
  const importLegacy = useImportLegacyCouncil()

  const [composer, setComposer] = useState<{ edit: CouncilMeeting | null } | null>(null)

  useEffect(() => {
    if (!admin) {
      showToast('관리자 권한이 필요합니다', 'error')
      navigate('/')
    }
  }, [admin, navigate])

  useEffect(() => {
    if (isError) showToast('당회소식을 불러오지 못했습니다', 'error')
  }, [isError])

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn()
      if (ok) showToast(ok, 'success')
      return true
    } catch (err) {
      showToast(err instanceof Error ? err.message : '실패했습니다', 'error')
      return false
    }
  }

  const save = async (payload: CouncilPayload) => {
    const edit = composer?.edit
    const ok = await run(
      () => (edit ? update.mutateAsync({ id: edit.id, data: payload }) : create.mutateAsync(payload)),
      edit ? '고친 내용을 저장했어요' : '당회 결정을 올렸어요',
    )
    if (ok) setComposer(null)
  }

  const handleDelete = async (m: CouncilMeeting) => {
    if (
      !(await confirmDialog({
        title: '당회소식 삭제',
        message: `"${councilTitle(m)}"을 지울까요?`,
        description: '되돌릴 수 없어요. 잠시 감추려면 공개 스위치를 끄세요.',
        confirmText: '네, 지울게요',
        icon: 'delete_outline',
      }))
    )
      return
    await run(() => remove.mutateAsync(m.id), '삭제했어요')
  }

  const handleImport = async () => {
    try {
      const r = await importLegacy.mutateAsync()
      if (r.imported > 0) showToast(`예전 글 ${r.imported}건을 옮겼어요`, 'success')
      else showToast('새로 옮길 글이 없어요 — 이미 다 옮겼어요', 'info')
      if (r.failed.length) showToast(`${r.failed.length}건은 읽지 못했어요. 잠시 뒤 다시 눌러 주세요`, 'error')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '가져오지 못했습니다', 'error')
    }
  }

  return (
    <>
      <CouncilDesk
        items={data ?? []}
        loading={isPending && !data}
        onCreate={() => setComposer({ edit: null })}
        onBack={() => navigate(-1)}
        onEdit={(m) => setComposer({ edit: m })}
        onTogglePublished={(m) =>
          run(
            () => update.mutateAsync({ id: m.id, data: { is_published: !m.is_published } }),
            m.is_published ? '비공개로 바꿨어요' : '성도들에게 공개했어요',
          )
        }
        onDelete={(m) => void handleDelete(m)}
        onViewPublic={() => navigate('/news?tab=council')}
        onImportLegacy={() => void handleImport()}
        importing={importLegacy.isPending}
      />

      {composer && (
        <CouncilComposer
          key={composer.edit?.id ?? 'new'}
          initial={composer.edit}
          onClose={() => setComposer(null)}
          onSave={(p) => void save(p)}
          saving={create.isPending || update.isPending}
        />
      )}
    </>
  )
}

export default CouncilManagement
