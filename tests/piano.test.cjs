const {test} = require('node:test');
const assert = require('node:assert/strict');
const {advance, phrase, notes, keyboard, keys} = require('../src/piano.js');

test('all 17 chromatic keys have distinct shortcuts and positions', () => {
  assert.equal(new Set(keyboard).size, notes.length);
  const markup = keys();
  assert.equal(markup.match(/pn-white/g).length, 10);
  assert.equal(markup.match(/pn-black/g).length, 7);
  const positions = [...markup.matchAll(/left:([\d.]+)%/g)].map(m => Number(m[1]));
  assert.equal(positions.length, notes.length);
  assert.ok(positions.every((x,i) => x >= 0 && x <= 90 && (!i || x > positions[i-1])));
});

test('the first octave on the keyboard matches the five notes on the score', () => {
  assert.deepEqual(phrase.map(n => notes[n]), ['D','F','A','G','E']);
  assert.deepEqual(phrase.map(n => keyboard[n]), [...'sfhgd']);
  assert.equal(phrase.reduce(advance, 0), 5);
});

test('wrong octave and mistakes reset the sequence, a new D restarts it, and success sticks', () => {
  assert.equal(advance(0,14),0);
  assert.equal([2,5,8].reduce(advance,0),0);
  assert.equal([2,5,2].reduce(advance,0),1);
  assert.equal([...phrase,0,2,6].reduce(advance,0),5);
});

test('the upper E is bound to Ö instead of semicolon', () => {
  assert.equal(notes[16], 'E');
  assert.equal(keyboard[16], 'ö');
  assert.equal(keyboard.indexOf('Ö'.toLowerCase()), 16);
  assert.equal(keyboard.indexOf(';'), -1);
  assert.ok(keys().includes('<kbd>Ö</kbd>'));
});
