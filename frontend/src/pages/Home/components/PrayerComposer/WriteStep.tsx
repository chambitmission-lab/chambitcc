// 기도제목 나누기 1단계 — 쓰기만. 제목(선택)·본문·"/말씀" 넣기·말로 하기·첫 문장 씨앗.
// 이 걸음에서만 쓰는 상태(음성·말씀 찾기·씨앗)는 여기서 쥔다 — 2단계로 넘어가면 함께 내려가고 마이크도 꺼진다.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '../../../../contexts/LanguageContext'
import { useSpeechRecognition } from '../../../../hooks/useSpeechRecognition'
import { showToast } from '../../../../utils/toast'
import { shuffle } from '../../../../utils/random'
import { VerseSlashPanel } from './VerseSlashPanel'
import { findSlashMatch, useVerseSlash } from './verseSlash'
import { MAX_LEN, SEEDS, TITLE_MAX } from './composerCopy'
import type { PrayerDraft } from './usePrayerComposer'

const pickSeeds = (pool: string[], count = 3): string[] => shuffle(pool).slice(0, count)

interface WriteStepProps {
  title: string
  content: string
  setTitle: (next: string) => void
  setContent: (next: string) => void
  /** 최소 글자 수까지 남은 글자 — 0 이면 넘어갈 수 있다 */
  charsToGo: number
  pendingDraft: PrayerDraft | null
  restoreDraft: () => void
  discardDraft: () => void
  /** 열릴 때 한 번 뽑은 부제·예시 문장 — 걸음을 오가도 바뀌지 않게 본체가 쥔다 */
  subtitle?: string
  placeholder?: string
  /** 들어오자마자 작성 칸에 커서(PC 첫 진입·2단계에서 돌아왔을 때) */
  focusOnMount: boolean
  /** ⌘/Ctrl+Enter — 다음 걸음 */
  onNext: () => void
}

