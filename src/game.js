(() => {
  'use strict';
  const $ = q=>document.querySelector(q);
  const $$ = q=>Array.from(document.querySelectorAll(q));
  const {W,H,rooms,order,adjacent,clamp}=Rooms;
  const hall=$('#hall'), title=$('#title'), scene=$('#scene'), spots=$('#spots');
  const panel=$('#panel'), shade=$('#shade'), table=$('#table'), view=$('#view');
  const act=$('#action'), welcome=$('#welcome'), fade=$('#transition');
  const c=$('#painting').getContext('2d',{alpha:false}), spark=$('#sparks').getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const icon=(name,type='icon')=>`<svg aria-hidden="true" class="${type}"><use href="#${name}"/></svg>`;
  const keyRoot='nocturne.1.';
  const player={x:816,y:778,hero:'julian',facing:1,distance:0,moving:false,away:false};
  const held=new Set();
  let mode='title', overlay='', game, target=null, nearby=null, drag=null, suppress=0;
  let scale=1, offset=0, scroll=0, pan=null, viewport=0, hintTimer, toastTimer, lastFocus;
  let movingScene=false, shortcut=null, clock=0;
  let canSave=true;
  const city=Skyline.create($('#street'),onLandmark);

  function read(key) {
    try{return JSON.parse(localStorage.getItem(keyRoot+key));}
    catch{canSave=false;return null;}
  }
  function write(key,value) {
    try {localStorage.setItem(keyRoot+key,JSON.stringify(value));}
    catch {canSave=false;}
  }
  function saved(hero) {
    const s=read(hero);
    if(!s || s.hero!==hero || !order.includes(s.room) || !s.flags || !Array.isArray(s.met))return;
    return s;
  }
  function save() {
    if(!game)return;
    game.track=Score.track;
    write(game.hero,game);
  }
  function flag(values) {
    if (!values || !Object.keys(values).length)return;
    if(Object.entries(values).some(([k,v])=>game.flags[k]!==v)) {
      Object.assign(game.flags,values);
      $('#notes').classList.add('unread');
      save();
    }
  }
  function notify(message,ms=2750) {
    clearTimeout(toastTimer);
    const toast=$('#toast');
    toast.textContent=message;
    toast.hidden=false;
    toastTimer=setTimeout(()=>toast.hidden=true,ms);
  }
  function settings() {
    const {enabled}=Score.settings;
    for(const b of $$('.sound')) {
      b.querySelector('use').setAttribute('href',enabled?'#sound':'#mute');
      b.setAttribute('aria-label',enabled?'Mute sound':'Turn on sound');
      b.setAttribute('aria-pressed',String(enabled));
      if(b.querySelector('span'))b.querySelector('span').textContent=enabled?'Sound on':'Sound off';
    }
  }
  function toggleSound(){
    Score.set({enabled:!Score.settings.enabled});
    Score.sound('glass');
    write('options',Score.settings);
    settings();
  }
  function toggleFull(){
    const result=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.();
    if(!result)notify('Full screen is unavailable in this browser.');
    result?.catch(()=>notify('Full screen is unavailable in this browser.'));
  }
  function fullState() {
    for(const b of $$('.full')) {
      b.hidden=!document.fullscreenEnabled;
      b.setAttribute('aria-label',document.fullscreenElement?'Leave full screen':'Full screen');
      b.querySelector('use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand');
    }
  }
  function resetKeys(){
    held.clear();target=null;drag=null;player.moving=false;
    for(const b of $$('.spot.target'))b.classList.remove('target');
  }
  async function cut(change,asset) {
    if(movingScene)return;
    movingScene=true;
    resetKeys();
    fade.classList.add('down');
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    if(!reduce.matches)await wait(190);
    if(asset&&!Rooms.ready(Rooms.load(asset)))await Rooms.load(asset).decode().catch(()=>{});
    change();
    if(mode==='walk')Rooms.draw(c,game.room,player,clock);
    if(mode==='booth'||mode==='finale')Rooms.seated(c,mode,clock);
    if(mode==='view')city.draw(clock,.02);
    fade.classList.remove('down');
    movingScene=false;
  }
  function setMode(next) {
    mode=next;
    hall.inert=false;
    hall.hidden=!['walk','booth','finale'].includes(mode);
    title.hidden=mode!=='title';
    view.hidden=mode!=='view';
    table.hidden=!['roulette','piano'].includes(mode);
    spots.hidden=$('#hud').hidden=mode!=='walk';
    if(mode!=='walk')welcome.hidden=act.hidden=true;
    Score.room(mode==='walk'?game.room:mode);
    resetKeys();
    document.activeElement?.blur();
    layout(true);
  }
  function intro() {
    for(const button of $$('[data-hero]')){
      const hero=button.dataset.hero;
      button.querySelector('small').textContent=saved(hero)?'Continue night':hero==='julian'?'Radio engineer':'Night columnist';
    }
  }
  function start(hero,reset=false) {
    if(movingScene)return;
    const previous=reset?null:saved(hero);
    game=previous || Story.fresh(hero);
    player.hero=hero;
    Score.start();Score.play(game.track,true);Score.room(game.room);Score.sound('lift');
    $('#notes').classList.remove('unread');
    cut(()=>{
      setMode('walk');
      room(game.room);
      welcome.textContent=previous?'Welcome back, '+(hero==='julian'?'Julian':'Vivian'):innerWidth/innerHeight<1.5?'Tap to walk · Swipe to look around':'Click to walk  ·  Select a guest or a diamond';
      welcome.hidden=false;
      clearTimeout(hintTimer);hintTimer=setTimeout(()=>welcome.hidden=true,5100);
    },game.room);
  }
  function returnTitle(){
    save();dismiss();Score.stop();
    cut(()=>{game=null;intro();setMode('title');});
  }
  function room(id,side=0) {
    const info=rooms[id];
    game.room=id;
    if(!game.visited.includes(id))game.visited.push(id);
    player.x=side===1?182:side===-1?W-182:info.start;
    player.y=Math.min(817,info.floor+113);
    player.away=player.toward=false;
    player.facing=side|| (id==='bar' ? -1:1);
    $('#roomName').textContent=info.title;
    $('#left span').textContent=rooms[adjacent(id,-1)].title;
    $('#right span').textContent=rooms[adjacent(id,1)].title;
    spots.replaceChildren();
    for (const obj of info.spots) {
      const b=document.createElement('button');
      b.className='spot'+(obj.person?' person':'');
      b.dataset.id=obj.id;
      b.setAttribute('aria-label',obj.name);
      Object.assign(b.style,{left:(obj.x-obj.w/2)/W*100+'%',top:obj.y/H*100+'%',
        width:obj.w/W*100+'%',height:obj.h/H*100+'%'});
      b.innerHTML=`<i></i><span class="label">${obj.name}</span>`;
      b.onclick=e=>{if(!e.detail||performance.now()>suppress)approach(obj);};
      b.onfocus=()=>{if(b.matches(':focus-visible')) {pan=obj.x;camera(1);}};
      spots.append(b);
    }
    nearby=null;pan=null;
    if(!side && id==='lounge' && viewport<920) {
      player.x=988;
      pan=1091;
    }
    act.hidden=true;
    welcome.hidden=true;
    Score.room(id);
    layout(true);
    save();
  }
  function travel(id,side=0) {
    if(movingScene)return;
    dismiss();
    if(id===game.room)return;
    Score.sound('lift');
    cut(()=>{setMode('walk');room(id,side);},id);
  }
  function layout(snap=false) {
    const wide=innerWidth/innerHeight;
    const seated=mode==='booth'||mode==='finale';
    scale=Math.min(Math.max(innerHeight/H,innerWidth/W),innerHeight/H*1.065);
    if(!seated && wide<1)scale=innerHeight/H;
    viewport=innerWidth/scale;
    const sh=scale*H;
    scene.style.width=scale*W+'px';scene.style.height=sh+'px';
    scene.style.top=(innerHeight-sh)/2+'px';
    offset=Math.max(0,(innerWidth-W*scale)/2);
    if(seated)pan=mode==='booth'?1120:809;
    camera(snap?1:.2);
  }
  function camera(factor) {
    const end=clamp((pan??player.x)-viewport/2,0,Math.max(0,W-viewport));
    scroll+=(end-scroll)*factor;
    if(Math.abs(end-scroll)<.07)scroll=end;
    scene.style.transform=`translate3d(${offset-scroll*scale}px,0,0)`;
  }
  function point(e) {
    const r=scene.getBoundingClientRect();
    return {x:clamp((e.clientX-r.x)/scale,50,W-50),y:clamp((e.clientY-r.y)/scale,0,H)};
  }
  function approach(obj) {
    if(mode!=='walk'||movingScene||overlay)return;
    resetKeys();
    welcome.hidden=true;pan=null;
    target={x:obj.walk,y:obj.foot,obj};
    $(`.spot[data-id="${obj.id}"]`).classList.add('target');
  }
  function walkTo(x,y) {
    resetKeys();welcome.hidden=true;pan=null;
    target={x,y:clamp(y,Rooms.bounds(game.room,x),876)};
  }
  scene.addEventListener('pointerdown',e=>{
    if(mode!=='walk'||overlay||e.button||movingScene)return;
    drag={x:e.clientX,y:e.clientY,scroll,moved:false,spot:e.target.closest('.spot')};
  });
  scene.addEventListener('pointermove',e=>{
    if(!drag || !e.buttons || viewport>=W)return;
    const dx=e.clientX-drag.x;
    if(Math.abs(dx)>7) {
      if(!drag.moved)scene.setPointerCapture(e.pointerId);
      drag.moved=true;
      pan=clamp(drag.scroll-dx/scale+viewport/2,viewport/2,W-viewport/2);
      camera(1);
    }
  });
  scene.addEventListener('pointerup',e=>{
    if(!drag)return;
    if(drag.moved)suppress=performance.now()+180;
    else if(!drag.spot){
      const {x,y}=point(e);
      if(game.room==='lounge'&&y<650&&x<148)travel('blue',-1);
      else if(game.room==='lounge'&&y<650&&x>1520)travel('bar',1);
      else if(y<588 && ['lounge','lookout','salon','bar'].includes(game.room)
        && (game.room!=='bar'||x>1180) && (game.room!=='salon'||x>534&&x<1063))
        approach(rooms[game.room].spots.find(o=>o.id===(game.room==='lookout'?'scope':'window')));
      else walkTo(x,y);
    }
    drag=null;
  });
  scene.addEventListener('pointercancel',()=>drag=null);
  function closest(){
    let best=Infinity, choice=null;
    for(const o of rooms[game.room].spots){
      const d=Math.hypot(o.x-player.x,(o.foot-player.y)*1.06);
      if(d<best && d<(o.person?223:192)){best=d;choice=o;}
    }
    const side=player.x<123?-1:player.x>W-123?1:0;
    if(side)return {name:rooms[adjacent(game.room,side)].title,side};
    return choice;
  }
  function showAction(){
    const next=(!target && welcome.hidden && (pan===null||Math.abs(pan-player.x)<120))?closest():null;
    if((next?.name!==nearby?.name)||act.hidden===Boolean(next)) {
      act.hidden=!next;
      if(next)act.innerHTML='<kbd>E</kbd>'+(next.person?'Talk to ':'')+next.name;
    }
    nearby=next;
  }
  function interaction() {
    if(!nearby&&!target&&pan===null)nearby=closest();
    if(nearby?.side)return travel(adjacent(game.room,nearby.side),nearby.side);
    if(nearby)return approach(nearby);
    if(!target)reveal();
  }
  function update(dt) {
    const down=(a,b)=>Number(held.has(a)||held.has(b));
    let dx=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
    let dy=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
    const speed=held.has('ShiftLeft')||held.has('ShiftRight')?545:356;
    if (dx||dy) {welcome.hidden=true;target=null;pan=null;}
    if (target) {dx=target.x-player.x;dy=(target.y-player.y)*1.75;}
    const len=Math.hypot(dx,dy);
    const step=target?Math.min(len,speed*dt):speed*dt;
    if(len>.01) {
      const oldX=player.x, oldY=player.y;
      player.x=clamp(player.x+step*dx/len,45,W-45);
      player.y=clamp(player.y+step*dy/len/1.75,Rooms.bounds(game.room,player.x),876);
      if(Math.abs(dx)>.01)player.facing=Math.sign(dx);
      player.away=dy<0&&Math.abs(dy)>Math.abs(dx)*1.33;
      player.toward=dy>0&&Math.abs(dy)>Math.abs(dx)*1.33;
      if(!target&&((dx<0&&player.x===45)||(dx>0&&player.x===W-45))) {
        return travel(adjacent(game.room,dx),dx);
      }
      const stride=rooms[game.room].height*.36;
      const phase=Math.floor(player.distance/stride);
      player.distance+=Math.hypot(player.x-oldX,(player.y-oldY)*1.75);
      if(phase!==Math.floor(player.distance/stride))Score.sound('step');
      player.moving=player.x!==oldX || player.y!==oldY;
    } else player.moving=false;
    if(target&&len<=step+.1) {
      const obj=target.obj;
      resetKeys();
      if(obj){
        player.facing=obj.x<player.x?-1:1;
        player.toward=false;
        player.away=['scope','window','piano'].includes(obj.id);
        route(obj.id);
      }
    }
    camera(1-Math.exp(-dt*8));
    showAction();
  }

  function dismiss() {
    if(!overlay)return;
    const paused=overlay==='pause'||overlay==='confirm';
    panel.hidden=shade.hidden=true;
    panel.className='';
    panel.replaceChildren();
    overlay='';shortcut=null;
    hall.inert=title.inert=false;
    Score.duck(false);
    if(paused)Score.pause(false);
    if(lastFocus?.isConnected&&lastFocus.matches('button'))lastFocus.focus({preventScroll:true});
    lastFocus=null;
  }
  function modal(id,cls,label,markup,actions={}) {
    if(!overlay)lastFocus=document.activeElement;
    resetKeys();
    overlay=id;
    welcome.hidden=act.hidden=true;
    hall.inert=title.inert=true;
    shade.hidden=panel.hidden=false;
    panel.className='';
    panel.setAttribute('aria-label',label);
    panel.innerHTML=`<div class="box ${cls}"><button class="circle x" aria-label="Close" data-do="back">${icon('close')}</button>${markup}</div>`;
    panel.scrollTop=0;
    const options=[];
    for(const b of panel.querySelectorAll('[data-do]')) {
      const key=b.dataset.do;
      b.onclick=()=>{
        Score.sound('press');
        if(actions[key])actions[key]();
        else if(key==='back')dismiss();
        else route(key);
      };
      if(b.matches('.row,.entry,.gold'))options.push(b);
    }
    shortcut=key=>options[Number(key)-1]?.click();
    (options[0]||panel.querySelector('.x')).focus({preventScroll:true});
    Score.duck(id==='dialogue');
    if(id==='pause'||id==='confirm')Score.pause(true);
    fitPortrait();
  }
  function fitPortrait(){
    const el=panel.querySelector('.portrait');
    if(!el)return;
    const w=el.clientWidth,h=el.clientHeight;
    const size=Math.max(w,h)*1.015;
    const [col,row]=el.dataset.pos.split(',').map(Number);
    const x=size*col+(size-w)*.5,y=size*row+(size-h)*.36;
    el.style.backgroundSize=`${size*2}px ${size*2}px`;
    el.style.backgroundPosition=`${-x}px ${-y}px`;
  }
  function row(label,key,symbol='go') {
    return `<button class="row" data-do="${key}"><span>${label}</span>${icon(symbol)}</button>`;
  }
  function help(parent) {
    modal('help','help','How to play',`
      <small>The Meridian · Floor 86</small><h2>How to play</h2>
      <p>Click or tap the floor to walk. On a narrow screen, swipe sideways to see more of the room. Select a guest or a glowing diamond to approach and interact.</p>
      <p>Use the room name to travel, the eye to find things nearby and the notebook to follow Celeste’s story. Each character has a separate save.</p>
      <p><kbd>W A S D</kbd> or the arrows to move. Hold <kbd>Shift</kbd> to walk faster. <kbd>E</kbd> interacts. Use <kbd>1</kbd>–<kbd>5</kbd> to choose a reply.</p>
      <p><kbd>M</kbd> Rooms &nbsp; <kbd>J</kbd> Notebook &nbsp; <kbd>H</kbd> Look around &nbsp; <kbd>V</kbd> Sound &nbsp; <kbd>Esc</kbd> Back or pause</p>
      <button class="gold" data-do="back">Return</button>`,{back:parent==='pause'?pause:dismiss});
  }
  function pause(){
    modal('pause','pause','Paused',`<small>Floor 86 · ${game.hero==='julian'?'Julian':'Vivian'}</small><h2>Intermission</h2>
      <div class="rows">
      ${row('Resume','back')}${row('How to play','help','question')}${row('Choose a tune','set','music')}
      ${row('Change character','title','return')}${row('Restart this night','reset','return')}</div>
      <label class="volume">Music<input type="range" min="0" max="100" data-volume="music" value="${Score.settings.music*100}"></label>
      <label class="volume">Effects<input type="range" min="0" max="100" data-volume="fx" value="${Score.settings.fx*100}"></label>
      <div class="pauseTools"><button class="plain sound">${icon('sound')}<span>Sound on</span></button>
      <button class="plain full">${icon('expand')}Full screen</button></div>`,{
      help:()=>help('pause'),title:returnTitle,reset:confirmReset,
      set:()=>{dismiss();route('set');}
    });
    fullState();settings();
    panel.querySelector('.sound').onclick=toggleSound;
    panel.querySelector('.full').onclick=toggleFull;
    for(const el of panel.querySelectorAll('input'))el.oninput=()=>{
      Score.set({[el.dataset.volume]:Number(el.value)/100});
      write('options',Score.settings);
    };
  }
  function confirmReset(){
    const name=game.hero==='julian'?'Julian':'Vivian';
    modal('confirm','help','Restart night',`<h2>Restart the night?</h2><p>This clears ${name}’s discoveries, choices and tokens. The other character’s story stays where you left it.</p>
      <div class="rows">${row('Keep playing','back')}${row('Start over as '+name,'reset')}</div>`,{
      reset:()=>{dismiss();start(game.hero,true);}
    });
  }
  function directory(){
    modal('rooms','directory','Explore rooms',`
      <small>The Meridian · Floor 86</small><h2>The penthouse</h2>
      ${order.map(key=>`<button class="entry" data-do="room:${key}">
        <img alt="" src="${mediaURL('art/'+key+'.webp')}"><span>${rooms[key].title}<small>${rooms[key].detail}</small></span>
        ${game.room===key?'<strong>Here</strong>':icon('go')}</button>`).join('')}`);
  }
  function journal(){
    $('#notes').classList.remove('unread');
    const f=game.flags, player=game.hero==='julian'?'Julian Vale':'Vivian Ward';
    const tasks=Story.tasks(game), next=tasks.find(a=>!a[1]);
    const list=items=>items.map(([label,done])=>`<div class="line ${done?'done':''}"><i>${done?'◆':'◇'}</i><span>${label}</span></div>`).join('');
    modal('journal','journal','Notebook',`
      <small>${player} · ${game.met.length} of 8 met</small><h2>Notebook</h2>
      <h3>The midnight broadcast</h3>
      ${list(tasks.slice(0,5))}
      ${tasks.length>5?'<h3>The missing photograph</h3>'+list(tasks.slice(5)):''}
      <p class="soft">${game.visited.length} of 5 rooms visited &nbsp; · &nbsp; ${game.tokens} brass tokens${f.drink?' &nbsp; · &nbsp; '+f.drink:''}</p>
      <div class="rows">${next?row('Go to '+rooms[next[2]].title,'room:'+next[2],'map'):row('Visit the moonlit booth','booth')}
      ${row('Guest book','cast','book')}</div>
      <p class="soft">${canSave?'Progress saves automatically on this browser.':'Storage is off. Progress lasts until you close this page.'}</p>`,{cast:guestBook});
  }
  function guestBook() {
    const menus={};
    const entries=Story.cast.map(id=>{
      const [who,role,sheet,col,r]=Story.people[id];
      const where=order.find(k=>rooms[k].spots.some(o=>o.id===id));
      menus[id]=()=>travel(where);
      return `<button class="personEntry" data-do="${id}"><i style="background-image:url('${mediaURL('art/'+sheet+'.webp')}');background-position:${col*100}% ${r*100}%"></i>
        <span>${who}<small>${role}<br>${rooms[where].title}</small></span></button>`;
    });
    modal('cast','directory','Guest book',`<small>The Meridian · 1938</small><h2>Guest book</h2>
      <div class="cast">${entries.join('')}</div><button class="plain" data-do="journal">${icon('return')}Notebook</button>`,{...menus,journal});
  }
  function reveal() {
    if(viewport<W*.96 || matchMedia('(pointer:coarse)').matches){
      const actions={};
      const items=rooms[game.room].spots.map(obj=>{
        actions[obj.id]=()=>{dismiss();approach(obj);};
        return row(obj.name,obj.id);
      });
      modal('near','directory','Look around',`<small>Look around</small><h2>${rooms[game.room].title}</h2>
        <div class="rows">${items.join('')}</div>`,actions);
    } else {
      const showing=spots.classList.toggle('all');
      $('#reveal').setAttribute('aria-pressed',String(showing));
      welcome.hidden=true;
    }
  }
  function talk(id) {
    const node=Story.scene(id,game);
    if(!node)return dismiss();
    const [who,role,sheet,col,r]=Story.people[node.who];
    if(Story.cast.includes(node.who)&&!game.met.includes(node.who)){
      game.met.push(node.who);$('#notes').classList.add('unread');save();
    }
    const choices={};
    const replies=node.choices.map(([label,to,change],i)=>{
      choices['d'+i]=()=>{
        flag(change);
        if(change?.drink||change?.toast)Score.sound('glass');
        if(change?.photo||change?.plate)Score.sound('shutter');
        route(to);
      };
      return row(label,'d'+i,to==='exit'?'return':'go');
    });
    modal('dialogue','dialogue',who,`
      <div class="portrait" data-pos="${col},${r}" style="background-image:url('${mediaURL('art/'+sheet+'.webp')}')"></div>
      <div class="lines"><small>${role}</small><h2>${who}</h2>
        <p>${node.line}</p><div class="rows">${replies.join('')}</div></div>`,choices);
  }
  function setList() {
    return Object.keys(Score.songs).filter(id=>id!=='june'||game.flags.ending);
  }
  function songs() {
    const style={velvet:'Tenor ballad',blue:'Piano waltz',last:'Swing',june:'Piano &amp; tenor'};
    modal('songs','help','Set list',`<small>Leon King &amp; May Lin</small><h2>Tonight’s set</h2>
      <p>Choose a tune for the band. It will follow you through the penthouse.</p>
      <div class="rows">${setList().map(id=>
        row(Score.songs[id]+' <em> · '+style[id]+'</em>','song:'+id,id===Score.track?'music':'go')).join('')}</div>`);
  }
  function onLandmark(id) {
    if(!game.seen.includes(id)){game.seen.push(id);save();}
    if(id==='tower'&&!game.flags.signal) {
      flag({signal:true});Score.sound('find');
      notify('Two blue flashes · Telephone in Salon Rouge',3900);
    }
  }
  function outside(id) {
    dismiss();
    cut(()=>{
      setMode('view');
      view.classList.toggle('scope',id==='scope');
      city.open(id==='scope');
      if(id==='street')city.key('3');
    },'vista');
  }
  function leaveView() {
    cut(()=>{
      city.close();pan=null;setMode('walk');
      player.away=true;
      player.toward=false;
    });
  }
  function leaveTable() {
    if(mode==='roulette')Roulette.close();
    if(mode==='piano')Piano.close();
    setMode('walk');
    save();
  }
  function playTable(id) {
    dismiss();setMode(id);
    hall.inert=true;
    if(id==='roulette')Roulette.open(table,{tokens:game.tokens,sound:Score.sound,onClose:leaveTable,
      onResult:({tokens,win})=>{game.tokens=tokens;game.spins++;game.wins+=Number(win);save();}});
    else Piano.open(table,{solved:!!game.flags.phrase,onClose:leaveTable,volume:Score.settings.enabled?Score.settings.fx:0,
      onSolved:()=>flag({phrase:true})});
  }
  function leaveSeat(){
    dismiss();
    cut(()=>{
      pan=null;setMode('walk');player.away=false;
      $('#seatTools')?.remove();
    });
  }
  function settle(finale) {
    dismiss();
    if(finale){Score.play(game.flags.ending==='secret'?'june':'last',true);save();}
    cut(()=>{
      setMode(finale?'finale':'booth');
      const hud=document.createElement('div');
      hud.id='seatTools';
      const message=game.flags.ending==='dedication'?'“For my sister, June Bell.” Across the river the little blue light stays on until the last chord.':'Five notes cross the river. Through the open wire you hear a pencil tapping perfect time.';
      hud.innerHTML=`<div class="top"><button class="plain back">${icon('return')}Return</button>
        <button class="circle sound" aria-label="Sound">${icon('sound')}</button></div>
        ${finale?`<div class="epilogue"><small>The midnight broadcast</small><p>${message}</p></div>`:''}
        <button class="plain switchSong">${icon('music')}<span>${Score.songs[Score.track]}</span>${icon('go')}</button>`;
      $('#game').appendChild(hud);
      hud.querySelector('.back').onclick=leaveSeat;
      hud.querySelector('.sound').onclick=toggleSound;
      hud.querySelector('.switchSong').onclick=()=>{
        const list=setList();
        Score.play(list[(list.indexOf(Score.track)+1)%list.length]);
        hud.querySelector('.switchSong span').textContent=Score.songs[Score.track];save();
      };
      settings();
    },finale?'finale':'booth');
  }
  function route(id) {
    if(id==='exit')return dismiss();
    if(id.startsWith('room:'))return travel(id.slice(5));
    if(id.startsWith('song:')){
      dismiss();Score.play(id.slice(5),true);
      notify('Now playing · '+Score.songs[Score.track]);save();return;
    }
    if(id==='encore'||id==='booth')return settle(id==='encore');
    if(id==='set')return songs();
    if(id==='piano'||id==='roulette')return playTable(id);
    if(['street','scope','window'].includes(id))return outside(id);
    if(id==='phone')Score.sound('phone');
    talk(id);
  }

  function escape() {
    if(movingScene)return;
    if(overlay) {
      if(overlay==='help'&&mode==='walk')return pause();
      return dismiss();
    }
    if(mode==='walk')return pause();
    if(mode==='piano'||mode==='roulette')return leaveTable();
    if(mode==='view')return leaveView();
    if(mode==='booth'||mode==='finale')return leaveSeat();
  }
  function pressed(e) {
    if(e.altKey||e.metaKey||e.ctrlKey||movingScene)return;
    const key=e.key.toLowerCase(), button=document.activeElement?.matches('button');
    if(key==='escape') {e.preventDefault();if(!e.repeat)escape();return;}
    if(mode==='piano'||mode==='roulette')return;
    if(overlay) {
      if(!e.repeat && /^[1-9]$/.test(key) && !e.target.matches('input'))shortcut?.(key);
      if((key==='j'&&overlay==='journal')||(key==='m'&&overlay==='rooms')||(key==='h'&&overlay==='near'))dismiss();
      return;
    }
    if(key==='v'&&!e.repeat)toggleSound();
    if(key==='f'&&!e.repeat)toggleFull();
    if(mode==='title'){
      if(['arrowleft','arrowright','1','2'].includes(key)){
        const hero=['1','arrowleft'].includes(key)?'julian':'vivian';
        $('[data-hero='+hero+']').focus();
        if(key==='1'||key==='2')start(hero);
      }
      return;
    }
    if(mode==='view'){city.key(e.key);return;}
    if(mode!=='walk')return;
    if(['KeyA','KeyW','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight'].includes(e.code)) {
      e.preventDefault();held.add(e.code);
      if(button)document.activeElement.blur();
      for(const el of $$('.spot.target'))el.classList.remove('target');
      return;
    }
    if(e.repeat)return;
    if(key==='m')directory();
    else if(key==='j')journal();
    else if(key==='h')reveal();
    else if(key==='e'||(!button&&(key==='enter'||key===' '))){e.preventDefault();interaction();}
    else if(key==='['||key===']'){
      const dir=key==='['?-1:1;travel(adjacent(game.room,dir),dir);
    }
  }
  window.addEventListener('keydown',pressed);
  window.addEventListener('keyup',e=>held.delete(e.code));
  window.addEventListener('blur',resetKeys);
  window.addEventListener('resize',()=>{layout(true);fitPortrait();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)resetKeys();});
  document.addEventListener('fullscreenchange',fullState);
  document.addEventListener('pointerdown',()=>{if(game)Score.unlock();});
  for(const b of $$('[data-hero]'))b.onclick=()=>start(b.dataset.hero);
  for(const b of $$('.sound'))b.onclick=toggleSound;
  $('.full').onclick=toggleFull;
  $('#introHelp').onclick=()=>help('title');
  $('#location').onclick=directory;
  $('#notes').onclick=journal;
  $('#pauseGame').onclick=pause;
  $('#left').onclick=()=>travel(adjacent(game.room,-1),-1);
  $('#right').onclick=()=>travel(adjacent(game.room,1),1);
  $('#reveal').onclick=reveal;
  $('#leaveView').onclick=leaveView;
  act.onclick=interaction;
  panel.addEventListener('click',e=>{if(e.target===panel)escape();});
  const prefs=read('options');
  if(prefs && typeof prefs.enabled==='boolean' && prefs.fx>=0 && prefs.fx<=1 && prefs.music>=0 && prefs.music<=1)Score.set(prefs);
  intro();settings();fullState();
  if(window.requestIdleCallback)requestIdleCallback(Rooms.warm,{timeout:1000});
  else setTimeout(Rooms.warm,240);

  let previous=performance.now();
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden)return;
    const dt=Math.min(.065,(now-previous)/1000);
    if(dt<(mode==='title'?1/26:1/64))return;
    previous=now;
    if(overlay==='pause'||overlay==='confirm'||mode==='piano'||mode==='roulette')return;
    if(overlay&&mode!=='title')return;
    clock+=dt;
    const t=reduce.matches?0:clock;
    if(mode==='title') {
      const image=$('#cover img');
      const width=Math.min(innerWidth,1800),height=Math.round(innerHeight*width/innerWidth);
      Rooms.cover(spark,t,image.naturalHeight>image.naturalWidth,width,height);
    } else if(mode==='walk'){
      if(!movingScene)update(dt);
      Rooms.draw(c,game.room,player,t,target);
    } else if(mode==='view')city.draw(clock,dt);
    else Rooms.seated(c,mode,t);
  }
  requestAnimationFrame(frame);
})();
