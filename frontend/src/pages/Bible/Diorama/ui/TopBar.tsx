// 위 — 돌아가기 · 장면 이름 · 안내 · 의견 보내기, 그리고 '들어 보세요' 칩.
import { rangeOf } from "../stories";
import type { Chapter } from "../types";

interface Props {
  chapter: Chapter;
  onBack: () => void;
  onHelp: () => void;
  onFeedback: () => void;
}

export function TopBar({ chapter, onBack, onHelp, onFeedback }: Props) {
  return (
    <div className="dio-top">
      <button
        type="button"
        className="dio-btn dio-btn--round"
        onClick={onBack}
        aria-label="돌아가기"
      >
        <span className="material-icons-round">arrow_back</span>
      </button>
      <div className="dio-title">
        <span className="material-icons-round dio-title__icon">menu_book</span>
        <div>
          <b>{rangeOf(chapter)}</b>
          <span>{chapter.title} · 살아 있는 성경 마을</span>
        </div>
        <em className="dio-beta">시험판</em>
      </div>
      <div className="dio-top__right">
        <button
          type="button"
          className="dio-btn dio-btn--round"
          onClick={onHelp}
          aria-label="이 화면 안내"
        >
          <span className="material-icons-round">help_outline</span>
        </button>
        <button
          type="button"
          className="dio-btn dio-btn--feedback"
          onClick={onFeedback}
        >
          <span className="material-icons-round">rate_review</span>
          의견 보내기
        </button>
      </div>
    </div>
  );
}

export function QuestChip({
  quest,
  heard,
  done,
}: {
  quest: NonNullable<Chapter["quest"]>;
  heard: number;
  done: boolean;
}) {
  return (
    <div className={`dio-quest${done ? " is-done" : ""}`}>
      <span className="material-icons-round">
        {done ? "check_circle" : "hearing"}
      </span>
      {done ? quest.done : quest.label}
      <b>
        {heard}/{quest.verses.length}
      </b>
    </div>
  );
}
