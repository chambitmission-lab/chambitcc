// 이야기가 흐르는 동안 — 아래 말씀 자막(개역개정 그대로)과 단추 셋, 그리고 결정적 순간의 단추.
import type { Act, Chapter, Verse } from "../types";

/** 말씀이 잠깐 멈춘 사이의 한 줄 — 떡에 담긴 인사, 건네 보라는 안내. 본문이 아니므로 자막과 서체를 달리한다 */
export interface Moment {
  key: string;
  small: string;
  text: string;
  button?: { label: string; onClick: () => void };
}

interface Props {
  chapter: Chapter;
  verse: Verse;
  verseIdx: number;
  playing: boolean;
  /** 지금 내 손을 기다린다 */
  act: Act | null;
  moment: Moment | null;
  onAct: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggle: () => void;
}

export function FilmBar({
  chapter,
  verse,
  verseIdx,
  playing,
  act,
  moment,
  onAct,
  onPrev,
  onNext,
  onToggle,
}: Props) {
  return (
    <div className="dio-film">
      <div className="dio-steps" aria-hidden>
        {chapter.verses.map((v, i) => (
          <i
            key={v.v}
            className={i < verseIdx ? "is-past" : i === verseIdx ? "is-now" : ""}
          />
        ))}
      </div>
      <div className="dio-film__row">
        <div className="dio-film__txt" aria-live="polite">
          <span className="dio-film__ref">
            {moment ? moment.small : `${chapter.book} ${chapter.ch}:${verse.v}`}
          </span>
          {moment ? (
            <p key={moment.key} className="is-moment">
              {moment.text}
            </p>
          ) : (
            <p key={verse.v} className={verse.speaker === "jesus" ? "is-jesus" : ""}>
              {verse.text}
            </p>
          )}
        </div>
        {moment ? (
          moment.button && (
            <button type="button" className="dio-go dio-go--act" onClick={moment.button.onClick}>
              {moment.button.label}
            </button>
          )
        ) : act ? (
          <button type="button" className="dio-go dio-go--act" onClick={onAct}>
            {act.label}
          </button>
        ) : (
          <div className="dio-film__ctrl">
            <button
              type="button"
              className="dio-btn"
              onClick={onPrev}
              disabled={verseIdx === 0}
              aria-label="앞 절"
            >
              <span className="material-icons-round">chevron_left</span>
            </button>
            <button
              type="button"
              className="dio-btn dio-btn--main"
              onClick={onToggle}
              aria-label={playing ? "멈추기" : "이어 듣기"}
            >
              <span className="material-icons-round">
                {playing ? "pause" : "play_arrow"}
              </span>
            </button>
            <button
              type="button"
              className="dio-btn"
              onClick={onNext}
              disabled={verseIdx === chapter.verses.length - 1}
              aria-label="다음 절"
            >
              <span className="material-icons-round">chevron_right</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
