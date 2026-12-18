// 무대에서 고른 사람 → 아래 카드에 띄울 내용.
import { isKid, type Person, type Walker } from "./scene";
import type { Chapter } from "./types";

export interface Picked {
  title: string;
  sub: string;
  ref?: string;
  /** 본문에 없는, 장면을 위해 상상으로 그린 사람 */
  made: boolean;
}

interface Ctx {
  chapter: Chapter;
  crowd: Person[];
  walkers: Walker[];
  peers: { id: string }[];
}

export function pickedOf(
  selected: string | null,
  { chapter, crowd, walkers, peers }: Ctx,
): Picked | null {
  if (!selected) return null;
  if (selected === "jesus") {
    return {
      title: "예수님",
      sub: chapter.jesusNote.sub,
      ref: chapter.jesusNote.ref,
      made: false,
    };
  }
  if (selected === "me") {
    return {
      title: "나",
      sub: "오늘 이 말씀을 듣는 나예요. 성경 속 인물이 아니라, 무리 곁에서 함께 듣는 자리예요.",
      made: false,
    };
  }
  if (selected.startsWith("peer:")) {
    if (!peers.some((q) => `peer:${q.id}` === selected)) return null;
    return {
      title: "함께 듣는 성도",
      sub: "지금 이 장면에서 같은 말씀을 함께 듣고 있는 참빛 성도예요. 누구인지는 서로 보이지 않아요.",
      made: false,
    };
  }
  // 같은 인물의 다른 인형(물 위에 내려선 베드로)은 그 인물의 카드로
  const cid =
    chapter.standIns?.find((s) => s.id === selected)?.of ?? selected;
  const c = crowd.find((p) => p.id === cid);
  if (c)
    return {
      title: c.name ?? (isKid(c.kind) ? "아이" : "말씀을 듣는 사람"),
      sub: c.note ?? "",
      ref: c.ref,
      made: !c.name,
    };
  const w = walkers.find((p) => p.id === selected);
  if (w)
    return {
      title: w.role,
      sub: "이 장면을 위해 상상으로 그린 마을 사람이에요. 말풍선 대사도 상상이에요.",
      made: true,
    };
  return null;
}
