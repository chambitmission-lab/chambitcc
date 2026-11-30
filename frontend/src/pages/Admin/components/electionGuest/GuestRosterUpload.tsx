// 명단 투표 — 엑셀 명단 올리기 (공동의회 편집기 오른쪽 칸).
//
// 엑셀(.xlsx)·CSV 파일을 고르거나, 엑셀에서 두 칸(이름·전화번호)을 복사해 붙여 넣는다.
// 읽은 즉시 "몇 명 · 번호 없는 분 · 겹치는 줄"을 보여 주고, 겹치는 줄이 있으면 저장을 막는다.
// 엑셀 읽기 라이브러리는 이 화면에서 파일을 고를 때만 받는다(관리자 외에는 내려받지 않는다).
import { useRef, useState } from 'react'
import type { GuestRoster, GuestRow } from '../../../../types/election'
import { showToast } from '../../../../utils/toast'
import { checkRoster, phoneTail, rowsFromTable, rowsFromText } from './guestRosterParse'

const ghostBtn =
  'px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/[0.1] text-[13px] font-semibold text-ink-muted hover:border-brand hover:text-brand transition-colors disabled:opacity-50'

const readFile = async (file: File): Promise<GuestRow[]> => {
  if (/\.csv$/i.test(file.name) || file.type === 'text/csv') {
    return rowsFromText(await file.text())
  }
  const { readSheet } = await import('read-excel-file/browser')
  return rowsFromTable(await readSheet(file))
}

