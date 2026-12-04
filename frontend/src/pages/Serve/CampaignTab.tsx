// 사역과 섬김 · 제자리(RE:) 캠페인 탭 — 2022년 회복 캠페인 (옛 홈페이지 '제자RE 캠페인 사역')
// 담임목사 편지 + 네 가지 회복(예배·교육·교제·훈련). 원문 네 색(주황·파랑·초록·노랑)을 회복 갈래의 표시로 살렸다.
// 내용이 고정된 글이라 서버 없이 여기 둔다. 발자취 2022-06-03 순간과 같은 캠페인이다.
import { Link } from 'react-router-dom'
import { SignatureLine } from '../../components/common/SignatureLine'
import { ArrowRight, Church, GraduationCap, Handshake, Heart, Plant, type Icon } from '../../components/icons/phosphor'

const LETTER: string[] = [
  "이메일을 보낼 때면 보낸 글에 대한 답장란에 'Re:'가 있습니다. 아마도 응답이라는 'Reply'의 약자일 겁니다. 그런데 요즘 우리 사회에서 언제부터인가 'Re:'라는 말을 많이 사용하고 있습니다. 코로나19로 무너졌던 것을 다시금 회복해 보자는 의미로 생각됩니다.",
  '교회는 어떤가요? 지난 2년 이상의 시간 동안 교회는 많은 것을 잃어버렸습니다. 세상의 과도한 억측과 오해로 인해 혹자는 60,000여 한국교회 중 10,000여 교회가 문을 닫거나 교회로서의 사명을 감당하지 못하게 되었다고 합니다. 코로나19의 쓰나미가 한국교회에 가져온 상처는 너무나 큽니다.',
  '우리 참빛교회도 지난 2년 이상의 시간 동안 코로나19와 교회 내부의 깊은 아픔으로 많은 것을 잃어버렸습니다. 예배, 교제, 교육, 훈련 등이 무너졌습니다. 성도들의 마음속에 영적인 패배감도 가득했습니다.',
  '이제 이 모든 무너졌던 것을 회복해야겠습니다. 그리고 회복을 넘어 참빛교회 제2의 부흥을 꿈꿔야겠습니다. 이를 위해 제자리(제자RE:) 캠페인을 시작합니다. 그동안 잃어버린 모든 것은 이제 제자리를 찾아야 합니다. "안 된다"고 하지 마십시오. "아직은 멀었다"는 말도 하지 마십시오. 주님과 함께, 성도들과 함께 다시 해 봅시다. 주님이 우리와 함께하실 것입니다.',
]

type Pillar = {
  key: string
  tag: string
  pair: string
  en: string
  slogan: string
  lines: string[]
  note?: string
  icon: Icon
  /** 원문 색 — 갈래 표시(띠·꼬리표)에만 쓴다 */
  color: string
}

const PILLARS: Pillar[] = [
  {
    key: 'worship',
    tag: '예배',
    pair: '대그룹',
    en: 'Worship',
    slogan: '영상에서 현장으로!',
    lines: ['코로나 전 예배의 자리를 회복합시다.', '서로서로 권면하고 돌아보아 빈자리를 채웁시다.', '6월부터 주일 1부 이른 예배를 회복합니다.'],
    icon: Church,
    color: '#e8582f',
  },
  {
    key: 'education',
    tag: '교육',
    pair: '다음세대',
    en: 'Education',
    slogan: '오늘에서 내일로!',
    lines: ['교육부서의 현장 예배를 회복합시다.', '부모(가정)와 교사(교회)가 함께합시다.', '내일(다음세대)을 꿈꾸며 헌신합시다.'],
    note: '가정에서 영상으로 예배드리는 자녀들을 교회학교 예배 현장으로 보내 주십시오.',
    icon: GraduationCap,
    color: '#2f9ee8',
  },
  {
    key: 'relationship',
    tag: '교제',
    pair: '소그룹',
    en: 'Relationship',
    slogan: '격리에서 결합으로!',
    lines: [
      '교회의 각종 소그룹 모임(구역, 봉사부서, 기관 등)을 다시 시작합시다.',
      '소그룹에 소외된 지체가 없도록 권하여 함께 이끌어 주세요.',
      '구역모임 현황을 매주 보고해 주시고 성도의 교제를 사진으로 남겨 주세요.',
    ],
    icon: Handshake,
    color: '#4fae3c',
  },
  {
    key: 'discipleship',
    tag: '훈련',
    pair: '제자',
    en: 'Discipleship',
    slogan: '정체에서 성장으로!',
    lines: [
      '제자 되고 제자 삼기 — 배우고 가르쳐야 합니다.',
      '신앙 성장을 위해 교회에서 제공하는 각종 훈련에 동참합시다.',
      '훈련과 봉사의 균형을 이루는 참빛 성도가 됩시다.',
    ],
    note: '봉사부서에 사역자가 필요합니다. 자원하여 동참해 주시기 바랍니다.',
    icon: Plant,
    color: '#d39a0c',
  },
]

const cardCls =
  'relative rounded-[22px] bg-white dark:bg-card-dark border border-gray-200/80 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.04)]'

