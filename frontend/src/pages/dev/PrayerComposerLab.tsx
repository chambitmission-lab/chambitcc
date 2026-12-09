import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTheme } from '../../contexts/ThemeContext'
import {
  CaretLeft,
  BookOpenText,
  CaretDown,
  Check,
  Church,
  DoorOpen,
  GlobeSimple,
  LockSimple,
  Microphone,
  UsersThree,
  X,
  type Icon,
} from '../../components/icons/phosphor'
import { EmotionGlyph } from '../Home/components/EmotionGlyph'
import './prayerComposerLab.css'
import PrayerComposer from '../Home/components/PrayerComposer'

/**
 * /#/dev/prayer-composer — 기도제목 나누기(PrayerComposer) 전면 개편 시안.
 *   ?v=a 한 장의 기도 · b 두 걸음 · c 마음 빛깔 · d 빛이 닿는 곳
 * 표본 데이터만 쓴다(구역·새가족 모임 이름은 스크린샷 그대로).
 */

type AudKey = 'public' | 'g3' | 'gnew' | 'pastor' | 'private'

interface Aud {
  key: AudKey
  label: string
  sub: string
  icon: Icon
  reach: string
}

const AUDS: Aud[] = [
  { key: 'public', label: '교회 전체', sub: '참빛 성도 누구나 함께 기도해요', icon: GlobeSimple, reach: '참빛교회 성도 모두' },
  { key: 'g3', label: '3구역', sub: '구역 식구 12명만 봐요', icon: UsersThree, reach: '3구역 식구 12명' },
  { key: 'gnew', label: '2026년 새가족', sub: '새가족 모임 8명만 봐요', icon: UsersThree, reach: '새가족 모임 8명' },
  { key: 'pastor', label: '목사님과 함께', sub: '목사님만 읽고 기도해 주세요', icon: Church, reach: '담임목사님 한 분' },
  { key: 'private', label: '나만 보기', sub: '하나님과 나만 아는 기도', icon: LockSimple, reach: '하나님과 나' },
]

const EMOS = [
  { key: 'anxious', label: '불안', hue: '#a06ff0', hint: '마음이 자꾸 두근거릴 때' },
  { key: 'tired', label: '지침', hue: '#7d8fa5', hint: '기댈 곳이 필요한 하루' },
  { key: 'sad', label: '슬픔', hue: '#4593fc', hint: '눈물이 나도 괜찮아요' },
  { key: 'lonely', label: '외로움', hue: '#8f7ff2', hint: '혼자라고 느껴지는 요즘' },
  { key: 'angry', label: '분노', hue: '#ef6f5e', hint: '삭이기 힘든 마음 그대로' },
  { key: 'confused', label: '혼란', hue: '#2fa8a0', hint: '길이 잘 안 보일 때' },
  { key: 'hopeful', label: '소망', hue: '#35b183', hint: '작은 빛을 붙들고 싶을 때' },
  { key: 'grateful', label: '감사', hue: '#e9a23b', hint: '감사가 스며든 기도' },
]

const SEEDS = ['하나님, 요즘 ', '솔직히 말하면 ', '함께 기도해주세요. ', '가족을 위해 ']
const SAMPLE = '다음 주 화요일에 어머니 무릎 수술이 있어요. 수술이 잘 끝나고 회복도 빠르시도록, 그리고 곁을 지키는 저도 지치지 않도록 함께 기도해 주세요.'

const secretOf = (k: AudKey) => k === 'pastor' || k === 'private'

/* ───────── 공용 상태 ───────── */
const useDraft = () => {
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [aud, setAud] = useState<AudKey>('public')
  const [emo, setEmo] = useState<string | null>(null)
  const [anon, setAnon] = useState(false)
  const emoMeta = EMOS.find((e) => e.key === emo) ?? null
  const anonAllowed = !secretOf(aud)
  return { text, setText, title, setTitle, aud, setAud, emo, setEmo, anon: anon && anonAllowed, setAnon, emoMeta, anonAllowed }
}
type Draft = ReturnType<typeof useDraft>

const Frame = ({ children, wide, tint }: { children: ReactNode; wide?: boolean; tint?: string | null }) => (
  <div className="pcl-backdrop">
    <div
      className={`pcl-sheet ${wide ? 'is-wide' : ''}`}
      style={tint ? ({ '--tint': tint } as React.CSSProperties) : undefined}
    >
      {children}
    </div>
  </div>
)

const Close = () => (
  <button type="button" className="pcl-close" aria-label="닫기">
    <X size={22} />
  </button>
)

const Avatar = ({ anon }: { anon: boolean }) => (
  <span className={`pcl-avatar ${anon ? 'is-anon' : ''}`}>{anon ? <DoorOpen size={18} /> : '김'}</span>
)

const SampleFill = ({ d }: { d: Draft }) => (
  <button type="button" className="pcl-sample" onClick={() => d.setText(d.text ? '' : SAMPLE)}>
    {d.text ? '글 지우기' : '예시 글 채워 보기'}
  </button>
)

