// 예그리나 (/yegrina) — 원로목사님의 글과 사진
// Single Responsibility: 어디를 보고 있는지(주소)와 열람·작성 상태 관리. 표시는 Days·Albums·Writings·Family, 쓰기는 Composer.
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { deleteYegrinaPost } from '../../api/yegrina'
import logoDark from '../../assets/yegrina/logo-dark.webp'
import logoLight from '../../assets/yegrina/logo-light.webp'
import { useLanguage } from '../../contexts/LanguageContext'
import { useTheme } from '../../contexts/ThemeContext'
import { yegrinaKeys } from '../../hooks/queryKeys'
import { useFileDrop } from '../../hooks/useFileDrop'
import { useYegrinaMeta, useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaPage, YegrinaPost } from '../../types/yegrina'
import { confirmDialog } from '../../utils/confirmDialog'
import { ensureFontFamily } from '../../utils/deferredFonts'
import { lazyModal } from '../../utils/lazyModal'
import { showToast } from '../../utils/toast'
import { tokenStore } from '../../utils/tokenStore'
import type { ArticleActions } from './YegrinaArticle'
import YegrinaAlbums from './YegrinaAlbums'
import YegrinaDays from './YegrinaDays'
import YegrinaFamily from './YegrinaFamily'
import { visitedPlaces } from './placeData'
import YegrinaMenu, { tabOf } from './YegrinaMenu'
import { Notice, PostList, Reader, ToTop } from './YegrinaParts'
import YegrinaSearch from './YegrinaSearch'
import YegrinaText from './YegrinaText'
import YegrinaWritings from './YegrinaWritings'
import { dateLabel } from './yegrinaModel'
import { HOMETOWN } from './yegrinaRooms'
import './yegrina.css'

const YegrinaComposer = lazyModal(() => import('./compose/YegrinaComposer'))
const YegrinaMap = lazyModal(() => import('./YegrinaMap'), <div className="ygr-skeleton" aria-hidden="true" />)
const PhotoViewer = lazyModal(() => import('../News/components/EventAlbumViewer'))

interface YegrinaProps {
  /** 표본 미리보기 — 로그인 없이 심어 둔 캐시로 그리고, 서버에는 아무것도 보내지 않는다 */
  preview?: boolean
}

const SearchResults = ({ q, postId, onOpen, onBack, ...actions }: ArticleActions & {
  q: string
  postId: number | null
  onOpen: (post: YegrinaPost) => void
  onBack: () => void
}) => {
  const query = useYegrinaPosts({ q }, true)
  const { ko } = actions
  return (
    <div className="ygr-found">
      {postId !== null ? (
        <Reader id={postId} known={query.posts.find((p) => p.id === postId)} onBack={onBack} {...actions} />
      ) : (
        <PostList query={query} ko={ko} empty={ko ? `'${q}' 글을 찾지 못했어요` : `Nothing found for '${q}'`} onOpen={onOpen} />
      )}
    </div>
  )
}

