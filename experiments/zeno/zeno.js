import {
  MIN_STOP, MAX_STEPS, stepState, stepsPassed, stopKey, formatGap, formatLeft, compareGap,
} from './race.js';
import { drawWalk, drawZoomOut, drawRace } from './track.js';
import { stance, STANCES } from './stance.js';
import { ninesAnswer } from './nines.js';
import { renderOtherExperiments } from '../../js/other-experiments.js';
import { stanceWhy } from '../../js/stance-why.js';
import { renderTally } from '../../js/tally-bar.js';

const RACE_END = 25;    // 재생이 멈추는 경주 시각(초)
const RACE_SPEED = 5;   // 5배 빠르게
const ZOOM_OUT_MS = 1800;

const STOP_LABELS = {
  A: { label: '5~9번', color: 'var(--a)' },
  B: { label: '10~19번', color: 'var(--b)' },
  C: { label: '20~39번', color: 'var(--c)' },
  D: { label: '40번 끝까지', color: 'var(--d)' },
};
const NINES_LABELS = {
  A: { label: '같다', color: 'var(--a)' },
  B: { label: '1보다 아주 조금 작다', color: 'var(--b)' },
  C: { label: '정해진 수가 아니다', color: 'var(--c)' },
};
const STANCE_LABELS = {
  A: { label: '풀렸다', color: 'var(--a)' },
  B: { label: '전제가 틀렸다', color: 'var(--b)' },
  C: { label: '아직이다', color: 'var(--c)' },
};

// 테스트용: ?test=1이면 투표하지 않고 집계만 읽는다
const testMode = new URLSearchParams(window.location.search).get('test') === '1';

const $ = (id) => document.getElementById(id);
const sections = [...document.querySelectorAll('[data-step]')];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let state;
let animation = null; // 지금 도는 애니메이션 { frame, finish }

const freshState = () => ({ steps: 0, nines: null, stance: null });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function show(step) {
  for (const s of sections) s.hidden = s.dataset.step !== String(step);
  window.scrollTo(0, 0);
  document.querySelector(`[data-step="${step}"] h1`)?.focus({ preventScroll: true });
}

function reveal(node) {
  node.hidden = false;
  node.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
}

// ── 애니메이션 ──

/** draw(0→1)를 ms 동안 부르고 끝나면 done을 부른다. 시간은 프레임 수가 아니라 타임스탬프로 잰다. */
function animate(ms, draw, done) {
  const finish = () => {
    cancelAnimationFrame(animation.frame);
    animation = null;
    draw(1);
    done?.();
  };
  animation = { frame: 0, finish };
  if (reduceMotion.matches) { finish(); return; }
  const start = performance.now();
  const tick = (now) => {
    const p = Math.max(0, (now - start) / ms);
    if (p >= 1) { finish(); return; }
    draw(p);
    animation.frame = requestAnimationFrame(tick);
  };
  draw(0);
  animation.frame = requestAnimationFrame(tick);
}

const finishAnimation = () => animation?.finish();

function cancelAnimation() {
  if (animation) cancelAnimationFrame(animation.frame);
  animation = null;
}

// ── 2단계: 따라가기 ──

function startWalk() {
  drawWalk($('walk-track'), 0);
  $('walk-caption').textContent = '거북이는 100m 앞에 있다. "다음 →"을 누르면 거북이가 있던 자리까지 간다.';
  $('walk-next').disabled = false;
  $('walk-stop').classList.add('is-reserved');
  show(2);
}

function walk() {
  finishAnimation(); // 도는 중에 또 누르면 바로 끝내고 다음으로
  if (state.steps >= MAX_STEPS) return;
  const from = state.steps;
  state.steps += 1;
  const n = state.steps;
  const [moveMs, zoomMs] = from < 3 ? [500, 400] : [170, 130];
  const total = moveMs + zoomMs;

  if (n >= MAX_STEPS) {
    $('walk-next').disabled = true;
    $('walk-stop').focus({ preventScroll: true });
  }
  if (n >= MIN_STOP) $('walk-stop').classList.remove('is-reserved');

  animate(total, (p) => {
    const ms = p * total;
    if (p === 1) drawWalk($('walk-track'), n); // 확대가 끝난 화면은 다음 단계의 처음과 같다
    else drawWalk($('walk-track'), from, Math.min(1, ms / moveMs), Math.max(0, (ms - moveMs) / zoomMs));
  }, () => {
    $('walk-caption').textContent = n >= MAX_STEPS
      ? '간격이 원자 하나만큼 좁아졌다. 여기까지 하자.'
      : `${n}번째. 거북이가 있던 자리에 도착했다. 거북이는 아직 앞에 있다.`;
  });
}

