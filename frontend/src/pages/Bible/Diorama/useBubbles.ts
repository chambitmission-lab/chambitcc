// 말풍선 — 한마디를 띄웠다 거두는 일과, 마을 사람들이 가끔 하는 혼잣말.
import { useCallback, useEffect, useState } from "react";
import type { Said, Walker } from "./scene";

let saidSeq = 0;
const BUBBLE_FADE = 360;

export function useBubbles(walkers: Walker[]) {
  const [bubbles, setBubbles] = useState<Record<string, Said>>({});

  // 혼잣말 — 한 사람이 한마디 하면 글자 수만큼 넉넉히 띄웠다가 스르르 사라진다.
  // 말하는 중인 사람에게 겹쳐 말을 시키지 않는다(깜빡이며 바뀌는 것 방지).
  const say = useCallback(
    (id: string, text: string, ms = 2600 + text.length * 110) => {
      const n = ++saidSeq;
      setBubbles((b) =>
        b[id] && !b[id].out ? b : { ...b, [id]: { text, n } },
      );
      window.setTimeout(() => {
        setBubbles((b) =>
          b[id]?.n === n ? { ...b, [id]: { ...b[id], out: true } } : b,
        );
        window.setTimeout(
          () =>
            setBubbles((b) => {
              if (b[id]?.n !== n) return b;
              const next = { ...b };
              delete next[id];
              return next;
            }),
          BUBBLE_FADE,
        );
      }, ms);
    },
    [],
  );
  useEffect(() => {
    if (!walkers.length) return;
    const lastSaid = new Map<string, number>();
    let t = 0;
    const next = () => {
      t = window.setTimeout(
        () => {
          const now = performance.now();
          // 방금 말한 사람은 한동안 쉬게 — 한 사람만 걸을 때도 쉼이 생긴다
          const ready = walkers.filter(
            (w) => now - (lastSaid.get(w.id) ?? -1e9) > 11000,
          );
          if (ready.length) {
            const w = ready[Math.floor(Math.random() * ready.length)];
            lastSaid.set(w.id, now);
            say(w.id, w.lines[Math.floor(Math.random() * w.lines.length)]);
          }
          next();
        },
        4500 + Math.random() * 3500,
      );
    };
    next();
    return () => window.clearTimeout(t);
  }, [say, walkers]);

  return { bubbles, say };
}
