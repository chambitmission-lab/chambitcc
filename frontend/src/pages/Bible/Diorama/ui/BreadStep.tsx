// 다 들은 뒤 첫 걸음(오병이어) — 다음에 이 자리에 앉을 성도에게 떡과 인사를 남긴다.
// 이번 주 성도들이 건넨 떡이 열두 바구니를 채워 간다(본문의 열두 바구니는 3D 장면에 따로 있다).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { giveDioramaBread, type DioramaBreadTable } from "../../../../api/bibleDioramaBread";
import { bibleDioramaKeys } from "../../../../hooks/queryKeys";
import { BLESSINGS, blessingText, type Blessing } from "../stories/blessings";

/** 바구니 하나에 담기는 떡 — 한 주에 서른여섯 개면 열두 바구니가 다 찬다 */
const PER_BASKET = 3;
const BASKETS = 12;
const BASKET = "M3 11h22l-2.6 11.2a2.4 2.4 0 0 1-2.3 1.8H7.9a2.4 2.4 0 0 1-2.3-1.8Z";

function Baskets({ week }: { week: number }) {
  const full = Math.min(BASKETS, Math.floor(week / PER_BASKET));
  return (
    <div className="dio-bread__week">
      <div className="dio-bread__baskets" aria-hidden>
        {Array.from({ length: BASKETS }, (_, i) => {
          const n = Math.max(0, Math.min(PER_BASKET, week - i * PER_BASKET));
          return (
            <svg key={i} viewBox="0 0 28 26" className={n === PER_BASKET ? "is-full" : ""}>
              {n > 0 && <circle cx="9" cy="8.5" r="4.2" />}
              {n > 1 && <circle cx="18.5" cy="8.5" r="4.2" />}
              {n > 2 && <circle cx="13.8" cy="5.6" r="4.2" />}
              <path d={BASKET} />
            </svg>
          );
        })}
      </div>
      <p>
        {week === 0
          ? "이번 주 바구니는 아직 비어 있어요"
          : full >= BASKETS
            ? `이번 주 성도들이 건넨 떡 ${week.toLocaleString()}개로 열두 바구니가 다 찼어요`
            : `이번 주 성도들이 떡 ${week.toLocaleString()}개를 건넸어요`}
      </p>
    </div>
  );
}

interface Props {
  table: DioramaBreadTable;
  loggedIn: boolean;
  onLogin: () => void;
  onDone: () => void;
}

export function BreadStep({ table, loggedIn, onLogin, onDone }: Props) {
  const client = useQueryClient();
  const give = useMutation({
    mutationFn: giveDioramaBread,
    onSuccess: (next) => client.setQueryData(bibleDioramaKeys.bread(), next),
  });
  const mine = blessingText(table.mine?.blessing);

  return (
    <div className="dio-bread">
      {mine ? (
        <>
          <h2 id="dio-end-h">떡에 인사를 담아 두었어요</h2>
          <blockquote className="dio-bread__mine" role="status">
            {mine}
          </blockquote>
          <p className="dio-bread__sub">다음에 이 자리에 앉는 성도가 받아요. 전해지면 알림함에 알려 드릴게요.</p>
        </>
      ) : loggedIn ? (
        <>
          <h2 id="dio-end-h">다음에 앉을 성도에게 떡을 남겨 주세요</h2>
          <p className="dio-bread__sub">인사 하나를 고르면 떡에 담겨요. 이름은 보이지 않아요.</p>
          <ul className="dio-bread__pick">
            {(Object.keys(BLESSINGS) as Blessing[]).map((key) => (
              <li key={key}>
                <button type="button" disabled={give.isPending} onClick={() => give.mutate(key)}>
                  {BLESSINGS[key]}
                </button>
              </li>
            ))}
          </ul>
          {give.isError && (
            <p className="dio-end__err" role="alert">
              떡을 남기지 못했어요. 잠시 뒤 다시 눌러 주세요.
            </p>
          )}
        </>
      ) : (
        <>
          <h2 id="dio-end-h">다음에 앉을 성도에게 떡을 남길 수 있어요</h2>
          <p className="dio-bread__sub">로그인하면 떡에 인사를 담아 건넬 수 있어요.</p>
          <button type="button" className="dio-end__btn" onClick={onLogin}>
            로그인하기
          </button>
        </>
      )}
      <Baskets week={table.week} />
      <button type="button" className={`dio-end__btn${mine ? " is-main" : ""}`} onClick={onDone}>
        {mine ? "마음에 남은 말씀 고르기" : "남기지 않고 말씀 고르기"}
      </button>
    </div>
  );
}