const Yegrina = ({ preview = false }: YegrinaProps) => {
  const { language } = useLanguage()
  const ko = language === 'ko'
  const { theme } = useTheme()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isLoggedIn = preview || tokenStore.hasAccess()

  // 보고 있는 자리는 주소에 남긴다 — 뒤로 가기가 그대로 통한다
  const [params, setParams] = useSearchParams()
  const go = useCallback(
    (next: Record<string, string | null>, replace = false) =>
      setParams(
        (prev) => {
          const merged = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(next)) {
            if (value === null) merged.delete(key)
            else merged.set(key, value)
          }
          return merged
        },
        { replace },
      ),
    [setParams],
  )
  const tab = tabOf(params.get('tab'))
  const room = params.get('room')
  const album = params.get('album')
  /** 다녀온 길에서 보고 있는 지도 — 'world' 또는 지역 */
  const map = tab === 'photos' ? params.get('map') : null
  // '나의 살던 곳'은 가족소개에서만 연다
  const writingRoom = room === HOMETOWN ? null : room
  const postId = Number(params.get('post')) || null

  const [q, setQ] = useState('')
  const searching = q !== ''
  /** 올리면 찾기 칸이 빈 칸으로 새로 선다 */
  const [searchTurn, setSearchTurn] = useState(0)
  const clearSearch = () => {
    setQ('')
    setSearchTurn((n) => n + 1)
  }

  const [viewer, setViewer] = useState<{ post: YegrinaPost; index: number } | null>(null)
  /** 'new' = 새 글, 글 = 고치기 */
  const [composing, setComposing] = useState<YegrinaPost | 'new' | null>(null)
  /** 화면 위에 끌어다 놓은 사진 — 새 글 창에 담아 연다 */
  const [dropped, setDropped] = useState<File[]>([])

  const { data: meta, isPending: metaPending } = useYegrinaMeta(isLoggedIn)
  // 로그아웃한 뒤에도 앞 계정의 meta 가 기기에 남아 있을 수 있다
  const canWrite = isLoggedIn && (meta?.can_write ?? false)
  const fileOver = useFileDrop(canWrite && composing === null && viewer === null, (files) => {
    setDropped(files)
    setComposing('new')
  })

  const openPhoto = useCallback((post: YegrinaPost, index: number) => setViewer({ post, index }), [])
  // 글이 바뀌면 글·달력·사진첩을 다시 받는다. 가족소개 글은 글과 무관하다
  const refresh = () => queryClient.invalidateQueries({ queryKey: yegrinaKeys.all, predicate: (query) => query.queryKey[1] !== yegrinaKeys.family()[1] })
  /** 고친 글 — 놓인 자리(날·방·사진첩·공개·사진 유무)가 그대로면 받아 둔 목록에서 그 글만 바꾼다.
   *  전부 다시 받으면 내려 읽은 쪽수만큼 요청이 줄줄이 나간다 */
  const applyEdit = (before: YegrinaPost, saved: YegrinaPost) => {
    const samePlace =
      before.taken_on === saved.taken_on && before.room === saved.room && before.album === saved.album &&
      before.is_published === saved.is_published && before.photos.length > 0 === saved.photos.length > 0
    if (!samePlace) return void refresh()
    queryClient.setQueriesData<InfiniteData<YegrinaPage>>({ queryKey: yegrinaKeys.postLists() }, (prev) =>
      prev && {
        ...prev,
        pages: prev.pages.map((page) => (page.items.some((p) => p.id === saved.id) ? { ...page, items: page.items.map((p) => (p.id === saved.id ? saved : p)) } : page)),
      },
    )
    queryClient.setQueryData(yegrinaKeys.post(saved.id), saved)
    // 사진첩 표지와 최근 글 제목
    void queryClient.invalidateQueries({ queryKey: yegrinaKeys.meta() })
  }
  const remove = async (post: YegrinaPost) => {
    const ok = await confirmDialog({
      title: '글 지우기',
      message: `'${post.title}' 글을 지울까요?`,
      description: '사진도 함께 지워지고 되돌릴 수 없어요.',
      confirmText: '지우기',
    })
    if (!ok) return
    if (preview) {
      showToast('미리보기라 실제로 지워지지는 않았어요', 'info')
      return
    }
    try {
      await deleteYegrinaPost(post.id)
      showToast('지웠어요', 'success')
      go({ post: null }, true)
      void refresh()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '삭제하지 못했습니다', 'error')
    }
  }

  const actions: ArticleActions = {
    ko,
    canManage: meta?.can_manage ?? false,
    rooms: meta?.shelf ?? [],
    onPhoto: openPhoto,
    onEdit: setComposing,
    onDelete: (post) => void remove(post),
  }
  const openPost = (post: YegrinaPost) => go({ post: String(post.id) })
  const closePost = () => go({ post: null })

  // 메뉴 글씨 — 로고의 둥근 손글씨와 닮은 서체
  useEffect(() => void ensureFontFamily('jua'), [])

  return (
    <div className="ygr-page min-h-screen page-stage">
      <div className="lg:mx-auto lg:max-w-[1240px] lg:px-5 lg:pb-12 lg:pt-3">
      <div className="ygr-card lg:rounded-3xl lg:border lg:border-border-light lg:shadow-2xl dark:lg:border-border-dark">
        <header className="ygr-head">
          <div className="ygr-name">
            <h1>
              <img
                src={theme === 'dark' ? logoDark : logoLight}
                width={1080}
                height={324}
                alt={ko ? '김윤하 목사의 예그리나, 예수님을 그리워하는 나' : 'Yegrina'}
              />
            </h1>
            {!ko && <p>One who longs for Jesus, Pastor Emeritus Kim Yunha</p>}
          </div>
          {canWrite && (
            <button type="button" className="ygr-primary" onClick={() => setComposing('new')}>{ko ? '새 글 쓰기' : 'New post'}</button>
          )}
          {isLoggedIn && (
            <>
              <YegrinaMenu
                ko={ko}
                meta={meta}
                at={
                  searching
                    ? null
                    : {
                        tab,
                        room: (tab === 'writings' ? writingRoom : tab === 'family' && room === HOMETOWN ? room : null) ?? undefined,
                        album: (tab === 'photos' && !map && album) || undefined,
                        map: map ? 'world' : undefined,
                        all: (tab === 'photos' && !map && !album && params.has('all')) || undefined,
                      }
                }
                onPick={(place) => {
                  clearSearch()
                  go({ tab: place.tab === 'days' ? null : place.tab, room: place.room ?? null, album: place.album ?? null, map: place.map ?? null, all: place.all ? '1' : null, region: null, kind: null, post: null })
                }}
              />
              <YegrinaSearch
                key={searchTurn}
                ko={ko}
                onSearch={(next) => {
                  setQ(next)
                  if (postId !== null) go({ post: null }, true)
                }}
              />
            </>
          )}
        </header>

        {!isLoggedIn ? (
          <Notice title={ko ? '성도님들과 나누는 글과 사진이에요' : 'Writings and photos shared with our church family'}>
            <span>{ko ? '가족과 성도님의 얼굴이 담겨 있어 로그인 후 볼 수 있어요.' : 'Please log in to view them.'}</span>
            <button type="button" className="ygr-primary" onClick={() => navigate('/login')}>{ko ? '로그인하고 보기' : 'Log in'}</button>
          </Notice>
        ) : searching ? (
          <SearchResults q={q} postId={postId} onOpen={openPost} onBack={closePost} {...actions} />
        ) : map ? (
          <YegrinaMap albums={meta?.albums ?? []} map={map} album={album} kind={params.get('kind')} ko={ko} onGo={(next) => go({ ...next })} onPhoto={openPhoto} />
        ) : tab === 'photos' ? (
          <YegrinaAlbums
            albums={metaPending ? undefined : (meta?.albums ?? [])}
            album={album}
            region={params.get('region')}
            all={params.has('all')}
            ko={ko}
            onGo={(next) => go({ ...next })}
            onMap={meta && (meta.can_manage || visitedPlaces(meta.albums).length > 0) ? () => go({ map: 'world', album: null, region: null }) : undefined}
            onPhoto={openPhoto}
          />
        ) : tab === 'writings' && metaPending ? (
          <div className="ygr-skeleton" aria-hidden="true" />
        ) : tab === 'writings' ? (
          <YegrinaWritings
            room={writingRoom}
            demo={preview}
            onPick={(next) => go({ room: next, post: null })}
            {...actions}
          />
        ) : tab === 'family' ? (
          <YegrinaFamily
            demo={preview}
            showHometown={room === HOMETOWN}
            onPick={(next) => go({ room: next, post: null })}
            {...actions}
          />
        ) : (
          <YegrinaDays month={params.get('month')} day={params.get('day')} years={meta?.years ?? []} onGo={go} {...actions} />
        )}
        {isLoggedIn && <ToTop ko={ko} />}
      </div>
      </div>

      {viewer && (
        <PhotoViewer
          post={{
            title: viewer.post.title,
            event_date: viewer.post.taken_on,
            tag: viewer.post.place ?? viewer.post.album ?? '',
            caption: viewer.post.body,
            photos: viewer.post.photos,
          }}
          initialIndex={viewer.index}
          reading={
            viewer.post.body ? (
              <article className="ygr-article">
                <p className="ygr-date">{[dateLabel(viewer.post.taken_on, ko), viewer.post.place].filter(Boolean).join(', ')}</p>
                <h2>{viewer.post.title}</h2>
                {/* 사진은 곁에 크게 있으니 글만 */}
                <YegrinaText post={viewer.post} ko={ko} />
              </article>
            ) : undefined
          }
          onClose={() => setViewer(null)}
        />
      )}
      {fileOver && createPortal(<div className="ygr-drop">여기에 놓으면 새 글이 열려요</div>, document.body)}
      {/* 글씨 확대(zoom)가 걸린 본문 밖에 띄운다 */}
      {composing &&
        createPortal(
          <YegrinaComposer
            post={composing === 'new' ? undefined : composing}
            initialFiles={dropped}
            albums={meta?.albums.map((a) => a.name)}
            rooms={actions.rooms}
            demo={preview}
            onClose={() => {
              setComposing(null)
              setDropped([])
            }}
            onChanged={(newDay, saved) => {
              if (saved && composing !== 'new') applyEdit(composing, saved)
              else void refresh()
              if (!newDay) return
              clearSearch()
              go({ tab: null, month: null, day: newDay, post: null })
            }}
          />,
          document.body,
        )}
    </div>
  )
}

export default Yegrina
