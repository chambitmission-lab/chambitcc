// 목양칼럼 첫 화면 '편지 도착' 표지 (2026-11 개편, 시안 A2).
// 편지 날짜의 계절 교회 사진(라이트 낮 / 다크 밤) 위에 편지지 한 장이 내려앉고,
// 소인 도장(날짜·절기)이 찍히고 목사님 서명이 써진다. 계절 입자가 편지 쪽으로 떨어진다.
// 움직임은 들어올 때 한 번 + 입자뿐(어르신 화면 — 사진·카드는 제자리).
// 편지지 안쪽은 '내 앞으로 온 편지'(2026-12-11, 시안 D + 고운바탕): 로그인한 성도의 이름을 불러 주고,
// 열어 보기 전/후에 아래 한 줄과 버튼이 달라진다. 날짜는 소인 도장이 말한다.

import { useRef } from 'react'
import type { Column } from '../../types/column'
import signature from '../../assets/signature-andongcheol.png'
import { columnPlainText } from './blockFormat'
import { BATANG, PEN, SERIF, formatLetterDate, readingLabel } from './letterFormat'
import { getCurrentUser, isAuthenticated } from '../../utils/auth'
import { letterSeasonOf, seasonScene } from './letterSeason'
import LetterPostmark from './LetterPostmark'
import LetterSeasonFx from './LetterSeasonFx'
import './letterCover.css'

interface LetterArrivalCoverProps {
  language: string
  column: Column
  /** 몇 번째 편지인지 — 지금까지 쌓인 통수 */
  issueNumber: number
  /** 읽기 모달이 열려 있으면 입자를 멈춘다 */
  paused: boolean
  onOpen: (column: Column) => void
}

