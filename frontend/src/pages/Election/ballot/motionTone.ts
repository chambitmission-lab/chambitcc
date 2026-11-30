/** 찬반 칸 색 — 1번 찬성은 브랜드 블루, 2번 반대는 장밋빛 */
export const motionTone = (number: number) =>
  number === 1
    ? { box: 'bg-[var(--brand-soft)] text-brand', on: 'border-brand bg-brand text-white' }
    : { box: 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-300', on: 'border-rose-500 bg-rose-500 text-white' }
