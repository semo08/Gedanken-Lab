import { EXPERIMENTS } from './experiments.js';

export const FIELD_COLOR = {
  윤리: 'var(--a)', 물리: 'var(--b)', 컴퓨터: 'var(--ink)', 철학: 'var(--c)', 수학: 'var(--d)',
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function card(exp, rootPath) {
  const node = exp.ready ? el('a', 'exp') : el('div', 'exp exp--soon');
  if (exp.ready) node.href = `${rootPath}experiments/${exp.slug}/`;

  const head = el('div', 'row');
  const tags = el('span', 'exp__tags');
  if (exp.deep) tags.append(el('span', 'exp__tag exp__tag--deep', '심화'));
  for (const field of exp.fields) {
    const tag = el('span', 'exp__tag', field);
    tag.style.color = exp.ready ? FIELD_COLOR[field] : 'var(--muted)';
    tags.append(tag);
  }
  head.append(el('span', exp.ready ? 'label' : 'label label--muted', `EXPERIMENT #${exp.num}`), tags);

  node.append(head, el('h2', '', exp.title), el('p', '', exp.blurb));
  node.append(exp.ready ? el('span', 'exp__cta', '실험 시작 →') : el('span', 'label label--muted', '[ 준비 중 ]'));
  return node;
}

/** 현재 실험을 뺀 나머지 실험 카드를 container에 그린다. rootPath는 사이트 루트까지의 상대 경로. */
export function renderOtherExperiments(container, currentSlug, rootPath) {
  container.classList.add('experiments--others');
  container.replaceChildren(
    ...EXPERIMENTS.filter((exp) => exp.slug !== currentSlug).map((exp) => card(exp, rootPath)),
  );
}
