'use strict';

function tokenize(text) {
  const normalized = text.normalize('NFKC').toLowerCase()
    .replace(/(?:https?:\/\/|www\.)\S+/g, ' <link> ')
    .replace(/[$£€₹]\s*\d[\d,.]*/g, ' <amount> ')
    .replace(/\d{5,}/g, ' <long-number> ')
    .replace(/\d+/g, ' <number> ');
  return [...new Set(normalized.match(/<[a-z-]+>|[a-z]+(?:'[a-z]+)?/g))];
}

function classify(text, model) {
  const signals = tokenize(text)
    .filter(word => Object.hasOwn(model.weights, word))
    .map(word => ({ word, weight: model.weights[word] }))
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
  if (!signals.length) return null;
  const logit = signals.reduce((sum, signal) => sum + signal.weight, model.bias);
  return { spam: logit >= 0, score: 1 / (1 + Math.exp(-logit)), signals };
}

if (typeof module !== 'undefined') module.exports = { tokenize, classify };
