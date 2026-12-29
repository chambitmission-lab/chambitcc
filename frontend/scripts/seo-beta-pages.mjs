// 베타 검색용 페이지 — 앱 안에만 있던 우리 글(성경 이야기, 장별 길잡이, 비유 해설)을 정적 HTML 재료로 꺼낸다.
// scripts/prerender-seo.mjs 가 부른다. 원문은 src/pages/Bible 의 데이터 파일이 단일 출처라 여기엔 글을 두지 않는다.
//
// ★개역개정 본문은 싣지 않는다(대한성서공회 저작권) — 우리가 쓴 풀이와 절 범위만 싣고, 본문은 앱에서 읽게 한다.
// ★앱에 없는 내용을 여기에만 쓰지 말 것 — 검색엔진과 사람이 다른 글을 보면 구글이 '클로킹'으로 본다.

import { build } from 'esbuild'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const BOOKS =
  '창세기,출애굽기,레위기,민수기,신명기,여호수아,사사기,룻기,사무엘상,사무엘하,열왕기상,열왕기하,역대상,역대하,에스라,느헤미야,에스더,욥기,시편,잠언,전도서,아가,이사야,예레미야,예레미야애가,에스겔,다니엘,호세아,요엘,아모스,오바댜,요나,미가,나훔,하박국,스바냐,학개,스가랴,말라기,마태복음,마가복음,누가복음,요한복음,사도행전,로마서,고린도전서,고린도후서,갈라디아서,에베소서,빌립보서,골로새서,데살로니가전서,데살로니가후서,디모데전서,디모데후서,디도서,빌레몬서,히브리서,야고보서,베드로전서,베드로후서,요한일서,요한이서,요한삼서,유다서,요한계시록'.split(',')

const NN = Array.from({ length: 66 }, (_, i) => String(i + 1).padStart(2, '0'))
const ACTS = Array.from({ length: 10 }, (_, i) => `act${String(i + 1).padStart(2, '0')}`)

