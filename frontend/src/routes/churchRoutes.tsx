import { lazy } from 'react'
import { Route } from 'react-router-dom'
import { eventDetailLoader, floorsClassicLoader, menuRouteLoaders, prayerCardLoader } from '../utils/routePreload'

// 교회 소개·예배·소식·행사·참여(설문·좌석·선거)
// 햄버거 메뉴 페이지는 routePreload 의 로더를 공유해 프리로드 청크를 재사용한다

const About = lazy(menuRouteLoaders['/about'])
const Greeting = lazy(menuRouteLoaders['/greeting'])
const Vision = lazy(menuRouteLoaders['/vision'])
const Visit = lazy(menuRouteLoaders['/visit'])
const Floors = lazy(menuRouteLoaders['/floors'])
const FloorsClassic = lazy(floorsClassicLoader)
const Organization = lazy(menuRouteLoaders['/organization'])
const People = lazy(menuRouteLoaders['/people'])
const Yegrina = lazy(menuRouteLoaders['/yegrina'])
const Serve = lazy(menuRouteLoaders['/serve'])
const History = lazy(menuRouteLoaders['/history'])
const TV = lazy(() => import('../pages/TV/TV'))
const Education = lazy(menuRouteLoaders['/education'])
const Mission = lazy(menuRouteLoaders['/mission'])
const Ministry = lazy(menuRouteLoaders['/ministry'])
const News = lazy(menuRouteLoaders['/news'])
const Participate = lazy(() => import('../pages/Participate/Participate'))
const Online = lazy(() => import('../pages/Online/Online'))
const Culture = lazy(menuRouteLoaders['/culture'])
const SurveyList = lazy(menuRouteLoaders['/survey'])
const SurveyDetail = lazy(() => import('../pages/Survey/SurveyDetail'))
// 한 해 기도제목 카드 — 연말·연초 홈 배너로 들어온다
const PrayerCardPage = lazy(prayerCardLoader)
const SeatEventList = lazy(menuRouteLoaders['/seats'])
const SeatEventDetail = lazy(() => import('../pages/Seats/SeatEventDetail'))
const ElectionList = lazy(() => import('../pages/Election/ElectionList'))
const ElectionDetail = lazy(() => import('../pages/Election/ElectionDetail'))
// 명단 투표 — 앱 계정 없이 스크린 QR + 이름·번호 뒷자리로 입장(공동의회)
const VoteHome = lazy(() => import('../pages/Vote/VoteHome'))
const VoteElection = lazy(() => import('../pages/Vote/VoteElection'))
const Worship = lazy(menuRouteLoaders['/worship'])
const Sermon = lazy(menuRouteLoaders['/sermon'])
const EventCalendar = lazy(menuRouteLoaders['/events'])
const EventDetail = lazy(eventDetailLoader)

export const churchRoutes = (
  <>
    <Route path="/about" element={<About />} />
    <Route path="/greeting" element={<Greeting />} />
    <Route path="/vision" element={<Vision />} />
    <Route path="/visit" element={<Visit />} />
    <Route path="/floors" element={<Floors />} />
    {/* 층별 안내 예전 화면 — 새 화면 시범 운영 중 비교용(FloorsCompare), 의견 수렴 뒤 정리 */}
    <Route path="/floors/classic" element={<FloorsClassic />} />
    <Route path="/organization" element={<Organization />} />
    <Route path="/people" element={<People />} />
    <Route path="/yegrina" element={<Yegrina />} />
    <Route path="/serve" element={<Serve />} />
    <Route path="/history" element={<History />} />
    {/* 발자취 새 화면 시범 운영 — 성도 의견 수렴 중, 기존 화면은 그대로 유지 */}
    <Route path="/tv" element={<TV />} />
    <Route path="/education" element={<Education />} />
    <Route path="/mission" element={<Mission />} />
    <Route path="/ministry" element={<Ministry />} />
    <Route path="/news" element={<News />} />
    <Route path="/participate" element={<Participate />} />
    <Route path="/online" element={<Online />} />
    <Route path="/culture" element={<Culture />} />
    <Route path="/survey" element={<SurveyList />} />
    <Route path="/survey/:id" element={<SurveyDetail />} />
    <Route path="/prayer-card" element={<PrayerCardPage />} />
    <Route path="/seats" element={<SeatEventList />} />
    <Route path="/seats/:id" element={<SeatEventDetail />} />
    <Route path="/elections" element={<ElectionList />} />
    <Route path="/elections/:id" element={<ElectionDetail />} />
    <Route path="/vote" element={<VoteHome />} />
    <Route path="/vote/:id" element={<VoteElection />} />
    <Route path="/worship" element={<Worship />} />
    <Route path="/sermon" element={<Sermon />} />
    <Route path="/events" element={<EventCalendar />} />
    <Route path="/events/:id" element={<EventDetail />} />
  </>
)
