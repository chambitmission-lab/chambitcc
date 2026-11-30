// /dev/council — 당회소식 시안 (DEV 전용)
//   ?v=public  /news 7번째 탭 '당회' 성도 화면(기본)
//   ?v=admin   /admin/council 관리 데스크 + 올리기 모달
// 백엔드 없이 표본 당회(레거시 날짜 그대로)로 띄운다. 관리에서 고치면 성도 화면에도 반영된다.
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CouncilBoard } from '../News/components/CouncilSection'
import CouncilDesk from '../Admin/components/CouncilDesk'
import CouncilComposer from '../Admin/components/CouncilComposer'
import type { CouncilMeeting, CouncilPayload } from '../../types/council'
import { showToast } from '../../utils/toast'

let seq = 100
const mk = (meeting_date: string, kind: CouncilMeeting['kind'], items: CouncilMeeting['items'], views: number, posted: string, note = '', is_published = true): CouncilMeeting => ({
  id: ++seq,
  meeting_date,
  kind,
  title: null,
  items,
  note,
  views,
  is_published,
  created_at: `${posted}T09:00:00`,
})

const SAMPLE: CouncilMeeting[] = [
  mk('2026-11-29', 'regular', [{ text: '12월 성찬식은 12월 20일(주일) 오전 예배에 시행한다' }], 0, '2026-11-30', '', false),
  mk('2026-11-15', 'special', [
    { text: '송구영신예배는 12월 31일(목) 밤 10시 30분 본당에서 드린다' },
    { text: '세례·입교 문답을 12월 13일(주일) 오후 2시 당회실에서 실시한다', detail: '대상: 세례 4명, 입교 2명 — 각 교구 담당 교역자에게 신청' },
    { text: '2027년 교회 예산안을 제직회에 올리기로 하다' },
  ], 24, '2026-11-21'),
  mk('2026-10-25', 'regular', [
    { text: '추수감사주일은 11월 15일로 정하고, 감사 열매는 지역 복지관에 나눈다' },
    { text: '11월 셋째 주부터 겨울 새벽기도회 시간을 오전 5시 30분으로 조정한다' },
    { text: '교육관 난방 설비 교체를 승인하다', detail: '공사 기간 중 유년부는 2층 소예배실을 사용' },
    { text: '해외 선교사 두 가정의 후원을 내년에도 이어 가기로 하다' },
  ], 27, '2026-10-25'),
  mk('2026-09-20', 'regular', [
    { text: '가을 전교인 수련회는 열지 않고 교구별 야외 예배로 대신한다' },
    { text: '새가족 교육 5주 과정을 10월 첫 주부터 다시 시작한다' },
  ], 46, '2026-09-22'),
  mk('2026-08-23', 'regular', [
    { text: '9월 성찬식은 9월 13일(주일) 오전 예배에 시행한다' },
    { text: '여름성경학교 결산을 받고 수고한 교사들에게 감사하기로 하다' },
    { text: '본당 음향 장비 점검을 9월 중 진행한다' },
  ], 38, '2026-08-22'),
  mk('2026-07-05', 'regular', [
    { text: '여름성경학교는 7월 24~25일, 중고등부 수련회는 8월 3~5일로 정하다' },
    { text: '7~8월 주일 오후 예배를 오후 1시 30분으로 앞당긴다' },
  ], 41, '2026-07-05'),
  mk('2026-06-21', 'regular', [
    { text: '상반기 결산을 받다' },
    { text: '장마철 대비 교회 옥상 방수 공사를 승인하다' },
  ], 46, '2026-06-21'),
  mk('2026-05-17', 'regular', [
    { text: '6월 성찬식은 6월 7일(주일) 오전 예배에 시행한다' },
    { text: '어버이주일(5월 10일) 경로 잔치 결산을 받다' },
  ], 45, '2026-05-21'),
  mk('2026-04-05', 'regular', [
    { text: '부활주일 세례식 대상자 3명의 문답을 마치고 세례를 허락하다' },
    { text: '5월 가정의 달 행사를 교구별로 준비한다' },
  ], 32, '2026-04-05'),
  mk('2026-03-22', 'regular', [
    { text: '고난주간 특별새벽기도회를 3월 30일~4월 4일에 드린다' },
    { text: '부활주일 연합 예배는 4월 5일 오전 11시 한 번만 드린다' },
  ], 28, '2026-03-22'),
  mk('2026-01-04', 'regular', [
    { text: '2026년 교회 표어와 표어 말씀을 확정하다' },
    { text: '각 부서 부장과 교사 임명을 승인하다' },
    { text: '1월 공동의회를 1월 25일(주일) 오후 예배 후에 연다', detail: '안건: 2025년 결산, 2026년 예산' },
  ], 36, '2026-01-04'),
  mk('2025-11-02', 'regular', [
    { text: '12월 성찬식은 12월 21일(주일) 오전 예배에 시행한다' },
    { text: '성탄 축하 발표회는 12월 24일 저녁 7시에 드린다' },
  ], 23, '2025-11-02'),
  mk('2025-09-14', 'regular', [], 31, '2025-09-14', '9월 정기 당회 결정사항\n추석 연휴(10월 5~7일) 새벽기도회는 쉬고 각 가정에서 기도로 함께합니다.\n10월 둘째 주일은 선교 주일로 지킵니다.'),
]

