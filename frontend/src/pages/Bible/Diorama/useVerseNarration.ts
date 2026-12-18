// 말씀 자막 진행 — 절을 차례로 넘기고, 예수님 말씀에 무리가 반응하게 한다.
import { useCallback, useEffect, useState } from "react";
import type { Chapter } from "./types";
import type { Expr, Person } from "./scene";

interface Options {
  chapter: Chapter;
  crowd: Person[];
  /** 안내를 보는 중·책장을 넘기는 중에는 멈춘다 */
  paused: boolean;
  say: (id: string, text: string, ms?: number) => void;
}

export function useVerseNarration({ chapter, crowd, paused, say }: Options) {
  const verses = chapter.verses;
  const quest = chapter.quest;
  const [verseIdx, setVerseIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  // 끝까지 들었다 — 되풀이하지 않고 '다음 이야기' 책장을 보여 준다
  const [ended, setEnded] = useState(false);
  const [heard, setHeard] = useState<Set<number>>(() => new Set());
  const [allHeard, setAllHeard] = useState(false);
  const [exprs, setExprs] = useState<Record<string, Expr>>({});

  // ── 말씀 자막 진행 + 무리 반응 ───────────────────────
  useEffect(() => {
    if (paused) return;
    const v = verses[verseIdx];
    if (quest?.verses.includes(v.v))
      setHeard((h) => (h.has(v.v) ? h : new Set(h).add(v.v)));
    if (!playing || ended) return;
    // 무리 반응 — "무리들이 그의 가르치심에 놀라니"(마 7:28)
    const timers: number[] = [];
    if (v.speaker === "jesus" && chapter.reactions.length) {
      const pool = crowd.filter((p) => !p.name);
      const a = pool[(verseIdx * 7) % pool.length];
      const b = pool[(verseIdx * 11 + 3) % pool.length];
      // 눈물을 흘렸다가 기뻐하는 절(산상수훈 "애통하는 자는 복이 있나니")
      const tear = !!chapter.tearAt?.includes(v.v);
      if (tear) {
        setExprs((e) => ({ ...e, [a.id]: "tear" }));
        timers.push(
          window.setTimeout(
            () => setExprs((e) => ({ ...e, [a.id]: "joy" })),
            3600,
          ),
        );
      } else {
        setExprs((e) => ({ ...e, [a.id]: "wonder", [b.id]: "joy" }));
      }
      if (verseIdx % 2 === 0)
        timers.push(
          window.setTimeout(
            () =>
              say(
                b.id,
                chapter.reactions[verseIdx % chapter.reactions.length],
                3000,
              ),
            2600,
          ),
        );
      timers.push(
        window.setTimeout(
          () =>
            setExprs((e) => {
              const n = { ...e };
              if (!tear) delete n[a.id];
              delete n[b.id];
              return n;
            }),
          6500,
        ),
      );
    }
    // 마지막 절이 끝나면 되풀이하지 않고 '다음 이야기' 책장을 보여 준다
    const ms =
      4200 + v.text.length * 130 + (verseIdx === verses.length - 1 ? 2500 : 0);
    timers.push(
      window.setTimeout(() => {
        if (verseIdx === verses.length - 1) setEnded(true);
        else setVerseIdx((i) => i + 1);
      }, ms),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [verseIdx, playing, paused, say, verses, quest, chapter, ended, crowd]);

  useEffect(() => {
    if (quest && heard.size === quest.verses.length) setAllHeard(true);
  }, [heard, quest]);

  const goNext = () => {
    if (verseIdx === verses.length - 1) setEnded(true);
    else setVerseIdx((i) => Math.min(verses.length - 1, i + 1));
  };
  const goPrev = () => {
    setEnded(false);
    setVerseIdx((i) => Math.max(0, i - 1));
  };
  /** 다음 이야기로 바꿔 낄 때 — 처음 절부터 다시 */
  const reset = useCallback(() => {
    setVerseIdx(0);
    setEnded(false);
    setHeard(new Set());
    setAllHeard(false);
    setExprs({});
    setPlaying(true);
  }, []);

  return { verse: verses[verseIdx], verseIdx, setVerseIdx, playing, setPlaying, ended, setEnded, heard, allHeard, exprs, goNext, goPrev, reset };
}
