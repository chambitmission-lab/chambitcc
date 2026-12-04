// 안내 데스크 — 명단 투표 현장에서 선관위원이 쓰는 칸.
//
// 이름(또는 번호 뒷자리)으로 찾아 한 분의 상태를 문장으로 보여 주고, 할 일 버튼을 단다:
//   - 입장 풀기: 휴대폰을 바꿨거나 다른 사람이 먼저 들어간 경우. 예전 휴대폰은 바로 못 쓰게 된다
//     (투표 기록은 사람에게 남아 같은 투표를 두 번 할 수는 없다).
//   - 투표용지 드리기: 휴대폰이 없거나 안 되는 분 — 지금 열린 투표 모두에 종이 용지를 기록한다.
// 현황판 오른쪽 칸과 스크린 화면의 '안내 데스크' 탭이 같은 컴포넌트를 쓴다.
import { useState } from 'react'
import {
  useGuestPaper,
  useGuestRoster,
  useResetAllGuestEntries,
  useResetGuestEntry,
} from '../../../../hooks/useElectionGuest'
import type { ElectionGuest } from '../../../../types/election'
import { confirmDialog } from '../../../../utils/confirmDialog'
import { showToast } from '../../../../utils/toast'

const statusLine = (g: ElectionGuest, openCount: number): string => {
  const parts: string[] = []
  if (!g.phone_tail) parts.push('전화번호 없음 — 종이 투표 대상')
  else parts.push(g.entered ? '휴대폰으로 입장함' : '아직 입장 안 함')
  if (openCount) {
    if (g.voted_election_ids.length) parts.push(`휴대폰 투표 ${g.voted_election_ids.length}/${openCount}`)
    if (g.paper_election_ids.length) parts.push(`종이 용지 받음 ${g.paper_election_ids.length}/${openCount}`)
  }
  return parts.join(' · ')
}

