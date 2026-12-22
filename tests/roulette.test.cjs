const {test} = require('node:test');
const assert = require('node:assert/strict');
const {color, order, settle, angles} = require('../src/roulette.js');

test('European single-zero wheel and standard colors', () => {
  assert.deepEqual([...order].sort((a,b)=>a-b), Array.from({length:37},(_,i)=>i));
  assert.equal(color(0), 'green');
  for (let i=1;i<37;i++) assert.equal(color(order[i]), i % 2 ? 'red' : 'black');
});

test('Every pocket ends directly under the ball even after repeated spins', () => {
  let wheel = 0, ball = 0;
  for (const n of order.concat(order.slice().reverse())) {
    const next = angles(wheel, ball, n);
    assert.ok(next.wheel >= wheel + 720 - .001);
    assert.ok(next.ball <= ball - 1800 + .001);
    const angle = (next.wheel + order.indexOf(n) * 360/37 - next.ball) / 360;
    assert.ok(Math.abs(angle - Math.round(angle)) < 1e-6);
    wheel = next.wheel % 360;
    ball = next.ball % 360;
  }
});

test('Zero only wins a straight number, even money and 35:1 pay net of stake', () => {
  for (const bet of ['red','black','even','odd']) {
    assert.deepEqual(settle(5,5,bet,0), {tokens:0,win:false,number:0});
    assert.equal(order.filter(n => settle(5,5,bet,n).win).length,18);
  }
  for (const n of order) {
    assert.equal(settle(20,2,n,n).tokens,90);
    assert.equal(settle(20,2,(n+1)%37,n).tokens,18);
    if (n) {
      assert.equal(settle(20,2,color(n),n).tokens,22);
      assert.equal(settle(20,1,n%2?'odd':'even',n).tokens,21);
    }
  }
});
