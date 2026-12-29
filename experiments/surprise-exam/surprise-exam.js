import {
  DAYS, pickExamDay, createGame, answer, isSurprise, isCertain, knewButSpent, voteKey,
} from './exam.js';
import { stance, STANCES } from './stance.js';
import { renderOtherExperiments } from '../../js/other-experiments.js';
import { stanceWhy } from '../../js/stance-why.js';
import { percentages } from '../../js/percentages.js';

const GAME_ID = 'surprise_game';
const STANCE_ID = 'surprise_exam';
const MORNING_MS = 900; // 밤에서 다음 밤으로 넘어가는 시간

const GAME_LABELS = {
  A: { label: '깜짝 놀랐다', color: 'var(--a)' },
  B: { label: '예측에 성공했다', color: 'var(--b)' },
};
const STANCE_LABELS = {
  A: { label: '첫 단계부터 틀렸다', color: 'var(--a)' },
  B: { label: '결론을 믿은 게 문제다', color: 'var(--b)' },
  C: { label: '선생님의 말이 처음부터 모순이다', color: 'var(--c)' },
};

// 학생이 지우는 이유. 배열 위치 = DAYS 인덱스(월~금)
const REASONS = [
  '월요일도 아니다.',
  '화요일도 아니다.',
  '같은 이유로, 수요일도 아니다.',
  '금요일이 빠졌으니 이제 마지막 날은 목요일이다. 수요일 밤까지 시험이 없으면 목요일인 걸 알게 된다. 그러니 목요일도 아니다.',
  '금요일에 시험이라면, 목요일 밤에 "남은 날은 금요일뿐"이라는 걸 알게 된다. 깜짝이 아니다. 그러니 금요일은 아니다.',
];

// 테스트용: ?exam=0~4(월~금)로 시험 날을 고정한다. 이때는 투표하지 않아 실제 집계에 섞이지 않는다.
const examParam = new URLSearchParams(window.location.search).get('exam') ?? '';
const fixedDay = /^[0-4]$/.test(examParam) ? Number(examParam) : null;

const $ = (id) => document.getElementById(id);
const sections = [...document.querySelectorAll('[data-step]')];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let state;
let timer = null;

function freshState() {
  return {
    crossed: 0, // 뒤(금)에서부터 지운 칸 수
    game: createGame(fixedDay ?? pickExamDay()),
    gameTally: null, // 게임 투표 + 집계 Promise. 공개 화면과 결과 화면이 같이 쓴다
    stance: null,
  };
}

