// 예측 게임의 상태. 화면(DOM)과 상관없는 순수 로직이라 Node에서 테스트한다.
// 밤 n은 "내일(DAYS[n])이 시험일까?"를 묻는 밤이다. 0 = 일요일 밤, 4 = 목요일 밤.

export const DAYS = ['월', '화', '수', '목', '금'];
const LAST_NIGHT = DAYS.length - 1;

/** 시험 날을 월~금 중 똑같은 확률로 고른다 (0~4) */
export function pickExamDay(random = Math.random) {
  return Math.floor(random() * DAYS.length);
}

export function createGame(examDay) {
  return { examDay, night: 0, guessDay: null, done: false };
}

/** 밤에 한 번 답하고 다음 날로 넘어간 새 상태를 돌려준다. 외치기는 한 번만 되고, 이미 썼으면 무시한다. */
export function answer(game, shout) {
  if (game.done) return game;
  const guessDay = shout && game.guessDay === null ? game.night : game.guessDay;
  if (game.night === game.examDay) return { ...game, guessDay, done: true };
  return { ...game, guessDay, night: game.night + 1 };
}

/** 시험이 나온 날을 전날 밤에 외치지 못했으면 깜짝 시험이다 */
export function isSurprise(game) {
  return game.done && game.guessDay !== game.examDay;
}

/** 목요일 밤이고 외치기가 남아 있으면 금요일 시험을 확실히 맞힐 수 있다 */
export function isCertain(game) {
  return !game.done && game.night === LAST_NIGHT && game.guessDay === null;
}

/** 금요일까지 왔는데 외치기를 먼저 써 버렸다. 알고 있었지만 외칠 수 없었던 경우다 */
export function knewButSpent(game) {
  return isSurprise(game) && game.examDay === LAST_NIGHT && game.guessDay !== null;
}

/** votes/surprise_game의 키. A = 깜짝, B = 예측 성공 */
export function voteKey(game) {
  return isSurprise(game) ? 'A' : 'B';
}
