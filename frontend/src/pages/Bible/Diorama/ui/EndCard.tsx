// 다 들은 뒤 — (오병이어면 먼저 다음 성도에게 떡을 남기고) 마음에 남은 한 절을 고르고, 말씀 카드로 만들거나 한 줄 적어 묵상 기록에 남긴다.
import { useState } from "react";
import type { DioramaBreadTable } from "../../../../api/bibleDioramaBread";
import { useCreateMeditationRecord } from "../../../../hooks/useMeditationRecords";
import type { Chapter, Verse } from "../types";
import { BreadStep } from "./BreadStep";

interface Props {
  chapter: Chapter;
  next: Chapter | null;
  /** 떡을 건네는 이야기의 떡 — 없거나 못 받았으면 곧장 말씀 고르기 */
  bread: DioramaBreadTable | null;
  loggedIn: boolean;
  onCard: (v: Verse) => void;
  onLogin: () => void;
  onSaved: (v: Verse) => void;
  onNext: () => void;
  onLookAround: () => void;
  onAgain: () => void;
  onFeedback: () => void;
}

const refOf = (c: Chapter, v: Verse) => `${c.book} ${c.ch}:${v.v}`;

export function EndCard({
  chapter,
  next,
  bread,
  loggedIn,
  onCard,
  onLogin,
  onSaved,
  onNext,
  onLookAround,
  onAgain,
  onFeedback,
}: Props) {
  const [picked, setPicked] = useState<Verse | null>(null);
  const [breadDone, setBreadDone] = useState(false);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const create = useCreateMeditationRecord();
  const keep = chapter.verses.filter((v) => chapter.keep.includes(v.v));

  const save = () => {
    const content = note.trim();
    if (!picked || !content || create.isPending) return;
    create.mutate(
      {
        content,
        verse_reference: refOf(chapter, picked),
        verse_text: picked.text,
        emotion: null,
      },
      {
        onSuccess: () => {
          setSaved(true);
          onSaved(picked);
        },
      },
    );
  };

  if (bread && !breadDone)
    return (
      <section className="dio-end" aria-labelledby="dio-end-h">
        <BreadStep table={bread} loggedIn={loggedIn} onLogin={onLogin} onDone={() => setBreadDone(true)} />
      </section>
    );

  return (
    <section className="dio-end" aria-labelledby="dio-end-h">
      {!picked ? (
        <>
          <h2 id="dio-end-h">어느 말씀이 마음에 남았나요?</h2>
          <ul className="dio-end__list">
            {keep.map((v) => (
              <li key={v.v}>
                <button type="button" onClick={() => setPicked(v)}>
                  <b>{v.v}</b>
                  <span>{v.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <button
            type="button"
            className="dio-end__back"
            onClick={() => {
              setPicked(null);
              setSaved(false);
              create.reset();
            }}
          >
            <span className="material-icons-round">chevron_left</span>
            다른 말씀 고르기
          </button>
          <blockquote id="dio-end-h">
            {picked.text}
            <cite>{refOf(chapter, picked)}</cite>
          </blockquote>
          {saved ? (
            <p className="dio-end__saved" role="status">
              묵상 기록에 남겼어요
            </p>
          ) : loggedIn ? (
            <div className="dio-end__note">
              <label htmlFor="dio-note">그 자리에서 든 마음 한 줄</label>
              <textarea
                id="dio-note"
                rows={2}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              {create.isError && (
                <p className="dio-end__err" role="alert">
                  남기지 못했어요. 적은 글은 그대로 있으니 다시 눌러 주세요.
                </p>
              )}
              <button
                type="button"
                className="dio-end__btn"
                onClick={save}
                disabled={!note.trim() || create.isPending}
              >
                {create.isPending ? "남기는 중" : "묵상 기록에 남기기"}
              </button>
            </div>
          ) : (
            <button type="button" className="dio-end__btn" onClick={onLogin}>
              로그인하고 묵상 남기기
            </button>
          )}
          <button
            type="button"
            className="dio-end__btn is-main"
            onClick={() => onCard(picked)}
          >
            말씀 카드로 만들기
          </button>
        </>
      )}
      <div className="dio-end__more">
        {next && (
          <button type="button" className="dio-end__next" onClick={onNext}>
            다음 이야기, {next.title}
            <span className="material-icons-round">arrow_forward</span>
          </button>
        )}
        <div>
          <button type="button" onClick={onLookAround}>
            이 자리 둘러보기
          </button>
          <button type="button" onClick={onAgain}>
            다시 듣기
          </button>
          <button type="button" onClick={onFeedback}>
            의견 보내기
          </button>
        </div>
      </div>
    </section>
  );
}
