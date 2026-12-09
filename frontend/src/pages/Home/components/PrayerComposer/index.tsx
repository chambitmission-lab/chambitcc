import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import BibleVersesModal from '../BibleVersesModal'
import { usePrayerComposer } from './usePrayerComposer'
import { useLanguage } from '../../../../contexts/LanguageContext'
import { useMyGroups } from '../../../../hooks/useGroups'
import { useSpeechRecognition } from '../../../../hooks/useSpeechRecognition'
import { showToast } from '../../../../utils/toast'
import type { PrayerEmotion } from '../../../../types/prayer'
import type { PrayerComposerProps } from './types'
import { ClosetIcon, LockIcon } from './composerIcons'
import { VerseSlashPanel } from './VerseSlashPanel'
import { findSlashMatch, useVerseSlash } from './verseSlash'
import {
  PASTOR_AUDIENCE,
  PRIVATE_AUDIENCE,
  PUBLIC_AUDIENCE,
  audienceGroupId,
  groupAudience,
  isSecretAudience,
} from './prayerAudience'
import '../ThanksThread/thanks.css'
import './composer.css'
import { SheetGrabber } from '../../../../components/common/SheetGrabber'
import { pickRandom } from '../../../../utils/random'
import { ensureFontFamily } from '../../../../utils/deferredFonts'

// 질문·선택지 서체(주아) — 이 시트 청크가 로드될 때 붙인다(첫 화면엔 영향 없음)
ensureFontFamily('jua')

const MAX_LEN = 1000
const TITLE_MAX = 100

/* 헤더 부제 — 열 때마다 바뀌는 한 줄. "이런 것도 기도해도 되나?"를 미리 풀어준다 */
const SUBTITLES = {
  ko: [
    '혼자 들고 있지 않아도 괜찮아요',
    '짧아도 괜찮아요. 하나님은 다 아세요',
    '적는 순간, 이미 기도가 시작돼요',
    '어떤 마음이든 그대로 꺼내놓아도 돼요',
    '무거운 건 여기 내려놓고 가세요',
  ],
  en: [
    'You don’t have to carry it alone',
    'Short is fine — God knows the rest',
    'The moment you write, prayer has begun',
    'Bring your heart just as it is',
    'Set the heavy things down here',
  ],
}

/* 예시 문장 — "아, 이 정도로 써도 되네" 하게 만드는 것들 */
const PLACEHOLDERS = {
  ko: [
    '예: 이번 주 면접이 있어요. 담대한 마음을 주시길…',
    '예: 아버지 수술이 잘 되도록 함께 기도해주세요',
    '예: 요즘 마음이 자꾸 조급해져요. 평안을 구합니다',
    '예: 아이가 새 학교에 잘 적응하게 해주세요',
    '예: 말로 다 못 해도 괜찮아요. 지금 마음 그대로면 돼요',
    '예: 무엇을 구해야 할지 모르겠어요. 그래도 함께해주세요',
  ],
  en: [
    'e.g., I have an interview this week. Praying for courage…',
    'e.g., Please pray for my father’s surgery to go well',
    'e.g., My heart keeps rushing lately. I’m asking for peace',
    'e.g., Help my child settle into the new school',
    'e.g., Words don’t have to be perfect — just as you are',
    'e.g., I don’t know what to ask. Please pray with me anyway',
  ],
}

/* 기도 씨앗 — 첫 문장이 안 떠오를 때 눌러서 시작하는 문장 머리 */
const SEEDS = {
  ko: [
    '하나님, 요즘 ',
    '솔직히 말하면 ',
    '함께 기도해주세요. ',
    '감사하게도 ',
    '두렵지만 ',
    '가족을 위해 ',
    '지혜가 필요해요. ',
    '이 마음을 맡깁니다. ',
    '건강을 위해 ',
  ],
  en: [
    'God, lately ',
    'Honestly, ',
    'Please pray with me. ',
    'Gratefully, ',
    'I’m afraid, but ',
    'For my family, ',
    'I need wisdom. ',
    'I leave this with You. ',
    'For health, ',
  ],
}

