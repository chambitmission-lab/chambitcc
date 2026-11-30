// /dev/care-radar — 돌봄 레이더 미리보기 (DEV 전용, 표본 데이터)
// ?scope=pastor 목회자 화면 틀 / ?v=empty 조용한 성도·새가족 없음 / ?v=loading
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CareRadarView, type CareTab } from '../Admin/CareRadar'
import type { CareRadarData } from '../../api/admin'

const NAMES = ['김은혜', '박소망', '이믿음', '최사랑', '정다윗', '한요셉', '윤마리아', '조바울', '강에스더', '서디모데', '임루디아', '오다니엘']
const day = (ago: number) => {
  const d = new Date()
  d.setDate(d.getDate() - ago)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const STEPS = [
  { key: 'reading', label: '말씀 읽기', count: 9, rate: 75 },
  { key: 'prayer', label: '기도 올리기', count: 6, rate: 50 },
  { key: 'meditation', label: '묵상 기록', count: 4, rate: 33 },
  { key: 'group', label: '모임 참여', count: 2, rate: 17 },
]

const sample = (quietDays: number, empty: boolean): CareRadarData => ({
  generated_at: `${day(0)}T08:20:00`,
  quiet_days: quietDays,
  summary: {
    members: 312,
    quiet: empty ? 0 : quietDays === 21 ? 24 : quietDays === 42 ? 15 : 8,
    bands: empty ? [] : [
      { label: '꾸준했던 분', count: 9 },
      { label: '가끔 오던 분', count: 11 },
      { label: '한두 번', count: 4 },
    ],
  },
  quiet_members: empty ? [] : NAMES.map((name, i) => ({
    user_id: i + 1,
    name,
    username: `u${i}`,
    avatar_url: null,
    joined_at: day(400),
    last_seen: i === 11 ? null : day(quietDays + i * 3),
    days_since: i === 11 ? null : quietDays + i * 3,
    activity_total: 120 - i * 8,
    band: i < 4 ? '꾸준했던 분' : i < 9 ? '가끔 오던 분' : '한두 번',
  })),
  quiet_truncated: empty ? 0 : 12,
  newcomers: {
    cohort_days: 60,
    total: empty ? 0 : 12,
    steps: STEPS,
    members: empty ? [] : NAMES.slice(0, 7).map((name, i) => ({
      user_id: 100 + i,
      name,
      avatar_url: null,
      joined_at: day(i * 7),
      days_since_join: i * 7,
      done: STEPS.slice(0, i % 4).map(s => s.key),
    })),
  },
})

const CareRadarPreview = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const v = params.get('v')
  const [tab, setTab] = useState<CareTab>('quiet')
  const [quietDays, setQuietDays] = useState(21)
  return (
    <CareRadarView
      scope={params.get('scope') === 'pastor' ? 'pastor' : 'admin'}
      data={v === 'loading' ? undefined : sample(quietDays, v === 'empty')}
      loading={v === 'loading'}
      tab={tab}
      onTab={setTab}
      quietDays={quietDays}
      onQuietDays={setQuietDays}
      onBack={() => navigate(-1)}
    />
  )
}

export default CareRadarPreview