export const WriteStep = ({
  title,
  content,
  setTitle,
  setContent,
  charsToGo,
  pendingDraft,
  restoreDraft,
  discardDraft,
  subtitle,
  placeholder,
  focusOnMount,
  onNext,
}: WriteStepProps) => {
  const { t, language } = useLanguage()
  const ko = language === 'ko'

  // 제목을 이미 적어 두었으면(2단계에서 돌아옴) 펼친 채로
  const [showTitle, setShowTitle] = useState(() => !!title)
  const [seeds, setSeeds] = useState(() => pickSeeds(SEEDS[ko ? 'ko' : 'en']))
  const [rolling, setRolling] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const voiceActiveRef = useRef(false)

  useEffect(() => {
    if (focusOnMount) textareaRef.current?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 들어올 때 한 번
  }, [])

  // 음성 입력 — 제목·본문 각각. 한쪽을 켜면 다른 쪽은 끈다 (마이크는 하나)
  // 인식 언어는 앱 언어를 따라간다 — 영어 모드에서 한국어 고정이면 엉뚱한 한글이 찍힌다
  const voiceLang = ko ? 'ko-KR' : 'en-US'
  const contentVoice = useSpeechRecognition({
    onResult: (transcript: string) => setContent(transcript),
    onError: (msg: string) => showToast(msg, 'error'),
    language: voiceLang,
    continuous: true,
  })
  const titleVoice = useSpeechRecognition({
    onResult: (transcript: string) => setTitle(transcript.slice(0, TITLE_MAX)),
    onError: (msg: string) => showToast(msg, 'error'),
    language: voiceLang,
    continuous: true,
  })

  const toggleVoice = () => {
    if (contentVoice.isListening) {
      contentVoice.stopListening()
      voiceActiveRef.current = false
    } else {
      if (titleVoice.isListening) titleVoice.stopListening()
      voiceActiveRef.current = true
      contentVoice.startListening(content)
    }
  }

  const toggleTitleVoice = () => {
    if (titleVoice.isListening) {
      titleVoice.stopListening()
    } else {
      if (contentVoice.isListening) {
        contentVoice.stopListening()
        voiceActiveRef.current = false
      }
      titleVoice.startListening(title)
    }
  }

  const handleManualContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (voiceActiveRef.current && contentVoice.isListening) return
    setContent(e.target.value.slice(0, MAX_LEN))
    setCaret(e.target.selectionStart ?? e.target.value.length)
  }

  // ── "/말씀" 넣기 — `/창 1:1` 을 치면 아래에 구절 미리보기, Enter·탭으로 본문에 넣는다 ──
  const [caret, setCaret] = useState(0)
  const [slashDismissedAt, setSlashDismissedAt] = useState<number | null>(null)
  const slashMatch = useMemo(() => {
    if (contentVoice.isListening) return null
    const m = findSlashMatch(content, caret)
    return m && m.start !== slashDismissedAt ? m : null
  }, [content, caret, slashDismissedAt, contentVoice.isListening])
  const slash = useVerseSlash(slashMatch?.query ?? null)

  const syncCaret = (e: React.SyntheticEvent<HTMLTextAreaElement>) =>
    setCaret(e.currentTarget.selectionStart ?? 0)

  /** 본문을 바꾼 뒤 커서를 그 자리에 다시 놓는다 */
  const placeCaret = (pos: number) => {
    setCaret(pos)
    requestAnimationFrame(() => {
      const el = textareaRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(pos, pos)
    })
  }

  const insertSlashVerse = () => {
    if (!slashMatch || slash?.kind !== 'ready') return
    const head = content.slice(0, slashMatch.start)
    const tail = content.slice(caret)
    const piece = tail.startsWith(' ') || tail.startsWith('\n') ? slash.insert : `${slash.insert} `
    if (head.length + piece.length + tail.length > MAX_LEN) {
      showToast(ko ? '글자 수가 넘쳐서 말씀을 넣지 못했어요' : 'Too long to insert this verse', 'error')
      return
    }
    setContent(head + piece + tail)
    placeCaret(head.length + piece.length)
  }

  const handleContentKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return
    // PC: ⌘/Ctrl+Enter 로 다음 걸음 — 마우스로 버튼까지 내려가지 않아도 된다
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      onNext()
      return
    }
    if (!slashMatch) return
    if (e.key === 'Escape') {
      // 모달 닫기(Esc)보다 말씀 찾기 닫기가 먼저
      e.preventDefault()
      e.stopPropagation()
      setSlashDismissedAt(slashMatch.start)
    } else if (e.key === 'Enter' && !e.shiftKey && slash?.kind === 'ready') {
      e.preventDefault()
      insertSlashVerse()
    }
  }

  // 도구줄 "말씀 넣기" — 커서 자리에 '/' 를 넣어 같은 흐름을 연다(한글 자판에서 '/' 찾기 번거로움)
  const startVerseSlash = () => {
    const el = textareaRef.current
    const at = el ? el.selectionStart ?? content.length : content.length
    const before = content.slice(0, at)
    const lead = before && !/\s$/.test(before) ? ' ' : ''
    const piece = `${lead}/`
    if (content.length + piece.length > MAX_LEN) return
    setContent(before + piece + content.slice(at))
    setSlashDismissedAt(null)
    placeCaret(at + piece.length)
  }

  const handleManualTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (titleVoice.isListening) return
    setTitle(e.target.value.slice(0, TITLE_MAX))
  }

  const openTitle = () => {
    setShowTitle(true)
    requestAnimationFrame(() => titleRef.current?.focus())
  }

  const handleRemoveTitle = () => {
    if (titleVoice.isListening) titleVoice.stopListening()
    setTitle('')
    setShowTitle(false)
  }

  // 쓰다 만 기도에 제목이 있었으면 제목 칸도 함께 펼친다 — 안 보이는 제목이 그대로 올라가지 않게
  const continueDraft = () => {
    if (pendingDraft?.title) setShowTitle(true)
    restoreDraft()
  }

  const rollTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(rollTimer.current), [])
  const rollSeeds = () => {
    setSeeds(pickSeeds(SEEDS[ko ? 'ko' : 'en']))
    setRolling(true)
    window.clearTimeout(rollTimer.current)
    rollTimer.current = window.setTimeout(() => setRolling(false), 500)
  }

  const applySeed = (seed: string) => {
    const base = content.trim() ? `${content.trimEnd()} ${seed}` : seed
    setContent(base.slice(0, MAX_LEN))
    textareaRef.current?.focus()
  }

  const nearLimit = MAX_LEN - content.length <= 50

  return (
    <section className="pc2-step pc2-step--back flex-1 flex flex-col px-5 lg:px-14 pt-2 lg:pt-3">
      <h2 className="pc-jua text-[24px] lg:text-[34px] leading-tight text-ink-strong">
        {ko ? '어떤 기도가 필요하세요?' : 'What would you like prayer for?'}
      </h2>
      <p className="mt-1 lg:mt-2 text-[13.5px] lg:text-[17px] leading-snug text-ink-muted">{subtitle}</p>

      {/* 쓰다 만 기도 — 이어 쓸지 묻는다. 새로 쓰기 시작하면 조용히 내려간다 */}
      {pendingDraft && (
        <div
          className="thanks-swap mt-3 lg:mt-5 flex items-center gap-2 lg:gap-3 rounded-xl px-3 py-2 lg:px-4 lg:py-3 border border-dashed"
          style={{ borderColor: 'color-mix(in srgb, var(--brand) 45%, transparent)', background: 'color-mix(in srgb, var(--brand) 6%, var(--surface-inset))' }}
        >
          <div className="min-w-0 flex-1">
            <p className="text-[12px] lg:text-[15px] font-bold text-brand">
              {ko ? '쓰다 만 기도가 있어요' : 'You left a prayer unfinished'}
            </p>
            <p className="truncate text-[12px] lg:text-[14.5px] text-ink-muted">
              {pendingDraft.content.replace(/\s+/g, ' ').trim()}
            </p>
          </div>
          <button
            type="button"
            onClick={continueDraft}
            className="shrink-0 px-3 py-1.5 lg:px-4 lg:py-2 rounded-full bg-brand text-[var(--on-brand)] text-[12px] lg:text-[15px] font-bold active:scale-95 transition-transform"
          >
            {ko ? '이어 쓰기' : 'Continue'}
          </button>
          <button
            type="button"
            onClick={discardDraft}
            aria-label={ko ? '초안 지우기' : 'Discard draft'}
            className="shrink-0 w-7 h-7 lg:w-9 lg:h-9 flex items-center justify-center rounded-full text-ink-muted hover:text-brand hover:bg-[var(--brand-soft)] transition-colors"
          >
            <span className="material-icons-outlined text-[16px] lg:text-[20px]">close</span>
          </button>
        </div>
      )}

      {/* 제목은 선택 — 기본은 숨기고 글자 버튼으로 필요할 때만 펼친다 */}
      {showTitle ? (
        <div className="mt-4 lg:mt-6 flex items-center gap-1.5 pb-2 lg:pb-3 border-b border-[var(--card-border)]">
          <input
            type="text"
            value={title}
            onChange={handleManualTitleChange}
            placeholder={t('prayerComposerTitlePlaceholder')}
            maxLength={TITLE_MAX}
            ref={titleRef}
            className={`flex-1 min-w-0 bg-transparent outline-none text-[17px] lg:text-[22px] font-bold tracking-[-0.015em] text-ink-strong placeholder:text-[15px] lg:placeholder:text-[19px] placeholder:font-normal placeholder:text-ink-muted ${
              titleVoice.isListening ? 'animate-pulse' : ''
            }`}
          />
          {titleVoice.isSupported && (
            <button
              type="button"
              onClick={toggleTitleVoice}
              className={`shrink-0 px-3 py-1.5 rounded-full text-[12.5px] lg:text-[15px] font-semibold transition-colors ${
                titleVoice.isListening
                  ? 'text-red-500 bg-red-500/10 animate-pulse'
                  : 'text-ink-muted hover:text-brand hover:bg-[var(--brand-soft)]'
              }`}
            >
              {titleVoice.isListening ? (ko ? '그만 듣기' : 'Stop') : (ko ? '말로' : 'Speak')}
            </button>
          )}
          <button
            type="button"
            onClick={handleRemoveTitle}
            aria-label={t('prayerComposerRemoveTitle')}
            className="shrink-0 w-8 h-8 lg:w-10 lg:h-10 flex items-center justify-center rounded-full text-ink-muted hover:text-brand hover:bg-[var(--brand-soft)] transition-colors"
          >
            <span className="material-icons-outlined text-[17px] lg:text-[21px]">close</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={openTitle}
          className="self-start mt-3 lg:mt-5 -ml-2 px-2 py-1 lg:px-3 lg:py-1.5 rounded-full text-[13px] lg:text-[16px] font-semibold text-ink-muted hover:text-brand hover:bg-[var(--brand-soft)] transition-colors"
        >
          + {t('prayerComposerAddTitle')} {t('prayerComposerTitleOptional')}
        </button>
      )}

      <textarea
        ref={textareaRef}
        value={content}
        onChange={handleManualContentChange}
        onKeyDown={handleContentKeyDown}
        onSelect={syncCaret}
        onClick={syncCaret}
        rows={6}
        maxLength={MAX_LEN}
        placeholder={placeholder}
        className={`mt-2 lg:mt-3 w-full flex-1 min-h-[150px] lg:min-h-[240px] bg-transparent resize-none outline-none text-[16.5px] lg:text-[22px] leading-[1.7] lg:leading-[1.75] text-ink-strong placeholder:text-[15px] lg:placeholder:text-[19px] placeholder:text-ink-muted ${
          contentVoice.isListening ? 'animate-pulse' : ''
        }`}
      />

      {slash && (
        <VerseSlashPanel
          state={slash}
          ko={ko}
          onInsert={insertSlashVerse}
          onDismiss={() => slashMatch && setSlashDismissedAt(slashMatch.start)}
        />
      )}

      {/* 첫 문장이 막막할 때 — 비어 있을 때만 조용히 */}
      {!content.trim() && (
        <div className="flex flex-wrap items-center gap-1.5 lg:gap-2 pb-3">
          {seeds.map((seed) => (
            <button
              key={seed}
              type="button"
              onClick={() => applySeed(seed)}
              className="px-3 py-1.5 lg:px-4 lg:py-2 rounded-full bg-[var(--surface-inset)] text-[13px] lg:text-[16px] text-ink-body hover:text-brand active:scale-95 transition-all"
            >
              {seed.trim().replace(/[.]$/, '')}…
            </button>
          ))}
          <button
            type="button"
            onClick={rollSeeds}
            className={`px-2 py-1.5 text-[12.5px] lg:text-[15px] font-semibold text-ink-muted hover:text-brand transition-colors ${rolling ? 'thanks-swap' : ''}`}
          >
            {ko ? '다른 문장' : 'Shuffle'}
          </button>
        </div>
      )}

      {/* 도구 — 글자 버튼만 */}
      <div className="flex items-center gap-1.5 lg:gap-2 py-3 lg:py-4 border-t border-[var(--card-border)]">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={startVerseSlash}
          title={ko ? '본문에 / 를 치고 창 1:1 처럼 적어도 돼요' : 'Or type / then a reference like 창 1:1'}
          className="px-3.5 py-2 lg:px-5 lg:py-2.5 rounded-xl bg-[var(--surface-inset)] text-[13px] lg:text-[16px] font-semibold text-ink-body hover:text-brand transition-colors"
        >
          {ko ? '말씀 넣기' : 'Add verse'}
        </button>
        {contentVoice.isSupported && (
          <button
            type="button"
            onClick={toggleVoice}
            className={`px-3.5 py-2 lg:px-5 lg:py-2.5 rounded-xl text-[13px] lg:text-[16px] font-semibold transition-colors ${
              contentVoice.isListening
                ? 'text-red-500 bg-red-500/10 animate-pulse'
                : 'bg-[var(--surface-inset)] text-ink-body hover:text-brand'
            }`}
          >
            {contentVoice.isListening ? (ko ? '듣고 있어요…' : 'Listening…') : (ko ? '말로 하기' : 'Speak')}
          </button>
        )}
        <span className="ml-auto flex items-center gap-2 text-[12px] lg:text-[15px] tabular-nums">
          {/* 최소 글자 수는 버튼을 눌러 알게 하지 않고 미리 알려 준다 */}
          {charsToGo > 0 && (
            <span key={charsToGo} className="thanks-swap font-semibold text-brand">
              {ko ? `${charsToGo}자만 더 적어주세요` : `${charsToGo} more to go`}
            </span>
          )}
          <span className="font-semibold" style={{ color: nearLimit ? 'var(--amber)' : 'var(--text-muted)' }}>
            {content.length}/{MAX_LEN}
          </span>
        </span>
      </div>
    </section>
  )
}
