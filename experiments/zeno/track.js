// 트랙 그림(SVG). 위 레인은 아킬레우스, 아래 레인은 거북이. 화면 좌표는 560×196 고정이다.
import { stepState, positionsAt, stepsPassed, formatGap, CATCH_TIME, CATCH_AT, HEAD_START } from './race.js';

const LANE_A = 88;
const LANE_T = 146;

// 따라가기 화면: 매번 같은 자리에서 시작한다. 실제 거리로 좌표를 계산하지 않아 오차가 쌓이지 않는다.
const START_A = 90;
const START_T = 350;
const GAP = START_T - START_A;

// 전체 트랙(0~250m) 화면: 1m = 2칸
const FULL_X0 = 30;
const FULL_SCALE = 2;
const fullX = (m) => FULL_X0 + m * FULL_SCALE;

const ACHILLES_ART = `<g fill="none" stroke="#1B1F2A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M-3 -24 L-12 -14 L-23 -13 M-3 -24 L9 -15 L7 0 L13 0" stroke-width="4.5"/>
  <path d="M1 -40 L-11 -34 L-15 -25" stroke-width="3.5"/>
  <path d="M-3 -42 L7 -42 L5 -24 L9 -18 L-9 -18 L-6 -26 Z" fill="#1F4E9C"/>
  <circle cx="5" cy="-50" r="7" fill="#FFFFFF"/>
  <path d="M-3 -47 Q-5 -60 6 -59 Q13 -58 12 -51 L6 -51 L5 -45 Z" fill="#BFD0EA"/>
  <path d="M-8 -48 Q-12 -66 6 -66 Q13 -65 14 -60 Q4 -63 -2 -56 Z" fill="#1F4E9C"/>
  <circle cx="14" cy="-32" r="9" fill="#EEF3FB" stroke="#1F4E9C"/><circle cx="14" cy="-32" r="2.5" fill="#1F4E9C" stroke="none"/>
</g>`;
const TORTOISE_ART = `<g fill="none" stroke="#1B1F2A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
  <path d="M-12 -8 L-14 0 L-7 0 M10 -8 L9 0 L16 0" stroke-width="4"/>
  <path d="M15 -12 Q20 -23 27 -20 Q33 -16 27 -12 Q21 -11 17 -7 Z" fill="#FFFFFF"/><circle cx="26" cy="-17" r="1.3" fill="#1B1F2A" stroke="none"/>
  <path d="M-20 -7 Q-18 -28 -1 -28 Q16 -28 18 -7 Z" fill="#F3C9AE" stroke="#B4470F"/>
  <path d="M-8 -26 L-5 -16 L5 -16 L8 -25 M-5 -16 L-10 -7 M5 -16 L9 -7" stroke="#B4470F" stroke-width="1.8"/>
</g>`;

const n1 = (v) => v.toFixed(1);
const line = (x1, y1, x2, y2, extra = '') => `<path d="M${n1(x1)} ${y1} L${n1(x2)} ${y2}" fill="none" ${extra}/>`;
const text = (x, y, str, extra = '') => `<text x="${n1(x)}" y="${y}" ${extra}>${str}</text>`;
const place = (x, y, art) => `<g transform="translate(${n1(x)} ${y})">${art}</g>`;

function lanes() {
  return line(0, LANE_A, 560, LANE_A, 'stroke="#1B1F2A" stroke-width="1.5"') + line(0, LANE_T, 560, LANE_T, 'stroke="#1B1F2A" stroke-width="1.5"');
}

function dot(x) {
  return `<circle cx="${n1(x)}" cy="${LANE_A}" r="4.5" fill="#1B1F2A" stroke="#FFFFFF" stroke-width="1.2"/>`;
}

function paint(svg, inner) {
  svg.setAttribute('viewBox', '0 0 560 196');
  svg.innerHTML = inner;
}

/**
 * 따라가기 한 단계. move(0→1): 아킬레우스가 거북이가 있던 자리로, zoom(0→1): 화면이 두 배로 확대된다.
 * n은 이 단계가 시작될 때까지 누른 횟수. zoom이 1이면 n+1번째의 처음 화면과 똑같다.
 */
