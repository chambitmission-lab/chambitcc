// 살아 있는 성경 마을 — 시험판(3D 전용). 갈릴리 바닷가를 작은 모형(미니어처)처럼 지은 3D 무대 위에서 성경 이야기를 장마다 펼친다.
//
// - 사람은 얼굴 없는 나무 인형. 예수님은 뒷모습으로만 모시고, 말씀은 아래 자막에 개역개정 그대로 띄운다.
// - 마을 사람은 길을 따라 걷고 가끔 혼잣말을 한다(상상 대사 — 화면에도 밝힌다).
// - 이야기가 끝나면 책장을 넘겨 다음 이야기(다른 무대 판)로.
// 성도 의견을 듣기 위한 시험판이라 '의견 보내기'를 늘 위에 둔다.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { WALKERS, buildCrowd, isKid, type Expr, type Said } from "./scene";
import { feedbackHref } from "../../../utils/feedbackContext";
import { CHAPTERS, rangeOf } from "./chapters";
import type { Daylight, MeGesture, Stage3DCmd } from "./three/Stage3D";
import { useDioramaTogether } from "./useDioramaTogether";
import "./Diorama.css";

// three.js 는 이 화면에 들어올 때만 내려받는다
const Stage3D = lazy(() => import("./three/Stage3D"));
const DAYLIGHTS: { id: Daylight; label: string; icon: string }[] = [
  { id: "noon", label: "한낮", icon: "light_mode" },
  { id: "evening", label: "저녁", icon: "wb_twilight" },
  { id: "morning", label: "아침", icon: "wb_sunny" },
  { id: "night", label: "밤", icon: "dark_mode" },
];

const INTRO_KEY = "diorama-intro-seen-v1";
// 내 인형 — 성경 속 인물이 아니라 "오늘 이 말씀을 듣는 나". 옛 옷빛과 다른 또렷한 색으로 구분한다
const ME_ROBE_KEY = "diorama-me-robe-v1";
// 내 인형 패널 펼침 여부 — 고른 대로 기억한다. 처음엔 넓은 화면만 펼쳐 둔다(휴대폰에선 장면을 가린다)
const ME_OPEN_KEY = "diorama-me-open-v1";
const ME_ROBES = [
  { color: "#3182f6", label: "파랑" },
  { color: "#e0655a", label: "다홍" },
  { color: "#3fa37a", label: "초록" },
  { color: "#e2a93b", label: "노랑" },
  { color: "#8b6fc9", label: "보라" },
];
const ME_GESTURES: { id: MeGesture; label: string; icon: string }[] = [
  { id: "amen", label: "아멘", icon: "volunteer_activism" },
  { id: "pray", label: "기도", icon: "self_improvement" },
  { id: "praise", label: "찬양", icon: "music_note" },
];
const CROWD = buildCrowd();
const NO_GESTURES: Record<MeGesture, number> = {
  amen: 0,
  pray: 0,
  praise: 0,
  joy: 0,
};
/** "함께 아멘" 띠가 떠 있는 시간 */
const WAVE_MS = 3200;
let saidSeq = 0;
const BUBBLE_FADE = 360;

