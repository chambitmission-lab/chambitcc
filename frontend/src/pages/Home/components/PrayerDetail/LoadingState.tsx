// 로딩 상태 컴포넌트
import PrayerDetailModal from './PrayerDetailModal'
import { useLanguage } from '../../../../contexts/LanguageContext'

const LoadingState = () => {
  const { t } = useLanguage()
  return (
    <PrayerDetailModal>
      <div className="p-8">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[var(--brand)] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-600 dark:text-gray-400">{t('pdLoading')}</p>
        </div>
      </div>
    </PrayerDetailModal>
  )
}

export default LoadingState
