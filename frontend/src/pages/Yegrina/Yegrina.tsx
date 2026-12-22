// 예그리나 (/yegrina) — 원로목사님의 사진 일기
// Single Responsibility: 목록 조회와 열람·작성 상태 관리. 표시는 Hero·Entry, 올리기는 Composer.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { deleteYegrinaPost } from '../../api/yegrina'
import { useLanguage } from '../../contexts/LanguageContext'
import { yegrinaKeys } from '../../hooks/queryKeys'
import { useFileDrop } from '../../hooks/useFileDrop'
import { useYegrinaMeta, useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaPost } from '../../types/yegrina'
import { confirmDialog } from '../../utils/confirmDialog'
import { lazyModal } from '../../utils/lazyModal'
import { showToast } from '../../utils/toast'
import { tokenStore } from '../../utils/tokenStore'
import YegrinaEntry from './YegrinaEntry'
import YegrinaHero from './YegrinaHero'
import { groupByMonth } from './yegrinaModel'
import './yegrina.css'

const YegrinaComposer = lazyModal(() => import('./YegrinaComposer'))
const PhotoViewer = lazyModal(() => import('../News/components/EventAlbumViewer'))

const HERO_PHOTOS = 5
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

interface YegrinaProps {
  /** 표본 미리보기 — 로그인 없이 심어 둔 캐시로 그리고, 서버에는 아무것도 보내지 않는다 */
  preview?: boolean
}

