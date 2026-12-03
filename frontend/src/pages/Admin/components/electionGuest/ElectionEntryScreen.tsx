// 스크린용 입장 화면 — 명단 투표 공동의회의 큰 QR (프로젝터에 그대로 띄운다).
//
// QR 에는 /vote?a=공동의회&c=지금 현장 번호 가 들어 있다. 현장 번호는 3분마다 바뀌므로 QR 도 함께 바뀐다
// (서버가 바로 앞 번호까지 받아 줘서, 바뀌는 순간 찍은 분도 들어온다). QR 을 못 쓰는 분은 화면의
// 주소에 들어가 큰 숫자 4자리를 넣는다. 집에서 퍼진 사진은 길어야 6분 안에 못 쓰게 된다.
//
// 위 손잡이: 왼쪽에 '입장 마감', 오른쪽에 스크린 ↔ 안내 데스크·전체 화면·'화면 닫기'. 회중이 보는 화면이라 작게 둔다.
// '입장 마감'과 '화면 닫기'는 이름도 자리도 떼어 놓는다 — 예전엔 '입장 닫기'·'닫기'가 나란히 있어 잘못 누르기 쉬웠다.
// 어르신이 멀리서 읽는 화면이다 — 글씨는 화면 높이(vh)에 맞춰 크게.
import { useMemo, useState } from 'react'
import { renderSVG } from 'uqr'
import { useModalBackButton } from '../../../../hooks/useModalBackButton'
import { useCountdown } from '../../../../hooks/useCountdown'
import { useEntryScreen, useSetEntryOpen } from '../../../../hooks/useElectionGuest'
import { guestVoteUrl } from '../../../../utils/inviteLink'
import { confirmDialog } from '../../../../utils/confirmDialog'
import { showToast } from '../../../../utils/toast'
import { GuestDeskPanel } from './GuestDeskPanel'

interface Props {
  assemblyId: number
  title: string
  onClose: () => void
}

const toolBtn =
  'h-10 px-3.5 rounded-xl text-[14px] font-bold border border-gray-200 dark:border-white/[0.12] bg-white/80 dark:bg-white/[0.04] text-ink-strong hover:border-brand transition-colors disabled:opacity-50'

