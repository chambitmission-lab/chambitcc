// 예그리나 화면들이 함께 쓰는 조각 — 제목 줄, 더 보기, 한 편 읽기, 빈 자리
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useYegrinaPost, type useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaPost } from '../../types/yegrina'
import YegrinaArticle, { type ArticleActions } from './YegrinaArticle'
import { dateLabel } from './yegrinaModel'

export const Notice = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="ygr-empty">
    <p>{title}</p>
    {children}
  </div>
)

export const LoadFailed = ({ ko, title, onRetry }: { ko: boolean; title?: string; onRetry: () => void }) => (
  <Notice title={title ?? (ko ? '글을 불러오지 못했어요' : 'Could not load the posts')}>
    <button type="button" className="ygr-primary" onClick={onRetry}>{ko ? '다시 불러오기' : 'Try again'}</button>
  </Notice>
)

export const PostRow = ({ post, note, onOpen }: { post: YegrinaPost; note: string; onOpen: (post: YegrinaPost) => void }) => (
  <button type="button" className="ygr-row" onClick={() => onOpen(post)}>
    <strong>{post.title}</strong>
    <span>{note}</span>
  </button>
)

type PostsQuery = ReturnType<typeof useYegrinaPosts>

/** 목록 끝 — 가까워지면 다음 묶음을 미리 받는다 */
export const MorePosts = ({ query, ko }: { query: PostsQuery; ko: boolean }) => {
  const ref = useRef<HTMLButtonElement>(null)
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query
  useEffect(() => {
    const el = ref.current
    if (!el || !hasNextPage || isFetchingNextPage) return
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && void fetchNextPage(), { rootMargin: '600px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])
  if (!hasNextPage) return null
  return (
    <button ref={ref} type="button" className="ygr-more" onClick={() => void fetchNextPage()} disabled={isFetchingNextPage}>
      {isFetchingNextPage ? (ko ? '불러오는 중…' : 'Loading…') : ko ? '더 보기' : 'Show more'}
    </button>
  )
}

/** 맨 위로 — 머리(로고·메뉴)가 화면에서 사라지면 나타난다. 머리와 같은 틀의 마지막 자식으로 한 번만 둔다 */
export const ToTop = ({ ko }: { ko: boolean }) => {
  const ref = useRef<HTMLButtonElement>(null)
  const [away, setAway] = useState(false)
  useEffect(() => {
    const head = ref.current?.parentElement?.firstElementChild
    if (!head) return
    const io = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting))
    io.observe(head)
    return () => io.disconnect()
  }, [])
  const toTop = () => {
    // 오래 내려온 길을 되감지 않고 바로 간다. 실제 스크롤러가 body 인 환경도 함께 (ScrollRestoration 과 같은 방식)
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.body.scrollTop = 0
  }
  return (
    <button ref={ref} type="button" className={away ? 'ygr-top is-on' : 'ygr-top'} onClick={toTop}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 19V6M6 11.5L12 5.5l6 6" />
      </svg>
      {ko ? '맨 위로' : 'To top'}
    </button>
  )
}

/** 불러오는 중·실패·빈 목록을 한 곳에서 가른다 */
export const PostsState = ({ query, ko, empty, children }: { query: PostsQuery; ko: boolean; empty: string; children: ReactNode }) => {
  if (query.isPending) return <div className="ygr-skeleton" aria-hidden="true" />
  if (query.isError && query.posts.length === 0) return <LoadFailed ko={ko} onRetry={() => void query.refetch()} />
  if (query.posts.length === 0) return <Notice title={empty} />
  return children
}

export const PostList = ({ query, ko, empty, onOpen }: { query: PostsQuery; ko: boolean; empty: string; onOpen: (post: YegrinaPost) => void }) => (
  <PostsState query={query} ko={ko} empty={empty}>
    {query.posts.map((post) => (
      <PostRow key={post.id} post={post} note={dateLabel(post.taken_on, ko, false)} onOpen={onOpen} />
    ))}
    <MorePosts query={query} ko={ko} />
  </PostsState>
)

/** 목록에서 고른 한 편 */
export const Reader = ({ id, known, onBack, ...actions }: ArticleActions & { id: number; known?: YegrinaPost; onBack: () => void }) => {
  const { data, isError } = useYegrinaPost(id, known)
  const { ko } = actions
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])
  return (
    <div className="ygr-reader">
      <button type="button" className="ygr-more" onClick={onBack}>{ko ? '목록으로' : 'Back to the list'}</button>
      {data ? (
        <YegrinaArticle post={data} {...actions} />
      ) : isError ? (
        <Notice title={ko ? '글을 찾지 못했어요' : 'Could not find this post'} />
      ) : (
        <div className="ygr-skeleton" aria-hidden="true" />
      )}
    </div>
  )
}