// ── 3단계: 반전 ──

const REVEAL_BUTTONS = ['reveal-zoom', 'reveal-play', 'reveal-skip', 'reveal-next'];

/** 이 장면의 제목, 글, 버튼 하나를 보여 준다. button이 null이면 버튼이 없다. */
function revealScene(title, paragraphs, button) {
  $('reveal-title').textContent = title;
  $('reveal-text').replaceChildren(...paragraphs.map((text) => el('p', '', text)));
  for (const id of REVEAL_BUTTONS) $(id).hidden = id !== button;
  if (button) $(button).focus({ preventScroll: true });
}

function startReveal() {
  finishAnimation();
  const n = state.steps;
  $('frames').hidden = true;
  $('clock').hidden = true;
  $('reveal-track').style.display = '';
  drawZoomOut($('reveal-track'), n, 0);
  $('reveal-track').setAttribute('aria-label', '마지막으로 본 화면. 아킬레우스가 뒤에, 거북이가 앞에 있다.');
  show(3);
  revealScene('속임수가 하나 있었다', [
    `당신은 ${n}번 따라갔고, 거북이는 여전히 앞에 있다. 그런데 지금까지 본 화면에는 속임수가 하나 있었다. 누를 때마다 화면을 두 배로 확대했다.`,
  ], 'reveal-zoom');
}

function zoomOut() {
  const n = state.steps;
  revealScene('속임수가 하나 있었다', ['화면을 원래 크기로 되돌리는 중…'], null);
  animate(ZOOM_OUT_MS, (p) => drawZoomOut($('reveal-track'), n, p), () => {
    $('reveal-track').setAttribute('aria-label', '0m부터 250m까지의 전체 트랙. 지나온 지점들이 200m 바로 앞에 몰려 있다.');
    revealScene('모든 단계가 20초 직전에 몰려 있다', [
      `당신이 ${n}번 따라가는 동안 경주 시계는 아직 20초도 되지 않았다. 20초까지 남은 시간은 ${formatLeft(stepState(n).left)}.`,
      '이번에는 단계를 나누지 말고, 시계를 그냥 흐르게 두자.',
    ], 'reveal-play');
  });
}

function drawClock(t) {
  drawRace($('reveal-track'), t);
  const steps = stepsPassed(t);
  $('clock-time').textContent = `${(Math.floor(t * 10 + 1e-6) / 10).toFixed(1)}초`; // 내림: 20초가 되기 전에 20.0으로 보이지 않게
  $('clock-steps').textContent = steps === Infinity ? '∞' : String(steps);
}

function playRace() {
  if (reduceMotion.matches) { showFrames(); return; }
  $('clock').hidden = false;
  $('reveal-track').setAttribute('aria-label', '아킬레우스가 20초에 200m 지점에서 거북이를 지나치고, 25초에 250m에 도착한다. 거북이는 225m에 있다.');
  revealScene('시계를 그냥 흐르게 두면', ['5배 빠르게 재생하는 중…'], 'reveal-skip');
  animate((RACE_END / RACE_SPEED) * 1000, (p) => drawClock(p * RACE_END), finishReveal);
}

// 움직임 줄이기: 재생 대신 세 장면을 나란히
function showFrames() {
  $('reveal-track').style.display = 'none';
  $('frames').replaceChildren(...[15, 20, RACE_END].map((t) => {
    const figure = el('figure');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'track');
    svg.setAttribute('aria-hidden', 'true');
    drawRace(svg, t);
    const steps = stepsPassed(t);
    figure.append(el('figcaption', '', `${t}초 · 지나간 단계 ${steps === Infinity ? '∞' : steps}`), svg);
    return figure;
  }));
  $('frames').hidden = false;
  finishReveal();
}

