// /ministry 표지 편지지 — 읽은 뒤 '다시 읽기' 자리 시안 (2026-12-11)
// /#/dev/ministry-read-again
//  지금  따뜻한 편지지 채움 + 펼친 봉투 + "다시 펼쳐 보기"(방금 적용한 것)
//  A    버튼 없이 손글씨 글자 링크 "한 번 더 펼쳐 보기 ›" — 가장 조용하다
//  B    소인처럼 점선 테두리 두른 작은 도장 "다시 읽기" — 살짝 기울어 찍혀 있다(움직임 없음)

import { useEffect, useState, type ReactNode } from 'react'
import signature from '../../assets/signature-andongcheol.png'
import { BATANG, PEN } from '../Ministry/letterFormat'
import { ensureFontFamily } from '../../utils/deferredFonts'

ensureFontFamily('gowunBatang')

const Meta = () => (
  <div className="min-w-0">
    <div className="flex items-end gap-2">
      <img src={signature} alt="안동철" className="h-9 lg:h-10 dark:invert" />
      <span className="text-[30px] lg:text-[34px] leading-none text-ink-strong/80 pb-0.5" style={{ fontFamily: PEN }}>
        드림
      </span>
    </div>
    <div className="text-[14px] lg:text-[16px] text-ink-strong/80 mt-2" style={{ fontFamily: BATANG }}>
      <b className="font-bold text-ink-strong">읽으셨어요.</b> 함께 읽은 성도 12명
    </div>
  </div>
)

const Envelope = () => (
  <svg viewBox="0 0 24 24" className="w-[20px] h-[20px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 10 12 4l8.5 6v9a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z" />
    <path d="m3.5 10 8.5 5.5 8.5-5.5" />
  </svg>
)

const NowBtn = () => (
  <button
    type="button"
    className="w-full sm:w-auto h-[52px] lg:h-[54px] px-6 lg:px-7 rounded-full text-[16px] lg:text-[17px] font-bold whitespace-nowrap inline-flex items-center justify-center gap-2 bg-[#fbf1e4] text-[#9a3f0c] ring-1 ring-[#c2410c]/15 hover:brightness-[0.97] dark:bg-amber-300/10 dark:text-amber-200 dark:ring-amber-300/20"
    style={{ fontFamily: BATANG }}
  >
    <Envelope />
    다시 펼쳐 보기
  </button>
)

// A — 손글씨 글자 링크. 누르는 자리는 48px 넘게 잡아 두고 보이는 건 글씨 한 줄뿐
const ABtn = () => (
  <button
    type="button"
    className="group min-h-[52px] px-2 -mr-2 inline-flex items-center gap-1 text-[26px] lg:text-[30px] leading-none text-[#9a3f0c] dark:text-amber-200 whitespace-nowrap"
    style={{ fontFamily: PEN }}
  >
    <span className="relative">
      한 번 더 펼쳐 보기
      <svg viewBox="0 0 120 10" preserveAspectRatio="none" className="absolute left-0 -bottom-1.5 w-full h-[8px] opacity-60 group-hover:opacity-100" aria-hidden="true">
        <path d="M2 6 C 30 2, 70 8, 118 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
    <span className="text-[22px] lg:text-[26px] translate-y-[1px]" aria-hidden="true">
      ›
    </span>
  </button>
)

// B — 소인 도장. 점선 바깥 테두리 + 실선 안쪽 테두리, 살짝 기울어 찍혀 있다
const BBtn = () => (
  <button
    type="button"
    className="-rotate-[4deg] p-[3px] rounded-[16px] border-2 border-dashed border-[#c2410c]/55 text-[#b23a0b] hover:bg-[#c2410c]/[0.05] dark:border-amber-300/50 dark:text-amber-200 dark:hover:bg-amber-300/[0.06]"
  >
    <span
      className="flex flex-col items-center justify-center min-h-[52px] px-5 rounded-[12px] border border-[#c2410c]/40 dark:border-amber-300/35"
      style={{ fontFamily: BATANG }}
    >
      <span className="text-[11px] lg:text-[12px] tracking-[0.25em] opacity-75 leading-none mt-1">읽은 편지</span>
      <span className="text-[17px] lg:text-[18px] font-bold leading-tight mt-1 mb-1 whitespace-nowrap">다시 읽기</span>
    </span>
  </button>
)

