import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTheme } from '../../contexts/ThemeContext'
import { useEducationTree } from '../../hooks/useEducation'
import { ensureFontFamily } from '../../utils/deferredFonts'
import type { EducationCategory, EducationProgram } from '../../types/education'
import {
  cleanDescription,
  formatTime,
  isLive,
  isOver,
  programSessions,
  programStaffLine,
  programTeachers,
  programWeeks,
  stripStage,
  programStage,
  type EduSession,
} from '../Education/eduSchedule'
import snapshot from './educationSianData.json'
import './educationSianPreview.css'

/**
 * /#/dev/education-sian — /education 전면 개편 1차 시안.
 *   ?v=a 큰 글자 목차 · b 이번 주 라인업 · c 문장으로 찾기 · d 다음 모임까지
 *   ?m=1 모바일 폭(390)으로 보기
 * 데이터는 운영 API(없으면 2026-12-10 스냅숏) 그대로 — 지어낸 과정·시간 없음.
 */

type VKey = 'a' | 'b' | 'c' | 'd'

const VARIANTS: { key: VKey; label: string; idea: string; note: string }[] = [
  {
    key: 'a',
    label: 'A 큰 글자 목차',
    idea: '잡지 목차처럼 — 분야 이름이 곧 디자인',
    note: '파란 표지·새싹 아이콘·아바타·칩 두 줄을 전부 걷고, 7개 분야를 01~07 큰 글자 줄로만 세웠다. 줄을 누르면 그 아래로 과정이 "이름 | 언제 | 어디서 | 누가" 한 줄씩 펼쳐진다. 여백과 글자 크기 차이만으로 정리된 느낌. 첫 화면 문장은 잠언 22:6("늙어도 떠나지 아니하리라")에서.',
  },
  {
    key: 'b',
    label: 'B 이번 주 라인업',
    idea: '공연 라인업 포스터처럼 — 요일마다 과정 이름이 큰 글씨로',
    note: '젊은 층이 익숙한 페스티벌 라인업 문법. 한 장의 포스터 안에 "목요일 — 생명의 삶 · 구약 파노라마 · 예수님의 기도학교 …"가 굵은 글씨로 흐른다. 오늘 줄엔 "오늘" 스티커. 아래 분야 단어를 누르면 해당 과정에 형광펜이 칠해진다(다른 건 흐리지 않음). 이름을 누르면 오른쪽에서 상세.',
  },
  {
    key: 'c',
    label: 'C 문장으로 찾기',
    idea: '"저는 ○○이고, ○○에 시간이 돼요" — 문장 하나로 내 자리 찾기',
    note: '27개 과정을 다 보여주지 않고 문장 속 밑줄 단어 두 개만 바꾸게 한다. 단어가 바뀔 때 글자가 위로 넘어가며 바뀌고, 아래 "딱 맞는 자리 N곳" 숫자가 굴러간다. 처음 온 분·부모·청년 누구든 질문 하나에 답하는 느낌. 맨 아래 "전체 보기"로 목록도 열 수 있다.',
  },
  {
    key: 'd',
    label: 'D 다음 모임까지',
    idea: '시간이 주인공 — 큰 카운트다운 + 오늘부터 7일 보드',
    note: '첫 화면은 "다음 모임까지 5시간 12분" 큰 숫자 하나. 아래는 오늘부터 7일을 세로 칸으로 나눈 보드라 언제 뭐가 있는지 한눈에. 주일 11:20처럼 같은 시각에 몰린 6개 부서는 "주일학교 6개 부서" 한 줄로 묶어 어수선함을 줄였다. 시간 정해지지 않은 것(바이블 키·QT·킹덤 스토리)은 맨 아래 "언제든" 칸.',
  },
]

// ── 데이터 ─────────────────────────────────────────────

interface Cat extends EducationCategory {
  short: string
}
interface P extends EducationProgram {
  cat: Cat
  sessions: EduSession[]
  /** 시간·담당·장소·대상이 전부 빈 '읽을거리'(훈련 프로세스·추천사) */
  reading: boolean
}