/* ═════════ A. 한 장의 기도 ═════════
   벤치마킹: Threads·Bluesky 작성창, Apple 저널.
   한 줄기 세로 흐름 — 누가(머리) · 무엇을(본문) · 도구(바닥 한 줄). 선택지는 눌렀을 때만 펼친다. */
const VariantA = () => {
  const d = useDraft()
  const [audOpen, setAudOpen] = useState(false)
  const [moodOpen, setMoodOpen] = useState(false)
  const aud = AUDS.find((a) => a.key === d.aud)!
  const AudIcon = aud.icon
  return (
    <Frame tint={d.emoMeta?.hue}>
      <div className="pa-head">
        <button type="button" className="pa-cancel">다음에</button>
        <strong className="pa-title">기도제목 나누기</strong>
        <button type="button" className="pa-send" disabled={!d.text.trim()}>나누기</button>
      </div>
      <div className="pa-body">
        <Avatar anon={d.anon} />
        <div className="pa-col">
          <div className="pa-who">
            <b>{d.anon ? '골방 기도자' : '김참빛'}</b>
            <div className="pa-aud-wrap">
              <button type="button" className="pa-aud" onClick={() => setAudOpen((v) => !v)}>
                <AudIcon size={15} /> {aud.label} <CaretDown size={13} />
              </button>
              {audOpen && (
                <div className="pa-pop" role="listbox">
                  {AUDS.map((a) => {
                    const I = a.icon
                    return (
                      <button
                        key={a.key}
                        type="button"
                        className={`pa-pop-row ${a.key === d.aud ? 'on' : ''}`}
                        onClick={() => {
                          d.setAud(a.key)
                          setAudOpen(false)
                        }}
                      >
                        <span className="pa-pop-ic"><I size={18} /></span>
                        <span className="pa-pop-tx"><b>{a.label}</b><small>{a.sub}</small></span>
                        {a.key === d.aud && <Check size={18} className="pa-pop-ck" />}
                      </button>
                    )
                  })}
                  <label className={`pa-pop-anon ${d.anonAllowed ? '' : 'off'}`}>
                    <span><b>이름 숨기기</b><small>'골방 기도자'로 올라가요 · 마 6:6</small></span>
                    <input type="checkbox" checked={d.anon} disabled={!d.anonAllowed} onChange={(e) => d.setAnon(e.target.checked)} />
                    <i className="pcl-switch" />
                  </label>
                </div>
              )}
            </div>
            {d.emoMeta && (
              <span className="pa-moodtag" style={{ color: d.emoMeta.hue }}>
                <EmotionGlyph emotion={d.emoMeta.key} size={14} /> {d.emoMeta.label}
              </span>
            )}
          </div>
          <input className="pa-subject" placeholder="제목 (없어도 돼요)" value={d.title} onChange={(e) => d.setTitle(e.target.value)} />
          <textarea
            className="pa-text"
            placeholder="어떤 기도가 필요하세요? 말로 다 못 해도 괜찮아요."
            value={d.text}
            onChange={(e) => d.setText(e.target.value)}
          />
          {!d.text && (
            <div className="pa-seeds">
              {SEEDS.map((s) => (
                <button key={s} type="button" onClick={() => d.setText(s)}>{s.trim()}…</button>
              ))}
            </div>
          )}
        </div>
      </div>
      {moodOpen && (
        <div className="pa-moodbar">
          {EMOS.map((e) => (
            <button
              key={e.key}
              type="button"
              className={d.emo === e.key ? 'on' : ''}
              style={{ '--hue': e.hue } as React.CSSProperties}
              onClick={() => {
                d.setEmo(d.emo === e.key ? null : e.key)
                setMoodOpen(false)
              }}
            >
              <EmotionGlyph emotion={e.key} size={18} />
              {e.label}
            </button>
          ))}
        </div>
      )}
      <div className="pa-tools">
        <button type="button"><BookOpenText size={20} /> 말씀</button>
        <button type="button"><Microphone size={20} /> 말로</button>
        <button type="button" className={moodOpen || d.emo ? 'on' : ''} onClick={() => setMoodOpen((v) => !v)}>
          {d.emoMeta ? <EmotionGlyph emotion={d.emoMeta.key} size={20} /> : <span className="pa-dot" />} 마음
        </button>
        <span className="pa-count">{d.text.length}/1000</span>
        <SampleFill d={d} />
      </div>
    </Frame>
  )
}

/* ═════════ B. 두 걸음 ═════════
   벤치마킹: 토스 송금(한 화면 한 질문), 인스타그램 게시 2단계(작성 → 공유 설정).
   1단계는 쓰기만, 2단계에서 "남들 눈에 이렇게 보여요" 미리보기를 보며 범위를 고른다. */
type BKind = 'b' | 'b1' | 'b2' | 'b3'

