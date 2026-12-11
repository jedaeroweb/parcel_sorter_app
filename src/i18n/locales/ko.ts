/*
 * 한국어 (기준 언어). 다른 언어 파일은 여기 있는 키를 모두 가져야 한다.
 */

const ko = {
  /* 시작 화면 / 메뉴 */
  appTitle: '택배 분류',
  appSubtitle: '빠르고 정확하게 분류하라!',
  startGame: '게임 시작',
  menu: '메뉴',
  rankings: '순위',
  about: '소개',
  language: '언어',

  /* 순위 */
  periodAll: '전체',
  periodDaily: '오늘',
  rankingsLoadFailed: '순위를 불러오지 못했습니다',
  noRecords: '아직 등록된 기록이 없습니다',

  /* 소개 */
  whatIsThis: '이 게임은 무엇인가요?',
  introDesc1: '컨베이어 벨트 위의 물건을 제한 시간 안에 분류하는 게임입니다.',
  introDesc2: '물류센터 아르바이트와 택배 분류 작업의 긴장감을 체험해 보세요.',
  howToPlay: '🎮 플레이 방법',
  play1: '아이템을 드래그합니다.',
  play2: '드래그한 아이템을 해당 번호 RT에 넣습니다.',
  play3: '번호가 안 보이는 것(???)은 클릭하여 번호가 나오게 합니다.',
  play4: '꽉 찬 RT는 보내고 새로운 RT로 바꿔주세요.',
  play5: '높은 점수를 노립니다.',
  tips: '💡 팁',
  tip1: '미리 계획하세요.',
  tip2: '서두르지 마세요.',
  tip3: '비슷한 물건끼리 모아 정리하세요.',
  tip4: '최대한 아이템을 떨어뜨리지 않도록 하세요.',

  /* 게임 */
  gameOver: '해고!! 되었습니다',
  gameClear: '정규직(전용노예)이 되었습니다!!!',
  anonymous: '아무개',
  allStagesCleared: '모든 라인에서 경험을 쌓고 해고되지 않았습니다',
  restart: '다시하기',
  resume: '계속하기',
  nextStage: '다음 라인',
  clickAnywhereToResume: '아무 곳이나 눌러서 계속',
  floor: '바닥 떨어짐',
  broken: '파손',
  miss: '오분류',
  line: '라인',
  untilLeaving: '퇴근까지',
  performance: '성과',
  accuracy: '정확도',
  changeRt: 'RT교체',
  changingRt: 'RT 교체중',
  brokenHint: '파손 패키지는 파손 RT에 넣어주세요',
  missHint: '오분류 패키지는 오분류 RT에 넣어주세요',
  musicOn: '음악 켜기',
  musicOff: '음악 끄기',
  sfxOn: '효과음 켜기',
  sfxOff: '효과음 끄기',
  stage_clear_1: '신입(노예) 교육 완료!',
  stage_clear_2: '초보 노예가 되었습니다.',
  stage_clear_3: '쓸만한 노예가 되었습니다.',
  stage_clear_4: '본격적인 노예가 되었습니다.',
  stage_clear_5: '해고되지 않을 노예가 되었습니다!!',
  click_to_continue: '눌러서 계속',
  rotateToPlay: '게임을 하려면 가로로 돌려주세요',
  exit: '그만하기',
  home: '처음 화면',

  /* 점수 등록 */
  nickname: '닉네임',
  nicknamePlaceholder: '닉네임을 입력하세요',
  submitScore: '점수 등록',
  submitting: '등록 중...',
  submitted: '등록 완료! 순위',
  submitFailed: '등록 실패',
  retry: '다시 시도',
  nicknameLength: '닉네임은 2~16자로 입력하세요',
  nicknameInvalidChars: '닉네임에 쓸 수 없는 문자가 있습니다',

  /* API 오류 */
  errorTimeout: '요청 시간이 초과되었습니다',
  errorNetwork: '서버에 연결할 수 없습니다',
};

export type MessageKey = keyof typeof ko;
export type Messages = Record<MessageKey, string>;

export default ko as Messages;
