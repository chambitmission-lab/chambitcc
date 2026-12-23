// 가족소개 — 큰 글자로 고르고, 왼쪽 제목 곁에서 바로 읽는다. 소개 본문은 서버에만 둔다(이 저장소는 공개)
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { updateYegrinaFamily } from '../../api/yegrina'
import { yegrinaKeys } from '../../hooks/queryKeys'
import { useYegrinaFamily, useYegrinaPosts } from '../../hooks/useYegrina'
import type { YegrinaFamilySection } from '../../types/yegrina'
import { showToast } from '../../utils/toast'
import { PostTools, type ArticleActions } from './YegrinaArticle'
import { MorePosts, Notice, PostsState } from './YegrinaParts'
import { dateLabel, MAX_BODY } from './yegrinaModel'
import { ROOM_LABELS } from './yegrinaRooms'
import YegrinaSidePhotos from './YegrinaSidePhotos'
import YegrinaText from './YegrinaText'

interface IntroProps {
  ko: boolean
  canManage: boolean
  /** 미리보기 — 저장을 서버로 보내지 않는다 */
  demo: boolean
}

interface YegrinaFamilyProps extends ArticleActions {
  demo: boolean
  /** '나의 살던 곳'에 글이 있는지 — 없으면 고르는 자리도 두지 않는다 */
  hasHometown: boolean
  showHometown: boolean
  onPick: (room: 'hometown' | null) => void
}

const SectionForm = ({ section, ko, demo, onClose }: { section: YegrinaFamilySection; ko: boolean; demo: boolean; onClose: () => void }) => {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState(section.title)
  const [body, setBody] = useState(section.body)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      const next = { slug: section.slug, title: title.trim(), body: body.trim() }
      const saved = demo ? next : await updateYegrinaFamily(next)
      queryClient.setQueryData<YegrinaFamilySection[]>(yegrinaKeys.family(), (old) => old?.map((s) => (s.slug === saved.slug ? saved : s)))
      showToast(ko ? '고쳤어요' : 'Saved', 'success')
      onClose()
    } catch (err) {
      showToast(err instanceof Error ? err.message : '저장하지 못했습니다', 'error')
      setSaving(false)
    }
  }
  return (
    <form
      className="ygr-edit"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} aria-label={ko ? '제목' : 'Title'} />
      <textarea value={body} maxLength={MAX_BODY} rows={18} onChange={(e) => setBody(e.target.value)} aria-label={ko ? '글' : 'Text'} />
      <div className="ygr-tools">
        <button type="submit" className="ygr-primary" disabled={saving || !title.trim() || !body.trim()}>{ko ? '저장하기' : 'Save'}</button>
        <button type="button" onClick={onClose} disabled={saving}>{ko ? '취소' : 'Cancel'}</button>
      </div>
    </form>
  )
}

const Intro = ({ ko, canManage, demo }: IntroProps) => {
  const { data, isPending, refetch } = useYegrinaFamily()
  const [editing, setEditing] = useState<string | null>(null)

  if (isPending) return <div className="ygr-skeleton" aria-hidden="true" />
  if (!data) {
    return (
      <Notice title={ko ? '가족소개를 불러오지 못했어요' : 'Could not load this page'}>
        <button type="button" className="ygr-primary" onClick={() => void refetch()}>{ko ? '다시 불러오기' : 'Try again'}</button>
      </Notice>
    )
  }
  if (data.length === 0) return <Notice title={ko ? '아직 소개 글이 없어요' : 'Nothing here yet'} />
  return (
    <div className="ygr-family">
      {data.map((section) =>
        editing === section.slug ? (
          <SectionForm key={section.slug} section={section} ko={ko} demo={demo} onClose={() => setEditing(null)} />
        ) : (
          <article key={section.slug} className="ygr-chapter">
            <header><h2>{section.title}</h2></header>
            <div>
              <p className="ygr-body">{section.body}</p>
              {canManage && editing === null && (
                <div className="ygr-tools">
                  <button type="button" onClick={() => setEditing(section.slug)}>{ko ? '고치기' : 'Edit'}</button>
                </div>
              )}
            </div>
          </article>
        ),
      )}
    </div>
  )
}

const Hometown = (actions: ArticleActions) => {
  const { ko, onPhoto } = actions
  const query = useYegrinaPosts({ room: 'hometown' }, true)
  // 살아오신 이야기라 먼저 쓰신 글부터 읽는다. 한 번에 다 받지 못할 만큼 많아지면 받은 차례대로 둔다
  const posts = query.hasNextPage ? query.posts : [...query.posts].reverse()
  return (
    <PostsState query={query} ko={ko} empty={ko ? '아직 글이 없어요' : 'No posts yet'}>
      <div className="ygr-family">
        {posts.map((post) => (
          <article key={post.id} className="ygr-chapter">
            <header>
              <h2>{post.title}</h2>
              <p>{dateLabel(post.taken_on, ko, false)}</p>
            </header>
            <div>
              <YegrinaText post={post} ko={ko} brief="list" onPhoto={onPhoto} />
              <YegrinaSidePhotos posts={[post]} ko={ko} withPlaced onPhoto={onPhoto} />
              <PostTools post={post} {...actions} />
            </div>
          </article>
        ))}
      </div>
      <MorePosts query={query} ko={ko} />
    </PostsState>
  )
}

const YegrinaFamily = ({ demo, hasHometown, showHometown, onPick, ...actions }: YegrinaFamilyProps) => {
  const { ko, canManage } = actions
  return (
    <>
      {(hasHometown || showHometown) && (
        <div className="ygr-rooms" role="group" aria-label={ko ? '가족소개 고르기' : 'Choose a page'}>
          <button type="button" aria-pressed={!showHometown} onClick={() => onPick(null)}>{ko ? '나와 아내' : 'My wife and I'}</button>
          <button type="button" aria-pressed={showHometown} onClick={() => onPick('hometown')}>{ROOM_LABELS.hometown[ko ? 'ko' : 'en']}</button>
        </div>
      )}
      {showHometown ? <Hometown {...actions} /> : <Intro ko={ko} canManage={canManage} demo={demo} />}
    </>
  )
}

export default YegrinaFamily