/* 마음 타일 — 주간 기도 스토리용 감정 태그에 색과 한 줄 힌트를 입힌다 */
/* 감정 마크는 EmotionGlyph(Phosphor duotone) 로 그린다 — 회색조 얼굴 이모지가
   기도 화면 톤과 겉돌아 아이콘으로 교체(감사 화면과 같은 문법).
   emoji 는 아이콘 매핑이 없을 때의 fallback + 올리기 순간의 축포 입자에만 쓴다. */
const EMOTIONS: Array<{
  key: PrayerEmotion
  emoji: string
  label: string
  labelEn: string
  hue: string
  hint: string
  hintEn: string
}> = [
  { key: 'anxious', emoji: '😟', label: '불안', labelEn: 'Anxious', hue: '#a06ff0', hint: '마음이 자꾸 두근거릴 때', hintEn: 'When your heart won’t settle' },
  { key: 'tired', emoji: '😮‍💨', label: '지침', labelEn: 'Weary', hue: '#7d8fa5', hint: '기댈 곳이 필요한 하루', hintEn: 'A day that needs a place to lean' },
  { key: 'sad', emoji: '😢', label: '슬픔', labelEn: 'Sad', hue: '#4593fc', hint: '눈물이 나도 괜찮아요', hintEn: 'Tears are welcome here' },
  { key: 'lonely', emoji: '🥺', label: '외로움', labelEn: 'Lonely', hue: '#8f7ff2', hint: '혼자라고 느껴지는 요즘', hintEn: 'When it feels like just you' },
  { key: 'angry', emoji: '😠', label: '분노', labelEn: 'Angry', hue: '#ef6f5e', hint: '삭이기 힘든 마음 그대로', hintEn: 'Bring it just as it burns' },
  { key: 'confused', emoji: '😵‍💫', label: '혼란', labelEn: 'Lost', hue: '#2fa8a0', hint: '길이 잘 안 보일 때', hintEn: 'When the road is hard to see' },
  { key: 'hopeful', emoji: '🌱', label: '소망', labelEn: 'Hopeful', hue: '#35b183', hint: '작은 빛을 붙들고 싶을 때', hintEn: 'Holding on to a small light' },
  { key: 'grateful', emoji: '🙏', label: '감사', labelEn: 'Grateful', hue: '#f2a13c', hint: '감사가 스며든 기도', hintEn: 'A prayer soaked in thanks' },
]

const BURST_EMOJIS = ['🕊️', '✨', '💛', '🌱', '💗', '☁️', '🌟']

const pickSeeds = (pool: string[], count = 3): string[] => {
  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count)
}

interface BurstPiece {
  emoji: string
  style: CSSProperties
}

const makeBurst = (accent: string): BurstPiece[] =>
  Array.from({ length: 14 }, (_, i) => {
    const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.4
    const distance = 90 + Math.random() * 110
    return {
      emoji: i % 3 === 0 ? accent : (pickRandom(BURST_EMOJIS) ?? accent),
      style: {
        '--bx': `${Math.cos(angle) * distance}px`,
        '--by': `${Math.sin(angle) * distance - 40}px`,
        '--bs': `${0.9 + Math.random() * 0.8}`,
        '--br': `${Math.round((Math.random() - 0.5) * 120)}deg`,
        animationDelay: `${i * 18}ms`,
      } as CSSProperties,
    }
  })

