// 아킬레우스와 거북이의 경주 계산. 화면(DOM)과 상관없는 순수 로직이라 Node에서 테스트한다.
// "다음 →"을 n번 누르면 아킬레우스는 거북이가 있던 자리까지 n번 간 것이다.

export const ACHILLES = 10;     // m/s
export const TORTOISE = 5;      // m/s
export const HEAD_START = 100;  // m
export const CATCH_TIME = 20;   // 초
export const CATCH_AT = 200;    // m
export const MIN_STOP = 5;      // 이만큼 누르면 그만둘 수 있다
export const MAX_STEPS = 40;

/** n번 따라간 순간. gap과 left는 n이 클 때 자릿수가 사라지지 않게 뺄셈 없이 직접 계산한다. */
export function stepState(n) {
  const gap = HEAD_START / 2 ** n;
  const left = CATCH_TIME / 2 ** n;
  return { achilles: CATCH_AT - gap * 2, tortoise: CATCH_AT - gap, gap, time: CATCH_TIME - left, left };
}

/** 시계가 t초일 때 두 주자의 위치(m) */
export function positionsAt(t) {
  return { achilles: ACHILLES * t, tortoise: HEAD_START + TORTOISE * t };
}

/** t초까지 지나간 단계 수. 20초가 되면 무한히 많은 단계를 다 지난 것이다. */
export function stepsPassed(t) {
  if (t >= CATCH_TIME) return Infinity;
  return Math.floor(Math.log2(CATCH_TIME / (CATCH_TIME - t)) + 1e-9); // 1e-9: 부동소수점 보정
}

/** votes/zeno_stop의 키 */
export function stopKey(n) {
  if (n >= MAX_STEPS) return 'D';
  if (n >= 20) return 'C';
  return n >= 10 ? 'B' : 'A';
}

const digits = (value, n) => String(Number(value.toPrecision(n)));

export function formatGap(meters) {
  if (meters >= 10) return `${digits(meters, 3)}m`;
  if (meters >= 1) return `${digits(meters, 2)}m`;
  if (meters >= 0.01) return `${digits(meters * 100, 2)}cm`;
  if (meters >= 0.0001) return `${digits(meters * 1000, 2)}mm`;
  if (meters >= 1e-7) return `1000분의 ${digits(meters * 1e6, 2)}mm`;
  return `100만분의 ${digits(meters * 1e9, 2)}mm`;
}

const SMALL_UNITS = [[1e3, '1000분의'], [1e6, '100만분의'], [1e9, '10억분의'], [1e12, '1조분의']];

export function formatLeft(seconds) {
  if (seconds >= 0.01) return `약 ${Number(seconds.toFixed(2))}초`;
  const [scale, name] = SMALL_UNITS.find(([s]) => seconds * s >= 1) ?? SMALL_UNITS.at(-1);
  return `약 ${name} ${Math.round(seconds * scale)}초`;
}

/** 그만뒀을 때의 간격을 익숙한 크기와 비교한다 (n = 5~40) */
export function compareGap(n) {
  if (n >= 40) return '원자 하나 크기쯤이다';
  if (n >= 27) return '눈으로는 절대 볼 수 없는 거리다';
  if (n >= 19) return '머리카락 굵기 정도이거나 그보다 짧다';
  if (n >= 14) return '쌀알보다 짧은 거리다';
  if (n >= 10) return '손바닥 안에 들어오는 거리다';
  if (n >= 8) return '팔 하나보다 짧은 거리다';
  return '아직은 눈으로 보이는 거리다';
}
