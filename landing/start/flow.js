/** The flow page: one question at a time, then the commands. The trail above lets the user go back to any answer. */
import { AGENTS } from './commands.js';
import { STEPS } from './steps.js';
import { element } from './dom.js';
import { resultView } from './result-view.js';

const stage = document.getElementById('stage');
const trail = document.getElementById('trail');
let answers = {};
let answeredIds = [];
let isFirstRender = true;

/** A step text can be a function of the answers. */
const resolve = (value) => (typeof value === 'function' ? value(answers) : value);
const visibleSteps = () => STEPS.filter((step) => !step.when || step.when(answers));
const nextStep = () => visibleSteps().find((step) => !answeredIds.includes(step.id));
const findStep = (id) => STEPS.find((step) => step.id === id);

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
    const summary = step.summary(answers);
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
  const chosen = answers.agents ?? Object.keys(AGENTS);
  const boxes = Object.entries(AGENTS).map(([value, label]) => element('label', { className: 'option check' }, [
    element('input', { type: 'checkbox', value, checked: chosen.includes(value) }),
    element('strong', { textContent: label }),
  ]));
  const next = element('button', { type: 'button', className: 'btn btn-primary', textContent: 'Next' });
  const group = element('div', { className: 'options three', role: 'group' }, boxes);
  group.setAttribute('aria-labelledby', 'question');
  const update = () => { next.disabled = !group.querySelector('input:checked'); };
  group.addEventListener('change', update);
  next.addEventListener('click', () => {
    answers.agents = [...group.querySelectorAll('input:checked')].map((input) => input.value);
    answers.agentNames = answers.agents.map((agent) => AGENTS[agent]).join(', ');
    answer(step);
  });
  update();
  return [...heading(step), group, element('div', { className: 'row' }, next)];
}

/** Checks one text box. Gives true, or shows the error on the box and gives false. */
function checkField({ field, input, error }) {
  const value = input.value.trim();
  const result = !value && !field.optional ? 'Fill in this box.' : field.check(value, answers);
  const ok = result === true;
  error.textContent = ok ? '' : result;
  input.setAttribute('aria-invalid', String(!ok));
  return ok;
}

function textBox(step, field, index) {
  const errorId = `${step.id}-error-${index}`;
  const value = answers[field.key] ?? resolve(field.value);
  const input = element('input', { type: 'text', value, placeholder: field.placeholder ?? '', spellcheck: false, autocomplete: 'off' });
  input.setAttribute('aria-describedby', errorId);
  const error = element('span', { className: 'error', id: errorId });
  return { field, input, error, node: element('label', { className: 'field' }, [element('span', { textContent: field.label }), input, error]) };
}

function fieldsStep(step) {
  const boxes = step.fields.map((field, index) => textBox(step, field, index));
  const label = step.fields.every((field) => field.optional) ? 'Next (or skip)' : 'Next';
  const next = element('button', { type: 'submit', className: 'btn btn-primary', textContent: label });
  const form = element('form', { className: 'fields', noValidate: true }, [...boxes.map((box) => box.node), element('div', { className: 'row' }, next)]);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const invalid = boxes.filter((box) => !checkField(box));
    if (invalid.length) { invalid[0].input.focus(); return; }
    for (const { field, input } of boxes) answers[field.key] = input.value.trim();
    answer(step);
  });
  return [...heading(step), form];
}

function render() {
  const step = nextStep();
  if (!step) return show(resultView(answers, () => { answers = {}; answeredIds = []; render(); }));
  show({ choice: choiceStep, agents: agentsStep, fields: fieldsStep }[step.kind](step));
}

render();
