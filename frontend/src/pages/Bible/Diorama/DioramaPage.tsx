// 살아 있는 성경 마을 — 시험판(3D 전용). 갈릴리 바닷가를 작은 모형(미니어처)처럼 지은 3D 무대 위에서 성경 이야기를 장마다 펼친다.
//
// - 사람은 얼굴 없는 나무 인형. 예수님은 뒷모습으로만 모시고, 말씀은 아래 자막에 개역개정 그대로 띄운다.
// - 마을 사람은 길을 따라 걷고 가끔 혼잣말을 한다(상상 대사 — 화면에도 밝힌다).
// - 이야기가 끝나면 책장을 넘겨 다음 이야기(다른 무대 판)로.
// 성도 의견을 듣기 위한 시험판이라 '의견 보내기'를 늘 위에 둔다.
//
// 이 파일은 상태를 잇는 일만 한다 — 이야기별 내용은 stories/, 화면 조각은 ui/, 3D 는 three/ 에 있다.
// 이야기마다 다른 것(안내 문구·기뻐하기 여는 절·이름표)은 여기 적지 말고 Chapter(types.ts)에 적는다.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { WALKERS, buildCrowd } from "./scene";
import { feedbackHref } from "../../../utils/feedbackContext";
import { CHAPTERS } from "./stories";
import type { Daylight, MeAct, MeGesture } from "./types";
import { createDioramaSound, type DioramaSound } from "./sound";
import type { Stage3DCmd } from "./three/stage/types";
import { pickedOf } from "./picked";
import { useDioramaTogether } from "./useDioramaTogether";
import { useBubbles } from "./useBubbles";
import { useMeDoll } from "./useMeDoll";
import { useVerseNarration } from "./useVerseNarration";
import { useMyIdentity } from "../../../hooks/useProfile";
import { safeStorage } from "../../../utils/safeStorage";
import { EchoCard, MomentChip, NextCard, PickedCard } from "./ui/BottomCards";
import { CameraButtons } from "./ui/CameraButtons";
import { CaptionBar } from "./ui/CaptionBar";
import { AllHeardToast, IntroDialog } from "./ui/IntroDialog";
import { ME_GESTURES, MePanel } from "./ui/MePanel";
import { QuestChip, TopBar } from "./ui/TopBar";
import "./Diorama.css";

// three.js 는 이 화면에 들어올 때만 내려받는다
const Stage3D = lazy(() => import("./three/Stage3D"));

