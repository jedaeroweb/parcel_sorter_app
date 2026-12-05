/*
 * 웹 messages/ko.json 의 "Game" 영역.
 * 키를 그대로 두어서 나중에 다국어를 붙이기 쉽게 했다.
 */

const KO: Record<string, string> = {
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
  stage_clear_1: '신입(노예) 교육 완료!',
  stage_clear_2: '초보 노예가 되었습니다.',
  stage_clear_3: '쓸만한 노예가 되었습니다.',
  stage_clear_4: '본격적인 노예가 되었습니다.',
  stage_clear_5: '해고되지 않을 노예가 되었습니다!!',
  click_to_continue: '눌러서 계속',
  rotateToPlay: '게임을 하려면 가로로 돌려주세요',
  exit: '그만하기',
  home: '처음 화면',
};

export function t(key: string) {
  return KO[key] ?? key;
}