const formatLeft = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`)

const ElectionEntryScreen = ({ assemblyId, title, onClose }: Props) => {
  useModalBackButton(onClose)
  const [tab, setTab] = useState<'screen' | 'desk'>('screen')
  const { data, dataUpdatedAt } = useEntryScreen(assemblyId)
  const left = useCountdown(data?.seconds_left, dataUpdatedAt)
  const toggle = useSetEntryOpen(assemblyId, {
    onSuccess: (_r, open) => showToast(open ? '현장 입장을 열었어요' : '현장 입장을 마감했어요', 'success'),
    onError: (e) => showToast(e.message, 'error'),
  })

  const code = data?.entry_open ? data.code : null
  const url = guestVoteUrl(assemblyId, code)
  const svg = useMemo(() => (code ? renderSVG(url, { ecc: 'M', border: 1 }) : ''), [url, code])
  // 손으로 칠 주소 — '#/' 없이 쳐도 index.html 의 경로→해시 스크립트가 /#/vote 로 바꿔 준다
  const manualUrl = `${window.location.host}/vote`

  const closeEntry = async () => {
    const ok = await confirmDialog({
      title: '현장 입장을 마감할까요?',
      message: '새로 들어오는 분은 막히고, 이미 들어온 휴대폰은 그대로 투표할 수 있어요.',
      confirmText: '입장 마감',
    })
    if (ok) toggle.mutate(false)
  }

  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.().catch(() => {})
  }

  return (
    <div className="fixed inset-0 z-[130] flex flex-col bg-[#f4f7fb] dark:bg-[#0f1116] text-ink-strong">
      <div className="shrink-0 flex flex-wrap items-center gap-2 px-5 py-3">
        <p className="min-w-0 text-[15px] font-bold text-ink-muted truncate">{title}</p>
        {data?.entry_open ? (
          <button type="button" onClick={() => void closeEntry()} disabled={toggle.isPending} className={toolBtn}>
            입장 마감
          </button>
        ) : null}
        <span className="flex-1" aria-hidden />
        <div className="flex p-1 rounded-xl bg-white/70 dark:bg-white/[0.05] border border-gray-200/70 dark:border-white/[0.08]">
          {(
            [
              ['screen', '스크린'],
              ['desk', '안내 데스크'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-pressed={tab === key}
              className={`h-8 px-3 rounded-lg text-[13.5px] font-bold ${tab === key ? 'bg-brand text-white' : 'text-ink-muted'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={fullscreen} className={`${toolBtn} hidden sm:block`}>
          전체 화면
        </button>
        <button type="button" onClick={onClose} className={toolBtn} aria-label="화면 닫기">
          화면 닫기
        </button>
      </div>

      {tab === 'desk' ? (
        <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-10">
          <div className="max-w-[720px] mx-auto">
            <GuestDeskPanel assemblyId={assemblyId} large />
          </div>
        </div>
      ) : !data ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-10 h-10 border-2 border-gray-200 dark:border-white/20 border-t-brand rounded-full animate-spin" />
        </div>
      ) : !code ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          <p className="text-[clamp(28px,5vh,56px)] font-extrabold tracking-[-0.03em]">입장 준비 중이에요</p>
          <p className="mt-3 text-[clamp(16px,2.4vh,26px)] text-ink-muted break-keep">
            명단 {data.total}명 · 입장을 열면 이 화면에 QR이 나와요
          </p>
          <button
            type="button"
            onClick={() => toggle.mutate(true)}
            disabled={toggle.isPending || !data.total}
            className="mt-8 h-16 px-10 rounded-2xl bg-brand text-white text-[22px] font-extrabold disabled:opacity-40"
          >
            현장 입장 열기
          </button>
          {!data.total ? <p className="mt-3 text-[15px] text-rose-600">먼저 투표 명단을 올려 주세요</p> : null}
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="min-h-full max-w-[1600px] mx-auto px-6 pb-8 flex flex-col lg:flex-row items-center justify-center gap-[4vh] lg:gap-[5vw]">
            <div className="shrink-0 rounded-[2rem] bg-white p-[2.2vh] shadow-2xl shadow-[var(--brand-glow)]">
              <div
                className="w-[min(78vw,58vh)] h-[min(78vw,58vh)] [&>svg]:w-full [&>svg]:h-full"
                role="img"
                aria-label="투표 입장 QR 코드"
                dangerouslySetInnerHTML={{ __html: svg }}
              />
            </div>

            <div className="min-w-0 max-w-[720px] text-center lg:text-left">
              <p className="text-[clamp(26px,5.2vh,64px)] font-extrabold tracking-[-0.03em] leading-tight break-keep">
                휴대폰 카메라로
                <br />
                QR을 찍어 주세요
              </p>
              <p className="mt-[2.2vh] inline-block rounded-2xl bg-amber-100 dark:bg-amber-500/15 px-[2vh] py-[1vh] text-[clamp(16px,2.5vh,30px)] font-extrabold text-amber-800 dark:text-amber-200 break-keep">
                와이파이는 끄고 LTE(데이터)로 들어와 주세요
              </p>
              <ol className="mt-[2.5vh] space-y-[1.2vh] text-[clamp(17px,2.7vh,32px)] font-bold text-ink break-keep">
                <li>
                  <span className="text-brand">1</span> 이름과 전화번호 뒷자리 4자리를 넣어요
                </li>
                <li>
                  <span className="text-brand">2</span> 입장하면 투표가 열릴 때까지 기다려요
                </li>
                <li>
                  <span className="text-brand">3</span> 휴대폰 한 대에 한 분만 들어와요
                </li>
              </ol>

              <div className="mt-[3.5vh] inline-flex flex-col items-center lg:items-start rounded-3xl bg-white dark:bg-white/[0.05] border border-gray-200/80 dark:border-white/[0.08] px-[3vh] py-[2vh]">
                <p className="text-[clamp(14px,2vh,22px)] font-bold text-ink-muted break-keep">
                  QR이 안 되면 <b className="text-ink-strong">{manualUrl}</b> 에서 이 번호를
                </p>
                <p className="mt-1 text-[clamp(48px,11vh,140px)] font-extrabold tracking-[0.18em] text-brand tabular-nums leading-none">
                  {code}
                </p>
                <div className="mt-[1.4vh] w-full h-2 rounded-full bg-gray-100 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full bg-brand/60 transition-[width] duration-1000 ease-linear"
                    style={{ width: `${data.window_seconds ? ((left ?? 0) / data.window_seconds) * 100 : 0}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[clamp(13px,1.8vh,20px)] font-semibold text-ink-muted tabular-nums">
                  {left != null ? `${formatLeft(left)} 뒤에 번호가 바뀌어요` : ''}
                </p>
              </div>

              <p className="mt-[3vh] text-[clamp(18px,3vh,36px)] font-extrabold tabular-nums">
                입장 <span className="text-brand">{data.entered}</span>
                <span className="text-ink-muted font-bold"> / {data.total}명</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ElectionEntryScreen
