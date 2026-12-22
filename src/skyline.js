'use strict';
const Skyline = (() => {
  const {W,H,clamp,glow,star} = Rooms;
  const points = {
    city:[836,470,1,'Skyline','Drag to look around · Scroll or use + and − to zoom'],
    moon:[488,113,2.2,'Moon','A cloud slips past the moon. For a moment the whole river turns silver.'],
    street:[831,780,1.74,'Avenue','Taxis on Sixth. The last express rattles over their roofs.'],
    tower:[1524,389,2.18,'Clock tower','Two blue flashes just below the clock. Someone is answering.'],
    bridge:[1170,327,2,'Bridge','A ferry slips out from under the bridge, headed for the island.']
  };
  // A distance on the street projects inversely to its depth. The same
  // factor governs the separation of the lanes, wheelbase and headlight size.
  function car(c, lane, index, t) {
    const incoming=lane<0;
    let u=(index+ ((t*(incoming?1:-1))*(.68+Math.abs(lane)*.08)) + Math.sin(index*7+lane)*.26 + 30000)%15;
    const p=1/(.81+(15-u)*.93);
    const cx=827+lane*p*37;
    const cy=307+627*p;
    const paint=['#141b2f','#ab5020','#2d3041','#382236','#233540','#a45c2a','#101324'][Math.abs(3*index+lane*2)%7];
    c.save();
    c.translate(cx,cy);
    c.scale(p,p);
    c.rotate(-lane*.052);
    const reach=incoming?119:51;
    const beam=c.createLinearGradient(0,18,0,reach);
    beam.addColorStop(0,incoming?'#fff7c99e':'#ff4a3580');
    beam.addColorStop(1,incoming?'#fff5c600':'#fe433200');
    c.fillStyle=beam;
    c.beginPath();
    c.moveTo(-13,18);c.lineTo(13,18);c.lineTo(incoming?30:12,reach);
    c.lineTo(incoming?-30:-12,reach);c.fill();
    c.fillStyle='#070912bf';
    c.beginPath();c.ellipse(0,5,18,28,0,0,Math.PI*2);c.fill();
    c.fillStyle='#080815';
    c.fillRect(-15,-18,30,37);
    c.strokeStyle='#bd9058'; c.lineWidth=1;
    c.fillStyle=paint;
    c.beginPath();c.roundRect(-12,-24,24,46,7);c.fill();c.stroke();
    c.fillStyle='#151624';c.fillRect(-10,-16,20,22);
    c.fillStyle='#afbed5';c.fillRect(-9,incoming?3:-16,18,3);
    c.fillStyle=paint;c.fillRect(-9,-13,18,14);
    c.fillStyle='#929292';c.fillRect(-12,21,24,2);
    c.fillStyle=incoming?'#fffeed':'#ff352d';
    for(const x of [-10,10]) {
      c.fillRect(x-2,16,5,4);
      if(p>.15) glow(c,x,18,incoming?14:11,incoming?'#ffe289':'#ff280e',.8);
    }
    c.restore();
  }
  function train(c,t) {
    const x=(t*136+801)%3740-600;
    c.save();
    // Mask the silver tower at left and the water tower at right.
    c.beginPath();c.rect(239,570,1312,54);c.rect(1634,570,38,54);c.clip();
    c.translate(x,615);
    glow(c,22,-10,55,'#ffd092',.52);
    for(let i=0;i<6;i++) {
      c.translate(-132,0);
      c.fillStyle='#080f23';
      c.beginPath();c.roundRect(0,-38,129,38,5);c.fill();
      c.fillStyle='#2c344a'; c.fillRect(3,-37,123,3);
      c.fillStyle='#b07949'; c.fillRect(1,-32,128,1);c.fillRect(1,-10,128,1);
      for(let j=0;j<10;j++) {
        c.fillStyle=(j*i)%4?'#ffd888':'#bd8050';
        c.fillRect(5+j*12,-27,8,13);
        if((j+i)%3===0) {c.fillStyle='#423337';c.fillRect(7+j*12,-20,4,6);}
      }
      c.fillStyle='#070914';
      c.fillRect(4,-5,119,6);
      c.fillStyle='#ffbf58';c.fillRect(3,-6,122,1);
      if(!i) {c.fillStyle='#fff8c7';c.fillRect(126,-16,5,6);}
      if(i===5){c.fillStyle='#ff524c';c.fillRect(0,-11,4,4);}
    }
    c.restore();
  }
  function harbor(c,t) {
    const x=872+(t*16+140)%484, y=386+7*Math.sin(t*.13);
    c.save();
    c.translate(x,y);
    c.fillStyle='#080e23';
    c.beginPath();c.moveTo(-28,0);c.lineTo(27,0);c.lineTo(19,6);c.lineTo(-23,6);c.fill();
    c.fillRect(-20,-7,35,8);c.fillRect(-10,-13,13,7);
    c.fillStyle='#ffd481';
    for(let i=0;i<8;i++) c.fillRect(i*4-18,-6,2,4);
    c.fillStyle='#ffe0b766';c.fillRect(-65,5,41,1);c.fillRect(-51,7,27,1);
    c.restore();
    for(let i=0;i<275;i++) {
      const rx=191+i*43.241%1210, ry=351+(i*39.48)%106;
      if((rx>768&&rx<891)||(ry>395&&rx<365)||(ry>416&&rx<727)||(ry>418&&rx>1168)) continue;
      c.globalAlpha=(.24+.18*Math.sin(t*2+i*.81))*.74;
      c.fillStyle=i%5?'#fff3b6':'#a0bfff';c.fillRect(rx,ry,3+2.4*Math.sin(t*1.21+i),1);
    }
    c.globalAlpha=1;
  }
  function render(c,t) {
    const img=Rooms.load('vista');
    if(!Rooms.ready(img)) return;
    c.drawImage(img,0,0,W,H);
    // Draw the traffic first and put the elevated track back in front of it.
    for(let lane of [-1.5,-.5,.5,1.5]) for(let i=0;i<15;i++) car(c,lane,i,t);
    c.drawImage(img,682,616,294,43,682,616,294,43);
    train(c,t);
    harbor(c,t);
    const pulse=t%5.6;
    const light=(pulse<.4 || (pulse>.72&&pulse<1.12))?1:.18;
    c.save();
    c.globalCompositeOperation='color';
    c.fillStyle='#0059ff';
    c.fillRect(1526,422,9,19);
    c.fillRect(1526,444,9,18);
    c.restore();
    glow(c,1530,442,46,'#257aff',light);
    glow(c,1530,432,13,'#9cfaff',light*.75);
    for (let i=0;i<61;i++) {
      const x=(i*693.57)%W;
      star(c,x,186+(i*47.25)%151,3+i%5,Math.pow(Math.max(0,Math.sin(t+i*1.4)),29)*.66);
    }
    glow(c,490,96,240,'#e4dfff',.16+.04*Math.sin(t*.46));
  }
  function create(canvas, onDiscover) {
    const c=canvas.getContext('2d',{alpha:false});
    const nav=document.querySelector('#gaze nav'), caption=document.querySelector('#caption');
    let x=W/2,y=H/2,zoom=1,tx=x,ty=y,tz=1,chosen='',pointer=null;
    let scale=1, w=0, h=0, running=false, scope=false, trainTime=-1, timer=0;
    function limit(px,py,z) {
      const lens=Math.min(w,h)*.96;
      const hw=Math.min(W/2,(scope?lens:w)/scale/z/2),hh=Math.min(H/2,(scope?lens:h)/scale/z/2);
      return [clamp(px,hw,W-hw),clamp(py,hh,H-hh)];
    }
    function fit() {
      w=innerWidth;h=innerHeight;
      const res=Math.min(2,devicePixelRatio||1,2250/Math.max(w,h));
      canvas.width=Math.round(w*res);canvas.height=Math.round(h*res);
      scale=scope?Math.min(w,h)/H:Math.max(w/W,h/H);
      if(chosen) focus(chosen,false);
      else [tx,ty]=limit(tx,ty,tz);
    }
    function focus(id,discover=true) {
      chosen=id;
      const [px,py,z,,line]=points[id];
      tz=scope&&id==='moon'?2.9:z;
      [tx,ty]=limit(px,py,tz);
      caption.textContent=line;
      caption.className=id==='city'?'captionHint':'';
      caption.hidden=false;
      timer=id==='city'?4.5:7;
      for(const node of nav.children) node.classList.toggle('active',node.dataset.view===id);
      if(discover) onDiscover(id);
    }
    function drag() {
      chosen='';
      caption.hidden=true;
      for(const node of nav.children) node.classList.remove('active');
    }
    function magnify(delta) {
      drag();
      tz=clamp(tz*delta,1,3.6);
      [tx,ty]=limit(tx,ty,tz);
    }
    function pan(dx,dy) {
      drag();[tx,ty]=limit(tx+dx/scale/tz,ty+dy/scale/tz,tz);
    }
    canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0017));};
    canvas.onpointerdown=e=>{
      canvas.setPointerCapture(e.pointerId);
      pointer={x:e.clientX,y:e.clientY,moved:0};
    };
    canvas.onpointermove=e=>{
      if(!pointer)return;
      const dx=pointer.x-e.clientX,dy=pointer.y-e.clientY;
      pointer.moved+=Math.hypot(dx,dy);
      pointer.x=e.clientX;pointer.y=e.clientY;
      if(pointer.moved>4)pan(dx,dy);
    };
    canvas.onpointercancel=()=>pointer=null;
    canvas.onpointerup=e=>{
      if(pointer && pointer.moved<=6) {
        const px=x+(e.clientX-w/2)/scale/zoom,py=y+(e.clientY-h/2)/scale/zoom;
        const id=px>1400?'tower':py>560?'street':px<697&&py<251?'moon':px>890&&py<428?'bridge':'city';
        focus(id);
      }
      pointer=null;
    };
    document.querySelector('#more').onclick=()=>magnify(1.3);
    document.querySelector('#less').onclick=()=>magnify(1/1.3);
    for(const [key,point] of Object.entries(points)){
      const b=document.createElement('button');
      b.dataset.view=key;b.textContent=point[3];b.onclick=()=>focus(key);nav.append(b);
    }
    function draw(t,dt) {
      if(!running)return;
      if(w!==innerWidth||h!==innerHeight)fit();
      if((timer-=dt)<=0)caption.hidden=true;
      const smooth=matchMedia('(prefers-reduced-motion: reduce)').matches?1:1-Math.exp(-dt*7);
      zoom+=(tz-zoom)*smooth;
      [x,y]=limit(x+(tx-x)*smooth,y+(ty-y)*smooth,zoom);
      const s=scale*zoom*canvas.width/w;
      if(scope) {
        c.resetTransform();
        c.fillStyle='#050610';
        c.fillRect(0,0,canvas.width,canvas.height);
      }
      c.setTransform(s,0,0,s,canvas.width/2-x*s,canvas.height/2-y*s);
      render(c,t);
      const p=(t*136+801)%3740;
      if(trainTime<920&&p>=920&&p<950)Score.sound('train');
      trainTime=p;
      if(Math.floor(t/11)!==Math.floor((t-dt)/11)) Score.sound('horn');
    }
    return {
      open(useScope) {
        scope=useScope;running=true;pointer=null;chosen='';fit();
        focus(scope?'moon':'city',false);
        x=tx;y=ty;zoom=tz;
      },
      close(){running=false;pointer=null;},
      key(key) {
        const delta={ArrowLeft:[-90,0],ArrowRight:[90,0],ArrowUp:[0,-90],ArrowDown:[0,90]};
        if(delta[key])pan(...delta[key]);
        else if(key==='+'||key==='=')magnify(1.3);
        else if(key==='-')magnify(1/1.3);
        else if(+key>0 && +key<=5)focus(Object.keys(points)[+key-1]);
      },
      draw
    };
  }
  return {create};
})();
