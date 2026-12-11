// 교육과 훈련 (/education) — 2026-12 '문장으로 찾기' 개편
//
// 27개 과정을 카드로 늘어놓던 카탈로그(벤토·시간표·표지 카드)를 걷고, 문장 하나로 찾게 했다:
//   왼쪽  "저는 [청년]이고, [평일 저녁]에 시간이 돼요."  — 고를 말이 세로로 다 보이는 빈칸 두 개
//   오른쪽 고른 문장에 맞는 과정을 가까운 때부터 — 오늘 / 내일 / 이번 주 안에 / 다음 주 / 정해진 때 없이
// 과정을 누르면 하단 시트(언제·어디서·누가). 맨 아래 '조건 없이 전체 보기'로 모든 과정도 열린다.
// 요일·시각은 컬럼이 없어 eduSchedule 이 meeting_time/description 문장을 읽는다 — 읽히지 않는
// 과정은 '정해진 때 없이'로 갈 뿐 지어내지 않는다. 빈 값('') = 미확인 → 줄을 숨긴다.
// 옛 딥링크 ?cat=youth 는 그 분야에 맞는 '누구'로 미리 골라 둔다(?who= / ?when= 도 받는다).
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTickingNow } from '../../hooks/useTickingNow'
import { useLanguage } from '../../contexts/LanguageContext'
import { useAboutContent } from '../../hooks/useAboutContent'
import { useEducationTree } from '../../hooks/useEducation'
import { EditableText } from '../../components/AboutEditor'
import { categoryText, programText } from '../../types/education'
import { can } from '../../utils/access'
import { useTheme } from '../../contexts/ThemeContext'
import { visitSceneFor } from '../../utils/themeAssets'
import './education.css'
import { PencilIcon } from './EduIcons'
import { stripStage } from './eduSchedule'
import { CATEGORY_TO_WHO, WHEN, WHO, findHits, isReading, josaI, toFinderPrograms } from './eduFinder'
import { EmptyState, QuickLink, Skeleton } from './components/EduBits'
import { NearList } from './components/NearList'
import { ProgramSheet, type Labels } from './components/ProgramSheet'
import { RollNumber } from './components/RollNumber'
import { WordColumn } from './components/WordColumn'

