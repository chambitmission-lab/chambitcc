// 말로 쓰기 (Single Responsibility: 들은 말을 문장마다 종이에 넘기기)
// 듣는 중인 말은 띠에만 보이고, 한마디가 끝나야 글에 들어간다 — 쓰던 글이 출렁이지 않고 되돌리기도 한마디씩 된다.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { useSpeechRecognition } from '../../../hooks/useSpeechRecognition'
import { showToast } from '../../../utils/toast'
import { insertSpoken } from './spoken'

export interface Dictation {
  on: boolean
  /** 아직 글에 들어가지 않은 말 */
  heard: string
  toggle: () => void
  /** 문장부호나 새 줄 — 말하는 중이면 그 말이 끝난 뒤에 붙는다 */
  add: (mark: string) => void
  /** 듣던 말까지 글에 넣고 마이크를 끈다 */
  finish: () => void
}

export const useDictation = (editor: Editor | null): Dictation => {
  const [heard, setHeard] = useState('')
  /** 이미 글에 넣은 말 — 인식기는 켠 뒤의 말을 통째로 돌려준다 */
  const taken = useRef('')
  const pending = useRef('')
  const tail = useRef('')

  const flush = useCallback(() => {
    const text = pending.current + tail.current
    pending.current = ''
    tail.current = ''
    setHeard('')
    if (text && editor && !editor.isDestroyed) insertSpoken(editor, text)
  }, [editor])

  const { isListening, isStarting, isSupported, startListening, stopListening } = useSpeechRecognition({
    onResult: useCallback((full: string, isFinal: boolean) => {
      pending.current = full.slice(taken.current.length).trim()
      if (isFinal) {
        taken.current = full
        flush()
      } else setHeard(pending.current + tail.current)
    }, [flush]),
    onError: useCallback((message: string) => showToast(message, 'error'), []),
  })
  const on = isListening || isStarting

  // 마이크가 저절로 꺼져도 듣던 말은 남긴다
  useEffect(() => {
    if (!on) flush()
  }, [on, flush])

  const finish = () => {
    if (on) stopListening()
    flush()
  }
  return {
    on,
    heard,
    finish,
    toggle: () => {
      if (on) return finish()
      if (!isSupported) return showToast('이 브라우저에서는 말로 쓸 수 없어요. 크롬이나 엣지에서 열어 주세요', 'info')
      taken.current = ''
      void startListening()
    },
    add: (mark) => {
      if (pending.current) {
        tail.current += mark
        setHeard(pending.current + tail.current)
      } else if (editor) insertSpoken(editor, mark)
    },
  }
}
