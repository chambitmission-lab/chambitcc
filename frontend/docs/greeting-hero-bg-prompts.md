# /greeting 히어로 배경 — Gemini 프롬프트

화면 구조(hero.css): 왼쪽 위 = 흰 제목 글씨 자리(스크림으로 눌림), 아래 ~30% = 편지 카드가 올라와 가림.
→ 주인공은 **오른쪽 중간**, 왼쪽은 조용한 하늘, 아래는 덜 중요한 땅.
라이트/다크는 **같은 구도·같은 장소의 아침/밤 짝**으로 뽑는다(라이트 먼저 → 그 그림을 첨부해 다크 요청).
다크 그림은 `.gr-hero-card`(theme.css)와 `.gr-page::before`(night.css) 두 곳이 같이 쓴다.

각 블록은 통째로 복사해 붙여 넣으면 된다.

---

## A안 (추천) · 열린 교회 문으로 새어 나오는 빛 — "어서 오세요"

인사말 주제 "인생은 만남, 좋은 교회를 만나는 것"을 그대로 그림으로. 참빛 = 요 1:9 "참 빛 곧 세상에 와서 각 사람에게 비추는 빛".
실제 교회 사진을 함께 첨부하면 건물 생김새를 닮게 그려 준다(선택).

### A-라이트

```
Create a wide cinematic background illustration, aspect ratio 21:9 (about 2400x1000 px), no text, no letters, no logos, no watermark.

Scene: a small, warm brick Korean Protestant church on a gentle hill at early morning, just after sunrise. The church sits on the RIGHT side of the frame, about one third of the image width, seen from a slight low angle. Its wooden front double doors are wide open, and soft golden morning light spills out from inside onto a stone path that winds down toward the viewer. A simple, plain cross on the roof catches the first sunlight quietly — no glow effects, no rays from the cross.

The LEFT half of the image is mostly open sky: a calm, clear early-morning sky in soft blue (#3182f6 family, desaturated) fading to pale cream near the horizon, with a few thin high clouds. Keep the left half quiet and uncluttered because white headline text will sit on top of it.

The bottom quarter is a soft grassy slope and the path, low in detail (it will be partly covered by a card).

Style: painterly realistic, like a high-end gouache / matte painting, gentle film grain, natural light, calm and welcoming, Reformed Presbyterian simplicity — no stained-glass saints, no candles, no doves, no angels, no halos, no beams from heaven, no people in the foreground. At most two tiny distant figures walking up the path toward the door, seen from behind.

Color: fresh morning blue sky, warm cream and soft gold light from the doorway, muted green grass. Overall bright but not overexposed.
```

### A-다크 (A-라이트 결과 그림을 첨부해서)

```
Using the attached image as the exact composition reference, create the SAME scene at night. Keep the same camera angle, the same church position on the right, the same path, the same hill, the same 21:9 aspect ratio. No text, no logos, no watermark.

Time: a clear, quiet winter night around 8 pm. Deep navy sky (#131d3a to #0b1226) with a scattering of small stars and a faint Milky Way band in the upper LEFT, keeping the left half dark, calm and uncluttered for white headline text.

The church's front doors are still open, and a warm amber lamplight spills out onto the stone path — this doorway light is the brightest spot in the image. Windows glow softly. The rooftop cross is quietly lit by a small white light, like a milky acrylic lightbox — no lightning, no glow rays, no dramatic effects on the cross.

Moonlight gives a cool blue-silver rim to the roof and the hill. The bottom quarter is dark grass and path with little detail.

Style: same painterly realistic matte-painting style as the reference, gentle grain, peaceful and welcoming, not spooky, no fog, no people except at most two tiny figures seen from behind near the door.
```

---

## B안 · 새벽 강가 언덕 위 첫 햇살 — 건물 없이 "참빛"만

건물을 그리지 않아 어색할 위험이 가장 적은 안. 지금 설산 사진과 바꿔 끼워도 결이 비슷하다.

### B-라이트

```
Create a wide cinematic landscape background, aspect ratio 21:9 (about 2400x1000 px), no text, no letters, no logos, no watermark.

Scene: a peaceful Korean countryside at dawn. Layered soft hills recede into the distance on the RIGHT side, with a calm river winding between them, reflecting the sky. The sun is just rising behind the far hills on the right, sending gentle, natural morning light across the valley and touching the tops of the hills with gold. Thin morning mist lies in the valley.

The LEFT half of the image is open sky: soft clear blue (desaturated #3182f6 family) at the top fading to pale peach-cream near the horizon, with a few delicate high clouds. Keep the left half calm and uncluttered for white headline text.

The bottom quarter is a soft, low-detail meadow in the foreground (it will be partly covered by a card).

Style: painterly realistic matte painting, gentle film grain, fresh and hopeful, quiet and reverent. No crosses in the sky, no light beams from heaven, no doves, no people, no buildings except perhaps one tiny distant country church with a small plain cross far away on a hill to the right.
```

### B-다크 (B-라이트 결과 그림을 첨부해서)

```
Using the attached image as the exact composition reference, create the SAME landscape at night. Keep the same hills, river, camera angle and 21:9 aspect ratio. No text, no logos, no watermark.

Time: a clear, still winter night. Deep navy sky (#131d3a to #0b1226) full of small soft stars, with a faint Milky Way band rising from the right hills toward the upper left. The left half stays dark and calm for white headline text.

The river reflects the starlight and a crescent moon. Thin silver mist in the valley. If there is a tiny distant church, its windows glow a small warm amber and its small cross is quietly lit white — no rays, no lightning.

Style: same painterly realistic matte-painting style as the reference, gentle grain, peaceful, hopeful, not spooky.
```

---

## 공통 다듬기 문장 (결과가 아쉬울 때 이어서 입력)

- 글자 자리가 시끄러울 때: `Make the left 45% of the image simpler: just smooth sky, no clouds or objects.`
- 너무 동화 같을 때: `Make it more photographic and less cartoonish, like a real photo with a soft painterly finish.`
- 빛이 과할 때: `Remove any light rays, lens flares or glowing halos. Keep only natural soft light.`
- 비율이 틀렸을 때: `Recreate it as a 21:9 ultra-wide image, keeping the main subject on the right third.`
