"""홈 말씀 카드(.meditation-verse-quote) 겨울 삽화 굽기.

원본(제미나이, 흰 테두리+둥근 모서리+오른쪽 아래 로고가 있는 정사각 그림)을
  1) 테두리·둥근 모서리 안쪽으로 오려 내고
  2) 로고(반투명 네 꼭지 별)를 주변 픽셀로 메운 뒤
  3) 기존 verse-scene 과 같은 3.07:1 로 왼쪽을 늘려(인물·모닥불은 그대로, 빈 눈밭만 늘림)
public/images/home/verse-scene-winter-{light,dark}.webp 로 낸다.
모바일(거의 정사각 박스)은 오른쪽 원본 구간만 보이고, PC 넓은 박스에서만 늘린 눈밭이 스크림 아래 깔린다.

  python scripts/gen-verse-scene-winter.py <light.png> <dark.png> [out_dir]
"""
import sys
import cv2
import numpy as np

CROP = (40, 44, 990, 988)        # x0, y0, x1, y1 — 테두리·모서리 안쪽
LOGO = (911 - 40, 904 - 44, 30)  # 오려 낸 좌표의 로고 중심, 반지름
ASPECT = 1200 / 391
OUT_H = 520
# 오른쪽에서 이만큼은 원본 그대로(인물·모닥불 구간)
KEEP = {'light': 590, 'dark': 800}


def build(src, kind, seed):
    im = cv2.imread(src, cv2.IMREAD_COLOR)
    x0, y0, x1, y1 = CROP
    sq = im[y0:y1, x0:x1].copy()
    h, w = sq.shape[:2]

    mask = np.zeros((h, w), np.uint8)
    cv2.circle(mask, LOGO[:2], LOGO[2], 255, -1)
    sq = cv2.inpaint(sq, mask, 7, cv2.INPAINT_TELEA)

    W = int(round(h * ASPECT))
    keep = KEEP[kind]
    ext = W - keep                 # 늘려서 채울 출력 폭
    avail = w - keep               # 거기에 쓸 원본 폭
    # 늘림 배율: 이음매에서 1배 → 곧 m배로 올라 일정. ∫(1/stretch) = avail 이 되게 m 을 푼다
    t = (np.arange(ext) + 0.5) / ext
    ramp = np.clip(t / 0.22, 0, 1)
    ramp = ramp * ramp * (3 - 2 * ramp)
    lo, hi = 1.0, 400.0
    for _ in range(60):
        m = (lo + hi) / 2
        used = np.sum(1.0 / (1 + (m - 1) * ramp))
        lo, hi = (m, hi) if used > avail else (lo, m)
    stretch = 1 + (m - 1) * ramp
    dist = keep + np.cumsum(1.0 / stretch)          # 오른쪽 끝에서 잰 원본 거리
    map_x = np.empty(W, np.float32)
    map_x[ext:] = np.arange(w - keep, w)
    map_x[:ext] = (w - dist)[::-1]
    mx = np.tile(map_x, (h, 1))
    my = np.tile(np.arange(h, dtype=np.float32)[:, None], (1, W))

    # 늘린 구간은 눈송이·잔가지를 지운 판에서 가져온다(늘리면 가로 줄무늬가 되므로)
    clean = cv2.medianBlur(sq, 31)
    clean = cv2.GaussianBlur(clean, (0, 0), 6)
    a = cv2.remap(sq, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    b = cv2.remap(clean, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    b = cv2.GaussianBlur(b, (0, 0), sigmaX=18, sigmaY=3)
    wgt = np.zeros(W, np.float32)
    r = np.clip(t[::-1] / 0.16, 0, 1)[::-1]         # 이음매(0) → 왼쪽(1)
    wgt[:ext] = (r * r * (3 - 2 * r))[::-1][::-1]
    wgt[:ext] = np.clip((ext - np.arange(ext)) / (ext * 0.16), 0, 1)
    wgt = wgt * wgt * (3 - 2 * wgt)
    out = a * (1 - wgt[None, :, None]) + b * wgt[None, :, None]

    # 지운 눈송이를 늘린 구간에 다시 뿌린다
    rng = np.random.default_rng(seed)
    snow = np.zeros((h, W), np.float32)
    n = int(ext * h / 5200)
    for _ in range(n):
        x = int(rng.uniform(0, ext + 40)); y = int(rng.uniform(0, h))
        rad = float(rng.choice([2, 3, 3, 4, 5, 6]))
        alpha = rng.uniform(0.55, 0.95) * float(wgt[min(x, W - 1)])
        cv2.circle(snow, (x, y), int(rad), alpha, -1, cv2.LINE_AA)
    snow = cv2.GaussianBlur(snow, (0, 0), 1.2)[..., None]
    flake = np.array([255, 252, 250] if kind == 'light' else [236, 214, 196], np.float32)  # BGR
    out = out * (1 - snow) + flake * snow

    out = np.clip(out, 0, 255).astype(np.uint8)
    return cv2.resize(out, (int(round(OUT_H * ASPECT)), OUT_H), interpolation=cv2.INTER_AREA)


if __name__ == '__main__':
    light, dark = sys.argv[1], sys.argv[2]
    out_dir = sys.argv[3] if len(sys.argv) > 3 else 'public/images/home'
    for kind, src, seed in (('light', light, 7), ('dark', dark, 11)):
        img = build(src, kind, seed)
        path = f'{out_dir}/verse-scene-winter-{kind}.webp'
        cv2.imwrite(path, img, [cv2.IMWRITE_WEBP_QUALITY, 78])
        print(path, img.shape)