/* 받침 있으면 a, 없으면 b — '불안이에요 / 분노예요' */
const josa = (word: string, a: string, b: string) => {
  const c = word.charCodeAt(word.length - 1)
  if (c < 0xac00 || c > 0xd7a3) return b
  return (c - 0xac00) % 28 ? a : b
}

/* ── B1 글씨 목록: 아이콘 없이 이름·설명만, 고른 줄은 왼쪽 파란 선 ── */
const RightB1 = ({ d }: { d: Draft }) => {
  const groups: { head: string; keys: AudKey[] }[] = [
    { head: '함께 기도해요', keys: ['public', 'g3', 'gnew'] },
    { head: '조용히 올려요', keys: ['pastor', 'private'] },
  ]
  return (
    <>
      <h2 className="pb-q sm">누구와 나눌까요?</h2>
      {groups.map((g) => (
        <div key={g.head} className="b1-group">
          <p className="b1-head">{g.head}</p>
          {g.keys.map((k) => {
            const a = AUDS.find((x) => x.key === k)!
            return (
              <button key={k} type="button" className={`b1-row ${d.aud === k ? 'on' : ''}`} onClick={() => d.setAud(k)}>
                <span className="b1-tx"><b>{a.label}</b><small>{a.sub}</small></span>
                <span className="b1-ck">{d.aud === k ? '선택됨' : ''}</span>
              </button>
            )
          })}
        </div>
      ))}
      <label className={`b1-anon ${d.anonAllowed ? '' : 'off'}`}>
        <span><b>이름 숨기기</b><small>'골방 기도자'로 올라가요 · 마 6:6</small></span>
        <input type="checkbox" checked={d.anon} disabled={!d.anonAllowed} onChange={(e) => d.setAnon(e.target.checked)} />
        <i className="pcl-switch" />
      </label>
      <p className="pb-label mt">지금 마음 <small>골라도 되고 안 골라도 돼요</small></p>
      <div className="b1-moods">
        {EMOS.map((e) => (
          <button
            key={e.key}
            type="button"
            className={d.emo === e.key ? 'on' : ''}
            style={{ '--hue': e.hue } as React.CSSProperties}
            onClick={() => d.setEmo(d.emo === e.key ? null : e.key)}
          >
            {e.label}
          </button>
        ))}
      </div>
    </>
  )
}

/* ── B2 한 문장: 고를 것들이 문장 속 빈칸. 빈칸을 누르면 아래에 큰 글씨 보기 ── */
const SLOT_WORD: Record<AudKey, string> = { public: '교회 전체', g3: '3구역', gnew: '2026년 새가족', pastor: '목사님', private: '나' }
const SLOT_TAIL: Record<AudKey, string> = { public: '와 나눌게요.', g3: '과 나눌게요.', gnew: '과 나눌게요.', pastor: '께만 드릴게요.', private: '만 간직할게요.' }
const RightB2 = ({ d }: { d: Draft }) => {
  const [slot, setSlot] = useState<'aud' | 'name' | 'emo'>('aud')
  return (
    <>
      <p className="pb-label">이 기도는</p>
      <div className="b2-sentence">
        <p>
          <button type="button" className={`b2-slot ${slot === 'aud' ? 'on' : ''}`} onClick={() => setSlot('aud')}>{SLOT_WORD[d.aud]}</button>
          {SLOT_TAIL[d.aud]}
        </p>
        {d.anonAllowed && (
          <p>
            이름은{' '}
            <button type="button" className={`b2-slot ${slot === 'name' ? 'on' : ''}`} onClick={() => setSlot('name')}>{d.anon ? "'골방 기도자'로" : '그대로'}</button>
            {' '}올릴게요.
          </p>
        )}
        <p>
          지금 마음은{' '}
          <button
            type="button"
            className={`b2-slot ${slot === 'emo' ? 'on' : ''} ${d.emoMeta ? '' : 'empty'}`}
            style={d.emoMeta ? ({ '--hue': d.emoMeta.hue } as React.CSSProperties) : undefined}
            onClick={() => setSlot('emo')}
          >
            {d.emoMeta ? d.emoMeta.label : '…'}
          </button>
          {d.emoMeta ? josa(d.emoMeta.label, '이에요.', '예요.') : ''}
        </p>
      </div>
      <div className="b2-options" key={slot}>
        {slot === 'aud' && AUDS.map((a) => (
          <button key={a.key} type="button" className={d.aud === a.key ? 'on' : ''} onClick={() => { d.setAud(a.key); setSlot(secretOf(a.key) ? 'emo' : 'name') }}>
            {a.label}<small>{a.sub}</small>
          </button>
        ))}
        {slot === 'name' && (
          <>
            <button type="button" className={!d.anon ? 'on' : ''} onClick={() => { d.setAnon(false); setSlot('emo') }}>그대로<small>내 이름이 보여요</small></button>
            <button type="button" className={d.anon ? 'on' : ''} onClick={() => { d.setAnon(true); setSlot('emo') }}>'골방 기도자'로<small>골방에 들어가 문을 닫고 · 마 6:6</small></button>
          </>
        )}
        {slot === 'emo' && (
          <div className="b2-words">
            {EMOS.map((e) => (
              <button
                key={e.key}
                type="button"
                className={d.emo === e.key ? 'on' : ''}
                style={{ '--hue': e.hue } as React.CSSProperties}
                onClick={() => d.setEmo(d.emo === e.key ? null : e.key)}
              >
                {e.label}
              </button>
            ))}
            <p className="b2-note">골라도 되고 안 골라도 돼요</p>
          </div>
        )}
      </div>
    </>
  )
}

