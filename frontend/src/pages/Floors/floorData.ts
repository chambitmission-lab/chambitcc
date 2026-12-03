/**
 * /floors 교회 층별 안내 데이터 — 레거시 '교회 층별 안내' 표 + 층별 사진(2026-11-30 촬영본, 제미나이 보정·로고 제거).
 * 층마다 "걸어서 둘러보기" 걸음(사진 한 장 + 이끄는 말 + 한 줄 설명)을 둔다.
 * 4층은 없다(예배실이 높아 5층에 위쪽 입구가 있음).
 */
import { FLOOR_BLUR } from './floorBlur'

export type FloorPic = { src: string; srcSet: string; blur: string }

const urls = (g: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(g).map(([k, v]) => [k.split('/').pop()!.replace('.webp', ''), v as string]))
// 큰 사진(약 1300px)과 작은 사진(800px, sm/) — 화면 폭·배율에 맞는 쪽만 받는다
const FULL = urls(import.meta.glob('../../assets/floor-guide/*.webp', { eager: true, query: '?url', import: 'default' }))
const SMALL = urls(import.meta.glob('../../assets/floor-guide/sm/*.webp', { eager: true, query: '?url', import: 'default' }))

const pic = (name: string): FloorPic => ({
  src: FULL[name],
  srcSet: `${SMALL[name]} 800w, ${FULL[name]} 1300w`,
  blur: FLOOR_BLUR[name],
})

const b1Hall = pic('b1-3')
const b1Lounge = pic('b1-2')
const b1Stage = pic('b1-4')
const b1Lit = pic('b1-1')
const b2Gate = pic('b2-2')
const b2Park = pic('b2-1')
const f1Entry = pic('f1-6')
const f1Cafe = pic('f1-5')
const f1Office = pic('f1-1')
const f1Infant = pic('f1-2')
const f1Kinder = pic('f1-3')
const f1Rest = pic('f1-4')
const f2Choir = pic('f2-1')
const f2Staff = pic('f2-2')
const f2Session = pic('f2-4')
const f2Chapel = pic('f2-5')
const f2Youth = pic('f2-3')
const f3Lobby = pic('f3-2')
const f3Sanctuary = pic('f3-1')
const f3Newcomer = pic('f3-3')
const f5Door = pic('f5-1')
const f6Dining = pic('f6-1')
const f6Fellowship = pic('f6-2')

export type Lang = 'ko' | 'en'
type T = Record<Lang, string>

export type FloorStep = { pic: FloorPic; lead: T; text: T; alt: T }
export type Floor = {
  key: string
  short: string
  label: T
  /** 엘리베이터 버튼 아래 짧은 이름 */
  tag: T
  rooms: T
  restroom?: boolean
  steps: FloorStep[]
}

const s = (pic: FloorPic, alt: [string, string], lead: [string, string], text: [string, string]): FloorStep => ({
  pic,
  alt: { ko: alt[0], en: alt[1] },
  lead: { ko: lead[0], en: lead[1] },
  text: { ko: text[0], en: text[1] },
})

