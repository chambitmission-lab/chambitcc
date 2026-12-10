// 의견 보내기 (/feedback) — 로그인한 성도·목회자가 오류·불편·바라는 점을 보내고,
// 아래 "내가 보낸 의견"에서 처리 상태와 교회의 답장을 본다.
//  - 어르신 눈높이: 큰 버튼 세 개로 종류 고르기 → 큰 글씨 입력칸 → 사진(선택) → 보내기 하나
//  - 보던 화면(?from=)·기기·앱 버전은 자동으로 붙는다(utils/feedbackContext)
//  - 알림에서 들어오면 ?id= 의 의견으로 내려가 잠깐 테두리로 짚어 준다
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLanguage } from '../../contexts/LanguageContext'
import { fetchMyFeedback, sendFeedback, uploadFeedbackImage } from '../../api/feedback'
import { feedbackKeys } from '../../hooks/queryKeys'
import { tokenStore } from '../../utils/tokenStore'
import { showToast } from '../../utils/toast'
import { blobExtension, resizeImageToBlob } from '../../utils/imageResize'
import { formatMonthDay } from '../../utils/date'
import { collectFeedbackContext, safeFromPath } from '../../utils/feedbackContext'
import {
  FEEDBACK_MAX_IMAGES,
  FEEDBACK_STATUS_TONE,
  type Feedback as FeedbackItem,
  type FeedbackKind,
} from '../../types/feedback'
import { FEEDBACK_COPY } from './feedbackCopy'
import { Bug, Camera, CaretLeft, Lightbulb, PaperPlaneTilt, SmileyMeh, X, type Icon } from '../../components/icons/phosphor'

const KIND_ICON: Record<FeedbackKind, Icon> = { bug: Bug, inconvenience: SmileyMeh, idea: Lightbulb }
const KINDS: FeedbackKind[] = ['bug', 'inconvenience', 'idea']

interface Photo {
  key: string
  preview: string
  url: string | null // 올라가기 전엔 null
}

