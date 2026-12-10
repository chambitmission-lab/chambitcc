/**
 * 문장 속 빈칸 하나 — 고를 수 있는 말이 세로로 다 놓여 있고, 고른 말만 크게 파란 밑줄.
 * 고른 말 바로 뒤에 꼬리말("이고," / "에 시간이 돼요.")이 붙어 한 문장으로 읽힌다.
 * 팝업이 없어 무엇을 고를 수 있는지 처음부터 다 보인다(고르지 않은 말도 흐리게 지우지 않는다).
 */
export const WordColumn = ({
  label,
  options,
  value,
  onChange,
  tail,
}: {
  label: string
  options: { key: string; word: string }[]
  value: string
  onChange: (key: string) => void
  tail: (word: string, key: string) => string
}) => (
  <span className="edu-col" role="radiogroup" aria-label={label}>
    {options.map((o) => {
      const on = o.key === value
      return (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={on}
          className={on ? 'is-on' : ''}
          onClick={() => onChange(o.key)}
        >
          <span className="edu-col-word">{o.word}</span>
          {on && (
            <span key={o.key} className="edu-col-tail">
              {tail(o.word, o.key)}
            </span>
          )}
        </button>
      )
    })}
  </span>
)
