/**
 * 관리 도구 목록 — 전체 메뉴(AdminMenu)와 관리자 홈(/admin)이 같은 목록을 쓴다.
 * 항목을 더하거나 옮길 땐 여기 한 곳만 고친다.
 */
import type { AdminIconKey } from './AdminIcons'

export type AdminGroupKey =
  | 'adminGroupInsight' | 'adminGroupContent' | 'adminGroupComm'
  | 'adminGroupOps' | 'adminGroupMembers'

export interface AdminItem {
  path: string
  key: AdminIconKey
}

export interface AdminGroup {
  titleKey: AdminGroupKey
  items: AdminItem[]
}

// 업무 성격별로 묶어 스캔·탐색 시간을 줄인다
export const ADMIN_GROUPS: AdminGroup[] = [
  {
    titleKey: 'adminGroupInsight',
    items: [
      { path: '/admin', key: 'adminNavDashboard' },
      { path: '/admin/care', key: 'adminNavCare' },
      { path: '/admin/bible-engagement', key: 'adminNavEngagement' }
    ]
  },
  {
    titleKey: 'adminGroupContent',
    items: [
      { path: '/welcome', key: 'adminNavLanding' },
      { path: '/admin/pastors', key: 'adminNavPastor' },
      { path: '/admin/people', key: 'adminNavPeople' },
      { path: '/admin/education', key: 'adminNavEducation' },
      { path: '/admin/news', key: 'adminNavNews' },
      { path: '/admin/daily-verse', key: 'adminNavVerse' },
      { path: '/admin/bulletins', key: 'adminNavBulletin' },
      { path: '/admin/offering', key: 'adminNavOffering' },
      { path: '/admin/council', key: 'adminNavCouncil' },
      { path: '/admin/weekly-prayers', key: 'adminNavWeeklyPrayer' },
      { path: '/admin/prayer-cards', key: 'adminNavPrayerCard' },
      { path: '/admin/new-family', key: 'adminNavNewFamily' },
      { path: '/admin/event-albums', key: 'adminNavEventAlbum' },
      { path: '/admin/bible-plans', key: 'adminNavPlan' },
      { path: '/admin/bible-commentaries', key: 'adminNavCommentary' },
      { path: '/admin/situations', key: 'adminNavSituation' }
    ]
  },
  {
    titleKey: 'adminGroupComm',
    items: [
      { path: '/admin/notifications', key: 'adminNavNotice' },
      { path: '/admin/push', key: 'adminNavPush' },
      { path: '/admin/feedback', key: 'adminNavFeedback' },
      { path: '/admin/client-errors', key: 'adminNavClientErrors' },
      { path: '/admin/photo-verse', key: 'adminNavPhotoVerse' },
      { path: '/admin/bible-radio', key: 'adminNavBibleRadio' },
      { path: '/admin/bible-diorama', key: 'adminNavBibleDiorama' },
      { path: '/admin/chatbot', key: 'adminNavChatbot' },
      { path: '/admin/surveys', key: 'adminNavSurvey' },
      { path: '/admin/handwriting', key: 'adminNavHandwriting' },
      { path: '/admin/intercession', key: 'adminNavIntercession' }
    ]
  },
  {
    titleKey: 'adminGroupOps',
    items: [
      { path: '/admin/events', key: 'adminNavEvent' },
      { path: '/admin/seats', key: 'adminNavSeats' },
      { path: '/admin/elections', key: 'adminNavElections' },
      { path: '/admin/culture', key: 'adminNavCulture' },
      { path: '/admin/organization', key: 'adminNavOrganization' }
    ]
  },
  {
    titleKey: 'adminGroupMembers',
    items: [
      { path: '/admin/users', key: 'adminNavUser' },
      { path: '/admin/groups', key: 'adminNavGroup' }
    ]
  }
]
