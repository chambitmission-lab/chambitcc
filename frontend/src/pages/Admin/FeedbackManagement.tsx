// 의견 데스크 (admin, /admin/feedback)
// Single Responsibility: 성도 의견 조회와 처리(상태·답장·알림)·삭제 액션. 화면은 FeedbackDesk.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { showToast } from '../../utils/toast'
import { confirmDialog } from '../../utils/confirmDialog'
import { can } from '../../utils/access'
import { adminKeys, feedbackKeys, notificationKeys } from '../../hooks/queryKeys'
import { deleteAdminFeedback, fetchAdminFeedback, updateAdminFeedback } from '../../api/feedback'
import type { FeedbackAdminItem, FeedbackAdminList, FeedbackAdminPatch } from '../../types/feedback'
import FeedbackDesk from './components/FeedbackDesk'
import WeeklyFixedComposer from './components/WeeklyFixedComposer'
import { recentlyFixed } from './components/weeklyFixed'
import { createNotification } from '../../api/notification'

const FeedbackManagement = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const admin = can('admin:access')
  const queryClient = useQueryClient()
  const initialId = Number(params.get('id')) || null

  useEffect(() => {
    if (!admin) {
      showToast('관리자 권한이 필요합니다', 'error')
      navigate('/')
    }
  }, [admin, navigate])

  const list = useQuery({
    queryKey: feedbackKeys.admin(),
    queryFn: fetchAdminFeedback,
    enabled: admin,
    refetchOnMount: 'always',
  })

  useEffect(() => {
    if (list.isError) showToast('의견을 불러오지 못했어요', 'error')
  }, [list.isError])

  const afterChange = () => {
    // 메뉴·관리자 홈의 '새 의견 N' 배지가 바로 줄어야 한다
    void queryClient.invalidateQueries({ queryKey: adminKeys.menuStatus() })
  }

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: FeedbackAdminPatch }) => updateAdminFeedback(id, patch),
    onSuccess: (row) => {
      queryClient.setQueryData<FeedbackAdminList>(feedbackKeys.admin(), (prev) => {
        if (!prev) return prev
        const old = prev.items.find((f) => f.id === row.id)
        const counts = { ...prev.counts }
        if (old && old.status !== row.status) {
          counts[old.status] = Math.max(0, counts[old.status] - 1)
          counts[row.status] = (counts[row.status] ?? 0) + 1
        }
        return { items: prev.items.map((f) => (f.id === row.id ? row : f)), counts }
      })
      afterChange()
    },
  })

  const remove = useMutation({
    mutationFn: (id: number) => deleteAdminFeedback(id),
    onSuccess: (_, id) => {
      queryClient.setQueryData<FeedbackAdminList>(feedbackKeys.admin(), (prev) =>
        prev ? { ...prev, items: prev.items.filter((f) => f.id !== id) } : prev,
      )
      afterChange()
    },
  })

  // 이번 주 고친 것 — 전체 공지(알림함)로 올린다. 팝업·푸시는 하지 않는다
  const [weeklyOpen, setWeeklyOpen] = useState(false)
  const weeklyFixed = useMemo(() => recentlyFixed(list.data?.items ?? []), [list.data])
  const publish = useMutation({
    mutationFn: ({ title, content }: { title: string; content: string }) =>
      createNotification({ title, content, is_active: true, is_popup: false, link_url: '/feedback' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  })
  const handlePublish = async (title: string, content: string): Promise<boolean> => {
    try {
      await publish.mutateAsync({ title, content })
      showToast('모든 성도의 알림함에 올렸어요', 'success')
      return true
    } catch (err) {
      showToast(err instanceof Error ? err.message : '올리지 못했어요', 'error')
      return false
    }
  }

  const handleSave = async (f: FeedbackAdminItem, patch: FeedbackAdminPatch): Promise<boolean> => {
    try {
      await update.mutateAsync({ id: f.id, patch })
      showToast(patch.notify ? `저장하고 ${f.user_name}님께 알렸어요` : '저장했어요', 'success')
      return true
    } catch (err) {
      showToast(err instanceof Error ? err.message : '저장하지 못했어요', 'error')
      return false
    }
  }

  const handleDelete = async (f: FeedbackAdminItem) => {
    if (
      !(await confirmDialog({
        title: '의견 삭제',
        message: `${f.user_name}님의 의견을 지울까요?`,
        description: '지우면 보낸 분의 "내가 보낸 의견"에서도 사라져요. 끝난 의견은 지우지 않고 두는 편이 좋아요.',
        confirmText: '네, 지울게요',
      }))
    )
      return
    try {
      await remove.mutateAsync(f.id)
      showToast('지웠어요', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : '삭제하지 못했어요', 'error')
    }
  }

  return (
    <>
    <FeedbackDesk
      // 데이터가 오면 한 번 다시 그려 ?id= 로 고른 의견이 걸러지지 않게 탭을 맞춘다
      key={list.data ? 'ready' : 'loading'}
      items={list.data?.items ?? []}
      loading={list.isPending && !list.data}
      onBack={() => navigate(-1)}
      initialId={initialId}
      saving={update.isPending}
      onSave={handleSave}
      onDelete={(f) => void handleDelete(f)}
      onOpenPage={(path) => navigate(path)}
      weeklyFixedCount={weeklyFixed.length}
      onAnnounceWeekly={() => setWeeklyOpen(true)}
    />
    {weeklyOpen && (
      <WeeklyFixedComposer
        items={list.data?.items ?? []}
        onClose={() => setWeeklyOpen(false)}
        onPublish={handlePublish}
        publishing={publish.isPending}
      />
    )}
    </>
  )
}

export default FeedbackManagement
