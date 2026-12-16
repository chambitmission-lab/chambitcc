// 살아 있는 성경 마을 — 시험판(3D 전용). 갈릴리 바닷가를 작은 모형(미니어처)처럼 지은 3D 무대 위에서 성경 이야기를 장마다 펼친다.
//
// - 사람은 얼굴 없는 나무 인형. 예수님은 뒷모습으로만 모시고, 말씀은 아래 자막에 개역개정 그대로 띄운다.
// - 마을 사람은 길을 따라 걷고 가끔 혼잣말을 한다(상상 대사 — 화면에도 밝힌다).
// - 이야기가 끝나면 책장을 넘겨 다음 이야기(다른 무대 판)로.
// 성도 의견을 듣기 위한 시험판이라 '의견 보내기'를 늘 위에 둔다.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { WALKERS, buildCrowd, isKid, type Expr, type Said } from "./scene";
import { feedbackHref } from "../../../utils/feedbackContext";
import { CHAPTERS, rangeOf } from "./chapters";
import type { Daylight, Stage3DCmd } from "./three/Stage3D";
import "./Diorama.css";

// three.js 는 이 화면에 들어올 때만 내려받는다
const Stage3D = lazy(() => import("./three/Stage3D"));
const DAYLIGHTS: { id: Daylight; label: string; icon: string }[] = [
  { id: "noon", label: "한낮", icon: "light_mode" },
  { id: "evening", label: "저녁", icon: "wb_twilight" },
  { id: "morning", label: "아침", icon: "wb_sunny" },
];

const INTRO_KEY = "diorama-intro-seen-v1";
const CROWD = buildCrowd();
let saidSeq = 0;
const BUBBLE_FADE = 360;

