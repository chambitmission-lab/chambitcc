
import sys, os
import numpy as np
from PIL import Image
# 사용: python3 docs/growth-footprint-icons.py <라이트.png> <다크.png> [세트이름] [--clear-wm]
#   세트이름을 주면 src/assets/growth/<세트>/ 에 저장(비교용 시안)
#   --single=<이름>: 격자가 아닌 아이콘 한 장(예: --single=meditation)
#   --clear-wm: 오른쪽 아래 제미나이 ✦ 자리(W-120.5,H-120.5 중심)를 투명하게 비움
#              — 로고가 그림 밖 빈 바탕에 있을 때만 쓸 것
# 3x2 격자 아이콘 시트 -> 칸별 잘라 배경색을 알파로 뺀(color-to-alpha) WebP
NAMES = ['prayer','intercession','answered','verses','note','thanks']
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'growth')
# 화면 44px·32px × 1~3배 — 브라우저가 크게 줄이지 않게 단계별로 미리 축소(가는 펜 선 계단 방지)
WIDTHS = (48, 96, 144, 192)

def bg_color(a):
    c = np.concatenate([a[:20,:20].reshape(-1,3), a[-20:,:20].reshape(-1,3), a[:20,-20:].reshape(-1,3)])
    return np.median(c, axis=0)

def color_to_alpha(a, bg):
    a = a.astype(np.float64); bg = bg.astype(np.float64)
    hi = np.where(a > bg, (a - bg) / np.maximum(255 - bg, 1e-6), (bg - a) / np.maximum(bg, 1e-6))
    alpha = hi.max(axis=2)
    alpha = np.clip((alpha - 0.04) / 0.96, 0, 1)  # 종이 결 잡티 제거
    safe = np.maximum(alpha, 1e-6)[..., None]
    rgb = np.clip((a - bg) / safe + bg, 0, 255)
    return np.dstack([rgb, alpha * 255]).astype(np.uint8)

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
CLEAR_WM = '--clear-wm' in sys.argv
SINGLE = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--single=')), None)
if SINGLE:
    NAMES = [SINGLE]
ROWS, COLS = (1, 1) if SINGLE else (2, 3)
if len(ARGS) > 2:
    OUT = os.path.join(OUT, ARGS[2])

def run(path, theme):
    im = np.array(Image.open(path).convert('RGB'))
    H, W, _ = im.shape
    bg = bg_color(im)
    rgba = color_to_alpha(im, bg)
    if CLEAR_WM:
        c = int(W - 120.5)
        rgba[c-55:c+56, c-55:c+56, 3] = 0
    os.makedirs(OUT, exist_ok=True)
    for i, name in enumerate(NAMES):
        r, c = divmod(i, COLS)
        y0, y1 = r*H//ROWS, (r+1)*H//ROWS
        x0, x1 = c*W//COLS, (c+1)*W//COLS
        cell = rgba[y0:y1, x0:x1]
        m = cell[..., 3] > 110  # 종이 결 잡티가 테두리 계산에 끼지 않게
        ys, xs = np.where(m)
        cy0, cy1, cx0, cx1 = ys.min(), ys.max(), xs.min(), xs.max()
        side = int(max(cy1-cy0, cx1-cx0) * 1.06)
        cy, cx = (cy0+cy1)//2, (cx0+cx1)//2
        canvas = np.zeros((side, side, 4), np.uint8)
        sy0, sx0 = cy - side//2, cx - side//2
        ys0, xs0 = max(sy0,0), max(sx0,0)
        ys1, xs1 = min(sy0+side, cell.shape[0]), min(sx0+side, cell.shape[1])
        canvas[ys0-sy0:ys1-sy0, xs0-sx0:xs1-sx0] = cell[ys0:ys1, xs0:xs1]
        src = Image.fromarray(canvas, 'RGBA')
        for w in WIDTHS:
            img = src.resize((w, w), Image.LANCZOS)
            out = os.path.join(OUT, f'{name}-{theme}-{w}.webp')
            img.save(out, 'WEBP', quality=94, alpha_quality=100, method=6)
            print(out, os.path.getsize(out))

run(ARGS[0], 'light')
run(ARGS[1], 'dark')