const LetterArrivalCover = ({ language, column, issueNumber, paused, onOpen }: LetterArrivalCoverProps) => {
  const ko = language === 'ko'
  const boxRef = useRef<HTMLElement>(null)
  const letterRef = useRef<HTMLDivElement>(null)
  const season = letterSeasonOf(column.date)
  const amen = column.amen_count ?? 0
  const readers = column.read_count ?? 0
  const read = !!column.is_read
  const loggedIn = isAuthenticated()
  const myName = loggedIn ? (getCurrentUser().fullName ?? '').trim() : ''
  const minutes = readingLabel(column.content, language, true)

  // 아래 한 줄 — 읽었으면 그 사실을, 아니면 먼저 읽은 성도·아멘 수를. 아무 숫자도 없으면 날짜
  const metaLine = () => {
    if (read) {
      return (
        <>
          <b className="font-bold text-ink-strong">{ko ? '읽으셨어요.' : 'You read this.'}</b>
          {readers > 1 && (ko ? ` 함께 읽은 성도 ${readers}명` : ` ${readers} readers so far`)}
        </>
      )
    }
    if (readers === 0 && amen === 0) return formatLetterDate(column.date, language)
    return (
      <>
        {readers > 0 &&
          (ko ? (
            <>
              먼저 읽은 성도 <b className="font-bold text-ink-strong">{readers}명</b>
            </>
          ) : (
            <>
              <b className="font-bold text-ink-strong">{readers}</b> have read this
            </>
          ))}
        {readers > 0 && amen > 0 && <span className="mx-1.5 opacity-60">·</span>}
        {amen > 0 && (ko ? `아멘 ${amen}` : `Amen ${amen}`)}
      </>
    )
  }

  return (
    <section
      ref={boxRef}
      aria-label={ko ? '이번 주 목양칼럼' : "This week's letter"}
      className="lc-cover-lift relative overflow-hidden lg:rounded-[32px] lg:h-[620px] lg:bg-sky-400 lg:dark:bg-[#0b1838]"
    >
      {/* 계절 교회 사진 — 교회가 오른쪽에 오도록.
          모바일은 표지 전체가 아니라 위쪽 가로 띠로만 깐다: 세로로 긴 판에 3:1 사진을 채우면
          18%만 보여 교회가 잘리고 판이 길쭉해 보인다 → 띠로 두면 교회 건물이 통째로 보이고,
          편지지는 띠 아래 끝에 걸쳐 놓인다. */}
      <div
        className="lc-photo-lift absolute inset-x-0 top-0 h-[236px] sm:h-[280px] rounded-[26px] overflow-hidden bg-sky-400 dark:bg-[#0b1838] lg:inset-0 lg:h-auto lg:rounded-none"
        aria-hidden="true"
      >
        <img
          src={seasonScene(season, 'day')}
          alt=""
          decoding="async"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover object-[100%_50%] lg:object-[85%_50%] dark:hidden"
        />
        <img
          src={seasonScene(season, 'night')}
          alt=""
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-[100%_50%] lg:object-[85%_50%] hidden dark:block"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/10 via-transparent to-transparent dark:from-black/30" />
      </div>

      <LetterSeasonFx key={season} season={season} boxRef={boxRef} targetRef={letterRef} paused={paused} />

      <div className="relative px-4 lg:px-12 pt-5 lg:pt-9 pb-8 lg:pb-0 h-full">
        <div className="flex items-center gap-2.5 text-white [text-shadow:0_1px_10px_rgba(0,40,100,0.45)]">
          <span className="text-[18px] lg:text-[22px] font-semibold" style={{ fontFamily: SERIF }}>
            {ko ? '참빛 목회서신' : 'Chambit Pastoral Letter'}
          </span>
          <span className="text-[13px] lg:text-[14px] text-white/90">No.{issueNumber}</span>
        </div>
        {/* 모바일은 편지 위로 교회 사진이 보이게 하늘을 남긴다(사진 띠 아래 끝에 편지가 70px쯤 걸친다) */}
        <div className="h-[120px] sm:h-[160px] lg:hidden" aria-hidden="true" />

        <div ref={letterRef} className="lg:absolute lg:left-12 lg:bottom-12 w-full lg:w-[600px]">
          <article
            className="lc-letter relative cursor-pointer rounded-[20px] lg:rounded-[22px] bg-white dark:bg-[#141c2e] px-5 lg:px-10 pt-7 lg:pt-8 pb-5 lg:pb-7 ring-1 ring-black/[0.04] shadow-[0_16px_36px_-16px_rgba(10,40,100,0.4)] lg:shadow-[0_30px_70px_-20px_rgba(10,40,100,0.55)] dark:ring-white/10"
            onClick={() => onOpen(column)}
          >
            <LetterPostmark
              date={column.date}
              language={language}
              className="lc-stamp absolute -top-9 right-3 lg:-top-10 lg:right-4 w-[92px] h-[92px] lg:w-[108px] lg:h-[108px] text-[#c2410c]/85 dark:text-amber-300/85 pointer-events-none"
            />
            {ko && (
              <div
                className="lc-write pr-[76px] lg:pr-24 text-[24px] sm:text-[30px] lg:text-[40px] leading-[1.1] text-ink-strong break-keep"
                style={{ fontFamily: PEN }}
              >
                사랑하는{' '}
                {myName ? (
                  <span className="relative inline-block text-[var(--brand)]">
                    {myName}
                    <svg viewBox="0 0 120 10" preserveAspectRatio="none" className="absolute left-0 -bottom-1.5 w-full h-[9px]" aria-hidden="true">
                      <path className="lc-draw" d="M2 6 C 30 1, 60 9, 118 4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                    </svg>
                  </span>
                ) : (
                  '참빛'
                )}{' '}
                성도님께,
              </div>
            )}
            <h2
              className={`text-[26px] lg:text-[37px] font-bold leading-[1.3] text-ink-strong tracking-[-0.01em] break-keep text-balance ${ko ? 'mt-4' : 'pr-20 lg:pr-24'}`}
              style={{ fontFamily: BATANG }}
            >
              {column.title}
            </h2>
            <p
              className="text-[16px] lg:text-[18px] leading-[1.85] text-ink-strong/80 mt-3 line-clamp-2 break-keep"
              style={{ fontFamily: BATANG }}
            >
              {columnPlainText(column.content)}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
              <div className="min-w-0">
                <div className="flex items-end gap-2">
                  <img src={signature} alt={column.author} className="lc-sign h-9 lg:h-10 dark:invert" />
                  {ko && (
                    <span className="text-[30px] lg:text-[34px] leading-none text-ink-strong/80 pb-0.5" style={{ fontFamily: PEN }}>
                      드림
                    </span>
                  )}
                </div>
                <div className="text-[14px] lg:text-[16px] text-ink-strong/80 mt-2" style={{ fontFamily: BATANG }}>
                  {metaLine()}
                </div>
              </div>
              {read ? (
                // 읽은 편지는 버튼 대신 서명과 같은 손글씨 한 줄(추신처럼). 파란 테두리 알약은 "거슬린다"로 반려(2026-12-11 시안 A).
                // 보이는 건 글씨뿐이지만 누르는 자리는 52px 높이로 넉넉히 잡는다.
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpen(column)
                  }}
                  className="group ml-auto min-h-[52px] px-2 -mr-2 inline-flex items-center gap-1 text-[26px] lg:text-[30px] leading-none text-[#9a3f0c] dark:text-amber-200 whitespace-nowrap"
                  style={{ fontFamily: PEN }}
                >
                  <span className="relative">
                    {ko ? '한 번 더 펼쳐 보기' : 'Read it again'}
                    <svg viewBox="0 0 120 10" preserveAspectRatio="none" className="absolute left-0 -bottom-1.5 w-full h-[8px] opacity-60 group-hover:opacity-100" aria-hidden="true">
                      <path d="M2 6 C 30 2, 70 8, 118 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span className="text-[22px] lg:text-[26px] translate-y-[1px]" aria-hidden="true">
                    ›
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpen(column)
                  }}
                  className="w-full sm:w-auto h-[52px] lg:h-[54px] px-6 lg:px-7 rounded-full text-[16px] lg:text-[17px] font-bold whitespace-nowrap inline-flex items-center justify-center gap-2 transition-[filter] bg-[var(--brand)] text-white hover:brightness-110"
                >
                  <span className="w-2 h-2 rounded-full bg-white" aria-hidden="true" />
                  {ko ? (loggedIn ? '내 편지 열어 보기' : '편지 열어 보기') : 'Open letter'}
                  <span className="font-semibold opacity-85">· {minutes}</span>
                </button>
              )}
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}

export default LetterArrivalCover
