// 말로 쓴 글을 종이에 옮긴다 — 커서 자리에 넣되 사진과 골라 둔 글은 건드리지 않는다
import type { Editor } from '@tiptap/react'
import { closeHistory } from '@tiptap/pm/history'
import { TextSelection } from '@tiptap/pm/state'

/** 앞 글자에 맞춰 띄어 쓴다. 문장부호는 붙인다 */
export const joinSpoken = (before: string, piece: string) =>
  before === '' || /\s$/.test(before) || /^[.,?!]/.test(piece) ? piece : ' ' + piece

const putText = (editor: Editor, piece: string) => {
  const { state, view } = editor
  const tr = closeHistory(state.tr)
  let $at = state.doc.resolve(state.selection.to)
  // 사진이나 구분선을 고른 채로 말하면 그 아래에 새 줄로
  if ($at.depth === 0) {
    tr.insert($at.pos, state.schema.nodes.paragraph.create(null, state.schema.text(piece)))
    tr.setSelection(TextSelection.create(tr.doc, $at.pos + 1 + piece.length))
  } else {
    if (!$at.parent.isTextblock) $at = TextSelection.near($at, -1).$to
    const text = joinSpoken($at.parent.textBetween(0, $at.parentOffset, '\n', '\n'), piece)
    tr.insertText(text, $at.pos)
    tr.setSelection(TextSelection.create(tr.doc, $at.pos + text.length))
  }
  view.dispatch(tr.scrollIntoView())
}
const breakLine = (editor: Editor) =>
  editor.commands.first(({ commands }) => [
    () => commands.splitListItem('listItem'),
    () => commands.splitListItem('taskItem'),
    () => commands.splitBlock(),
  ])

/** \n 은 새 줄. 포커스를 옮기지 않아 휴대폰 자판이 올라오지 않는다 */
export const insertSpoken = (editor: Editor, text: string) => {
  for (const part of text.split(/(\n)/)) {
    if (part === '\n') breakLine(editor)
    else if (part.trim()) putText(editor, part.trim())
  }
}
