import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import BibleVersesModal from '../BibleVersesModal'
import { usePrayerComposer } from './usePrayerComposer'
import { useLanguage } from '../../../../contexts/LanguageContext'
import { useMyGroups } from '../../../../hooks/useGroups'
import { showToast } from '../../../../utils/toast'
import type { PrayerComposerProps } from './types'
import { EMOTIONS, PLACEHOLDERS, SUBTITLES } from './composerCopy'
import { WriteStep } from './WriteStep'
import { ShareStep, type AudienceOption } from './ShareStep'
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
import { IS_BETA } from '../../../../config/site.mjs'
import { SheetGrabber } from '../../../../components/common/SheetGrabber'
import { pickRandom } from '../../../../utils/random'
import { ensureFontFamily } from '../../../../utils/deferredFonts'

// 질문·선택지 서체(주아) — 이 시트 청크가 로드될 때 붙인다(첫 화면엔 영향 없음)
ensureFontFamily('jua')

const BURST_EMOJIS = ['🕊️', '✨', '💛', '🌱', '💗', '☁️', '🌟']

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
  // 2단계에서 돌아왔는가 — 돌아오면 작성 칸에 커서를 다시 둔다
  const [cameBack, setCameBack] = useState(false)
  const [burst, setBurst] = useState<BurstPiece[] | null>(null)

  // 열릴 때 한 번만 뽑는다 — 타이핑 중에 문구가 바뀌면 정신없다
  const subtitle = useMemo(() => pickRandom(SUBTITLES[ko ? 'ko' : 'en']), [ko])
  const placeholder = useMemo(() => pickRandom(PLACEHOLDERS[ko ? 'ko' : 'en']), [ko])
  // PC에선 열리자마자 작성 칸에 커서를 둔다(모바일은 키보드가 화면을 가리므로 그대로)
  const [desktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches)

  const meta = emotion ? EMOTIONS.find((e) => e.key === emotion) ?? null : null
  const accent = meta?.hue ?? 'var(--brand)'

  // 등록 성공 → 폭죽 + 토스트 (닫기는 훅이 780ms 뒤에 처리)
  useEffect(() => {
    if (!celebrating) return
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

  const canNext = content.trim().length > 0 && charsToGo === 0
  const canSubmit = canNext && !isCreating && !celebrating

  // 1단계가 내려가면 마이크도 함께 꺼진다(useSpeechRecognition 언마운트 정리)
  const goNext = () => {
    if (canNext) setStep(2)
  }
  const goBack = () => {
    setCameBack(true)
    setStep(1)
  }

  // 누구와 — 하나만 고른다. 설명은 고른 줄 아래에만 보인다
  const audienceOptions: AudienceOption[] = [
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
    // 베타엔 맡아 읽는 목사님이 없다 — 아무도 못 보는 기도가 되지 않게 고를 수 없게 한다
    ...(IS_BETA ? [] : [{
      key: 'pastor',
      label: t('prayerVisibilityPastor'),
      sub: ko ? '목사님만 읽고 기도해 주세요' : 'Only the pastor reads and prays',
      active: sharedWithPastor,
      pick: () => setAudience(PASTOR_AUDIENCE),
    }]),
    {
      key: 'private',
      label: t('prayerVisibilityPrivate'),
      sub: ko ? '하나님과 나만 아는 기도예요' : 'Just between you and God',
      active: onlyMe,
      pick: () => setAudience(PRIVATE_AUDIENCE),
    },
  ]
  const selectedAudience = audienceOptions.find((o) => o.active)

  // 고른 범위에 따라 달라지는 글 — 미리보기 아래 안내 한 줄 · 올리기 버튼(평소/올리는 중)
  const audienceCopy = sharedWithPastor
    ? {
        notice: isAnonymous ? t('pastorPrayerNoticeAnonymous') : t('pastorPrayerNoticeRealName'),
        submit: t('pastorPrayerSubmit'),
        submitting: t('pastorPrayerSubmitting'),
      }
    : onlyMe
      ? {
          notice: t('privatePrayerNotice'),
          submit: t('privatePrayerSubmit'),
          submitting: t('privatePrayerSubmitting'),
        }
      : {
          notice: selectedGroupId
            ? ko ? '이 모임 식구들에게만 보여요' : 'Visible to this group only'
            : isAnonymous
              ? t('anonymousNotice')
              : ko ? '참빛 성도 누구나 보고 함께 기도해요' : 'Everyone at Chambit can see it and pray',
          submit: ko ? '기도 나누기' : 'Share prayer',
          submitting: ko ? '나누는 중…' : 'Sharing…',
        }

  const anonymousName = t('anonymousDisplayName')
  const previewName = isAnonymous ? anonymousName : displayName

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
              <WriteStep
                title={title}
                content={content}
                setTitle={setTitle}
                setContent={setContent}
                charsToGo={charsToGo}
                pendingDraft={pendingDraft}
                restoreDraft={restoreDraft}
                discardDraft={discardDraft}
                subtitle={subtitle}
                placeholder={placeholder}
                focusOnMount={desktop || cameBack}
                onNext={goNext}
              />
            ) : (
              <ShareStep
                title={title}
                content={content}
                audienceOptions={audienceOptions}
                selectedKey={selectedAudience?.key}
                audienceLabel={selectedAudience?.label}
                notice={audienceCopy.notice}
                onlyMe={onlyMe}
                sharedWithPastor={sharedWithPastor}
                secret={secret}
                isAnonymous={isAnonymous}
                setIsAnonymous={setIsAnonymous}
                emotion={emotion}
                setEmotion={setEmotion}
                meta={meta}
                accent={accent}
                isLoggedIn={isLoggedIn}
                avatarUrl={avatarUrl}
                previewName={previewName}
                anonymousName={anonymousName}
              />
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
                  {isCreating || celebrating ? audienceCopy.submitting : audienceCopy.submit}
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
