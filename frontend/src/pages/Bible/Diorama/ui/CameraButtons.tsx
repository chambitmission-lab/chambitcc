// 오른쪽 — 확대 · 예수님 계신 곳 · 돌려 보기 · 햇빛.
import type { Daylight } from "../types";

const DAYLIGHTS: { id: Daylight; label: string; icon: string }[] = [
  { id: "noon", label: "한낮", icon: "light_mode" },
  { id: "evening", label: "저녁", icon: "wb_twilight" },
  { id: "morning", label: "아침", icon: "wb_sunny" },
  { id: "night", label: "밤", icon: "dark_mode" },
];

interface Props {
  daylight: Daylight;
  onDaylight: (d: Daylight) => void;
  onZoom: (f: number) => void;
  onRotate: (rad: number) => void;
  onFindJesus: () => void;
}

export function CameraButtons({
  daylight,
  onDaylight,
  onZoom,
  onRotate,
  onFindJesus,
}: Props) {
  const at = Math.max(
    0,
    DAYLIGHTS.findIndex((d) => d.id === daylight),
  );
  const dl = DAYLIGHTS[at];
  const round = (
    label: string,
    icon: string,
    onClick: () => void,
    title?: string,
  ) => (
    <button
      type="button"
      className="dio-btn dio-btn--round"
      onClick={onClick}
      aria-label={label}
      title={title}
    >
      <span className="material-icons-round">{icon}</span>
    </button>
  );
  return (
    <div className="dio-side">
      <div className="dio-zoom">
        {round("크게 보기", "add", () => onZoom(1.3))}
        {round("작게 보기", "remove", () => onZoom(1 / 1.3))}
        {round("예수님 계신 곳으로", "my_location", onFindJesus)}
        {round("왼쪽으로 돌려 보기", "rotate_left", () => onRotate(-0.45))}
        {round("오른쪽으로 돌려 보기", "rotate_right", () => onRotate(0.45))}
        {round(
          `햇빛 바꾸기 — 지금 ${dl.label}`,
          dl.icon,
          () => onDaylight(DAYLIGHTS[(at + 1) % DAYLIGHTS.length].id),
          dl.label,
        )}
      </div>
    </div>
  );
}
