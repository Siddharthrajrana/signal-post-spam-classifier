'use strict';

const form = document.querySelector('form');
const message = document.querySelector('#message');
const error = document.querySelector('#error');
const verdict = document.querySelector('#verdict');
const description = document.querySelector('#description');
const analysis = document.querySelector('#analysis');
const scale = document.querySelector('.scale');
const scoreLabel = document.querySelector('#score');
const idleTitle = verdict.textContent;
const idleDescription = description.textContent;
let frame;

function formatScore(value) {
  const percent = value * 100;
  if (percent < 0.01) return '<0.01%';
  if (percent > 99.99) return '>99.99%';
  if (percent < 50 && percent >= 49.995) return '<50%';
  return `${percent.toFixed(2)}%`;
}

function animateScore(score) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now();
  scale.style.setProperty('--score', `${score * 100}%`);
  scale.setAttribute('aria-valuenow', score * 100);
  scale.setAttribute('aria-valuetext', formatScore(score));
  scale.removeAttribute('aria-hidden');

  function draw(now) {
    const elapsed = Math.max(0, now - start);
    const progress = reducedMotion ? 1 : Math.min(elapsed / 650, 1);
    const fill = 1 - (1 - progress) ** 3;
    scale.style.setProperty('--fill', fill);
    scoreLabel.textContent = fill ? formatScore(score * fill) : '0%';
    if (progress < 1) frame = requestAnimationFrame(draw);
  }
  draw(start);
}
const signals = document.querySelector('#signals');
const submit = document.querySelector('.primary');

function resetPrediction() {
  document.querySelector('#counter').textContent = `${message.value.length} / ${message.maxLength}`;
  error.textContent = '';
  message.removeAttribute('aria-invalid');
  analysis.hidden = true;
  document.querySelector('.math').open = false;
  cancelAnimationFrame(frame);
  scale.setAttribute('aria-hidden', 'true');
  scale.style.removeProperty('--fill');
  scoreLabel.textContent = '--';
  verdict.className = '';
  verdict.textContent = idleTitle;
  description.textContent = idleDescription;
}

function analyze() {
  resetPrediction();
  if (!message.value.trim()) {
    message.setAttribute('aria-invalid', 'true');
    error.textContent = 'Enter a message before analyzing.';
    message.focus();
    return;
  }
  const result = classify(message.value, smsModel);
  if (window.matchMedia('(max-width: 760px)').matches) {
    document.querySelector('.result').scrollIntoView({ block: 'nearest' });
  }
  if (!result) {
    verdict.textContent = 'Not enough information';
    description.textContent = 'No recognized terms. Try a longer message in English.';
    return;
  }
  verdict.className = result.spam ? 'spam' : 'legit';
  verdict.textContent = result.spam ? 'Likely spam' : 'Likely legitimate';
  description.textContent = Math.abs(result.score - 0.5) < 0.1
    ? 'Close call. Check the sender independently.'
    : 'A prediction, not a guarantee of safety.';
  analysis.hidden = false;
  animateScore(result.score);
  const contribution = result.signals.reduce((sum, signal) => sum + signal.weight, 0);
  const total = smsModel.bias + contribution;
  document.querySelector('#calculation').textContent =
    `Starting bias: ${smsModel.bias.toFixed(3)}. Combined weight of all ${result.signals.length} matched terms: ${contribution.toFixed(3)}. Total: ${total.toFixed(3)} (rounded).`;
  signals.replaceChildren();
  for (const { word, weight } of result.signals.slice(0, 4)) {
    const chip = document.createElement('span');
    chip.className = weight > 0 ? 'spam' : 'legit';
    chip.textContent = `${word} ${weight > 0 ? '+' : ''}${weight.toFixed(2)}`;
    signals.append(chip);
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  analyze();
});

function showBenchmark(model) {
  const { tp, tn, fp, fn, unknown, test, corpusSize, supplements, trainingSpam } = model.benchmark;
  const classified = tp + tn + fp + fn;
  const training = corpusSize + supplements;
  const count = value => value.toLocaleString('en-US');
  const percent = value => `${(value * 100).toFixed(2)}%`;
  const accuracy = (tp + tn) / classified;
  const baseline = (tn + fp) / classified;
  const fields = {
    tp, tn, fp, fn,
    coverage: `${count(tp + tn)} correct out of ${count(classified)} predictions. Coverage: ${percent(classified / test)} of ${count(test)} held-out messages. No prediction: ${unknown}. Metrics below exclude unclassified messages.`,
    accuracy: percent(accuracy),
    precision: tp + fp ? percent(tp / (tp + fp)) : 'N/A',
    recall: tp + fn ? percent(tp / (tp + fn)) : 'N/A',
    f1: 2 * tp + fp + fn ? percent(2 * tp / (2 * tp + fp + fn)) : 'N/A',
    'model-rate': percent(accuracy),
    baseline: percent(baseline),
    comparison: `Always predicting legitimate would miss all ${tp + fn} spam messages. The model missed ${fn} and raised ${fp} false ${fp === 1 ? 'alarm' : 'alarms'}.`,
    training: `${count(training)} messages (${count(corpusSize)} from UCI and ${supplements} handwritten examples) · ${count(trainingSpam)} spam · ${count(training - trainingSpam)} legitimate · ${count(Object.keys(model.weights).length)} vocabulary terms.`,
  };
  for (const [id, value] of Object.entries(fields)) document.getElementById(id).textContent = value;
  document.querySelector('.model-rate').value = accuracy;
  document.querySelector('.baseline').value = baseline;
  document.querySelector('#benchmark').hidden = false;
}

if (typeof smsModel === 'undefined' || typeof classify !== 'function') {
  error.textContent = 'Classifier unavailable. Keep model.js and classifier.js beside index.html.';
  for (const button of form.querySelectorAll('button')) button.disabled = true;
} else {
  showBenchmark(smsModel);
  submit.disabled = false;
  message.addEventListener('input', resetPrediction);
  message.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  document.querySelector('#clear').addEventListener('click', () => {
    message.value = '';
    resetPrediction();
    message.focus();
  });
  for (const button of document.querySelectorAll('[data-example]')) {
    button.addEventListener('click', () => {
      message.value = button.dataset.example;
      analyze();
    });
  }
}

const method = document.querySelector('#method');
document.querySelector('a[href="#method"]').addEventListener('click', () => { method.open = true; });