export default function DioramaPage() {
  const walkers = WALKERS;
  const cmd3d = useRef<Stage3DCmd | null>(null);
  const [daylight, setDaylight] = useState<Daylight>("noon");
  // WebGL 을 못 쓰는 기기 — 3D 무대 대신 안내
  const [failed, setFailed] = useState(false);
  const navigate = useNavigate();
  // 이야기(장) — 끝까지 들으면 책장을 넘겨 다음 이야기로
  const [chapterIdx, setChapterIdx] = useState(0);
  const chapter = CHAPTERS[chapterIdx];
  const verses = chapter.verses;
  const quest = chapter.quest;
  const [ended, setEnded] = useState(false);
  const [turning, setTurning] = useState(false);
  const [verseIdx, setVerseIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [heard, setHeard] = useState<Set<number>>(() => new Set());
  const [exprs, setExprs] = useState<Record<string, Expr>>({});
  const [bubbles, setBubbles] = useState<Record<string, Said>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [intro, setIntro] = useState(() => {
    try {
      return !localStorage.getItem(INTRO_KEY);
    } catch {
      return true;
    }
  });
  const [allHeard, setAllHeard] = useState(false);

  const verse = verses[verseIdx];
  const jesusSpeaking = verse.speaker === "jesus" && playing && !turning;
  const stageProps = useMemo(
    () => chapter.propsAt?.(verse.v) ?? [],
    [chapter, verse.v],
  );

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

  // ── 말씀 자막 진행 + 무리 반응 ───────────────────────
  useEffect(() => {
    if (intro || turning) return;
    const v = verses[verseIdx];
    if (quest?.verses.includes(v.v))
      setHeard((h) => (h.has(v.v) ? h : new Set(h).add(v.v)));
    if (!playing || ended) return;
    // 무리 반응 — "무리들이 그의 가르치심에 놀라니"(마 7:28)
    const timers: number[] = [];
    if (v.speaker === "jesus") {
      const pool = CROWD.filter((p) => !p.name);
      const a = pool[(verseIdx * 7) % pool.length];
      const b = pool[(verseIdx * 11 + 3) % pool.length];
      if (v.v === 4) {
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
              if (v.v !== 4) delete n[a.id];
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
  }, [verseIdx, playing, intro, say, verses, quest, chapter, ended, turning]);

  useEffect(() => {
    if (quest && heard.size === quest.verses.length) setAllHeard(true);
  }, [heard, quest]);

  // ── 책장 넘기기 — 정면에서 모형 판을 종이처럼 넘긴다
  const nextChapterIdx = (chapterIdx + 1) % CHAPTERS.length;
  const nextChapter = CHAPTERS[nextChapterIdx];
  const turnPage = useCallback(
    (to: number) => {
      if (turning) return;
      const swap = () => {
        setChapterIdx(to);
        setVerseIdx(0);
        setEnded(false);
        setHeard(new Set());
        setAllHeard(false);
        setExprs({});
        setSelected(null);
        setDaylight(CHAPTERS[to].daylight);
        setPlaying(true);
      };
      setTurning(true);
      setSelected(null);
      const done = () => setTurning(false);
      if (cmd3d.current) cmd3d.current.turnPage(swap, done);
      else {
        swap();
        done();
      }
    },
    [turning],
  );
  const goNextVerse = () => {
    if (verseIdx === verses.length - 1) setEnded(true);
    else setVerseIdx((i) => i + 1);
  };
  const goPrevVerse = () => {
    setEnded(false);
    setVerseIdx((i) => Math.max(0, i - 1));
  };

  const closeIntro = () => {
    try {
      localStorage.setItem(INTRO_KEY, "1");
    } catch {
      /* 저장 안 돼도 그만 */
    }
    setIntro(false);
  };

  // ── 고른 사람 카드 ──────────────────────────────────
  const picked = useMemo(() => {
    if (!selected) return null;
    if (selected === "jesus") {
      return {
        title: "예수님",
        sub: chapter.jesusNote.sub,
        ref: chapter.jesusNote.ref,
        made: false,
      };
    }
    const c = CROWD.find((p) => p.id === selected);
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
        ref: undefined,
        made: true,
      };
    return null;
  }, [selected, walkers, chapter]);

  const dl = DAYLIGHTS.find((d) => d.id === daylight) ?? DAYLIGHTS[0];

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/bible/story");
  };


  return (
    <div className="dio-root">
      {failed ? (
        <div className="dio3-loading">
          이 기기에서는 3D 마을을 열 수 없어요. 다른 브라우저나 기기에서 열어 주세요.
        </div>
      ) : (
        <Suspense
          fallback={<div className="dio3-loading">3D 마을을 짓고 있어요…</div>}
        >
          <Stage3D
            board={chapter.board}
            crowd={CROWD}
            walkers={walkers}
            exprs={exprs}
            bubbles={bubbles}
            selected={selected}
            jesusSpeaking={jesusSpeaking}
            stageProps={stageProps}
            turning={turning}
            daylight={daylight}
            onPick={setSelected}
            onFail={() => setFailed(true)}
            cmdRef={cmd3d}
          />
        </Suspense>
      )}

      {/* 틸트시프트 — 위아래 가장자리를 살짝 흐려 작은 모형처럼 */}
      <div className="dio-tilt dio-tilt--top" aria-hidden />
      <div className="dio-tilt dio-tilt--bottom" aria-hidden />

      {/* ── 위: 돌아가기 · 장면 이름 · 의견 */}
      <div className="dio-top">
        <button
          type="button"
          className="dio-btn dio-btn--round"
          onClick={goBack}
          aria-label="돌아가기"
        >
          <span className="material-icons-round">arrow_back</span>
        </button>
        <div className="dio-title">
          <span className="material-icons-round dio-title__icon">
            menu_book
          </span>
          <div>
            <b>{rangeOf(chapter)}</b>
            <span>{chapter.title} · 살아 있는 성경 마을</span>
          </div>
          <em className="dio-beta">시험판</em>
        </div>
        <div className="dio-top__right">
          <button
            type="button"
            className="dio-btn dio-btn--round"
            onClick={() => setIntro(true)}
            aria-label="이 화면 안내"
          >
            <span className="material-icons-round">help_outline</span>
          </button>
          <button
            type="button"
            className="dio-btn dio-btn--feedback"
            onClick={() => navigate(feedbackHref("/bible/diorama"))}
          >
            <span className="material-icons-round">rate_review</span>
            의견 보내기
          </button>
        </div>
      </div>

      {quest && (
        <div className={`dio-quest${allHeard ? " is-done" : ""}`}>
          <span className="material-icons-round">
            {allHeard ? "check_circle" : "hearing"}
          </span>
          {allHeard ? quest.done : quest.label}
          <b>
            {heard.size}/{quest.verses.length}
          </b>
        </div>
      )}

      {/* ── 오른쪽: 작은 지도 + 확대 */}
      <div className="dio-side">
        <div className="dio-zoom">
          <button
            type="button"
            className="dio-btn dio-btn--round"
            onClick={() => cmd3d.current?.zoom(1.3)}
            aria-label="크게 보기"
          >
            <span className="material-icons-round">add</span>
          </button>
          <button
            type="button"
            className="dio-btn dio-btn--round"
            onClick={() => cmd3d.current?.zoom(1 / 1.3)}
            aria-label="작게 보기"
          >
            <span className="material-icons-round">remove</span>
          </button>
          <button
            type="button"
            className="dio-btn dio-btn--round"
            onClick={() => setSelected("jesus")}
            aria-label="예수님 계신 곳으로"
          >
            <span className="material-icons-round">my_location</span>
          </button>
          <button
                type="button"
                className="dio-btn dio-btn--round"
                onClick={() => cmd3d.current?.rotate(-0.45)}
                aria-label="왼쪽으로 돌려 보기"
              >
                <span className="material-icons-round">rotate_left</span>
              </button>
              <button
                type="button"
                className="dio-btn dio-btn--round"
                onClick={() => cmd3d.current?.rotate(0.45)}
                aria-label="오른쪽으로 돌려 보기"
              >
                <span className="material-icons-round">rotate_right</span>
              </button>
              <button
                type="button"
                className="dio-btn dio-btn--round"
                onClick={() =>
                  setDaylight(
                    DAYLIGHTS[(DAYLIGHTS.indexOf(dl) + 1) % DAYLIGHTS.length]
                      .id,
                  )
                }
                aria-label={`햇빛 바꾸기 — 지금 ${dl.label}`}
                title={dl.label}
              >
                <span className="material-icons-round">{dl.icon}</span>
              </button>
        </div>
      </div>

      {/* ── 아래: 고른 사람 카드 + 말씀 자막 */}
      <div className={`dio-bottom${turning ? " is-turning" : ""}`}>
        {picked && (
          <div className="dio-card" role="status">
            <div className="dio-card__head">
              <b>{picked.title}</b>
              {picked.made && (
                <span className="dio-card__tag">상상으로 그린 사람</span>
              )}
              <button
                type="button"
                className="dio-card__x"
                onClick={() => setSelected(null)}
                aria-label="닫기"
              >
                <span className="material-icons-round">close</span>
              </button>
            </div>
            <p>{picked.sub}</p>
            {picked.ref && <span className="dio-card__ref">{picked.ref}</span>}
          </div>
        )}

        {ended && !turning && (
          <div className="dio-next" role="status">
            <span className="material-icons-round dio-next__icon">
              auto_stories
            </span>
            <div className="dio-next__txt">
              <small>{chapter.title} 이야기를 다 들었어요</small>
              <b>
                다음 이야기 · {nextChapter.title}
                <span>{rangeOf(nextChapter)}</span>
              </b>
            </div>
            <button
              type="button"
              className="dio-next__go"
              onClick={() => turnPage(nextChapterIdx)}
            >
              책장 넘기기
              <span className="material-icons-round">arrow_forward</span>
            </button>
          </div>
        )}
        <div
          className={`dio-caption${verse.speaker === "jesus" ? " is-jesus" : ""}`}
          aria-live="polite"
        >
          <div className="dio-caption__meta">
            <span className="dio-caption__ref">
              {chapter.book} {chapter.ch}:{verse.v}
            </span>
            <span className="dio-caption__who">
              {verse.speaker === "jesus" ? "예수님의 말씀" : "그때"}
            </span>
            <span className="dio-caption__dots" aria-hidden>
              {verses.map((v, i) => (
                <i
                  key={v.v}
                  className={
                    i === verseIdx
                      ? "is-now"
                      : heard.has(v.v) || i < verseIdx
                        ? "is-past"
                        : ""
                  }
                />
              ))}
            </span>
          </div>
          <p key={verseIdx} className="dio-caption__text">
            {verse.text}
          </p>
          <div className="dio-caption__ctrl">
            <button
              type="button"
              className="dio-btn dio-btn--round"
              onClick={goPrevVerse}
              disabled={verseIdx === 0}
              aria-label="앞 절"
            >
              <span className="material-icons-round">chevron_left</span>
            </button>
            <button
              type="button"
              className="dio-btn dio-btn--round dio-btn--main"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "멈추기" : "이어 듣기"}
            >
              <span className="material-icons-round">
                {playing ? "pause" : "play_arrow"}
              </span>
            </button>
            <button
              type="button"
              className="dio-btn dio-btn--round"
              onClick={goNextVerse}
              aria-label="다음 절"
            >
              <span className="material-icons-round">chevron_right</span>
            </button>
            <button
              type="button"
              className="dio-btn dio-btn--round dio-caption__book"
              onClick={() => turnPage(nextChapterIdx)}
              disabled={turning}
              aria-label={`다음 이야기로 — ${nextChapter.title}`}
              title={`다음 이야기 · ${nextChapter.title}`}
            >
              <span className="material-icons-round">auto_stories</span>
            </button>
          </div>
        </div>
      </div>


      {/* ── 처음 안내 */}
      {intro && (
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
              갈릴리 바닷가 언덕, 예수님이 무리에게 복에 대해 가르치시는
              날이에요. 마을을 거닐듯 이곳저곳 둘러보세요. 이야기가 끝나면
              책장을 넘겨 다음 이야기로 이어져요.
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
            </ul>
            <p className="dio-intro__note">
              아래 자막의 말씀은 개역개정 그대로예요. 마을 사람들의 말풍선은
              장면을 위해 상상으로 쓴 말이에요. 예수님은 얼굴을 그리지 않고
              뒷모습으로만 모셨어요.
            </p>
            <button
              type="button"
              className="dio-intro__go"
              onClick={closeIntro}
            >
              둘러보기
            </button>
          </div>
        </div>
      )}

      {allHeard && !intro && (
        <AllHeardToast
          onFeedback={() => navigate(feedbackHref("/bible/diorama"))}
          onStory={() => navigate("/bible/story/sermon")}
        />
      )}
    </div>
  );
}

function AllHeardToast({
  onFeedback,
  onStory,
}: {
  onFeedback: () => void;
  onStory: () => void;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="dio-toast" role="status">
      <b>여덟 가지 복을 모두 들었어요</b>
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
        <button type="button" className="dio-toast__btn" onClick={onStory}>
          이야기로 읽기
        </button>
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