const PrayerComposer = ({ onClose, onSuccess, sort = 'popular', groupId, filter, isAnswered, initialContent }: PrayerComposerProps) => {
  const { t, language } = useLanguage()
  const ko = language === 'ko'
  const {
    title,
    content,
    isAnonymous,
    audience,
    emotion,
    error,
    recommendedVerses,
    showVersesModal,
    celebrating,
    createdPrayerId,
    isCreating,
    isLoggedIn,
    displayName,
    avatarUrl,
    charsToGo,
    pendingDraft,
    restoreDraft,
    discardDraft,
    setTitle,
    setContent,
    setIsAnonymous,
    setAudience,
    setEmotion,
    handleSubmit,
    handleVersesModalClose,
  } = usePrayerComposer({ onClose, onSuccess, sort, groupId, filter, isAnswered, initialContent })

  const { data: groupsData } = useMyGroups()
  const groups = groupsData?.data.items || []

  // 공개 범위에서 화면이 묻는 것들 — 판정은 여기 한 곳에서만 한다
  const sharedWithPastor = audience.kind === 'pastor'
  // 정말 나만 보는 기도 — '목사님과 함께'는 비밀이면서도 읽는 사람(목사님)이 있다
  const onlyMe = audience.kind === 'private'
  // 성도에게는 없는 글(나만 보기·목사님과 함께)
  const secret = isSecretAudience(audience)
  const selectedGroupId = audienceGroupId(audience)

  // 두 걸음 — 1) 쓰기  2) 미리보며 누구와·이름·마음 고르기
  const [step, setStep] = useState<1 | 2>(1)

  const [showTitle, setShowTitle] = useState(false)
  const [seeds, setSeeds] = useState(() => pickSeeds(SEEDS[ko ? 'ko' : 'en']))
  const [rolling, setRolling] = useState(false)
  const [burst, setBurst] = useState<BurstPiece[] | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const voiceActiveRef = useRef(false)

  // 열릴 때 한 번만 뽑는다 — 타이핑 중에 문구가 바뀌면 정신없다
  const subtitle = useMemo(() => pickRandom(SUBTITLES[ko ? 'ko' : 'en']), [ko])
  const placeholder = useMemo(() => pickRandom(PLACEHOLDERS[ko ? 'ko' : 'en']), [ko])

  const meta = emotion ? EMOTIONS.find((e) => e.key === emotion) ?? null : null
  const accent = meta?.hue ?? 'var(--brand)'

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

  const insertSlashVerse = () => {
    if (!slashMatch || slash?.kind !== 'ready') return
    const head = content.slice(0, slashMatch.start)
    const tail = content.slice(caret)
    const piece = tail.startsWith(' ') || tail.startsWith('\n') ? slash.insert : `${slash.insert} `
    if (head.length + piece.length + tail.length > MAX_LEN) {
      showToast(ko ? '글자 수가 넘쳐서 말씀을 넣지 못했어요' : 'Too long to insert this verse', 'error')
      return
    }
    const next = head + piece + tail
    const pos = head.length + piece.length
    setContent(next)
    setCaret(pos)
    requestAnimationFrame(() => {
      const el = textareaRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(pos, pos)
    })
  }

  const handleContentKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return
    // PC: ⌘/Ctrl+Enter 로 다음 걸음 — 마우스로 버튼까지 내려가지 않아도 된다
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      goNext()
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
    const pos = at + piece.length
    setContent(before + piece + content.slice(at))
    setCaret(pos)
    setSlashDismissedAt(null)
    requestAnimationFrame(() => {
      const node = textareaRef.current
      if (!node) return
      node.focus()
      node.setSelectionRange(pos, pos)
    })
  }

  const handleManualTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (titleVoice.isListening) return
    setTitle(e.target.value.slice(0, TITLE_MAX))
  }

  // 등록 성공 → 폭죽 + 토스트 (닫기는 훅이 780ms 뒤에 처리)
  useEffect(() => {
    if (!celebrating) return
    if (contentVoice.isListening) contentVoice.stopListening()
    if (titleVoice.isListening) titleVoice.stopListening()
    // 감사(🙏)는 기도 이모지라 폭죽엔 쓰지 않는다 — 비둘기로 대신
    setBurst(makeBurst(meta?.emoji && meta.emoji !== '🙏' ? meta.emoji : '🕊️'))
    showToast(
      secret
        ? t('privatePrayerSaved')
        : ko ? '기도제목을 나눴어요' : 'Your prayer is shared',
      'success',
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrating])

  const rollSeeds = () => {
    setSeeds(pickSeeds(SEEDS[ko ? 'ko' : 'en']))
    setRolling(true)
    window.setTimeout(() => setRolling(false), 500)
  }

  const applySeed = (seed: string) => {
    const base = content.trim() ? `${content.trimEnd()} ${seed}` : seed
    setContent(base.slice(0, MAX_LEN))
    textareaRef.current?.focus()
  }

  const handleRemoveTitle = () => {
    if (titleVoice.isListening) titleVoice.stopListening()
    setTitle('')
    setShowTitle(false)
  }

  const nearLimit = MAX_LEN - content.length <= 50
  const canNext = content.trim().length > 0 && charsToGo === 0
  const canSubmit = canNext && !isCreating && !celebrating

  const goNext = () => {
    if (!canNext) return
    if (contentVoice.isListening) {
      contentVoice.stopListening()
      voiceActiveRef.current = false
    }
    if (titleVoice.isListening) titleVoice.stopListening()
    setStep(2)
  }
  const goBack = () => {
    setStep(1)
    requestAnimationFrame(() => textareaRef.current?.focus({ preventScroll: true }))
  }

  // 누구와 — 하나만 고른다. 설명은 고른 줄 아래에만 보인다
  const audienceOptions = [
    {
      key: 'public',
      label: ko ? '교회 전체' : 'Whole church',
      sub: ko ? '참빛 성도 누구나 함께 기도해요' : 'Anyone at Chambit can pray with you',
      active: audience.kind === 'public',
      pick: () => setAudience(PUBLIC_AUDIENCE),
    },
    ...groups.map((group) => ({
      key: `group-${group.id}`,
      label: group.name,
      sub: ko ? '이 모임 식구들만 봐요' : 'Only this group can see it',
      active: selectedGroupId === group.id,
      pick: () => setAudience(groupAudience(group.id)),
    })),
    {
      key: 'pastor',
      label: t('prayerVisibilityPastor'),
      sub: ko ? '목사님만 읽고 기도해 주세요' : 'Only the pastor reads and prays',
      active: sharedWithPastor,
      pick: () => setAudience(PASTOR_AUDIENCE),
    },
    {
      key: 'private',
      label: t('prayerVisibilityPrivate'),
      sub: ko ? '하나님과 나만 아는 기도예요' : 'Just between you and God',
      active: onlyMe,
      pick: () => setAudience(PRIVATE_AUDIENCE),
    },
  ]
  const selectedAudience = audienceOptions.find((o) => o.active)

  const anonymousName = t('anonymousDisplayName')
  const previewName = isAnonymous ? anonymousName : displayName

  // PC에선 열리자마자 작성 칸에 커서를 둔다(모바일은 키보드가 화면을 가리므로 그대로)
  useEffect(() => {
    if (!window.matchMedia('(min-width: 1024px)').matches) return
    textareaRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <>
      {/* 성경 구절 모달 */}
      {showVersesModal && recommendedVerses && (
        <BibleVersesModal
          verses={recommendedVerses}
          authorName={displayName}
          prayerId={createdPrayerId ?? undefined}
          onClose={handleVersesModalClose}
        />
      )}

      {/* 작성 중 실수로 닫히지 않도록 배경 클릭으로는 닫지 않는다(X·다음에·뒤로가기만) */}
      {/* 두 걸음 — 1) 기도 쓰기만  2) "이렇게 올라가요" 미리보기를 보며 누구와·이름·마음을 고른다.
          선택지는 아이콘 없이 글씨가 주인공(고른 것만 크고 진하게). 질문·선택지는 둥근 '주아' 서체 */}
      <div className="thanks-backdrop fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] sm:p-4 lg:p-6 overflow-hidden">
        <div
          className="thanks-sheet relative w-full sm:max-w-[460px] lg:max-w-[1180px] lg:w-[calc(92vw/var(--az,1))] max-h-[calc(var(--vvh,100dvh)*0.92)] lg:max-h-none lg:h-[calc(min(88dvh,880px)/var(--az,1))] flex flex-col overflow-y-auto overflow-x-hidden rounded-t-[28px] sm:rounded-[24px] lg:rounded-[28px] border border-[var(--card-border)] bg-[var(--surface-container)] shadow-[0_-18px_50px_rgba(0,0,0,0.30)] sm:shadow-[var(--card-shadow)]"
          role="dialog"
          aria-modal="true"
          aria-label={ko ? '기도제목 나누기' : 'Share a prayer request'}
        >
          {/* 손잡이 — 시트라는 걸 알려주는 표시 */}
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
            <SheetGrabber onClose={onClose} className="w-10 h-1 rounded-full"
              style={{ background: 'var(--text-muted)', opacity: 0.35 }} />
          </div>

          {/* 머리 — 뒤로 · 걸음 표시 · 닫기 */}
          <div className="px-3 lg:px-5 pt-1 lg:pt-4 grid grid-cols-[44px_1fr_44px] lg:grid-cols-[52px_1fr_52px] items-center shrink-0">
            {step === 2 ? (
              <button
                type="button"
                onClick={goBack}
                aria-label={ko ? '기도 다시 고치기' : 'Back to writing'}
                className="w-11 h-11 lg:w-[52px] lg:h-[52px] flex items-center justify-center rounded-full text-ink-muted hover:text-brand hover:bg-[var(--brand-soft)] transition-colors"
              >
                <span className="material-icons-outlined text-[24px] lg:text-[30px]">chevron_left</span>
              </button>
            ) : (
              <span />
            )}
            <div className="flex justify-center gap-1.5" aria-hidden="true">
              <i className="pc2-dot on" />
              <i className={`pc2-dot${step === 2 ? ' on' : ''}`} />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={ko ? '닫기' : 'Close'}
              className="w-11 h-11 lg:w-[52px] lg:h-[52px] flex items-center justify-center rounded-full text-ink-muted hover:text-brand hover:bg-[var(--brand-soft)] transition-colors"
            >
              <span className="material-icons-outlined text-[22px] lg:text-[30px]">close</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
            {step === 1 ? (
              /* ───── 1단계: 쓰기만 ───── */
              <section key="write" className="pc2-step pc2-step--back flex-1 flex flex-col px-5 lg:px-14 pt-2 lg:pt-3">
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
                      onClick={restoreDraft}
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
                      autoFocus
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
                    onClick={() => setShowTitle(true)}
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
            ) : (
              /* ───── 2단계: 미리보며 고르기 ───── */
              <section key="share" className="pc2-step flex-1 px-5 lg:px-14 pt-2 lg:pt-3 lg:grid lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-12">
                {/* 미리보기 */}
                <div className="min-w-0">
                  <p className="pc-jua text-[14px] lg:text-[16px] text-ink-muted mb-2 lg:mb-3">
                    {ko ? '이렇게 올라가요' : 'How it will look'}
                  </p>
                  <article
                    className="rounded-[20px] lg:rounded-[22px] border p-4 lg:p-6 bg-[var(--surface)] shadow-[0_10px_30px_-16px_rgba(25,23,34,0.35)] transition-colors"
                    style={{ borderColor: meta ? `color-mix(in srgb, ${accent} 35%, var(--card-border))` : 'var(--card-border)' }}
                  >
                    <div className="flex items-center gap-3">
                      {onlyMe || isAnonymous || !avatarUrl ? (
                        <span
                          className="shrink-0 w-10 h-10 lg:w-12 lg:h-12 rounded-full flex items-center justify-center text-[16px] lg:text-[19px] font-bold"
                          style={{
                            background: onlyMe ? 'var(--brand-soft-strong)' : isAnonymous ? 'var(--surface-container-high)' : 'var(--brand)',
                            color: onlyMe ? 'var(--brand)' : isAnonymous ? 'var(--text-muted)' : 'var(--on-brand)',
                          }}
                        >
                          {onlyMe ? <LockIcon size={18} /> : isAnonymous ? <ClosetIcon size={18} /> : previewName.charAt(0).toUpperCase()}
                        </span>
                      ) : (
                        <img src={avatarUrl} alt="" className="shrink-0 w-10 h-10 lg:w-12 lg:h-12 rounded-full object-cover" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p key={onlyMe ? 'me' : previewName} className="thanks-swap pc-jua truncate text-[16px] lg:text-[19px] text-ink-strong">
                          {onlyMe ? t('privatePrayerPreviewName') : previewName}
                        </p>
                        <p className="text-[12px] lg:text-[14px] text-ink-muted">
                          {ko ? '방금' : 'just now'} · {selectedAudience?.label}
                        </p>
                      </div>
                      {meta && (
                        <span
                          key={meta.key}
                          className="thanks-swap pc-jua shrink-0 px-2.5 py-1 rounded-full text-[13px] lg:text-[15px]"
                          style={{ color: accent, background: `color-mix(in srgb, ${accent} 12%, transparent)` }}
                        >
                          {ko ? meta.label : meta.labelEn}
                        </span>
                      )}
                    </div>
                    {title.trim() && (
                      <p className="mt-3 lg:mt-4 text-[15.5px] lg:text-[19px] font-bold leading-snug text-ink-strong break-words line-clamp-1">{title}</p>
                    )}
                    <p className={`${title.trim() ? 'mt-1' : 'mt-3 lg:mt-4'} text-[15px] lg:text-[17.5px] leading-[1.7] text-ink-body break-keep break-words whitespace-pre-wrap line-clamp-4 lg:line-clamp-6`}>
                      {content}
                    </p>
                  </article>
                  <p
                    key={`${audience.kind}-${selectedGroupId ?? ''}-${isAnonymous}`}
                    className="thanks-swap mt-3 lg:mt-4 text-[13px] lg:text-[15.5px] leading-snug"
                    style={{ color: secret ? 'var(--brand)' : 'var(--text-muted)' }}
                  >
                    {sharedWithPastor
                      ? isAnonymous
                        ? t('pastorPrayerNoticeAnonymous')
                        : t('pastorPrayerNoticeRealName')
                      : onlyMe
                        ? t('privatePrayerNotice')
                        : selectedGroupId
                          ? ko
                            ? '이 모임 식구들에게만 보여요'
                            : 'Visible to this group only'
                          : isAnonymous
                            ? t('anonymousNotice')
                            : ko
                              ? '참빛 성도 누구나 보고 함께 기도해요'
                              : 'Everyone at Chambit can see it and pray'}
                  </p>
                </div>

                {/* 고르기 */}
                <div className="min-w-0 pt-6 lg:pt-0 pb-2">
                  <p className="pc-jua text-[14px] lg:text-[16px] text-ink-muted">{t('prayerVisibilityLabel')}</p>
                  <div className="mt-1 lg:mt-2 flex flex-col" role="radiogroup" aria-label={t('prayerVisibilityLabel')}>
                    {audienceOptions.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        role="radio"
                        aria-checked={opt.active}
                        onClick={opt.pick}
                        className={`pc2-aud${opt.active ? ' on' : ''}`}
                      >
                        <b className="pc-jua">{opt.label}</b>
                        <small className="pc-jua">{opt.sub}</small>
                      </button>
                    ))}
                  </div>

                  {/* 이름 숨기기 — 남에게 보이는 기도일 때만(목사님께도 가릴 수 있다). 지금 상태를 글로 함께 보여 준다 */}
                  {isLoggedIn && !onlyMe ? (
                    <label className="pc2-anon">
                      <span className="min-w-0 flex-1">
                        <b className="pc-jua">{ko ? '이름 숨기기' : 'Hide my name'}</b>
                        <small key={String(isAnonymous)} className="thanks-swap pc-jua">
                          {isAnonymous
                            ? sharedWithPastor
                              ? ko ? '목사님께도 이름이 가려져요' : 'Hidden even from the pastor'
                              : ko ? "지금은 '골방 기도자'로 올라가요" : `Posting as "${anonymousName}"`
                            : sharedWithPastor
                              ? ko ? '목사님께는 내 이름이 보여요' : 'The pastor will see your name'
                              : ko ? '지금은 내 이름이 보여요' : 'Your name is shown'}
                        </small>
                      </span>
                      <em className={`pc-jua${isAnonymous ? ' on' : ''}`}>
                        {isAnonymous ? (ko ? '숨김' : 'Hidden') : (ko ? '보임' : 'Shown')}
                      </em>
                      <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
                      <i className="pc2-switch" aria-hidden="true" />
                    </label>
                  ) : onlyMe ? (
                    <p className="pc2-skip pc-jua">
                      {ko ? '나만 보는 기도라 이름은 따로 정하지 않아도 돼요' : 'Only you can see this, so no name needed'}
                    </p>
                  ) : null}

                  {/* 지금 마음 — 낱말 한 줄. 고르면 그 마음 색 글씨로 */}
                  <div className="mt-5 lg:mt-7 flex items-baseline justify-between">
                    <p className="pc-jua text-[14px] lg:text-[16px] text-ink-muted">{ko ? '지금 마음' : 'Your heart now'}</p>
                    <p className="text-[12px] lg:text-[14px] text-ink-muted">{ko ? '골라도 되고 안 골라도 돼요' : 'optional'}</p>
                  </div>
                  <div className="pc2-moods mt-2">
                    {EMOTIONS.map((item, i) => {
                      const active = emotion === item.key
                      return (
                        <span key={item.key}>
                          {i > 0 && <i aria-hidden="true">·</i>}
                          <button
                            type="button"
                            onClick={() => setEmotion(active ? null : item.key)}
                            aria-pressed={active}
                            className={`pc-jua${active ? ' on' : ''}`}
                            style={{ '--hue': item.hue } as CSSProperties}
                          >
                            {ko ? item.label : item.labelEn}
                          </button>
                        </span>
                      )
                    })}
                  </div>
                  <p
                    key={emotion ?? 'none'}
                    className="thanks-swap mt-2 text-[12.5px] lg:text-[15px] leading-snug"
                    style={{ color: meta ? accent : 'var(--text-muted)' }}
                  >
                    {meta
                      ? ko ? meta.hint : meta.hintEn
                      : ko ? '골라두면 주간 기도 스토리에 마음의 흐름이 담겨요' : 'Pick one — it shapes your weekly prayer story'}
                  </p>
                </div>
              </section>
            )}

            {/* 에러 */}
            {error && step === 2 && (
              <div className="px-5 lg:px-14 pt-3">
                <div className="p-3 lg:p-4 rounded-xl bg-red-500/10 border border-red-500/25">
                  <p className="text-[12.5px] lg:text-[16px] leading-snug text-red-500">{error}</p>
                </div>
              </div>
            )}

            {/* 액션 */}
            <div
              className="sticky bottom-0 mt-3 lg:mt-4 px-5 lg:px-14 pt-3 lg:pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:pb-7 flex gap-2 lg:gap-3 lg:justify-end"
              style={{ background: 'var(--surface-container)' }}
            >
              {step === 1 ? (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className="pc-jua px-5 py-3.5 lg:px-8 lg:py-4 rounded-2xl text-[16px] lg:text-[19px] text-ink-body border border-[var(--card-border)] hover:text-brand hover:border-brand transition-colors"
                  >
                    {ko ? '다음에' : 'Later'}
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    disabled={!canNext}
                    className="pc-jua flex-1 lg:flex-none lg:min-w-[260px] py-3.5 lg:py-4 rounded-2xl bg-brand text-[var(--on-brand)] text-[17px] lg:text-[20px] shadow-[0_8px_20px_var(--brand-glow)] hover:bg-brand-dim active:scale-[0.98] transition-all disabled:opacity-40 disabled:shadow-none disabled:active:scale-100"
                  >
                    {ko ? '다음' : 'Next'}
                  </button>
                </>
              ) : (
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="pc-jua flex-1 lg:flex-none lg:w-[460px] py-3.5 lg:py-4 rounded-2xl bg-brand text-[var(--on-brand)] text-[17px] lg:text-[20px] shadow-[0_8px_20px_var(--brand-glow)] hover:bg-brand-dim active:scale-[0.98] transition-all disabled:opacity-40 disabled:shadow-none disabled:active:scale-100"
                >
                  {sharedWithPastor
                    ? isCreating || celebrating
                      ? t('pastorPrayerSubmitting')
                      : t('pastorPrayerSubmit')
                    : onlyMe
                      ? isCreating || celebrating
                        ? t('privatePrayerSubmitting')
                        : t('privatePrayerSubmit')
                      : isCreating || celebrating
                        ? ko ? '나누는 중…' : 'Sharing…'
                        : ko ? '기도 나누기' : 'Share prayer'}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* 등록 성공 — 이모지 폭죽 */}
        {burst && (
          <div className="thanks-burst pointer-events-none fixed inset-0 z-[120] flex items-center justify-center">
            {burst.map((piece, i) => (
              <span
                key={i}
                className="thanks-burst-piece absolute text-[26px]"
                style={piece.style}
              >
                {piece.emoji}
              </span>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

export default PrayerComposer
