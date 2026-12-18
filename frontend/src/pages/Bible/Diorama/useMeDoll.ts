// 내 인형 설정 — 옷 색과 패널 펼침 여부를 기기에 기억한다. 저장소를 못 써도 기본값으로 그냥 간다.
import { useState } from "react";
import { safeStorage } from "../../../utils/safeStorage";

// 내 인형 — 성경 속 인물이 아니라 "오늘 이 말씀을 듣는 나". 옛 옷빛과 다른 또렷한 색으로 구분한다
const ME_ROBE_KEY = "diorama-me-robe-v1";
// 내 인형 패널 펼침 여부 — 고른 대로 기억한다. 처음엔 넓은 화면만 펼쳐 둔다(휴대폰에선 장면을 가린다)
const ME_OPEN_KEY = "diorama-me-open-v1";
export const ME_ROBES = [
  { color: "#3182f6", label: "파랑" },
  { color: "#e0655a", label: "다홍" },
  { color: "#3fa37a", label: "초록" },
  { color: "#e2a93b", label: "노랑" },
  { color: "#8b6fc9", label: "보라" },
];

export function useMeDoll() {
  const [robe, setRobe] = useState(() => {
    const saved = safeStorage.get(ME_ROBE_KEY);
    return saved && ME_ROBES.some((r) => r.color === saved) ? saved : ME_ROBES[0].color;
  });
  const [open, setOpen] = useState(() => {
    const saved = safeStorage.get(ME_OPEN_KEY);
    if (saved) return saved === "1";
    return window.matchMedia?.("(min-width: 641px)").matches ?? true;
  });
  const pickRobe = (color: string) => {
    setRobe(color);
    safeStorage.set(ME_ROBE_KEY, color);
  };
  const toggle = () => {
    const next = !open;
    setOpen(next);
    safeStorage.set(ME_OPEN_KEY, next ? "1" : "0");
  };
  return { robe, pickRobe, open, toggle };
}