const Education = () => {
  const navigate = useNavigate()
  const { language } = useLanguage()
  const ko = language === 'ko'
  const { tx } = useAboutContent()
  const { categories, isLoading } = useEducationTree()
  const isAdminUser = can('content:manage')
  const { theme } = useTheme()
  // 이번 계절의 참빛교회(오시는 길과 같은 사진) — PC 는 판 발치에 전경 전체, 모바일은 첫 화면 창
  const scene = visitSceneFor(theme)
  const [params] = useSearchParams()
  // 1분마다 다시 그려 '4시간 뒤'·'오늘' 묶음이 낡지 않게(탭이 숨겨진 동안은 멈춤)
  const nowMs = useTickingNow(60_000)
  const now = useMemo(() => new Date(nowMs), [nowMs])
  const [openProgramId, setOpenProgramId] = useState<number | null>(null)
  const [showAll, setShowAll] = useState(false)

  const visible = useMemo(() => categories.filter((c) => c.programs.length > 0), [categories])
  const all = useMemo(() => toFinderPrograms(visible), [visible])

  // 이 교회 데이터로 한 곳도 안 걸리는 '누구'는 빈칸에서 뺀다
  const whoOptions = useMemo(
    () => WHO.filter((w) => all.some(w.match)).map((w) => ({ key: w.key, word: ko ? w.ko : w.en })),
    [all, ko],
  )
  const whenOptions = useMemo(() => WHEN.map((w) => ({ key: w.key, word: ko ? w.ko : w.en })), [ko])

  // 처음 고른 말 — ?who= > ?cat= > 청년. 데이터가 오기 전엔 고정값으로 두었다가 걸리는 말로 맞춘다
  const [whoPick, setWho] = useState(() => params.get('who') ?? CATEGORY_TO_WHO[params.get('cat') ?? ''] ?? 'youth')
  const [whenKey, setWhen] = useState(() => (WHEN.some((w) => w.key === params.get('when')) ? params.get('when')! : 'any'))
  const whoKey = whoOptions.some((o) => o.key === whoPick) ? whoPick : whoOptions[0]?.key ?? whoPick

  const whoWord = whoOptions.find((o) => o.key === whoKey)?.word ?? ''
  const whenWord = whenOptions.find((o) => o.key === whenKey)?.word ?? ''
  const hits = useMemo(() => findHits(all, whoKey, whenKey), [all, whoKey, whenKey])

  // 시트는 읽을거리(훈련 프로세스·추천사)도 연다 — 전체 목록에서만 보인다
  const categoryOf = useMemo(() => new Map(visible.flatMap((c) => c.programs.map((p) => [p.id, c] as const))), [visible])
  const openCategory = openProgramId != null ? categoryOf.get(openProgramId) ?? null : null
  const openProgram = openCategory?.programs.find((p) => p.id === openProgramId) ?? null
  const labels: Labels = {
    time: tx('educationTimeLabel'),
    leader: tx('educationLeaderLabel'),
    location: tx('educationLocationLabel'),
    target: tx('educationTargetLabel'),
    pending: tx('educationPendingHint'),
  }

  const whoTail = (w: string) => (ko ? `${josaI(w)}고,` : ',')
  const whenTail = (_: string, k: string) => (ko ? (k === 'any' ? ' 시간이 돼요.' : '에 시간이 돼요.') : ' works for me.')
  const echo = ko
    ? `“${whoWord}${josaI(whoWord)}고, ${whenWord}${whenKey === 'any' ? '' : '에'}”`
    : `“I'm ${whoWord}, ${whenWord.toLowerCase()}”`

  return (
    <div className="bg-[var(--app-canvas)] dark:bg-background-dark min-h-screen page-stage">
      <div className="lg:max-w-[1240px] lg:mx-auto lg:px-5 lg:pt-3 lg:pb-12">
        {/* 모바일 첫 화면 창 — 계절 교회 사진 왼쪽 하늘에 제목. 오른쪽 끝에 맞춰 교회·나무가 잘리지 않게(PC 는 판 발치 사진) */}
        {scene && (
          <div className={`edu-hero is-${scene.inkMobile ?? scene.ink}`}>
            <img
              src={scene.src.replace(/\.webp$/, '-m.webp')}
              alt=""
              aria-hidden="true"
              fetchPriority="high"
              decoding="async"
            />
            <div className="edu-hero-copy">
              <p className="edu-hero-eyebrow">{ko ? '참빛교회' : 'Chambit Church'}</p>
              <h1 className="edu-hero-title">
                <EditableText fieldKey="educationBadge" isAdmin={isAdminUser}>
                  {tx('educationBadge')}
                </EditableText>
              </h1>
              <p className="edu-hero-hint">{ko ? '나에게 맞는 말을 눌러 주세요' : 'Tap the words that fit you'}</p>
            </div>
          </div>
        )}
        <div className="edu-shell">
          {scene && (
            <div className="edu-scene" aria-hidden="true" style={{ aspectRatio: scene.aspect }}>
              <img
                src={scene.src}
                srcSet={`${scene.src.replace(/\.webp$/, '-m.webp')} 1280w, ${scene.src} 2048w`}
                sizes="(min-width: 1024px) 1200px, 100vw"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </div>
          )}
          <header className="edu-top">
            {/* PC 제목 — 모바일은 위 첫 화면 창(.edu-hero)이 대신한다 */}
            <h2 className={`edu-kicker ${scene ? 'is-pc-only' : ''}`}>
              <EditableText fieldKey="educationBadge" isAdmin={isAdminUser}>
                {tx('educationBadge')}
              </EditableText>
              <span className="edu-kicker-hint">{ko ? ' · 나에게 맞는 말을 눌러 주세요' : ' · Tap the words that fit you'}</span>
            </h2>
            <div className="edu-links">
              <QuickLink to="/worship" icon="clock" label={tx('educationWorshipLink')} />
              <QuickLink to="/classes" icon="note" label={tx('educationClassLink')} />
              {isAdminUser && (
                <button type="button" onClick={() => navigate('/admin/education')} className="edu-admin-btn">
                  <PencilIcon width={13} height={13} className="shrink-0" />
                  {ko ? '부서 관리' : 'Manage'}
                </button>
              )}
            </div>
          </header>

          {isLoading && categories.length === 0 ? (
            <Skeleton />
          ) : all.length === 0 ? (
            <EmptyState
              title={tx('educationEmptyTitle')}
              hint={tx('educationEmptyHint')}
              isAdmin={isAdminUser}
              ko={ko}
              onGoAdmin={() => navigate('/admin/education')}
            />
          ) : (
            <div className="edu-finder">
              {/* 왼쪽 — 문장 */}
              <div className="edu-sentence">
                <div className="edu-part">
                  <span className="edu-fixed">{ko ? '저는' : "I'm"}</span>
                  <WordColumn label={ko ? '나는' : 'I am'} options={whoOptions} value={whoKey} onChange={setWho} tail={whoTail} />
                </div>
                <div className="edu-part">
                  <WordColumn label={ko ? '시간' : 'Time'} options={whenOptions} value={whenKey} onChange={setWhen} tail={whenTail} />
                </div>
              </div>

              {/* 오른쪽 — 가까운 순서 */}
              <section className="edu-result" aria-live="polite" aria-label={ko ? '맞는 과정' : 'Matching programs'}>
                <p key={`echo-${whoKey}-${whenKey}`} className="edu-echo">
                  {echo}
                </p>
                <p className="edu-count">
                  <RollNumber value={hits.length} className="text-brand" />
                  {ko ? '곳, 가까운 순서로' : ` match${hits.length === 1 ? '' : 'es'}, soonest first`}
                </p>
                {hits.length === 0 ? (
                  <p className="edu-empty">
                    {ko ? `${whenWord}엔 맞는 모임이 없어요.` : 'Nothing at that time.'}{' '}
                    <button type="button" onClick={() => setWhen('any')}>
                      {ko ? '언제든으로 바꿔 보기' : 'Try anytime'}
                    </button>
                  </p>
                ) : (
                  <div key={`list-${whoKey}-${whenKey}`}>
                    <NearList hits={hits} whenKey={whenKey} now={now} language={language} onOpen={setOpenProgramId} />
                  </div>
                )}

                <button type="button" className="edu-all-toggle" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
                  {showAll ? (ko ? '전체 목록 접기' : 'Hide all') : ko ? `조건 없이 전체 ${all.length}개 과정 보기` : `See all ${all.length} programs`}
                </button>
                {showAll && (
                  <div className="edu-all">
                    {visible.map((c) => (
                      <div key={c.id} className="edu-all-cat">
                        <h3>{categoryText(c, 'name', language)}</h3>
                        <div>
                          {c.programs.map((p) => (
                            <button key={p.id} type="button" className={isReading(p) ? 'is-reading' : ''} onClick={() => setOpenProgramId(p.id)}>
                              {stripStage(programText(p, 'name', language))}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>

      {openProgram && (
        <ProgramSheet
          program={openProgram}
          category={openCategory}
          now={now}
          language={language}
          labels={labels}
          onClose={() => setOpenProgramId(null)}
        />
      )}
    </div>
  )
}

export default Education
