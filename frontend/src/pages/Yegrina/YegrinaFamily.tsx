// 가족소개 — 목사님이 쓰신 소개 글. 본문은 서버에만 둔다(이 저장소는 공개)
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { updateYegrinaFamily } from '../../api/yegrina'
import { yegrinaKeys } from '../../hooks/queryKeys'
import { useYegrinaFamily } from '../../hooks/useYegrina'
import type { YegrinaFamilySection } from '../../types/yegrina'
import { showToast } from '../../utils/toast'
import { Notice } from './YegrinaParts'
import { MAX_BODY } from './yegrinaModel'

interface YegrinaFamilyProps {
  ko: boolean
  canManage: boolean
  /** 미리보기 — 저장을 서버로 보내지 않는다 */
  demo: boolean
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

const YegrinaFamily = ({ ko, canManage, demo }: YegrinaFamilyProps) => {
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
          <article key={section.slug} className="ygr-article">
            <h2>{section.title}</h2>
            <p className="ygr-body">{section.body}</p>
            {canManage && editing === null && (
              <div className="ygr-tools">
                <button type="button" onClick={() => setEditing(section.slug)}>{ko ? '고치기' : 'Edit'}</button>
              </div>
            )}
          </article>
        ),
      )}
    </div>
  )
}

export default YegrinaFamily