const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** {{용어}} · {{표시어|용어}} → 보이는 말만 */
const plain = (s) => String(s ?? '').replace(/\{\{([^}|]+)(?:\|[^}]+)?\}\}/g, '$1')
const cut = (s, n) => (s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`)
const section = (title, body) => (body ? `<section class="card"><h2>${esc(title)}</h2>${body}</section>` : '')
const p = (s) => (s ? `<p>${esc(plain(s))}</p>` : '')
const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`
const unit = (book) => (book === 19 ? '편' : '장')
export const chapterName = (book, ch) => `${BOOKS[book - 1]} ${ch}${unit(book)}`

const loadData = async (root) => {
  const src = join(root, 'src/pages/Bible')
  const tmp = mkdtempSync(join(tmpdir(), 'seo-beta-'))
  const out = join(tmp, 'data.mjs')
  const perBook = (dir, name) =>
    NN.map((n) => `import ${name}${n} from './data/${dir}/book${n}'`).join('\n') + `\nexport const ${name} = [${NN.map((n) => name + n).join(',')}]`
  try {
    await build({
      stdin: {
        contents: [
          ...ACTS.map((a) => `import { ${a} } from './Story/data/${a}'`),
          `import { promiseAct } from './Story/data/promise'`,
          `import { paulAct } from './Story/data/paul'`,
          `export const acts = [${ACTS.join(',')}]`,
          'export const specials = [promiseAct, paulAct]',
          `export { PARABLES } from './data/parables/index'`,
          perBook('chapterBriefs', 'briefs'),
          perBook('chapterOutlines', 'outlines'),
          perBook('chapterKeywords', 'keywords'),
          perBook('bookStorylines', 'storylines'),
        ].join('\n'),
        resolveDir: src,
        loader: 'ts',
      },
      bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent',
    })
    return await import(pathToFileURL(out).href)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/** 이야기 한 화 = 한 페이지 */
const storyPages = (d, image) =>
  [d.acts, ...d.specials.map((a) => [a])].flatMap((group) => {
    const list = group.flatMap((act) => act.episodes.map((ep) => ({ act, ep })))
    return list.map(({ act, ep }, i) => {
      const prev = list[i - 1]?.ep
      const next = list[i + 1]?.ep
      const read = ep.readLink
      return {
        path: `/bible/story/${ep.id}`,
        parent: { path: '/bible/story', title: '처음 만나는 성경' },
        title: `${ep.title} — ${read.label} 이야기`,
        description: cut(`${ep.hook} ${plain(ep.story[0])}`, 150),
        h1: ep.title,
        lead: ep.hook,
        image: image(`story/${ep.id}`, [`src/pages/Bible/Story/img/${ep.id}.webp`, `src/pages/Bible/Story/img/${ep.id}-light.webp`]),
        cta: '그림과 함께 읽기',
        priority: '0.7',
        html:
          `<p class="muted">${esc(act.badge ?? '성경 이야기')} · ${esc(act.title)} · ${esc(act.range)}</p>` +
          ep.story.map(p).join('') +
          section('왜 중요할까', p(ep.why)) +
          section('성경에서 읽기', `<p>${link(`/bible/${read.book}/${read.chapter}`, read.label)}</p>`) +
          `<p class="pager">${prev ? link(`/bible/story/${prev.id}`, `← ${prev.title}`) : ''} ${next ? link(`/bible/story/${next.id}`, `${next.title} →`) : ''}</p>`,
      }
    })
  })

/** 성경 한 장 = 한 페이지 — 길잡이 세 줄, 흐름, 열쇠말 */
const chapterPages = (d) =>
  BOOKS.flatMap((name, bi) => {
    const book = bi + 1
    const briefs = d.briefs[bi]
    const chapters = Object.keys(briefs).map(Number).sort((a, b) => a - b)
    const story = d.storylines[bi]
    return chapters.map((ch) => {
      const b = briefs[ch]
      const outline = d.outlines[bi]?.[ch] ?? []
      const keywords = d.keywords[bi]?.[ch] ?? []
      const act = story?.acts?.find((a) => ch >= a.from && ch <= a.to)
      const full = chapterName(book, ch)
      return {
        path: `/bible/${book}/${ch}`,
        parent: { path: '/bible', title: '성경 읽기' },
        title: `${full} 내용과 흐름, 쉬운 길잡이`,
        description: cut(`${full} 읽기. ${b.now} ${b.watch}`, 150),
        h1: full,
        lead: b.now,
        cta: `${full} 본문 읽기`,
        priority: '0.5',
        html:
          section(book === 19 ? '배경' : '지금까지', p(b.recap)) +
          section('눈여겨보기', p(b.watch)) +
          section(`${full}의 흐름`, outline.length ? `<ol>${outline.map((o) => `<li>${esc(o.title)} <span class="muted">${o.v[0] === o.v[1] ? o.v[0] : `${o.v[0]}–${o.v[1]}`}절</span></li>`).join('')}</ol>` : '') +
          keywords.map((k) => section(`열쇠말: ${k.word}`, p(k.meaning) + p(k.why))).join('') +
          section(`${name}은 어떤 책일까`.replace(/^(.*[가-힣])은 /, (_, w) => `${w}${(w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '은' : '는'} `), p(story?.thread) + (act ? p(`이 ${unit(book)}은 '${act.title}' 부분에 있어요. ${act.line}`) : '')) +
          `<nav class="chapters" aria-label="${esc(name)} 다른 장">${chapters.map((c) => (c === ch ? `<b>${c}</b>` : `<a href="/bible/${book}/${c}" title="${esc(chapterName(book, c))}">${c}</a>`)).join('')}</nav>`,
      }
    })
  })

const parablesHtml = (d, image) =>
  d.PARABLES.map((x) => {
    const [b, c] = x.passage.split(':').map(Number)
    const img = image(`parables/${x.id}`, [`src/assets/parables/${x.id}-light-sm.webp`])
    return `<section class="card" id="${esc(x.id)}"><h2>${esc(x.title)} 비유</h2>${img ? `<img src="${img}" alt="${esc(x.title)} 비유 그림" loading="lazy" />` : ''}<p><b>${esc(x.summary)}</b></p>${p(x.context)}${p(x.shock)}<p>${link(`/bible/${b}/${c}`, `${chapterName(b, c)}에서 읽기`)}</p></section>`
  }).join('')

/** 기본 페이지 목록(publicPages.beta.json)에 살을 붙이고 이야기·장 페이지를 더한다 */
export async function buildBetaPages(root, dist, basePages) {
  const d = await loadData(root)
  // 빌드 산출물의 그림은 이름에 해시가 붙어 바뀐다 — 검색 결과에 남을 주소라 고정된 자리에 따로 둔다
  const image = (name, candidates) => {
    const from = candidates.map((c) => join(root, c)).find(existsSync)
    if (!from) return ''
    const to = join(dist, 'images/seo', `${name}.webp`)
    mkdirSync(join(to, '..'), { recursive: true })
    copyFileSync(from, to)
    return `/images/seo/${name}.webp`
  }
  const extra = {
    '/bible/story': () =>
      [...d.acts, ...d.specials].map((a) => section(`${a.title} (${a.range})`, p(a.subtitle) + `<ul>${a.episodes.map((e) => `<li>${link(`/bible/story/${e.id}`, e.title)} <span class="muted">${esc(e.hook)}</span></li>`).join('')}</ul>`)).join(''),
    '/bible': () =>
      [['구약성경 39권', 1, 39], ['신약성경 27권', 40, 66]].map(([t, from, to]) =>
        section(t, `<ul class="books">${BOOKS.slice(from - 1, to).map((n, i) => `<li>${link(`/bible/${from + i}/1`, n)} <span class="muted">${Object.keys(d.briefs[from + i - 1]).length}${unit(from + i)}</span></li>`).join('')}</ul>`)).join(''),
    '/bible/parables': () => parablesHtml(d, image),
  }
  return [
    ...basePages.map((x) => (extra[x.path] ? { ...x, html: extra[x.path]() } : x)),
    ...storyPages(d, image),
    ...chapterPages(d),
  ]
}
