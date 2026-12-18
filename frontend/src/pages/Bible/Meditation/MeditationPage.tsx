import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { deriveTimeOfDay, useDailyMeditation, usePrefetchEmotionMeditations } from '../../../hooks/useDailyMeditation'
import {
  useCreateMeditationRecord,
  useMeditationRecords,
  useMeditationStreak,
} from '../../../hooks/useMeditationRecords'
import { isAuthenticated } from '../../../utils/auth'
import { ensureFontFamily } from '../../../utils/deferredFonts'
import BibleSideRail from '../../../components/bible/BibleSideRail'
import { showToast } from '../../../utils/toast'
import type { EmotionTag, TimeOfDay } from '../../../types/meditation'
import { MeditationEmotionGlyph, StreakIcon } from './MeditationIcons'
import { pickKeyPhrase } from './keyPhrase'
import './MeditationPage.css'

/* 2026-12-18 개편 — '말씀 한 장':
   말씀은 상자 없이 편지글처럼(왼쪽 정렬·첫 글자·새길 말 형광펜·손글씨 출처),
   마음은 한 문장 안에서 고르고, 질문·기도는 접힌 쪽지, 남기기는 줄 노트,
   지난 묵상은 상자 없이 노트 뒷장처럼 곁에 둔다. */

const EMOTIONS: { tag: EmotionTag; label: string; word: string }[] = [
  { tag: 'weary', label: '지쳤어요', word: '지친' },
  { tag: 'anxious', label: '불안해요', word: '불안한' },
  { tag: 'lonely', label: '외로워요', word: '외로운' },
  { tag: 'grateful', label: '감사해요', word: '감사한' },
  { tag: 'joyful', label: '기뻐요', word: '기쁜' },
  { tag: 'peaceful', label: '평안해요', word: '평안한' },
]

const TOD_TITLES: Record<TimeOfDay, string> = {
  morning: '아침 묵상',
  afternoon: '오후 묵상',
  evening: '저녁 묵상',
}

const TOD_GREETINGS: Record<TimeOfDay, string> = {
  morning: '고요한 아침, 말씀으로 하루를 열어보세요',
  afternoon: '분주한 오후, 잠시 멈춰 숨을 고르세요',
  evening: '하루를 마무리하며 말씀 안에서 쉬어가세요',
}

/* "오늘의 기도" 예시 — 시간대·감정에 따라 조합되는 짧은 기도문 */
const PRAYER_OPENINGS: Record<TimeOfDay, string> = {
  morning: '주님, 오늘 하루를 주님과 함께 시작합니다.',
  afternoon: '주님, 분주한 하루 가운데 잠시 주님 앞에 멈춰 섭니다.',
  evening: '주님, 오늘 하루를 주님의 손에 내려놓습니다.',
}

const PRAYER_EMOTIONS: Record<EmotionTag, string> = {
  weary: '지친 마음을 주님께 가져갑니다. 새 힘을 주옵소서.',
  anxious: '염려하는 마음을 주님께 맡깁니다. 평안을 주옵소서.',
  lonely: '외로운 마음 가운데 함께하심을 느끼게 하옵소서.',
  grateful: '베풀어주신 은혜에 감사드립니다.',
  joyful: '주신 기쁨이 주님께로부터 온 것임을 고백합니다.',
  peaceful: '주시는 평안을 누리며 감사드립니다.',
}

/* 줄 노트가 막막할 때 누르는 시작 말 */
const STARTERS = [
  { label: '감사한 것', text: '오늘 감사한 것은 ' },
  { label: '붙잡을 말씀', text: '오늘 붙잡을 말씀은 ' },
  { label: '결단할 것', text: '말씀대로 오늘 ' },
  { label: '기도할 것', text: '주님, ' },
]

