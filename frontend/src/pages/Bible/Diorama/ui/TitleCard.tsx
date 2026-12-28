// 시작 화면 — 장면 위에 제목과 단추 하나. 이 손짓에서 소리가 켜진다.
import { rangeOf } from "../stories";
import type { Chapter } from "../types";

export function TitleCard({
  chapter,
  news,
  ready,
  onStart,
}: {
  chapter: Chapter;
  /** 떡 소식 한 줄(없으면 null) */
  news: string | null;
  ready: boolean;
  onStart: () => void;
}) {
  return (
    <section className="dio-title" aria-labelledby="dio-title-h">
      <p className="dio-title__ref">{rangeOf(chapter)}</p>
      <h1 id="dio-title-h">{chapter.title}</h1>
      <p className="dio-title__line">{chapter.enter.line}</p>
      {news && <p className="dio-title__news">{news}</p>}
      <button
        type="button"
        className="dio-go"
        onClick={onStart}
        disabled={!ready}
      >
        {ready ? chapter.enter.button : "자리를 펴고 있어요"}
      </button>
      <p className="dio-title__note">{chapter.act?.give ? "2분쯤" : "1분 반쯤"} · 소리를 켜고 들어 보세요</p>
    </section>
  );
}
