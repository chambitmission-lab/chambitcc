import { lazy } from 'react'
import { Route } from 'react-router-dom'
import { genealogyLoader, meditationLoader, menuRouteLoaders, parablesLoader, promiseMapLoader, storyEpisodeLoader, verseAlarmLoader } from '../utils/routePreload'

// /bible 섹션 — 읽기·플랜·단어장·지도·스토리·필사·말씀 카드·묵상·알람

const BibleStudy = lazy(menuRouteLoaders['/bible'])
const Genealogy = lazy(genealogyLoader)
const PromiseMap = lazy(promiseMapLoader)
const ParablesPage = lazy(parablesLoader)
const PlanList = lazy(menuRouteLoaders['/bible/plans'])
const PlanDetail = lazy(() => import('../pages/Bible/Plans/PlanDetail'))
const JoinPlan = lazy(() => import('../pages/Bible/Plans/JoinPlan'))
const BibleWordbook = lazy(menuRouteLoaders['/bible/wordbook'])
// 지도·스토리·말씀 카드는 /bible 허브 타일이 미리 받는 청크 — 프리로드 테이블과 같은 로더를 쓴다
const BibleAtlas = lazy(menuRouteLoaders['/bible/atlas'])
const SituationBible = lazy(menuRouteLoaders['/bible/situation'])
const BibleStoryMap = lazy(menuRouteLoaders['/bible/story'])
const BibleStoryEpisode = lazy(storyEpisodeLoader)
const BibleTypingHome = lazy(menuRouteLoaders['/bible/typing'])
const BibleTypingSprint = lazy(() => import('../pages/Bible/Typing/TypingSprint'))
const BibleTypingSession = lazy(() => import('../pages/Bible/Typing/TypingSession'))
const BibleTypingDaily = lazy(() => import('../pages/Bible/Typing/TypingDaily'))
const BibleTypingManna = lazy(() => import('../pages/Bible/Typing/manna/MannaPage'))
const BibleTypingLink = lazy(() => import('../pages/Bible/Typing/link/VerseLinkPage'))
const BibleTypingRelay = lazy(() => import('../pages/Bible/Typing/TypingRelay'))
const BibleTypingRelayJoin = lazy(() => import('../pages/Bible/Typing/TypingRelayJoin'))
const PhotoVerse = lazy(menuRouteLoaders['/bible/photo-verse'])
const MeditationPage = lazy(meditationLoader)
const VerseAlarmPage = lazy(verseAlarmLoader)
// 살아 있는 성경 마을(시험판) — 산상수훈 그림 무대. 이 화면에서만 받는 청크
const BibleDiorama = lazy(() => import('../pages/Bible/Diorama/DioramaPage'))
// 성경 라디오(1차) — 켜면 알아서 들려준다. 반응을 보는 단계라 메뉴엔 없고 주소로만 들어온다
const BibleRadio = lazy(() => import('../pages/Bible/Radio/RadioPage'))

export const bibleRoutes = (
  <>
    <Route path="/bible" element={<BibleStudy />} />
    <Route path="/bible/genealogy" element={<Genealogy />} />
    <Route path="/bible/promises" element={<PromiseMap />} />
    <Route path="/bible/parables" element={<ParablesPage />} />
    <Route path="/bible/plans" element={<PlanList />} />
    {/* 정적 경로를 :planId 보다 먼저 — 나만의 플랜 초대 링크 랜딩 */}
    <Route path="/bible/plans/join/:code" element={<JoinPlan />} />
    <Route path="/bible/plans/:planId" element={<PlanDetail />} />
    <Route path="/bible/wordbook" element={<BibleWordbook />} />
    <Route path="/bible/situation" element={<SituationBible />} />
    <Route path="/bible/story" element={<BibleStoryMap />} />
    <Route path="/bible/atlas" element={<BibleAtlas />} />
    <Route path="/bible/story/:episodeId" element={<BibleStoryEpisode />} />
    {/* 살아 있는 성경 마을(3D 시험판). /3d 는 예전 주소 — 같은 화면 */}
    <Route path="/bible/diorama" element={<BibleDiorama />} />
    <Route path="/bible/diorama/3d" element={<BibleDiorama />} />
    <Route path="/bible/radio" element={<BibleRadio />} />
    <Route path="/bible/photo-verse" element={<PhotoVerse />} />
    <Route path="/bible/meditation" element={<MeditationPage />} />
    <Route path="/bible/alarm" element={<VerseAlarmPage />} />
    <Route path="/bible/typing" element={<BibleTypingHome />} />
    <Route path="/bible/typing/sprint" element={<BibleTypingSprint />} />
    <Route path="/bible/typing/daily" element={<BibleTypingDaily />} />
    <Route path="/bible/typing/manna" element={<BibleTypingManna />} />
    <Route path="/bible/typing/link" element={<BibleTypingLink />} />
    {/* 정적 경로(join)를 :id 보다 먼저 — 릴레이 필사 초대 링크 랜딩 */}
    <Route path="/bible/typing/relay/join/:code" element={<BibleTypingRelayJoin />} />
    <Route path="/bible/typing/relay/:id" element={<BibleTypingRelay />} />
    <Route path="/bible/typing/:book/:chapter" element={<BibleTypingSession />} />
    <Route path="/bible/:bookNumber/:chapter" element={<BibleStudy />} />
  </>
)
