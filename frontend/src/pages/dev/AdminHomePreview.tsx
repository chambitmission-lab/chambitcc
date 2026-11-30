// /dev/admin-home — 관리자 홈 미리보기 (DEV 전용)
// 관리자 로그인·백엔드 없이 AdminHomeView 를 표본으로 띄운다.
// ?v=calm 할 일 없음·주일 준비 끝 / ?v=loading 불러오는 중
import { useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AdminHomeView } from '../Admin/AdminDashboard'
import type { AdminDashboardData, AdminMenuBadge } from '../../api/admin'
import { showToast } from '../../utils/toast'

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const SAMPLE = (): AdminDashboardData => {
  const now = new Date()
  const trend = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(now)
    d.setDate(now.getDate() - (13 - i))
    const base = d.getDay() === 0 ? 148 : d.getDay() === 3 ? 74 : 52
    return { date: iso(d), active: base + ((i * 7) % 13) }
  })
  return {
    generated_at: `${iso(now)}T08:20:00`,
    members: 312,
    actions: [
      { key: 'pending_approvals', label: '가입 승인 대기', count: 3, detail: '김은혜 · 박소망 외 1명', link: '/admin/users', tone: 'urgent' },
      { key: 'rsvp_closing', label: '참석 신청 마감 임박', count: 1, detail: '성탄 감사 찬양제 — 12월 2일 마감', link: '/admin/events', tone: 'warn' },
      { key: 'culture_pending', label: '문화교실 신청 대기', count: 4, detail: '수채화 교실 2 · 기타 교실 2', link: '/admin/culture', tone: 'warn' },
      { key: 'culture_almost_full', label: '정원 임박 강좌', count: 1, detail: '수채화 교실 11/12', link: '/admin/culture', tone: 'info' },
    ],
    weekly: [
      { key: 'active_users', label: '활동한 성도', unit: '명', value: 186, prev: 171, delta: 15 },
      { key: 'new_members', label: '새로 가입', unit: '명', value: 3, prev: 1, delta: 2 },
      { key: 'readers', label: '말씀 읽은 성도', unit: '명', value: 142, prev: 150, delta: -8 },
      { key: 'prayers', label: '기도 등록', unit: '건', value: 38, prev: 38, delta: 0 },
      { key: 'thanks', label: '감사 나눔', unit: '건', value: 27, prev: 19, delta: 8 },
      { key: 'meditations', label: '묵상 기록', unit: '건', value: 64, prev: 70, delta: -6 },
    ],
    reach: { subscribed: 201, members: 312, rate: 64 },
    trend,
  }
}

const BADGES: Record<string, AdminMenuBadge> = {
  '/admin/users': { text: '승인 대기 3', short: '3', tone: 'urgent' },
  '/admin/bulletins': { text: '이번 주 미등록', short: '미등록', tone: 'warn' },
  '/admin/events': { text: '마감 임박 1', short: '1', tone: 'warn' },
  '/admin/culture': { text: '신청 대기 4', short: '4', tone: 'warn' },
  '/admin/chatbot': { text: '미답변 6', short: '6', tone: 'info' },
}

const AdminHomePreview = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const v = params.get('v')
  const data = useMemo(() => {
    const d = SAMPLE()
    return v === 'calm' ? { ...d, actions: [] } : d
  }, [v])

  return (
    <AdminHomeView
      data={v === 'loading' ? undefined : data}
      loading={v === 'loading'}
      badges={v === 'loading' ? undefined : v === 'calm' ? {} : BADGES}
      refreshing={false}
      onRefresh={() => showToast('새로고침(미리보기)', 'info')}
      onBack={() => navigate(-1)}
    />
  )
}

export default AdminHomePreview