const Yegrina = ({ preview = false }: YegrinaProps) => {
  const { language } = useLanguage()
  const ko = language === 'ko'
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isLoggedIn = preview || tokenStore.hasAccess()

  const [year, setYear] = useState<number | null>(null)
  const [viewer, setViewer] = useState<{ post: YegrinaPost; index: number } | null>(null)
  /** 'new' = 새 이야기, 글 = 고치기 */
  const [composing, setComposing] = useState<YegrinaPost | 'new' | null>(null)
  /** 목록 위에 끌어다 놓은 사진 — 새 이야기 창에 담아 연다 */
  const [dropped, setDropped] = useState<File[]>([])

  const { data: meta } = useYegrinaMeta(isLoggedIn)
  const canWrite = meta?.can_write ?? false
  const fileOver = useFileDrop(canWrite && composing === null && viewer === null, (files) => {
    setDropped(files)
    setComposing('new')
  })
  const { posts, isPending, isError, refetch, isPlaceholderData, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useYegrinaPosts(year, isLoggedIn)
  // 머리 사진은 연도를 골라도 바뀌지 않게 전체 목록에서 고른다
  const { posts: latest } = useYegrinaPosts(null, isLoggedIn)
  const heroPhotos = useMemo(
    () => latest.filter((p) => p.is_published && p.photos.length > 0).slice(0, HERO_PHOTOS).map((p) => p.photos[0].url),
    [latest],
  )
  const chapters = useMemo(() => groupByMonth(posts), [posts])

  // 끝에 가까워지면 다음 이야기를 미리 받는다
  const tailRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = tailRef.current
    if (!el || !hasNextPage || isFetchingNextPage) return
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && void fetchNextPage(), {
      rootMargin: '800px 0px',
    })
    io.observe(el)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const openPhoto = useCallback((post: YegrinaPost, index: number) => setViewer({ post, index }), [])
  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: yegrinaKeys.all }), [queryClient])
  const remove = useCallback(
    async (post: YegrinaPost) => {
      const ok = await confirmDialog({
        title: '이야기 지우기',
        message: `'${post.title}' 이야기를 지울까요?`,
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
        void refresh()
      } catch (err) {
        showToast(err instanceof Error ? err.message : '삭제하지 못했습니다', 'error')
      }
    },
    [refresh, preview],
  )

  const summary =
    meta && meta.total_photos > 0
      ? ko
        ? `이야기 ${meta.total_posts}편 · 사진 ${meta.total_photos}장`
        : `${meta.total_posts} stories · ${meta.total_photos} photos`
      : null

  return (
    <div className="ygr-page">
      <div className="ygr-wrap">
        <YegrinaHero photos={heroPhotos} ko={ko} summary={summary} />

        {!isLoggedIn ? (
          <div className="ygr-empty">
            <p>{ko ? '성도님들과 나누는 사진 일기예요' : 'A photo diary shared with our church family'}</p>
            <span>{ko ? '가족과 성도님의 얼굴이 담겨 있어 로그인 후 볼 수 있어요.' : 'Please log in to view the photos.'}</span>
            <button type="button" className="ygr-primary" onClick={() => navigate('/login')}>
              {ko ? '로그인하고 보기' : 'Log in'}
            </button>
          </div>
        ) : (
          <>
            {(canWrite || (meta && meta.years.length > 1)) && (
              <div className="ygr-bar">
                {meta && meta.years.length > 1 && (
                  <div className="ygr-years" role="group" aria-label={ko ? '연도 고르기' : 'Choose a year'}>
                    {[null, ...meta.years].map((y) => (
                      <button key={y ?? 'all'} type="button" aria-pressed={year === y} onClick={() => setYear(y)}>
                        {y ?? (ko ? '전체' : 'All')}
                      </button>
                    ))}
                  </div>
                )}
                {canWrite && (
                  <button type="button" className="ygr-primary" onClick={() => setComposing('new')}>
                    {ko ? '새 이야기' : 'New story'}
                  </button>
                )}
              </div>
            )}

            {isPending ? (
              <div className="ygr-skeleton" aria-hidden="true" />
            ) : isError && posts.length === 0 ? (
              <div className="ygr-empty">
                <p>{ko ? '사진 일기를 불러오지 못했어요' : 'Could not load the diary'}</p>
                <button type="button" className="ygr-primary" onClick={() => void refetch()}>
                  {ko ? '다시 불러오기' : 'Try again'}
                </button>
              </div>
            ) : chapters.length === 0 ? (
              <div className="ygr-empty">
                <p>{ko ? '첫 이야기를 기다리고 있어요' : 'Waiting for the first story'}</p>
                <span>{ko ? '사진 한 장이면 충분해요.' : 'One photo is enough.'}</span>
              </div>
            ) : (
              <div className={isPlaceholderData ? 'ygr-list is-switching' : 'ygr-list'}>
                {chapters.map((chapter) => (
                  <section key={chapter.key}>
                    <h2 className="ygr-month">
                      {ko ? `${chapter.year}년 ${chapter.month}월` : `${MONTHS_EN[chapter.month - 1]} ${chapter.year}`}
                    </h2>
                    {chapter.posts.map((post) => (
                      <YegrinaEntry
                        key={post.id}
                        post={post}
                        ko={ko}
                        canWrite={canWrite}
                        onOpenPhoto={openPhoto}
                        onEdit={setComposing}
                        onDelete={remove}
                      />
                    ))}
                  </section>
                ))}
                {hasNextPage && (
                  <div ref={tailRef} className="ygr-tail">
                    <button type="button" className="ygr-more" onClick={() => void fetchNextPage()} disabled={isFetchingNextPage}>
                      {isFetchingNextPage ? (ko ? '불러오는 중…' : 'Loading…') : ko ? '지난 이야기 더 보기' : 'Older stories'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {viewer && (
        <PhotoViewer
          post={{
            title: viewer.post.title,
            event_date: viewer.post.taken_on,
            tag: viewer.post.place ?? '',
            caption: viewer.post.body,
            photos: viewer.post.photos,
          }}
          initialIndex={viewer.index}
          onClose={() => setViewer(null)}
        />
      )}
      {fileOver && createPortal(<div className="ygr-drop">여기에 놓으면 새 이야기가 열려요</div>, document.body)}
      {/* 글씨 확대(zoom)가 걸린 본문 밖에 띄운다 */}
      {composing &&
        createPortal(
          <YegrinaComposer
            post={composing === 'new' ? undefined : composing}
            initialFiles={dropped}
            demo={preview}
            onClose={() => {
              setComposing(null)
              setDropped([])
            }}
            onChanged={refresh}
          />,
          document.body,
        )}
    </div>
  )
}

export default Yegrina
