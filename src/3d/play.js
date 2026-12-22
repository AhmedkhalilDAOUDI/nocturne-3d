(() => {
  'use strict';
  // The playable night: camera, movement, guests, menus and saves over the WebGL stage.
  const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q));
  const {add,sub,mul,dot,cross,unit,clamp,mix,lerp,delta}=Vec, {PI,sin,cos,abs,hypot,exp,min,max,atan2}=Math;
  const {rooms,order}=House;
  const hall=$('#hall'), title=$('#title'), spots=$('#spots'), panel=$('#panel'), shade=$('#shade');
  const table=$('#table'), view=$('#view'), act=$('#action'), welcome=$('#welcome'), fade=$('#transition'), canvas=$('#stage');
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const icon=(name,type='icon')=>`<svg aria-hidden="true" class="${type}"><use href="#${name}"/></svg>`;
  const keyRoot='nocturne.1.', heroName={julian:'Julian',vivian:'Vivian'};
  const held=new Set(), pictures={};
  let stage, people, hero, game, mode='loading', overlay='', canSave=true;
  let clock=0, busy=false, nearby=null, target=null, route=[], talking=null, lastSpot=null;
  let hintTimer, toastTimer, lastFocus, shortcut=null, saveTimer=0, trainWas=0;
  const items=[], outside=[], held3d={};
  let traffic, trafficMesh, wheelItem, ballItem, floorItem;

  // --- saves, shared with the illustrated edition
  function read(key) {
    try{return JSON.parse(localStorage.getItem(keyRoot+key));}
    catch{canSave=false;return null;}
  }
  function write(key,value) {
    try{localStorage.setItem(keyRoot+key,JSON.stringify(value));}
    catch{canSave=false;}
  }
  function saved(id) {
    const s=read(id);
    if(!s||s.hero!==id||!order.includes(s.room)||!s.flags||!Array.isArray(s.met)||!Array.isArray(s.seen)||!Array.isArray(s.visited))return;
    return s;
  }
  function save() {
    if(!game)return;
    game.track=Score.track;
    if(mode==='walk')game.at=[hero.pos[0],hero.pos[2],hero.yaw].map(n=>+n.toFixed(2));
    write(game.hero,game);
  }
  function flag(values) {
    if(!values||!Object.entries(values).some(([k,v])=>game.flags[k]!==v))return;
    Object.assign(game.flags,values);$('#notes').classList.add('unread');save();
  }
  function notify(message,ms=2750) {
    clearTimeout(toastTimer);
    const toast=$('#toast');toast.textContent=message;toast.hidden=false;
    toastTimer=setTimeout(()=>toast.hidden=true,ms);
  }
  function settings() {
    const {enabled}=Score.settings;
    for(const b of $$('.sound')) {
      b.querySelector('use').setAttribute('href',enabled?'#sound':'#mute');
      b.setAttribute('aria-label',enabled?'Mute sound':'Turn on sound');b.setAttribute('aria-pressed',String(enabled));
      if(b.querySelector('span'))b.querySelector('span').textContent=enabled?'Sound on':'Sound off';
    }
  }
  function toggleSound(){Score.set({enabled:!Score.settings.enabled});Score.sound('glass');write('options',Score.settings);settings();}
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

  // --- camera
  const cam={eye:[0,1.7,2],at:[0,1.5,0],fov:50,goal:null,yaw:0,pitch:.09,dist:3.3,reach:3.3,quiet:9,lens:null};
  const aspect=()=>innerWidth/innerHeight, wideFov=f=>aspect()<1?min(78,f*(1+.42*(1-aspect()))):f;
  // Place a subject at a chosen point of the frame (-1..1), looking along `dir` from `dist` metres away.
  function compose(subject,dir,dist,fov,sx=0,sy=0) {
    const f=unit(dir), right=unit(cross(f,[0,1,0])), up=cross(right,f), t=Math.tan(fov*PI/360);
    const eye=sub(sub(sub(subject,mul(f,dist)),mul(right,sx*t*aspect()*dist)),mul(up,sy*t*dist));
    return {eye,at:add(eye,f),fov};
  }
  function shoot(goal,snap=false) {
    cam.goal=goal;
    if(snap){cam.eye=goal.eye;cam.at=goal.at;cam.fov=goal.fov;}
  }
  const sees=(a,b)=>{ // walls and palms between two points
    const n=Math.ceil(hypot(b[0]-a[0],b[2]-a[2])/.12);
    for(let i=0;i<=n;i++){const x=mix(a[0],b[0],i/n),z=mix(a[2],b[2],i/n);if(!House.open(x,z,.12)||House.palms.some(p=>hypot(p[0]-x,p[1]-z)<.7))return false;}
    return true;
  };
  function follow(dt,snap=false) {
    const p=hero.pos, focus=[p[0],1.40+(hero.height-1.72)*.6,p[2]];
    // Near the glass the camera drops a little so the skyline opens above the ledge.
    const edge=rooms[game.room]?.box[1]===-9?Actors.smooth(-5.5,-8,p[2])*Actors.smooth(.2,.9,cos(cam.yaw-PI)):0;
    const pitch=cam.pitch-.07*edge, d=[-sin(cam.yaw)*cos(pitch),sin(pitch),-cos(cam.yaw)*cos(pitch)];
    let reach=cam.dist*(aspect()<.8?1.12:1);
    for(let s=.35;s<reach;s+=.08) {
      const x=focus[0]+d[0]*s,z=focus[2]+d[2]*s;
      if(!House.open(x,z,.16)||House.palms.some(q=>hypot(q[0]-x,q[1]-z)<.62)){reach=max(.4,s-.1);break;}
    }
    cam.reach=snap||reach<cam.reach?reach:cam.reach+(reach-cam.reach)*(1-exp(-dt*3));
    const eye=add(focus,mul(d,cam.reach));eye[1]=clamp(eye[1],.35,5.6);
    return {eye,at:add(focus,[0,.12+.10*edge,0]),fov:wideFov(52)};
  }
  function moveCamera(dt) {
    let goal=cam.goal;
    if(mode==='walk'&&!talking) {
      goal=follow(dt);
      const k=cam.blend=min(1,(cam.blend??1)+dt*1.7), e=k*k*(3-2*k);
      if(k<1){cam.eye=lerp(cam.eye,goal.eye,e);cam.at=lerp(cam.at,goal.at,e);cam.fov=mix(cam.fov,goal.fov,e);}
      else {const q=1-exp(-dt*16);cam.eye=lerp(cam.eye,goal.eye,q);cam.at=lerp(cam.at,goal.at,q);cam.fov=mix(cam.fov,goal.fov,q);}
    } else if(goal) {
      const q=reduce.matches?1:1-exp(-dt*(goal.rate||4.2));
      cam.eye=lerp(cam.eye,goal.eye,q);cam.at=lerp(cam.at,goal.at,q);cam.fov=mix(cam.fov,goal.fov,q);
    }
    cam.lens=Lens.view(cam.eye,cam.at,cam.fov,aspect());
    const near=hypot(...sub(cam.eye,add(hero.pos,[0,1.4,0])));
    hero.item.opacity=mode==='walk'?Actors.smooth(.45,.95,near):1;
  }

  // --- modes
  function resetKeys(){held.clear();target=null;route=[];}
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function cut(change) {
    if(busy)return;
    busy=true;resetKeys();fade.classList.add('down');
    if(!reduce.matches)await wait(200);
    change();
    render(0);
    fade.classList.remove('down');busy=false;
  }
  function setMode(next) {
    mode=next;hall.inert=false;
    hall.hidden=mode!=='walk';title.hidden=mode!=='title';view.hidden=mode!=='view';
    table.hidden=!['roulette','piano'].includes(mode);
    if(mode!=='walk')welcome.hidden=act.hidden=true;
    spots.replaceChildren();spots.room=null;
    Score.room(mode==='walk'?game.room:mode);
    resetKeys();document.activeElement?.blur();
  }
  function settlePeople() { // everyone back to their place in the room
    for(const id of Story.cast) {
      const a=people[id],[x,z,yaw,y=0]=House.people[id];
      a.pos=[x,y,z];a.yaw=a.home=yaw;a.stage=id;a.talk=0;a.gesture=null;a.look=null;a.item.hidden=false;
      if(held3d[id])held3d[id].hidden=false;
    }
    for(const id of ['julian','vivian']){const a=people[id];a.item.hidden=a!==hero;a.stage='idle';a.speed=0;a.talk=0;a.look=null;a.settled=false;}
  }
  function intro() {
    for(const button of $$('[data-hero]')) {
      const id=button.dataset.hero;
      button.querySelector('small').textContent=saved(id)?'Continue night':id==='julian'?'Radio engineer':'Night columnist';
    }
  }
  function showTitle() {
    hero=people.julian;settlePeople();
    for(const id of Story.cast){people[id].item.hidden=true;if(held3d[id])held3d[id].hidden=true;}
    for(const id of ['julian','vivian'])people[id].item.hidden=false;
    setMode('title');intro();frameTitle();
  }
  function frameTitle() {
    // Both leads stand at the glass with the moon between them.
    const wide=aspect(), tall=wide<1, f=unit([.165,.115,-1]), right=unit(cross(f,[0,1,0]));
    const eye=[2.05,1.46,-4.0], apart=tall?.36:min(.98,.46*wide), away=tall?2.15:1.72;
    const put=(id,k,yaw)=>{const a=people[id],p=add(add(eye,mul(f,away)),mul(right,k*apart));a.pos=[p[0],0,p[2]];a.yaw=yaw;a.look=add(eye,[k*-.3,.05,0]);};
    put('julian',-1,.62);put('vivian',1,-.80);
    shoot({eye,at:add(eye,f),fov:tall?52:40},true);
  }
  function start(id,reset=false) {
    if(busy)return;
    const previous=reset?null:saved(id);
    cut(()=>{
      game=previous||Story.fresh(id);hero=people[id];settlePeople();
      Score.start();Score.play(game.track,true);Score.sound('lift');
      $('#notes').classList.remove('unread');
      setMode('walk');
      enter(game.room,Array.isArray(game.at)&&game.at.length===3&&House.free(game.at[0],game.at[1])?game.at:null);
      welcome.textContent=previous?'Welcome back, '+heroName[id]:matchMedia('(pointer:coarse)').matches?'Tap to walk · Drag to look around':'WASD to walk · Drag to look · E to talk';
      welcome.hidden=false;clearTimeout(hintTimer);hintTimer=setTimeout(()=>welcome.hidden=true,6000);
    });
  }
  function returnTitle(){save();dismiss();Score.stop();cut(()=>{game=null;showTitle();});}
  function enter(id,at=null) {
    const [x,z,yaw]=at||rooms[id].start;
    hero.pos=[x,0,z];hero.yaw=yaw;cam.yaw=yaw;cam.pitch=.09;cam.quiet=9;
    game.room=House.roomAt(x,z)||id;arrive();
    cam.blend=1;const g=follow(0,true);cam.eye=g.eye;cam.at=g.at;cam.fov=g.fov;
    save();
  }
  function arrive() {
    const id=House.roomAt(hero.pos[0],hero.pos[2]);
    $('#roomName').textContent=id?rooms[id].title:'Lift Lobby';
    if(!id)return;
    game.room=id;
    if(!game.visited.includes(id))game.visited.push(id);
    Score.room(id);
  }
  function travel(id) {
    if(busy)return;
    dismiss();
    if(id===House.roomAt(hero.pos[0],hero.pos[2]))return;
    Score.sound('lift');cut(()=>{setMode('walk');enter(id);});
  }

  // --- walking
  const markers=new Map();
  function approach(spot) {
    if(mode!=='walk'||busy||overlay)return;
    held.clear();welcome.hidden=true;
    const way=House.path([hero.pos[0],hero.pos[2]],spot.stand);
    if(!way)return;
    target=spot;route=way;
  }
  function closest() {
    let best=1e9,choice=null;
    const facing=[sin(hero.yaw),cos(hero.yaw)];
    for(const s of House.spots) {
      if(s.room!==House.roomAt(hero.pos[0],hero.pos[2]))continue;
      const a=hypot(s.stand[0]-hero.pos[0],s.stand[1]-hero.pos[2]), v=[s.at[0]-hero.pos[0],s.at[2]-hero.pos[2]], b=hypot(...v);
      if(a>1.25&&b>1.9)continue;
      const score=min(a,b*.8)-.55*(v[0]*facing[0]+v[1]*facing[1])/(b||1);
      if(score<best){best=score;choice=s;}
    }
    return choice;
  }
  function interact() {
    const spot=nearby||closest();
    if(!spot)return reveal();
    // Within reach already: turn and begin. Otherwise walk the last steps.
    if(hypot(spot.stand[0]-hero.pos[0],spot.stand[1]-hero.pos[2])<.5)begin(spot);else approach(spot);
  }
  function begin(spot) {
    resetKeys();lastSpot=spot;hero.speed=0;
    hero.yaw=atan2(spot.at[0]-hero.pos[0],spot.at[2]-hero.pos[2]);
    go(spot.id);
  }
  function walk(dt) {
    const down=(a,b)=>Number(held.has(a)||held.has(b));
    let sx=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'), sz=down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
    const fast=held.has('ShiftLeft')||held.has('ShiftRight');
    let dir=null, limit=1e9;
    if(sx||sz){
      welcome.hidden=true;target=null;route=[];
      const y=cam.yaw;dir=unit([sin(y)*sz-cos(y)*sx,0,cos(y)*sz+sin(y)*sx]);
    } else if(route.length) {
      const d=[route[0][0]-hero.pos[0],0,route[0][1]-hero.pos[2]], l=hypot(d[0],d[2]);
      if(l<(route.length>1?.18:.04)) {
        route.shift();
        if(!route.length&&target){const spot=target;target=null;begin(spot);return;}
      } else {dir=mul(d,1/l);limit=l/dt;}
    }
    const top=dir?(fast||target&&route.length>1?3.3:1.75):0;
    hero.speed+=(top-hero.speed)*(1-exp(-dt*(dir?9:13)));
    if(hero.speed<.05&&!dir)hero.speed=0;
    if(dir) {
      const want=atan2(dir[0],dir[2]);hero.face(want,dt,11);
      const pace=min(hero.speed,limit)*dt*(route.length?1:max(.25,cos(delta(hero.yaw,want))));
      let moved=0;
      for(const turn of [0,.5,-.5,1,-1,1.35,-1.35]) { // slide along whatever is in the way
        const a=want+turn,x=hero.pos[0]+sin(a)*pace*cos(turn),z=hero.pos[2]+cos(a)*pace*cos(turn);
        if(House.free(x,z)){moved=hypot(x-hero.pos[0],z-hero.pos[2]);hero.pos=[x,0,z];break;}
      }
      if(!moved)hero.speed*=.6;
      // The camera drifts in behind the walker unless it was just moved by hand.
      if(cam.quiet>1.2&&moved&&(sz>=0||route.length))cam.yaw+=clamp(delta(cam.yaw,hero.yaw),-1.6,1.6)*(1-exp(-dt*(route.length?1.5:abs(sx)?.85:.5)));
      const now=House.roomAt(hero.pos[0],hero.pos[2]);
      if(now!==walk.room){walk.room=now;arrive();}
      if((saveTimer+=dt)>3){saveTimer=0;save();}
    }
    const half=Math.floor(hero.phase*2);
    if(hero.speed>.4&&half!==walk.step)Score.sound('step');
    walk.step=half;
    if(hero.speed>.03&&!dir)hero.pos=((x,z)=>House.free(x,z)?[x,0,z]:hero.pos)(hero.pos[0]+sin(hero.yaw)*hero.speed*dt,hero.pos[2]+cos(hero.yaw)*hero.speed*dt);
    cam.quiet+=dt;
  }
  function prompts() {
    const here=House.roomAt(hero.pos[0],hero.pos[2]);
    if(spots.room!==here) {
      spots.room=here;spots.replaceChildren();markers.clear();
      for(const s of House.spots)if(s.room===here) {
        const b=document.createElement('button');
        b.className='spot'+(s.person?' person':'');b.dataset.id=s.id;b.setAttribute('aria-label',(s.person?'Talk to ':'')+s.name);
        b.innerHTML=`<i></i><span class="label">${s.name}</span>`;b.onclick=()=>approach(s);
        spots.append(b);markers.set(s,b);
      }
    }
    for(const [s,b] of markers) {
      const [u,v,d]=cam.lens.project(s.at), show=d>.4&&u>.02&&u<.98&&v>.09&&v<.93&&s!==nearby;
      b.style.visibility=show?'visible':'hidden';
      if(show)b.style.transform=`translate(${(u*innerWidth).toFixed(1)}px,${(v*innerHeight).toFixed(1)}px) scale(${clamp(1.25-d*.05,.72,1.1).toFixed(2)})`;
      b.classList.toggle('target',s===target);
    }
    const next=!target&&!busy?closest():null;
    if(next!==nearby||act.hidden===Boolean(next)) {
      nearby=next;act.hidden=!next;
      if(next){act.innerHTML='<kbd>E</kbd>'+(next.person?'Talk to ':'')+next.name;welcome.hidden=true;}
    }
  }

  // --- menus
  function dismiss() {
    if(!overlay)return;
    const paused=overlay==='pause'||overlay==='confirm';
    panel.hidden=shade.hidden=true;panel.className='';panel.replaceChildren();
    overlay='';shortcut=null;hall.inert=title.inert=false;
    if(talking){const a=people[talking];if(a){a.talk=0;a.gesture=null;}talking=null;if(mode==='walk')cam.blend=0;}
    if(hero)hero.talk=0;
    Score.duck(false);if(paused)Score.pause(false);
    if(lastFocus?.isConnected&&lastFocus.matches('button'))lastFocus.focus({preventScroll:true});
    lastFocus=null;
  }
  function modal(id,cls,label,markup,actions={}) {
    if(!overlay)lastFocus=document.activeElement;
    if(id!=='dialogue'&&talking)dismiss();
    resetKeys();if(hero)hero.speed=0;
    overlay=id;welcome.hidden=act.hidden=true;hall.inert=title.inert=true;
    panel.hidden=false;shade.hidden=id==='dialogue';panel.className=id==='dialogue'?'scene':'';
    panel.setAttribute('aria-label',label);
    panel.innerHTML=`<div class="box ${cls}"><button class="circle x" aria-label="Close" data-do="back">${icon('close')}</button>${markup}</div>`;
    panel.scrollTop=0;
    const options=[];
    for(const b of panel.querySelectorAll('[data-do]')) {
      const key=b.dataset.do;
      b.onclick=()=>{Score.sound('press');if(actions[key])actions[key]();else if(key==='back')dismiss();else go(key);};
      if(b.matches('.row,.entry,.gold'))options.push(b);
    }
    shortcut=key=>options[Number(key)-1]?.click();
    (options[0]||panel.querySelector('.x')).focus({preventScroll:true});
    Score.duck(id==='dialogue');if(id==='pause'||id==='confirm')Score.pause(true);
  }
  const row=(label,key,symbol='go')=>`<button class="row" data-do="${key}"><span>${label}</span>${icon(symbol)}</button>`;
  function help(parent) {
    modal('help','help','How to play',`
      <small>The Meridian · Floor 86</small><h2>How to play</h2>
      <p><kbd>W A S D</kbd> or the arrows walk. Hold <kbd>Shift</kbd> to hurry. Drag to look around and scroll to bring the camera closer. You can also click or tap the floor to walk there.</p>
      <p>Come up to a guest or a glowing diamond and press <kbd>E</kbd>, or select it from across the room. Use <kbd>1</kbd>–<kbd>5</kbd> to choose a reply.</p>
      <p>The rooms connect on foot. The room name at the top takes you straight to another one. The notebook follows Celeste’s story. Julian and Vivian have separate saves.</p>
      <p><kbd>M</kbd> Rooms &nbsp; <kbd>J</kbd> Notebook &nbsp; <kbd>H</kbd> Look around &nbsp; <kbd>V</kbd> Sound &nbsp; <kbd>Esc</kbd> Back or pause</p>
      <button class="gold" data-do="back">Return</button>`,{back:parent==='pause'?pause:dismiss});
  }
  function pause() {
    modal('pause','pause','Paused',`<small>Floor 86 · ${heroName[game.hero]}</small><h2>Intermission</h2>
      <div class="rows">${row('Resume','back')}${row('How to play','help','question')}${row('Choose a tune','set','music')}
      ${row('Change character','title','return')}${row('Restart this night','reset','return')}</div>
      <label class="volume">Music<input type="range" min="0" max="100" data-volume="music" value="${Score.settings.music*100}"></label>
      <label class="volume">Effects<input type="range" min="0" max="100" data-volume="fx" value="${Score.settings.fx*100}"></label>
      <div class="pauseTools"><button class="plain sound">${icon('sound')}<span>Sound on</span></button>
      <button class="plain full">${icon('expand')}Full screen</button></div>`,{
      help:()=>help('pause'),title:returnTitle,reset:confirmReset,set:()=>{dismiss();songs();}});
    fullState();settings();
    panel.querySelector('.sound').onclick=toggleSound;panel.querySelector('.full').onclick=toggleFull;
    for(const el of panel.querySelectorAll('input'))el.oninput=()=>{Score.set({[el.dataset.volume]:Number(el.value)/100});write('options',Score.settings);};
  }
  function confirmReset() {
    const name=heroName[game.hero];
    modal('confirm','help','Restart night',`<h2>Restart the night?</h2><p>This clears ${name}’s discoveries, choices and tokens. The other character’s story stays where you left it.</p>
      <div class="rows">${row('Keep playing','back')}${row('Start over as '+name,'reset')}</div>`,{reset:()=>{dismiss();start(game.hero,true);}});
  }
  function directory() {
    const here=House.roomAt(hero.pos[0],hero.pos[2]);
    modal('rooms','directory','Explore rooms',`<small>The Meridian · Floor 86</small><h2>The penthouse</h2>
      ${order.map(key=>`<button class="entry" data-do="room:${key}"><img alt="" src="${pictures[key]}"><span>${rooms[key].title}<small>${rooms[key].detail}</small></span>
        ${here===key?'<strong>Here</strong>':icon('go')}</button>`).join('')}`);
  }
  function journal() {
    $('#notes').classList.remove('unread');
    const f=game.flags, who=game.hero==='julian'?'Julian Vale':'Vivian Ward', tasks=Story.tasks(game), next=tasks.find(a=>!a[1]);
    const list=all=>all.map(([label,done])=>`<div class="line ${done?'done':''}"><i>${done?'◆':'◇'}</i><span>${label}</span></div>`).join('');
    modal('journal','journal','Notebook',`<small>${who} · ${game.met.length} of 8 met</small><h2>Notebook</h2>
      <h3>The midnight broadcast</h3>${list(tasks.slice(0,5))}
      ${tasks.length>5?'<h3>The missing photograph</h3>'+list(tasks.slice(5)):''}
      <p class="soft">${game.visited.length} of 5 rooms visited &nbsp; · &nbsp; ${game.tokens} brass tokens${f.drink?' &nbsp; · &nbsp; '+f.drink:''}</p>
      <div class="rows">${next?row('Go to '+rooms[next[2]].title,'room:'+next[2],'map'):row('Visit the moonlit booth','booth')}${row('Guest book','cast','book')}</div>
      <p class="soft">${canSave?'Progress saves automatically on this browser.':'Storage is off. Progress lasts until you close this page.'}</p>`,{cast:guestBook});
  }
  function guestBook() {
    const menus={};
    const entries=Story.cast.map(id=>{
      const [who,role]=Story.people[id], spot=House.spots.find(s=>s.id===id);
      menus[id]=()=>{const near=spot.room===House.roomAt(hero.pos[0],hero.pos[2]);dismiss();near?approach(spot):travel(spot.room);};
      return `<button class="personEntry" data-do="${id}"><img alt="" src="${pictures[id]}"><span>${who}<small>${role}<br>${rooms[spot.room].title}</small></span></button>`;
    });
    modal('cast','directory','Guest book',`<small>The Meridian · 1938</small><h2>Guest book</h2><div class="cast">${entries.join('')}</div>
      <button class="plain" data-do="journal">${icon('return')}Notebook</button>`,{...menus,journal});
  }
  function reveal() {
    const here=House.roomAt(hero.pos[0],hero.pos[2]), actions={};
    if(!here)return directory();
    const list=House.spots.filter(s=>s.room===here).map(s=>{actions[s.id]=()=>{dismiss();approach(s);};return row(s.name,s.id);});
    modal('near','directory','Look around',`<small>Look around</small><h2>${rooms[here].title}</h2><div class="rows">${list.join('')}</div>`,actions);
  }

  // --- conversations
  const props={drink:[-16.8,1.2,-1.35],phone:[15,.62,10.62],june:[15,.62,10.62],cat:[17.5,1.6,-7],photo:[17.5,1.35,-6.8],ice:[5.05,.95,-3.3],sofa:[-6.2,.8,-5.4]};
  // May turns from the keys towards the room, so the lens stays on the audience side of the piano.
  function closeup(who) {
    const side=innerWidth>760&&aspect()>1.05, sx=side?-.42:0, sy=side?0:.42, a=people[who]&&Story.cast.includes(who)?people[who]:null;
    let subject,dist,fov=wideFov(30);
    if(a) {subject=a.point('head',[0,.075,.02]);dist=side?1.55:1.9;}
    else {
      subject=lastSpot&&props[lastSpot.id]&&hypot(lastSpot.at[0]-hero.pos[0],lastSpot.at[2]-hero.pos[2])<3?props[lastSpot.id]:props[who];
      if(who==='photo'&&House.roomAt(hero.pos[0],hero.pos[2])==='bar')return closeup('nell');
      if(!subject||hypot(subject[0]-hero.pos[0],subject[2]-hero.pos[2])>4)subject=add(hero.pos,[sin(hero.yaw),1.1,cos(hero.yaw)]);
      dist=side?1.9:2.2;fov=wideFov(34);
    }
    const base=who==='may'?PI-.22:atan2(hero.pos[0]-subject[0],hero.pos[2]-subject[2]);
    let pick=null;
    for(const turn of [.34,-.34,.12,-.12,.62,-.62,.95,-.95,0]) {
      const d=[sin(base+turn),a?-.02:.34,cos(base+turn)], g=compose(subject,mul(d,-1),dist,fov,sx,sy);
      const crowd=Story.cast.some(id=>id!==who&&!people[id].item.hidden&&hypot(people[id].pos[0]-g.eye[0],people[id].pos[2]-g.eye[2])<.6);
      if(!crowd&&sees(g.eye,subject)){pick=g;break;}
      pick??=g;
    }
    pick.rate=5;shoot(pick);
  }
  function talk(id) {
    const node=Story.scene(id,game);
    if(!node)return dismiss();
    const guest=Story.cast.includes(node.who), here=House.roomAt(hero.pos[0],hero.pos[2]);
    let [who,role]=Story.people[node.who];
    // The bar's menu card also narrates the booth and the champagne: name what is in front of you.
    if(node.who==='drink'&&here!=='bar'&&lastSpot){who=lastSpot.name;role=rooms[here]?.title||'';}
    if(guest&&!game.met.includes(node.who)){game.met.push(node.who);$('#notes').classList.add('unread');save();}
    for(const k of Story.cast){people[k].talk=0;people[k].gesture=null;}
    const choices={};
    const replies=node.choices.map(([label,to,change],i)=>{
      choices['d'+i]=()=>{
        flag(change);
        if(change?.drink||change?.toast)Score.sound('glass');
        if(change?.photo||change?.plate)Score.sound('shutter');
        go(to);
      };
      return row(label,'d'+i,to==='exit'?'return':'go');
    });
    modal('dialogue','dialogue',who,`<div class="lines"><small>${role}</small><h2>${who}</h2><p>${node.line}</p><div class="rows">${replies.join('')}</div></div>`,choices);
    talking=node.who;talk.until=clock+min(9,1.2+node.line.length*.052);
    if(guest){const a=people[node.who];a.talk=1;a.gesture={celeste:'L',reed:'R',nell:null,oscar:'L',leo:'R',may:null,otto:'R',vera:'R'}[node.who];}
    closeup(node.who);
  }
  const setList=()=>Object.keys(Score.songs).filter(id=>id!=='june'||game.flags.ending);
  function songs() {
    const style={velvet:'Tenor ballad',blue:'Piano waltz',last:'Swing',june:'Piano &amp; tenor'};
    modal('songs','help','Set list',`<small>Leon King &amp; May Lin</small><h2>Tonight’s set</h2><p>Choose a tune for the band. It will follow you through the penthouse.</p>
      <div class="rows">${setList().map(id=>row(Score.songs[id]+' <em> · '+style[id]+'</em>','song:'+id,id===Score.track?'music':'go')).join('')}</div>`);
  }

  // --- looking out over the city
  const sights={
    city:['Skyline','Drag to look around · Scroll or use + and − to zoom'],
    moon:['Moon','A cloud slips past the moon. For a moment the whole river turns silver.'],
    street:['Avenue','Taxis on Sixth. The last express rattles over their roofs.'],
    tower:['Clock tower','Two blue flashes just below the clock. Someone is answering.'],
    bridge:['Bridge','A ferry slips out from under the bridge, headed for the island.']
  };
  const look={eye:[0,1.7,-9.6],yaw:PI,pitch:0,fov:50,want:null,scope:false,chosen:'',timer:0};
  function sight(id,found=true) {
    look.chosen=id;
    const e=look.eye, salon=game.room==='salon', d=id==='moon'?[.22831,.20738,-.95129]:id==='city'?(salon?[1,-.12,-.42]:[.05,-.10,-1]):sub(City.points[id==='tower'?'tower':id],e);
    const l=hypot(d[0],d[2]);
    look.want={yaw:atan2(d[0],d[2]),pitch:atan2(d[1],l),fov:{city:56,moon:15,street:27,tower:look.scope?11:15,bridge:30}[id]*(aspect()<1&&id!=='moon'?1.25:1)};
    const caption=$('#caption');caption.textContent=sights[id][1];caption.className=id==='city'?'captionHint':'';caption.hidden=false;look.timer=id==='city'?4.5:7;
    for(const b of $$('#gaze nav button'))b.classList.toggle('active',b.dataset.view===id);
    if(!found)return;
    if(!game.seen.includes(id)){game.seen.push(id);save();}
    if(id==='tower'&&!game.flags.signal){flag({signal:true});Score.sound('find');notify('Two blue flashes · Telephone in Salon Rouge',3900);}
  }
  function pan(dx,dy) {
    look.want={yaw:look.yaw-dx*look.fov*.0022,pitch:clamp(look.pitch-dy*look.fov*.0022,-1.35,.75),fov:look.want?.fov??look.fov};
    if(look.chosen){look.chosen='';$('#caption').hidden=true;for(const b of $$('#gaze nav button'))b.classList.remove('active');}
  }
  const zoom=k=>{pan(0,0);look.want.fov=clamp(look.want.fov*k,look.scope?5:9,68);};
  function lookOut(id) {
    dismiss();
    cut(()=>{
      setMode('view');view.classList.toggle('scope',id==='scope');
      const x=clamp(hero.pos[0],-18.5,18.8);
      look.scope=id==='scope';look.eye=game.room==='salon'?[20.7,1.75,6]:[game.room==='blue'?-4:x,1.75,-9.75];
      sight(id==='scope'?'moon':id==='street'?'street':'city',id==='street');
      look.yaw=look.want.yaw;look.pitch=look.want.pitch;look.fov=look.want.fov*1.25;
    });
  }
  function gaze(dt) {
    const k=reduce.matches?1:1-exp(-dt*5), w=look.want;
    look.yaw+=delta(look.yaw,w.yaw)*k;look.pitch+=(w.pitch-look.pitch)*k;look.fov+=(w.fov-look.fov)*k;
    if((look.timer-=dt)<=0)$('#caption').hidden=true;
    const c=cos(look.pitch), sway=reduce.matches?0:.0012;
    const f=[sin(look.yaw+sway*sin(clock*.6))*c,sin(look.pitch+sway*sin(clock*.83)),cos(look.yaw)*c];
    cam.eye=look.eye;cam.at=add(look.eye,f);cam.fov=look.fov;cam.lens=Lens.view(cam.eye,cam.at,cam.fov,aspect(),.6);
  }
  function leaveView(){cut(()=>{setMode('walk');cam.blend=1;const g=follow(0,true);cam.eye=g.eye;cam.at=g.at;cam.fov=g.fov;});}

  // --- tables and seats
  function leaveTable() {
    if(mode==='roulette')Roulette.close();
    if(mode==='piano')Piano.close();
    setMode('walk');cam.blend=0;save();
  }
  function tableShot() {
    if(mode==='roulette') {
      // Line the real wheel up with the space the panel leaves for it.
      const r=table.querySelector('.rt-art')?.getBoundingClientRect(), fov=wideFov(34);
      const u=r?(r.x+r.width/2)/innerWidth*2-1:0, v=r?1-(r.y+r.height/2)/innerHeight*2:0, t=Math.tan(fov*PI/360);
      const dist=r?1.03/(r.height/innerHeight*2*t):2;
      shoot({...compose(add(House.wheel,[0,.04,0]),[0,-1.5,1],clamp(dist,1.2,4.5),fov,u,v),rate:5});
    } else {
      const a=people.may, fov=wideFov(44);
      shoot({...compose([-9.75,1.24,12.35],[-.86,-.30,.52],1.75,fov,0,aspect()<1?.5:.42),rate:4});
      a.look=null;
    }
  }
  function playTable(id) {
    dismiss();setMode(id);
    if(id==='roulette')Roulette.open(table,{tokens:game.tokens,sound:Score.sound,onClose:leaveTable,
      onResult:({tokens,win})=>{game.tokens=tokens;game.spins++;game.wins+=Number(win);save();}});
    else Piano.open(table,{solved:!!game.flags.phrase,onClose:leaveTable,volume:Score.settings.enabled?Score.settings.fx:0,onSolved:()=>flag({phrase:true})});
    tableShot();
  }
  function leaveSeat() {
    dismiss();
    cut(()=>{$('#seatTools')?.remove();settlePeople();setMode('walk');enter(game.room,game.at);});
  }
  function settle(finale) {
    dismiss();
    if(finale)Score.play(game.flags.ending==='secret'?'june':'last',true);
    game.at=[hero.pos[0],hero.pos[2],hero.yaw];save();
    cut(()=>{
      setMode(finale?'finale':'booth');
      if(finale) {
        const c=people.celeste,[x,z,yaw,y]=House.seats.singer;c.pos=[x,y,z];c.yaw=yaw;c.stage='singer';held3d.celeste.hidden=true;c.look=[-11,1.5,5];
        hero.pos=[-10.3,0,9.35];hero.yaw=-.7;hero.look=[x,1.9,z];
        for(const [id,at,turn] of [['reed',[-13.95,9.3],.65],['nell',[-9.5,9.5],-.95],['oscar',[-14.75,9.75],.95]]){const a=people[id];a.pos=[at[0],0,at[1]];a.yaw=turn;a.look=[x,1.9,z];}
      } else {
        const [x,z,yaw]=House.seats.booth;hero.pos=[x,0,z];hero.yaw=yaw;hero.stage='seated';hero.seat=.47;hero.look=[-2.4,2.6,-10];hero.settled=false;
      }
      seatShot(true);
      const hud=document.createElement('div');hud.id='seatTools';
      const message=game.flags.ending==='dedication'?'“For my sister, June Bell.” Across the river the little blue light stays on until the last chord.':'Five notes cross the river. Through the open wire you hear a pencil tapping perfect time.';
      hud.innerHTML=`<div class="top"><button class="plain back">${icon('return')}Return</button><button class="circle sound" aria-label="Sound">${icon('sound')}</button></div>
        ${finale?`<div class="epilogue"><small>The midnight broadcast</small><p>${message}</p></div>`:''}
        <button class="plain switchSong">${icon('music')}<span>${Score.songs[Score.track]}</span>${icon('go')}</button>`;
      $('#game').appendChild(hud);
      hud.querySelector('.back').onclick=leaveSeat;hud.querySelector('.sound').onclick=toggleSound;
      hud.querySelector('.switchSong').onclick=()=>{
        const list=setList();Score.play(list[(list.indexOf(Score.track)+1)%list.length]);
        hud.querySelector('.switchSong span').textContent=Score.songs[Score.track];write(game.hero,Object.assign(game,{track:Score.track}));
      };
      settings();
    });
  }
  function seatShot(snap=false) {
    const t=reduce.matches?0:clock;
    if(mode==='finale') {
      const a=sin(t*.09), tall=aspect()<1;
      shoot({eye:[-11.95+a*.9,1.75+.25*sin(t*.07),tall?6.0:7.2],at:[-11.95+a*.2,1.78,12.4],fov:wideFov(46),rate:1.2},snap);
    } else shoot({eye:[-3.55+.14*sin(t*.11),1.42,-3.35+.1*sin(t*.08)],at:[-5.45,1.38,-6.6],fov:wideFov(48),rate:1.2},snap);
  }
  function go(id) {
    if(id==='exit')return dismiss();
    if(id.startsWith('room:'))return travel(id.slice(5));
    if(id.startsWith('song:')){dismiss();Score.play(id.slice(5),true);notify('Now playing · '+Score.songs[Score.track]);save();return;}
    if(id==='encore'||id==='booth')return settle(id==='encore');
    if(id==='set')return songs();
    if(id==='piano'||id==='roulette')return playTable(id);
    if(['street','scope','window'].includes(id))return lookOut(id);
    if(id==='phone')Score.sound('phone');
    talk(id);
  }

  // --- input
  function escape() {
    if(busy||mode==='loading')return;
    if(overlay)return overlay==='help'&&mode==='walk'?pause():dismiss();
    if(mode==='walk')return pause();
    if(mode==='piano'||mode==='roulette')return leaveTable();
    if(mode==='view')return leaveView();
    if(mode==='booth'||mode==='finale')return leaveSeat();
  }
  const walkKeys=['KeyA','KeyW','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight'];
  function pressed(e) {
    if(e.altKey||e.metaKey||e.ctrlKey||busy||mode==='loading')return;
    const key=e.key.toLowerCase(), button=document.activeElement?.matches('button');
    if(key==='escape'){e.preventDefault();if(!e.repeat)escape();return;}
    if(mode==='piano'||mode==='roulette')return;
    if(overlay) {
      if(!e.repeat&&/^[1-9]$/.test(key)&&!e.target.matches('input'))shortcut?.(key);
      if(key==='j'&&overlay==='journal'||key==='m'&&overlay==='rooms'||key==='h'&&overlay==='near')dismiss();
      return;
    }
    if(key==='v'&&!e.repeat)toggleSound();
    if(key==='f'&&!e.repeat)toggleFull();
    if(mode==='title') {
      if(['arrowleft','arrowright','1','2'].includes(key)) {
        const id=['1','arrowleft'].includes(key)?'julian':'vivian';$('[data-hero='+id+']').focus();
        if(key==='1'||key==='2')start(id);
      }
      return;
    }
    if(mode==='view') {
      const step={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,-60],ArrowDown:[0,60]}[e.key];
      if(step)pan(-step[0],step[1]);else if(key==='+'||key==='=')zoom(1/1.3);else if(key==='-')zoom(1.3);
      else if(+key>0&&+key<=5)sight(Object.keys(sights)[+key-1]);
      return;
    }
    if(mode!=='walk')return;
    if(walkKeys.includes(e.code)){e.preventDefault();held.add(e.code);if(button)document.activeElement.blur();return;}
    if(e.repeat)return;
    if(key==='m')directory();else if(key==='j')journal();else if(key==='h')reveal();
    else if(key==='e'||!button&&(key==='enter'||key===' ')){e.preventDefault();interact();}
    else if(key==='['||key===']')travel(order[(order.indexOf(game.room)+(key==='['?4:1))%5]);
  }
  const touches=new Map();let drag=null,pinch=0;
  canvas.addEventListener('pointerdown',e=>{
    if(e.button||busy||overlay)return;
    try{canvas.setPointerCapture(e.pointerId);}catch{}
    touches.set(e.pointerId,[e.clientX,e.clientY]);
    drag=touches.size===1?{x:e.clientX,y:e.clientY,moved:0}:null;pinch=0;
  });
  canvas.addEventListener('pointermove',e=>{
    if(!touches.has(e.pointerId))return;
    touches.set(e.pointerId,[e.clientX,e.clientY]);
    if(touches.size===2) {
      const [a,b]=[...touches.values()],d=hypot(a[0]-b[0],a[1]-b[1]);
      if(pinch)mode==='view'?zoom(pinch/d):cam.dist=clamp(cam.dist*pinch/d,1.5,5.2);
      pinch=d;return;
    }
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.moved+=hypot(dx,dy);
    if(drag.moved<6)return;
    if(mode==='view')pan(-dx*.9,-dy*.9);
    else if(mode==='walk'){cam.yaw-=dx*.0052;cam.pitch=clamp(cam.pitch+dy*.0036,-.32,.85);cam.quiet=0;welcome.hidden=true;}
  });
  const lift=e=>{
    touches.delete(e.pointerId);
    if(e.type==='pointerup'&&drag&&drag.moved<6&&mode==='walk'&&!overlay&&!busy)click(e.clientX,e.clientY);
    drag=null;
  };
  canvas.addEventListener('pointerup',lift);canvas.addEventListener('pointercancel',lift);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    if(mode==='view')zoom(exp(e.deltaY*.0015));
    else if(mode==='walk'&&!overlay)cam.dist=clamp(cam.dist*exp(e.deltaY*.0011),1.5,5.2);
  },{passive:false});
  function click(px,py) {
    const eye=cam.lens.eye, d=cam.lens.unproject(px/innerWidth,py/innerHeight);
    // A click on a guest or an object walks up to it.
    const ground=d[1]<-.01?-eye[1]/d[1]:1e9; // clicking the floor in front of someone means the floor
    let hit=null,best=.34;
    for(const s of House.spots) {
      if(s.room!==House.roomAt(hero.pos[0],hero.pos[2]))continue;
      const base=s.person?people[s.id].pos:[s.at[0],0,s.at[2]];
      for(const h of s.person?[.4,.9,1.4,1.7]:[s.at[1]-.3]) {
        const v=sub(add(base,[0,h,0]),eye),t=dot(v,d);
        if(t<.3||t>ground+.15)continue;
        const off=hypot(...sub(v,mul(d,t)));
        if(off<best){best=off;hit=s;}
      }
    }
    if(hit)return approach(hit);
    if(ground>=30)return;
    const t=ground, way=House.path([hero.pos[0],hero.pos[2]],[eye[0]+d[0]*t,eye[2]+d[2]*t]);
    if(way){target=null;route=way;welcome.hidden=true;}
  }

  // --- people and hand props
  function animate(dt) {
    const world={beat:Score.beat||clock*1.1}, at=hero.pos;
    for(const id in people) {
      const a=people[id];
      if(a.item.hidden)continue;
      if(Story.cast.includes(id)&&mode==='walk') {
        const d=hypot(a.pos[0]-at[0],a.pos[2]-at[2]), face=hero.point('head',[0,.06,0]), chat=talking===id;
        a.look=chat?cam.eye:d<3.4&&id!=='may'?face:null;
        if(['celeste','reed','nell','oscar','leo'].includes(id))a.face(chat?atan2(cam.eye[0]-a.pos[0],cam.eye[2]-a.pos[2])*1:a.home,dt,chat?4:2);
        if(chat&&clock>talk.until){a.talk=0;a.gesture=null;}
      }
      if(a===hero&&mode==='walk') {
        const near=hero.speed<.1&&nearby?.person?people[nearby.id]:talking&&people[talking];
        a.look=near?near.point('head',[0,.06,0]):null;
        a.stage=hero.speed<.1&&hero.pos[2]<-7.4&&!talking?'gaze':'idle';
      }
      // Far-off guests animate at a lower rate.
      const far=mode==='walk'&&a!==hero&&hypot(a.pos[0]-at[0],a.pos[2]-at[2])>14;
      a.wait=(a.wait||0)+dt;
      if(far&&a.wait<.1)continue;
      a.update(a.wait,world);a.wait=0;
      const p=held3d[id];
      if(p&&!p.hidden)p.transform=grips[id](a);
    }
    Actors.commit(stage);
  }
  const grips={
    celeste:a=>a.prop(a.held,[0,-sin(a.tip||0),cos(a.tip||0)],[0,cos(a.tip||0),sin(a.tip||0)]),
    nell:a=>a.prop(a.held,[0,0,1],[0,1,0]),
    oscar:a=>a.prop(a.held,[0,0,1],[0,1,0]),
    otto:a=>a.prop(a.held,[-.3,0,1],[.12,1,.1]),
    leo:a=>a.prop(a.held,a.saxFrame[2],a.saxFrame[1])
  };
  function makeProps() {
    const make=(id,fn)=>{const m=new Mesh();fn(m);const it=stage.upload(m);it.transform=new Float32Array(Mat.move());held3d[id]=it;items.push(it);};
    make('celeste',m=>House.flute(m,0,-.075,0));
    make('nell',m=>{
      m.box(0,0,0,.135,.105,.05,0x15131a,M.lacquer);m.box(0,.057,0,.138,.008,.053,0xcfd6e6,M.gold);
      m.rotate(PI/2,0,0,()=>m.lathe(0,.02,0,[[.036,0],[.037,.03],[.031,.034],[.031,.055],[.027,.058],[0,.05]],0xc9d0e0,M.gold,20));
      m.sphere(0,0,.072,.022,.022,.008,0x3d5a9a,M.glass,14,8);m.box(.03,.075,0,.03,.022,.03,0x15131a,M.lacquer);
      m.rod([-.078,-.05,.01],[-.078,.13,.01],.013,0xcfd6e6,M.gold,12);
      m.rotate(PI/2,0,0,()=>m.lathe(-.078,.0,-.15,[[.012,0],[.055,.03],[.07,.06],[.066,.06],[.02,.02]],0xdfe6f5,M.gold,24));
      m.sphere(-.078,.15,.045,.014,.018,.014,0xfff4d8,M.light,10,6);
    });
    make('oscar',m=>{const h=people.oscar.height*.505;m.rod([0,-h+.004,0],[0,-.02,0],.0095,0x120d12,M.lacquer,10,.013);m.rod([0,-h,0],[0,-h+.05,0],.0098,0xe7b467,M.gold,10);m.cylinder(0,-.06,0,.0155,.0155,.03,0xe7b467,M.gold,14);m.sphere(0,.002,0,.024,.022,.030,0xf0c67c,M.gold,16,10);});
    make('otto',m=>{
      m.lathe(0,-.09,0,[[.034,0],[.031,.004],[.0045,.012],[.0045,.075],[.012,.085],[.034,.115],[.040,.15],[.036,.185]],0xc4d4f4,M.glass,18);
      m.grid(Array.from({length:7},(_,j)=>Array.from({length:9},(_,i)=>{const u=i/8-.5,v=j/6;return [-.075+u*.10+.012*sin(v*5+i),.075-.19*v+.02*cos(u*9),.035+.018*sin(i*1.9+v*4)];})),0xf2ecdf,M.satin,false);
    });
    make('leo',m=>Props.sax(m));
  }

  // --- frame
  function render(dt) {
    if(mode==='view'){gaze(dt);}
    else moveCamera(dt);
    trafficMesh.clear();City.traffic(trafficMesh,clock);stage.upload(trafficMesh,'outside',traffic);
    const spinning=mode==='roulette'&&table.querySelector('.rt-rotor');
    if(spinning) {
      const num=(el,re)=>+(re.exec(el.getAttribute('transform')||'')?.[1]||0);
      const ball=table.querySelector('.rt-ball'), w=num(spinning,/rotate\(([-\d.e]+)/), b=num(ball,/rotate\(([-\d.e]+)/)*PI/180, r=.236+(num(ball,/translate\(0 -([\d.]+)/)-144)*.0023;
      wheelItem.transform.set(Mat.chain(Mat.move(...House.wheel),Mat.rotY(PI-w*PI/180)));
      ballItem.transform.set(Mat.chain(Mat.move(...House.wheel),Mat.rotY(PI),Mat.move(sin(PI-b)*r,.033+max(0,r-.24)*.16,cos(PI-b)*r)));
    }
    const talker=talking&&people[talking]&&!people[talking].item.hidden?people[talking]:null;
    stage.frame(cam.lens,clock,mode==='view'?outside:items,{player:hero.pos,speaker:talker?[talker.pos[0],talker.pos[2]]:null,reflect:mode!=='view'&&stage.quality>.5});
  }
  const pace={sum:0,n:0};
  function adapt(ms) { // keep the picture smooth on slower machines
    pace.sum+=ms;
    if(++pace.n<50)return;
    const mean=pace.sum/pace.n;pace.sum=pace.n=0;
    const q=stage.quality;
    if(mean>23&&q>.5)stage.quality=max(.5,q-.12);
    else if(mean<17.6&&q<1&&!adapt.held)stage.quality=min(1,q+.06);
    if(stage.quality<q)adapt.held=true; // once it has dropped, it stays there
    if(stage.quality!==q)stage.resize(innerWidth,innerHeight);
  }
  let previous=0;
  function frame(now) {
    requestAnimationFrame(frame);
    if(document.hidden||busy)return void(previous=now);
    const ms=now-previous;
    if(ms<6)return;
    previous=now;
    const dt=min(.05,ms/1000);
    if(overlay==='pause'||overlay==='confirm')return;
    if(ms<250)adapt(ms);
    clock+=dt;
    if(mode==='walk'){if(!overlay)walk(dt);animate(dt);}
    else if(mode!=='view')animate(dt);
    if(mode==='booth'||mode==='finale')seatShot();
    render(dt);
    if(mode==='walk'&&!overlay)prompts();
    if(mode==='view'||mode==='booth') {
      const train=(clock*18+238)%610-226;
      if(trainWas<-120&&train>=-120)Score.sound('train');
      trainWas=train;
      if(Math.floor(clock/23)!==Math.floor((clock-dt)/23))Score.sound('horn');
    }
  }
  function resize() {
    if(!stage)return;
    stage.resize(innerWidth,innerHeight);
    if(mode==='title')frameTitle();
    if(mode==='piano'||mode==='roulette')tableShot();
    if(talking)closeup(talking);
    if(mode==='booth'||mode==='finale')seatShot(true);
    if(mode!=='loading'&&mode!=='view')render(0);
  }
  // Pictures for the directory and the guest book come from the rooms themselves.
  function photograph() {
    hero=people.julian;settlePeople();hero.item.hidden=true;
    for(let i=0;i<25;i++)animate(.04);
    const shot=(key,lens,w,h)=>{stage.width=0;stage.quality=1;stage.resize(w,h,1);stage.frame(lens,3,items,{});pictures[key]=canvas.toDataURL('image/jpeg',.86);};
    const views={blue:[[-11.5,1.8,4.6],[-11.6,1.9,14]],lounge:[[1.2,1.9,2.4],[-.4,2.1,-9]],bar:[[-10.2,1.8,1.6],[-18.8,1.35,-4]],salon:[[5.4,1.9,6.4],[14.4,1.2,13.2]],lookout:[[11.2,1.8,1.6],[14.4,2.1,-9]]};
    for(const id of order)shot(id,Lens.view(...views[id],58,2),400,200);
    for(const id of Story.cast) {
      const a=people[id], face=a.point('head',[0,.075,0]), turn=a.yaw+(id==='may'?-.5:.35);
      shot(id,Lens.view(add(face,[sin(turn)*1.3,.02,cos(turn)*1.3]),face,21,1),200,200);
    }
    stage.width=0;stage.resize(innerWidth,innerHeight);
  }
  async function load() {
    const bar=$('#loading i'), tell=k=>bar.style.setProperty('--done',k);
    stage=new GLStage(canvas);stage.resize(innerWidth,innerHeight);
    tell(.08);
    people=await Actors.load(stage,k=>tell(.08+.62*k));
    await wait(0);
    const city=new Mesh();City.build(city);const far=stage.upload(city,'outside');far.skipMirror=true;
    trafficMesh=new Mesh();City.traffic(trafficMesh,0);traffic=stage.upload(trafficMesh,'outside');traffic.skipMirror=true;
    delete traffic.bounds;delete far.bounds;outside.push(far,traffic);
    tell(.8);await wait(0);
    const house=House.build();
    items.push(far,traffic);
    for(const m of Object.values(house.parts))items.push(stage.upload(m));
    floorItem=stage.upload(house.floors);floorItem.floor=true;
    const inlay=stage.upload(house.inlay);inlay.skipMirror=true;
    items.push(floorItem,inlay,stage.upload(house.glass,'glass'));
    const spin=new Mesh();Props.rotor(spin);wheelItem=stage.upload(spin);wheelItem.transform=new Float32Array(Mat.chain(Mat.move(...House.wheel),Mat.rotY(PI)));
    const ball=new Mesh();ball.sphere(0,0,0,.013,.013,.013,0xfff2d6,M.glass,12,8);ballItem=stage.upload(ball);ballItem.transform=new Float32Array(Mat.chain(Mat.move(...House.wheel),Mat.move(.05,.033,-.231)));
    items.push(wheelItem,ballItem);
    stage.setLights(house.lights);stage.setShadows(house.shadows);
    stage.bays=new Float32Array(House.bays.flatMap(b=>[b.c,b.half,b.spring,b.rise]));
    makeProps();for(const a of Object.values(people))items.push(a.item);
    tell(.92);await wait(0);
    photograph();
    tell(1);showTitle();animate(.03);render(0);
    $('#loading').hidden=true;document.documentElement.dataset.ready='true';
    previous=performance.now();requestAnimationFrame(frame);
  }

  for(const [id,[label]] of Object.entries(sights)){const b=document.createElement('button');b.dataset.view=id;b.textContent=label;b.onclick=()=>sight(id);$('#gaze nav').append(b);}
  addEventListener('keydown',pressed);
  addEventListener('keyup',e=>held.delete(e.code));
  addEventListener('blur',()=>held.clear());
  addEventListener('resize',resize);
  addEventListener('pagehide',()=>{if(mode==='walk')save();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){held.clear();if(mode==='walk')save();}});
  document.addEventListener('fullscreenchange',fullState);
  document.addEventListener('pointerdown',()=>{if(game)Score.unlock();});
  for(const b of $$('[data-hero]')) {
    const a=()=>people?.[b.dataset.hero];
    b.onclick=()=>start(b.dataset.hero);
    b.onpointerenter=b.onfocus=()=>{if(a())a().look=cam.eye;};
  }
  for(const b of $$('.sound'))b.onclick=toggleSound;
  $('.full').onclick=toggleFull;$('#introHelp').onclick=()=>help('title');
  $('#location').onclick=directory;$('#notes').onclick=journal;$('#pauseGame').onclick=pause;$('#reveal').onclick=reveal;
  $('#leaveView').onclick=leaveView;$('#more').onclick=()=>zoom(1/1.3);$('#less').onclick=()=>zoom(1.3);
  act.onclick=interact;
  panel.addEventListener('click',e=>{if(e.target===panel&&overlay!=='dialogue')escape();});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();save();$('#loading').hidden=false;$('#loading p').textContent='The picture was interrupted. Reload the page to continue. Your progress is saved.';mode='loading';});
  const prefs=read('options');
  if(prefs&&typeof prefs.enabled==='boolean'&&prefs.fx>=0&&prefs.fx<=1&&prefs.music>=0&&prefs.music<=1)Score.set(prefs);
  intro();settings();fullState();
  load().catch(error=>{console.error(error);$('#loading p').textContent=/WebGL/.test(error.message)?error.message:'The penthouse could not be opened. Reload the page to try again.';});
})();
