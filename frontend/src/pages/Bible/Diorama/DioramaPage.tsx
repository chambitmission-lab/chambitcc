// 성경 속 그 자리(/bible/diorama) — 읽던 말씀의 그 자리에 잠깐 앉아 보는 짧은 한 편.
//
//   시작 화면(제목·단추 하나) → 낭독을 따라 카메라가 움직인다 → 결정적 순간에 한 번 손을 내민다 → 마음에 남은 한 절
//
// - 사람은 얼굴 없는 나무 인형. 예수님은 뒷모습으로만 모시고, 말씀은 개역개정 그대로 읽고 띄운다.
// - 시계는 낭독 하나(useNarration). 자막·소품(propsAt)·카메라(shots)가 모두 그 시각을 본다.
// - 걷기·사람 누르기는 다 들은 뒤 '둘러보기'에서만.
//
// 이 파일은 상태를 잇는 일만 한다 — 이야기별 내용은 stories/, 화면 조각은 ui/, 3D 는 three/ 에 있다.
// 함께 듣는 성도(useDioramaTogether)는 지금 화면에서 쓰지 않는다 — 시간을 맞춰 모이는 자리가 생기면 다시 잇는다.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getDioramaBread, takeDioramaBread } from "../../../api/bibleDioramaBread";
import { countDiorama } from "../../../api/bibleDioramaUsage";
import { bibleDioramaKeys } from "../../../hooks/queryKeys";
import { feedbackHref } from "../../../utils/feedbackContext";
import { safeStorage } from "../../../utils/safeStorage";
import { tokenStore } from "../../../utils/tokenStore";
import { pickedOf } from "./picked";
import { WALKERS, buildCrowd, type Expr } from "./scene";
import { createDioramaSound, type DioramaSound } from "./sound";
import { CHAPTERS } from "./stories";
import { blessingText } from "./stories/blessings";
import type { Stage3DCmd } from "./three/stage/types";
import type { Verse } from "./types";
import { EndCard } from "./ui/EndCard";
import { FilmBar, type Moment } from "./ui/FilmBar";
import { FreeBar } from "./ui/FreeBar";
import { TitleCard } from "./ui/TitleCard";
import { useBubbles } from "./useBubbles";
import { savedRobe } from "./useMeDoll";
import { useNarration } from "./useNarration";
import "./Diorama.css";

// three.js 는 이 화면에 들어올 때만 내려받는다
const Stage3D = lazy(() => import("./three/Stage3D"));

// 소리를 끈 것을 기기에 기억한다
const SOUND_KEY = "diorama-sound-off-v1";
const CROWD = buildCrowd();
const NO_WALKERS: typeof WALKERS = [];
/** 손을 내민 뒤 이어 읽기까지(초) — 떡이 무릎에 놓이는 걸 보고, 절을 다 하고 */
const ACT_WAIT = { bread: 4, bow: 4.4 };
/** 떡에 담긴 인사를 읽을 틈(ms) — 그 뒤에 옆 사람에게 건넬 차례가 온다 */
const GREET_MS = 4600;
/** 건넨 떡이 옆으로 번지는 걸 볼 틈(초) · 건네지 않고 두면 이만큼 뒤 이어진다 */
const PASS_WAIT = 6;
const PASS_AUTO_MS = 20000;
/** 전해졌다는 소식을 이미 본 떡 */
const DELIVERED_KEY = "diorama-delivered-v1";
/** 제자가 다 오지 못해도 이만큼 기다렸으면 단추를 연다 */
const ACT_LATE_MS = 3500;
/** 단추를 누르지 않아도 이만큼 지나면 저절로 이어진다 — 못 본 사람이 여기서 멈춰 있지 않게 */
const ACT_AUTO_MS = 8000;

