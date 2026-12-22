(function () {
  'use strict';

  const notes = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B C C♯ D D♯ E'.split(' ');
  const keyboard = 'awsedftgyhujkolpö';
  const phrase = [2, 5, 9, 7, 4];
  const timing = [0, 515, 860, 1030, 1545];
  let dispose;

  function advance(progress, index) {
    if (progress === phrase.length) return progress;
    return index === phrase[progress] ? progress + 1 : Number(index === phrase[0]);
  }

  // Each key strikes two slightly detuned strings. Higher partials die first.
  function instrument(volume) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    const silent = {strike: () => () => {}, close() {}};
    if (!Audio || !volume) return silent;
    let ctx;
    try { ctx = new Audio(); }
    catch { return silent; }
    const master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    master.gain.value = volume * .34;
    master.connect(limiter).connect(ctx.destination);
    const room = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, ctx.sampleRate * 1.4, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c);
      for (let i = 600; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4;
    }
    room.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = .21;
    master.connect(room).connect(wet).connect(limiter);
    // A short filtered impulse gives the felt hammer a soft percussive attack.
    const hammer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .035), ctx.sampleRate);
    const noise = hammer.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = (Math.random() - .5) * .21 * (1 - i / noise.length) ** 4;
    function strike(index) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const pitch = 261.625565 * 2 ** (index / 12);
      const damper = ctx.createGain();
      damper.connect(master);
      const knock = ctx.createBufferSource();
      knock.buffer = hammer;
      const felt = ctx.createBiquadFilter();
      felt.frequency.value = pitch * 3;
      knock.connect(felt).connect(damper);
      knock.start(now);
      [1, .55, .38, .22, .1, .064, .048, .035, .018].forEach((weight, i) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        const harmonic = Math.max(i, 1);
        oscillator.frequency.value = pitch * harmonic * Math.sqrt(1 + .00019 * harmonic ** 2);
        if (i === 1) oscillator.detune.value = 3.6;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(weight * .47, now + .004);
        gain.gain.exponentialRampToValueAtTime(weight * .27, now + .095);
        gain.gain.exponentialRampToValueAtTime(.00003, now + 6 / (1 + .55 * i + index * .035));
        oscillator.connect(gain).connect(damper);
        oscillator.start(now);
        oscillator.stop(now + 6.1);
      });
      return () => damper.gain.setTargetAtTime(0, Math.max(ctx.currentTime, now + .115), .135);
    }
    return {strike, close: () => ctx.close().catch(() => {})};
  }

  function score() {
    return '<svg class="pn-score" viewBox="0 0 450 116" aria-hidden="true">' +
      '<path d="M15 22H435M15 34H435M15 46H435M15 58H435M15 70H435M15 22V70M428 22V70M435 22V70" stroke="currentColor" fill="none"/>' +
      // Hand-drawn treble clef.
      '<path d="M47 65C22 51 57 29 63 50C69 81 19 79 25 49C29 32 61 23 47 2C24 20 66 92 42 91C31 91 34 80 38 84" fill="none" stroke="currentColor" stroke-width="3"/>' +
      '<path d="M172 22L241 9V15L172 28Z" fill="currentColor"/>' +
      phrase.map((n, i) => {
        const x = 96 + 69 * i, y = [76,64,52,58,70][i];
        return '<g class="pn-note"><ellipse cx="' + x + '" cy="' + y + '" rx="8" ry="5.6" transform="rotate(-22 '+x+' '+y+')" fill="currentColor"/>' +
          '<path d="M'+(x+7)+' '+(y-2)+'v-41" stroke="currentColor" stroke-width="2.2"/>' +
          '<text text-anchor="middle" x="'+x+'" y="109" font-size="24" fill="currentColor">'+notes[n]+'</text></g>';
      }).join('') + '</svg>';
  }

  function keys() {
    let position = 0;
    return notes.map((note, i) => {
      const sharp = note.endsWith('♯');
      const x = sharp ? position - .31 : position++;
      return '<button type="button" class="pn-key '+(sharp ? 'pn-black' : 'pn-white')+'" style="left:'+x*10+'%" data-key="'+i+'" aria-label="'+
        note.replace('♯', ' sharp') + (i < 12 ? '4' : '5') + ' ('+keyboard[i]+')"><span>'+note+'</span><kbd>'+keyboard[i].toUpperCase()+'</kbd></button>';
    }).join('');
  }

  function close() {
    if (dispose) dispose();
    dispose = null;
  }

  function open(container, {solved = false, onSolved, onClose, volume = 1} = {}) {
    close();
    const ui = document.createElement('section');
    ui.className = 'piano';
    ui.setAttribute('aria-label', 'Grand piano');
    ui.innerHTML = `
      <div class="pn-room">
        <button class="pn-leave" type="button"><span>←</span> Leave piano</button>
        <div class="pn-paper">
          <h2>The last five notes</h2>
          ${score()}
          <span class="pn-readable">D4 &nbsp; F4 &nbsp; A4 &nbsp; G4 &nbsp; E4</span>
        </div>
      </div>
      <div class="pn-rail">
        <p role="status"></p>
        <button type="button" class="pn-listen">▶ &nbsp; Listen</button>
      </div>
      <div class="pn-case">
        <div class="pn-board">${keys()}</div>
      </div>
      <div class="pn-foot"><i></i><span>Play freely or follow the notes</span><i></i></div>`;
    container.appendChild(ui);
    const keyEls = [...ui.querySelectorAll('.pn-key')];
    const symbols = [...ui.querySelectorAll('.pn-note')];
    const listen = ui.querySelector('.pn-listen');
    const status = ui.querySelector('p');
    const voices = new Map();
    const timers = new Set();
    const events = new AbortController();
    const bind = (target, event, callback, capture = false) =>
      target.addEventListener(event, callback, {capture, signal: events.signal});
    const piano = instrument(volume);
    let progress = 0, playing = false;

    function render() {
      symbols.forEach((el, i) => el.classList.toggle('pn-hit', solved || i < progress));
      status.textContent = playing ? 'Listen to the phrase…' : solved ?
        'Phrase complete · Free play' : progress ? progress + ' of 5  ·  Next is ' + notes[phrase[progress]] :
        'Begin on the first D';
      listen.textContent = playing ? '■  Stop' : '▶  Listen';
    }
    function press(id, index) {
      if (voices.get(id)?.index === index) return;
      release(id);
      if (index < 0) return;
      if (playing && id !== 'demo') stopDemo();
      keyEls[index].classList.add('pn-down');
      voices.set(id, {index, end: piano.strike(index)});
      if (solved || id === 'demo') return;
      progress = advance(progress, index);
      solved = progress === phrase.length;
      render();
      if (solved) onSolved?.();
    }
    function release(id) {
      const voice = voices.get(id);
      if (!voice) return;
      voices.delete(id);
      voice.end();
      if (![...voices.values()].some(v => v.index === voice.index)) keyEls[voice.index].classList.remove('pn-down');
    }
    function stopDemo() {
      timers.forEach(clearTimeout);
      timers.clear();
      release('demo');
      playing = false;
      render();
    }
    function releaseAll() {
      stopDemo();
      voices.forEach((_, id) => release(id));
    }
    function playDemo() {
      if (playing) return stopDemo();
      releaseAll();
      progress = 0;
      playing = true;
      render();
      press('demo', phrase[0]);
      timing.slice(1).forEach((time, i) => timers.add(setTimeout(() => press('demo', phrase[i+1]), time)));
      timers.add(setTimeout(stopDemo, timing.at(-1) + 825));
    }
    bind(listen, 'click', playDemo);
    bind(ui.querySelector('.pn-leave'), 'click', () => {close(); onClose?.();});
    const board = ui.querySelector('.pn-board');
    bind(board, 'pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      press(e.pointerId, keyEls.indexOf(e.target.closest('.pn-key')));
    });
    bind(board, 'pointermove', e => {
      if (!board.hasPointerCapture(e.pointerId)) return;
      press(e.pointerId, keyEls.indexOf(document.elementFromPoint(e.clientX, e.clientY)?.closest('.pn-key')));
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) bind(board, type, e => release(e.pointerId));
    bind(board, 'click', e => {
      if (e.detail !== 0) return;
      press('assist', keyEls.indexOf(e.target.closest('.pn-key')));
      release('assist');
    });
    for (const type of ['keydown', 'keyup']) bind(window, type, e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const index = keyboard.indexOf(e.key.toLowerCase());
      if (index < 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (type === 'keyup') release(index + 'k');
      else if (!e.repeat) press(index + 'k', index);
    }, true);
    bind(window, 'blur', releaseAll);
    bind(document, 'visibilitychange', releaseAll);
    dispose = () => {
      events.abort();
      releaseAll();
      piano.close();
      ui.remove();
    };
    render();
    listen.focus({preventScroll:true});
  }

  if (typeof window === 'undefined') module.exports = {advance, phrase, notes, keyboard, keys};
  else window.Piano = {open, close};
})();
