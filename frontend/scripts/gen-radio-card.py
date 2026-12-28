# -*- coding: utf-8 -*-
"""성경 라디오 '이 장면 보내기' 카톡 카드 → public/images/radio-card/<열쇠>-<해시>.jpg (720x823)

posters.ts 의 ROWS(그림·색·한 줄)를 그대로 읽어 장면마다 한 장씩 굽는다.
  - 보통 장면: 확성기 양이 한 줄을 외친다(글자가 줄마다 커진다)
  - 무거운 장면(QUIET·시편): 양 없이 예고편 모양 그대로
이름 끝 해시는 posters.ts cardOf() 와 같은 셈이다 — 문장을 고치면 이름이 바뀌고, 빠지면 radioShare.test.ts 가 알려 준다.
이미 보낸 카톡이 옛 그림을 가리킬 수 있어 옛 파일은 지우지 않는다.
글꼴(Black Han Sans)은 구글 폰트에서 받아 그리므로 인터넷과 playwright(크로미움)가 있어야 한다.
양은 public/images/news/church-news-light.webp 의 확성기 양을 오린 것(scripts/radio-card).

실행: python scripts/gen-radio-card.py          없는 것만
      python scripts/gen-radio-card.py --all    전부 다시
"""
import io
import json
import re
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/images/radio-card"
SIZE = (720, 823)
SOURCES = {
    "s": "src/pages/Bible/Story/img/{}.webp",
    "p": "src/assets/parables/{}-light.webp",
    "m": "src/assets/situation-moods/{}.webp",
    "h": "src/assets/search-moods/{}.webp",
    "z": "public/images/puzzle/puzzle-{}-v1.webp",
}
PAGE = """<!doctype html><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
.k{position:relative;width:840px;height:960px;overflow:hidden;background:var(--b);color:var(--i);font-family:'Black Han Sans'}
.k img{position:absolute;display:block}
.art{left:0;width:840px;object-fit:cover}
.h{position:absolute;left:44px;display:flex;flex-direction:column;justify-content:center;line-height:1.12;white-space:nowrap}
.l{width:max-content}
.loud .art{bottom:0;height:500px}
.loud .bubble{position:absolute;inset:0;background:var(--b);clip-path:polygon(0 0,840px 0,840px 505px,560px 545px,455px 655px,410px 560px,0 500px)}
.loud .h{top:96px;height:396px;transform:rotate(-3deg);transform-origin:0 50%}
.loud .name{position:absolute;left:46px;top:30px;font-size:36px;line-height:1.2}
.loud .lamb{left:14px;bottom:-14px;width:455px;transform:rotate(-7deg)}
.quiet .art{top:0;height:510px}
.quiet .h{top:530px;height:420px}
.quiet .play{position:absolute;right:36px;top:390px;width:150px;height:150px;border-radius:50%;background:var(--i)}
.quiet svg{position:absolute;left:39px;top:35px;width:80px;height:80px}
</style><body></body>"""
DRAW = """async (s) => {
  const loud = !s.quiet, max = loud ? [94, 110, 132] : [122, 122, 122]
  const lines = s.hook.map((t, n) => '<div class="l" data-m="' + max[n + 3 - s.hook.length] + '">' + t + '</div>').join('')
  document.body.innerHTML = '<div class="k ' + (loud ? 'loud' : 'quiet') + '" style="--b:' + s.bg + ';--i:' + s.ink + '">'
    + '<img class="art" src="' + s.art + '" style="object-position:' + s.x + '% 50%">'
    + (loud ? '<div class="bubble"></div><div class="name">참빛 라디오</div>' : '')
    + '<div class="h">' + lines + '</div>'
    + (loud ? '<img class="lamb" src="' + s.lamb + '">'
            : '<div class="play"><svg viewBox="0 0 24 24"><path d="M6 3.5v17l15-8.5z" fill="var(--b)" stroke="var(--b)" stroke-width="2" stroke-linejoin="round"/></svg></div>')
    + '</div>'
  await document.fonts.load("100px 'Black Han Sans'", s.hook.join('') + '참빛 라디오')
  if (!document.fonts.check("100px 'Black Han Sans'", s.hook.join(''))) throw new Error('글꼴을 받지 못했다')
  await Promise.all([...document.images].map((i) => i.decode()))
  for (const e of document.querySelectorAll('.l')) {
    let z = +e.dataset.m
    e.style.fontSize = z + 'px'
    while (e.offsetWidth > 750 && z > 50) e.style.fontSize = (z -= 2) + 'px'
  }
}"""


def base36(n: int) -> str:
    digits = "0123456789abcdefghijklmnopqrstuvwxyz"
    out = ""
    while True:
        n, r = divmod(n, 36)
        out = digits[r] + out
        if n == 0:
            return out


source = (ROOT / "src/pages/Bible/Radio/posters.ts").read_text(encoding="utf-8")
colors = re.findall(r"\{ bg: '(#\w+)', ink: '(#\w+)' \}", source)
rows = re.findall(r"^\s+'([a-z0-9_]+)': \['([spmhz]/[a-z0-9-]+)', (\d+), (\d), '([^']+)'\]", source[source.index("const ROWS"):], re.M)
quiet_keys = set(re.search(r"const QUIET = new Set\(\s*`([^`]+)`", source).group(1).split())
style = re.search(r"const CARD_STYLE = (\d+)", source).group(1)
unknown = quiet_keys - {r[0] for r in rows}
if unknown:
    sys.exit(f"QUIET 에 없는 열쇠: {sorted(unknown)}")

OUT.mkdir(parents=True, exist_ok=True)
jobs = []
for key, img, x, color, hook in rows:
    quiet = key in quiet_keys or key.startswith("19_")
    h = 7
    for ch in "|".join([img, x, color, hook, str(quiet).lower(), style]):
        h = (h * 31 + ord(ch)) % 1679616
    target = OUT / f"{key}-{base36(h)}.jpg"
    if "--all" in sys.argv or not target.exists():
        bg, ink = colors[int(color)]
        jobs.append((target, {
            "quiet": quiet, "x": x, "bg": bg, "ink": ink, "hook": hook.split("/"),
            "art": (ROOT / SOURCES[img[0]].format(img[2:])).as_uri(),
            "lamb": (ROOT / "scripts/radio-card/lamb-megaphone.webp").as_uri(),
        }))

if jobs:
    shell = ROOT / "scripts/radio-card/.page.html"  # file:// 그림을 읽으려면 파일로 열어야 한다
    shell.write_text(PAGE, encoding="utf-8")
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={"width": 840, "height": 960})
            page.goto(shell.as_uri())
            for target, scene in jobs:
                page.evaluate(DRAW, scene)
                shot = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
                shot.resize(SIZE, Image.LANCZOS).save(target, quality=80, optimize=True, progressive=True)
            browser.close()
    finally:
        shell.unlink()
print("새로", len(jobs), "장 / 모두", len(rows), "장", sum(f.stat().st_size for f in OUT.glob("*.jpg")) // 1024, "KB")
