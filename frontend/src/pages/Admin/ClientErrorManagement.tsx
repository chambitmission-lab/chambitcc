// 화면 건강 (admin, /admin/client-errors)
// Single Responsibility: 성도 기기 화면 오류 묶음 조회와 처리(고쳤어요·무시·다시 살펴보기)·삭제. 화면은 ClientErrorDesk.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { showToast } from '../../utils/toast'
import { confirmDialog } from '../../utils/confirmDialog'
import { can } from '../../utils/access'
import { adminKeys, clientErrorKeys } from '../../hooks/queryKeys'
import { deleteClientError, fetchClientErrors, updateClientError } from '../../api/clientError'
import { type ClientErrorAdminList, type ClientErrorGroup, type ClientErrorStatus } from '../../types/clientError'
import ClientErrorDesk from './components/ClientErrorDesk'

const MOVED_TOAST: Record<ClientErrorStatus, string> = {
  fixed: "'고쳤어요'로 옮겼어요",
  ignored: "'무시'로 옮겼어요",
  open: "'살펴볼 것'으로 다시 올렸어요",
}

const ClientErrorManagement = () => {
  const navigate = useNavigate()
  const admin = can('admin:access')
  const queryClient = useQueryClient()
  const [days, setDays] = useState(7)

  useEffect(() => {
    if (!admin) {
      showToast('관리자 권한이 필요합니다', 'error')
      navigate('/')
    }
  }, [admin, navigate])

  const list = useQuery({
    queryKey: clientErrorKeys.admin(days),
    queryFn: () => fetchClientErrors(days),
    enabled: admin,
    refetchOnMount: 'always',
    placeholderData: (prev) => prev,
  })

  useEffect(() => {
    if (list.isError) showToast('화면 오류를 불러오지 못했어요', 'error')
  }, [list.isError])

  const afterChange = () => {
    // 메뉴·관리자 홈의 '살펴볼 오류 N' 배지가 바로 줄어야 한다
    void queryClient.invalidateQueries({ queryKey: adminKeys.menuStatus() })
  }

  const update = useMutation({
    mutationFn: ({ id, status }: { id: number; status: ClientErrorStatus }) => updateClientError(id, status),
    onSuccess: (row) => {
      // 다른 기간의 목록은 다음에 열 때 새로 받는다 — 지금 기간만 바로 고친다
      queryClient.setQueryData<ClientErrorAdminList>(clientErrorKeys.admin(days), (prev) =>
        prev ? { ...prev, items: prev.items.map((g) => (g.id === row.id ? { ...g, status: row.status, fixed_version: row.fixed_version, handled_by_name: row.handled_by_name } : g)) } : prev,
      )
      void queryClient.invalidateQueries({ queryKey: clientErrorKeys.all, refetchType: 'none' })
      afterChange()
    },
  })

  const remove = useMutation({
    mutationFn: (id: number) => deleteClientError(id),
    onSuccess: (_, id) => {
      queryClient.setQueryData<ClientErrorAdminList>(clientErrorKeys.admin(days), (prev) =>
        prev ? { ...prev, items: prev.items.filter((g) => g.id !== id) } : prev,
      )
      void queryClient.invalidateQueries({ queryKey: clientErrorKeys.all, refetchType: 'none' })
      afterChange()
    },
  })

  const handleSetStatus = async (g: ClientErrorGroup, status: ClientErrorStatus) => {
    try {
      await update.mutateAsync({ id: g.id, status })
      showToast(MOVED_TOAST[status], 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '저장하지 못했어요', 'error')
    }
  }

  const handleDelete = async (g: ClientErrorGroup) => {
    if (
      !(await confirmDialog({
        title: '오류 기록 삭제',
        message: '이 오류 기록을 지울까요?',
        description: '다시 나면 새 오류로 처음부터 쌓여요. 고친 오류는 지우지 말고 "고쳤어요"로 두는 편이 좋아요.',
        confirmText: '네, 지울게요',
      }))
    )
      return
    try {
      await remove.mutateAsync(g.id)
      showToast('지웠어요', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '삭제하지 못했어요', 'error')
    }
  }

  return (
    <ClientErrorDesk
      items={list.data?.items ?? []}
      summary={list.data?.summary ?? null}
      loading={list.isPending && !list.data}
      days={days}
      onDaysChange={setDays}
      onBack={() => navigate(-1)}
      saving={update.isPending}
      onSetStatus={(g, s) => void handleSetStatus(g, s)}
      onDelete={(g) => void handleDelete(g)}
      onOpenPage={(path) => navigate(path)}
    />
  )
}

export default ClientErrorManagement
