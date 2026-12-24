// 예그리나 방 고치기 (Single Responsibility: 방 만들기·이름·차례·숨기기를 보내고 화면의 방 목록을 맞춘다)
import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { sendYegrinaRoomAction } from '../api/yegrina'
import { applyRoomAction } from '../pages/Yegrina/yegrinaRooms'
import type { YegrinaMeta, YegrinaRoom, YegrinaRoomAction } from '../types/yegrina'
import { showToast } from '../utils/toast'
import { yegrinaKeys } from './queryKeys'

/** 새 방 목록을 돌려준다. 못 했으면 까닭을 알리고 null. demo 는 서버로 보내지 않는다 */
export type RoomSender = (action: YegrinaRoomAction) => Promise<YegrinaRoom[] | null>

export const useYegrinaRoomSender = (demo: boolean): { send: RoomSender; busy: boolean } => {
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const send = useCallback<RoomSender>(
    async (action) => {
      const key = yegrinaKeys.meta()
      const put = (shelf: YegrinaRoom[]) => queryClient.setQueryData<YegrinaMeta>(key, (old) => old && { ...old, shelf })
      const guess = () => applyRoomAction(queryClient.getQueryData<YegrinaMeta>(key)?.shelf ?? [], action)
      // 받는 중이던 옛 목록이 뒤늦게 덮지 않게
      await queryClient.cancelQueries({ queryKey: key })
      if (demo) {
        const shelf = guess()
        put(shelf)
        return shelf
      }
      // 차례는 거듭 누르므로 기다리지 않고 바로 옮긴다
      const moving = action.type === 'order'
      if (moving) put(guess())
      else setBusy(true)
      try {
        const shelf = await sendYegrinaRoomAction(action)
        if (!moving) put(shelf)
        return shelf
      } catch (err) {
        showToast(err instanceof Error ? err.message : '방을 고치지 못했습니다', 'error')
        void queryClient.invalidateQueries({ queryKey: key })
        return null
      } finally {
        if (!moving) setBusy(false)
      }
    },
    [demo, queryClient],
  )
  return { send, busy }
}
