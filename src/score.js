'use strict';
const Score = (() => {
  const songs = { velvet: 'Velvet After Dark', blue: 'Blue in Three', last: 'Last Train Home', june: 'June’s Signal' };
  const tempo = { velvet: 68, blue: 60, last: 84, june: 76 };
  const band = new Audio();
  band.loop = true;
  band.preload = 'auto';
  band.src = mediaURL('audio/velvet.mp3');
  let enabled = true, music = .75, fx = .65, started = false, track = 'velvet', space = 'lounge';
  let ctx, bus, noise, city, cityGain, paused = false, curtain = false;
  const ambient = { lounge: .92, bar: .78, salon: .71, blue: 1, lookout: .65, view: .44,
    piano: 0, roulette: .69, finale: 1, booth: .87, title: 0 };
  let fading = 0;
  function levels(immediate = false) {
    const live = enabled && started && !document.hidden && !paused;
    const target = live ? music * (ambient[space] ?? .85) * (curtain ? .68 : 1) : 0;
    clearInterval(fading);
    if (immediate) band.volume = target;
    else {
      let at = band.volume, step = 0;
      fading = setInterval(() => {
        band.volume = Math.min(1, Math.max(0, at + (target - at) * ++step / 14));
        if (step === 14) clearInterval(fading);
      }, 26);
    }
    if (bus) {
      bus.gain.setTargetAtTime(live ? fx : 0, ctx.currentTime, .025);
      cityGain.gain.setTargetAtTime(space === 'booth' ? .23 : space === 'view' ? .135 : space === 'lookout' ? .04 : .008, ctx.currentTime, .38);
    }
    if (!live || !music || !target) band.pause();
    else if (band.paused) band.play().catch(() => {});
  }
  function unlock() {
    if (!enabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    try { ctx = new AudioCtx(); } catch { return; }
    bus = ctx.createGain();
    bus.gain.value = fx;
    bus.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i=0; i<data.length; i++) data[i] = Math.random() * 2 - 1;
    city = ctx.createBufferSource();
    city.buffer = noise;
    city.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 510;
    cityGain = ctx.createGain();
    cityGain.gain.value = 0;
    city.connect(low).connect(cityGain).connect(bus);
    city.start();
  }
  function tone(frequency, vol, seconds, delay=0, end=frequency, wave='sine') {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(frequency, now);
    osc.frequency.exponentialRampToValueAtTime(end, now+seconds);
    gain.gain.setValueAtTime(.00001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + Math.min(.02, seconds/8));
    gain.gain.exponentialRampToValueAtTime(.00001, now + seconds);
    osc.connect(gain).connect(bus);
    osc.start(now);
    osc.stop(now + seconds);
  }
  function strike(f, vol, time, delay=0) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    src.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = f;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(.0001, now + time);
    src.connect(filter).connect(gain).connect(bus);
    src.start(now, Math.random()*1.5, time);
  }
  function sound(id) {
    if (!ctx || !enabled || !started || paused || document.hidden) return;
    switch (id) {
      case 'win': case 'find':
        [523.25,659.25,783.99,1174.66].forEach((f,i) => tone(f,.09,1.75,.115*i)); break;
      case 'chip': strike(3100,.42,.09); tone(1430,.065,.16); break;
      case 'tick': strike(1900,.21,.065); break;
      case 'wheel': strike(730,.25,3.4); break;
      case 'step': strike(550,.19,.13); tone(132,.06,.12,0,80); break;
      case 'shutter': strike(2100,.92,.09); strike(980,.55,.13,.12); break;
      case 'phone':
        for (let i=0;i<6;i++) { tone(921,.08,.3,i*.07); tone(1147,.054,.34,i*.07); }
        break;
      case 'glass':
        tone(1390,.12,1.65);tone(2250,.048,.8,.09);tone(1395,.04,.94); break;
      case 'train': strike(330,.33,3.4);tone(294,.032,1.38,0,264,'triangle');tone(371,.021,1.37,0,334,'triangle');break;
      case 'horn': tone(349,.043,.53,0,342,'triangle');tone(440,.03,.45,0,432,'triangle');break;
      case 'lift': tone(659,.08,.72);tone(880,.065,1.2,.16); break;
      default: tone(850,.025,.09,0,550);strike(2400,.05,.05);
    }
  }
  function play(key, restart = false) {
    if (!(key in songs)) return;
    if (key !== track) {
      band.src = mediaURL('audio/' + key + '.mp3');
      track = key;
    } else if (restart) band.currentTime = 0;
    levels(true);
  }
  document.addEventListener('visibilitychange', () => levels(true));
  return {
    sound, songs, play, unlock,
    start() { started = true; paused = false; unlock(); levels(true); },
    stop() { started = false; levels(true); },
    room(value) { space = value; levels(); },
    duck(value) { curtain = value; levels(); },
    pause(value) { paused = value; levels(true); },
    set(options) {
      ({ enabled = enabled, music = music, fx = fx } = options);
      if (enabled && started) unlock();
      levels(true);
    },
    get settings() { return { enabled, music, fx }; },
    get track() { return track; },
    get beat() { return band.currentTime * tempo[track] / 60; }
  };
})();
