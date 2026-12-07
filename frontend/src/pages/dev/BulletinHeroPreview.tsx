import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getBulletinDetail } from '../../api/bulletin'
import { BULLETIN_PREVIEW_STALE, bulletinKeys, useBulletins } from '../../hooks/useBulletins'
import { useTheme } from '../../contexts/ThemeContext'
import { issueDateText, pageMini, pageThumb, toIssue, type Issue, type Season } from '../News/components/bulletinIssue'
import { useDigitalBulletin } from '../../hooks/useDigitalBulletin'
import { sermonEntries } from '../News/components/bulletinWeekly/weeklyModel'

const SEASON_LABEL_KO: Record<Season, string> = { spring: '봄판', summer: '여름판', autumn: '가을판', winter: '겨울판' }
import '../News/components/bulletinShelf.css'
import './bulletinHeroPreview.css'

/**
 * /#/dev/bulletin-hero — /news?tab=bulletin '이번 주 주보' 히어로 개선 시안.
 *   2차(12월) ?v=e 한 줄에 다 보이는 쪽 · f 이번 주 말씀 · g 쪽 이름표 · h 주일/주중(&day=sun|week)
 *   1차(11월) ?v=now 지금 · a 새벽빛 정돈 · b 쪽 미리보기 연동 · c 펼쳐지는 주보 · d 교회 풍경 무대
 *   &device=mobile 390px 폭
 * 운영 주보 데이터(최신 1건)를 그대로 쓴다. 움직임은 처음 한 번만, 반복·사진 흔들림 없음(어르신 기준).
 */

type V = 'now' | 'e' | 'f' | 'g' | 'h' | 'a' | 'b' | 'c' | 'd'
const NEXT: V[] = ['e', 'f', 'g', 'h']
const VARIANTS: { v: V; label: string; note: string; old?: boolean }[] = [
  { v: 'now', label: '지금', note: '현재 운영 화면 — 부채가 펼쳐지면 좁은 PC 폭에서 제목을 가리고, 쪽 띠는 6쪽에서 잘린다' },
  { v: 'e', label: 'E 손질만', note: '틀은 그대로. 부채가 글자를 안 가리게, 8쪽이 한 줄에 다 보이게(잘림·옆으로 밀기 없음), 쪽 번호는 그림 밖으로' },
  { v: 'f', label: 'F 이번 주 말씀', note: '표지는 매주 같으니, 이번 주에만 있는 것(설교 제목·본문·소식 머리)을 글로 먼저. 쪽 띠는 뺀다' },
  { v: 'g', label: 'G 쪽 이름표', note: '작은 그림 대신 이름 붙은 바로가기. 올리면 앞장이 그 쪽으로 바뀌고(제자리 페이드), 누르면 그 쪽부터 연다' },
  { v: 'h', label: 'H 주일·주중', note: '주일엔 "오늘 예배 순서"(찬송·성경·설교)와 5쪽이 앞장, 주중엔 "이번 주 소식" 머리 셋과 6쪽이 앞장 — 위 버튼으로 요일 바꿔 보기' },
  { v: 'a', old: true, label: 'A 새벽빛 정돈', note: '빛·그림자·종이결 정리, 쪽 띠를 유리 선반으로, 버튼 빛 한 번' },
  { v: 'b', old: true, label: 'B 쪽 미리보기', note: '쪽에 올리면 앞장이 그 쪽으로 바뀌고 버튼이 "3쪽부터 읽기"로' },
  { v: 'c', old: true, label: 'C 펼쳐지는 주보', note: '들어올 때 표지가 한 번 펼쳐져 1·2쪽이 나란히 — 종이 주보 접힘 그대로' },
  { v: 'd', old: true, label: 'D 교회 풍경 무대', note: '계절 교회 사진이 배경, 단풍잎 몇 장이 한 번 내려앉음' },
]

