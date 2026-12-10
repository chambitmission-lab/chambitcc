import { createPortal } from 'react-dom'
import { useEscapeKey } from '../../../hooks/useEscapeKey'
import { useModalBackButton } from '../../../hooks/useModalBackButton'
import { SheetGrabber } from '../../../components/common/SheetGrabber'
import type { EducationCategory, EducationProgram } from '../../../types/education'
import { categoryText, programText } from '../../../types/education'
import {
  cleanDescription,
  formatTime,
  programSessions,
  programStaffLine,
  programStage,
  programTeachers,
  programWeeks,
  stripStage,
} from '../eduSchedule'
import { minutesUntil, soonLabel, type Lang } from '../eduFinder'
import { DescriptionBlocks } from './DescriptionBlocks'

// ── 과정 상세 하단 시트 — "언제 / 어디서 / 누가"를 큰 글씨 줄로 ──────────
export interface Labels {
  time: string
  leader: string
  location: string
  target: string
  pending: string
}

const DAY_KO = ['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const DAY_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const ProgramSheet = ({
  program,
  category,
  now,
  language,
  labels,
  onClose,
}: {
  program: EducationProgram
  category: EducationCategory | null
  now: Date
  language: Lang
  labels: Labels
  onClose: () => void
}) => {
  useModalBackButton(onClose)
  useEscapeKey(onClose)

  const ko = language === 'ko'
  const days = ko ? DAY_KO : DAY_EN
  const stage = programStage(program)
  const sessions = programSessions(program)
  const target = programText(program, 'target', language)
  const weeks = programWeeks(program)
  const meetingText = programText(program, 'meeting_time', language)
  const location = programText(program, 'location', language)
  const leader = programText(program, 'leader', language)
  const description = cleanDescription(programText(program, 'description', language))
  const notice = programText(program, 'notice', language)
  const teachers = programTeachers(program)
  const staff = programStaffLine(program)
  const linkUrl = program.link_url?.trim() ?? ''
  const linkLabel = programText(program, 'link_label', language) || (ko ? '바로가기' : 'Open')
  const next = sessions.length ? Math.min(...sessions.map((s) => minutesUntil(s, now))) : null
  // 설명이 길면 PC 에선 넓은 2단(왼쪽 핵심 정보 고정 | 오른쪽 설명) — 좁은 세로 띠로 길게 읽지 않게
  const wide = description.length > 160
  const hasDetails = !!(meetingText || location || leader || description || notice || linkUrl)

  const endText = (min: number | null) =>
    min == null ? '' : ` ~ ${formatTime(Math.floor(min / 60), min % 60, ko).replace(/^(오전|오후) /, '')}`

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/60 sheet-backdrop sm:p-4 overflow-hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={stripStage(programText(program, 'name', language))}
        className={`pc-scale-sheet relative w-full sm:max-w-lg ${wide ? 'lg:max-w-[960px]' : ''} sheet-rise max-h-[88dvh] bg-background-light dark:bg-card-dark rounded-t-3xl sm:rounded-3xl overflow-hidden border border-black/[0.04] dark:border-white/[0.08] shadow-[0_-12px_40px_rgba(0,0,0,0.35)] sm:shadow-[0_12px_40px_rgba(0,0,0,0.5)] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <SheetGrabber onClose={onClose} className="sm:hidden mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-white/20" />
        <button
          type="button"
          onClick={onClose}
          aria-label={ko ? '닫기' : 'Close'}
          className="absolute right-3 top-3 z-10 w-10 h-10 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:bg-black/5 dark:hover:bg-white/10"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        <div className={`edu-sheet-body ${wide ? 'is-wide' : ''}`}>
          <div className="edu-sheet-main">
            {category && (
              <p className="text-[14px] lg:text-[15px] font-bold text-brand pr-10">
                {categoryText(category, 'name', language)}
                {stage ? ` · ${ko ? `${stage}단계` : `Step ${stage}`}` : ''}
              </p>
            )}
            <h3 className="mt-1 pr-10 text-[26px] lg:text-[30px] font-extrabold leading-[1.22] tracking-[-0.04em] text-ink-strong break-keep">
              {stripStage(programText(program, 'name', language))}
            </h3>

            {(target || weeks || next !== null) && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {target && <span className="edu-pill">{target}</span>}
                {weeks && !target.includes(String(weeks)) && <span className="edu-pill">{ko ? `${weeks}주 과정` : `${weeks} weeks`}</span>}
                {next !== null && <span className="edu-pill is-brand">{soonLabel(next, now, ko)}</span>}
              </div>
            )}

            {(meetingText || sessions.length > 0 || location || leader) && (
              <dl className="edu-sheet-rows">
                {(meetingText || sessions.length > 0) && (
                  <div>
                    <dt>{labels.time}</dt>
                    <dd>
                      {sessions.length > 0
                        ? sessions.map((s) => (
                            <span key={s.key} className="block">
                              {s.ban ? `${s.ban} · ` : ''}
                              {days[s.day]} {formatTime(s.h, s.mi, ko)}
                              {endText(s.endMin)}
                            </span>
                          ))
                        : meetingText}
                    </dd>
                  </div>
                )}
                {location && (
                  <div>
                    <dt>{labels.location}</dt>
                    <dd>{location}</dd>
                  </div>
                )}
                {leader && (
                  <div>
                    <dt>{labels.leader}</dt>
                    <dd>
                      {leader}
                      {staff && <span className="edu-sheet-sub">{staff}</span>}
                    </dd>
                  </div>
                )}
              </dl>
            )}

            {notice && (
              <p className="mt-4 text-[15px] lg:text-[16px] leading-[1.6] font-semibold text-ink-strong bg-[var(--brand-soft)] rounded-2xl px-4 py-3">
                {notice}
              </p>
            )}

            {teachers.length > 0 && (
              <details className="edu-sheet-teachers">
                <summary>{ko ? `함께하는 선생님 ${teachers.length}명` : `${teachers.length} teachers`}</summary>
                <p>{teachers.join(' · ')}</p>
              </details>
            )}
            {!leader && staff && <p className="mt-3 text-[15px] text-[var(--text-body)]">{staff}</p>}

            {linkUrl && (
              <a
                href={linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 h-12 px-5 lg:text-[15.5px] rounded-full bg-brand hover:bg-brand-dim text-white text-[15px] font-bold transition-colors"
              >
                {linkLabel}
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M7 17 17 7M9 7h8v8" />
                </svg>
              </a>
            )}

            {!hasDetails && <p className="mt-4 text-[15px] text-[var(--text-muted)]">{labels.pending}</p>}
          </div>

          {description && (
            <div className="edu-sheet-desc">
              <DescriptionBlocks text={description} />
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