const Feedback = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { language } = useLanguage()
  const c = FEEDBACK_COPY[language === 'en' ? 'en' : 'ko']
  const queryClient = useQueryClient()
  const loggedIn = !!tokenStore.getAccess()

  useEffect(() => {
    if (!loggedIn) navigate('/login', { replace: true })
  }, [loggedIn, navigate])

  const fromPath = useMemo(() => safeFromPath(params.get('from')), [params])
  const focusId = Number(params.get('id')) || null

  const mine = useQuery({
    queryKey: feedbackKeys.mine(),
    queryFn: fetchMyFeedback,
    enabled: loggedIn,
    staleTime: 30_000,
  })

  // ── 작성 ──
  const [kind, setKind] = useState<FeedbackKind | null>(null)
  const [content, setContent] = useState('')
  const [photos, setPhotos] = useState<Photo[]>([])
  const [sent, setSent] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.preview)), []) // eslint-disable-line react-hooks/exhaustive-deps

  const uploading = photos.some((p) => p.url === null)

  const addPhotos = async (files: FileList | null) => {
    if (!files) return
    const room = FEEDBACK_MAX_IMAGES - photos.length
    for (const file of Array.from(files).slice(0, room)) {
      const key = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const preview = URL.createObjectURL(file)
      setPhotos((prev) => [...prev, { key, preview, url: null }])
      try {
        const blob = await resizeImageToBlob(file, 1600, 0.85, true)
        const url = await uploadFeedbackImage(blob, `feedback.${blobExtension(blob)}`)
        setPhotos((prev) => prev.map((p) => (p.key === key ? { ...p, url } : p)))
      } catch {
        URL.revokeObjectURL(preview)
        setPhotos((prev) => prev.filter((p) => p.key !== key))
        showToast(c.photoFail, 'error')
      }
    }
  }

  const removePhoto = (key: string) =>
    setPhotos((prev) => {
      const hit = prev.find((p) => p.key === key)
      if (hit) URL.revokeObjectURL(hit.preview)
      return prev.filter((p) => p.key !== key)
    })

  const send = useMutation({
    mutationFn: () =>
      sendFeedback({
        kind: kind ?? 'bug',
        content: content.trim(),
        image_urls: photos.flatMap((p) => (p.url ? [p.url] : [])),
        ...collectFeedbackContext(fromPath),
      }),
    onSuccess: (row) => {
      queryClient.setQueryData<FeedbackItem[]>(feedbackKeys.mine(), (prev) => [row, ...(prev ?? [])])
      photos.forEach((p) => URL.revokeObjectURL(p.preview))
      setPhotos([])
      setContent('')
      setKind(null)
      setSent(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    onError: (err) => showToast(err instanceof Error ? err.message : '의견을 보내지 못했어요', 'error'),
  })

  const canSend = !!kind && content.trim().length >= 2 && !uploading && !send.isPending

  const pickKind = (k: FeedbackKind) => {
    setKind(k)
    // 종류를 고르면 바로 적을 수 있게 — 화면 키보드가 올라오기 전에 스크롤이 튀지 않도록 한 박자 뒤
    window.setTimeout(() => textRef.current?.focus({ preventScroll: false }), 60)
  }

  return (
    <div className="min-h-screen bg-[var(--app-canvas)] dark:bg-background-dark text-gray-900 dark:text-gray-100 page-stage">
      <div className="max-w-md mx-auto bg-background-light dark:bg-background-dark min-h-screen pb-16 lg:max-w-xl lg:mt-2 lg:mb-12 lg:rounded-3xl lg:border lg:border-border-light dark:lg:border-border-dark lg:shadow-2xl lg:overflow-hidden lg:min-h-0">
        <div className="sticky top-14 lg:static z-20 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-sm border-b border-border-light dark:border-border-dark px-4 py-3 flex items-center gap-2">
          <button
            type="button"
            className="flex items-center gap-1 -ml-1 px-1 py-1 text-gray-600 dark:text-white/70 hover:text-brand transition-colors"
            onClick={() => navigate(-1)}
          >
            <CaretLeft size={20} weight="bold" />
            <span className="text-[15px] font-semibold">{c.back}</span>
          </button>
          <h1 className="text-[17px] font-bold text-ink-strong tracking-[-0.015em] mx-auto pr-14">{c.title}</h1>
        </div>

        <div className="px-4 pt-5 space-y-5">
          {sent ? (
            <section className="rounded-3xl bg-[var(--brand-soft)] border border-[var(--brand-soft-strong)] px-5 py-6 text-center">
              <div className="mx-auto w-14 h-14 rounded-full bg-white dark:bg-white/10 grid place-items-center text-brand shadow-sm">
                <PaperPlaneTilt size={28} weight="duotone" />
              </div>
              <h2 className="mt-3 text-[20px] font-extrabold text-ink-strong tracking-[-0.02em]">{c.sentTitle}</h2>
              <p className="mt-2 text-[16px] leading-relaxed text-gray-700 dark:text-white/75 break-keep">{c.sentBody}</p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-5 h-12 px-6 rounded-2xl bg-white dark:bg-white/10 border border-[var(--brand-soft-strong)] text-brand text-[16px] font-bold active:scale-[0.98] transition-transform"
              >
                {c.writeMore}
              </button>
            </section>
          ) : (
            <>
              <section>
                <h2 className="text-[21px] font-extrabold text-ink-strong tracking-[-0.02em]">{c.introTitle}</h2>
                <p className="mt-2 text-[16px] leading-relaxed text-gray-600 dark:text-white/70 break-keep">{c.introBody}</p>
              </section>

              {/* 1. 종류 */}
              <section>
                <StepLabel n={1} text={c.stepKind} />
                <div className="mt-3 grid gap-2.5">
                  {KINDS.map((k) => {
                    const KIcon = KIND_ICON[k]
                    const on = kind === k
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => pickKind(k)}
                        aria-pressed={on}
                        className={`w-full flex items-center gap-3.5 px-4 py-4 rounded-2xl border-2 text-left transition ${
                          on
                            ? 'border-brand bg-[var(--brand-soft)]'
                            : 'border-gray-200 dark:border-white/[0.1] bg-white dark:bg-card-dark hover:border-[var(--brand-glow)]'
                        }`}
                      >
                        <span className={`shrink-0 w-12 h-12 rounded-2xl grid place-items-center ${on ? 'bg-brand text-white' : 'bg-[var(--brand-soft-strong)] text-brand'}`}>
                          <KIcon size={26} weight="duotone" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-[18px] font-bold text-ink-strong tracking-[-0.01em]">{c.kinds[k].label}</span>
                          <span className="block mt-0.5 text-[14.5px] text-gray-500 dark:text-white/60 break-keep">{c.kinds[k].desc}</span>
                        </span>
                        <span
                          aria-hidden
                          className={`shrink-0 w-6 h-6 rounded-full border-2 grid place-items-center ${on ? 'border-brand bg-brand' : 'border-gray-300 dark:border-white/25'}`}
                        >
                          {on && <span className="w-2.5 h-2.5 rounded-full bg-white" />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>

              {/* 2. 내용 + 사진 */}
              {kind && (
                <section>
                  <StepLabel n={2} text={c.stepContent} />
                  <textarea
                    ref={textRef}
                    value={content}
                    onChange={(e) => setContent(e.target.value.slice(0, 3000))}
                    rows={6}
                    placeholder={c.kinds[kind].placeholder}
                    className="mt-3 w-full px-4 py-3.5 rounded-2xl bg-white dark:bg-card-dark border-2 border-gray-200 dark:border-white/[0.1] text-[17px] leading-relaxed text-ink-strong placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-brand resize-none"
                  />

                  <div className="mt-3 flex flex-wrap gap-2.5">
                    {photos.map((p) => (
                      <div key={p.key} className="relative w-[84px] h-[84px] rounded-xl overflow-hidden bg-gray-100 dark:bg-white/[0.06]">
                        <img src={p.preview} alt="" className={`w-full h-full object-cover ${p.url ? '' : 'opacity-50'}`} />
                        {!p.url && (
                          <span className="absolute inset-0 grid place-items-center">
                            <span className="w-6 h-6 rounded-full border-2 border-white border-t-transparent animate-spin" />
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removePhoto(p.key)}
                          aria-label={c.removePhoto}
                          className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/60 text-white grid place-items-center"
                        >
                          <X size={15} weight="bold" />
                        </button>
                      </div>
                    ))}
                    {photos.length < FEEDBACK_MAX_IMAGES && (
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="h-[84px] px-4 rounded-xl border-2 border-dashed border-gray-300 dark:border-white/20 text-gray-600 dark:text-white/70 flex flex-col items-center justify-center gap-1 hover:border-brand hover:text-brand transition-colors"
                      >
                        <Camera size={26} weight="duotone" />
                        <span className="text-[14px] font-semibold">{c.addPhoto}</span>
                      </button>
                    )}
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void addPhotos(e.target.files)
                        e.target.value = ''
                      }}
                    />
                  </div>
                  <p className="mt-2 text-[14px] text-gray-500 dark:text-white/55 break-keep">{c.photoHint}</p>

                  <p className="mt-4 rounded-xl bg-gray-50 dark:bg-white/[0.04] px-4 py-3 text-[14px] text-gray-600 dark:text-white/60 break-keep">
                    {c.autoInfo}
                  </p>

                  <button
                    type="button"
                    disabled={!canSend}
                    onClick={() => send.mutate()}
                    className="mt-4 w-full h-14 rounded-2xl bg-brand text-white text-[18px] font-bold flex items-center justify-center gap-2 shadow-[0_8px_20px_-10px_var(--brand-glow)] disabled:opacity-40 disabled:shadow-none active:scale-[0.99] transition"
                  >
                    <PaperPlaneTilt size={22} weight="duotone" />
                    {send.isPending ? c.sending : c.send}
                  </button>
                  {content.trim().length > 0 && content.trim().length < 2 && (
                    <p className="mt-2 text-center text-[14px] text-gray-500">{c.tooShort}</p>
                  )}
                </section>
              )}
            </>
          )}

          {/* 내가 보낸 의견 */}
          <section className="pt-3">
            <h2 className="text-[18px] font-extrabold text-ink-strong tracking-[-0.015em]">
              {c.mineTitle}
              {mine.data && mine.data.length > 0 && <span className="ml-1.5 text-brand">{mine.data.length}</span>}
            </h2>
            <div className="mt-3 space-y-3">
              {mine.isPending ? (
                <>
                  <div className="h-[110px] rounded-2xl bg-gray-100/70 dark:bg-white/[0.04] animate-pulse" />
                  <div className="h-[110px] rounded-2xl bg-gray-100/70 dark:bg-white/[0.04] animate-pulse" />
                </>
              ) : mine.isError ? (
                <div className="py-8 text-center">
                  <p className="text-[15px] text-gray-600 dark:text-white/65">{c.loadFail}</p>
                  <button type="button" onClick={() => void mine.refetch()} className="mt-3 h-11 px-5 rounded-xl bg-brand text-white text-[15px] font-bold">
                    {c.retry}
                  </button>
                </div>
              ) : mine.data.length === 0 ? (
                <p className="py-8 text-center text-[15px] text-gray-500 dark:text-white/55">{c.mineEmpty}</p>
              ) : (
                mine.data.map((f) => <MineCard key={f.id} f={f} focused={f.id === focusId} copy={c} language={language} />)
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

const StepLabel = ({ n, text }: { n: number; text: string }) => (
  <h3 className="flex items-center gap-2 text-[17px] font-bold text-ink-strong">
    <span className="w-7 h-7 rounded-full bg-brand text-white text-[14px] font-extrabold grid place-items-center tabular-nums">{n}</span>
    {text}
  </h3>
)

const formatDay = (iso: string, language: string) => formatMonthDay(iso, { lang: language === 'en' ? 'en' : 'ko' })

const MineCard = ({
  f,
  focused,
  copy: c,
  language,
}: {
  f: FeedbackItem
  focused: boolean
  copy: (typeof FEEDBACK_COPY)['ko']
  language: string
}) => {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focused])
  const KIcon = KIND_ICON[f.kind]

  return (
    <article
      ref={ref}
      className={`rounded-2xl bg-white dark:bg-card-dark border p-4 transition-shadow ${
        focused ? 'border-brand ring-2 ring-[var(--brand-glow)]' : 'border-gray-200/70 dark:border-white/[0.08]'
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="min-w-0 inline-flex items-center gap-1 text-[14px] font-semibold text-gray-600 dark:text-white/65">
          <KIcon size={17} weight="duotone" className="shrink-0 text-brand" />
          <span className="truncate">{c.kinds[f.kind].label}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap text-[13.5px] text-gray-400 dark:text-white/40">· {formatDay(f.created_at, language)}</span>
        <span className={`ml-auto shrink-0 whitespace-nowrap inline-flex items-center h-7 px-2.5 rounded-lg text-[14px] font-bold ${FEEDBACK_STATUS_TONE[f.status]}`}>
          {c.status[f.status]}
        </span>
      </div>
      <p className="mt-2.5 text-[16px] leading-relaxed text-ink-strong whitespace-pre-wrap break-words line-clamp-6">{f.content}</p>
      {f.image_urls.length > 0 && (
        <div className="mt-2.5 flex gap-2">
          {f.image_urls.map((u) => (
            <a key={u} href={u} target="_blank" rel="noreferrer" className="block w-16 h-16 rounded-lg overflow-hidden bg-gray-100 dark:bg-white/[0.06]">
              <img src={u} alt="" loading="lazy" className="w-full h-full object-cover" />
            </a>
          ))}
        </div>
      )}
      {f.admin_reply ? (
        <div className="mt-3 rounded-xl bg-[var(--brand-soft)] px-4 py-3">
          <p className="text-[13.5px] font-bold text-brand">{c.replyFrom}</p>
          <p className="mt-1 text-[16px] leading-relaxed text-ink-strong whitespace-pre-wrap break-words">{f.admin_reply}</p>
        </div>
      ) : (
        <p className="mt-3 text-[14.5px] text-gray-500 dark:text-white/55">{c.statusHint[f.status]}</p>
      )}
    </article>
  )
}

export default Feedback