export default function BulletinHeroPreview() {
  const [sp, setSp] = useSearchParams()
  const v = (sp.get('v') as V) || 'a'
  const mobile = sp.get('device') === 'mobile'
  const frame = sp.get('frame') === '1'
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const { data } = useBulletins(1)
  const bulletin = data?.[0]
  const issue = useMemo(() => (bulletin ? toIssue(bulletin) : null), [bulletin])
  const [replay, setReplay] = useState(0)

  const set = (k: string, val: string | null) => {
    const n = new URLSearchParams(sp)
    if (val === null) n.delete(k)
    else n.set(k, val)
    setSp(n, { replace: true })
  }

  const day = sp.get('day') === 'week' ? 'week' : 'sun'
  const render = (i: Issue) =>
    NEXT.includes(v) ? (
      <HeroNext key={`${v}-${day}-${replay}`} v={v} issue={i} day={day} />
    ) : (
      <HeroVariant key={`${v}-${replay}`} v={v} issue={i} />
    )

  if (frame) {
    return <div className="bhp-frame-body">{issue && render(issue)}</div>
  }

  const cur = VARIANTS.find(x => x.v === v)
  return (
    <div className="bhp-page">
      <header className="bhp-bar">
        <strong>이번 주 주보 히어로 시안</strong>
        <div className="bhp-tabs">
          {VARIANTS.map(x => (
            <button
              key={x.v}
              className={`${x.v === v ? 'is-on' : ''} ${x.old ? 'is-old' : ''}`}
              onClick={() => { set('v', x.v); setReplay(r => r + 1) }}
            >
              {x.old ? `11월 ${x.label}` : x.label}
            </button>
          ))}
        </div>
        <div className="bhp-tools">
          {v === 'h' && (
            <button onClick={() => set('day', day === 'sun' ? 'week' : null)}>
              {day === 'sun' ? '지금: 주일 → 주중 보기' : '지금: 주중 → 주일 보기'}
            </button>
          )}
          <button onClick={() => setReplay(r => r + 1)}>↻ 다시 재생</button>
          <button onClick={() => set('device', mobile ? null : 'mobile')}>{mobile ? 'PC 폭' : '모바일 폭'}</button>
          <button onClick={toggleTheme}>{isDark ? '라이트' : '다크'}</button>
        </div>
      </header>
      <p className="bhp-note">{cur?.note}</p>

      {mobile ? (
        <iframe
          key={`${v}-${day}-${replay}`}
          className="bhp-iframe"
          src={`${window.location.pathname}#/dev/bulletin-hero?v=${v}&day=${day}&frame=1`}
          title="모바일"
        />
      ) : (
        <div className="bhp-stage">
          {issue ? render(issue) : <p>주보 불러오는 중…</p>}
        </div>
      )}
    </div>
  )
}

const Chevron = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="9 18 15 12 9 6" />
  </svg>
)