export default function DioramaPage() {
  const navigate = useNavigate();
  const cmd3d = useRef<Stage3DCmd | null>(null);
  // 주소에 ?ch=walking 처럼 이야기 id 를 주면 그 이야기부터 연다
  const [params, setParams] = useSearchParams();
  const [chapterIdx, setChapterIdx] = useState(() =>
    Math.max(0, CHAPTERS.findIndex((c) => c.id === params.get("ch"))),
  );
  const chapter = CHAPTERS[chapterIdx];
  const next = CHAPTERS[chapterIdx + 1] ?? null;
  // WebGL 을 못 쓰는 기기 — 3D 무대 대신 안내
  const [failed, setFailed] = useState(false);
  const [stageReady, setStageReady] = useState(false);
  const [turning, setTurning] = useState(false);
  const [free, setFree] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [soundOff, setSoundOff] = useState(() => !!safeStorage.get(SOUND_KEY));
  const n = useNarration(chapter, soundOff);
  const { verse } = n;
  // 마을 사람의 혼잣말은 둘러볼 때만 — 낭독 위에 다른 말을 얹지 않는다
  const { bubbles } = useBubbles(free ? WALKERS : NO_WALKERS);
  const [robe] = useState(savedRobe);
  const me = useMemo(() => ({ robe }), [robe]);
  // 둘러보다 걸으면 일어선다
  const [walked, setWalked] = useState(false);

  useEffect(() => {
    countDiorama(chapter.id, "open");
  }, [chapter.id]);
  useEffect(() => {
    if (n.ended) countDiorama(chapter.id, "end");
  }, [n.ended, chapter.id]);

  // ── 결정적 순간 — 절을 다 읽고, 제자가 내 앞에 와 섰을 때 단추를 연다
  const [actReady, setActReady] = useState(false);
  const onActReady = useCallback(() => setActReady(true), []);
  useEffect(() => {
    if (!n.holding) return;
    const t = window.setTimeout(() => setActReady(true), chapter.act?.kind === "bow" ? 900 : ACT_LATE_MS);
    return () => window.clearTimeout(t);
  }, [n.holding, chapter.act]);
  // 떡을 받은 뒤 — greet 떡에 담긴 인사 → offer 옆 사람에게 건넬 차례 → done 건넸다
  const give = chapter.act?.give;
  const [step, setStep] = useState<"greet" | "offer" | "done" | null>(null);
  const [greeting, setGreeting] = useState<string | null>(null);
  const table = useQuery({
    queryKey: bibleDioramaKeys.bread(),
    queryFn: getDioramaBread,
    enabled: !!give,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    retry: false,
  }).data;
  const waitingBread = table?.waiting ?? null;
  const actNow = n.holding && actReady && !step ? (chapter.act ?? null) : null;
  const { act: narrationAct } = n;
  const doAct = useCallback(
    (byHand: boolean) => {
      const kind = chapter.act?.kind;
      if (!kind) return;
      if (byHand) countDiorama(chapter.id, "act");
      setActReady(false);
      if (chapter.act?.give) {
        setGreeting(blessingText(waitingBread?.blessing));
        setStep("greet");
        // 못 받아도 이야기는 그대로 간다 — 떡은 다음 사람 몫으로 남는다
        if (waitingBread && tokenStore.getAccess()) void takeDioramaBread(waitingBread.id).catch(() => {});
        return;
      }
      if (kind === "bow") cmd3d.current?.gesture("bow");
      narrationAct(ACT_WAIT[kind]);
    },
    [chapter, narrationAct, waitingBread],
  );
  useEffect(() => {
    if (step !== "greet" && step !== "offer") return;
    const t =
      step === "greet"
        ? window.setTimeout(() => setStep("offer"), GREET_MS)
        : window.setTimeout(() => narrationAct(0), PASS_AUTO_MS);
    return () => window.clearTimeout(t);
  }, [step, narrationAct]);
  const onGave = useCallback(() => {
    countDiorama(chapter.id, "give");
    setStep("done");
    narrationAct(PASS_WAIT);
  }, [chapter.id, narrationAct]);
  const moment = useMemo<Moment | null>(() => {
    if (!step || !give || verse.v !== chapter.act?.v) return null;
    if (step === "greet")
      return greeting
        ? { key: step, small: "앞서 앉았던 성도가 이 떡에 담은 인사", text: greeting }
        : { key: step, small: "제자가 건넨 떡", text: "내 무릎에도 떡이 놓였어요" };
    const small = "상상으로 더한 장면";
    if (step === "done") return { key: step, small, text: give.done };
    return {
      key: step,
      small,
      text: give.line,
      button: { label: give.label, onClick: () => cmd3d.current?.passBread() },
    };
  }, [step, give, greeting, verse.v, chapter.act]);
  const waiting = actNow !== null;
  useEffect(() => {
    if (!waiting) return;
    const t = window.setTimeout(() => doAct(false), ACT_AUTO_MS);
    return () => window.clearTimeout(t);
  }, [waiting, doAct]);

  // ── 둘레 소리 — 바람·물결. 낭독하는 동안에는 잦아든다
  const soundRef = useRef<DioramaSound | null>(null);
  useEffect(() => {
    const s = createDioramaSound();
    soundRef.current = s;
    s.setMuted(!!safeStorage.get(SOUND_KEY));
    return () => {
      s.dispose();
      soundRef.current = null;
    };
  }, []);
  const windNow = n.started ? chapter.windAt?.(verse.v) : undefined;
  const crowdNow = n.started ? (chapter.crowdAt?.(verse.v, n.quarter) ?? 0) : 0;
  useEffect(() => {
    soundRef.current?.setCrowd(crowdNow);
  }, [crowdNow]);
  useEffect(() => {
    const s = soundRef.current;
    if (!s) return;
    // 떡을 받고 건네는 동안은 낭독이 멈춰 있다 — 둘레 소리가 살아난다
    s.setSpeaking(n.playing && !n.holding);
    s.setWind(windNow);
    s.setPaused(turning);
  }, [n.playing, n.holding, windNow, turning]);
  const toggleSound = () => {
    const off = !soundOff;
    setSoundOff(off);
    if (off) safeStorage.set(SOUND_KEY, "1");
    else safeStorage.remove(SOUND_KEY);
    soundRef.current?.setMuted(off);
    if (!off) soundRef.current?.unlock();
  };
  const onListen = useCallback((near: number, shore: number) => {
    soundRef.current?.setPlace(near, shore);
  }, []);
  const onStep = useCallback((near: number) => soundRef.current?.step(near), []);
  const onMeBread = useCallback(() => soundRef.current?.knock(), []);

  // ── 무대에 넘길 것
  const stageProps = useMemo(
    () => (n.started ? (chapter.propsAt?.(verse.v, n.quarter) ?? []) : (chapter.propsAt?.(chapter.verses[0].v, 0) ?? [])),
    [chapter, n.started, verse.v, n.quarter],
  );
  const exprs = useMemo<Record<string, Expr>>(() => {
    if (!n.started || !chapter.tearAt?.includes(verse.v)) return {};
    // 앞줄 한 사람이 고개를 숙였다가, 절이 끝날 무렵 든다
    const one = CROWD.filter((c) => !c.name)[4];
    return { [one.id]: n.quarter < 0.75 ? "tear" : "joy" };
  }, [chapter, n.started, verse.v, n.quarter]);
  // 머리 위 이름표 — 이름 있는 사람(제자)과, 지금 연출에 나온 같은 인물의 다른 인형
  const nameTags = useMemo(() => {
    const tags = CROWD.flatMap((c) => (c.name ? [{ id: c.id, name: c.name }] : []));
    for (const s of chapter.standIns ?? []) {
      const name = CROWD.find((c) => c.id === s.of)?.name;
      if (name && (!s.when || stageProps.includes(s.when))) tags.push({ id: s.id, name });
    }
    return tags;
  }, [chapter, stageProps]);
  const picked = useMemo(
    () => (free ? pickedOf(selected, { chapter, crowd: CROWD, walkers: WALKERS, peers: [] }) : null),
    [free, selected, chapter],
  );
  const onMeAt = useCallback((_x: number, _z: number, walking: boolean) => setWalked(walking), []);

  // ── 시작 화면의 떡 소식 — 내 떡이 전해졌으면 그 소식을 먼저(한 번만)
  const [seenId] = useState(() => safeStorage.get(DELIVERED_KEY));
  const deliveredId = table?.delivered ? String(table.delivered.id) : null;
  const news = !give
    ? null
    : deliveredId && deliveredId !== seenId
      ? "지난번에 건넨 떡이 다른 성도에게 전해졌어요"
      : waitingBread
        ? "앞서 앉은 성도가 떡을 남겨 두었어요"
        : null;

  // ── 흐름
  const start = () => {
    if (deliveredId) safeStorage.set(DELIVERED_KEY, deliveredId);
    setStep(null);
    soundRef.current?.unlock();
    countDiorama(chapter.id, "start");
    setActReady(false);
    n.start();
  };
  const seek = (i: number) => {
    setStep(null);
    setActReady(false);
    n.seek(i);
  };
  const goNext = () => {
    if (!next || turning) return;
    const swap = () => {
      setChapterIdx(chapterIdx + 1);
      n.reset();
      setActReady(false);
      setStep(null);
      setWalked(false);
      setParams({ ch: next.id }, { replace: true });
    };
    setTurning(true);
    const done = () => setTurning(false);
    if (cmd3d.current) cmd3d.current.turnPage(swap, done);
    else {
      swap();
      done();
    }
  };
  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/bible/story");
  };
  const makeCard = (v: Verse) => {
    countDiorama(chapter.id, "card");
    navigate("/bible/photo-verse", {
      state: { presetVerse: { text: v.text, refLabel: `${chapter.book} ${chapter.ch}:${v.v}` } },
    });
  };

  const phase = turning ? "turn" : free ? "free" : n.ended ? "end" : n.started ? "film" : "title";

  return (
    <div className={`dio-root is-${phase}`}>
      {failed ? (
        <div className="dio3-loading">
          이 기기에서는 3D 장면을 열 수 없어요. 다른 브라우저나 기기에서 열어 주세요.
        </div>
      ) : (
        <Suspense fallback={null}>
          <Stage3D
            story={chapter.id}
            board={chapter.board}
            film={free ? null : chapter}
            clock={n.clock}
            aside={n.ended}
            acted={n.acted || step !== null}
            passing={step === "done" || (step === "offer" && n.holding) ? step : undefined}
            onGave={onGave}
            onActReady={onActReady}
            onReady={() => setStageReady(true)}
            me={me}
            meSeated={!chapter.standing && !walked}
            onListen={onListen}
            onStep={onStep}
            onMeBread={onMeBread}
            onMeAt={onMeAt}
            crowd={CROWD}
            walkers={WALKERS}
            nameTags={nameTags}
            exprs={exprs}
            bubbles={bubbles}
            selected={free ? selected : null}
            jesusSpeaking={verse.speaker === "jesus" && n.started && n.playing && !n.holding}
            stageProps={stageProps}
            turning={turning}
            daylight={chapter.daylight}
            onPick={setSelected}
            onFail={() => setFailed(true)}
            cmdRef={cmd3d}
          />
        </Suspense>
      )}
      {!failed && <div className={`dio-curtain${stageReady ? " is-open" : ""}`} aria-hidden />}
      <div className="dio-shade" aria-hidden />

      <div className="dio-top">
        <button type="button" className="dio-btn" onClick={goBack} aria-label="돌아가기">
          <span className="material-icons-round">arrow_back</span>
        </button>
        {!failed && (
          <button
            type="button"
            className="dio-btn"
            onClick={toggleSound}
            aria-label={soundOff ? "소리 켜기" : "소리 끄기"}
            aria-pressed={soundOff}
          >
            <span className="material-icons-round">{soundOff ? "volume_off" : "volume_up"}</span>
          </button>
        )}
      </div>

      {!failed && phase === "title" && (
        <TitleCard chapter={chapter} news={news} ready={stageReady && n.settled} onStart={start} />
      )}
      {!failed && phase === "film" && (
        <FilmBar
          chapter={chapter}
          verse={verse}
          verseIdx={n.verseIdx}
          playing={n.playing}
          act={actNow}
          moment={moment}
          onAct={() => doAct(true)}
          onPrev={() => seek(n.verseIdx - 1)}
          onNext={() => seek(n.verseIdx + 1)}
          onToggle={n.toggle}
        />
      )}
      {!failed && phase === "end" && (
        <EndCard
          key={chapter.id}
          chapter={chapter}
          next={next}
          bread={give ? (table ?? null) : null}
          loggedIn={!!tokenStore.getAccess()}
          onCard={makeCard}
          onLogin={() => navigate("/login")}
          onSaved={() => countDiorama(chapter.id, "note")}
          onNext={goNext}
          onLookAround={() => setFree(true)}
          onAgain={start}
          onFeedback={() => navigate(feedbackHref("/bible/diorama"))}
        />
      )}
      {!failed && phase === "free" && (
        <FreeBar
          picked={picked}
          onClose={() => setSelected(null)}
          onDone={() => {
            setSelected(null);
            setFree(false);
          }}
        />
      )}
    </div>
  );
}
