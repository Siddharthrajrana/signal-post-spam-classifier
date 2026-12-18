'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { classify, tokenize } = require('./classifier.js');
const model = runInNewContext(readFileSync(join(__dirname, 'model.js'), 'utf8') + '\nsmsModel');

test('distinguishes everyday plans from a prize offer', () => {
  assert.equal(classify('Are you free for coffee tomorrow?', model).spam, false);
  assert.equal(classify('Congratulations! Claim your free prize worth $250 now!', model).spam, true);
});

test('normalizes repeated words, amounts and links', () => {
  assert.deepEqual(tokenize('Free FREE $100 https://example.org'), ['free', '<amount>', '<link>']);
});

test('does not label unknown input legitimate', () => {
  for (const text of ['', '!!!', 'zzzzzzqqqq']) assert.equal(classify(text, model), null);
});
