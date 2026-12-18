'use strict';

const { readFileSync, writeFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join } = require('node:path');
const { tokenize, classify } = require('./classifier.js');

if (!process.argv[2]) throw new Error('Usage: node train.js path-to-SMSSpamCollection');
const rows = readFileSync(process.argv[2], 'utf8').trim().split(/\r?\n/);
const train = [];
const test = [];
const seen = new Set();
for (const row of rows) {
  const [label, text] = row.split(/\t(.+)/);
  if (!text || !['ham', 'spam'].includes(label)) throw new Error('Invalid SMS dataset row');
  const words = tokenize(text);
  const key = [...words].sort().join(' ');
  if (!key || seen.has(key)) continue;
  seen.add(key);
  // Identical feature sets cannot cross the holdout boundary.
  const bucket = createHash('sha256').update(key).digest().readUInt32BE() % 5;
  (bucket === 0 ? test : train).push({ words, text, spam: label === 'spam' });
}

const corpusSize = train.length;
// Short, modern messages are underrepresented in the historical SMS corpus.
const supplements = [
  'Win money now', 'Free cash', 'You won a lottery', 'Claim your free gift',
  'Click here to claim', 'Congratulations you won', 'Collect your reward now',
  'Verify your account immediately', 'Your account has been suspended',
  'Urgent verify account', 'You won $1000', 'Click here for a refund',
  'Limited time offer', 'Instant loan approved', 'Congratulations winner',
  'Win a free phone', 'Claim your prize', 'You won a jackpot',
];
for (const text of supplements) {
  if (!seen.has(tokenize(text).sort().join(' '))) train.push({ words: tokenize(text), spam: true });
}
const counts = new Map();
for (const { words } of train) {
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
}
const weights = new Map();
for (const [word, count] of counts) {
  if (count >= 3) weights.set(word, 0);
}
for (const sample of train) sample.words = sample.words.filter(word => weights.has(word));

// Logistic regression with batch gradients and L2 regularization.
let bias = 0;
for (let epoch = 0; epoch < 400; epoch++) {
  const gradient = new Map();
  let total = 0;
  for (const { words, spam } of train) {
    const logit = words.reduce((sum, word) => sum + weights.get(word), bias);
    const error = Number(spam) - 1 / (1 + Math.exp(-logit));
    total += error;
    for (const word of words) gradient.set(word, (gradient.get(word) ?? 0) + error);
  }
  bias += total / train.length;
  for (const [word, value] of weights) {
    weights.set(word, value + 0.015 * (gradient.get(word) - 0.4 * value));
  }
}

const model = { bias, weights: Object.fromEntries(weights) };
const results = { tp: 0, tn: 0, fp: 0, fn: 0, unknown: 0 };
for (const { text, spam } of test) {
  const prediction = classify(text, model);
  if (!prediction) results.unknown++;
  else if (prediction.spam) results[spam ? 'tp' : 'fp']++;
  else results[spam ? 'fn' : 'tn']++;
}
model.benchmark = {
  corpusSize, supplements: train.length - corpusSize, test: test.length,
  trainingSpam: train.filter(sample => sample.spam).length, ...results,
};
console.log(model.benchmark);
writeFileSync(join(__dirname, 'model.js'), `'use strict';\nconst smsModel = ${JSON.stringify(model)};\n`);
