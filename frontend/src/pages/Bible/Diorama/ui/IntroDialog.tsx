// 처음 안내와, 들어 보세요를 다 들은 뒤의 의견 권유.
import { useState } from "react";

export function IntroDialog({
  intro,
  onClose,
}: {
  /** 지금 이야기 소개(이야기마다 다르다) */
  intro: string;
  onClose: () => void;
}) {
  return (
    <div
      className="dio-intro"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dio-intro-title"
    >
      <div className="dio-intro__card">
        <em className="dio-beta">시험판</em>
        <h2 id="dio-intro-title">살아 있는 성경 마을</h2>
        <p className="dio-intro__lead">
          {intro} 이야기가 끝나면 책장을 넘겨 다음 이야기로 이어져요.
        </p>
        <ul>
          <li>
            <span className="material-icons-round">pan_tool</span>끌어서
            둘러보기
          </li>
          <li>
            <span className="material-icons-round">zoom_in</span>
            두 손가락·휠로 다가가면 마을 사람들이 보여요
          </li>
          <li>
            <span className="material-icons-round">touch_app</span>사람을
            누르면 누구인지 알려 드려요
          </li>
          <li>
            <span className="material-icons-round">directions_walk</span>
            땅을 누르면 내가 걸어가요
          </li>
          <li>
            <span className="material-icons-round">visibility</span>
            눈 단추를 누르면 내 자리에서 바라봐요
          </li>
          <li>
            <span className="material-icons-round">volume_up</span>
            바람과 물결 소리가 나요(오른쪽에서 끌 수 있어요)
          </li>
        </ul>
        <p className="dio-intro__note">
          아래 자막의 말씀은 개역개정 그대로예요. 마을 사람들의 말풍선은
          장면을 위해 상상으로 쓴 말이에요. 예수님은 얼굴을 그리지 않고
          뒷모습으로만 모셨어요.
        </p>
        <button type="button" className="dio-intro__go" onClick={onClose}>
          둘러보기
        </button>
      </div>
    </div>
  );
}

export function AllHeardToast({
  title,
  onFeedback,
  onStory,
}: {
  title: string;
  onFeedback: () => void;
  /** '이야기로 읽기' — 갈 곳이 없는 이야기는 버튼을 숨긴다 */
  onStory?: () => void;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="dio-toast" role="status">
      <b>{title}</b>
      <p>
        이 장면, 어떠셨어요? 다른 성경 장면도 이렇게 만들지 의견을 들려주세요.
      </p>
      <div className="dio-toast__row">
        <button
          type="button"
          className="dio-toast__btn is-main"
          onClick={onFeedback}
        >
          의견 보내기
        </button>
        {onStory && (
          <button type="button" className="dio-toast__btn" onClick={onStory}>
            이야기로 읽기
          </button>
        )}
        <button
          type="button"
          className="dio-toast__btn"
          onClick={() => setOpen(false)}
        >
          닫기
        </button>
      </div>
    </div>
  );
}
