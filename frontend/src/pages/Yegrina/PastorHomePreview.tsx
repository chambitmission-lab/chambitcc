// /dev/pastor-home — 원로목사님이 로그인했을 때의 첫 화면 시안 (DEV 전용, 실제 로그인에는 연결하지 않았다)
// 메뉴는 넷, 첫 화면에는 올리기가 가장 크다. PC 는 끌어다 놓기, 휴대폰은 앨범·카메라가 한 번에 열린다.
import { useState, type ChangeEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useFileDrop } from '../../hooks/useFileDrop'
import { useYegrinaMeta, useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaPost } from '../../types/yegrina'
import { kstDateKey } from '../../utils/kstTime'
import { showToast } from '../../utils/toast'
import Yegrina from './Yegrina'
import YegrinaComposer from './compose/YegrinaComposer'
import YegrinaSample from './yegrinaSample'
import { dayParts, pickMemory } from './yegrinaModel'
import './pastorHome.css'

const WEEKDAYS = ['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']
const RECENT = 4

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)
const ICONS = {
  home: <Icon><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></Icon>,
  photo: <Icon><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="10" r="1.5" /><path d="M21 16l-5-5-8 8" /></Icon>,
  bible: <Icon><path d="M6 3h12a1 1 0 0 1 1 1v16H7a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1zM5 18a2 2 0 0 1 2-2h12M12 6.5v6M9.8 8.7h4.4" /></Icon>,
  menu: <Icon><path d="M4 7h16M4 12h16M4 17h16" /></Icon>,
  camera: <Icon><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.5" /></Icon>,
  pen: <Icon><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14 7l3 3" /></Icon>,
}

/** 열려 있는 작성 창 — 고른 사진, 빈 새 글, 또는 고칠 글 */
type Composing = { files: File[]; post?: YegrinaPost } | null

const PastorHome = () => {
  const navigate = useNavigate()
  const [tab, setTab] = useState<'home' | 'yegrina'>('home')
  const [composing, setComposing] = useState<Composing>(null)
  const { posts } = useYegrinaPosts({}, true)
  const { data: meta } = useYegrinaMeta(true)
  const today = kstDateKey(new Date())
  const { month, day, weekday } = dayParts(today)
  const recent = posts.filter((p) => p.photos.length > 0).slice(0, RECENT)
  const hidden = posts.filter((p) => !p.is_published)
  const memory = pickMemory(posts, today)

  const fileOver = useFileDrop(tab === 'home' && composing === null, (files) => setComposing({ files }))
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length > 0) setComposing({ files })
  }

  return createPortal(
    <div className="pth">
      <nav className="pth-nav" aria-label="목사님 메뉴">
        <button type="button" aria-pressed={tab === 'home'} onClick={() => setTab('home')}>{ICONS.home}홈</button>
        <button type="button" aria-pressed={tab === 'yegrina'} onClick={() => setTab('yegrina')}>{ICONS.photo}예그리나</button>
        <button type="button" onClick={() => navigate('/bible')}>{ICONS.bible}성경</button>
        <button type="button" onClick={() => showToast('여기에 기도·설교·교회 소식 등 나머지 메뉴가 모두 들어가요', 'info')}>{ICONS.menu}전체 메뉴</button>
      </nav>

      {tab === 'yegrina' ? (
        <main className="pth-main is-wide"><Yegrina preview /></main>
      ) : (
        <main className="pth-main">
          <header className="pth-head">
            <div>
              <p>{month}월 {day}일 {WEEKDAYS[weekday]}</p>
              <h1>목사님, 평안하세요</h1>
            </div>
            <button type="button" onClick={() => navigate('/')}>성도 화면으로 보기</button>
          </header>

          <section className="pth-actions" aria-label="올리기">
            <label className={`pth-pick ${fileOver ? 'is-over' : ''}`}>
              <input type="file" accept="image/*" multiple onChange={pick} />
              {ICONS.photo}
              <strong>{fileOver ? '여기에 놓으세요' : '사진 올리기'}</strong>
              <span className="pth-pc">사진을 이 화면 아무 데나 끌어다 놓거나, 눌러서 고르세요</span>
              <span className="pth-mo">앨범에서 여러 장을 한꺼번에</span>
            </label>
            <label className="pth-side pth-camera">
              <input type="file" accept="image/*" capture="environment" onChange={pick} />
              {ICONS.camera}
              <strong>바로 찍기</strong>
            </label>
            <button type="button" className="pth-side" onClick={() => setComposing({ files: [] })}>
              {ICONS.pen}
              <strong>글 쓰기</strong>
            </button>
          </section>

          {hidden.length > 0 && (
            <button type="button" className="pth-hidden" onClick={() => setComposing({ files: [], post: hidden[0] })}>
              <span>아직 공개하지 않은 이야기 <b>{hidden.length}편</b></span>
              <em>열어 보기</em>
            </button>
          )}

          <section>
            <div className="pth-title">
              <h2>최근 이야기</h2>
              <button type="button" onClick={() => setTab('yegrina')}>모두 보기</button>
            </div>
            <div className="pth-recent">
              {recent.map((post) => (
                <button key={post.id} type="button" onClick={() => setComposing({ files: [], post })}>
                  <img src={post.photos[0].thumb_url || post.photos[0].url} alt="" draggable={false} />
                  <strong>{post.title}</strong>
                  <span>{dayParts(post.taken_on).month}월 {dayParts(post.taken_on).day}일 · 고치기</span>
                </button>
              ))}
            </div>
          </section>

          {memory && (
            <section>
              <div className="pth-title"><h2>{dayParts(today).year - dayParts(memory.taken_on).year}년 전 이맘때</h2></div>
              <article className="pth-memory">
                {memory.photos[0] && <img src={memory.photos[0].url} alt="" draggable={false} />}
                <div>
                  <h3>{memory.title}</h3>
                  <p>{memory.body}</p>
                </div>
              </article>
            </section>
          )}
        </main>
      )}

      {composing &&
        createPortal(
          <YegrinaComposer
            post={composing.post}
            initialFiles={composing.files}
            rooms={meta?.shelf ?? []}
            demo
            onClose={() => setComposing(null)}
            onChanged={() => {}}
          />,
          document.body,
        )}
    </div>,
    document.body,
  )
}

const PastorHomePreview = () => (
  <YegrinaSample>
    <PastorHome />
  </YegrinaSample>
)

export default PastorHomePreview
