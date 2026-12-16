import { lazy, type ComponentType } from 'react'
import { Route } from 'react-router-dom'

// dev 전용 미리보기 — /#/dev/<path>. 백엔드·로그인 없이 배치·시안을 확인한다.
// 프로덕션 빌드에선 import.meta.env.DEV 가 false 로 접혀 표 전체(동적 import 포함)가 번들에서 빠진다.
// 새 미리보기는 아래 표에 한 줄만 추가하면 된다.

type Loader = () => Promise<{ default: ComponentType }>

const previews: [path: string, load: Loader][] = import.meta.env.DEV
  ? [
      // 업적 모달
      ['achievements', () => import('../pages/Profile/components/AchievementModalPreview')],
      // 구절 공유 시트 — 포맷/카드
      ['verse-share', () => import('../pages/Bible/components/VerseSharePreview')],
      // 프로필 헤더 — 아바타 후광/칭호 칩 구도
      ['profile-header', () => import('../pages/Profile/components/ProfileHeaderPreview')],
      // 홈 묵상 카드 — 목 데이터로 레이아웃
      ['meditation-card', () => import('../pages/Home/components/DailyMeditationCardPreview')],
      // 공지 포스터 확대 보기
      ['notice-poster', () => import('../pages/Home/components/NoticePosterPreview')],
      // 공지 본문 서식(경량 마크업) 렌더
      ['notice-markup', () => import('../pages/Admin/components/NoticeMarkupPreview')],
      // 타임캡슐 개봉 후 편지 화면(아침 하늘·우표·종이테이프) / ?arrival=1 도착·개봉 연출
      ['capsule-letter', () => import('../pages/Capsule/CapsuleLetterPreview')],
      // 익명 중보 — 표본 데이터
      ['intercession', () => import('../pages/Intercession/IntercessionPreview')],
      // 섬기는 사람들 — 배치·다크모드 (표본 데이터)
      ['people', () => import('../pages/People/PeoplePreview')],
      // 섬기는 사람들 관리 데스크 — 관리자 로그인 없이 명단·상세·미리보기
      ['people-admin', () => import('../pages/dev/PeopleAdminPreview')],
      // 행사 앨범 관리 데스크 — 관리자 로그인 없이 목록·상세·미리보기
      ['event-albums-admin', () => import('../pages/dev/EventAlbumAdminPreview')],
      // 주보 관리 데스크 — 관리자 로그인 없이 목록·상세·쪽 미리보기
      ['bulletins-admin', () => import('../pages/dev/BulletinAdminPreview')],
      // 관리자 홈(/admin) — 로그인 없이 표본 현황 (?v=calm 할 일 없음·준비 끝 / ?v=loading)
      ['admin-home', () => import('../pages/dev/AdminHomePreview')],
      // 돌봄 레이더 — 표본 (?scope=pastor 목회자 틀 / ?v=empty / ?v=loading)
      ['care-radar', () => import('../pages/dev/CareRadarPreview')],
      // 말씀 반응 — 표본 (?v=empty / ?v=loading)
      ['bible-engagement', () => import('../pages/dev/BibleEngagementPreview')],
      // 성경 읽기 현황 히어로 — 진행률 카드 배치
      ['reading-hero', () => import('../pages/dev/ReadingHeroPreview')],
      // 선거 발표 화면(프로젝터) — 진행 중인 선거 없이 배치·삽화 자리
      ['election-stage', () => import('../pages/dev/ElectionStagePreview')],
      // PC 선거 관리 — 중계 스코어보드 + 말로 풀기 (?v=quiet 진행 중 없음 / ?v=empty)
      ['election-desk', () => import('../pages/dev/ElectionDeskPreview')],
      // 디지털 주보 PC 편집기 — 관리자 로그인 없이 배치·붙여넣기
      ['bulletin-desk', () => import('../pages/dev/BulletinDeskPreview')],
      // 가계도 시대순 "말씀 오솔길" — 진도 표본(?read=0.3)으로 로그인 없이
      ['genealogy-trail', () => import('../pages/dev/GenealogyTrailPreview')],
      // 가계도 상단 노선 카드 + 본문 노선 — 비로그인·진행 중(?read=0.6)·완주 전환
      ['genealogy-head', () => import('../pages/dev/GenealogyHeadPreview')],
      // 따라쓰기 릴레이 방 — 칸 판·소식 띠·응원·바통 시트(표본 방)
      ['typing-relay', () => import('../pages/dev/TypingRelayRoomPreview')],
      // 필사 화면 개편 — 혼자 쓸 때(같은 장 사람·알아두면 좋은 말) / 릴레이 방 독서실(?room=1)
      ['typing-together', () => import('../pages/dev/TypingTogetherPreview')],
      // 설교 본문 작업대 · 원고 쓰기 · 강단 보기 — 표본 데이터(?v=study|manuscript|pulpit)
      ['sermon-desk', () => import('../pages/dev/SermonDeskPreview')],
      // 바이블 퀘스트 첫 진입 준비 중 화면(스켈레톤) — ?error=1 이면 실패 상태
      ['quest-skeleton', () => import('../pages/dev/QuestSkeletonPreview')],
      // 2독부터 장 머리 '다시 읽는 길' 카드 — 회차 렌즈 질문 + 지난 회차의 나(표본)
      ['read-again', () => import('../pages/dev/ReadAgainPreview')],
      // 전신갑주 토끼 — 단계·장비·표정별 지도 위(58px) / 내 토끼 히어로(200px)
      ['rabbit', () => import('../pages/dev/RabbitPreview')],
      // 레벨업 축하 모먼트(키네틱 리소) — ?lv=8 로 레벨 지정, 닫으면 다시 열림
      ['level-up', () => import('../pages/dev/LevelUpPreview')],
      // 칭호 해금 팝업(B1 풀아트 카드) — ?key=puzzle_cross|puzzle_master|dawn_riser
      ['title-unlock', () => import('../pages/dev/TitleUnlockPreview')],
      // 말씀 퍼즐 — 목록 카드(?state=progress|ready|done) · 맞추기 화면 · 조각 쪽지 (표본 데이터)
      ['puzzle', () => import('../pages/dev/PuzzlePreview')],
      // /growth 하루하루의 발자취 — 순간 강조 피드 + 하루 한 문장(표본, 오늘 기준 상대 날짜)
      ['footprints', () => import('../pages/dev/FootprintsPreview')],
      // /ministry 표지 위 편지지 카드 안쪽 개선 시안 — ?v=now|a|b|c|d
      ['ministry-letter', () => import('../pages/dev/MinistryLetterCardPreview')],
      // /news 주보 탭 '이번 주 주보' 히어로 개선 시안 — ?v=now|a|b|c|d, &device=mobile
      ['bulletin-hero', () => import('../pages/dev/BulletinHeroPreview')],
      // PC 좌측 레일 하단 삽화 사계절 나무 시연 — 봄·여름·가을·겨울(눈) + 한 해 흘려 보기
      ['rail-seasons', () => import('../pages/dev/RailSeasonsPreview')],
      // PC 좌측 레일 '지금 있는 메뉴' 표시 전면 개편 시안(2026-12-16) — 지금·A 계절 잎·B 빛줄기·C 인덱스 탭·D 펜 동그라미·E 잉크 방울
      ['rail-menu', () => import('../pages/dev/RailMenuSian')],
      // 설교 극장 사계절 색 시안 — ?s=none|spring|summer|autumn|winter, &fx=1 계절 입자
      ['sermon-seasons', () => import('../pages/dev/SermonSeasonsPreview')],
      // 말씀 카드 감성 배경 첫 칸 '오늘의 참빛교회' — 계절·낮밤 예배당 사진 시안
      ['photo-verse-church', () => import('../pages/dev/PhotoVerseChurchPreview')],
      // /news 겨울(대림절·성탄) 이벤트 감성 시안 — ?v=now|a 첫눈|b 성탄 밤|c 대림 촛불|d 별을 따라 25밤 &day=1~25
      ['news-xmas', () => import('../pages/dev/NewsChristmasPreview')],
      // /groups 성탄 시즌 시안(2026-12-16) — ?v=now|a 첫눈|b 촛불|c 새벽송 마을|d 별 &w=m &empty=1
      ['groups-xmas', () => import('../pages/dev/GroupsXmasSian')],
      // /worship '몇 시에 오실래요?' 시간 고르기 3차 시안 — ?v=a 등불 넷|b 주일 아침 길|c 주보 순서지|all
      ['worship-pick', () => import('../pages/dev/WorshipPickPreview')],
      // /admin/groups 관리 데스크 미리보기 — 표본 6그룹(조용한 그룹 포함)
      ['groups-admin', () => import('../pages/dev/GroupAdminPreview')],
      // /admin/weekly-prayers 관리 데스크 미리보기 — 이번 주 빈 상태(?this=1 이면 채움)
      ['weekly-prayers-admin', () => import('../pages/dev/WeeklyPrayerAdminPreview')],
      // /admin/education 관리 데스크 미리보기 — 표본 4카테고리(채울 곳·숨김 포함)
      ['education-admin', () => import('../pages/dev/EducationAdminPreview')],
      // /education 전면 개편 시안 — A 큰 글자 목차 · B 이번 주 라인업 · C 문장으로 찾기 · D 다음 모임까지
      ['education-sian', () => import('../pages/dev/EducationSianPreview')],
      // /admin/notifications 관리 데스크 미리보기 — 팝업 중·끝남·비공개·소식 연결 표본
      ['notifications-admin', () => import('../pages/dev/NotificationAdminPreview')],
      // /admin/daily-verse 관리 데스크 미리보기 — 걸린 말씀 + 보관함(?empty=1 이면 걸린 말씀 없음)
      ['daily-verse-admin', () => import('../pages/dev/DailyVerseAdminPreview')],
      // /admin/offering 관리 데스크 미리보기 — 안내 문구 + 계좌 4개(예금주 빈 칸·숨김 포함)
      ['offering-admin', () => import('../pages/dev/OfferingAdminPreview')],
      // /admin/bible-plans 관리 데스크 미리보기 — 일정 빈 플랜·임시저장·달력 고정 표본
      ['bible-plans-admin', () => import('../pages/dev/BiblePlanAdminPreview')],
      // /admin/situations 관리 데스크 미리보기 — 구절 빈 상황·숨김·기본 상황 표본 + 추천 시험기
      ['situations-admin', () => import('../pages/dev/SituationAdminPreview')],
      // /admin/events 관리 데스크 미리보기 — 진행 중·주보 초안·비공개·지난 일정 표본
      ['events-admin', () => import('../pages/dev/EventAdminPreview')],
      // /admin/new-family 관리 데스크 미리보기 — 사진·인사말 빈 소식·비공개·지난해 표본
      ['new-family-admin', () => import('../pages/dev/NewFamilyAdminPreview')],
      ['push-admin', () => import('../pages/dev/PushAdminPreview')],
      ['surveys-admin', () => import('../pages/dev/SurveyAdminPreview')],
      ['handwriting-admin', () => import('../pages/dev/HandwritingAdminPreview')],
      ['intercession-admin', () => import('../pages/dev/IntercessionAdminPreview')],
      ['seats-admin', () => import('../pages/dev/SeatAdminPreview')],
      ['culture-admin', () => import('../pages/dev/CultureAdminPreview')],
      ['organization-admin', () => import('../pages/dev/OrganizationAdminPreview')],
      // /classes 목록 '내 반' 영역 개편 시안 — ?v=now|a|b|c
      ['class-list', () => import('../pages/dev/ClassListRedesign')],
      // 기도방 개편 시안(2026-12-15 채택·적용 — 한 문장 무대, 번호=함께 기도한 수) — ?tab=today|prayers|members &admin=1 &w=m &num=d
      ['group-room', () => import('../pages/dev/GroupRoomFinal')],
      // 기도방 오늘 탭 '오늘의 말씀' 시안(2026-12-15 A 한 문장 문법 채택·적용) — ?v=all|now|a|b|c &w=m
      ['group-verse', () => import('../pages/dev/GroupVerseSian')],
      // 기도방 '모임 만들기' 시트(2026-12-16 한 문장 무대 문법) — 로그인 없이
      ['group-meeting', () => import('../pages/dev/GroupMeetingPreview')],
      // /profile 칭호 히어로 정돈 시안 — ?v=all|now|a 덜어내기|b 명패|c 흰 카드, &device=mobile
      ['profile-hero', () => import('../pages/dev/ProfileHeroSian')],
      // /visit 겨울 히어로 흰 동 벽 성탄 트리(별+빛줄) 시안 2차 — ?v=all|d1|d2|d3 &t=night|day
      ['visit-xmas', () => import('../pages/dev/VisitXmasPreview')],
      // 기도멍(/prayer-rest) '함께' 시안 — 올려드릴 때 건너편 창 반응·창에 불빛 건네기·불 켜두고 가기(시연 조작판)
      ['prayer-rest-together', () => import('../pages/dev/PrayerRestTogetherPreview')],
      // 기도제목 나누기(PrayerComposer) 전면 개편 시안 — ?v=a|b|c|d
      ['prayer-composer', () => import('../pages/dev/PrayerComposerLab')],
      // 참비 첫 화면 전면 개편 + 사계절 테마 시안 — ?v=all|a|b|c|d &s=spring|summer|autumn|winter &t=day|night &device=pc &fx=once|gentle|off
      ['chatbot-season', () => import('../pages/dev/ChatbotSeasonLab')],
      // 헤더 "소식" 메가 패널 오른쪽 미리보기 칸 개선 시안 — ?v=now|a 머리 글 크게|b 넘겨보기|c 이번 주 새 소식
      ['news-mega', () => import('../pages/dev/NewsMegaPreviewLab')],
      // 필사대회 히어로 아래 '대회 소개 + 내 출품' 영역 개편 시안 — ?v=all|now|a|b|c|d &me=enter &w=m
      ['contest-intro', () => import('../pages/dev/ContestIntroSian')],
    ]
  : []

export const devRoutes = (
  <>
    {previews.map(([path, load]) => {
      const Preview = lazy(load)
      return <Route key={path} path={`/dev/${path}`} element={<Preview />} />
    })}
  </>
)
