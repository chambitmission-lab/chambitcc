// 당회 결정 올리기·고치기 — 2단 작성 모달(왼쪽 입력 / 오른쪽 성도 화면 그대로)
//
// 제목은 보통 비워 둔다 — 회의일·정기/임시로 "○월 정기 당회 결정사항"이 만들어진다(형식 밖 모임만 직접).
// 결정사항은 한 줄씩 칸으로 받고, 회의록에서 통째로 붙여넣으면 "1. …" 번호대로 나눠 준다.
import { useMemo, useState, type FormEvent } from 'react'
import AdminComposerShell from './AdminComposerShell'
import DatePicker from '../../../components/common/DatePicker'
import { ComposerFooter, inputCls } from './AdminFormBits'
import { I } from './deskBits'
import { DESK_IC } from './deskIcons'
import { CouncilMeetingCard } from '../../News/components/CouncilSection'
import {
  COUNCIL_KIND_LABEL,
  councilTitle,
  splitCouncilItems,
  type CouncilItem,
  type CouncilKind,
  type CouncilMeeting,
  type CouncilPayload,
} from '../../../types/council'

const IC = { ...DESK_IC, up: <path d="M18 15l-6-6-6 6" />, paste: <><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /></> }

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const Label = ({ children, hint }: { children: string; hint?: string }) => (
  <div className="mb-2 flex items-baseline gap-2">
    <span className="text-[14px] font-bold text-ink-strong">{children}</span>
    {hint && <span className="text-[13px] text-gray-500 dark:text-white/55">{hint}</span>}
  </div>
)

interface Props {
  initial?: CouncilMeeting | null
  onClose: () => void
  onSave: (payload: CouncilPayload) => void
  saving?: boolean
}

