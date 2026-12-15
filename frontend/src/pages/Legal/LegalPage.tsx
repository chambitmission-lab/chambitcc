// 이용약관(/terms) · 개인정보 처리방침(/privacy) 공개 페이지 — 로그인 없이 누구나 본다.
// 개인정보보호법 제30조: 처리방침은 누구나 볼 수 있게 공개해야 한다. 글은 src/content/legal/legal.ts.
import { Link } from 'react-router-dom'
import { LegalDocView } from '../../components/consent/LegalDocView'
import { PRIVACY, SENSITIVE, TERMS } from '../../content/legal/legal'

const LegalPage = ({ kind }: { kind: 'terms' | 'privacy' }) => (
  <div className="bg-surface min-h-screen">
    <div className="max-w-2xl mx-auto px-5 pt-6 pb-16">
      <nav className="flex gap-2 mb-6" aria-label="약관">
        {([
          ['terms', '/terms', TERMS.title],
          ['privacy', '/privacy', PRIVACY.title],
        ] as const).map(([key, to, label]) => (
          <Link
            key={key}
            to={to}
            replace
            aria-current={kind === key ? 'page' : undefined}
            className={`px-4 h-10 inline-flex items-center rounded-full text-[14px] font-semibold transition-colors ${
              kind === key ? 'bg-brand text-white' : 'bg-[var(--brand-soft)] text-ink hover:text-brand'
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {kind === 'terms' ? (
        <LegalDocView doc={TERMS} />
      ) : (
        <>
          <LegalDocView doc={PRIVACY} />
          {/* 민감정보 동의 내용도 처리방침과 함께 공개한다 */}
          <div className="mt-12 pt-8 border-t border-[var(--card-border)]">
            <LegalDocView doc={SENSITIVE} />
          </div>
        </>
      )}
    </div>
  </div>
)

export default LegalPage