export default function DioramaPage() {
  const walkers = WALKERS;
  const cmd3d = useRef<Stage3DCmd | null>(null);
  // 주소에 ?ch=feeding 처럼 이야기 id 를 주면 그 이야기부터 연다
  const [params] = useSearchParams();
  const startIdx = Math.max(
    0,
    CHAPTERS.findIndex((c) => c.id === params.get("ch")),
  );
  const [daylight, setDaylight] = useState<Daylight>(
    CHAPTERS[startIdx].daylight,
  );
  // WebGL 을 못 쓰는 기기 — 3D 무대 대신 안내
  const [failed, setFailed] = useState(false);
  const navigate = useNavigate();
  // 이야기(장) — 끝까지 들으면 책장을 넘겨 다음 이야기로
  const [chapterIdx, setChapterIdx] = useState(startIdx);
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
  const [meRobe, setMeRobe] = useState(() => {
    try {
      const saved = localStorage.getItem(ME_ROBE_KEY);
      if (saved && ME_ROBES.some((r) => r.color === saved)) return saved;
    } catch {
      /* 저장소를 못 써도 기본 색으로 */
    }
    return ME_ROBES[0].color;
  });
  const [meWalked, setMeWalked] = useState(false);
  const [meOpen, setMeOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(ME_OPEN_KEY);
      if (saved) return saved === "1";
    } catch {
      /* 저장소를 못 쓰면 화면 폭대로 */
    }
    return window.matchMedia?.("(min-width: 641px)").matches ?? true;
  });
  const toggleMe = () => {
    const next = !meOpen;
    setMeOpen(next);
    try {
      localStorage.setItem(ME_OPEN_KEY, next ? "1" : "0");
    } catch {
      /* 저장 안 돼도 그만 */
    }
  };
  // 내 인형은 이야기마다 선다(WebGL 을 못 쓰는 기기만 빼고)
  const meOn = !failed;
  const me = useMemo(() => (meOn ? { robe: meRobe } : null), [meOn, meRobe]);
  // 내 인형이 가려는 자리 — 함께 듣는 성도에게 알린다(판에 서고 난 뒤부터)
  const meAt = useRef<[number, number]>([0, 0]);
  const [mePlaced, setMePlaced] = useState(false);
  // 이 이야기를 듣는 동안 내가 한 몸짓 수 — 끝난 뒤 여운 카드에
  const [myGestures, setMyGestures] = useState<Record<MeGesture, number>>(
    NO_GESTURES,
  );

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
    if (v.speaker === "jesus" && chapter.reactions.length) {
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
        setMePlaced(false);
        setMyGestures(NO_GESTURES);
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
  // ── 함께 듣는 성도 — 같은 장면에 선 다른 인형(자리·몸짓 신호만 오간다)
  const together = useDioramaTogether({
    scene: meOn && mePlaced && !failed ? chapter.id : null,
    robe: meRobe,
    at: meAt,
    onGesture: (id, g) => {
      cmd3d.current?.peerGesture(id, g);
      if (g === "amen") say(`peer:${id}`, "아멘", 1500);
    },
  });
  const { sendMove, sendGesture } = together;
  const onMeAt = useCallback(
    (x: number, z: number, walked: boolean) => {
      meAt.current = [x, z];
      if (walked) {
        setMeWalked(true);
        sendMove(x, z);
      } else setMePlaced(true);
    },
    [sendMove],
  );

  // 함께 아멘 — 몇 초 사이 여럿이 아멘하면 잠깐 띠를 띄운다
  const { amenWave, echo } = together;
  const [waveShown, setWaveShown] = useState<number | null>(null);
  useEffect(() => {
    if (!amenWave) return;
    setWaveShown(amenWave.key);
    const t = window.setTimeout(() => setWaveShown(null), WAVE_MS);
    return () => window.clearTimeout(t);
  }, [amenWave]);
  // 여운 — 이야기를 다 들은 뒤: 오늘 함께 들은 수·아멘 수·내가 한 몸짓
  const myLine = (
    [
      ["amen", "아멘"],
      ["pray", "기도"],
      ["praise", "찬양"],
    ] as const
  )
    .filter(([g]) => myGestures[g] > 0)
    .map(([g, label]) => `${label} ${myGestures[g]}번`)
    .join(" · ");
  // 혼자일 때는 사람 수 줄을 띄우지 않는다(서버가 다시 켜지면 0부터 세므로 "처음"이라 단정하지 않는다)
  const echoHeard =
    echo && echo.heard >= 2
      ? `오늘 이 말씀을 ${echo.heard}명이 함께 들었어요`
      : "";
  const echoAmens =
    echo && echo.amens > 0 ? `아멘이 ${echo.amens}번 올라갔어요` : "";
  const showEcho = meOn && !!(echoHeard || echoAmens || myLine);

  const pickRobe = (color: string) => {
    setMeRobe(color);
    try {
      localStorage.setItem(ME_ROBE_KEY, color);
    } catch {
      /* 저장 안 돼도 그만 */
    }
  };
  const doGesture = (g: MeGesture) => {
    cmd3d.current?.gesture(g);
    sendGesture(g);
    setMyGestures((m) => ({ ...m, [g]: m[g] + 1 }));
    if (g === "amen") say("me", "아멘", 1500);
  };
  // 기뻐하기는 모두 배불리 먹은 뒤(20절~)에만 — 말씀 도중에는 아멘·기도·찬양만
  //  (물 위를 걸으심은 바람이 그치고 제자들이 절한 33절부터)
  const joyOpen =
    stageProps.includes("bread") || stageProps.includes("worship");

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
    if (selected === "me") {
      return {
        title: "나",
        sub: "오늘 이 말씀을 듣는 나예요. 성경 속 인물이 아니라, 무리 곁에서 함께 듣는 자리예요.",
        ref: undefined,
        made: false,
      };
    }
    if (selected.startsWith("peer:")) {
      if (!together.peers.some((q) => `peer:${q.id}` === selected)) return null;
      return {
        title: "함께 듣는 성도",
        sub: "지금 이 장면에서 같은 말씀을 함께 듣고 있는 참빛 성도예요. 누구인지는 서로 보이지 않아요.",
        ref: undefined,
        made: false,
      };
    }
    // 물 위에 내려선 베드로도 같은 베드로
    const cid = selected === "sea-peter" ? "peter" : selected;
    const c = CROWD.find((p) => p.id === cid);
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
  }, [selected, walkers, chapter, together.peers]);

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
            me={me}
            peers={together.peers}
            onMeAt={onMeAt}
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

      {/* ── 왼쪽: 내 인형 — 찾기 · 몸짓 · 옷 색 */}
      {meOn && !turning && !intro && !failed && (
        <div className={`dio-me${meOpen ? "" : " is-folded"}`}>
          <div className="dio-me__head">
            <button
              type="button"
              className="dio-me__find"
              onClick={() => setSelected("me")}
              aria-label="내가 있는 곳으로"
            >
              <span className="material-icons-round">person</span>나
            </button>
            <button
              type="button"
              className="dio-me__fold"
              onClick={toggleMe}
              aria-expanded={meOpen}
              aria-label={meOpen ? "몸짓 패널 접기" : "몸짓 패널 펼치기"}
            >
              <span className="material-icons-round">
                {meOpen ? "expand_less" : "expand_more"}
              </span>
            </button>
          </div>
          {meOpen && !meWalked && (
            <p className="dio-me__hint">땅을 누르면 그리로 걸어가요</p>
          )}
          {meOpen && (
          <>
          <p className="dio-me__with">
            {!together.loggedIn
              ? "로그인하면 함께 듣는 성도가 보여요"
              : together.total > 0
                ? <>지금 <b>{together.total}명</b>과 함께 들어요</>
                : "지금은 혼자 듣고 있어요"}
          </p>
          <div className="dio-me__acts">
            {ME_GESTURES.map((g) => (
              <button
                key={g.id}
                type="button"
                className="dio-me__act"
                onClick={() => doGesture(g.id)}
              >
                <span className="material-icons-round">{g.icon}</span>
                {g.label}
              </button>
            ))}
            {joyOpen && (
              <button
                type="button"
                className="dio-me__act is-joy"
                onClick={() => doGesture("joy")}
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
                className={`dio-me__robe${r.color === meRobe ? " is-on" : ""}`}
                style={{ background: r.color }}
                onClick={() => pickRobe(r.color)}
                aria-label={`옷 색 ${r.label}`}
                aria-pressed={r.color === meRobe}
              />
            ))}
          </div>
          </>
          )}
        </div>
      )}

      {meOn && !turning && amenWave && waveShown === amenWave.key && (
        <div key={amenWave.key} className="dio-wave" role="status">
          <span className="material-icons-round">volunteer_activism</span>
          {amenWave.n}명이 함께 아멘했어요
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

        {ended && !turning && showEcho && (
          <div className="dio-echo" role="status">
            <span className="material-icons-round dio-echo__icon">
              favorite
            </span>
            <div className="dio-echo__txt">
              {echoHeard && <b>{echoHeard}</b>}
              {echoAmens && <span>{echoAmens}</span>}
              {myLine && <span>나는 {myLine}</span>}
            </div>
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
              <li>
                <span className="material-icons-round">directions_walk</span>
                땅을 누르면 내가 걸어가요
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
