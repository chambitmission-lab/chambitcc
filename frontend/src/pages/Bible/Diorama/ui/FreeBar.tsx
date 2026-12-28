// 둘러보기 — 다 들은 뒤 손으로 돌아다니는 동안. 고른 사람 카드와 돌아가기만 둔다.
import type { Picked } from "../picked";

export function FreeBar({
  picked,
  onClose,
  onDone,
}: {
  picked: Picked | null;
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <div className="dio-free">
      {picked ? (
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
      ) : (
        <p className="dio-free__hint">
          땅을 누르면 걸어가고, 사람을 누르면 누구인지 알려 드려요
        </p>
      )}
      <button type="button" className="dio-go" onClick={onDone}>
        다 둘러봤어요
      </button>
    </div>
  );
}
