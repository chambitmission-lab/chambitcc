// 살아 있는 성경 마을 — 이야기(장) 목록.
// 오병이어 → 물 위를 걸으심(같은 장, 같은 밤) → 산상수훈. 본문은 개역개정 그대로(서버 /bible/chapter 본문과 대조함).
//
// 새 이야기를 더하려면:
//   1) 여기 stories/ 에 본문·연출 순서(propsAt)·카메라(shots)를 적은 파일을 만들어 CHAPTERS 에 넣는다.
//   2) 3D 연출이 있으면 three/stage/ 에 모듈을 만들고 three/stage/stories.ts 에 같은 id 로 꽂는다.
//   3) 새 장소면 types.ts 의 Board 에 이름을 더하고 three/stage/boards.ts 에 짓는 함수를 꽂는다.
//   4) 성경 읽기 화면에서 들어오는 문은 readerEntries.ts 에 한 줄.
// 화면(DioramaPage)과 무대 뼈대(Stage3D)는 고치지 않는다.
import type { Chapter } from '../types'
import { FEEDING } from './feeding'
import { SERMON } from './sermon'
import { WALKING } from './walking'

export const CHAPTERS: Chapter[] = [FEEDING, WALKING, SERMON]

export const rangeOf = (c: Chapter) => `${c.book} ${c.ch}:${c.verses[0].v}-${c.verses[c.verses.length - 1].v}`
