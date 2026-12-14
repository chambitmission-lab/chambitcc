import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import BibleSideRail from '../../../../components/bible/BibleSideRail'
import { getLinkBoard, getLinkSet, type LinkBoard, type LinkRunResult, type LinkSet } from '../../../../api/bibleTyping'
import { bibleTypingKeys, useLinkSummary, useSubmitLink } from '../../../../hooks/useBibleTyping'
import { useCountUp } from '../../../../hooks/useCountUp'
import { tokenStore } from '../../../../utils/tokenStore'
import { showToast } from '../../../../utils/toast'
import { formatNumberKo as fmt } from '../../../../utils/formatNumber'
import { ensureFontFamily } from '../../../../utils/deferredFonts'
import { daysLeftInWeek } from '../manna/mannaSkin'
import chambiJoy from '../../../../components/chatbot/img/joy.webp'
import LinkPlay from './LinkPlay'
import LinkBoards from './LinkBoards'
import { LIVES, MAX_MULT, linkPersona, type LinkResult } from './linkGame'
import { isLinkMuted, linkSfx, primeLinkSound, setLinkMuted } from './linkSound'
import '../typing.css'
import './verse-link.css'

type Phase = 'start' | 'loading' | 'playing' | 'over'

interface Finished {
  set: LinkSet
  result: LinkResult
  saved: LinkRunResult | null
  /** 저장 직후 새로 받은 오늘 순위 — 치고 올라가기 연출용 */
  board: LinkBoard | null
}

const JarIcon = () => (
  <svg viewBox="0 0 16 20" aria-hidden>
    <path d="M5 1.5h6M5.5 1.5v3C2.5 6 1.5 8.5 1.5 12c0 4 2.5 6.5 6.5 6.5s6.5-2.5 6.5-6.5c0-3.5-1-6-4-7.5v-3" />
  </svg>
)

/** 이번 주 순위가 언제 마감되는지 — 주일이면 오늘 밤 */
const weekDeadline = () => {
  const left = daysLeftInWeek()
  return left === 0 ? '이번 주 순위 오늘 밤 마감' : `이번 주 순위 마감까지 ${left}일`
}

/** 드롭 히어로 — 제목·한 줄 안내, 오른쪽 한 줄로만 말씀 조각이 번갈아 떨어진다 */
const DropHero = () => (
  <div className="vl-dhero">
    <h2>
      말씀
      <br />
      <span>잇기</span>
    </h2>
    <p>흩어진 말씀 조각을 순서대로 눌러 한 절씩 이어요</p>
    <span className="vl-stk" aria-hidden>
      톡!
    </span>
    {['여호와는', '목자시니'].map((w, i) => (
      <span key={w} className="vl-fall" style={{ animationDelay: `${i * 1.7}s` }} aria-hidden>
        {w}
      </span>
    ))}
  </div>
)

