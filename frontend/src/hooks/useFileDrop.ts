// 창 어디에나 사진 파일을 끌어다 놓기 (Single Responsibility: 파일 드래그 감지)
// 칸을 빗나가 떨어뜨리면 브라우저가 사진을 열어 화면이 날아가므로, 창 전체에서 받는다.
import { useEffect, useRef, useState } from 'react'

const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')

/** @returns 파일을 끌고 창 위에 있는 동안 true */
export const useFileDrop = (enabled: boolean, onFiles: (files: File[]) => void): boolean => {
  const [over, setOver] = useState(false)
  const latest = useRef(onFiles)
  useEffect(() => {
    latest.current = onFiles
  })

  useEffect(() => {
    if (!enabled) return
    // 화면 안의 그림을 끌 때도 브라우저는 'Files' 를 붙인다 — 밖에서 온 파일만 받는다
    let fromPage = false
    const handleStart = () => {
      fromPage = true
    }
    const handleEnd = () => {
      fromPage = false
    }
    const handleOver = (e: DragEvent) => {
      if (fromPage || !hasFiles(e)) return
      e.preventDefault()
      setOver(true)
    }
    const handleLeave = (e: DragEvent) => {
      // relatedTarget 이 없으면 창 밖으로 나간 것
      if (!e.relatedTarget) setOver(false)
    }
    const handleDrop = (e: DragEvent) => {
      if (fromPage || !hasFiles(e)) return
      e.preventDefault()
      setOver(false)
      latest.current(Array.from(e.dataTransfer?.files ?? []))
    }
    window.addEventListener('dragstart', handleStart)
    window.addEventListener('dragend', handleEnd)
    window.addEventListener('dragover', handleOver)
    window.addEventListener('dragleave', handleLeave)
    window.addEventListener('drop', handleDrop)
    return () => {
      window.removeEventListener('dragstart', handleStart)
      window.removeEventListener('dragend', handleEnd)
      window.removeEventListener('dragover', handleOver)
      window.removeEventListener('dragleave', handleLeave)
      window.removeEventListener('drop', handleDrop)
      setOver(false)
    }
  }, [enabled])

  return over
}
