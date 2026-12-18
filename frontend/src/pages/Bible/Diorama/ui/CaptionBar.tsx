// 아래 — 말씀 자막(개역개정 그대로)과 절 넘기기.
import type { Chapter, Verse } from "../types";

interface Props {
  chapter: Chapter;
  verse: Verse;
  verseIdx: number;
  /** '들어 보세요' 칩에서 이미 들은 절 */
  heard: Set<number>;
  playing: boolean;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  nextTitle: string;
  onTurn: () => void;
  turning: boolean;
}

export function CaptionBar({
  chapter,
  verse,
  verseIdx,
  heard,
  playing,
  onPrev,
  onNext,
  onTogglePlay,
  nextTitle,
  onTurn,
  turning,
}: Props) {
  const jesus = verse.speaker === "jesus";
  return (
    <div
      className={`dio-caption${jesus ? " is-jesus" : ""}`}
      aria-live="polite"
    >
      <div className="dio-caption__meta">
        <span className="dio-caption__ref">
          {chapter.book} {chapter.ch}:{verse.v}
        </span>
        <span className="dio-caption__who">
          {jesus ? "예수님의 말씀" : "그때"}
        </span>
        <span className="dio-caption__dots" aria-hidden>
          {chapter.verses.map((v, i) => (
            <i
              key={v.v}
              className={
                i === verseIdx
                  ? "is-now"
                  : heard.has(v.v) || i < verseIdx
                    ? "is-past"
                    : ""
              }
            />
          ))}
        </span>
      </div>
      <p key={verseIdx} className="dio-caption__text">
        {verse.text}
      </p>
      <div className="dio-caption__ctrl">
        <button
          type="button"
          className="dio-btn dio-btn--round"
          onClick={onPrev}
          disabled={verseIdx === 0}
          aria-label="앞 절"
        >
          <span className="material-icons-round">chevron_left</span>
        </button>
        <button
          type="button"
          className="dio-btn dio-btn--round dio-btn--main"
          onClick={onTogglePlay}
          aria-label={playing ? "멈추기" : "이어 듣기"}
        >
          <span className="material-icons-round">
            {playing ? "pause" : "play_arrow"}
          </span>
        </button>
        <button
          type="button"
          className="dio-btn dio-btn--round"
          onClick={onNext}
          aria-label="다음 절"
        >
          <span className="material-icons-round">chevron_right</span>
        </button>
        <button
          type="button"
          className="dio-btn dio-btn--round dio-caption__book"
          onClick={onTurn}
          disabled={turning}
          aria-label={`다음 이야기로 — ${nextTitle}`}
          title={`다음 이야기 · ${nextTitle}`}
        >
          <span className="material-icons-round">auto_stories</span>
        </button>
      </div>
    </div>
  );
}
