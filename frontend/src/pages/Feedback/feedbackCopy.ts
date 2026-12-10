// 의견 보내기 화면 문구 — 이 화면에서만 쓰니 공용 사전(첫 번들)에 넣지 않고 여기 둔다.
import type { FeedbackKind, FeedbackStatus } from '../../types/feedback'

interface KindCopy {
  label: string
  desc: string
  placeholder: string
}

interface FeedbackCopy {
  title: string
  back: string
  introTitle: string
  introBody: string
  stepKind: string
  stepContent: string
  kinds: Record<FeedbackKind, KindCopy>
  addPhoto: string
  photoHint: string
  removePhoto: string
  autoInfo: string
  send: string
  sending: string
  tooShort: string
  sentTitle: string
  sentBody: string
  writeMore: string
  mineTitle: string
  mineEmpty: string
  replyFrom: string
  status: Record<FeedbackStatus, string>
  statusHint: Record<FeedbackStatus, string>
  photoFail: string
  loadFail: string
  retry: string
}

export const FEEDBACK_COPY: Record<'ko' | 'en', FeedbackCopy> = {
  ko: {
    title: '의견 보내기',
    back: '뒤로',
    introTitle: '앱을 함께 다듬어 가요',
    introBody: '쓰시다가 안 되는 것, 불편한 것, 있었으면 하는 것을 편하게 알려 주세요. 살펴보고 고치면 알림으로 알려드릴게요.',
    stepKind: '어떤 일인가요?',
    stepContent: '자세히 알려 주세요',
    kinds: {
      bug: {
        label: '안 돼요',
        desc: '눌러도 안 되거나, 화면이 이상해요',
        placeholder: '예) 주보 화면에서 사진이 안 나와요. 아래로 내리면 하얗게 보여요.',
      },
      inconvenience: {
        label: '불편해요',
        desc: '되긴 하는데 쓰기 어렵거나 헷갈려요',
        placeholder: '예) 글씨가 작아서 읽기 힘들어요. 버튼이 어디 있는지 찾기 어려워요.',
      },
      idea: {
        label: '이런 게 있으면 좋겠어요',
        desc: '새로 생겼으면 하는 것',
        placeholder: '예) 수요예배 설교도 다시 들을 수 있으면 좋겠어요.',
      },
    },
    addPhoto: '화면 사진 넣기',
    photoHint: '화면을 찍은 사진이 있으면 훨씬 빨리 찾을 수 있어요 (3장까지, 안 넣어도 돼요)',
    removePhoto: '사진 빼기',
    autoInfo: '보시던 화면과 휴대폰 종류가 함께 전해져요. 따로 적지 않으셔도 돼요.',
    send: '보내기',
    sending: '보내는 중…',
    tooShort: '두 글자 이상 적어 주세요',
    sentTitle: '잘 받았어요. 고맙습니다!',
    sentBody: '살펴보고 답을 드릴게요. 아래 "내가 보낸 의견"에서 진행 상황을 볼 수 있어요.',
    writeMore: '하나 더 보내기',
    mineTitle: '내가 보낸 의견',
    mineEmpty: '아직 보낸 의견이 없어요',
    replyFrom: '교회에서 온 답장',
    status: {
      received: '접수됨',
      checking: '확인 중',
      fixed: '고쳤어요',
      later: '다음에 반영',
      declined: '살펴봤어요',
    },
    statusHint: {
      received: '잘 받았어요. 곧 살펴볼게요.',
      checking: '지금 살펴보고 있어요.',
      fixed: '고쳤어요. 알려 주셔서 고맙습니다.',
      later: '지금은 어렵지만 잊지 않고 챙겨 둘게요.',
      declined: '살펴봤어요. 답장을 확인해 주세요.',
    },
    photoFail: '사진을 넣지 못했어요. 다른 사진으로 해 주세요',
    loadFail: '보낸 의견을 불러오지 못했어요',
    retry: '다시 불러오기',
  },
  en: {
    title: 'Send Feedback',
    back: 'Back',
    introTitle: "Let's improve the app together",
    introBody: "Tell us what doesn't work, what's inconvenient, or what you'd like to see. We'll notify you when it's addressed.",
    stepKind: 'What is it about?',
    stepContent: 'Tell us more',
    kinds: {
      bug: {
        label: "Something's broken",
        desc: "A button doesn't work or the screen looks wrong",
        placeholder: "e.g. Photos don't show on the bulletin page. It turns white when I scroll down.",
      },
      inconvenience: {
        label: "It's inconvenient",
        desc: 'It works, but is hard to use or confusing',
        placeholder: "e.g. The text is too small to read. It's hard to find the button.",
      },
      idea: {
        label: 'I have an idea',
        desc: "Something you'd like us to add",
        placeholder: 'e.g. It would be great to replay Wednesday sermons too.',
      },
    },
    addPhoto: 'Add screenshot',
    photoHint: 'A screenshot helps us find it much faster (up to 3, optional)',
    removePhoto: 'Remove photo',
    autoInfo: "The screen you were on and your device type are sent along. No need to write them down.",
    send: 'Send',
    sending: 'Sending…',
    tooShort: 'Please write at least two characters',
    sentTitle: 'Got it. Thank you!',
    sentBody: "We'll take a look and reply. Check progress under “My feedback” below.",
    writeMore: 'Send another',
    mineTitle: 'My feedback',
    mineEmpty: "You haven't sent any feedback yet",
    replyFrom: 'Reply from the church',
    status: {
      received: 'Received',
      checking: 'Looking into it',
      fixed: 'Fixed',
      later: 'Planned',
      declined: 'Reviewed',
    },
    statusHint: {
      received: "Received. We'll look at it soon.",
      checking: "We're looking into it now.",
      fixed: 'Fixed. Thank you for letting us know.',
      later: "Not right now, but we've noted it.",
      declined: 'Reviewed. Please check the reply.',
    },
    photoFail: "Couldn't add the photo. Please try another one",
    loadFail: "Couldn't load your feedback",
    retry: 'Try again',
  },
}