export const GuestRosterUpload = ({
  rows,
  onChange,
  saved,
}: {
  /** 올릴 명단 — null 이면 아직 새로 읽지 않았다(저장된 명단 그대로) */
  rows: GuestRow[] | null
  onChange: (rows: GuestRow[] | null) => void
  /** 저장된 명단 현황 (고치기일 때) */
  saved?: GuestRoster
}) => {
  const fileRef = useRef<HTMLInputElement>(null)
  const [pasting, setPasting] = useState(false)
  const [paste, setPaste] = useState('')
  const [reading, setReading] = useState(false)
  const check = rows ? checkRoster(rows) : null

  const pick = async (file: File | undefined) => {
    if (!file) return
    setReading(true)
    try {
      const read = await readFile(file)
      if (!read.length) showToast('파일에서 이름을 찾지 못했어요. 첫 칸에 이름, 둘째 칸에 전화번호를 넣어 주세요', 'error')
      else onChange(read)
    } catch {
      showToast('파일을 읽지 못했어요. 엑셀(.xlsx)이나 CSV 파일인지 확인해 주세요', 'error')
    } finally {
      setReading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const applyPaste = () => {
    const read = rowsFromText(paste)
    if (!read.length) return showToast('붙여 넣은 내용에서 이름을 찾지 못했어요', 'error')
    onChange(read)
    setPasting(false)
    setPaste('')
  }

  return (
    <div className="space-y-3">
      <div className="px-3.5 py-3 rounded-xl bg-[var(--brand-soft)] text-[12.5px] text-ink leading-relaxed break-keep">
        앱 계정이 없어도 투표할 수 있어요. 성도는 스크린의 QR을 찍고 <b>이름 + 전화번호 뒷자리 4자리</b>로 들어와요.
        엑셀 첫 줄에 <b>이름 · 전화번호</b> 칸이 있으면 알아서 찾아요.
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => fileRef.current?.click()} disabled={reading} className={ghostBtn}>
          {reading ? '읽는 중…' : '엑셀 파일 고르기'}
        </button>
        <button type="button" onClick={() => setPasting((v) => !v)} className={ghostBtn}>
          {pasting ? '붙여넣기 닫기' : '엑셀에서 복사해 붙여넣기'}
        </button>
        {rows ? (
          <button type="button" onClick={() => onChange(null)} className={ghostBtn}>
            {saved?.total ? '저장된 명단으로 되돌리기' : '비우기'}
          </button>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="hidden"
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </div>

      {pasting ? (
        <div>
          <textarea
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            rows={6}
            placeholder={'이름\t전화번호\n김영희\t010-1234-5678'}
            className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.03] text-[13px] text-ink-strong font-mono focus:outline-none focus:border-brand"
          />
          <button type="button" onClick={applyPaste} className="mt-1.5 px-4 py-2 rounded-xl bg-brand text-white text-[13px] font-bold">
            이 내용으로 명단 만들기
          </button>
        </div>
      ) : null}

      {check && rows ? (
        <div className="rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-card-dark p-4">
          <p className="text-[15px] font-extrabold text-ink-strong">
            새 명단 <span className="text-brand tabular-nums">{check.total}</span>명
            {saved?.total ? <span className="text-[12.5px] font-semibold text-ink-muted"> (지금 저장된 {saved.total}명을 바꿔요)</span> : null}
          </p>
          <ul className="mt-1.5 space-y-0.5 text-[12.5px] text-ink-muted">
            {check.noPhone ? (
              <li>
                전화번호가 없는 분 <b className="text-amber-600 dark:text-amber-300 tabular-nums">{check.noPhone}</b>명 — 앱으로는 못
                들어와요. 안내 데스크에서 종이 투표용지를 드려요.
              </li>
            ) : null}
            {check.sameName ? (
              <li>
                같은 이름 <b className="tabular-nums">{check.sameName}</b>쌍 — 전화번호 뒷자리로 갈라요.
              </li>
            ) : null}
            {saved?.entered ? <li>이미 입장한 {saved.entered}명은 이름·번호가 같으면 그대로 입장해 있어요.</li> : null}
          </ul>
          {check.problems.length ? (
            <div className="mt-2.5 px-3 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-[12.5px] text-rose-700 dark:text-rose-200 leading-relaxed">
              <p className="font-bold">고쳐야 저장할 수 있어요</p>
              <ul className="mt-1 list-disc pl-4">
                {check.problems.slice(0, 6).map((p) => (
                  <li key={p}>{p}</li>
                ))}
                {check.problems.length > 6 ? <li>외 {check.problems.length - 6}건</li> : null}
              </ul>
            </div>
          ) : null}
          <div className="mt-3 max-h-[260px] overflow-y-auto divide-y divide-gray-100 dark:divide-white/[0.05]">
            {rows.slice(0, 200).map((r, i) => (
              <div key={`${i}-${r.name}`} className="flex items-center gap-3 py-1.5 text-[13px]">
                <span className="w-9 shrink-0 text-right text-ink-muted tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 font-semibold text-ink-strong truncate">{r.name || '(이름 없음)'}</span>
                <span className="shrink-0 text-ink-muted tabular-nums">{phoneTail(r.phone) ? `···${phoneTail(r.phone)}` : '번호 없음'}</span>
              </div>
            ))}
            {rows.length > 200 ? <p className="py-2 text-[12px] text-ink-muted">외 {rows.length - 200}명</p> : null}
          </div>
        </div>
      ) : saved?.total ? (
        <div className="rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white dark:bg-card-dark p-4">
          <p className="text-[15px] font-extrabold text-ink-strong">
            저장된 명단 <span className="text-brand tabular-nums">{saved.total}</span>명
          </p>
          <p className="mt-1 text-[12.5px] text-ink-muted">
            입장 {saved.entered}명 · 번호 없는 분 {saved.no_phone}명. 바꾸려면 새 파일을 고르세요 — 이름·번호가 같은 분은
            입장 상태가 그대로 남아요.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 dark:border-white/[0.1] px-4 py-10 text-center">
          <p className="text-[14px] font-semibold text-ink-strong">아직 올린 명단이 없어요</p>
          <p className="mt-1 text-[12.5px] text-ink-muted">교적부에서 이름과 전화번호 두 칸만 있으면 돼요</p>
        </div>
      )}
    </div>
  )
}
