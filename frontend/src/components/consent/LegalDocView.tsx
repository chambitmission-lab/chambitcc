// 약관·처리방침 본문 — 동의 화면의 '보기' 시트와 공개 페이지(/terms, /privacy)가 같이 쓴다.
// 글은 src/content/legal/legal.ts 한 곳에만 있다.
import type { LegalDoc } from '../../content/legal/legal'
import { EFFECTIVE_DATE } from '../../content/legal/legal'
import './consent.css'

export const LegalDocView = ({ doc, showTitle = true }: { doc: LegalDoc; showTitle?: boolean }) => (
  <article className="legal-doc">
    {showTitle && <h1 className="legal-doc-title">{doc.title}</h1>}
    <p className="legal-doc-date">시행일 {EFFECTIVE_DATE}</p>
    {/* 긴 글을 다 읽지 않는 분도 무엇에 동의하는지 알도록 한 줄 요약을 맨 위에 */}
    <p className="legal-doc-summary">{doc.summary}</p>

    {doc.sections.map((section) => (
      <section key={section.heading} className="legal-doc-section">
        <h2>{section.heading}</h2>
        {section.paragraphs?.map((text) => <p key={text}>{text}</p>)}
        {section.list && (
          <ul>
            {section.list.map((text) => <li key={text}>{text}</li>)}
          </ul>
        )}
        {section.table && (
          <div className="legal-doc-table">
            <table>
              <thead>
                <tr>
                  {section.table.head.map((h) => <th key={h} scope="col">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {section.table.rows.map((row) => (
                  <tr key={row.join('|')}>
                    {row.map((cell, i) => <td key={i}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    ))}
  </article>
)
