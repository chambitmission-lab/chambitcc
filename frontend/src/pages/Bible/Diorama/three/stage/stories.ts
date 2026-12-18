// 이야기 id → 3D 연출 모듈. 연출이 없는 이야기(산상수훈)는 적지 않는다.
// 새 이야기의 연출은 여기 한 줄로 꽂는다 — 무대 뼈대(Stage3D)는 고치지 않는다.
import { createFeeding } from './feeding'
import { createSeaStory } from './sea'
import type { StageCtx, StoryStage } from './types'

export const STORY_STAGES: Record<string, (S: StageCtx) => StoryStage> = {
  feeding: createFeeding,
  walking: createSeaStory,
}