export const GuestDeskPanel = ({ assemblyId, large = false }: { assemblyId: number; large?: boolean }) => {
  const { data: roster } = useGuestRoster(assemblyId, true)
  const [q, setQ] = useState('')
  const reset = useResetGuestEntry(assemblyId, {
    onSuccess: () => showToast('입장을 풀었어요. 새 휴대폰으로 다시 입장하시면 돼요', 'success'),
    onError: (e) => showToast(e.message, 'error'),
  })
  const resetAll = useResetAllGuestEntries(assemblyId, {
    onSuccess: () => showToast('입장을 모두 풀었어요. 이제 처음부터 다시 입장하시면 돼요', 'success'),
    onError: (e) => showToast(e.message, 'error'),
  })
  const paper = useGuestPaper(assemblyId, {
    onSuccess: (r, vars) => {
      if (vars.cancel) return showToast('투표용지 교부를 되돌렸어요', 'success')
      if (r.done.length && !r.skipped.length) return showToast(`투표용지 ${r.done.length}장을 드리세요`, 'success')
      if (r.done.length) {
        return showToast(
          `${r.done.map((d) => d.title).join(' · ')} 용지만 드리세요 (${r.skipped.map((s) => `${s.title}: ${s.reason}`).join(' / ')})`,
          'info'
        )
      }
      showToast(r.skipped.map((s) => `${s.title}: ${s.reason}`).join(' / ') || '드릴 용지가 없어요', 'error')
    },
    onError: (e) => showToast(e.message, 'error'),
  })

  const openCount = roster?.open_election_ids.length ?? 0
  const query = q.trim().replace(/\s+/g, '')
  const matches =
    roster && query
      ? roster.guests
          .filter((g) => g.name.includes(query) || (/^\d+$/.test(query) && g.phone_tail?.endsWith(query)))
          .slice(0, 10)
      : []

  const confirmReset = async (g: ElectionGuest) => {
    const ok = await confirmDialog({
      title: `${g.name} 님의 입장을 풀까요?`,
      message: '지금 들어와 있는 휴대폰은 바로 못 쓰게 돼요. 본인 확인을 한 뒤에 눌러 주세요.',
      confirmText: '입장 풀기',
    })
    if (ok) reset.mutate(g.id)
  }

  const confirmResetAll = async () => {
    const ok = await confirmDialog({
      title: `입장한 ${roster?.entered ?? 0}명을 모두 풀까요?`,
      message: '연습으로 들어온 기록을 비울 때 써요. 들어와 있던 휴대폰은 모두 처음부터 다시 입장해야 해요.',
      confirmText: '모두 풀기',
    })
    if (ok) resetAll.mutate()
  }

  const t = large
    ? { title: 'text-[20px]', body: 'text-[16px]', name: 'text-[19px]', btn: 'h-12 px-4 text-[15px]', input: 'h-14 text-[19px]' }
    : { title: 'text-[17px]', body: 'text-[14px]', name: 'text-[16.5px]', btn: 'h-11 px-3.5 text-[15px]', input: 'h-12 text-[16px]' }

  return (
    <section className="rounded-2xl p-4 bg-white dark:bg-card-dark border border-gray-200/70 dark:border-white/[0.07]">
      <h3 className={`${t.title} font-extrabold text-ink-strong`}>안내 데스크</h3>
      {roster ? (
        <p className={`mt-1 ${t.body} text-ink-muted tabular-nums`}>
          명단 {roster.total}명 · 입장 <b className="text-ink-strong">{roster.entered}</b>명
          {roster.no_phone ? ` · 번호 없는 분 ${roster.no_phone}명` : ''}
          {openCount ? ` · 지금 열린 투표 ${openCount}개` : ' · 열린 투표 없음'}
        </p>
      ) : null}
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="이름이나 번호 뒷자리로 찾기"
        className={`mt-3 w-full px-3.5 rounded-xl border border-gray-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.03] ${t.input} text-ink-strong focus:outline-none focus:border-brand`}
      />
      {query && !matches.length ? (
        <p className={`mt-3 ${t.body} text-ink-muted`}>명단에 없어요. 이름을 다시 확인해 주세요.</p>
      ) : null}
      {/* 연습 뒤 정리용 — 투표가 열려 있을 땐 숨긴다(서버도 거절). 실수로 누르지 않게 작게, 검색 결과와 떨어뜨려 둔다 */}
      {roster && roster.entered > 0 && !openCount && !query ? (
        <div className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 ${t.body} text-ink-muted`}>
          <span className="break-keep">연습으로 들어온 기록을 비우려면</span>
          <button
            type="button"
            disabled={resetAll.isPending}
            onClick={() => void confirmResetAll()}
            className={`${t.btn} rounded-xl border border-gray-200 dark:border-white/[0.12] font-bold text-ink-strong hover:border-red-400 hover:text-red-500 disabled:opacity-50`}
          >
            입장 모두 풀기
          </button>
        </div>
      ) : null}
      <div className="mt-2 divide-y divide-gray-100 dark:divide-white/[0.06]">
        {matches.map((g) => {
          const canPaper = openCount > 0 && g.voted_election_ids.length + g.paper_election_ids.length < openCount
          return (
            <div key={g.id} className="py-3">
              <p className={`${t.name} font-bold text-ink-strong`}>
                {g.name} <span className="text-ink-muted font-semibold tabular-nums">{g.phone_tail ? `···${g.phone_tail}` : ''}</span>
              </p>
              <p className={`mt-0.5 ${t.body} text-ink-muted`}>{statusLine(g, openCount)}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {g.entered ? (
                  <button
                    type="button"
                    disabled={reset.isPending}
                    onClick={() => void confirmReset(g)}
                    className={`${t.btn} rounded-xl border border-gray-200 dark:border-white/[0.12] font-bold text-ink-strong hover:border-brand disabled:opacity-50`}
                  >
                    입장 풀기 (휴대폰 바꾸기)
                  </button>
                ) : null}
                {canPaper ? (
                  <button
                    type="button"
                    disabled={paper.isPending}
                    onClick={() => paper.mutate({ guestId: g.id })}
                    className={`${t.btn} rounded-xl bg-brand text-white font-bold disabled:opacity-50`}
                  >
                    투표용지 드리기
                  </button>
                ) : null}
                {g.paper_election_ids.length ? (
                  <button
                    type="button"
                    disabled={paper.isPending}
                    onClick={() => paper.mutate({ guestId: g.id, cancel: true })}
                    className={`${t.btn} rounded-xl font-semibold text-ink-muted hover:text-red-500 disabled:opacity-50`}
                  >
                    용지 되돌리기
                  </button>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