function HeroVariant({ v, issue }: { v: V; issue: Issue }) {
  const { bulletin } = issue
  const { data: preview } = useQuery({
    queryKey: bulletinKeys.preview(bulletin.id),
    queryFn: () => getBulletinDetail(bulletin.id, false),
    staleTime: BULLETIN_PREVIEW_STALE,
  })
  const pages = useMemo(() => [...(preview?.pages ?? [])].sort((a, b) => a.page_number - b.page_number), [preview])
  const cover = bulletin.thumbnail_url ?? bulletin.cover_url ?? (pages[0] && pageThumb(pages[0]))
  const pageCount = bulletin.page_count ?? pages.length
  const dateText = issueDateText(issue, 'ko')
  const [ambientReady, setAmbientReady] = useState(false)

  // 첫 진입 연출 — 부채 한 번(지금·A·B·D), 펼침 한 번(C)
  const [intro, setIntro] = useState(false)
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (pages.length < 3) return
    const on = window.setTimeout(() => setIntro(true), 350)
    const off = window.setTimeout(() => setIntro(false), 1300)
    const open = window.setTimeout(() => setOpened(true), 600)
    return () => [on, off, open].forEach(window.clearTimeout)
  }, [pages.length])

  // B — 올린 쪽
  const [peek, setPeek] = useState<number | null>(null)
  const front = v === 'b' && peek !== null && pages[peek] ? pageThumb(pages[peek]) : cover

  const backSrc = (i: number) => (pages[i] ? pageThumb(pages[i]) : undefined)
  const ctaLabel = v === 'b' && peek ? `${peek + 1}쪽부터 읽기` : '펼쳐 읽기'

  const [m, d] = [issue.m, issue.d]

  return (
    <article className={`bsf-hero bhp-hero bhp-${v} bsf-${issue.season}`}>
      {v === 'd' ? (
        <>
          <img className="bhp-scene" src={`/images/visit/scene-${issue.season}-day.webp`} alt="" aria-hidden="true" />
          <span className="bhp-leaves" aria-hidden="true">
            {Array.from({ length: 7 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}
          </span>
        </>
      ) : (
        cover && (
          <img className={`bsf-amb ${ambientReady ? 'is-ready' : ''}`} src={cover} alt="" aria-hidden="true" onLoad={() => setAmbientReady(true)} />
        )
      )}
      {(v === 'a' || v === 'b' || v === 'c') && <span className="bhp-dawn" aria-hidden="true" />}

      <div className="bsf-hero-grid">
        <div className="bsf-hero-info">
          <div className="flex items-center justify-between gap-2">
            <span className="bsf-chip">
              {v !== 'now' && <span className="bhp-dot" />}이번 주 주보
            </span>
            <span className="bsf-vol">
              제{issue.vol}권 {issue.no}호 · {SEASON_LABEL_KO[issue.season]}
            </span>
          </div>
          {v === 'now' ? (
            <h2 className="bsf-title">{dateText} 주보</h2>
          ) : (
            <h2 className="bsf-title bhp-title">
              <span className="bhp-md">{m}월 {d}일</span>
              <span className="bhp-sun">주일 주보</span>
            </h2>
          )}
          <p className="bsf-sub">
            {pageCount}쪽 · {bulletin.views}명이 함께 읽었어요
          </p>
        </div>

        {v === 'c' ? (
          <button type="button" className={`bhp-book ${opened ? 'is-open' : ''}`} aria-label="펼쳐 읽기">
            <span className="bhp-book-left">{backSrc(1) && <img src={backSrc(1)} alt="" />}</span>
            <span className="bhp-book-right">
              <span className="bhp-leaf">
                <span className="bhp-leaf-front">{cover && <img src={cover} alt="" />}</span>
                <span className="bhp-leaf-back">{backSrc(1) && <img src={backSrc(1)} alt="" />}</span>
              </span>
              <span className="bhp-under">{backSrc(2) && <img src={backSrc(2)} alt="" />}</span>
            </span>
            <span className="bhp-fold" />
          </button>
        ) : (
          <button type="button" className={`bsf-fan ${intro ? 'is-fanned' : ''} ${v !== 'now' ? 'bhp-fan' : ''}`} aria-label="펼쳐 읽기">
            {v !== 'now' && <span className="bhp-floor" />}
            {pages.length >= 3 && <img src={backSrc(2)} alt="" />}
            {pages.length >= 3 && <img src={backSrc(1)} alt="" />}
            {front && <img key={v === 'b' ? front : 'c'} className={v === 'b' ? 'bhp-swap' : ''} src={front} alt={bulletin.title} />}
          </button>
        )}

        <div className="bsf-hero-actions">
          {pages.length > 1 && (
            <div className={`bsf-strip scrollbar-hide ${v !== 'now' ? 'bhp-strip' : ''}`} onPointerLeave={() => setPeek(null)}>
              {pages.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  className={v === 'b' && (peek ?? 0) === i ? 'is-peek' : ''}
                  onPointerEnter={() => setPeek(i)}
                  onFocus={() => setPeek(i)}
                >
                  <img src={pageMini(p)} alt="" />
                  <i>{i + 1}</i>
                </button>
              ))}
            </div>
          )}
          <button type="button" className={`bsf-cta ${v !== 'now' ? 'bhp-cta' : ''}`}>
            <span key={ctaLabel} className="bhp-cta-label">{ctaLabel}</span>
            {v === 'now' ? <Chevron /> : <span className="bhp-cta-arrow"><Chevron size={14} /></span>}
          </button>
        </div>
      </div>
    </article>
  )
}

