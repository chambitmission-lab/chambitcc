// 가입 동의 체크 목록 — 아이디 가입·카카오 가입·기존 회원 재동의(ConsentGate)가 같이 쓴다.
//
// 옛 교회 사이트처럼 긴 글 상자 + 동의함/동의하지않음 라디오를 늘어놓지 않는다.
// 큰 '모두 동의' 한 줄 + 항목마다 체크 원과 '보기'(전문은 시트로). 항목은 전부 필수다.
import { useState } from 'react'
import { BottomSheet, SheetBody, SheetFooter } from '../common/BottomSheet'
import { CONSENT_ITEMS, CONSENT_KEYS, type ConsentKey, type LegalDoc } from '../../content/legal/legal'
import { allAgreed, type ConsentState } from './consentState'
import { useLanguage } from '../../contexts/LanguageContext'
import { LegalDocView } from './LegalDocView'
import './consent.css'


const CheckCircle = ({ on, big }: { on: boolean; big?: boolean }) => (
  <span className={`consent-check ${on ? 'is-on' : ''} ${big ? 'is-big' : ''}`} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M6 12.5l4 4 8-9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
)

export const ConsentChecklist = ({
  value,
  onChange,
  disabled,
}: {
  value: ConsentState
  onChange: (next: ConsentState) => void
  disabled?: boolean
}) => {
  const { t } = useLanguage()
  const [openDoc, setOpenDoc] = useState<{ key: ConsentKey; doc: LegalDoc } | null>(null)
  const everything = allAgreed(value)

  const toggleAll = () =>
    onChange(Object.fromEntries(CONSENT_KEYS.map((k) => [k, !everything])) as ConsentState)
  const toggle = (key: ConsentKey) => onChange({ ...value, [key]: !value[key] })

  return (
    <div className="consent-list">
      <button
        type="button"
        role="checkbox"
        aria-checked={everything}
        className={`consent-all ${everything ? 'is-on' : ''}`}
        onClick={toggleAll}
        disabled={disabled}
      >
        <CheckCircle on={everything} big />
        <span className="consent-all-label">{t('consentAll')}</span>
      </button>

      <ul className="consent-items">
        {CONSENT_ITEMS.map(({ key, label, doc }) => (
          <li key={key} className="consent-item">
            <button
              type="button"
              role="checkbox"
              aria-checked={value[key]}
              className="consent-item-toggle"
              onClick={() => toggle(key)}
              disabled={disabled}
            >
              <CheckCircle on={value[key]} />
              <span className="consent-item-label">
                <span className="consent-required">{t('consentRequired')}</span> {label}
              </span>
            </button>
            {doc && (
              <button
                type="button"
                className="consent-view"
                onClick={() => setOpenDoc({ key, doc })}
                aria-label={`${label} ${t('consentView')}`}
              >
                {t('consentView')}
              </button>
            )}
          </li>
        ))}
      </ul>

      {openDoc && (
        <BottomSheet onClose={() => setOpenDoc(null)} tall wide="md" ariaLabel={openDoc.doc.title}>
          <SheetBody className="pt-3">
            <LegalDocView doc={openDoc.doc} />
          </SheetBody>
          <SheetFooter>
            {/* 다 읽고 나서 바로 동의할 수 있게 — 시트를 닫고 다시 찾아 누르지 않아도 된다 */}
            <button
              type="button"
              className="consent-sheet-agree"
              onClick={() => {
                onChange({ ...value, [openDoc.key]: true })
                setOpenDoc(null)
              }}
            >
              {t(value[openDoc.key] ? 'consentOk' : 'consentAgreeClose')}
            </button>
          </SheetFooter>
        </BottomSheet>
      )}
    </div>
  )
}