function show(step) {
  for (const s of sections) s.hidden = s.dataset.step !== String(step);
  window.scrollTo(0, 0);
  document.querySelector(`[data-step="${step}"] h1`)?.focus({ preventScroll: true });
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// 새로 나타난 부분이 화면 밖이면 보이게 스크롤한다
function scrollTo(node, block = 'nearest') {
  node.scrollIntoView({ block, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
}

// ── 2단계: 달력 지우기 ──

function renderCross() {
  const next = DAYS.length - 1 - state.crossed; // 지울 차례인 칸. 다 지웠으면 -1
  $('cross-calendar').replaceChildren(...DAYS.map((day, i) => {
    const crossed = i > next;
    const cell = el('button', crossed ? 'day is-crossed' : 'day');
    cell.type = 'button';
    cell.disabled = i !== next;
    cell.setAttribute('aria-label', `${day}요일${crossed ? ', 지웠다' : i === next ? ' 지우기' : ''}`);
    cell.append(el('span', 'day__name', day), el('span', 'day__note', crossed ? '아니다' : i === next ? '지우기' : ''));
    if (i === next) cell.addEventListener('click', () => cross(i));
    return cell;
  }));
}

function cross(i) {
  state.crossed += 1;
  const item = el('li');
  item.append(el('strong', '', `${DAYS[i]} · `), REASONS[i]);
  $('reasons').append(item);
  renderCross();

  if (state.crossed < DAYS.length) {
    $('cross-calendar').querySelector('button:not(:disabled)').focus({ preventScroll: true });
    return;
  }
  $('conclusion').hidden = false;
  $('cross-next').hidden = false;
  $('cross-next').querySelector('button').focus({ preventScroll: true });
  scrollTo($('cross-next'));
}

// ── 3단계: 예측 게임 ──

const nightName = (night) => (night === 0 ? '일' : DAYS[night - 1]);

function renderCalendar() {
  const { game } = state;
  $('game-calendar').replaceChildren(...DAYS.map((day, i) => {
    const isExam = game.done && i === game.examDay;
    const past = i < game.night;
    const tomorrow = !game.done && i === game.night;
    const cell = el('div', ['day', isExam && 'is-exam', past && 'is-past', tomorrow && 'is-tomorrow'].filter(Boolean).join(' '));
    cell.setAttribute('role', 'listitem');
    cell.append(el('span', 'day__name', day));
    if (i === game.guessDay) cell.append(el('span', 'day__shout', '내 예측'));
    cell.append(el('span', 'day__note', isExam ? '시험!' : past ? '시험 없음' : tomorrow ? '내일' : ''));
    return cell;
  }));
}

function setChoices(enabled) {
  const spent = state.game.guessDay !== null;
  for (const btn of document.querySelectorAll('[data-shout]')) {
    btn.disabled = !enabled || (btn.dataset.shout === 'yes' && spent);
  }
}

function renderNight() {
  const { game } = state;
  renderCalendar();
  $('night-title').textContent = `${nightName(game.night)}요일 밤. 내일이 시험일까?`;
  $('shout-desc').textContent = game.guessDay === null ? '외치기 (한 번만 쓸 수 있다)' : '외치기를 이미 썼다';
  $('certain-hint').hidden = !isCertain(game);
  setChoices(true);
}

function startGame() {
  $('morning').textContent = '';
  $('night').hidden = false;
  $('reveal').hidden = true;
  renderNight();
  show(3);
}

function answerNight(shout) {
  const day = DAYS[state.game.night];
  state.game = answer(state.game, shout);
  setChoices(false);
  if (state.game.done) { revealExam(); return; }

  $('morning').textContent = `${day}요일 아침. 시험은 없었다.${shout ? ' 예측이 빗나갔고, 외치기를 써 버렸다.' : ''}`;
  renderCalendar();
  timer = setTimeout(() => {
    renderNight();
    $('night-title').focus({ preventScroll: true });
  }, reduceMotion.matches ? 0 : MORNING_MS);
}

function revealExam() {
  const { game } = state;
  const day = `${DAYS[game.examDay]}요일`;
  renderCalendar();
  $('morning').textContent = `${day} 아침. 시험지가 책상 위에 놓였다.`;
  $('night').hidden = true;
  $('reveal').hidden = false;
  if (knewButSpent(game)) {
    $('reveal-title').textContent = '알고도 외치지 못했다';
    $('reveal-text').textContent = '남은 날이 금요일뿐이라 짐작했겠지만, 외치기를 이미 써 버렸다. 규칙에 따라 깜짝 시험으로 기록한다.';
  } else if (isSurprise(game)) {
    $('reveal-title').textContent = '깜짝 시험이다!';
    $('reveal-text').textContent = `${nightName(game.examDay)}요일 밤, 당신은 내일이 시험이라고 외치지 않았다.`;
  } else {
    $('reveal-title').textContent = '예측 성공! 시험을 미리 알았다.';
    $('reveal-text').textContent = `${nightName(game.examDay)}요일 밤, 당신은 내일이 시험이라고 외쳤다.`;
  }
  $('reveal-title').focus({ preventScroll: true });
  scrollTo($('reveal').firstElementChild);

  state.gameTally = recordAndCount(GAME_ID, voteKey(game), Object.keys(GAME_LABELS));
  renderStats($('reveal-stats'), state.gameTally, GAME_LABELS, voteKey(game));
}

// ── 4단계: 입장 ──

function showStance() {
  $('twist').textContent = isSurprise(state.game)
    ? '그런데 실제로는 깜짝 시험이 가능했다. 추론의 어디가 틀렸을까?'
    : '이번엔 당신이 맞혔지만, 시험이 다른 날이었다면 깜짝 시험이 됐을 수도 있다. 추론의 어디가 틀렸을까?';
  show(4);
}

function pickStance(choice) {
  state.stance = choice;
  for (const btn of document.querySelectorAll('#stance-choices .choice')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.choice === choice));
  }
  $('stance-next').hidden = false;
  scrollTo($('stance-next'));
}

// ── 결과 ──

function showResult() {
  const { game } = state;
  const day = `${DAYS[game.examDay]}요일`;
  const friday = game.examDay === DAYS.length - 1;
  if (knewButSpent(game)) {
    $('result-title').textContent = `당신은 ${day} 시험을 알고도 외치지 못했다`;
    $('result-extra').textContent = '금요일만은 학생의 추론대로 미리 알 수 있었다. 다만 외치기가 남아 있지 않았다.';
  } else if (isSurprise(game)) {
    $('result-title').textContent = `당신은 ${day} 시험에 깜짝 놀랐다`;
    $('result-extra').textContent = '';
  } else {
    $('result-title').textContent = `당신은 ${day} 시험을 맞혔다`;
    $('result-extra').textContent = friday ? '금요일만은 학생의 추론대로였다.' : '';
  }

  const mine = stance(state.stance);
  $('my-answer').textContent = `나의 답 · ${STANCE_LABELS[state.stance].label}`;
  $('stances').replaceChildren(...STANCES.map((s) => {
    const isMine = s.key === mine.key;
    const card = el('div', isMine ? 'stance stance--mine' : 'stance');
    if (isMine) card.append(el('span', 'mine-badge', '나의 입장'));
    card.append(el('h3', '', s.name), el('p', '', s.line), ...stanceWhy(s));
    return card;
  }));

  renderStats($('game-stats'), state.gameTally, GAME_LABELS, voteKey(game));
  renderStats($('stance-stats'), recordAndCount(STANCE_ID, state.stance, Object.keys(STANCE_LABELS)), STANCE_LABELS, state.stance);
  show('result');
}

/** 투표하고 집계를 읽는다. 동적으로 불러와서 Firebase CDN이 막혀도 통계 카드만 실패한다. */
async function recordAndCount(id, choice, keys) {
  const { vote, getCounts } = await import('../../js/firebase.js');
  if (fixedDay === null) await vote(id, choice);
  return (await getCounts([id], keys))[id];
}

async function renderStats(root, tallyPromise, labels, mine) {
  const run = Symbol('run'); // 다시 실험했을 때 늦게 온 옛 응답을 버린다
  root.run = run;
  const status = el('p', 'stat-status', '기록 불러오는 중…');
  root.replaceChildren(status);

  let tally;
  try {
    tally = await tallyPromise;
  } catch (err) {
    console.error(err);
    if (root.run === run) status.textContent = '다른 실험자들의 기록을 불러오지 못했어요.';
    return;
  }
  if (root.run !== run) return;

  const keys = Object.keys(labels);
  const total = keys.reduce((sum, k) => sum + tally[k], 0);
  if (total === 0) { status.textContent = '아직 기록이 없어요'; return; }

  const pct = percentages(tally);
  const bar = el('div', 'bar');
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', `${keys.map((k) => `${labels[k].label} ${pct[k]}%`).join(', ')}. 나: ${labels[mine].label}`);
  const legend = el('ul', 'legend');
  for (const k of keys) {
    if (tally[k] > 0) {
      const seg = el('div', k === mine ? 'is-mine' : '');
      seg.style.flex = `${tally[k]} 1 0`;
      seg.style.background = labels[k].color;
      bar.append(seg);
    }
    const li = el('li', k === mine ? 'is-mine-row' : '');
    const swatch = el('span', 'legend__swatch');
    swatch.style.background = labels[k].color;
    li.append(swatch, el('span', '', labels[k].label));
    if (k === mine) li.append(el('span', 'mine-badge', '나'));
    li.append(el('span', 'legend__pct', `${pct[k]}%`));
    legend.append(li);
  }
  root.replaceChildren(bar, legend, el('p', 'stat-total', `${total}명 참여`));
}

function restart() {
  clearTimeout(timer);
  state = freshState();
  $('reasons').replaceChildren();
  $('conclusion').hidden = true;
  $('cross-next').hidden = true;
  $('stance-next').hidden = true;
  for (const btn of document.querySelectorAll('#stance-choices .choice')) btn.setAttribute('aria-pressed', 'false');
  renderCross();
  show(1);
}

// ── 연결 ──

state = freshState();
renderCross();

const GO = { 2: () => show(2), 3: startGame, 4: showStance, result: showResult };
for (const btn of document.querySelectorAll('[data-go]')) btn.addEventListener('click', () => GO[btn.dataset.go]());
for (const btn of document.querySelectorAll('[data-shout]')) {
  btn.addEventListener('click', () => answerNight(btn.dataset.shout === 'yes'));
}
for (const btn of document.querySelectorAll('#stance-choices .choice')) {
  btn.addEventListener('click', () => pickStance(btn.dataset.choice));
}
document.querySelector('[data-restart]').addEventListener('click', restart);

renderOtherExperiments($('other-experiments'), 'surprise-exam', '../../');