export const FLOORS: Floor[] = [
  {
    key: '6',
    short: '6F',
    label: { ko: '6층', en: '6th floor' },
    tag: { ko: '식당', en: 'Dining' },
    rooms: { ko: '식당 · 새가족 교제실', en: 'Dining hall · Newcomer fellowship room' },
    restroom: true,
    steps: [
      s(f6Dining, ['6층 식당', 'Dining hall'], ['예배를 마치면', 'After the service'], ['6층 식당에서 함께 점심을 나눠요.', 'We share lunch together in the 6th-floor dining hall.']),
      s(f6Fellowship, ['새가족 교제실', 'Newcomer fellowship room'], ['처음 오셨다면', 'If you are new'], ['새가족 교제실에서 편하게 차 한 잔 나눠요.', 'Have a cup of tea with us in the newcomer fellowship room.']),
    ],
  },
  {
    key: '5',
    short: '5F',
    label: { ko: '5층', en: '5th floor' },
    tag: { ko: '예배실 위쪽', en: 'Upper seats' },
    rooms: { ko: '예배실 입구 · 방송실', en: 'Upper sanctuary entrance · Media room' },
    steps: [
      s(f5Door, ['5층 예배실 입구', 'Upper sanctuary entrance'], ['5층에 내리면', 'On the 5th floor'], ['예배실 위쪽 자리로 들어가는 입구예요.', 'This door leads to the upper seats of the sanctuary.']),
    ],
  },
  {
    key: '3',
    short: '3F',
    label: { ko: '3층', en: '3rd floor' },
    tag: { ko: '예배실', en: 'Sanctuary' },
    rooms: { ko: '예배실 · 로비 · 새가족실', en: 'Sanctuary · Lobby · Newcomer room' },
    steps: [
      s(f3Lobby, ['3층 로비', '3rd-floor lobby'], ['3층에 내리면', 'On the 3rd floor'], ['예배실 앞 로비가 맞아 줘요.', 'The lobby in front of the sanctuary welcomes you.']),
      s(f3Sanctuary, ['예배실', 'Sanctuary'], ['문을 열고 들어서면', 'Step inside'], ['주일 예배를 드리는 예배실이에요.', 'This is the sanctuary where we worship on Sundays.']),
      s(f3Newcomer, ['새가족실', 'Newcomer room'], ['예배를 마치고', 'After the service'], ['처음 오셨다면 새가족실에 들러 주세요. 반갑게 맞아 드려요.', 'If you are new, please stop by the newcomer room. We would love to meet you.']),
    ],
  },
  {
    key: '2',
    short: '2F',
    label: { ko: '2층', en: '2nd floor' },
    tag: { ko: '청년·교역자', en: 'Youth · Pastors' },
    rooms: { ko: '찬양대실 · 교역자실 · 당회실 · 소예배실 · 청년부실', en: 'Choir · Pastors’ office · Session room · Chapel · Young adults' },
    restroom: true,
    steps: [
      s(f2Chapel, ['소예배실', 'Chapel'], ['작은 예배는', 'Smaller services'], ['소예배실에서 모여요.', 'gather in the chapel.']),
      s(f2Choir, ['찬양대실', 'Choir room'], ['찬양대는', 'The choir'], ['예배 전 찬양대실에서 함께 연습해요.', 'practices together in the choir room before the service.']),
      s(f2Youth, ['청년부실', 'Young adults room'], ['청년들은', 'Young adults'], ['청년부실에서 모이고 교제해요.', 'meet and share life in this room.']),
      s(f2Staff, ['교역자실', 'Pastors’ office'], ['목회자를 만나려면', 'To see a pastor'], ['교역자실을 찾아 주세요.', 'please visit the pastors’ office.']),
      s(f2Session, ['당회실', 'Session room'], ['교회 일을 의논하는', 'Where elders meet'], ['당회실이에요.', 'This is the session room.']),
    ],
  },
  {
    key: '1',
    short: '1F',
    label: { ko: '1층', en: '1st floor' },
    tag: { ko: '입구·카페', en: 'Entrance · Café' },
    rooms: { ko: '출입구 · 토브 카페 · 사무실 · 영유아부실 · 유치부실', en: 'Entrance · Tov Café · Office · Infants · Kindergarten' },
    // 화장실은 걸음 6에 사진으로 있어 따로 안내하지 않는다
    steps: [
      s(f1Entry, ['1층 출입구', 'Main entrance'], ['출입구로 들어서면', 'Through the entrance'], ['교회 소식과 사진이 걸린 로비예요.', 'You will find a lobby with church news and photos.']),
      s(f1Cafe, ['토브 카페', 'Tov Café'], ['커피 한 잔은', 'For a coffee'], ['토브 카페에서 쉬어 가세요.', 'take a break at Tov Café.']),
      s(f1Infant, ['영유아부실', 'Infants room'], ['아기와 함께라면', 'With a baby'], ['영유아부실이 같은 1층에 있어요.', 'the infants room is right here on the 1st floor.']),
      s(f1Kinder, ['유치부실', 'Kindergarten room'], ['유치부 아이는', 'Kindergarten children'], ['유치부실에서 예배드려요.', 'worship in the kindergarten room.']),
      s(f1Office, ['교회 사무실', 'Church office'], ['궁금한 일은', 'Any questions'], ['사무실에 물어봐 주세요.', 'ask us at the church office.']),
      s(f1Rest, ['1층 화장실', '1st-floor restroom'], ['화장실은', 'Restrooms'], ['복도 끝에 있어요.', 'are at the end of the hallway.']),
    ],
  },
  {
    key: 'b1',
    short: 'B1',
    label: { ko: '지하 1층', en: 'Basement 1' },
    tag: { ko: '오르겔 홀', en: 'Orgel Hall' },
    rooms: { ko: '오르겔 홀', en: 'Orgel Hall' },
    restroom: true,
    steps: [
      s(b1Lounge, ['오르겔 홀 앞 쉼터', 'Lounge in front of Orgel Hall'], ['지하 1층에 내리면', 'On basement 1'], ['홀 앞 쉼터가 보여요. 문 앞에서 잠시 쉬어 가세요.', 'You will see a lounge. Rest a moment before the doors.']),
      s(b1Hall, ['객석에서 본 무대', 'The stage from the seats'], ['문을 열고 들어서면', 'Step inside'], ['계단식 객석 너머로 무대가 보여요.', 'The stage opens up beyond the tiered seats.']),
      s(b1Stage, ['무대에서 본 객석', 'The seats from the stage'], ['무대에 서면', 'From the stage'], ['찬양팀·연주자는 여기서 객석을 마주해요.', 'worship teams and musicians face the audience.']),
      s(b1Lit, ['조명이 켜진 무대 위', 'The stage with lights on'], ['조명이 켜지면', 'When the lights are on'], ['집회와 연주회 때는 이렇게 바뀌어요.', 'the hall comes alive for gatherings and concerts.']),
    ],
  },
  {
    key: 'b2',
    short: 'B2',
    label: { ko: '지하 2층', en: 'Basement 2' },
    tag: { ko: '주차장', en: 'Parking' },
    rooms: { ko: '주차장', en: 'Parking' },
    steps: [
      s(b2Gate, ['주차장 출입구', 'Parking entrance'], ['차로 오셨다면', 'If you drive'], ['"주차" 표지판이 있는 출입구로 내려오세요.', 'come down through the entrance marked “Parking”.']),
      s(b2Park, ['지하 주차장', 'Underground parking'], ['차를 대고', 'After parking'], ['엘리베이터로 원하는 층에 올라가요.', 'take the elevator up to any floor.']),
    ],
  },
]

export const DEFAULT_FLOOR = '1'
export const floorByKey = (k: string | null) => FLOORS.find((f) => f.key === k)