// ── 2차 시안(E~H) ─────────────────────────────────────
// 종이 주보 8쪽 판형의 쪽 이름 — 쪽 머리띠 제목 그대로. 실제 적용 땐 판형이 매주 같은지 확인이 필요하다
const PAGE_NAMES = ['표지', '예배 안내', '목양칼럼', '비전', '예배 순서', '교회 소식', '모임 안내', '구역 보고']
// G 바로가기 — 성도들이 주보에서 가장 먼저 찾는 쪽 순서(0부터)
const SHORTCUTS = [4, 5, 2, 7]

function HeroNext({ v, issue, day }: { v: V; issue: Issue; day: 'sun' | 'week' }) {
  const { bulletin } = issue
  const { data: preview } = useQuery({
    queryKey: bulletinKeys.preview(bulletin.id),
    queryFn: () => getBulletinDetail(bulletin.id, false),
    staleTime: BULLETIN_PREVIEW_STALE,
  })
  const pages = useMemo(() => [...(preview?.pages ?? [])].sort((a, b) => a.page_number - b.page_number), [preview])
  const cover = bulletin.thumbnail_url ?? bulletin.cover_url ?? (pages[0] && pageThumb(pages[0]))
  const pageCount = bulletin.page_count ?? pages.length
  const dateText = issueDateText(issue, 'ko')
  const [ambientReady, setAmbientReady] = useState(false)

  // 디지털 주보(같은 주) — 설교·소식 머리
  const { data: digital, isFromDefault } = useDigitalBulletin()
  const sermons = useMemo(
    () => (isFromDefault ? [] : sermonEntries(digital).map(s => ({ ...s, title: s.title.replace(/[[\]]/g, '').trim() }))),
    [digital, isFromDefault],
  )
  const sermon = sermons[0]
  const preacher = digital.worship.schedule[0]?.preacher
  const hymn = digital.worship.offering.split('/')[0]?.trim()
  const news = isFromDefault ? [] : digital.announcements.map(a => a.title.replace(/^\d+\.\s*/, '')).filter(Boolean)

  // 부채는 처음 한 번만 — 올려도 다시 펼치지 않는다(글자를 가리던 원인)
  const [intro, setIntro] = useState(false)
  useEffect(() => {
    if (pages.length < 3) return
    const on = window.setTimeout(() => setIntro(true), 350)
    const off = window.setTimeout(() => setIntro(false), 1300)
    return () => [on, off].forEach(window.clearTimeout)
  }, [pages.length])

  // 앞장 — G 는 올린 쪽, H 는 요일에 맞는 쪽
  const [peek, setPeek] = useState<number | null>(null)
  const pinned = v === 'h' ? (day === 'sun' ? 4 : 5) : null
  const frontIdx = (v === 'g' || v === 'e' ? peek : null) ?? pinned ?? 0
  const front = frontIdx > 0 && pages[frontIdx] ? pageThumb(pages[frontIdx]) : cover
  const back = (i: number) => (pages[i] ? pageThumb(pages[i]) : undefined)
  // 앞장이 표지가 아니면 표지를 뒤에 끼워 '주보'임이 보이게
  const backs = frontIdx > 0 ? [back(frontIdx + 1) ?? back(1), cover] : [back(2), back(1)]

  const meta = `${pageCount}쪽 · ${bulletin.views}명이 함께 읽었어요`
  const vol = `제${issue.vol}권 ${issue.no}호 · ${SEASON_LABEL_KO[issue.season]}`

  let chip = '이번 주 주보'
  let title = `${dateText} 주보`
  let cta = '펼쳐 읽기'
  if (v === 'g') cta = peek ? `${PAGE_NAMES[peek]}부터 읽기` : '처음부터 펼쳐 읽기'
  if (v === 'h') {
    chip = day === 'sun' ? '오늘은 주일' : '이번 주 주보'
    title = day === 'sun' ? '오늘 예배 순서' : '이번 주 교회 소식'
    cta = day === 'sun' ? '예배 순서 펼치기' : '소식 펼쳐 읽기'
  }

  return (
    <article className={`bsf-hero bn-hero bn-${v} bsf-${issue.season}`}>
      {cover && (
        <img className={`bsf-amb ${ambientReady ? 'is-ready' : ''}`} src={cover} alt="" aria-hidden="true" onLoad={() => setAmbientReady(true)} />
      )}

      <div className="bsf-hero-grid">
        <div className="bsf-hero-info">
          <div className="flex items-center justify-between gap-2">
            <span className="bsf-chip bn-chip">
              {v === 'h' && day === 'sun' && <span className="bn-live" />}
              {chip}
            </span>
            <span className="bsf-vol bn-vol">{vol}</span>
          </div>
          <h2 className={`bsf-title ${v === 'f' ? 'bn-title-sm' : ''}`}>{title}</h2>
          {v === 'h' ? (
            <p className="bsf-sub">{dateText} 주보 · {pageCount}쪽</p>
          ) : v !== 'f' ? (
            <p className="bsf-sub">{meta}</p>
          ) : null}

          {v === 'f' && sermon && (
            <div className="bn-word">
              <span className="bn-word-label">주일 말씀</span>
              <strong className="bn-word-title">{sermon.title}</strong>
              <span className="bn-word-ref">
                {sermon.ref}
                {preacher && <> · {preacher}</>}
              </span>
            </div>
          )}

          {v === 'h' && day === 'sun' && sermon && (
            <dl className="bn-order">
              {hymn && (<><dt>찬송</dt><dd>{hymn}</dd></>)}
              <dt>성경</dt><dd>{sermon.ref}</dd>
              <dt>설교</dt><dd>{sermon.title}</dd>
            </dl>
          )}
          {v === 'h' && day === 'week' && news.length > 0 && (
            <ol className="bn-news">
              {news.slice(0, 3).map((n, i) => (
                <li key={i}><i>{i + 1}</i><span>{n}</span></li>
              ))}
              {news.length > 3 && <li className="bn-news-more">외 {news.length - 3}가지 소식</li>}
            </ol>
          )}
        </div>

        <button type="button" className={`bn-stack ${intro ? 'is-fanned' : ''}`} aria-label={cta}>
          {pages.length >= 3 && <img className="bn-bk2" src={backs[0]} alt="" />}
          {pages.length >= 3 && <img className="bn-bk1" src={backs[1]} alt="" />}
          {front && <img key={front} className="bn-front" src={front} alt={bulletin.title} />}
          {frontIdx > 0 && <span key={frontIdx} className="bn-tag">{frontIdx + 1}쪽 · {PAGE_NAMES[frontIdx]}</span>}
        </button>

        <div className="bsf-hero-actions">
          {v === 'e' && pages.length > 1 && (
            <div className="bn-row" style={{ ['--n' as string]: pages.length }} onPointerLeave={() => setPeek(null)}>
              {pages.map((p, i) => (
                <button key={p.id} type="button" className={frontIdx === i ? 'is-on' : ''} onPointerEnter={() => setPeek(i)} onFocus={() => setPeek(i)}>
                  <img src={pageMini(p)} alt="" />
                  <i>{i + 1}</i>
                </button>
              ))}
            </div>
          )}

          {v === 'f' && news.length > 0 && (
            <p className="bn-newsline">
              <b>소식 {news.length}가지</b>
              <span>{news.slice(0, 4).join(' · ')}</span>
            </p>
          )}

          {v === 'g' && pages.length >= 8 && (
            <div className="bn-short" onPointerLeave={() => setPeek(null)}>
              {SHORTCUTS.map(i => (
                <button key={i} type="button" className={peek === i ? 'is-on' : ''} onPointerEnter={() => setPeek(i)} onFocus={() => setPeek(i)} onBlur={() => setPeek(null)}>
                  <img src={pageMini(pages[i])} alt="" />
                  <span>
                    <b>{PAGE_NAMES[i]}</b>
                    <small>{i + 1}쪽</small>
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="bn-cta-row">
            <button type="button" className="bsf-cta bn-cta">
              <span key={cta} className="bhp-cta-label">{cta}</span>
              <Chevron />
            </button>
            {v === 'f' && <span className="bn-meta">{meta}</span>}
            {v === 'h' && <button type="button" className="bn-link">표지부터 보기</button>}
          </div>
        </div>
      </div>
    </article>
  )
}
