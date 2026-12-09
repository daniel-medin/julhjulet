import { chapters } from './steps.js';
import { drawDiagram } from './diagrams.js';

const storageKey = 'julhjulet.diy.checked.v1';
const chapterNav = document.querySelector('#chapters');
const stepList = document.querySelector('#build-steps');
const progress = document.querySelector('#step-progress');
const progressText = document.querySelector('#step-progress-text');
const resume = document.querySelector('#resume-step');
const saveNote = document.querySelector('#save-note');
const steps = [];
let done = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) done = new Set(saved);
} catch {
  saveNote.textContent = 'Dina kryss visas så länge sidan är öppen.';
}

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function updateProgress() {
  const required = steps.filter(({ optional }) => !optional);
  const count = required.filter(({ checkbox }) => checkbox.checked).length;
  progress.max = required.length;
  progress.value = count;
  progressText.textContent = `${count} av ${required.length} grundsteg klara`;
  const remaining = required.find(({ checkbox }) => !checkbox.checked);
  resume.href = remaining ? `#${remaining.id}` : '#sidtitel';
  resume.textContent = remaining ? 'Gå till nästa grundsteg →' : 'Alla grundsteg klara · till toppen ↑';
}

const diagrams = new Map();
let number = 0;
for (const [chapterIndex, chapter] of chapters.entries()) {
  const title = node('h2', chapter.title);
  title.id = `${chapter.id}-rubrik`;
  const section = node('section', '', 'guide-chapter');
  section.id = chapter.id;
  section.setAttribute('aria-labelledby', title.id);
  const chapterLink = node('a', `${chapterIndex + 1}. ${chapter.title}`);
  chapterLink.href = `#${chapter.id}`;
  chapterNav.append(chapterLink);

  const list = node('ol', '', 'guide-steps');
  list.start = number + 1;
  for (const [id, name, directions, check, diagram, resource, optionalStep] of chapter.steps) {
    const optional = Boolean(chapter.optional || optionalStep);
    const stepTitle = optional ? `Valfritt · ${name}` : name;
    const item = node('li', '', 'guide-step');
    item.id = id;
    const copy = node('div', '', 'guide-copy');
    const heading = node('h3');
    const stepNumber = node('span', String(++number).padStart(2, '0'), 'guide-number');
    stepNumber.setAttribute('aria-hidden', 'true');
    heading.append(stepNumber, node('span', stepTitle));

    const control = node('p');
    control.append(node('strong', 'Kontroll '), check);
    const label = node('label', '', 'step-check');
    const checkbox = node('input');
    checkbox.type = 'checkbox';
    checkbox.checked = done.has(id);
    checkbox.setAttribute('aria-label', `Steg klart: ${stepTitle}`);
    label.append(checkbox, 'Steg klart');
    copy.append(heading, node('p', directions));
    if (resource) {
      const link = node('a', resource[0]);
      link.href = resource[1];
      const reference = node('p');
      reference.append(link);
      copy.append(reference);
    }
    copy.append(control, label);
    steps.push({ id, checkbox, optional });

    const figure = node('figure', '', 'guide-figure');
    const canvas = node('canvas');
    canvas.width = 400;
    canvas.height = 210;
    canvas.setAttribute('aria-hidden', 'true');
    figure.append(canvas, node('figcaption', diagram[0] === 'screen' ? diagram.slice(1).join(' · ') : diagram[2]));
    diagrams.set(canvas, diagram);
    item.append(copy, figure);
    list.append(item);

    checkbox.addEventListener('change', () => {
      if (checkbox.checked) done.add(id);
      else done.delete(id);
      try { localStorage.setItem(storageKey, JSON.stringify([...done])); }
      catch { saveNote.textContent = 'Dina kryss visas så länge sidan är öppen.'; }
      updateProgress();
    });
  }
  section.append(title, list);
  stepList.append(section);
}

updateProgress();
document.querySelector('#guide-status').hidden = false;

const observer = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    drawDiagram(target, diagrams.get(target));
    observer.unobserve(target);
  }
}, { rootMargin: '350px' });
for (const canvas of diagrams.keys()) observer.observe(canvas);

if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
