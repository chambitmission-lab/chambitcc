import { useState } from 'react'
import { useLanguage } from '../../../contexts/LanguageContext'
import { useAboutContent } from '../../../hooks/useAboutContent'
import { EditableText } from '../../../components/AboutEditor'
import { BusIcon, CarIcon, ParkingIcon, SproutIcon, SubwayIcon } from '../icons'
import FirstVisitCard from './FirstVisitCard'
import SayText from './SayText'

type Tab = 'transit' | 'drive' | 'first'

/** 수도권 지하철 호선 색 — 역에서 보던 그 색 동그라미가 가장 빨리 읽힌다 */
const LINE_COLOR: Record<string, string> = {
  '1': '#0052A4',
  '2': '#00A84D',
  '3': '#EF7C1C',
  '4': '#00A5DE',
  '5': '#996CAC',
  '6': '#CD7C2F',
  '7': '#747F00',
  '8': '#E6186C',
  '9': '#BDB092',
}

interface TransportInfoProps {
  isAdminUser: boolean
}

/**
 * 오시는 방법 — 한 장의 카드. 머리에 전환 탭(대중교통 / 자가용·주차 / 처음 오시는 분), 그 아래 내용.
 *
 * 탭 줄과 내용이 따로 뜬 카드 두 장이던 것을 한 장으로 묶었다(2026-12-21) — 탭이 무엇을
 * 바꾸는지 한눈에 이어진다. 고른 탭은 파란 인장 대신 흰 엄지 + 파란 글자로 조용히 표시하고,
 * 안쪽 정보 칸은 카드 속 카드가 되지 않게 가는 선으로만 나눈다.
 * 값이 빈 타일은 방문자에게 숨기고 관리자에게만 등록 자리로 보인다.
 */