const INTRO_KEY = "diorama-intro-seen-v1";
// 소리를 끈 것을 기기에 기억한다(처음엔 켜 둔다 — 첫 손짓 뒤부터 들린다)
const SOUND_KEY = "diorama-sound-off-v1";
/** 떡을 받았다는 한 줄이 떠 있는 시간 */
const GIFT_MS = 7000;
const CROWD = buildCrowd();
const NO_GESTURES: Record<MeGesture, number> = {
  amen: 0,
  pray: 0,
  praise: 0,
  joy: 0,
};
/** "함께 아멘" 띠가 떠 있는 시간 */
const WAVE_MS = 3200;
/** 들어설 때 내 이름표가 떠 있는 시간 */
const GREET_MS = 6000;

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
  const quest = chapter.quest;
  const [turning, setTurning] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [intro, setIntro] = useState(() => !safeStorage.get(INTRO_KEY));
  const { bubbles, say } = useBubbles(walkers);
  const narration = useVerseNarration({
    chapter,
    crowd: CROWD,
    paused: intro || turning,
    say,
  });
  const { verse, verseIdx, playing, setPlaying, ended, heard, allHeard, exprs } = narration;
  const { goNext: goNextVerse, goPrev: goPrevVerse, reset: resetNarration } = narration;
  const { robe: meRobe, pickRobe, open: meOpen, toggle: toggleMe } = useMeDoll();
  const [meWalked, setMeWalked] = useState(false);
  // 내 인형은 이야기마다 선다(WebGL 을 못 쓰는 기기만 빼고)
  const meOn = !failed;
  const me = useMemo(() => (meOn ? { robe: meRobe } : null), [meOn, meRobe]);
  // 내 인형이 가려는 자리 — 함께 듣는 성도에게 알린다(판에 서고 난 뒤부터)
  const meAt = useRef<[number, number]>([0, 0]);
  const [mePlaced, setMePlaced] = useState(false);
  // 들어설 때(이야기마다 판에 처음 설 때) 내 인형 머리 위에 잠깐 내 이름을 띄운다 — 내 화면에만
  const { displayName } = useMyIdentity();
  const canGreet = mePlaced && !intro && !turning && !!displayName;
  const [greetedIn, setGreetedIn] = useState<string | null>(null);
  const greeting = canGreet && greetedIn !== chapter.id;
  useEffect(() => {
    if (!greeting) return;
    const id = chapter.id;
    const t = window.setTimeout(() => setGreetedIn(id), GREET_MS);
    return () => window.clearTimeout(t);
  }, [greeting, chapter.id]);
  // 이 이야기를 듣는 동안 내가 한 몸짓 수 — 끝난 뒤 여운 카드에
  const [myGestures, setMyGestures] = useState<Record<MeGesture, number>>(
    NO_GESTURES,
  );

  const jesusSpeaking = verse.speaker === "jesus" && playing && !turning;

  // ── 앉기 · 내 자리에서 보기 · 본문 속 순간(앉아서 떡 받기, 절하기)
  const [seated, setSeated] = useState(false);
  const [eye, setEye] = useState(false);
  // 떡을 받은 이야기 id(다른 이야기로 넘어가면 저절로 지난 일이 된다)와, 받았다는 한 줄을 띄울지
  const [breadIn, setBreadIn] = useState<string | null>(null);
  const [giftShown, setGiftShown] = useState(false);
  const [bowedIn, setBowedIn] = useState<string | null>(null);
  const moment = chapter.moments?.filter((m) => verse.v >= m.from).at(-1);
  const gotBread = breadIn === chapter.id && seated;

  // ── 소리 — 바람·물결, 말씀하실 때의 고요. 첫 손짓 뒤에 켜진다
  const rootRef = useRef<HTMLDivElement>(null);
  const soundRef = useRef<DioramaSound | null>(null);
  const [soundOff, setSoundOff] = useState(() => !!safeStorage.get(SOUND_KEY));
  useEffect(() => {
    const s = createDioramaSound();
    soundRef.current = s;
    s.setMuted(!!safeStorage.get(SOUND_KEY));
    const unlock = () => s.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      s.dispose();
      soundRef.current = null;
    };
  }, []);
  const windNow = chapter.windAt?.(verse.v);
  useEffect(() => {
    const s = soundRef.current;
    if (!s) return;
    s.setSpeaking(jesusSpeaking);
    s.setWind(windNow);
    s.setPaused(turning);
  }, [jesusSpeaking, windNow, turning]);
  const toggleSound = () => {
    const off = !soundOff;
    setSoundOff(off);
    if (off) safeStorage.set(SOUND_KEY, "1");
    else safeStorage.remove(SOUND_KEY);
    soundRef.current?.setMuted(off);
    if (!off) soundRef.current?.unlock();
  };
  // 듣는 자리 — 소리에 바로 넘기고, 자막 테두리 빛(가까이 설수록 밝게)에도 쓴다. 화면을 다시 그리지 않는다
  const onListen = useCallback((near: number, shore: number) => {
    soundRef.current?.setPlace(near, shore);
    rootRef.current?.style.setProperty("--dio-near", near.toFixed(2));
  }, []);
  const onMeBread = useCallback(() => {
    setBreadIn(chapter.id);
    setGiftShown(true);
    soundRef.current?.knock();
  }, [chapter.id]);
  useEffect(() => {
    if (!giftShown) return;
    const t = window.setTimeout(() => setGiftShown(false), GIFT_MS);
    return () => window.clearTimeout(t);
  }, [giftShown]);
  const stageProps = useMemo(
    () => chapter.propsAt?.(verse.v) ?? [],
    [chapter, verse.v],
  );
  // 머리 위 이름표 — 이름 있는 사람(제자)과, 지금 연출에 나온 같은 인물의 다른 인형
  const nameTags = useMemo(() => {
    const tags = CROWD.flatMap((c) =>
      c.name ? [{ id: c.id, name: c.name }] : [],
    );
    for (const s of chapter.standIns ?? []) {
      const name = CROWD.find((c) => c.id === s.of)?.name;
      if (name && (!s.when || stageProps.includes(s.when)))
        tags.push({ id: s.id, name });
    }
    return tags;
  }, [chapter, stageProps]);

  // ── 책장 넘기기 — 정면에서 모형 판을 종이처럼 넘긴다
  const nextChapterIdx = (chapterIdx + 1) % CHAPTERS.length;
  const nextChapter = CHAPTERS[nextChapterIdx];
  const turnPage = useCallback(
    (to: number) => {
      if (turning) return;
      const swap = () => {
        setChapterIdx(to);
        resetNarration();
        setSelected(null);
        setMePlaced(false);
        setSeated(false);
        setGiftShown(false);
        setMyGestures(NO_GESTURES);
        setDaylight(CHAPTERS[to].daylight);
      };
      setTurning(true);
      setEye(false);
      setSelected(null);
      const done = () => setTurning(false);
      if (cmd3d.current) cmd3d.current.turnPage(swap, done);
      else {
        swap();
        done();
      }
    },
    [turning, resetNarration],
  );
  // ── 함께 듣는 성도 — 같은 장면에 선 다른 인형(자리·몸짓 신호만 오간다)
  const together = useDioramaTogether({
    scene: meOn && mePlaced ? chapter.id : null,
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
        // 걷기 시작하면 일어선다
        setSeated(false);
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
  // 여운 카드의 내 줄 — "아멘 2번 · 기도 1번"
  const myLine = ME_GESTURES.filter((g) => myGestures[g.id] > 0)
    .map((g) => `${g.label} ${myGestures[g.id]}번`)
    .join(" · ");

  const doGesture = (g: MeGesture) => {
    // 두 팔을 드는 몸짓은 일어서서 한다
    if (g === "praise" || g === "joy") setSeated(false);
    cmd3d.current?.gesture(g);
    sendGesture(g);
    setMyGestures((m) => ({ ...m, [g]: m[g] + 1 }));
    if (g === "amen") say("me", "아멘", 1500);
  };
  // 본문 속 순간 — 앉기는 앉은 채로 이어지고, 절하기는 내 화면에서만 한 번
  const doMoment = (act: "sit" | MeAct) => {
    if (act === "sit") setSeated(true);
    else {
      cmd3d.current?.gesture(act);
      setBowedIn(chapter.id);
    }
  };
  // 기뻐하기는 이야기가 정한 절부터만 — 말씀 도중에는 아멘·기도·찬양만
  const joyOpen =
    chapter.joyFrom !== undefined && verse.v >= chapter.joyFrom;

  const closeIntro = () => {
    safeStorage.set(INTRO_KEY, "1");
    setIntro(false);
  };

  const picked = useMemo(
    () =>
      pickedOf(selected, {
        chapter,
        crowd: CROWD,
        walkers,
        peers: together.peers,
      }),
    [selected, walkers, chapter, together.peers],
  );

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/bible/story");
  };
  const goFeedback = () => navigate(feedbackHref("/bible/diorama"));
  const storyHref = chapter.storyHref;

  return (
    <div ref={rootRef} className={`dio-root${eye ? " is-eye" : ""}`}>
      {failed ? (
        <div className="dio3-loading">
          이 기기에서는 3D 마을을 열 수 없어요. 다른 브라우저나 기기에서 열어 주세요.
        </div>
      ) : (
        <Suspense
          fallback={<div className="dio3-loading">3D 마을을 짓고 있어요…</div>}
        >
          <Stage3D
            story={chapter.id}
            board={chapter.board}
            me={me}
            meGreet={greeting ? displayName : undefined}
            meSeated={seated}
            eye={eye}
            onListen={onListen}
            onMeBread={onMeBread}
            peers={together.peers}
            onMeAt={onMeAt}
            crowd={CROWD}
            walkers={walkers}
            nameTags={nameTags}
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

      <TopBar
        chapter={chapter}
        onBack={goBack}
        onHelp={() => setIntro(true)}
        onFeedback={goFeedback}
      />
      {quest && (
        <QuestChip quest={quest} heard={heard.size} done={allHeard} />
      )}

      {meOn && !turning && !intro && (
        <MePanel
          open={meOpen}
          onToggle={toggleMe}
          walked={meWalked}
          loggedIn={together.loggedIn}
          total={together.total}
          joyOpen={joyOpen}
          robe={meRobe}
          onRobe={pickRobe}
          onFind={() => setSelected("me")}
          seated={seated}
          onSit={() => setSeated((s) => !s)}
          onGesture={doGesture}
        />
      )}

      {meOn && !turning && amenWave && waveShown === amenWave.key && (
        <div key={amenWave.key} className="dio-wave" role="status">
          <span className="material-icons-round">volunteer_activism</span>
          {amenWave.n}명이 함께 아멘했어요
        </div>
      )}

      <CameraButtons
        daylight={daylight}
        onDaylight={setDaylight}
        onZoom={(f) => cmd3d.current?.zoom(f)}
        onRotate={(rad) => cmd3d.current?.rotate(rad)}
        onFindJesus={() => setSelected("jesus")}
        eye={meOn ? eye : undefined}
        onEye={() => setEye((e) => !e)}
        soundOff={soundOff}
        onSound={toggleSound}
      />

      {/* ── 아래: 고른 사람 카드 + 여운 + 다음 이야기 + 말씀 자막 */}
      <div className={`dio-bottom${turning ? " is-turning" : ""}`}>
        {picked && (
          <PickedCard picked={picked} onClose={() => setSelected(null)} />
        )}
        {meOn && !turning && !ended && moment && (
          <MomentChip
            moment={moment}
            seated={seated}
            gift={gotBread}
            giftFresh={giftShown}
            done={bowedIn === chapter.id}
            onAct={() => doMoment(moment.act)}
          />
        )}
        {ended && !turning && meOn && <EchoCard echo={echo} mine={myLine} />}
        {ended && !turning && (
          <NextCard
            chapter={chapter}
            next={nextChapter}
            onTurn={() => turnPage(nextChapterIdx)}
          />
        )}
        <CaptionBar
          chapter={chapter}
          verse={verse}
          verseIdx={verseIdx}
          heard={heard}
          playing={playing}
          onPrev={goPrevVerse}
          onNext={goNextVerse}
          onTogglePlay={() => setPlaying((p) => !p)}
          nextTitle={nextChapter.title}
          onTurn={() => turnPage(nextChapterIdx)}
          turning={turning}
        />
      </div>

      {intro && <IntroDialog intro={chapter.intro} onClose={closeIntro} />}

      {quest && allHeard && !intro && (
        <AllHeardToast
          title={quest.done}
          onFeedback={goFeedback}
          onStory={storyHref ? () => navigate(storyHref) : undefined}
        />
      )}
    </div>
  );
}