export function drawWalk(svg, n, move = 0, zoom = 0) {
  // 확대의 기준점은 거북이가 있던 자리(START_T)이고, 그 점이 화면 왼쪽(START_A)으로 옮겨 간다
  const camera = (x) => 2 ** zoom * (x - START_T) + START_T - GAP * zoom;
  let ticks = '';
  for (let i = -8; i <= 16; i++) {
    const x = camera(START_A + (i * GAP) / 8);
    // 확대되면서 새 눈금(홀수 번째)이 채워진다: 처음에는 짝수 번째만 보인다
    ticks += line(x, LANE_T, x, LANE_T + 7, `stroke="#8A90A0" stroke-width="1.5" opacity="${i % 2 ? n1(zoom) : 1}"`);
  }
  const spot = camera(START_T);
  const label = formatGap(stepState(zoom > 0.5 ? n + 1 : n).gap);
  paint(svg, lanes() + ticks
    + (zoom === 0 ? line(spot, 40, spot, LANE_T, 'stroke="#8A90A0" stroke-width="1.5" stroke-dasharray="4 5"') : '')
    + place(camera(START_T + (move * GAP) / 2), LANE_T, TORTOISE_ART)
    + place(camera(START_A + move * GAP), LANE_A, ACHILLES_ART)
    + `<path d="M${START_A} 166 v10 M${START_A} 171 H${START_T} M${START_T} 166 v10" fill="none" stroke="#5B6170" stroke-width="1.5"/>`
    + text(START_T + 12, 180, label, 'class="track-text"'));
}

function axis(opacity = 1) {
  return `<g opacity="${opacity}">${[0, 50, 100, 150, 200, 250].map((m) => line(fullX(m), LANE_T, fullX(m), LANE_T + 7, 'stroke="#5B6170" stroke-width="1.5"')).join('')}${
    [0, 100, 200].map((m) => text(fullX(m), 180, `${m}m`, `class="track-text" text-anchor="${m === 0 ? 'start' : 'middle'}" ${m === 0 ? 'dx="-20"' : ''}`)).join('')}</g>`;
}

/** n번 따라간 화면(p = 0)에서 전체 트랙(p = 1)으로 축소한다. 배율은 지수로 줄어 일정한 속도로 멀어진다. */
export function drawZoomOut(svg, n, p) {
  const from = (GAP / HEAD_START) * 2 ** n;
  const scale = from * (FULL_SCALE / from) ** p;
  const goal = (START_T + GAP) * (1 - p) + fullX(CATCH_AT) * p; // 200m 지점의 화면 좌표
  const at = (toGoal) => goal - scale * toGoal;                 // 200m까지 남은 거리로 자리를 잡는다
  const { gap } = stepState(n);
  let dots = '';
  for (let k = 0; k <= n; k++) {
    const x = at(stepState(k).gap * 2);
    if (x > -10) dots += dot(x);
  }
  paint(svg, lanes() + axis(p === 1 ? 1 : 0) + place(at(gap), LANE_T, TORTOISE_ART) + place(at(gap * 2), LANE_A, ACHILLES_ART) + dots);
}

/** 시계가 t초일 때의 전체 트랙 */
export function drawRace(svg, t) {
  const { achilles, tortoise } = positionsAt(t);
  let dots = '';
  const passed = Math.min(stepsPassed(t), 12); // 그 뒤의 점은 200m 앞에서 완전히 겹친다
  for (let k = 0; k <= passed; k++) dots += dot(fullX(stepState(k).achilles));
  const caught = t >= CATCH_TIME;
  paint(svg, lanes() + axis()
    + (caught ? line(fullX(CATCH_AT), 28, fullX(CATCH_AT), LANE_T, 'stroke="#B4470F" stroke-width="2" stroke-dasharray="5 4"')
      + text(498, 16, '200m 지점, 추월!', 'class="track-text track-text--catch" text-anchor="end"') : '')
    + dots + place(fullX(tortoise), LANE_T, TORTOISE_ART) + place(fullX(achilles), LANE_A, ACHILLES_ART));
}