/* B3 이름 숨기기 — 켬/끔 글자 대신 '눌러서 고른다'가 바로 보이는 네 가지 방식 (?anon=pick|seg|switch|check) */
export const ANON_MODES = [
  { key: 'pick', label: '① 두 이름 중 고르기' },
  { key: 'seg', label: '② 반반 버튼' },
  { key: 'switch', label: '③ 큰 스위치' },
  { key: 'check', label: '④ 체크 문장' },
] as const

const AnonB3 = ({ d }: { d: Draft }) => {
  const [sp] = useSearchParams()
  const mode = sp.get('anon') ?? 'switch'
  if (!d.anonAllowed) {
    return <p className="b3a-skip">{d.aud === 'pastor' ? '목사님만 보는 글이라' : '나만 보는 글이라'} 이름은 따로 정하지 않아도 돼요</p>
  }
  if (mode === 'seg') {
    return (
      <div className="b3a-wrap">
        <p className="pb-label">어떤 이름으로 올릴까요?</p>
        <div className={`b3a-seg ${d.anon ? 'right' : ''}`}>
          <i />
          <button type="button" className={!d.anon ? 'on' : ''} onClick={() => d.setAnon(false)}>김참빛</button>
          <button type="button" className={d.anon ? 'on' : ''} onClick={() => d.setAnon(true)}>골방 기도자</button>
        </div>
        <p className="b3a-note">{d.anon ? '이름 없이 올라가요 · 마 6:6' : '내 이름이 함께 보여요'}</p>
      </div>
    )
  }
  if (mode === 'switch') {
    return (
      <label className="b3a-switch">
        <span>
          <b>이름 숨기기</b>
          <small>{d.anon ? "지금은 '골방 기도자'로 올라가요" : '지금은 내 이름이 보여요'}</small>
        </span>
        <em className={d.anon ? 'on' : ''}>{d.anon ? '숨김' : '보임'}</em>
        <input type="checkbox" checked={d.anon} onChange={(e) => d.setAnon(e.target.checked)} />
        <i className="pcl-switch lg" />
      </label>
    )
  }
  if (mode === 'check') {
    return (
      <label className={`b3a-check ${d.anon ? 'on' : ''}`}>
        <input type="checkbox" checked={d.anon} onChange={(e) => d.setAnon(e.target.checked)} />
        <span className="b3a-box">{d.anon && <Check size={18} weight="bold" />}</span>
        <span>
          <b>내 이름 대신 '골방 기도자'로 올릴게요</b>
          <small>골방에 들어가 문을 닫고 · 마 6:6</small>
        </span>
      </label>
    )
  }
  return (
    <div className="b3a-wrap">
      <p className="pb-label">어떤 이름으로 올릴까요?</p>
      <div className="b3a-pick">
        <button type="button" className={!d.anon ? 'on' : ''} onClick={() => d.setAnon(false)}>
          <b>김참빛</b><small>내 이름 그대로</small>
        </button>
        <span className="b3a-or">또는</span>
        <button type="button" className={d.anon ? 'on' : ''} onClick={() => d.setAnon(true)}>
          <b>골방 기도자</b><small>이름 없이 · 마 6:6</small>
        </button>
      </div>
    </div>
  )
}

/* ── B3 큰 글씨 고르기: 고른 것만 진하게·크게, 나머지는 흐리게. 설명은 고른 줄 아래에만 ── */
const RightB3 = ({ d }: { d: Draft }) => (
  <>
    <p className="pb-label">누구와 나눌까요?</p>
    <div className="b3-list">
      {AUDS.map((a) => (
        <button key={a.key} type="button" className={`b3-row ${d.aud === a.key ? 'on' : ''}`} onClick={() => d.setAud(a.key)}>
          <b>{a.label}</b>
          <small>{a.sub}</small>
        </button>
      ))}
    </div>
    <AnonB3 d={d} />
    <p className="pb-label mt">지금 마음</p>
    <div className="b3-moods">
      {EMOS.map((e, i) => (
        <span key={e.key}>
          {i > 0 && <i>·</i>}
          <button
            type="button"
            className={d.emo === e.key ? 'on' : ''}
            style={{ '--hue': e.hue } as React.CSSProperties}
            onClick={() => d.setEmo(d.emo === e.key ? null : e.key)}
          >
            {e.label}
          </button>
        </span>
      ))}
    </div>
  </>
)