const SILENCE_SECONDS = 60
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/* '2026-12-02' 또는 Date → '12월 2일 화요일' (어르신 눈높이: 요일까지 온전히) */
const longDate = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일`
const longDateOf = (ymd: string) => {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number)
  return y && m && d ? longDate(new Date(y, m - 1, d)) : ymd
}

/* 장:절 → '1장 13절' (손글씨 출처) */
const signatureOf = (ref: string) => ref.replace(/(\d+):(\d+)(?:-(\d+))?$/, (_, c, v, e) => `${c}장 ${v}${e ? `~${e}` : ''}절`)

type Note = 'question' | 'prayer' | 'journal'

const MeditationPage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const loggedIn = isAuthenticated()

  /* 홈·말씀알림 등 여러 곳에서 들어오므로 온 곳으로 돌려보낸다.
     딥링크로 이 화면이 첫 진입(key === 'default')이면 앱 밖으로 나가지 않게 /bible 로. */
  const goBack = () => (location.key === 'default' ? navigate('/bible') : navigate(-1))

  const todParam = searchParams.get('tod')
  const timeOfDay: TimeOfDay | undefined =
    todParam === 'morning' || todParam === 'afternoon' || todParam === 'evening'
      ? todParam
      : undefined

  const [emotion, setEmotion] = useState<EmotionTag | undefined>(undefined)
  const [pickingMood, setPickingMood] = useState(false)
  const { data, isLoading, isFetching, error } = useDailyMeditation({ emotion, timeOfDay })
  // 기본 카드가 도착한 뒤 감정 6종을 미리 깔아 두면 첫 클릭도 즉시 바뀐다
  usePrefetchEmotionMeditations(timeOfDay, !!data)
  const { data: streak } = useMeditationStreak()
  const { data: records = [] } = useMeditationRecords(5)
  const createRecord = useCreateMeditationRecord()

  // 편지글 본문(고운바탕)과 손글씨 출처 — 이 화면에서만 쓰는 서체라 온디맨드
  useEffect(() => {
    void ensureFontFamily('gowunBatang')
    void ensureFontFamily('nanumPen')
  }, [])

  const [open, setOpen] = useState<Note | null>('journal')

  /* ── 1분 머물기 — 화면 불을 끄고 말씀만 남긴다 ── */
  const [silenceLeft, setSilenceLeft] = useState<number | null>(null)
  const silenceOn = silenceLeft !== null && silenceLeft > 0
  const silenceDone = silenceLeft === 0

  useEffect(() => {
    if (silenceLeft === null || silenceLeft <= 0) return
    const t = setTimeout(() => setSilenceLeft(silenceLeft - 1), 1000)
    return () => clearTimeout(t)
  }, [silenceLeft])

  /* ── 묵상 기록(줄 노트) ── */
  const [journal, setJournal] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSaveRecord = async () => {
    if (!loggedIn) {
      navigate('/login')
      return
    }
    const content = journal.trim()
    if (!content) {
      showToast('묵상 내용을 적어주세요', 'info')
      return
    }
    setSaving(true)
    try {
      await createRecord.mutateAsync({
        content,
        verse_reference: data?.verse.reference ?? null,
        verse_text: data?.verse.text ?? null,
        emotion: emotion ?? null,
      })
      setJournal('')
      showToast('오늘의 묵상이 기록되었어요', 'success')
    } catch (e) {
      showToast(e instanceof Error ? e.message : '저장에 실패했어요', 'error')
    } finally {
      setSaving(false)
    }
  }

  const prayerText = useMemo(() => {
    const tod = data?.context.time_of_day ?? 'morning'
    const lines = [PRAYER_OPENINGS[tod]]
    if (emotion) lines.push(PRAYER_EMOTIONS[emotion])
    if (data) {
      lines.push(`오늘 주신 말씀, ${data.verse.reference}의 말씀을 마음에 새깁니다.`)
    }
    lines.push('말씀대로 살아갈 힘을 주옵소서. 예수님의 이름으로 기도합니다. 아멘.')
    return lines.join(' ')
  }, [data, emotion])

  /* 새길 한 줄 — 질문·해설과 가장 많이 겹치는 숨 단위 구절(없으면 가운데 줄) */
  const keyPhrase = useMemo(
    () => (data ? pickKeyPhrase(data.verse.text, `${data.meditation_question} ${data.redemptive_note ?? ''}`) : null),
    [data],
  )

  /* 응답이 오기 전에도 시간대 무드가 바로 잡히도록 로컬 시간으로 폴백 */
  const tod: TimeOfDay =
    data?.context.time_of_day ?? timeOfDay ?? deriveTimeOfDay(new Date().getHours())
  const pageTitle = TOD_TITLES[tod]
  const mood = EMOTIONS.find((e) => e.tag === emotion)

  const toggleNote = (n: Note) => setOpen((cur) => (cur === n ? null : n))
  const insertStarter = (text: string) => setJournal((t) => (t ? `${t}\n${text}` : text))

  /* 편지글 본문 — 첫 글자는 크게, 새길 말은 형광펜 */
  const renderLetter = (text: string) => {
    const first = text.charAt(0)
    const at = keyPhrase ? text.indexOf(keyPhrase) : -1
    if (at < 0) {
      return (
        <>
          <span className="mp-letter-cap">{first}</span>
          {text.slice(1)}
        </>
      )
    }
    const end = at + keyPhrase!.length
    // 새길 말이 첫 줄이면 첫 글자는 크게 두고 나머지부터 형광펜
    return (
      <>
        <span className="mp-letter-cap">{first}</span>
        {at > 0 && text.slice(1, at)}
        <mark>{text.slice(Math.max(at, 1), end)}</mark>
        {text.slice(end)}
      </>
    )
  }

  return (
    /* lg+: 좌측 성경 레일 + 본문 2단(좌: 말씀→쪽지→줄 노트 / 우: 지난 묵상 노트 뒷장).
       모바일에선 래퍼가 display:contents 라 한 줄 흐름 그대로다. */
    <div className="mp-stage page-stage">
      <div className="mp-shell">
      <BibleSideRail active="meditation" />
      <div className={`meditation-page${silenceOn ? ' is-dim' : ''}`} data-tod={tod}>
      <header className="mp-header">
        <button type="button" className="mp-back" onClick={goBack} aria-label="뒤로가기">
          <span className="material-icons-round">arrow_back</span>
        </button>
        <h1>{pageTitle}</h1>
        {loggedIn && streak && streak.current_streak > 0 && (
          <span className="mp-streak" title="연속 묵상 일수">
            <StreakIcon size={14} /> {streak.current_streak}일째
          </span>
        )}
        <button
          type="button"
          className="mp-bell"
          onClick={() => navigate('/bible/alarm')}
          aria-label="구절 알람 설정"
        >
          <span className="material-icons-round">notifications</span>
        </button>
      </header>

      <p className="mp-greeting">{TOD_GREETINGS[tod]}</p>

      <div className={`mp-body-grid${loggedIn && records.length > 0 ? '' : ' is-solo'}`}>
        <div className="mp-main">
          {/* 마음 — 한 문장 안에서 고른다. 고르면 본문 안에서 맞는 절이 다시 선택된다 */}
          <section className="mp-mood" aria-label="지금 마음">
            <p className="mp-mood-sentence">
              지금 저는{' '}
              <button
                type="button"
                className={`mp-mood-word${mood ? '' : ' is-empty'}`}
                onClick={() => setPickingMood((x) => !x)}
                aria-expanded={pickingMood}
              >
                {mood ? mood.word : '어떤'}
                <span className="material-icons-round" aria-hidden>expand_more</span>
              </button>{' '}
              마음으로 말씀 앞에 섰어요
            </p>
            {pickingMood && (
              <div className="mp-mood-chips">
                {EMOTIONS.map((e) => (
                  <button
                    key={e.tag}
                    type="button"
                    className={`mp-emotion-chip${emotion === e.tag ? ' is-active' : ''}`}
                    aria-pressed={emotion === e.tag}
                    onClick={() => {
                      setEmotion(emotion === e.tag ? undefined : e.tag)
                      setPickingMood(false)
                    }}
                  >
                    <MeditationEmotionGlyph emotion={e.tag} size={16} />
                    {e.label}
                  </button>
                ))}
              </div>
            )}
          </section>

          {isLoading ? (
            <div className="mp-skeleton" />
          ) : error || !data ? (
            <div className="mp-error">
              오늘의 묵상을 불러오지 못했어요.
              <br />
              잠시 후 다시 시도해주세요.
            </div>
          ) : (
            <div className={`mp-body${isFetching ? ' is-switching' : ''}`}>
              {/* 말씀 — 편지글 */}
              <section className="mp-letter" key={data.verse.reference}>
                <p className="mp-letter-text">{renderLetter(data.verse.text)}</p>
                <p className="mp-letter-sign">{signatureOf(data.verse.reference)}</p>
                <div className="mp-letter-tools">
                  <button
                    type="button"
                    className="mp-tool-btn"
                    onClick={() =>
                      navigate(
                        `/bible/${data.verse.book_number}/${data.verse.chapter}?verse=${data.verse.verse}`
                      )
                    }
                  >
                    <span className="material-icons-round" aria-hidden>menu_book</span>
                    본문 읽기
                  </button>
                  <button
                    type="button"
                    className="mp-tool-btn"
                    aria-live="polite"
                    onClick={() => setSilenceLeft(silenceOn ? null : SILENCE_SECONDS)}
                  >
                    <span className="material-icons-round" aria-hidden>{silenceOn ? 'light_mode' : 'dark_mode'}</span>
                    {silenceOn
                      ? `${silenceLeft}초 · 불 켜기`
                      : silenceDone
                        ? '잘하셨어요 · 다시 머물기'
                        : '불 끄고 1분 머물기'}
                  </button>
                </div>
                {silenceLeft !== null && (
                  <div
                    className="mp-silence-bar"
                    style={{ transform: `scaleX(${(SILENCE_SECONDS - silenceLeft) / SILENCE_SECONDS})` }}
                  />
                )}
              </section>

              {/* 접힌 쪽지 — 하나만 펼친다 */}
              <div className="mp-notes">
                <section className={`mp-note-card${open === 'question' ? ' is-open' : ''}`}>
                  <button type="button" className="mp-note-head" onClick={() => toggleNote('question')} aria-expanded={open === 'question'}>
                    <b>오늘의 질문</b>
                    {open !== 'question' && <span className="mp-note-peek">{data.meditation_question}</span>}
                    <span className="material-icons-round mp-note-caret" aria-hidden>{open === 'question' ? 'expand_less' : 'expand_more'}</span>
                  </button>
                  {open === 'question' && (
                    <div className="mp-note-body">
                      <p className="mp-question">{data.meditation_question}</p>
                      {data.redemptive_note && <p className="mp-note">{data.redemptive_note}</p>}
                    </div>
                  )}
                </section>

                <section className={`mp-note-card${open === 'prayer' ? ' is-open' : ''}`}>
                  <button type="button" className="mp-note-head" onClick={() => toggleNote('prayer')} aria-expanded={open === 'prayer'}>
                    <b>오늘의 기도</b>
                    {open !== 'prayer' && <span className="mp-note-peek">{prayerText}</span>}
                    <span className="material-icons-round mp-note-caret" aria-hidden>{open === 'prayer' ? 'expand_less' : 'expand_more'}</span>
                  </button>
                  {open === 'prayer' && (
                    <div className="mp-note-body">
                      <p className="mp-prayer">{prayerText}</p>
                      <button
                        type="button"
                        className="mp-tool-btn"
                        onClick={() =>
                          navigate('/prayer-focus', {
                            // 오늘 받은 말씀과 기도문을 품고 들어간다 — 진입 의식·중간 말씀·말씀 카드가 이 말씀을 쓴다
                            state: { meditation: { verseText: data.verse.text, verseRef: data.verse.reference, prayerText } },
                          })
                        }
                      >
                        <span className="material-icons-round" aria-hidden>self_improvement</span>
                        집중 기도하러 가기
                      </button>
                    </div>
                  )}
                </section>

                <section className={`mp-note-card${open === 'journal' ? ' is-open' : ''}`}>
                  <button type="button" className="mp-note-head" onClick={() => toggleNote('journal')} aria-expanded={open === 'journal'}>
                    <b>묵상 남기기</b>
                    {open !== 'journal' && <span className="mp-note-peek">마음에 남은 것을 한 줄로 적어요</span>}
                    <span className="material-icons-round mp-note-caret" aria-hidden>{open === 'journal' ? 'expand_less' : 'expand_more'}</span>
                  </button>
                  {open === 'journal' && (
                    <div className="mp-note-body">
                      <p className="mp-journal-date">{longDate(new Date())} · {data.verse.reference}</p>
                      {loggedIn && (
                        <div className="mp-starters">
                          {STARTERS.map((s) => (
                            <button key={s.label} type="button" onClick={() => insertStarter(s.text)}>
                              + {s.label}
                            </button>
                          ))}
                        </div>
                      )}
                      <textarea
                        className="mp-journal"
                        rows={4}
                        maxLength={3000}
                        placeholder={loggedIn ? '한 줄이면 충분해요' : '로그인하면 묵상을 기록하고 연속 일수를 쌓을 수 있어요'}
                        value={journal}
                        onChange={(e) => setJournal(e.target.value)}
                        disabled={!loggedIn}
                      />
                      <button
                        type="button"
                        className="mp-save-btn"
                        onClick={handleSaveRecord}
                        disabled={saving || (loggedIn && !journal.trim())}
                      >
                        <span className="material-icons-round" aria-hidden>edit_note</span>
                        {loggedIn ? (saving ? '담는 중…' : '오늘 묵상에 담기') : '로그인하고 기록하기'}
                      </button>
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}
        </div>

        {/* 지난 묵상 — 상자 없이 노트 뒷장처럼 */}
        {loggedIn && records.length > 0 && (
          <aside className="mp-records" aria-label="지난 묵상">
            <h2>지난 묵상</h2>
            <ul>
              {records.map((r) => (
                <li key={r.id}>
                  <p className="mp-record-date">
                    {longDateOf(r.record_date)}
                    {r.verse_reference && ` · ${r.verse_reference}`}
                  </p>
                  <p className="mp-record-content">{r.content}</p>
                </li>
              ))}
            </ul>
            <button type="button" className="mp-records-more" onClick={() => navigate('/growth')}>
              신앙 여정에서 모두 보기
              <span className="material-icons-round" aria-hidden>chevron_right</span>
            </button>
          </aside>
        )}
      </div>
      </div>
      </div>
    </div>
  )
}

export default MeditationPage
