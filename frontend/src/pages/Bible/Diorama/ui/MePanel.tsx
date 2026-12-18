// 왼쪽 — 내 인형: 찾기 · 몸짓 · 옷 색.
import type { MeGesture } from "../types";
import { ME_ROBES } from "../useMeDoll";

/** 말씀 도중에도 할 수 있는 몸짓('기뻐하기'는 이야기가 정한 절부터 따로 열린다) */
export const ME_GESTURES: { id: MeGesture; label: string; icon: string }[] = [
  { id: "amen", label: "아멘", icon: "volunteer_activism" },
  { id: "pray", label: "기도", icon: "self_improvement" },
  { id: "praise", label: "찬양", icon: "music_note" },
];

interface Props {
  open: boolean;
  onToggle: () => void;
  /** 한 번이라도 걸어 봤으면 걷기 안내를 거둔다 */
  walked: boolean;
  loggedIn: boolean;
  /** 지금 함께 듣는 성도 수 */
  total: number;
  joyOpen: boolean;
  robe: string;
  onRobe: (color: string) => void;
  onFind: () => void;
  seated: boolean;
  onSit: () => void;
  onGesture: (g: MeGesture) => void;
}

export function MePanel({
  open,
  onToggle,
  walked,
  loggedIn,
  total,
  joyOpen,
  robe,
  onRobe,
  onFind,
  seated,
  onSit,
  onGesture,
}: Props) {
  return (
    <div className={`dio-me${open ? "" : " is-folded"}`}>
      <div className="dio-me__head">
        <button
          type="button"
          className="dio-me__find"
          onClick={onFind}
          aria-label="내가 있는 곳으로"
        >
          <span className="material-icons-round">person</span>나
        </button>
        <button
          type="button"
          className="dio-me__fold"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={open ? "몸짓 패널 접기" : "몸짓 패널 펼치기"}
        >
          <span className="material-icons-round">
            {open ? "expand_less" : "expand_more"}
          </span>
        </button>
      </div>
      {open && !walked && (
        <p className="dio-me__hint">땅을 누르면 그리로 걸어가요</p>
      )}
      {open && (
        <>
          <p className="dio-me__with">
            {!loggedIn ? (
              "로그인하면 함께 듣는 성도가 보여요"
            ) : total > 0 ? (
              <>
                지금 <b>{total}명</b>과 함께 들어요
              </>
            ) : (
              "지금은 혼자 듣고 있어요"
            )}
          </p>
          <div className="dio-me__acts">
            {ME_GESTURES.map((g) => (
              <button
                key={g.id}
                type="button"
                className="dio-me__act"
                onClick={() => onGesture(g.id)}
              >
                <span className="material-icons-round">{g.icon}</span>
                {g.label}
              </button>
            ))}
            <button
              type="button"
              className={`dio-me__act${seated ? " is-on" : ""}`}
              onClick={onSit}
              aria-pressed={seated}
            >
              <span className="material-icons-round">chair</span>
              {seated ? "일어서기" : "앉기"}
            </button>
            {joyOpen && (
              <button
                type="button"
                className="dio-me__act is-joy"
                onClick={() => onGesture("joy")}
              >
                <span className="material-icons-round">celebration</span>
                기뻐하기
              </button>
            )}
          </div>
          <div className="dio-me__robes" role="group" aria-label="옷 색">
            {ME_ROBES.map((r) => (
              <button
                key={r.color}
                type="button"
                className={`dio-me__robe${r.color === robe ? " is-on" : ""}`}
                style={{ background: r.color }}
                onClick={() => onRobe(r.color)}
                aria-label={`옷 색 ${r.label}`}
                aria-pressed={r.color === robe}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
