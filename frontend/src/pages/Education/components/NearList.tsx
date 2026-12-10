import { programText } from '../../../types/education'
import { formatTime, stripStage } from '../eduSchedule'
import { groupByNear, soonLabel, type FinderProgram, type GroupKey, type Lang } from '../eduFinder'

const DAY_KO = ['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const DAY_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const TITLE: Record<GroupKey, [string, string]> = {
  today: ['오늘', 'Today'],
  tomorrow: ['내일', 'Tomorrow'],
  week: ['이번 주 안에', 'This week'],
  next: ['다음 주', 'Next week'],
  free: ['정해진 때 없이', 'Anytime'],
}

/** 결과 — 가까운 때부터 오늘 / 내일 / 이번 주 안에 / 다음 주 / 정해진 때 없이 */
export const NearList = ({
  hits,
  whenKey,
  now,
  language,
  onOpen,
}: {
  hits: FinderProgram[]
  whenKey: string
  now: Date
  language: Lang
  onOpen: (programId: number) => void
}) => {
  const ko = language === 'ko'
  const days = ko ? DAY_KO : DAY_EN
  return (
    <>
      {groupByNear(hits, whenKey, now).map((g, gi) => (
        <section key={g.key} className={`edu-group ${g.key === 'today' ? 'is-today' : ''}`} style={{ animationDelay: `${gi * 90}ms` }}>
          <h3>
            {TITLE[g.key][ko ? 0 : 1]}
            {g.key === 'today' &&
              (ko
                ? ` · ${now.getMonth() + 1}월 ${now.getDate()}일 ${days[now.getDay()]}`
                : ` · ${now.toLocaleDateString('en', { month: 'short', day: 'numeric', weekday: 'long' })}`)}
          </h3>
          {g.items.map(({ f, near }) => {
            const p = f.program
            const meta = [programText(p, 'location', language), programText(p, 'leader', language)].filter((v) => v.trim()).join(' · ')
            return (
              <button key={p.id} type="button" className="edu-row" onClick={() => onOpen(p.id)}>
                <span className="edu-row-time">
                  {near ? (
                    <>
                      <small>{g.key === 'today' ? '' : days[near.s.day]}</small>
                      {formatTime(near.s.h, near.s.mi, ko)}
                    </>
                  ) : (
                    <small className="is-free">{programText(p, 'meeting_time', language).trim() || (ko ? '때마다 안내' : 'Announced')}</small>
                  )}
                </span>
                <span className="edu-row-body">
                  <b>{stripStage(programText(p, 'name', language))}</b>
                  {(meta || programText(p, 'target', language)) && <span>{meta || programText(p, 'target', language)}</span>}
                </span>
                {near && <em className={`edu-pill ${near.m < 1440 ? 'is-brand' : ''}`}>{soonLabel(near.m, now, ko)}</em>}
              </button>
            )
          })}
        </section>
      ))}
    </>
  )
}
