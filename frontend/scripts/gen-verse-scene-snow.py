"""홈 말씀 카드 겨울 장면에 '쌓이는 눈·눈 터는 어린양'(VerseSceneSnow.tsx)이 쓰는 조각과 윤곽을 만든다.

  public/images/home/verse-snow-lamb-{light,dark}.webp
      왼쪽 절반 = 어린양을 지운 뒷배경(떠는 동안 원래 그림을 가리는 덮개), 오른쪽 절반 = 오려 낸 어린양
  src/pages/Home/components/verseSnowOutline.ts
      눈이 앉는 윗선(x, y, 두께 비율)과 인물 외곽선 — 삽화 원본 픽셀(1600x533) 기준

겨울 그림(verse-scene-winter-*.webp)을 바꾸면 아래 RECT·WEDGE 를 새 자리에 맞추고 다시 돌릴 것:
  python3 scripts/gen-verse-scene-snow.py
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / 'public/images/home'
OUT_TS = ROOT / 'src/pages/Home/components/verseSnowOutline.ts'

# 조각이 덮는 자리(두 테마 공통) x, y, w, h
CROP = (1160, 280, 170, 215)
# GrabCut 시작 상자
RECT = {
    'dark': {'lamb': (1178, 292, 140, 196), 'jesus': (1290, 170, 220, 310)},
    'light': {'lamb': (1168, 290, 136, 196), 'jesus': (1272, 168, 220, 308)},
}
# 어린양 목과 소매 사이의 빈 눈밭 — GrabCut 이 어린양으로 묶어 버려 손으로 뺀다
_W = [(336, 478), (356, 480), (392, 466), (430, 440), (430, 632), (364, 630), (348, 592), (340, 565), (314, 534), (332, 508)]
WEDGE = {
    'dark': [(1150 + x / 2.4, 160 + y / 2.4) for x, y in _W],
    'light': [(1150 + (x - 36) / 2.4, 160 + (y - 7) / 2.4) for x, y in _W],
}


# 머리카락에 가려 윗선으로 안 잡히는 예수님 왼쪽 어깨 — 눈이 가장 잘 앉을 자리라 손으로 넣는다
SHOULDER = {
    'dark': [[1331, 317, 0], [1335, 311.5, 0.35], [1340, 306, 0.6], [1346, 300, 0.85], [1353, 295.5, 1], [1361, 291.5, 0.9], [1368, 290, 0.45], [1372, 290, 0]],
    'light': [[1313, 314, 0], [1317, 308.5, 0.4], [1322, 304, 0.7], [1329, 298.5, 0.95], [1336, 295, 1], [1343, 292.5, 0.7], [1349, 291, 0]],
}


def biggest(mask):
    cs, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = np.zeros_like(mask)
    cv2.drawContours(out, [max(cs, key=cv2.contourArea)], -1, 1, -1)
    return out


def cut(im, rect):
    m = np.zeros(im.shape[:2], np.uint8)
    cv2.grabCut(im, m, rect, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_RECT)
    a = ((m == 1) | (m == 3)).astype(np.uint8)
    return biggest(cv2.morphologyEx(a, cv2.MORPH_OPEN, np.ones((3, 3))))


def ledges(mask, y_max):
    """열마다 맨 윗점을 이어 눈이 앉는 선을 만든다. 급한 비탈일수록 얇게, 끊기는 곳은 나눈다."""
    cols = [(x, int(np.argmax(mask[:, x]))) for x in np.where(mask.any(0))[0]]
    segs, cur = [], []
    for x, y in cols:
        if cur and abs(y - cur[-1][1]) > 7:
            segs.append(cur)
            cur = []
        cur.append((int(x), y))
    segs.append(cur)
    out = []
    for s in segs:
        s = [p for p in s if p[1] < y_max]
        if len(s) < 14:
            continue
        xs = np.array([p[0] for p in s], float)
        ys = cv2.GaussianBlur(np.array([p[1] for p in s], np.float32).reshape(1, -1), (0, 0), 1.6).ravel()
        flat = 1 / (1 + (np.gradient(cv2.GaussianBlur(ys.reshape(1, -1), (0, 0), 4).ravel()) / 0.9) ** 2)
        edge = np.minimum(1, np.minimum(xs - xs[0], xs[-1] - xs) / 9)
        k = cv2.GaussianBlur((flat * edge).astype(np.float32).reshape(1, -1), (0, 0), 2).ravel()
        k[0] = k[-1] = 0
        idx = sorted(set(list(range(0, len(xs), 3)) + [len(xs) - 1]))
        out.append([[int(xs[i]), round(float(ys[i]), 1), round(float(k[i]), 2)] for i in idx])
    return out


def main():
    data = {}
    cx, cy, cw, ch = CROP
    for theme in ('light', 'dark'):
        im = cv2.cvtColor(np.array(Image.open(ART / f'verse-scene-winter-{theme}.webp').convert('RGB')), cv2.COLOR_RGB2BGR)
        lamb = cut(im, RECT[theme]['lamb'])
        cv2.fillPoly(lamb, [np.round(WEDGE[theme]).astype(np.int32)], 0)
        lamb = biggest(lamb)
        jesus = cut(im, RECT[theme]['jesus']) & (1 - lamb)

        hole = cv2.dilate(lamb, np.ones((7, 7), np.uint8)) & (1 - jesus)
        bg = cv2.inpaint(im, hole, 5, cv2.INPAINT_TELEA)
        cover = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 1.0)
        fur = cv2.GaussianBlur(cv2.dilate(lamb, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.7)
        half = []
        for rgb, a in ((bg, cover), (im, fur)):
            c = np.dstack([cv2.cvtColor(rgb, cv2.COLOR_BGR2RGB), np.clip(a * 255, 0, 255).astype(np.uint8)])
            half.append(c[cy:cy + ch, cx:cx + cw])
        Image.fromarray(np.hstack(half), 'RGBA').save(ART / f'verse-snow-lamb-{theme}.webp', quality=88, method=6)

        body = biggest(cv2.morphologyEx(lamb | jesus, cv2.MORPH_CLOSE, np.ones((3, 3))))
        cs, _ = cv2.findContours(body, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        outline = cv2.approxPolyDP(max(cs, key=cv2.contourArea), 1.3, True).reshape(-1, 2).tolist()
        data[theme] = {'lamb': ledges(lamb, 372), 'jesus': ledges(jesus, 345) + [SHOULDER[theme]], 'outline': outline}

    def js(v):
        return str(v).replace(' ', '')

    lines = [
        '/* 자동 생성 — scripts/gen-verse-scene-snow.py. 손으로 고치지 말 것.',
        ' * 겨울 말씀 장면(1600x533) 픽셀 좌표. 눈이 앉는 선은 [x, y, 두께 비율 0~1]. */',
        'export type SnowLedge = readonly (readonly [number, number, number])[]',
        'export interface SnowOutline {',
        '  lamb: readonly SnowLedge[]',
        '  jesus: readonly SnowLedge[]',
        '  outline: readonly (readonly [number, number])[]',
        '}',
        f"export const LAMB_CROP = {{ x: {cx}, y: {cy}, w: {cw}, h: {ch} }}",
        "export const VERSE_SNOW_OUTLINE: Record<'light' | 'dark', SnowOutline> = {",
    ]
    for theme, d in data.items():
        lines += [f'  {theme}: {{'] + [f'    {k}: {js(v)},' for k, v in d.items()] + ['  },']
    OUT_TS.write_text('\n'.join(lines + ['}', '']))
    for theme, d in data.items():
        print(theme, 'lamb', [(s[0][:2], s[-1][:2]) for s in d['lamb']], 'jesus', [(s[0][:2], s[-1][:2]) for s in d['jesus']], 'outline', len(d['outline']))


if __name__ == '__main__':
    main()