const CampaignTab = () => (
  <div className="space-y-8">
    {/* 표지 — 원문처럼 마음 하나와 네 색 띠 */}
    <section className={`${cardCls} overflow-hidden`}>
      <div className="relative px-5 pt-8 pb-7 lg:px-10 lg:pt-11 lg:pb-9 text-center bg-gradient-to-b from-rose-50 to-white dark:from-rose-500/[0.08] dark:to-transparent">
        <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-white dark:bg-white/10 text-rose-500 shadow-sm">
          <Heart size={30} weight="fill" />
        </span>
        <p className="mt-4 text-[15px] font-semibold text-gray-600 dark:text-white/65">2022년 회복(Restoration) 캠페인</p>
        <h2 className="mt-1.5 text-[26px] lg:text-[34px] font-extrabold tracking-[-0.03em] text-ink-strong">
          참빛교회 <span className="text-rose-600 dark:text-rose-400">제자리(RE:)</span> 캠페인
        </h2>
        <p className="mt-4 mx-auto max-w-[34em] text-[16.5px] lg:text-[18px] leading-[1.75] text-gray-700 dark:text-white/80 break-keep">
          “만군의 하나님이여 우리를 회복하여 주시고 주의 얼굴의 광채를 비추사 우리가 구원을 얻게 하소서.”
          <span className="block mt-1 text-[15px] font-bold text-rose-600 dark:text-rose-400">시편 80:7</span>
        </p>
      </div>
      <div className="grid grid-cols-4 h-1.5" aria-hidden>
        {PILLARS.map((p) => (
          <span key={p.key} style={{ background: p.color }} />
        ))}
      </div>
    </section>

    {/* 담임목사 편지 */}
    <section className={`${cardCls} px-5 py-6 lg:px-10 lg:py-8`}>
      <h2 className="text-[21px] lg:text-[24px] font-extrabold tracking-[-0.02em] text-ink-strong">
        제자리(RE:) 캠페인<span className="font-semibold text-gray-600 dark:text-white/65">을 시작하며</span>
      </h2>
      <div className="mt-4 space-y-4">
        {LETTER.map((para, i) => (
          <p key={i} className="text-[16.5px] leading-[1.85] text-gray-800 dark:text-white/80 break-keep">
            {para}
          </p>
        ))}
      </div>
      {/* 서명 — 인사말(/greeting)·교회 소개(/about)와 같은 사인 잉크 */}
      <div className="mt-6 flex flex-col items-end text-[15.5px] font-semibold text-gray-700 dark:text-white/75">
        <span>복있는 사람,</span>
        <span className="flex items-center">
          <SignatureLine
            text="참빛교회 담임목사 안동철"
            name="안동철"
            className="inline-block w-[5.1em] h-[2.1em] ml-[0.3em] align-middle object-contain opacity-[0.92] select-none [filter:var(--ink-glyph-filter,none)]"
          />
        </span>
      </div>
    </section>

    {/* 네 가지 회복 */}
    <section>
      <div className="px-1 mb-3">
        <h2 className="text-[20px] lg:text-[22px] font-extrabold tracking-[-0.02em] text-ink-strong">네 가지 자리를 회복합니다</h2>
        <p className="mt-1 text-[15px] leading-relaxed text-gray-600 dark:text-white/65 break-keep">예배 · 교육 · 교제 · 훈련 — 잃어버린 자리마다 다시 제자리를 찾습니다.</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-2 lg:items-stretch">
        {PILLARS.map((p) => {
          const PillarIcon = p.icon
          return (
            <article key={p.key} className={`${cardCls} overflow-hidden`}>
              <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: p.color }} aria-hidden />
              <div className="px-5 pt-6 pb-5 lg:px-6">
                <div className="flex items-center gap-3">
                  <span className="shrink-0 w-12 h-12 rounded-2xl grid place-items-center text-white" style={{ background: p.color }}>
                    <PillarIcon size={26} weight="fill" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-gray-600 dark:text-white/60">
                      제자리(RE:) · <span style={{ color: p.color }}>{p.tag}</span> · {p.pair}
                    </p>
                    <p className="text-[13px] font-semibold tracking-[0.04em] text-gray-500 dark:text-white/50">{p.en}</p>
                  </div>
                </div>
                <h3 className="mt-4 text-[22px] font-extrabold tracking-[-0.02em] text-ink-strong">{p.slogan}</h3>
                <ul className="mt-3 space-y-2">
                  {p.lines.map((line, i) => (
                    <li key={i} className="flex gap-2.5 text-[16px] leading-[1.7] text-gray-800 dark:text-white/80 break-keep">
                      <span className="shrink-0 mt-[0.7em] w-1.5 h-1.5 rounded-full" style={{ background: p.color }} aria-hidden />
                      {line}
                    </li>
                  ))}
                </ul>
                {p.note && (
                  <p className="mt-3 rounded-xl bg-gray-50 dark:bg-white/[0.04] px-3.5 py-2.5 text-[15px] leading-relaxed text-gray-700 dark:text-white/70 break-keep">{p.note}</p>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </section>

    <p className="px-1 text-[15px] text-gray-600 dark:text-white/60 break-keep">
      2022년 6월에 시작한 캠페인이에요. 이후 이야기는{' '}
      <Link to="/history" className="inline-flex items-center gap-1 font-bold text-brand underline-offset-2 hover:underline">
        발자취에서 보기
        <ArrowRight size={15} weight="bold" />
      </Link>
    </p>
  </div>
)

export default CampaignTab
