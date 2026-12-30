// "0.999…는 1과 같을까?"에 대한 수학의 답. 고른 답에 따라 한 문장을 덧붙인다.

export const COMMON = '우리가 학교에서 쓰는 수(실수)에서는 0.999…와 1이 똑같은 수다. ⅓은 0.333…이고, 양쪽에 3을 곱하면 1 = 0.999…가 된다.';
export const CLOSING = '증명을 보고도 고개를 갸웃하는 사람이 많다. 수학 교육 연구에서도 자주 다루는 유명한 질문이다.';

export const REPLIES = {
  A: '당신의 답이 수학의 답과 같다.',
  B: '틈이 있다면 0.999…와 1 사이에 다른 수가 있어야 한다. 그런데 아무리 찾아도 그런 수는 없다.',
  C: '0.9, 0.99, 0.999는 다가가는 중이 맞다. 하지만 "…"은 끝없이 다가간 결과로 정해지는 수 하나를 가리킨다.',
};

/** @returns {string[]} 화면에 보여 줄 문단 */
export function ninesAnswer(answer) {
  return [COMMON, REPLIES[answer], CLOSING];
}