const DropResult = ({ f, total, score, rank }: { f: Finished; total: number; score: number; rank: number | null }) => {
  const p = linkPersona(f.result, total)
  const tags = [
    f.result.cleared ? '#다섯절완주' : `#${f.result.versesDone}절까지`,
    f.result.maxCombo >= 5 ? `#콤보${f.result.maxCombo}` : null,
    f.saved?.is_best ? '#최고기록' : null,
    rank ? `#오늘${rank}위` : null,
  ].filter(Boolean) as string[]
  const d = new Date()
  return (
    <div className={`vl-story is-${p.key}`}>
      <small className="vl-story__ey">
        오늘의 말씀 잇기 · {d.getMonth() + 1}월 {d.getDate()}일
      </small>
      <h2>
        오늘의 나는
        <br />
        <span>{p.title}</span>
      </h2>
      <p>{p.desc}</p>
      <div className="vl-story__tags">
        {tags.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <span className={`vl-story__blob is-${p.tone}`} aria-hidden>
        {p.mascot ? <img src={chambiJoy} alt="" /> : <span>{p.icon}</span>}
      </span>
      <div className="vl-story__grid">
        <div className="is-lime">
          <small>점수</small>
          <b>{fmt(score)}</b>
        </div>
        <div>
          <small>오늘 순위</small>
          <b>{rank ? `${rank}위` : '–'}</b>
        </div>
        <div>
          <small>{p.stat.label}</small>
          <b>{p.stat.value}</b>
        </div>
        <div>
          <small>깨진 항아리</small>
          <b>
            {f.result.mistakes}/{LIVES}
          </b>
        </div>
      </div>
    </div>
  )
}

/** 로그인 전 — 순위판 자리에 안내 한 장 */
const GuestBoard = () => (
  <section className="vl-board vl-guest">
    <h3>
      <span>오늘 순위</span>
    </h3>
    <p>
      로그인하면 오늘 순위·이번 주 순위·부서 대항에 함께 올라가요.
      <br />
      로그인 없이도 바로 할 수 있어요.
    </p>
    <Link to="/login" className="vl-cta is-ghost">
      로그인하기
    </Link>
  </section>
)

const ResultView = ({ f, loggedIn, saving, onAgain, onBack }: {
  f: Finished
  loggedIn: boolean
  saving: boolean
  onAgain: () => void
  onBack: () => void
}) => {
  const countMs = 1100
  const score = useCountUp(f.result.score, { durationMs: countMs })
  const [toast, setToast] = useState<string | null>(null)
  const rank = f.saved?.rank ?? null

  // 완주면 두구두구 → 챙! → 팡파레, 항아리가 다 깨졌으면 슬픈 트롬본
  useEffect(() => {
    if (f.result.cleared) {
      linkSfx.drumroll(countMs / 1000)
      linkSfx.cymbal(countMs / 1000)
      const t = setTimeout(() => linkSfx.fanfare(), countMs + 150)
      return () => clearTimeout(t)
    }
    linkSfx.sadTrombone()
    // 결과 화면에 들어올 때 한 번
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const note = !loggedIn ? (
    <p className="vl-note">
      <Link to="/login">로그인</Link>하면 기록이 남고 오늘 순위·부서 대항에 올라가요
    </p>
  ) : saving && !f.saved ? (
    <p className="vl-note">기록을 저장하는 중…</p>
  ) : f.saved && !f.saved.counted ? (
    <p className="vl-note">이번 판은 순위에 들어가지 않았어요(어제 판이거나 확인이 필요한 기록)</p>
  ) : null

  return (
    <div className={`vl-result${loggedIn ? '' : ' is-solo'}`}>
      <DropResult f={f} total={f.set.verses.length} score={score} rank={rank} />

      {note}

      {loggedIn && (
        <div className="vl-boardwrap">
          {toast && (
            <div key={toast} className="vl-toast">
              {toast}
            </div>
          )}
          <LinkBoards
            climb={f.saved?.counted && f.board ? { board: f.board, prevRank: f.saved.prev_rank } : null}
            onPassed={(names) => {
              if (!names.length || toast) return
              const last = names[names.length - 1]
              setToast(`${last}님을 앞질렀어요`)
            }}
          />
        </div>
      )}

      <div className="vl-resfoot">
        <button type="button" className="vl-cta" onClick={onAgain}>
          <span>한 판 더</span>
          <span aria-hidden>↻</span>
        </button>
        <button type="button" className="vl-cta is-ghost" onClick={onBack}>
          처음으로
        </button>
      </div>
    </div>
  )
}

/** 필사 미니게임 '말씀 잇기' — 흩어진 말씀 조각을 순서대로 눌러 다섯 절을 잇는다 */
const VerseLinkPage = () => {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const loggedIn = !!tokenStore.getAccess()
  const [phase, setPhase] = useState<Phase>('start')
  const [set, setSet] = useState<LinkSet | null>(null)
  const [finished, setFinished] = useState<Finished | null>(null)
  const [muted, setMuted] = useState(isLinkMuted)
  const { data: summary } = useLinkSummary()
  const submit = useSubmitLink()

  const start = async () => {
    primeLinkSound()
    linkSfx.click()
    setPhase('loading')
    try {
      // 늘 새로 받는다 — 자정을 넘긴 옛 판으로 치면 순위에 들어가지 않는다
      const data = await qc.fetchQuery({ queryKey: bibleTypingKeys.linkSet(), queryFn: getLinkSet, staleTime: 0 })
      if (!data.verses.length) throw new Error('empty')
      setSet(data)
      setPhase('playing')
    } catch {
      showToast('오늘의 말씀 조각을 불러오지 못했어요', 'error')
      setPhase('start')
    }
  }

  const onOver = (result: LinkResult) => {
    if (!set) return
    setFinished({ set, result, saved: null, board: null })
    setPhase('over')
    window.scrollTo({ top: 0 })
    if (!loggedIn || result.pieces === 0) return
    submit.mutate(
      {
        set_date: set.date, score: result.score, verses_done: result.versesDone, perfect_verses: result.perfectVerses,
        pieces: result.pieces, mistakes: result.mistakes, max_combo: result.maxCombo, duration_ms: result.durationMs,
      },
      {
        onSuccess: async (saved) => {
          let board: LinkBoard | null = null
          try {
            board = await qc.fetchQuery({ queryKey: bibleTypingKeys.linkBoard('today'), queryFn: () => getLinkBoard('today'), staleTime: 0 })
          } catch {
            /* 순위표는 탭에서 다시 받는다 */
          }
          setFinished((f) => (f ? { ...f, saved, board } : f))
        },
        onError: () => showToast('기록을 저장하지 못했어요', 'error'),
      },
    )
  }

  const toggleMute = () => {
    setLinkMuted(!muted)
    setMuted(!muted)
    if (muted) linkSfx.tap(4)
  }

  // 드롭 제목 서체(Black Han Sans)는 이 화면에서만 붙인다
  useEffect(() => {
    void ensureFontFamily('blackHanSans')
  }, [])

  return (
    <div className="bt-page bg-[var(--app-canvas)] dark:bg-background-dark page-stage">
      <div className="lg:max-w-[1240px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-5 lg:pt-2 lg:pb-12">
        <BibleSideRail active="typing" />

        <main className="bt-shell bt-shell--session vl-shell vl-skin vl-skin--drop">
          {/* 머리 — 한 판 화면의 HUD 와 같은 단추 */}
          <header className="vl-top">
            <button type="button" className="vl-hudbtn" onClick={() => navigate('/bible/typing')} aria-label="필사 홈으로">
              <span className="material-icons-round">arrow_back</span>
            </button>
            <h1 className="vl-top__t">필사 미니게임</h1>
            <button type="button" className="vl-hudbtn" onClick={toggleMute} aria-label={muted ? '소리 켜기' : '소리 끄기'}>
              <span className="material-icons-round">{muted ? 'volume_off' : 'volume_up'}</span>
            </button>
          </header>

          {phase === 'over' && finished ? (
            <ResultView
              f={finished}
              loggedIn={loggedIn}
              saving={submit.isPending}
              onAgain={() => void start()}
              onBack={() => setPhase('start')}
            />
          ) : (
            <div className="vl-startgrid">
              <section className="vl-start">
                <div className="vl-season">
                  <span>{weekDeadline()}</span>
                </div>

                <DropHero />

                {loggedIn && (
                  <div className="vl-kpis vl-kpis--2">
                    <div>
                      <b>{summary?.best ? `${fmt(summary.best)}점` : '–'}</b>
                      <span>내 최고점</span>
                    </div>
                    <div>
                      <b>{summary?.today ? `${summary.today.rank}위` : '–'}</b>
                      <span>{summary?.players_today ? `오늘 ${summary.players_today}명 중 내 순위` : '오늘 내 순위'}</span>
                    </div>
                  </div>
                )}

                <div className="vl-rules">
                  <div>
                    <b>5절</b>짧은 절부터
                    <br />
                    점점 길게
                  </div>
                  <div>
                    <b>최대 ×{MAX_MULT}</b>연달아 맞히면
                    <br />
                    점수가 커져요
                  </div>
                  <div>
                    <b className="vl-rules__jar">
                      <JarIcon />×{LIVES}
                    </b>
                    틀릴 때마다
                    <br />
                    하나씩 깨져요
                  </div>
                </div>

                <div className="vl-startfoot">
                  <button type="button" className="vl-cta" onClick={() => void start()} disabled={phase === 'loading'}>
                    <span>{phase === 'loading' ? '말씀 조각 준비 중…' : '도전 시작'}</span>
                    <span aria-hidden>→</span>
                  </button>
                </div>
              </section>

              <aside className="vl-side">{loggedIn ? <LinkBoards /> : <GuestBoard />}</aside>
            </div>
          )}
        </main>
      </div>

      {phase === 'playing' && set && (
        <LinkPlay key={set.date + set.seed} set={set} onOver={onOver} onQuit={() => setPhase('start')} />
      )}
    </div>
  )
}

export default VerseLinkPage
