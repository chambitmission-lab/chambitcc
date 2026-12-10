// "이번 주 고친 것들" — 최근 7일 동안 '고쳤어요'로 처리한 의견을 묶어 전체 공지(알림함)로 올린다.
// 성도가 "말하면 고쳐진다"를 느끼게 하는 게 목적. 보낸 사람 이름은 싣지 않는다(몇 분이 알려 주셨는지만).
// 초안은 성도가 쓴 문장 첫 줄로 만들고, 관리자가 고쳐 쓴 뒤 올린다.
import { useMemo, useState, type FormEvent } from 'react'
import AdminComposerShell from './AdminComposerShell'
import { ComposerFooter, inputCls } from './AdminFormBits'
import type { FeedbackAdminItem } from '../../../types/feedback'
import { WEEKLY_FIXED_DAYS, buildWeeklyDraft, firstLine, recentlyFixed } from './weeklyFixed'

interface Props {
  items: FeedbackAdminItem[]
  onClose: () => void
  onPublish: (title: string, content: string) => Promise<boolean>
  publishing: boolean
}

const WeeklyFixedComposer = ({ items, onClose, onPublish, publishing }: Props) => {
  const fixed = useMemo(() => recentlyFixed(items), [items])
  const [picked, setPicked] = useState<Set<number>>(() => new Set(fixed.map((f) => f.id)))
  const pickedItems = fixed.filter((f) => picked.has(f.id))
  const [draft, setDraft] = useState(() => buildWeeklyDraft(pickedItems))
  const [edited, setEdited] = useState(false)

  const toggle = (id: number) => {
    const next = new Set(picked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
    // 손으로 고치기 전이면 고른 것에 맞춰 초안을 다시 만든다
    if (!edited) setDraft(buildWeeklyDraft(fixed.filter((f) => next.has(f.id))))
  }

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (await onPublish(draft.title.trim(), draft.content.trim())) onClose()
  }

  const canSubmit = pickedItems.length > 0 && draft.title.trim().length > 0 && draft.content.trim().length > 0

  const left = (
    <div className="space-y-3">
      <p className="text-[14px] text-gray-600 dark:text-white/65 break-keep">
        최근 {WEEKLY_FIXED_DAYS}일 동안 <b className="text-ink-strong">고쳤어요</b>로 처리한 의견이에요. 공지에 넣을 것만 골라 주세요.
      </p>
      {fixed.length === 0 ? (
        <p className="py-10 text-center text-[14.5px] text-gray-500 dark:text-white/55">이번 주에 고친 의견이 아직 없어요</p>
      ) : (
        fixed.map((f) => (
          <label
            key={f.id}
            className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
              picked.has(f.id) ? 'border-brand bg-[var(--brand-soft)]' : 'border-gray-200 dark:border-white/[0.09]'
            }`}
          >
            <input type="checkbox" className="shrink-0 mt-1 w-5 h-5 accent-[var(--brand)]" checked={picked.has(f.id)} onChange={() => toggle(f.id)} />
            <span className="min-w-0">
              <span className="block text-[14.5px] font-semibold text-ink-strong break-words">{firstLine(f.content, 90)}</span>
              {f.admin_reply && (
                <span className="block mt-0.5 text-[13px] text-gray-500 dark:text-white/55 line-clamp-2">답장: {f.admin_reply}</span>
              )}
            </span>
          </label>
        ))
      )}
    </div>
  )

  const right = (
    <div className="space-y-3">
      <label className="block">
        <span className="block mb-1.5 text-[13.5px] font-bold text-ink-strong">제목</span>
        <input
          className={inputCls}
          value={draft.title}
          maxLength={200}
          onChange={(e) => {
            setEdited(true)
            setDraft({ ...draft, title: e.target.value })
          }}
        />
      </label>
      <label className="block">
        <span className="flex items-center mb-1.5 text-[13.5px] font-bold text-ink-strong">
          내용
          {edited && (
            <button
              type="button"
              onClick={() => {
                setEdited(false)
                setDraft(buildWeeklyDraft(pickedItems))
              }}
              className="ml-auto text-[12.5px] font-semibold text-brand"
            >
              초안으로 되돌리기
            </button>
          )}
        </span>
        <textarea
          className={`${inputCls} min-h-[300px] leading-relaxed resize-y`}
          value={draft.content}
          onChange={(e) => {
            setEdited(true)
            setDraft({ ...draft, content: e.target.value })
          }}
        />
      </label>
      <p className="text-[13px] text-gray-500 dark:text-white/55 break-keep">
        모든 성도의 알림함에 공지로 올라가요(팝업은 띄우지 않아요). 누르면 "의견 보내기" 화면으로 가요. 보낸 분 이름은 들어가지 않아요.
      </p>
    </div>
  )

  return (
    <AdminComposerShell
      title="이번 주 고친 것 알리기"
      onClose={onClose}
      closeOnBackdrop={false}
      as="form"
      onSubmit={submit}
      columns={[left, right]}
      gridCols="lg:grid-cols-[1fr_1.1fr]"
      footer={
        <ComposerFooter
          onClose={onClose}
          canSubmit={canSubmit}
          submitting={publishing}
          submitLabel="알림함에 올리기"
          submittingLabel="올리는 중..."
        />
      }
    />
  )
}

export default WeeklyFixedComposer