const SHORT: Record<string, string> = {
  'sunday-school': '주일학교',
  youth: '청년부',
  'new-family': '새가족',
  training: '훈련 과정',
  cell: '킹덤 스토리',
  qt: 'QT',
  shepherd: '작은 목자',
}
const DAY_FULL = ['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const DAY_ONE = ['주일', '월', '화', '수', '목', '금', '토']

const useData = () => {
  const { categories } = useEducationTree()
  return useMemo(() => {
    const src = (categories.length ? categories : (snapshot.categories as unknown as EducationCategory[])).filter(
      (c) => c.programs.length > 0,
    )
    const cats: Cat[] = src.map((c) => ({ ...c, short: SHORT[c.key] ?? c.name_ko }))
    const programs: P[] = cats.flatMap((cat) =>
      cat.programs.map((p) => ({
        ...p,
        cat,
        sessions: programSessions(p),
        reading: ![p.meeting_time_ko, p.leader_ko, p.location_ko, p.target_ko].some((v) => (v ?? '').trim()),
      })),
    )
    return { cats, programs }
  }, [categories])
}

const sMin = (s: EduSession) => s.h * 60 + s.mi
const name = (p: P) => stripStage(p.name_ko)
const whenText = (p: P) =>
  p.sessions.length
    ? p.sessions.map((s) => `${DAY_ONE[s.day]} ${formatTime(s.h, s.mi, true)}`).join(' · ')
    : (p.meeting_time_ko ?? '').trim()

/** 지금부터 몇 분 뒤 시작하는지 (진행 중이면 0) */
const minutesUntil = (s: EduSession, now: Date) => {
  if (isLive(s, now)) return 0
  let d = (s.day - now.getDay() + 7) % 7
  if (d === 0 && (isOver(s, now) || sMin(s) <= now.getHours() * 60 + now.getMinutes())) d = 7
  return d * 1440 + sMin(s) - (now.getHours() * 60 + now.getMinutes())
}

const useNow = () => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(t)
  }, [])
  return now
}

// ── 공용 조각 ───────────────────────────────────────────

/** 숫자 굴림 — 마운트(또는 값 바뀜) 때 한 번만 */
const Roll = ({ value, className = '' }: { value: number | string; className?: string }) => {
  const [go, setGo] = useState(false)
  useEffect(() => {
    setGo(false)
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setGo(true)))
    return () => cancelAnimationFrame(r)
  }, [value])
  return (
    <span className={`eds-roll ${className}`} aria-label={String(value)}>
      {String(value)
        .split('')
        .map((ch, i) =>
          /\d/.test(ch) ? (
            <span key={i} className="eds-roll-col" aria-hidden="true">
              <span
                className="eds-roll-strip"
                style={{ transform: `translateY(${go ? -Number(ch) * 10 : 0}%)`, transitionDelay: `${i * 70}ms` }}
              >
                {'0123456789'.split('').map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={i} aria-hidden="true">
              {ch}
            </span>
          ),
        )}
    </span>
  )
}

