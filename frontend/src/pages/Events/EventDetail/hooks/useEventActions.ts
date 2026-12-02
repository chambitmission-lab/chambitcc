import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { eventKeys } from '../../../../hooks/useEvents'
import { attendEvent, cancelAttendance } from '../../../../api/event'
import type { AttendanceStatus } from '../../../../types/event'
import type { Translation } from '../../../../locales'
import { showToast } from '../../../../utils/toast'
import { tokenStore } from '../../../../utils/tokenStore'

export const useEventActions = (eventId: number, refresh: () => void, t: Translation) => {
  const navigate = useNavigate()
  const isLoggedIn = !!tokenStore.getAccess()
  const queryClient = useQueryClient()
  // 달력(/events)의 '내 일정' 동그라미는 목록 응답의 내 참석 상태로 그린다 — 응답이 바뀌면 목록도 새로 받게 한다
  const refreshAll = () => {
    refresh()
    void queryClient.invalidateQueries({ queryKey: eventKeys.lists() })
  }

  const handleAttend = async (status: AttendanceStatus) => {
    if (!isLoggedIn) {
      showToast(t.loginRequired, 'error')
      navigate('/login')
      return
    }

    try {
      await attendEvent(eventId, { status })
      showToast(t.attendSuccess, 'success')
      refreshAll()
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.error, 'error')
    }
  }

  const handleCancelAttendance = async () => {
    if (!isLoggedIn) return

    try {
      await cancelAttendance(eventId)
      showToast(t.cancelSuccess, 'success')
      refreshAll()
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.error, 'error')
    }
  }

  return {
    isLoggedIn,
    handleAttend,
    handleCancelAttendance,
  }
}