function finishReveal() {
  revealScene('20초, 아킬레우스가 추월했다', [
    '제논의 이야기에서는 아무리 눌러도 20초가 오지 않는다. 20초가 되기 전의 시간을 끝없이 잘게 나눠 보여 줬기 때문이다. 하지만 나눠 놓은 조각을 모두 더해도 20초를 넘지 않는다.',
  ], 'reveal-next');
}

// ── 4·5단계: 질문 ──

function wireChoices(listId, key, nextId) {
  for (const btn of document.querySelectorAll(`#${listId} .choice`)) {
    btn.addEventListener('click', () => {
      state[key] = btn.dataset.choice;
      for (const other of document.querySelectorAll(`#${listId} .choice`)) {
        other.setAttribute('aria-pressed', String(other === btn));
      }
      reveal($(nextId));
    });
  }
}

// ── 결과 ──

function showResult() {
  const n = state.steps;
  $('result-title').textContent = n >= MAX_STEPS ? `당신은 ${MAX_STEPS}번, 끝까지 따라갔다` : `당신은 ${n}번 만에 그만뒀다`;
  $('result-extra').textContent = `그때 간격은 ${formatGap(stepState(n).gap)}, ${compareGap(n)}.`;

  $('my-nines').textContent = `나의 답 · ${NINES_LABELS[state.nines].label}`;
  $('nines-answer').replaceChildren(...ninesAnswer(state.nines).map((text) => el('p', '', text)));

  const mine = stance(state.stance);
  $('my-stance').textContent = `나의 답 · ${STANCE_LABELS[state.stance].label}`;
  $('stances').replaceChildren(...STANCES.map((s) => {
    const isMine = s.key === mine.key;
    const card = el('div', isMine ? 'stance stance--mine' : 'stance');
    if (isMine) card.append(el('span', 'mine-badge', '나의 입장'));
    card.append(el('h3', '', s.name), el('p', '', s.line), ...stanceWhy(s));
    return card;
  }));

  for (const [root, id, labels, choice] of [
    ['stop-stats', 'zeno_stop', STOP_LABELS, stopKey(n)],
    ['nines-stats', 'zeno_nines', NINES_LABELS, state.nines],
    ['stance-stats', 'zeno_solved', STANCE_LABELS, state.stance],
  ]) renderTally($(root), recordAndCount(id, choice, Object.keys(labels)), labels, choice);
  show('result');
}

/** 투표하고 집계를 읽는다. 동적으로 불러와서 Firebase CDN이 막혀도 통계 카드만 실패한다. */
async function recordAndCount(id, choice, keys) {
  const { vote, getCounts } = await import('../../js/firebase.js');
  if (!testMode) await vote(id, choice);
  return (await getCounts([id], keys))[id];
}

function restart() {
  cancelAnimation();
  state = freshState();
  for (const btn of document.querySelectorAll('.choice')) btn.setAttribute('aria-pressed', 'false');
  $('nines-next').hidden = true;
  $('stance-next').hidden = true;
  show(1);
}

// ── 연결 ──

state = freshState();
drawWalk($('intro-track'), 0);

const GO = { 2: startWalk, 4: () => show(4), 5: () => show(5), result: showResult };
for (const btn of document.querySelectorAll('[data-go]')) btn.addEventListener('click', () => GO[btn.dataset.go]());
$('walk-next').addEventListener('click', walk);
$('walk-stop').addEventListener('click', startReveal);
$('reveal-zoom').addEventListener('click', zoomOut);
$('reveal-play').addEventListener('click', playRace);
$('reveal-skip').addEventListener('click', finishAnimation);
$('reveal-next').addEventListener('click', () => show(4));
wireChoices('nines-choices', 'nines', 'nines-next');
wireChoices('stance-choices', 'stance', 'stance-next');
document.querySelector('[data-restart]').addEventListener('click', restart);

renderOtherExperiments($('other-experiments'), 'zeno', '../../');