const RightBIcons = ({ d }: { d: Draft }) => (
  <>
    <h2 className="pb-q sm">누구와 나눌까요?</h2>
    <div className="pb-list">
      {AUDS.map((a) => {
        const I = a.icon
        return (
          <button key={a.key} type="button" className={`pb-row ${a.key === d.aud ? 'on' : ''}`} onClick={() => d.setAud(a.key)}>
            <span className="pb-row-ic"><I size={20} /></span>
            <span className="pb-row-tx"><b>{a.label}</b><small>{a.sub}</small></span>
            <span className="pb-radio" />
          </button>
        )
      })}
    </div>
    <label className={`pb-anon ${d.anonAllowed ? '' : 'off'}`}>
      <span><b>이름 숨기고 '골방 기도자'로</b><small>마 6:6 · 은밀한 중에 보시는 아버지</small></span>
      <input type="checkbox" checked={d.anon} disabled={!d.anonAllowed} onChange={(e) => d.setAnon(e.target.checked)} />
      <i className="pcl-switch" />
    </label>
    <p className="pb-label mt">지금 마음 <small>골라도 되고 안 골라도 돼요</small></p>
    <div className="pb-moods">
      {EMOS.map((e) => (
        <button
          key={e.key}
          type="button"
          className={d.emo === e.key ? 'on' : ''}
          style={{ '--hue': e.hue } as React.CSSProperties}
          onClick={() => d.setEmo(d.emo === e.key ? null : e.key)}
        >
          <EmotionGlyph emotion={e.key} size={16} /> {e.label}
        </button>
      ))}
    </div>
  </>
)

