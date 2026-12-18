// 아래 자막 위에 쌓이는 카드 — 고른 사람 · 오늘의 여운 · 다음 이야기.
import type { Picked } from "../picked";
import { rangeOf } from "../stories";
import type { Chapter, Moment } from "../types";

export function PickedCard({
  picked,
  onClose,
}: {
  picked: Picked;
  onClose: () => void;
}) {
  return (
    <div className="dio-card" role="status">
      <div className="dio-card__head">
        <b>{picked.title}</b>
        {picked.made && (
          <span className="dio-card__tag">상상으로 그린 사람</span>
        )}
        <button
          type="button"
          className="dio-card__x"
          onClick={onClose}
          aria-label="닫기"
        >
          <span className="material-icons-round">close</span>
        </button>
      </div>
      <p>{picked.sub}</p>
      {picked.ref && <span className="dio-card__ref">{picked.ref}</span>}
    </div>
  );
}

/** 여운 — 이야기를 다 들은 뒤: 오늘 함께 들은 수·아멘 수·내가 한 몸짓. 띄울 줄이 없으면 그리지 않는다 */
export function EchoCard({
  echo,
  mine,
}: {
  echo: { heard: number; amens: number } | null;
  /** "아멘 2번 · 기도 1번" */
  mine: string;
}) {
  // 혼자일 때는 사람 수 줄을 띄우지 않는다(서버가 다시 켜지면 0부터 세므로 "처음"이라 단정하지 않는다)
  const heard =
    echo && echo.heard >= 2
      ? `오늘 이 말씀을 ${echo.heard}명이 함께 들었어요`
      : "";
  const amens =
    echo && echo.amens > 0 ? `아멘이 ${echo.amens}번 올라갔어요` : "";
  if (!heard && !amens && !mine) return null;
  return (
    <div className="dio-echo" role="status">
      <span className="material-icons-round dio-echo__icon">favorite</span>
      <div className="dio-echo__txt">
        {heard && <b>{heard}</b>}
        {amens && <span>{amens}</span>}
        {mine && <span>나는 {mine}</span>}
      </div>
    </div>
  );
}

export function NextCard({
  chapter,
  next,
  onTurn,
}: {
  chapter: Chapter;
  next: Chapter;
  onTurn: () => void;
}) {
  return (
    <div className="dio-next" role="status">
      <span className="material-icons-round dio-next__icon">auto_stories</span>
      <div className="dio-next__txt">
        <small>{chapter.title} 이야기를 다 들었어요</small>
        <b>
          다음 이야기 · {next.title}
          <span>{rangeOf(next)}</span>
        </b>
      </div>
      <button type="button" className="dio-next__go" onClick={onTurn}>
        책장 넘기기
        <span className="material-icons-round">arrow_forward</span>
      </button>
    </div>
  );
}

/** 본문 속 순간 — 그 절의 사람들이 한 일을 나도 해 보도록 권하는 한 줄(본문 구절 + 단추) */
export function MomentChip({
  moment,
  seated,
  gift,
  giftFresh,
  done,
  onAct,
}: {
  moment: Moment;
  seated: boolean;
  /** 앉아서 떡을 받았다 */
  gift: boolean;
  /** 받은 지 얼마 안 됐다 — 받았다는 한 줄을 띄운다 */
  giftFresh: boolean;
  /** 한 번 하고 끝나는 순간(절하기)을 이미 했다 */
  done: boolean;
  onAct: () => void;
}) {
  const sit = moment.act === "sit";
  if (sit ? gift && !giftFresh : done) return null;
  // 앉은 뒤에는 기다리는 한 줄, 받으면 받았다는 한 줄
  const told = sit && seated ? (gift ? moment.gift : moment.after) : null;
  if (sit && seated && !told) return null;
  return (
    <div className={`dio-moment${gift ? " is-gift" : ""}`} role="status">
      {told ? (
        <b>{told}</b>
      ) : (
        <>
          <span className="dio-moment__quote">“{moment.quote}”</span>
          <button type="button" className="dio-moment__go" onClick={onAct}>
            {moment.label}
          </button>
        </>
      )}
    </div>
  );
}