const Letter = ({ children }: { children: ReactNode }) => (
  <article className="relative rounded-[22px] bg-white dark:bg-[#141c2e] px-5 lg:px-10 pt-7 lg:pt-8 pb-5 lg:pb-7 ring-1 ring-black/[0.04] shadow-[0_30px_70px_-20px_rgba(10,40,100,0.45)] dark:ring-white/10">
    <div className="text-[28px] lg:text-[36px] leading-[1.1] text-ink-strong" style={{ fontFamily: PEN }}>
      사랑하는 <span className="text-[var(--brand)]">홍길동</span> 성도님께,
    </div>
    <h2 className="text-[26px] lg:text-[34px] font-bold leading-[1.3] text-ink-strong mt-4 break-keep" style={{ fontFamily: BATANG }}>
      기다림은 빈손이 아닙니다
    </h2>
    <p className="text-[16px] lg:text-[18px] leading-[1.85] text-ink-strong/80 mt-3 line-clamp-2 break-keep" style={{ fontFamily: BATANG }}>
      대림절 셋째 주일입니다. 촛불이 하나씩 늘어갈 때마다 우리는 오실 주님을 더 가까이 느낍니다. 기다림은 아무것도 하지 않는 시간이 아니라…
    </p>
    <div className="flex flex-wrap items-center justify-between gap-3 mt-5">{children}</div>
  </article>
)

const VARIANTS: { key: string; name: string; note: string; btn: ReactNode }[] = [
  { key: 'now', name: '지금 (방금 적용)', note: '소인 색 편지지 채움 + 펼친 봉투 + "다시 펼쳐 보기". 버튼 모양은 남아 있다.', btn: <NowBtn /> },
  { key: 'a', name: 'A · 손글씨 한 줄', note: '버튼을 걷어내고 서명과 같은 손글씨로 "한 번 더 펼쳐 보기 ›". 편지 끝에 덧붙인 추신처럼. 누르는 자리는 52px로 넉넉히.', btn: <ABtn /> },
  { key: 'b', name: 'B · 소인 도장', note: '위의 소인 도장과 짝을 이루는 점선 도장 "읽은 편지 / 다시 읽기". 살짝 기울어 찍혀 있고 움직이지 않는다.', btn: <BBtn /> },
]

const MinistryReadAgainPreview = () => {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const el = document.documentElement
    el.classList.toggle('dark', dark)
    el.setAttribute('data-theme', dark ? 'dark' : 'light')
  }, [dark])

  return (
    <div className="min-h-screen bg-sky-100 dark:bg-[#0b1838] px-4 py-8 lg:py-12">
      <div className="max-w-[640px] mx-auto space-y-10">
        <div className="flex items-center justify-between">
          <h1 className="text-[20px] font-bold text-ink-strong">목양칼럼 · 읽은 뒤 버튼 시안</h1>
          <button type="button" onClick={() => setDark((d) => !d)} className="h-10 px-4 rounded-full bg-white/80 dark:bg-white/10 text-[14px] font-semibold text-ink-strong">
            {dark ? '라이트로' : '다크로'}
          </button>
        </div>
        {VARIANTS.map((v) => (
          <section key={v.key}>
            <div className="mb-3">
              <div className="text-[17px] font-bold text-ink-strong">{v.name}</div>
              <div className="text-[14px] text-ink-strong/70 mt-1 break-keep">{v.note}</div>
            </div>
            <Letter>
              <Meta />
              {v.btn}
            </Letter>
          </section>
        ))}
      </div>
    </div>
  )
}

export default MinistryReadAgainPreview