const VariantB = ({ kind = 'b' }: { kind?: BKind }) => {
  const d = useDraft()
  const textOnly = kind !== 'b'
  // 글씨 시안은 2단계 비교가 목적이라 예시 글을 채운 채 2단계에서 연다(뒤로 가면 1단계)
  const [step, setStep] = useState<1 | 2>(textOnly ? 2 : 1)
  useEffect(() => {
    if (textOnly) d.setText(SAMPLE)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const aud = AUDS.find((a) => a.key === d.aud)!
  return (
    <Frame wide>
      <div className="pb-head">
        {step === 2 ? (
          <button type="button" className="pb-back" onClick={() => setStep(1)}><CaretLeft size={22} /></button>
        ) : <span className="pb-back" />}
        <div className="pb-steps"><i className="on" /><i className={step === 2 ? 'on' : ''} /></div>
        <Close />
      </div>
      <div className={`pb-track step-${step} ${textOnly ? 'is-text' : ''}`}>
        {/* 1단계 */}
        <section className="pb-pane">
          <h2 className="pb-q">어떤 기도가 필요하세요?</h2>
          <p className="pb-sub">짧아도 괜찮아요. 하나님은 다 아세요.</p>
          <textarea className="pb-text" placeholder="지금 마음 그대로 적어 주세요" value={d.text} onChange={(e) => d.setText(e.target.value)} />
          <div className="pb-tools">
            <button type="button">{!textOnly && <BookOpenText size={20} />} 말씀 넣기</button>
            <button type="button">{!textOnly && <Microphone size={20} />} 말로 하기</button>
            <SampleFill d={d} />
            <span className="pb-count">{d.text.length}/1000</span>
          </div>
          <div className="pb-cta">
            <button type="button" className="pb-next" disabled={!d.text.trim()} onClick={() => setStep(2)}>다음</button>
          </div>
        </section>
        {/* 2단계 */}
        <section className="pb-pane pb-pane2">
          <div className="pb-left">
            <p className="pb-label">이렇게 올라가요</p>
            <article className="pb-card">
              <div className="pb-card-head">
                <Avatar anon={d.anon} />
                <div>
                  <b>{d.anon ? '골방 기도자' : '김참빛'}</b>
                  <small>방금 · {aud.label}</small>
                </div>
                {d.emoMeta && (
                  <span className="pb-card-mood" style={{ color: d.emoMeta.hue, background: `${d.emoMeta.hue}1a` }}>
                    {!textOnly && <EmotionGlyph emotion={d.emoMeta.key} size={14} />} {d.emoMeta.label}
                  </span>
                )}
              </div>
              <p className="pb-card-text">{d.text || SAMPLE}</p>
              <div className="pb-card-foot">함께 기도하기</div>
            </article>
            <p className="pb-reach">
              {!textOnly && (secretOf(d.aud) ? <LockSimple size={15} /> : <GlobeSimple size={15} />)}
              <span><b>{aud.reach}</b>{d.aud === 'private' ? '만 알아요' : '에게 보여요'}</span>
            </p>
          </div>
          <div className="pb-right">
            {kind === 'b' && <RightBIcons d={d} />}
            {kind === 'b1' && <RightB1 d={d} />}
            {kind === 'b2' && <RightB2 d={d} />}
            {kind === 'b3' && <RightB3 d={d} />}
            <button type="button" className="pb-next full">기도 나누기</button>
          </div>
        </section>
      </div>
    </Frame>
  )
}

/* ═════════ C. 마음 빛깔 ═════════
   벤치마킹: How We Feel(감정=색), Apple 저널 마음 기록.
   마음을 고르면 작성 화면 전체가 그 색으로 아주 옅게 물든다. 공개 범위는 한 줄 세그먼트. */
const VariantC = () => {
  const d = useDraft()
  const [group, setGroup] = useState<'g3' | 'gnew'>('g3')
  const seg: { key: string; label: string; match: (k: AudKey) => boolean; pick: () => void }[] = [
    { key: 'public', label: '교회 전체', match: (k) => k === 'public', pick: () => d.setAud('public') },
    { key: 'group', label: '우리 모임', match: (k) => k === 'g3' || k === 'gnew', pick: () => d.setAud(group) },
    { key: 'pastor', label: '목사님만', match: (k) => k === 'pastor', pick: () => d.setAud('pastor') },
    { key: 'private', label: '나만', match: (k) => k === 'private', pick: () => d.setAud('private') },
  ]
  const segIdx = seg.findIndex((s) => s.match(d.aud))
  const aud = AUDS.find((a) => a.key === d.aud)!
  return (
    <Frame wide tint={d.emoMeta?.hue}>
      <div className="pc-wash" />
      <div className="pc-head">
        <div>
          <h2>기도제목 나누기</h2>
          <p key={d.emo ?? 'none'} className="pc-hint">{d.emoMeta ? d.emoMeta.hint : '혼자 들고 있지 않아도 괜찮아요'}</p>
        </div>
        <Close />
      </div>
      <div className="pc-mood">
        <p className="pc-q">지금 마음은 어떤 빛깔인가요?</p>
        <div className="pc-swatches">
          {EMOS.map((e) => (
            <button
              key={e.key}
              type="button"
              className={d.emo === e.key ? 'on' : ''}
              style={{ '--hue': e.hue } as React.CSSProperties}
              onClick={() => d.setEmo(d.emo === e.key ? null : e.key)}
            >
              <span className="pc-sw"><EmotionGlyph emotion={e.key} size={22} /></span>
              <span className="pc-sw-l">{e.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="pc-paper">
        <input className="pc-subject" placeholder="제목 (선택)" value={d.title} onChange={(e) => d.setTitle(e.target.value)} />
        <textarea className="pc-text" placeholder="예: 이번 주 면접이 있어요. 담대한 마음을 주시길…" value={d.text} onChange={(e) => d.setText(e.target.value)} />
        <div className="pc-tools">
          <button type="button"><BookOpenText size={19} /> 말씀</button>
          <button type="button"><Microphone size={19} /> 말로</button>
          <SampleFill d={d} />
          <span className="pc-count">{d.text.length}/1000</span>
        </div>
      </div>
      <div className="pc-foot">
        <div className="pc-aud">
          <div className="pc-seg" style={{ '--i': segIdx } as React.CSSProperties}>
            <i className="pc-seg-thumb" />
            {seg.map((s) => (
              <button key={s.key} type="button" className={s.match(d.aud) ? 'on' : ''} onClick={s.pick}>{s.label}</button>
            ))}
          </div>
          <div className="pc-aud-sub">
            {(d.aud === 'g3' || d.aud === 'gnew') && (
              <span className="pc-groups">
                {(['g3', 'gnew'] as const).map((g) => (
                  <button key={g} type="button" className={d.aud === g ? 'on' : ''} onClick={() => { setGroup(g); d.setAud(g) }}>
                    {AUDS.find((a) => a.key === g)!.label}
                  </button>
                ))}
              </span>
            )}
            <span className="pc-reach">{aud.sub}</span>
            {d.anonAllowed && (
              <label className="pc-anon">
                <input type="checkbox" checked={d.anon} onChange={(e) => d.setAnon(e.target.checked)} />
                <i className="pcl-switch sm" /> 골방 기도자로
              </label>
            )}
          </div>
        </div>
        <button type="button" className="pc-send" disabled={!d.text.trim()}>기도 나누기</button>
      </div>
    </Frame>
  )
}

/* ═════════ D. 빛이 닿는 곳 ═════════
   참빛 고유 이야기: "나의 기도가 어디까지 비추나". 가운데 촛불(나)에서 빛 원이 목사님 → 모임 → 교회 전체로 번진다.
   공개 범위 = 빛의 반경. 고르면 빛이 그 고리까지 한 번 번진다. 마음은 타일 대신 낱말 한 줄. */
const RINGS: { key: AudKey; r: number; angle: number }[] = [
  { key: 'pastor', r: 62, angle: -90 },
  { key: 'g3', r: 104, angle: -155 },
  { key: 'gnew', r: 104, angle: -25 },
  { key: 'public', r: 146, angle: 90 },
]
const radiusOf = (k: AudKey) => (k === 'private' ? 26 : k === 'pastor' ? 62 : k === 'public' ? 150 : 104)

const VariantD = () => {
  const d = useDraft()
  const aud = AUDS.find((a) => a.key === d.aud)!
  const C = 170
  const pos = (r: number, deg: number) => ({ x: C + r * Math.cos((deg * Math.PI) / 180), y: C + r * Math.sin((deg * Math.PI) / 180) })
  return (
    <Frame wide>
      <div className="pd-grid">
        <div className="pd-write">
          <div className="pd-head">
            <h2>기도제목 나누기</h2>
            <p>적는 순간, 이미 기도가 시작돼요</p>
          </div>
          <input className="pd-subject" placeholder="제목 (선택)" value={d.title} onChange={(e) => d.setTitle(e.target.value)} />
          <textarea className="pd-text" placeholder="말로 다 못 해도 괜찮아요. 지금 마음 그대로면 돼요." value={d.text} onChange={(e) => d.setText(e.target.value)} />
          <div className="pd-tools">
            <button type="button"><BookOpenText size={19} /> 말씀 넣기</button>
            <button type="button"><Microphone size={19} /> 말로 하기</button>
            <SampleFill d={d} />
            <span className="pd-count">{d.text.length}/1000</span>
          </div>
          <div className="pd-mood">
            <span className="pd-mood-q">지금 마음</span>
            {EMOS.map((e) => (
              <button
                key={e.key}
                type="button"
                className={d.emo === e.key ? 'on' : ''}
                style={{ '--hue': e.hue } as React.CSSProperties}
                onClick={() => d.setEmo(d.emo === e.key ? null : e.key)}
              >
                {e.label}
              </button>
            ))}
          </div>
        </div>
        <aside className="pd-light">
          <Close />
          <p className="pd-q">이 기도는 어디까지 비출까요?</p>
          <svg viewBox="0 0 340 340" className="pd-svg" aria-hidden="true">
            <defs>
              <radialGradient id="pdGlow">
                <stop offset="0%" stopColor="var(--pd-core)" stopOpacity="0.95" />
                <stop offset="45%" stopColor="var(--pd-core)" stopOpacity="0.35" />
                <stop offset="100%" stopColor="var(--pd-core)" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle className="pd-glow" cx={C} cy={C} r={radiusOf(d.aud) + 18} fill="url(#pdGlow)" />
            {[62, 104, 146].map((r) => (
              <circle key={r} cx={C} cy={C} r={r} className={`pd-ring ${radiusOf(d.aud) >= r ? 'lit' : ''}`} />
            ))}
            <circle cx={C} cy={C} r={9} className="pd-flame" />
            {RINGS.map((ring) => {
              const p = pos(ring.r, ring.angle)
              const a = AUDS.find((x) => x.key === ring.key)!
              const lit = radiusOf(d.aud) >= ring.r
              return (
                <g key={ring.key} className={`pd-node ${lit ? 'lit' : ''} ${d.aud === ring.key ? 'on' : ''}`} onClick={() => d.setAud(ring.key)}>
                  <circle cx={p.x} cy={p.y} r={6} />
                  <text x={p.x} y={p.y + (ring.angle > 0 ? 24 : -14)} textAnchor="middle">{a.label}</text>
                </g>
              )
            })}
            <g className={`pd-node ${d.aud === 'private' ? 'on lit' : ''}`} onClick={() => d.setAud('private')}>
              <text x={C} y={C + 30} textAnchor="middle" className="pd-me">나</text>
            </g>
          </svg>
          <div className="pd-chips">
            {AUDS.map((a) => (
              <button key={a.key} type="button" className={d.aud === a.key ? 'on' : ''} onClick={() => d.setAud(a.key)}>{a.label}</button>
            ))}
          </div>
          <p className="pd-reach"><b>{aud.reach}</b>{d.aud === 'private' ? '만 알아요' : '에게 닿아요'}</p>
          <label className={`pd-anon ${d.anonAllowed ? '' : 'off'}`}>
            <DoorOpen size={18} />
            <span>이름 대신 '골방 기도자'로 <small>마 6:6</small></span>
            <input type="checkbox" checked={d.anon} disabled={!d.anonAllowed} onChange={(e) => d.setAnon(e.target.checked)} />
            <i className="pcl-switch" />
          </label>
          <button type="button" className="pd-send" disabled={!d.text.trim()}>기도 올려드리기</button>
        </aside>
      </div>
    </Frame>
  )
}

/* 실제 PrayerComposer — 적용 결과 확인용(등록 버튼은 누르지 말 것: 실제 API로 나간다) */
const RealComposer = () => {
  const [open, setOpen] = useState(true)
  return open ? (
    <PrayerComposer onClose={() => setOpen(false)} />
  ) : (
    <div className="pcl-backdrop"><button type="button" className="pb-next" onClick={() => setOpen(true)}>다시 열기</button></div>
  )
}

const VARIANTS = [
  { key: 'real', label: '실제 화면', ref: '적용된 PrayerComposer — 등록은 누르지 마세요(실제 서버로 나가요)', C: RealComposer },
  { key: 'a', label: 'A 한 장의 기도', ref: 'Threads·Apple 저널 — 한 줄기 흐름, 선택지는 눌러야 펼침', C: VariantA },
  { key: 'b', label: 'B 두 걸음', ref: '토스 송금·인스타 게시 — 쓰기 → 미리보며 공개 범위', C: () => <VariantB /> },
  { key: 'b1', label: 'B1 글씨 목록', ref: 'B 흐름 · 아이콘 없이 이름+설명, 고른 줄에 파란 선 · 함께/조용히 두 묶음', C: () => <VariantB kind="b1" /> },
  { key: 'b2', label: 'B2 한 문장', ref: 'B 흐름 · 고를 것이 문장 속 빈칸 — "교회 전체와 나눌게요. 지금 마음은 슬픔이에요."', C: () => <VariantB kind="b2" /> },
  { key: 'b3', label: 'B3 큰 글씨', ref: 'B 흐름 · 고른 것만 크고 진하게, 나머지는 흐리게 · 마음은 낱말 한 줄', C: () => <VariantB kind="b3" /> },
  { key: 'c', label: 'C 마음 빛깔', ref: 'How We Feel — 마음 고르면 화면이 그 색으로 물듦', C: VariantC },
  { key: 'd', label: 'D 빛이 닿는 곳', ref: '참빛 고유 — 공개 범위 = 촛불 빛이 번지는 반경', C: VariantD },
]

/* B3 글씨체 비교 — 선택지·질문만 바꾼다(본문 기도 글은 읽기 쉬운 프리텐다드 유지). 시안이라 구글 폰트를 직접 불러 온다 */
const FONTS = [
  { key: 'pre', label: '지금 (프리텐다드)' },
  { key: 'gowun', label: '고운돋움' },
  { key: 'jua', label: '주아' },
  { key: 'dongle', label: '동글' },
  { key: 'sunflower', label: '해바라기' },
  { key: 'gaegu', label: '개구 (손글씨)' },
] as const
const FONT_CSS =
  'https://fonts.googleapis.com/css2?family=Gowun+Dodum&family=Jua&family=Dongle:wght@400;700&family=Sunflower:wght@500;700&family=Gaegu:wght@400;700&display=swap'

const PrayerComposerLab = () => {
  const [sp, setSp] = useSearchParams()
  const v = VARIANTS.find((x) => x.key === sp.get('v')) ?? VARIANTS[0]
  const { theme, toggleTheme } = useTheme()
  const top = useRef<HTMLDivElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [v.key])
  const Cmp = v.C
  const font = sp.get('font') ?? 'gowun'
  useEffect(() => {
    if (document.getElementById('pcl-fonts')) return
    const link = document.createElement('link')
    link.id = 'pcl-fonts'
    link.rel = 'stylesheet'
    link.href = FONT_CSS
    document.head.appendChild(link)
  }, [])
  const setParam = (k: string, val: string) => {
    const next = new URLSearchParams(sp)
    next.set(k, val)
    setSp(next)
  }
  return (
    <div className="pcl-root" ref={top}>
      <nav className="pcl-nav">
        {VARIANTS.map((x) => (
          <button key={x.key} type="button" className={x.key === v.key ? 'on' : ''} onClick={() => setSp({ v: x.key })}>{x.label}</button>
        ))}
        <button type="button" className="pcl-theme" onClick={toggleTheme}>{theme === 'dark' ? '라이트' : '다크'}</button>
      </nav>
      <p className="pcl-ref">{v.ref}</p>
      {v.key === 'b3' && (
        <nav className="pcl-subnav">
          <span>이름 숨기기 방식</span>
          {ANON_MODES.map((m) => (
            <button key={m.key} type="button" className={(sp.get('anon') ?? 'switch') === m.key ? 'on' : ''} onClick={() => setParam('anon', m.key)}>{m.label}</button>
          ))}
        </nav>
      )}
      {v.key === 'b3' && (
        <nav className="pcl-subnav">
          <span>글씨체</span>
          {FONTS.map((f) => (
            <button key={f.key} type="button" className={font === f.key ? 'on' : ''} onClick={() => setParam('font', f.key)}>{f.label}</button>
          ))}
        </nav>
      )}
      <div className={v.key === 'b3' ? `pcl-font-${font}` : undefined}>
        <Cmp key={v.key} />
      </div>
    </div>
  )
}

export default PrayerComposerLab