const CouncilComposer = ({ initial, onClose, onSave, saving = false }: Props) => {
  const [date, setDate] = useState(initial?.meeting_date ?? today())
  const [kind, setKind] = useState<CouncilKind>(initial?.kind ?? 'regular')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [titleOpen, setTitleOpen] = useState(!!initial?.title)
  const [items, setItems] = useState<CouncilItem[]>(initial?.items.length ? initial.items.map((it) => ({ ...it })) : [{ text: '' }])
  const [note, setNote] = useState(initial?.note ?? '')
  const [published, setPublished] = useState(initial?.is_published ?? true)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [paste, setPaste] = useState('')

  const clean = items.map((it) => ({ text: it.text.trim(), detail: it.detail?.trim() || undefined })).filter((it) => it.text)
  const canSubmit = !saving && !!date && (clean.length > 0 || !!note.trim())

  const preview: CouncilMeeting = useMemo(
    () => ({
      id: initial?.id ?? 0,
      meeting_date: date || today(),
      kind,
      title: titleOpen ? title.trim() || null : null,
      items: clean,
      note: note.trim(),
      views: initial?.views ?? 0,
      is_published: true,
      created_at: initial?.created_at ?? new Date().toISOString(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [date, kind, items, note, title, titleOpen],
  )

  const patch = (i: number, p: Partial<CouncilItem>) => setItems((l) => l.map((it, j) => (j === i ? { ...it, ...p } : it)))
  const move = (i: number, d: -1 | 1) =>
    setItems((l) => {
      const j = i + d
      if (j < 0 || j >= l.length) return l
      const n = [...l]
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })
  const remove = (i: number) => setItems((l) => (l.length === 1 ? [{ text: '' }] : l.filter((_, j) => j !== i)))

  const parsed = useMemo(() => splitCouncilItems(paste), [paste])
  const applyPaste = () => {
    if (!parsed.length) return
    const kept = items.filter((it) => it.text.trim())
    setItems([...kept, ...parsed])
    setPaste('')
    setPasteOpen(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    onSave({
      meeting_date: date,
      kind,
      title: titleOpen ? title.trim() || null : null,
      items: clean,
      note: note.trim(),
      is_published: published,
    })
  }

  const left = (
    <>
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <div>
          <Label>회의일</Label>
          <DatePicker
            value={date}
            onChange={setDate}
            className={`${inputCls} h-[46px] hover:border-brand flex items-center justify-between gap-2 text-left`}
          />
        </div>
        <div>
          <Label>종류</Label>
          <div className="flex p-1 rounded-xl bg-gray-100 dark:bg-white/[0.06] h-[46px]">
            {(['regular', 'special'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                aria-pressed={kind === k}
                className={`px-4 rounded-lg text-[14px] font-bold transition ${
                  kind === k ? 'bg-white dark:bg-white/[0.14] text-ink-strong shadow-sm' : 'text-gray-500 dark:text-white/55'
                }`}
              >
                {COUNCIL_KIND_LABEL[k]}
              </button>
            ))}
          </div>
        </div>
      </div>
      {titleOpen ? (
        <div className="-mt-1">
          <div className="flex items-center justify-between mb-2">
            <Label hint="비우면 자동">제목</Label>
            <button
              type="button"
              onClick={() => {
                setTitleOpen(false)
                setTitle('')
              }}
              className="text-[13px] font-semibold text-gray-500 dark:text-white/55 hover:text-brand"
            >
              자동 제목으로
            </button>
          </div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            placeholder={councilTitle({ meeting_date: date || today(), kind })}
            className={inputCls}
          />
        </div>
      ) : (
        <p className="-mt-2 text-[13.5px] text-gray-600 dark:text-white/60 break-keep">
          제목은 자동으로 <b className="text-ink-strong">{councilTitle({ meeting_date: date || today(), kind })}</b> 이 돼요 ·{' '}
          <button type="button" onClick={() => setTitleOpen(true)} className="font-semibold text-brand hover:underline">
            직접 쓰기
          </button>
        </p>
      )}

      <div>
        <div className="flex items-center justify-between mb-2">
          <Label hint="한 칸에 결정 하나">결정사항</Label>
          <button
            type="button"
            onClick={() => setPasteOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] font-semibold transition ${
              pasteOpen ? 'bg-[var(--brand-soft-strong)] text-brand' : 'text-gray-600 dark:text-white/70 hover:bg-gray-100 dark:hover:bg-white/[0.07]'
            }`}
          >
            <I d={IC.paste} size={15} />
            회의록 붙여넣기
          </button>
        </div>

        {pasteOpen && (
          <div className="mb-3 rounded-2xl border border-dashed border-[var(--brand-glow)] bg-[var(--brand-soft)] p-3">
            <textarea
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              rows={6}
              autoFocus
              placeholder={'1. 12월 성찬식은 12월 20일(주일) 오전 예배에 시행한다\n2. 세례·입교 문답은 12월 13일 오후 2시\n   대상: 세례 4명, 입교 2명'}
              className={`${inputCls} resize-y leading-[1.6]`}
            />
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[13px] text-gray-600 dark:text-white/60 break-keep">
                {paste.trim() ? `${parsed.length}개 결정으로 나눠져요 · 번호 없는 줄은 앞 결정의 덧붙임` : '번호(1. ① -)대로 한 칸씩 나눠 드려요'}
              </span>
              <button
                type="button"
                onClick={applyPaste}
                disabled={!parsed.length}
                className="ml-auto shrink-0 h-9 px-4 rounded-xl bg-brand text-white text-[13.5px] font-bold disabled:opacity-40"
              >
                아래에 넣기
              </button>
            </div>
          </div>
        )}

        <ol className="space-y-2.5">
          {items.map((it, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="shrink-0 mt-2.5 w-6 h-6 rounded-full bg-brand text-white text-[12.5px] font-extrabold grid place-items-center tabular-nums">{i + 1}</span>
              <div className="flex-1 min-w-0 space-y-1.5">
                <textarea
                  value={it.text}
                  onChange={(e) => patch(i, { text: e.target.value })}
                  rows={2}
                  placeholder="결정 내용 — 예) 송구영신예배는 12월 31일 밤 10시 30분"
                  className={`${inputCls} resize-y leading-[1.55]`}
                />
                {it.detail !== undefined ? (
                  <textarea
                    value={it.detail ?? ''}
                    onChange={(e) => patch(i, { detail: e.target.value })}
                    rows={2}
                    placeholder="덧붙임 — 대상·장소·문의 같은 설명"
                    className={`${inputCls} resize-y leading-[1.55] !text-[13.5px] bg-gray-50 dark:bg-white/[0.02]`}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => patch(i, { detail: '' })}
                    className="text-[13px] font-semibold text-gray-500 dark:text-white/55 hover:text-brand"
                  >
                    + 덧붙임 설명
                  </button>
                )}
              </div>
              <div className="shrink-0 flex flex-col gap-0.5 pt-1">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="w-8 h-7 grid place-items-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/[0.07] disabled:opacity-25" aria-label="위로">
                  <I d={IC.up} size={15} />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} className="w-8 h-7 grid place-items-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-white/[0.07] disabled:opacity-25" aria-label="아래로">
                  <I d={IC.down} size={15} />
                </button>
                <button type="button" onClick={() => remove(i)} className="w-8 h-7 grid place-items-center rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10" aria-label="이 결정 지우기">
                  <I d={IC.close} size={14} />
                </button>
              </div>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => setItems((l) => [...l, { text: '' }])}
          className="mt-3 w-full h-11 rounded-xl border border-dashed border-gray-300 dark:border-white/15 text-[14px] font-semibold text-gray-600 dark:text-white/65 hover:border-brand hover:text-brand transition-colors inline-flex items-center justify-center gap-1.5"
        >
          <I d={IC.plus} size={16} />
          결정 추가
        </button>
      </div>

      <div>
        <Label hint="선택">메모</Label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="기도 부탁이나 항목으로 나누기 어려운 내용"
          className={`${inputCls} resize-y leading-[1.6]`}
        />
      </div>

      <label className="flex items-center gap-3 rounded-2xl bg-gray-50 dark:bg-white/[0.04] px-4 py-3 cursor-pointer">
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="w-5 h-5 accent-[var(--brand)]" />
        <span>
          <span className="block text-[14px] font-bold text-ink-strong">바로 공개</span>
          <span className="block text-[13px] text-gray-600 dark:text-white/60">끄면 저장만 해 두고 성도 화면엔 안 보여요</span>
        </span>
      </label>
    </>
  )

  const right = (
    <div>
      <div className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-gray-500 dark:text-white/55">
        <I d={IC.eye} size={15} />
        성도에게 이렇게 보여요
      </div>
      <CouncilMeetingCard meeting={preview} eyebrow={initial ? '당회소식' : '가장 최근 당회'} />
    </div>
  )

  return (
    <AdminComposerShell
      title={initial ? '당회 결정 고치기' : '당회 결정 올리기'}
      onClose={onClose}
      closeOnBackdrop={false}
      as="form"
      onSubmit={submit}
      columns={[left, right]}
      gridCols="lg:grid-cols-[1.05fr_1fr]"
      footer={<ComposerFooter onClose={onClose} canSubmit={canSubmit} submitting={saving} submitLabel={initial ? '고친 내용 저장' : '올리기'} />}
    />
  )
}

export default CouncilComposer
