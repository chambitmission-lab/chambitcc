// /#/dev/group-meeting — 기도방 '모임 만들기' 시트를 로그인 없이 확인(닫으면 다시 열기 버튼)
import { useState } from 'react'
import CreateGroupMeetingModal from '../../components/group/CreateGroupMeetingModal'

const GroupMeetingPreview = () => {
  const [open, setOpen] = useState(true)
  return (
    <div className="min-h-screen p-6">
      <button type="button" onClick={() => setOpen(true)} className="rounded-full bg-brand px-5 py-3 font-bold text-white">
        모임 만들기 열기
      </button>
      <CreateGroupMeetingModal isOpen={open} onClose={() => setOpen(false)} groupId={0} groupName="별빛 기도단" />
    </div>
  )
}

export default GroupMeetingPreview
