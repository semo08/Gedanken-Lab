// 결과 화면의 비율 막대 + 범례 + 참여 수. 깜짝 시험과 제논이 같이 쓴다.
// 스타일(.bar, .legend, .stat-status, .stat-total)은 각 페이지에 있다.
import { percentages } from './percentages.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * @param {HTMLElement} root  막대를 그릴 곳
 * @param {Promise<Record<string, number>>} tallyPromise  집계. 실패하면 이 카드에만 오류 문구를 띄운다
 * @param {Record<string, { label: string, color: string }>} labels  표시 순서대로
 * @param {string} mine  내가 고른 키
 */
export async function renderTally(root, tallyPromise, labels, mine) {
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