const NEWS_TABS = ['소식', '공지', '주보', '새가족', '행사', '당회', '헌금']

const PublicFrame = ({ meetings }: { meetings: CouncilMeeting[] }) => (
  <div className="min-h-screen bg-[var(--app-canvas)] text-gray-900 dark:text-gray-100">
    <div className="lg:max-w-[1240px] lg:mx-auto lg:flex lg:items-start lg:gap-6 lg:px-5 lg:pt-3 lg:pb-12">
      <div className="max-w-md mx-auto bg-[var(--app-canvas)] min-h-screen pb-20 lg:max-w-none lg:mx-0 lg:flex-1 lg:min-w-0 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-clip lg:min-h-0">
        <header className="px-4 pt-5 pb-2 lg:px-6 lg:pt-7 lg:pb-3">
          <p className="text-brand text-[11.5px] lg:text-[13px] font-bold tracking-[0.12em] uppercase mb-1.5">NEWS</p>
          <h1 className="text-ink-strong text-[26px] lg:text-[34px] font-bold leading-none tracking-[-0.02em]">교회소식</h1>
          <p className="text-gray-500 dark:text-white/55 text-[13px] lg:text-[16px] lg:text-gray-600 lg:mt-3 mt-2">참빛교회의 매주 새 소식을 모았어요</p>
        </header>
        {/* 실제 /news 세그먼트를 흉내만 — 7칸이 되면 폰 폭에서 어떤지 보려는 것 */}
        <div className="news-seg-wrap px-4 pt-2 pb-1 lg:px-6">
          <div className="news-seg flex p-1 rounded-2xl bg-white dark:bg-white/[0.05] border border-gray-200/70 dark:border-white/[0.07]">
            {NEWS_TABS.map((l) => (
              <span
                key={l}
                className={`flex-1 h-10 lg:h-12 rounded-xl grid place-items-center whitespace-nowrap text-[11.5px] min-[380px]:text-[12px] lg:text-[15.5px] font-bold ${
                  l === '당회' ? 'bg-brand text-white' : 'text-gray-600 dark:text-white/60'
                }`}
              >
                {l}
              </span>
            ))}
          </div>
        </div>
        <CouncilBoard meetings={meetings} />
      </div>
      <aside className="hidden lg:block lg:w-[312px] lg:shrink-0">
        <div className="h-[420px] rounded-3xl border border-dashed border-gray-300 dark:border-white/15 grid place-items-center text-[13px] text-gray-500">
          (우측 레일 — 기존 그대로)
        </div>
      </aside>
    </div>
  </div>
)

const CouncilPreview = () => {
  const [params, setParams] = useSearchParams()
  const v = params.get('v') === 'admin' ? 'admin' : 'public'
  const [meetings, setMeetings] = useState<CouncilMeeting[]>(SAMPLE)
  const [composer, setComposer] = useState<{ edit: CouncilMeeting | null } | null>(null)

  const save = (draft: CouncilPayload) => {
    if (composer?.edit) {
      const id = composer.edit.id
      setMeetings((l) => l.map((m) => (m.id === id ? { ...m, ...draft } : m)))
      showToast('고친 내용을 저장했어요', 'success')
    } else {
      setMeetings((l) => [{ id: ++seq, views: 0, created_at: new Date().toISOString(), ...draft }, ...l])
      showToast('당회 결정을 올렸어요', 'success')
    }
    setComposer(null)
  }

  return (
    <>
      {v === 'public' ? (
        <PublicFrame meetings={meetings} />
      ) : (
        <CouncilDesk
          items={meetings}
          loading={false}
          onCreate={() => setComposer({ edit: null })}
          onBack={() => setParams({ v: 'public' })}
          onEdit={(m) => setComposer({ edit: m })}
          onTogglePublished={(m) => setMeetings((l) => l.map((x) => (x.id === m.id ? { ...x, is_published: !x.is_published } : x)))}
          onDelete={(m) => setMeetings((l) => l.filter((x) => x.id !== m.id))}
          onViewPublic={() => setParams({ v: 'public' })}
          onImportLegacy={() => showToast('미리보기 — 예전 글 가져오기는 실제 화면에서', 'info')}
          importing={false}
        />
      )}

      {composer && <CouncilComposer initial={composer.edit} onClose={() => setComposer(null)} onSave={save} />}

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] flex p-1 rounded-full bg-black/80 backdrop-blur text-white text-[13px] font-bold shadow-xl">
        {(['public', 'admin'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setParams({ v: k })} className={`px-4 h-9 rounded-full ${v === k ? 'bg-white text-black' : ''}`}>
            {k === 'public' ? '성도 화면' : '관리 화면'}
          </button>
        ))}
      </div>
    </>
  )
}

export default CouncilPreview