/** 상세 — PC는 오른쪽 서랍, 모바일은 아래 시트. 정보 줄은 크게·진하게 */
const Detail = ({ p, mobile, now, onClose }: { p: P; mobile: boolean; now: Date; onClose: () => void }) => {
  const teachers = programTeachers(p)
  const staff = programStaffLine(p)
  const desc = cleanDescription(p.description_ko ?? '')
  const weeks = programWeeks(p)
  const stage = programStage(p)
  const next = p.sessions.length ? Math.min(...p.sessions.map((s) => minutesUntil(s, now))) : null
  return (
    <div className="eds-detail-back" onClick={onClose}>
      <aside
        className={`eds-detail ${mobile ? 'is-sheet' : 'is-drawer'}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={name(p)}
      >
        <button type="button" className="eds-detail-x" onClick={onClose} aria-label="닫기">
          ×
        </button>
        <p className="eds-detail-cat">
          {p.cat.name_ko}
          {stage ? ` · ${stage}단계` : ''}
        </p>
        <h3 className="eds-detail-title">{name(p)}</h3>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {p.target_ko && <span className="eds-pill">{p.target_ko}</span>}
          {weeks && !p.target_ko?.includes('주') && <span className="eds-pill">{weeks}주 과정</span>}
          {next !== null && (
            <span className="eds-pill is-brand">
              {next === 0 ? '지금 모이는 중' : next < 1440 ? `오늘 · ${Math.floor(next / 60)}시간 뒤` : `${Math.round(next / 1440)}일 뒤`}
            </span>
          )}
        </div>
        <dl className="eds-detail-rows">
          {whenText(p) && (
            <div>
              <dt>언제</dt>
              <dd>
                {p.sessions.length
                  ? p.sessions.map((s) => (
                      <span key={s.key} className="block">
                        {s.ban ? `${s.ban} · ` : ''}
                        {DAY_FULL[s.day]} {formatTime(s.h, s.mi, true)}
                        {s.endMin ? ` ~ ${formatTime(Math.floor(s.endMin / 60), s.endMin % 60, true).replace(/^오[전후] /, '')}` : ''}
                      </span>
                    ))
                  : whenText(p)}
              </dd>
            </div>
          )}
          {p.location_ko && (
            <div>
              <dt>어디서</dt>
              <dd>{p.location_ko}</dd>
            </div>
          )}
          {p.leader_ko && (
            <div>
              <dt>누가</dt>
              <dd>
                {p.leader_ko}
                {staff && <span className="eds-detail-sub">{staff}</span>}
              </dd>
            </div>
          )}
        </dl>
        {desc && <p className="eds-detail-desc">{desc}</p>}
        {teachers.length > 0 && (
          <details className="eds-detail-teachers">
            <summary>함께하는 선생님 {teachers.length}명</summary>
            <p>{teachers.join(' · ')}</p>
          </details>
        )}
      </aside>
    </div>
  )
}

interface VProps {
  cats: Cat[]
  programs: P[]
  now: Date
  mobile: boolean
  open: (p: P) => void
}

// ── A 큰 글자 목차 ─────────────────────────────────────

const VariantA = ({ cats, programs, now, mobile, open }: VProps) => {
  const nextCat = useMemo(() => {
    let best: { p: P; m: number } | null = null
    for (const p of programs) for (const s of p.sessions) {
      const m = minutesUntil(s, now)
      if (!best || m < best.m) best = { p, m }
    }
    return best?.p.cat.id ?? cats[0]?.id
  }, [programs, now, cats])
  const [openId, setOpenId] = useState<number | null>(nextCat ?? null)
  const today = programs
    .flatMap((p) => p.sessions.filter((s) => s.day === now.getDay()).map((s) => ({ p, s })))
    .sort((a, b) => sMin(a.s) - sMin(b.s))
  const meetCount = programs.reduce((n, p) => n + p.sessions.length, 0)
  const realPrograms = programs.filter((p) => !p.reading)

  return (
    <div className={`eds-a ${mobile ? 'is-m' : ''}`}>
      <header className="eds-a-hero">
        <div>
          <p className="eds-kicker">참빛교회 교육과 훈련</p>
          <h2 className="eds-a-head">
            배움에는
            <br />
            <span className="text-brand">졸업</span>이 없습니다
          </h2>
          <p className="eds-a-stats">
            <Roll value={cats.length} />개 분야 <i>·</i> <Roll value={realPrograms.length} />개 과정 <i>·</i> 이번 주{' '}
            <Roll value={meetCount} />번 모여요
          </p>
        </div>
        <div className="eds-a-today">
          <p className="eds-a-today-label">
            오늘 {now.getMonth() + 1}월 {now.getDate()}일 {DAY_FULL[now.getDay()]}
          </p>
          {today.length === 0 ? (
            <p className="eds-a-today-none">오늘은 쉬어 가는 날이에요</p>
          ) : (
            <ul>
              {today.map(({ p, s }) => (
                <li key={p.id + s.key}>
                  <button type="button" onClick={() => open(p)} className={isOver(s, now) ? 'is-done' : ''}>
                    <b>{formatTime(s.h, s.mi, true)}</b>
                    <span>{name(p)}</span>
                    {isOver(s, now) && <em className="eds-pill is-quiet">마쳤어요</em>}
                    {isLive(s, now) && <em className="eds-pill is-brand">지금</em>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <ol className="eds-a-index">
        {cats.map((c, i) => {
          const list = programs.filter((p) => p.cat.id === c.id)
          const real = list.filter((p) => !p.reading)
          const isOpen = openId === c.id
          return (
            <li key={c.id} className={isOpen ? 'is-open' : ''}>
              <button type="button" className="eds-a-row" onClick={() => setOpenId(isOpen ? null : c.id)} aria-expanded={isOpen}>
                <span className="eds-a-no">{String(i + 1).padStart(2, '0')}</span>
                <span className="eds-a-name">{c.name_ko}</span>
                {!mobile && <span className="eds-a-tag">{c.tagline_ko}</span>}
                <span className="eds-a-count">{real.length}개</span>
                <span className="eds-a-plus" aria-hidden="true" />
              </button>
              {isOpen && (
                <div className="eds-a-body">
                  {mobile && c.tagline_ko && <p className="eds-a-tag-m">{c.tagline_ko}</p>}
                  {real.map((p, j) => (
                    <button key={p.id} type="button" className="eds-a-prog" style={{ animationDelay: `${j * 45}ms` }} onClick={() => open(p)}>
                      <span className="eds-a-pname">
                        {programStage(p) && <em>{programStage(p)}단계</em>}
                        {name(p)}
                      </span>
                      <span className="eds-a-when">{whenText(p) || '때마다 안내'}</span>
                      <span className="eds-a-meta">{[p.location_ko, p.leader_ko].filter(Boolean).join(' · ')}</span>
                    </button>
                  ))}
                  {list.some((p) => p.reading) && (
                    <p className="eds-a-reading">
                      더 읽기 —{' '}
                      {list
                        .filter((p) => p.reading)
                        .map((p) => (
                          <button key={p.id} type="button" onClick={() => open(p)}>
                            {p.name_ko}
                          </button>
                        ))}
                    </p>
                  )}
                  {c.verse_text_ko && (
                    <blockquote className="eds-a-verse">
                      {c.verse_text_ko}
                      <cite>{c.verse_ref_ko}</cite>
                    </blockquote>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

// ── B 이번 주 라인업 ───────────────────────────────────

const VariantB = ({ cats, programs, now, mobile, open }: VProps) => {
  const [hl, setHl] = useState<number | null>(null)
  useEffect(() => void ensureFontFamily('blackHanSans'), [])
  const order = [1, 2, 3, 4, 5, 6, 0]
  const start = new Date(now)
  start.setDate(now.getDate() - ((now.getDay() + 6) % 7))
  const end = new Date(start)
  end.setDate(start.getDate() + 6)
  const byDay = order
    .map((d) => ({
      d,
      items: programs
        .flatMap((p) => p.sessions.filter((s) => s.day === d).map((s) => ({ p, s })))
        .sort((a, b) => sMin(a.s) - sMin(b.s)),
    }))
    .filter((x) => x.items.length > 0)
  const anytime = programs.filter((p) => !p.reading && p.sessions.length === 0)

  const Name = ({ p, s }: { p: P; s?: EduSession }) => (
    <button
      type="button"
      onClick={() => open(p)}
      className={`eds-b-name ${hl === p.cat.id ? 'is-hl' : ''} ${s && isOver(s, now) ? 'is-done' : ''}`}
    >
      {name(p)}
      {s && <small>{`${s.h}:${String(s.mi).padStart(2, '0')}`}</small>}
    </button>
  )

  return (
    <div className={`eds-b ${mobile ? 'is-m' : ''}`}>
      <section className="eds-b-poster">
        <header className="eds-b-head">
          <p>참빛교회 교육과 훈련</p>
          <h2>
            이번 주
            <br />
            라인업
          </h2>
          <span className="eds-b-range">
            {start.getMonth() + 1}.{start.getDate()} — {end.getMonth() + 1}.{end.getDate()}
          </span>
        </header>
        <div className="eds-b-rows">
          {byDay.map(({ d, items }, i) => (
            <div key={d} className={`eds-b-row ${d === now.getDay() ? 'is-today' : ''}`} style={{ animationDelay: `${i * 90}ms` }}>
              <div className="eds-b-day">
                {DAY_FULL[d]}
                {d === now.getDay() && <span className="eds-b-sticker">오늘</span>}
              </div>
              <div className="eds-b-names">
                {items.map(({ p, s }, j) => (
                  <span key={p.id + s.key}>
                    {j > 0 && <i className="eds-b-dot">·</i>}
                    <Name p={p} s={s} />
                  </span>
                ))}
              </div>
            </div>
          ))}
          {anytime.length > 0 && (
            <div className="eds-b-row is-any" style={{ animationDelay: `${byDay.length * 90}ms` }}>
              <div className="eds-b-day">언제든</div>
              <div className="eds-b-names">
                {anytime.map((p, j) => (
                  <span key={p.id}>
                    {j > 0 && <i className="eds-b-dot">·</i>}
                    <Name p={p} />
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        <footer className="eds-b-foot">
          <span>시간은 24시 기준 · 이름을 누르면 장소와 담당이 나와요</span>
        </footer>
      </section>

      <nav className="eds-b-filter" aria-label="분야로 칠하기">
        <span className="eds-b-filter-label">분야로 칠해 보기</span>
        {cats.map((c) => (
          <button key={c.id} type="button" aria-pressed={hl === c.id} onClick={() => setHl(hl === c.id ? null : c.id)} className={hl === c.id ? 'is-on' : ''}>
            {c.short}
          </button>
        ))}
      </nav>
    </div>
  )
}

// ── C 문장으로 찾기 ─────────────────────────────────────

type Who = { key: string; word: string; match: (p: P) => boolean }
const WHO: Who[] = [
  { key: 'new', word: '처음 온 사람', match: (p) => p.cat.key === 'new-family' },
  { key: 'parent', word: '아이를 키우는 부모', match: (p) => p.cat.key === 'sunday-school' && !p.name_ko.includes('중고등') },
  { key: 'teen', word: '중고등학생', match: (p) => p.name_ko.includes('중고등') },
  { key: 'youth', word: '청년', match: (p) => p.cat.key === 'youth' },
  { key: 'deep', word: '말씀을 깊이 배우고 싶은 성도', match: (p) => p.cat.key === 'shepherd' || p.name_ko.includes('바이블') },
  { key: 'daily', word: '매일 혼자 묵상하고 싶은 성도', match: (p) => p.cat.key === 'qt' || p.cat.key === 'cell' || p.name_ko.includes('바이블') },
  { key: 'officer', word: '직분을 받은 성도', match: (p) => p.name_ko.includes('경서') },
]
type When = { key: string; word: string; match: (s: EduSession) => boolean }
const WHEN: When[] = [
  { key: 'any', word: '언제든', match: () => true },
  { key: 'sunAm', word: '주일 오전', match: (s) => s.day === 0 && s.h < 12 },
  { key: 'sunPm', word: '주일 오후', match: (s) => s.day === 0 && s.h >= 12 },
  { key: 'dayW', word: '평일 낮', match: (s) => s.day > 0 && s.h < 18 },
  { key: 'eveW', word: '평일 저녁', match: (s) => s.day > 0 && s.h >= 18 },
]

const Slot = ({ word, active, onClick }: { word: string; active: boolean; onClick: () => void }) => (
  <button type="button" className={`eds-c-slot ${active ? 'is-active' : ''}`} onClick={onClick}>
    <span key={word} className="eds-c-word">
      {word}
    </span>
    <span className="eds-c-caret" aria-hidden="true">
      ▾
    </span>
  </button>
)

const VariantC = ({ programs, now, mobile, open }: VProps) => {
  const [who, setWho] = useState<Who>(WHO[3])
  const [when, setWhen] = useState<When>(WHEN[0])
  const [editing, setEditing] = useState<'who' | 'when' | null>(null)
  const [all, setAll] = useState(false)
  const real = programs.filter((p) => !p.reading)
  const forWho = real.filter(who.match)
  const hits = forWho.filter((p) => when.key === 'any' || p.sessions.length === 0 || p.sessions.some(when.match))

  return (
    <div className={`eds-c ${mobile ? 'is-m' : ''}`}>
      <p className="eds-kicker">교육과 훈련 · 나에게 맞는 자리 찾기</p>
      <h2 className="eds-c-sentence">
        저는 <Slot word={who.word} active={editing === 'who'} onClick={() => setEditing(editing === 'who' ? null : 'who')} />
        이고,
        <br />
        <Slot word={when.word} active={editing === 'when'} onClick={() => setEditing(editing === 'when' ? null : 'when')} />
        {when.key === 'any' ? ' 시간이 돼요.' : '에 시간이 돼요.'}
      </h2>

      {editing && (
        <div className="eds-c-choices" key={editing}>
          {(editing === 'who' ? WHO : WHEN).map((x) => {
            const on = editing === 'who' ? x.key === who.key : x.key === when.key
            return (
              <button
                key={x.key}
                type="button"
                className={on ? 'is-on' : ''}
                onClick={() => {
                  if (editing === 'who') setWho(x as Who)
                  else setWhen(x as When)
                  setEditing(null)
                }}
              >
                {x.word}
              </button>
            )
          })}
        </div>
      )}

      <div className="eds-c-result">
        <p className="eds-c-count">
          딱 맞는 자리 <Roll value={hits.length} className="text-brand" />곳
        </p>
        {hits.length === 0 ? (
          <p className="eds-c-empty">
            {when.word}엔 맞는 모임이 없어요.{' '}
            <button type="button" onClick={() => setWhen(WHEN[0])}>
              언제든으로 바꿔 보기
            </button>
          </p>
        ) : (
          <div className="eds-c-list" key={who.key + when.key}>
            {hits.map((p, i) => {
              const s = p.sessions.find((x) => when.key === 'any' || when.match(x)) ?? p.sessions[0]
              return (
                <button key={p.id} type="button" className="eds-c-card" style={{ animationDelay: `${i * 60}ms` }} onClick={() => open(p)}>
                  <span className="eds-c-time">
                    {s ? (
                      <>
                        <small>{DAY_FULL[s.day]}</small>
                        {formatTime(s.h, s.mi, true)}
                      </>
                    ) : (
                      <>
                        <small>시간</small>
                        {(p.meeting_time_ko ?? '').trim() || '안내 예정'}
                      </>
                    )}
                  </span>
                  <span className="eds-c-body">
                    <b>{name(p)}</b>
                    <span>{[p.location_ko, p.leader_ko].filter(Boolean).join(' · ') || p.target_ko}</span>
                  </span>
                  <span className="eds-c-go" aria-hidden="true">
                    →
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      <button type="button" className="eds-c-all" onClick={() => setAll(!all)}>
        {all ? '전체 목록 접기' : `전체 ${real.length}개 과정 다 보기`}
      </button>
      {all && (
        <div className="eds-c-alllist">
          {real.map((p) => (
            <button key={p.id} type="button" onClick={() => open(p)}>
              <span>{p.cat.short}</span>
              {name(p)}
            </button>
          ))}
        </div>
      )}
      {!mobile && <p className="eds-c-hint">밑줄 친 말을 눌러 바꿔 보세요 · {now.getMonth() + 1}월 기준 시간표</p>}
    </div>
  )
}

// ── D 다음 모임까지 ─────────────────────────────────────

const VariantD = ({ programs, now, mobile, open }: VProps) => {
  const upcoming = programs
    .flatMap((p) => p.sessions.map((s) => ({ p, s, m: minutesUntil(s, now) })))
    .sort((a, b) => a.m - b.m)
  const first = upcoming[0]
  const after = upcoming.filter((u) => u !== first).slice(0, 3)
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now)
    date.setDate(now.getDate() + i)
    const d = date.getDay()
    const items = programs
      .flatMap((p) => p.sessions.filter((s) => s.day === d).map((s) => ({ p, s })))
      .sort((a, b) => sMin(a.s) - sMin(b.s))
    // 같은 시각·같은 분야 3개 이상은 한 줄로 묶는다
    const groups: { key: string; s: EduSession; list: P[] }[] = []
    for (const it of items) {
      const g = groups.find((x) => sMin(x.s) === sMin(it.s) && x.list[0].cat.id === it.p.cat.id)
      if (g) g.list.push(it.p)
      else groups.push({ key: it.p.id + it.s.key, s: it.s, list: [it.p] })
    }
    return { date, d, groups, isToday: i === 0 }
  })
  const anytime = programs.filter((p) => !p.reading && p.sessions.length === 0)
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const h = first ? Math.floor(first.m / 60) : 0
  const mm = first ? first.m % 60 : 0
  const dd = Math.floor(h / 24)

  return (
    <div className={`eds-d ${mobile ? 'is-m' : ''}`}>
      {first && (
        <section className="eds-d-hero">
          <div>
            <p className="eds-kicker">교육과 훈련 · 다음 모임까지</p>
            <p className="eds-d-count">
              {first.m === 0 ? (
                <span className="text-brand">지금 모이는 중</span>
              ) : dd >= 1 ? (
                <>
                  <Roll value={dd} />
                  <small>일</small> <Roll value={h % 24} />
                  <small>시간</small>
                </>
              ) : (
                <>
                  <Roll value={h} />
                  <small>시간</small> <Roll value={mm} />
                  <small>분</small>
                </>
              )}
            </p>
            <button type="button" className="eds-d-next" onClick={() => open(first.p)}>
              <b>{name(first.p)}</b>
              <span>
                {DAY_FULL[first.s.day]} {formatTime(first.s.h, first.s.mi, true)} · {first.p.location_ko}
              </span>
            </button>
          </div>
          <ul className="eds-d-after">
            <li className="eds-d-after-label">그다음</li>
            {after.map((u) => (
              <li key={u.p.id + u.s.key}>
                <button type="button" onClick={() => open(u.p)}>
                  <b>
                    {u.s.day === now.getDay() && u.m < 1440 ? '오늘' : DAY_ONE[u.s.day]} {formatTime(u.s.h, u.s.mi, true)}
                  </b>
                  <span>{name(u.p)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="eds-d-sec">오늘부터 7일</h3>
        <div className="eds-d-board">
          {days.map(({ date, d, groups, isToday }) => (
            <div key={date.toDateString()} className={`eds-d-col ${isToday ? 'is-today' : ''} ${groups.length === 0 ? 'is-empty' : ''}`}>
              <div className="eds-d-date">
                <b>{date.getDate()}</b>
                <span>{isToday ? '오늘' : DAY_FULL[d]}</span>
              </div>
              {groups.length === 0 ? (
                <p className="eds-d-rest">모임 없음</p>
              ) : (
                groups.map((g) => (
                  <div key={g.key} className={`eds-d-item ${isToday && isOver(g.s, now) ? 'is-done' : ''}`}>
                    <span className="eds-d-time">{formatTime(g.s.h, g.s.mi, true)}</span>
                    {g.list.length >= 3 ? (
                      <>
                        <button type="button" className="eds-d-group" onClick={() => setOpenGroup(openGroup === g.key ? null : g.key)}>
                          {g.list[0].cat.name_ko} {g.list.length}개 부서 <em>{openGroup === g.key ? '접기' : '펼치기'}</em>
                        </button>
                        {openGroup === g.key && (
                          <span className="eds-d-sub">
                            {g.list.map((p) => (
                              <button key={p.id} type="button" onClick={() => open(p)}>
                                {name(p)}
                              </button>
                            ))}
                          </span>
                        )}
                      </>
                    ) : (
                      g.list.map((p) => (
                        <button key={p.id} type="button" className="eds-d-name" onClick={() => open(p)}>
                          {name(p)}
                        </button>
                      ))
                    )}
                    {isToday && isOver(g.s, now) && <em className="eds-pill is-quiet mt-1">마쳤어요</em>}
                  </div>
                ))
              )}
            </div>
          ))}
        </div>
      </section>

      {anytime.length > 0 && (
        <section>
          <h3 className="eds-d-sec">정해진 시간 없이, 언제든</h3>
          <div className="eds-d-any">
            {anytime.map((p) => (
              <button key={p.id} type="button" onClick={() => open(p)}>
                <span>{p.cat.short}</span>
                <b>{name(p)}</b>
                <small>{(p.meeting_time_ko ?? '').trim() || p.target_ko}</small>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

// ── 페이지 ─────────────────────────────────────────────

const EducationSianPreview = () => {
  const [params, setParams] = useSearchParams()
  const { theme, toggleTheme } = useTheme()
  const v = (params.get('v') as VKey) || 'a'
  const mobile = params.get('m') === '1'
  const meta = VARIANTS.find((x) => x.key === v) ?? VARIANTS[0]
  const { cats, programs } = useData()
  const now = useNow()
  const [detail, setDetail] = useState<P | null>(null)
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, val] of Object.entries(patch)) val === null ? next.delete(k) : next.set(k, val)
    setParams(next, { replace: true })
  }
  const props: VProps = { cats, programs, now, mobile, open: setDetail }
  const body: ReactNode =
    meta.key === 'a' ? <VariantA {...props} /> : meta.key === 'b' ? <VariantB {...props} /> : meta.key === 'c' ? <VariantC {...props} /> : <VariantD {...props} />

  const pill = (on: boolean) =>
    `h-9 px-3.5 rounded-full text-[13px] font-bold border transition-colors ${
      on ? 'bg-brand text-white border-transparent' : 'bg-white dark:bg-white/5 text-ink-strong border-border-light dark:border-border-dark'
    }`

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark pb-24">
      <div className="mx-auto max-w-[1240px] px-5 pt-6">
        <h1 className="text-[18px] font-bold text-ink-strong">/education 교육과 훈련 — 전면 개편 시안 (1차)</h1>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {VARIANTS.map((x) => (
            <button key={x.key} onClick={() => set({ v: x.key })} className={pill(x.key === meta.key)}>
              {x.label}
            </button>
          ))}
          <span className="mx-2 h-5 w-px bg-black/10 dark:bg-white/15" />
          <button onClick={() => set({ m: mobile ? null : '1' })} className={pill(mobile)}>
            {mobile ? '모바일 (390)' : 'PC'}
          </button>
          <button onClick={toggleTheme} className="ml-1 text-[13px] underline text-gray-500 dark:text-white/55">
            {theme === 'dark' ? '라이트로' : '다크로'}
          </button>
        </div>
        <p className="mt-3 text-[14px] font-bold text-brand">{meta.idea}</p>
        <p className="mt-1 text-[13.5px] leading-[1.65] text-gray-600 dark:text-white/60 break-keep max-w-[900px]">{meta.note}</p>

        <div className={`mt-6 ${mobile ? 'w-[390px]' : ''}`}>
          <div
            key={meta.key + (mobile ? 'm' : 'p')}
            className={`eds-frame bg-[var(--app-canvas)] dark:bg-background-dark border border-border-light dark:border-border-dark shadow-2xl ${
              mobile ? 'rounded-[30px]' : 'rounded-3xl'
            }`}
          >
            {body}
          </div>
        </div>
      </div>
      {detail && <Detail p={detail} mobile={mobile} now={now} onClose={() => setDetail(null)} />}
    </div>
  )
}

export default EducationSianPreview
