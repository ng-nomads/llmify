/**
 * The flow page: one question at a time, then the commands. The trail above lets the user go back to any answer.
 * The questions, agents and commands come from the files in data/ (see CONTRIBUTING.md).
 */
import { loadFlowData, stepText, visibleSteps } from './engine/index.js';
import { element } from './dom.js';
import { fieldsForm } from './fields-view.js';
import { resultView } from './result-view.js';

const stage = document.getElementById('stage');
const trail = document.getElementById('trail');
let answers = {};
let answeredIds = [];
let isFirstRender = true;
let data;

/** A step text (question, hint, summary) for the current answers. See engine/template.js. */
const resolve = (spec, defaultKey) => stepText(data, answers, spec, defaultKey);
const nextStep = () => visibleSteps(data, answers).find((step) => !answeredIds.includes(step.id));
const findStep = (id) => data.questions.steps.find((step) => step.id === id);

/** Shows a new screen with a short rise, and moves the focus to its heading (not on the first load). */
function show(content) {
  stage.replaceChildren(...content.filter(Boolean));
  stage.classList.remove('enter');
  void stage.offsetWidth;
  stage.classList.add('enter');
  if (!isFirstRender) stage.querySelector('h2').focus();
  isFirstRender = false;
  drawTrail();
}

/** Goes back to an answer. The answers of that step and the later steps go, so no old value stays. */
function goBack(index) {
  for (const id of answeredIds.slice(index)) {
    const step = findStep(id);
    for (const key of step.fields ? step.fields.map((field) => field.key) : [id]) delete answers[key];
  }
  answeredIds = answeredIds.slice(0, index);
  render();
}

function drawTrail() {
  const items = answeredIds.map((id, index) => {
    const step = findStep(id);
    const summary = resolve(step.summary, step.id);
    const label = `Change your answer to "${resolve(step.question)}": ${summary}`;
    const button = element('button', { type: 'button', className: 'chip', textContent: summary, ariaLabel: label });
    button.addEventListener('click', () => goBack(index));
    return element('li', {}, button);
  });
  trail.replaceChildren(...items);
  trail.hidden = items.length === 0;
}

function answer(step) {
  answeredIds.push(step.id);
  render();
}

function heading(step) {
  return [
    element('p', { className: 'count', textContent: `Question ${answeredIds.length + 1}` }),
    element('h2', { tabIndex: -1, id: 'question', textContent: resolve(step.question) }),
  ];
}

function choiceStep(step) {
  const options = step.options.map((option) => {
    const button = element('button', { type: 'button', className: 'option' }, [
      element('strong', { textContent: option.label }),
      element('span', { textContent: resolve(option.hint) }),
    ]);
    button.addEventListener('click', () => { answers[step.id] = option.value; answer(step); });
    return button;
  });
  const help = step.help && element('p', { className: 'help', textContent: resolve(step.help) });
  return [...heading(step), help, element('div', { className: 'options' }, options)];
}

function agentsStep(step) {
  const chosen = answers.agents ?? data.agents.map((agent) => agent.id);
  const boxes = data.agents.map(({ id, name }) => element('label', { className: 'option check' }, [
    element('input', { type: 'checkbox', value: id, checked: chosen.includes(id) }),
    element('strong', { textContent: name }),
  ]));
  const next = element('button', { type: 'button', className: 'btn btn-primary', textContent: 'Next' });
  const group = element('div', { className: 'options three', role: 'group' }, boxes);
  group.setAttribute('aria-labelledby', 'question');
  const update = () => { next.disabled = !group.querySelector('input:checked'); };
  group.addEventListener('change', update);
  next.addEventListener('click', () => {
    answers.agents = [...group.querySelectorAll('input:checked')].map((input) => input.value);
    answer(step);
  });
  update();
  return [...heading(step), group, element('div', { className: 'row' }, next)];
}

/** A step with text boxes. The answers go in only when all boxes pass their checks. */
function fieldsStep(step) {
  const onDone = (values) => { Object.assign(answers, values); answer(step); };
  return [...heading(step), fieldsForm(step, data, answers, onDone)];
}

function render() {
  const step = nextStep();
  if (!step) return show(resultView(data, answers, () => { answers = {}; answeredIds = []; render(); }));
  show({ choice: choiceStep, agents: agentsStep, fields: fieldsStep }[step.kind](step));
}

/** Reads one data file next to this page. */
async function readJson(file) {
  const response = await fetch(new URL(`./data/${file}`, import.meta.url));
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.json();
}

try {
  data = await loadFlowData(readJson);
  render();
} catch (error) {
  stage.replaceChildren(element('p', { className: 'error', textContent: 'The questions did not load. Reload the page.' }));
  console.error(error);
}
