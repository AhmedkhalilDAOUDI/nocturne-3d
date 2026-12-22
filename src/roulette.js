(() => {
  'use strict';

  // Pocket order, clockwise as seen from above.
  const order = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
  const reds = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
  const color = n => !n ? 'green' : reds.has(n) ? 'red' : 'black';
  const step = 360 / order.length;
  const start = 20;

  function settle(tokens, amount, bet, number) {
    const straight = typeof bet === 'number';
    const win = straight ? bet === number :
      number !== 0 && (bet === color(number) || bet === (number % 2 ? 'odd' : 'even'));
    return {tokens: tokens - amount + (win ? amount * (straight ? 36 : 2) : 0), win, number};
  }

  // The ball travels counterclockwise and lands near the top of the wheel.
  function angles(wheel, ball, number) {
    const mod = degrees => (degrees % 360 + 360) % 360;
    const target = step * order.indexOf(number);
    return {wheel: wheel + 720 + mod(-target - wheel), ball: ball - 1800 - mod(ball)};
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {order, color, angles, settle};
    return;
  }

  function wheelArt() {
    const metal = 'url(#rt-gold)';
    const circle = (r, fill, stroke = 'none', width = 1) =>
      `<circle r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
    const ring = (r, stroke = metal, w) => circle(r, 'none', stroke, w);
    const repeat = (count, shape) => Array.from({length: count}, (_, i) =>
      `<g transform="rotate(${i * 360 / count})">${shape}</g>`).join('');
    const gradient = (id, stops, radial = false) => {
      const kind = radial ? 'radialGradient' : 'linearGradient';
      return `<${kind} id="rt-${id}" ${radial ? 'cx=".34" cy=".23" r=".78"' : 'x2=".6" y2="1"'}>${stops.map((s, i) => `<stop offset="${i/(stops.length-1)}" stop-color="${s}"/>`).join('')}</${kind}>`;
    };
    const wedge = (inner, outer) => {
      const rad = Math.PI / order.length;
      const pt = (r, side) => [r * Math.sin(rad) * side, -r * Math.cos(rad)].join(' ');
      return `M${pt(inner,-1)} L${pt(outer,-1)} A${outer} ${outer} 0 0 1 ${pt(outer,1)} L${pt(inner,1)} A${inner} ${inner} 0 0 0 ${pt(inner,-1)}Z`;
    };
    return `<svg class="rt-wheel" viewBox="-270 -270 540 540" aria-hidden="true">
      <defs>
        ${gradient('gold',['#7d4118','#ffdc8e','#fff1b0','#ac6424','#582d12','#e6ab55','#fff2bd','#a26526'])}
        ${gradient('wood',['#1e0b07','#7e3018','#b25729','#551e0c','#33110c','#8d381e','#240c09'])}
        ${gradient('bowl',['#0b1115','#391914','#662418','#331210','#0a0a11'])}
        ${gradient('hub',['#fff9be','#f6bd60','#a26525','#592503','#c48135'],true)}
        ${gradient('ball',['#fff','#fffae9','#f5deb0','#a1784b'],true)}
      </defs>
      ${circle(263,'url(#rt-wood)',metal,3)}${ring(258,'#1b0a07',3)}${ring(254)}${ring(235)}
      ${repeat(72,'<path d="M-10-245 0-251 10-245 0-239Z" stroke="#ffc578" opacity=".52" fill="none"/><circle cy="-245" r="1.8" fill="#f7c277"/>')}
      ${circle(231,'url(#rt-bowl)',metal,4)}${ring(224,'#150707',4)}${ring(201,'#b07b44',1)}
      ${repeat(8,'<path d="M-8-209 0-213 8-209 0-205Z" fill="url(#rt-hub)"/>')}
      <g class="rt-rotor">
        ${circle(196,'#0e0808',metal,4)}
        ${order.map((n,i) => `<g transform="rotate(${i * step})">
          <path d="${wedge(129,192)}" stroke="#f4bd74" stroke-width=".9" fill="${{red:'#a81e2b',green:'#007c51',black:'#10131c'}[color(n)]}"/>
          <path d="${wedge(129,158)}" stroke="#cc9451" stroke-width="1.5" fill="#080809" fill-opacity=".36"/>
          <text y="-168" text-anchor="middle" fill="#fff6dc" font-size="18" font-weight="600" font-family="Georgia,serif">${n}</text></g>`).join('')}
        ${ring(158)}${circle(128,'url(#rt-wood)',metal,4)}${ring(122,'#431812',3)}${ring(117)}
        ${repeat(24,'<path d="M0-113 12-88 0-52 -12-88Z" fill="#3a130f" stroke="#d38147" stroke-width=".8"/><path d="M0-109 4-88 0-68Z" fill="#f6b966"/>')}
        ${circle(78,'url(#rt-bowl)',metal,3)}${ring(72)}${circle(54,'#1a0d0b',metal,6)}${circle(46,'url(#rt-hub)')}${circle(35,'#210e09',metal,4)}
        ${repeat(4,'<path d="M-10 0 -5-77 5-77 10 0Z" fill="url(#rt-gold)"/><circle cy="-79" r="12" fill="url(#rt-hub)" stroke="#593109"/>')}
      </g>
      ${circle(27,'url(#rt-hub)','#4b2411',1)}${circle(17,'url(#rt-hub)',metal,4)}
      <g class="rt-ball"><circle cx="2" cy="3" r="11" fill="#110708" opacity=".72"/>${circle(10,'url(#rt-ball)')}</g>
    </svg>`;
  }

  const winLines = ['A lucky star.','Beautifully played.','How very neat.','You have an eye for it.'];
  const missLines = ['The wheel keeps its secrets.','A little more swing, perhaps.','The house takes this one.','Another turn?'];
  const greeting = 'Feeling lucky? The brass is on the house.';
  let active;

  function open(container, {tokens = start, onResult, onClose, sound}) {
    close();
    const root = document.createElement('section');
    root.className = 'roulette';
    root.setAttribute('aria-label','Roulette table');
    root.innerHTML = `
      <header><h2>Roulette</h2><span class="rt-bank"><i aria-hidden="true"></i><strong></strong> tokens</span>
        <button type="button" class="rt-leave">Leave table</button></header>
      <div class="rt-game">
        <div class="rt-art">${wheelArt()}</div>
        <div class="rt-panel">
          <div class="rt-talk" aria-live="polite" aria-atomic="true"><div></div><p></p></div>
          <div class="rt-label">Place your tokens</div>
          <div class="rt-outside">${['red','black','odd','even'].map(b => `<button type="button" data-bet="${b}" class="rt-${b}">${b}</button>`).join('')}</div>
          <button type="button" class="rt-any" aria-expanded="false">Choose a number <span>35 to 1</span></button>
          <div class="rt-grid" hidden>${Array.from({length:37},(_,n)=>`<button type="button" data-bet="${n}" class="rt-${color(n)}">${n}</button>`).join('')}</div>
          <div class="rt-actions"><div class="rt-stack" aria-label="Token amount">${[1,2,5].map(n => `<button type="button" data-amount="${n}" aria-label="${n} token${n===1?'':'s'}">${n}</button>`).join('')}</div>
          <button type="button" class="rt-spin">Spin</button></div>
        </div>
      </div>`;
    container.append(root);
    const $ = s => root.querySelector(s);
    const rotor = $('.rt-rotor'), ball = $('.rt-ball'), spin = $('.rt-spin'), grid = $('.rt-grid'), toggle = $('.rt-any');
    let amount = 1, bet = 'red', busy = false, wheel = 0, marble = 0, frame = 0;
    active = {root, stop: () => cancelAnimationFrame(frame)};
    const say = (label, line) => {
      $('.rt-talk div').textContent = label;
      $('.rt-talk p').textContent = line;
    };
    const paint = (w,b,r) => {
      rotor.setAttribute('transform',`rotate(${w})`);
      ball.setAttribute('transform',`rotate(${b}) translate(0 -${r})`);
    };
    const refresh = () => {
      $('.rt-bank strong').textContent = tokens;
      if (amount > tokens) amount = 1;
      for (const btn of root.querySelectorAll('[data-bet],[data-amount]')) {
        const cost = Number(btn.dataset.amount);
        btn.disabled = busy || cost > tokens;
        btn.setAttribute('aria-pressed', cost ? cost === amount : String(bet) === btn.dataset.bet);
      }
      spin.disabled = toggle.disabled = busy;
      spin.textContent = busy ? 'Spinning…' : 'Spin · ' + bet;
      toggle.setAttribute('aria-expanded',!grid.hidden);
      toggle.firstChild.textContent = grid.hidden ? 'Choose a number ' : 'Hide numbers ';
    };
    const roll = () => {
      grid.hidden = true;
      const hadFocus = document.activeElement === spin;
      const number = Math.floor(Math.random() * order.length);
      const end = angles(wheel, marble, number);
      busy = true;
      refresh();
      say('The wheel turns', 'No more bets, please.');
      sound('wheel');
      const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 3600;
      const now = performance.now();
      let tick = 0;
      function move(t) {
        const u = duration ? Math.min(1, Math.max(0,(t-now)/duration)) : 1;
        const w = wheel + (end.wheel-wheel)*(1-(1-u)**2);
        const b = marble + (end.ball-marble)*(1-(1-u)**2.8);
        const drop = Math.min(1,Math.max(0,(u-.59)/.36));
        paint(w,b,215 - drop*71 + Math.sin(drop*5*Math.PI)*(1-drop)*12);
        if (u > .72 && Math.floor((w-b)/step) !== tick) {
          tick = Math.floor((w-b)/step);
          sound('tick');
        }
        if (u < 1) {
          frame = requestAnimationFrame(move);
          return;
        }
        wheel = end.wheel % 360;
        marble = end.ball % 360;
        const result = settle(tokens,amount,bet,number);
        const gain = result.tokens - tokens;
        const lines = result.win ? winLines : missLines;
        tokens = result.tokens || start;
        busy = false;
        refresh();
        if (hadFocus && document.activeElement === document.body) spin.focus({preventScroll:true});
        say(`${number} ${color(number)}  ·  ${gain > 0 ? '+' : '−'}${Math.abs(gain)}`,
          result.tokens ? lines[number % lines.length] : 'Twenty fresh tokens, with my compliments.');
        if (result.win) sound('win');
        onResult({...result,tokens});
      }
      frame = requestAnimationFrame(move);
    };
    root.addEventListener('click', event => {
      const btn = event.target.closest('button');
      if (!btn || btn.disabled) return;
      if (btn === $('.rt-leave')) return onClose();
      if (busy) return;
      if (btn === spin) return roll();
      if (btn === toggle) grid.hidden = !grid.hidden;
      if (btn.dataset.bet) {
        const value = btn.dataset.bet;
        bet = /^\d+$/.test(value) ? Number(value) : value;
        grid.hidden = true;
        if (typeof bet === 'number') toggle.focus({preventScroll:true});
      }
      if (btn.dataset.amount) amount = Number(btn.dataset.amount);
      sound('chip');
      refresh();
    });
    say('The croupier', tokens > 0 ? greeting : 'Twenty fresh tokens, with my compliments.');
    if (tokens <= 0) tokens = start;
    paint(wheel,marble,215);
    refresh();
    $('.rt-red[data-bet=red]').focus({preventScroll:true});
  }

  function close() {
    if (!active) return;
    active.stop();
    active.root.remove();
    active = null;
  }

  window.Roulette = {open, close};
})();
