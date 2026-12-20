// 종이 카드 대신 옮겨 적기 — 어르신들이 종이로 낸 카드를 교역자·관리자가 입력한다(새로 · 고치기)
import { useState } from 'react'
import type { PrayerCardCampaign, StaffPrayerCard } from '../../api/prayerCard'
import { useSaveProxyCard } from '../../hooks/usePrayerCard'
import { showToast } from '../../utils/toast'
import { useLanguage } from '../../contexts/LanguageContext'
import PrayerCardPaper from './PrayerCardPaper'
import { cardProblem, emptyCardContent } from './prayerCardUtils'
import PrayerCardSheet from './PrayerCardSheet'

const ProxyCardModal = ({
  campaign,
  card,
  badge,
  onClose,
}: {
  campaign: PrayerCardCampaign
  /** null 이면 새 카드 */
  card: StaffPrayerCard | null
  badge: string
  onClose: () => void
}) => {
  const [value, setValue] = useState(() => emptyCardContent(card))
  const save = useSaveProxyCard()
  const { t } = useLanguage()

  const submit = (another: boolean) => {
    const problem = cardProblem(value)
    if (problem) {
      showToast(t(problem), 'error')
      return
    }
    save.mutate(
      { campaignId: campaign.id, cardId: card?.id ?? null, data: value },
      {
        onSuccess: () => {
          showToast(card ? '카드를 고쳤어요' : `${value.name.trim()}님 카드를 등록했어요`, 'success')
          if (another) {
            // 같은 구역 카드를 이어서 — 교구·지구·구역은 남기고 나머지만 비운다
            setValue(emptyCardContent({ parish: value.parish, zone: value.zone, cell: value.cell }))
          } else onClose()
        },
        onError: (e) => showToast(e instanceof Error ? e.message : '저장하지 못했습니다', 'error'),
      },
    )
  }

  return (
    <PrayerCardSheet
      badge={badge}
      title={card ? '종이 카드 고치기' : '종이 카드 대신 등록'}
      onClose={onClose}
      footer={
        <>
          {!card && (
            <button
              type="button"
              disabled={save.isPending}
              onClick={() => submit(true)}
              className="px-4 py-3 rounded-xl border border-gray-200 dark:border-white/[0.1] text-[14px] font-semibold text-gray-700 dark:text-white/75 hover:border-brand hover:text-brand disabled:opacity-40 transition-colors"
            >
              저장하고 다음 장
            </button>
          )}
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => submit(false)}
            className="flex-1 py-3 rounded-xl bg-brand text-white text-[14px] font-bold disabled:opacity-40 transition-opacity"
          >
            {save.isPending ? '저장 중...' : '저장'}
          </button>
        </>
      }
    >
      <p className="px-1 text-[12.5px] text-gray-600 dark:text-white/60 leading-relaxed">
        종이에 적힌 그대로 옮겨 주세요. 교구·지구·구역은 비워 둬도 됩니다.
      </p>
      <PrayerCardPaper campaign={campaign} value={value} onChange={setValue} />
    </PrayerCardSheet>
  )
}

export default ProxyCardModal