const TransportInfo = ({ isAdminUser }: TransportInfoProps) => {
  const { t, language } = useLanguage()
  const { tx } = useAboutContent()
  const ko = language === 'ko'

  const [tab, setTab] = useState<Tab>('transit')

  const subwayExit = tx('visitSubwayExit').trim()
  const busBody = tx('visitBusBody').trim()
  const parkingBody = tx('visitParkingBody').trim()
  const parkingTip = tx('visitParkingTip').trim()
  const parkingCapacity = tx('visitParkingCapacity').trim()
  const parkingNearby = tx('visitParkingNearby').trim()

  // 호선 번호는 히어로 경로 레일과 같은 편집 문구에서 읽는다(두 곳이 어긋나지 않게)
  const line = tx('visitRouteStep1Desc').match(/\d+/)?.[0]

  const TABS: { key: Tab; Icon: typeof SubwayIcon; label: string }[] = [
    { key: 'transit', Icon: SubwayIcon, label: t('visitTransitTitle') },
    { key: 'drive', Icon: CarIcon, label: t('visitDriveTitle') },
    { key: 'first', Icon: SproutIcon, label: t('visitFirstTabLabel') },
  ]
  const index = TABS.findIndex((x) => x.key === tab)

  return (
    <section className="visit-guide">
      {/* 탭 — 옅은 트랙 위를 미끄러지는 흰 엄지 */}
      <div className="visit-tabs" role="tablist" aria-label={t('visitTransitTitle')}>
        <span
          aria-hidden="true"
          className="visit-tabs-marker"
          style={{
            width: `calc((100% - 0.5rem) / ${TABS.length})`,
            transform: `translateX(${Math.max(index, 0) * 100}%)`,
          }}
        />
        {TABS.map(({ key, Icon, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`visit-tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`visit-panel-${key}`}
            className={`visit-tab${tab === key ? ' is-active' : ''}`}
            onClick={() => setTab(key)}
          >
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 대중교통 — 지하철(큰 타일) + 버스 */}
      {tab === 'transit' && (
        <div className="visit-bento" id="visit-panel-transit" role="tabpanel" aria-labelledby="visit-tab-transit">
          <article className="visit-tile visit-tile--wide">
            {/* 머리말 — 역에서 보던 호선 색 동그라미가 아이콘 자리를 맡는다 */}
            <h3 className="visit-tile-title">
              {line && LINE_COLOR[line] ? (
                <span className="visit-line-badge" style={{ background: LINE_COLOR[line] }}>
                  {line}
                </span>
              ) : (
                <SubwayIcon size={16} />
              )}
              <span>{t('visitSubwayTitle')}</span>
            </h3>
            {(subwayExit || isAdminUser) && (
              <p className="visit-exit">
                <span className="visit-exit-badge">
                  <EditableText fieldKey="visitSubwayExit" isAdmin={isAdminUser}>
                    {subwayExit || (isAdminUser ? '—' : '')}
                  </EditableText>
                </span>
                <span>{t('visitExitLabel')}</span>
              </p>
            )}
            <p className="visit-say">
              <EditableText fieldKey="visitSubwayBody" multiline isAdmin={isAdminUser}>
                <SayText text={tx('visitSubwayBody')} />
              </EditableText>
            </p>
          </article>

          {(busBody || isAdminUser) && (
            <article className="visit-tile visit-tile--wide">
              <h3 className="visit-tile-title">
                <BusIcon size={16} />
                <span>{t('visitBusTitle')}</span>
              </h3>
              <p className="visit-say">
                <EditableText fieldKey="visitBusBody" multiline isAdmin={isAdminUser}>
                  <SayText text={busBody || (ko ? '버스 노선을 등록해주세요' : 'Add bus routes')} />
                </EditableText>
              </p>
            </article>
          )}
        </div>
      )}

      {/* 자가용·주차 — 내비(넓게) / 주차 대수(숫자 타일) / 주차 안내 / 꿀팁 / 공영주차장 */}
      {tab === 'drive' && (
        <div className="visit-bento" id="visit-panel-drive" role="tabpanel" aria-labelledby="visit-tab-drive">
          <article className="visit-tile visit-tile--wide">
            <h3 className="visit-tile-title">
              <CarIcon size={16} />
              <span>{t('visitCarTitle')}</span>
            </h3>
            <p className="visit-say">
              <EditableText fieldKey="visitCarBody" multiline isAdmin={isAdminUser}>
                <SayText text={tx('visitCarBody')} />
              </EditableText>
            </p>
          </article>

          {(parkingCapacity || isAdminUser) && (
            <article className="visit-tile visit-tile--stat">
              <span className="visit-tile-label">
                <ParkingIcon size={14} />
                <span>{t('visitParkingCapacityLabel')}</span>
              </span>
              <span className={`visit-stat${parkingCapacity ? '' : ' is-empty'}`}>
                <EditableText fieldKey="visitParkingCapacity" isAdmin={isAdminUser}>
                  {parkingCapacity || (ko ? '대수 입력' : 'Add count')}
                </EditableText>
                {parkingCapacity && <span className="visit-stat-unit">{t('visitParkingCapacityUnit')}</span>}
              </span>
            </article>
          )}

          {(parkingBody || isAdminUser) && (
            <article className={`visit-tile${parkingCapacity || isAdminUser ? '' : ' visit-tile--wide'}`}>
              <h3 className="visit-tile-title">
                <ParkingIcon size={16} />
                <span>{t('visitParkingTitle')}</span>
              </h3>
              <p className="visit-body-text">
                <EditableText fieldKey="visitParkingBody" multiline isAdmin={isAdminUser}>
                  {parkingBody || (ko ? '주차 안내를 등록해주세요' : 'Add parking info')}
                </EditableText>
              </p>
            </article>
          )}

          {(parkingTip || isAdminUser) && (
            <article className="visit-tile visit-tile--tip">
              <span className="visit-tile-label">{t('visitParkingTipLabel')}</span>
              <p className="visit-body-text">
                <EditableText fieldKey="visitParkingTip" multiline isAdmin={isAdminUser}>
                  {parkingTip || (ko ? '혼잡 시간대·무료 주차 팁을 등록해주세요' : 'Add a free-parking tip')}
                </EditableText>
              </p>
            </article>
          )}

          {(parkingNearby || isAdminUser) && (
            <article className="visit-tile">
              <span className="visit-tile-label">{t('visitParkingNearbyLabel')}</span>
              <p className="visit-body-text">
                <EditableText fieldKey="visitParkingNearby" multiline isAdmin={isAdminUser}>
                  {parkingNearby || (ko ? '주변 공영주차장 이름·거리·요금을 등록해주세요' : 'Add nearby public parking')}
                </EditableText>
              </p>
            </article>
          )}
        </div>
      )}

      {/* 처음 오시는 분 — 새가족 등록으로 가는 문 */}
      {tab === 'first' && (
        <div className="visit-bento" id="visit-panel-first" role="tabpanel" aria-labelledby="visit-tab-first">
          <FirstVisitCard isAdminUser={isAdminUser} />
        </div>
      )}
    </section>
  )
}

export default TransportInfo
