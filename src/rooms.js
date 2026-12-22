'use strict';
// Positions use the native background paintings' 1672 × 941 coordinate system.
const Rooms = (() => {
  const W = 1672, H = 941;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const spot = (id, name, x, y, w, h, walk, foot, person=false) =>
    ({id, name, x, y, w, h, walk, foot, person});
  const rooms = {
    blue: {
      title:'Blue Room', detail:'Live jazz · Play the grand piano', start:792, floor:659, height:418,
      lights:[[815,35,290],[580,282,77],[133,400,90],[1590,405,90]],
      glints:[[570,208],[601,269],[588,340],[1046,352],[1250,191],[1094,522],[115,458],[1390,565]],
      spots:[
        spot('leo','Leon',525,130,210,425,668,697,true),
        spot('may','May',974,229,165,315,863,701,true),
        spot('piano','Play piano',1230,336,300,217,1147,703),
        spot('set','Request a song',1533,399,144,161,1424,708)
      ]
    },
    lounge: {
      title:'Moon Lounge', detail:'Meet Celeste · Look out over the city', start:817, floor:668, height:332,
      lights:[[112,47,230],[1538,53,250],[319,306,91],[1326,298,86],[344,539,70],[1320,536,74],[1060,165,138]],
      glints:[[268,555],[357,592],[1422,550],[1103,365],[413,500],[1325,596],[1141,427],[521,433]],
      people:[['celeste',0,461,709,367],['reed',1,1220,696,372]],
      spots:[
        spot('sofa','Velvet booth',237,508,184,136,304,715),
        spot('celeste','Celeste',461,297,156,414,613,725,true),
        spot('window','Look outside',832,296,494,290,835,647),
        spot('reed','Reed',1220,286,167,414,1064,717,true),
        spot('ice','Champagne',1398,513,143,137,1471,731)
      ]
    },
    bar: {
      title:'Garnet Bar', detail:'Order a drink · Meet the photographer', start:890, floor:713, height:476,
      lights:[[403,91,180],[631,103,154],[882,87,156],[733,324,112],[1422,414,103],[78,331,100]],
      glints:[[743,381],[650,353],[772,301],[427,400],[540,305],[1560,138],[136,444],[1427,483]],
      people:[['nell',2,1283,685,427]],
      spots:[
        spot('otto','Otto',454,151,223,288,651,750,true),
        spot('drink','Order a drink',768,329,250,112,851,749),
        spot('nell','Nell',1283,213,199,473,1092,727,true),
        spot('window','Look outside',1522,188,226,227,1486,696)
      ]
    },
    salon: {
      title:'Salon Rouge', detail:'Roulette · The house telephone', start:873, floor:679, height:408,
      lights:[[836,105,254],[482,224,84],[1498,457,166],[1207,220,76]],
      glints:[[181,434],[710,503],[1359,481],[1321,508],[1525,369],[763,268],[1019,356]],
      spots:[
        spot('roulette','Play roulette',172,393,268,226,223,700),
        spot('vera','Vera',393,242,185,245,530,711,true),
        spot('window','Look outside',803,237,312,279,846,663),
        spot('phone','Telephone',1353,426,171,158,1252,700),
        spot('fire','Fireplace',1504,311,170,200,1463,692)
      ]
    },
    lookout: {
      title:'Observatory', detail:'Brass telescope · The onyx panther', start:805, floor:644, height:366,
      lights:[[35,206,89],[264,274,80],[1417,106,150],[412,422,86]],
      glints:[[414,420],[1240,221],[1022,278],[1101,357],[1521,409],[1499,399],[1367,415]],
      people:[['oscar',3,628,664,371]],
      spots:[
        spot('charts','Star charts',378,371,282,215,333,691),
        spot('oscar','Oscar',628,254,178,423,789,692,true),
        spot('scope','Telescope',1061,203,345,406,925,678),
        spot('cat','Onyx panther',1484,316,288,250,1320,686)
      ]
    }
  };
  const order = Object.keys(rooms);
  const adjacent = (where,d) => order[(order.indexOf(where)+d+order.length)%order.length];
  const sheets = {
    // Left crop, right crop and the hip axis in each separately drawn pose.
    julian:[[44,254,152],[337,729,523],[736,1040,901],[1135,1342,1250],[1443,1755,1602],[1765,2172,1985]],
    vivian:[[0,249,165],[310,677,496],[703,991,881],[1085,1305,1233],[1413,1753,1580],[1782,2172,1990]],
    back:[[129,350,240],[450,730,600],[796,1067,953],[1173,1380,1283],[1493,1740,1611],[1826,2090,1964]],
    front:[[121,367,244],[461,720,593],[789,1056,926],[1135,1356,1250],[1458,1700,1588],[1784,2048,1915]],
    poses:[[55,403,243],[428,829,647],[920,1261,1087],[1345,1712,1511]],
    guests:[[103,412,243],[483,821,647],[921,1255,1087],[1344,1716,1511]]
  };
  const assets = {};
  function load(name) {
    if (!assets[name]) {
      const img = new Image();
      img.src = mediaURL('art/' + name + '.webp');
      assets[name] = img;
    }
    return assets[name];
  }
  function warm() {
    for (const key of [...order,...Object.keys(sheets),'staff','company','vista','details','finale','leon','stage','booth']) load(key);
  }
  const ready = img => img.complete && img.naturalWidth > 0;
  function glow(c,x,y,r,color,power) {
    if (power<=0) return;
    const fade = c.createRadialGradient(x,y,0,x,y,r);
    fade.addColorStop(0,color);
    fade.addColorStop(1,'transparent');
    c.save();
    c.globalAlpha = power;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = fade;
    c.fillRect(x-r,y-r,r*2,r*2);
    c.restore();
  }
  function star(c,x,y,r,a) {
    if (a<=.02) return;
    c.save();
    c.translate(x,y);
    c.globalAlpha = a;
    c.fillStyle = '#fff9cf';
    c.beginPath();
    c.moveTo(-r,0);
    c.quadraticCurveTo(0,-1,0,-r*1.5);
    c.quadraticCurveTo(0,-1,r,0);
    c.quadraticCurveTo(0,1,0,r*1.5);
    c.quadraticCurveTo(0,1,-r,0);
    c.fill();
    c.restore();
    glow(c,x,y,r*1.65,'#ff9e35',a*.55);
  }
  function atmosphere(c,room,t) {
    for(const [x,y,r] of room.lights) {
      glow(c,x,y,r,'#ff9a31',.13+.05*Math.sin(x+t*1.34));
    }
    room.glints.forEach(([x,y],i) => {
      const pulse = Math.pow(Math.max(0,Math.sin(i*7.91+t*(1.1+i*.023))),32);
      star(c,x,y,5+8*pulse,.92*pulse);
    });
    // Tiny drifting flecks in the shafts of lamplight.
    c.save();
    c.fillStyle = '#ffe7af';
    for(let i=0; i<92; i++) {
      const x = (i*673.56 + Math.sin(i+t*.23)*35+46)%W;
      const y = 672-((i*311.3+t*(2+i%6))%673);
      c.globalAlpha = .35*Math.max(0,Math.sin(i+t*.72));
      c.beginPath();
      c.arc(x,y,i%3*.48+.54,0,Math.PI*2);
      c.fill();
    }
    c.restore();
  }
  function effects(c,id,t) {
    c.save();
    if (id==='salon') {
      // Embers rise in front of the grate.
      c.globalCompositeOperation='lighter';
      c.fillStyle='#f86623';
      for(let i=0;i<24;i++){
        const p=(i*.721+t*(.4+i%7*.04))%1;
        c.globalAlpha=.62*(1-p);
        c.fillRect(1446+(i*39)%104+Math.cos(p*6+i)*6,469-74*p,2,4);
      }
      glow(c,1484,454,123,'#ff711f',.26+.085*Math.sin(t*14)+.045*Math.sin(t*18));
    } else if (id==='blue') {
      const x=713+Math.sin(t*.46)*189;
      const f=c.createLinearGradient(940,45,x,537);
      f.addColorStop(0,'#92beff0d'); f.addColorStop(.72,'#7d9bff2a'); f.addColorStop(1,'#c2e5ff05');
      c.fillStyle=f;
      c.beginPath();c.moveTo(884,45);c.lineTo(956,45);c.lineTo(x+138,537);c.lineTo(x-142,537);c.fill();
      glow(c,x,499,155,'#6949be',.12);
      for (let i=0;i<4;i++) {
        const px=1020+(i*11+Math.floor(t*4)*5)%51;
        glow(c,px,398,7,'#ffbf68',.3+.23*Math.sin(i+t*6));
      }
    } else if (id==='lounge'||id==='lookout') {
      const lounge=id==='lounge';
      c.beginPath();
      if(lounge) {
        c.rect(604,397,183,171);c.rect(856,392,191,166);c.rect(1060,391,106,169);
      } else c.rect(1157,383,175,126);
      c.clip();
      // Traffic passing over the two distant bridges.
      for(let i=0;i<27;i++) {
        const d=i%2?1:-1;
        const p=((t*(.024+(i%5)*.001)*d+i*.374)%1+1)%1;
        const x=lounge?650+p*500:1130+p*211;
        const y=lounge?493+Math.max(0,x-805)*.19:414+Math.sin(p*4)*3;
        c.fillStyle=d===1?'#fff7c2':'#ff6b48';
        c.fillRect(x,y+2*d,2.8,1.5);
      }
      c.fillStyle='#eedbb4';
      for (let i=0;i<39;i++) {
        const x=(lounge?858:1190)+(i*21)%127;
        c.globalAlpha=.25*Math.max(0,Math.sin(t*2+i));
        c.fillRect(x,(lounge?496:436)+(i*51)%54,3+3*Math.sin(i+t),1.2);
      }
    }
    c.restore();
  }
  function drawPerson(c,sheet,frame,x,y,height,flip) {
    const img = load(sheet);
    if(!ready(img)) return;
    const [l,r,center] = sheets[sheet][frame];
    const [top,bottom] = ['guests','poses'].includes(sheet)?[0,883]:['back','front'].includes(sheet)?[6,710]:[13,706];
    const ratio=height/(bottom-top);
    const paint=() => c.drawImage(img,l,top,r-l,bottom-top,(l-center)*ratio,-height,(r-l)*ratio,height);
    c.save();
    c.translate(x,y);
    c.scale(flip?-1:1,1);
    c.save();
    c.scale(1,-.82);
    c.globalAlpha=.22;
    paint();
    c.restore();
    c.save();
    c.scale(1,.17);
    const dark=c.createRadialGradient(0,0,0,0,0,height*.21);
    dark.addColorStop(0,'#020410eb');dark.addColorStop(.4,'#01030ab0');dark.addColorStop(1,'#02021200');
    c.fillStyle=dark;
    c.fillRect(-height*.21,-height*.21,height*.42,height*.42);
    c.restore();
    paint();
    c.restore();
  }
  function drawPlayer(c,id,p,t) {
    let sheet=p.hero, frame=0, flip=p.facing<0;
    const r=rooms[id], phase=p.distance/Math.max(165,r.height*.72);
    if(p.away||p.toward) {
      sheet=p.away?'back':'front';
      const walk=[1,2,0,1,2,0];
      const i=Math.floor(phase*6)%6;
      frame=(p.hero==='julian'?0:3)+(p.moving?walk[i]:0);
      flip=p.moving && i>=3;
    } else if(p.moving) {
      frame=[1,2,3,4,5,4,3,2][Math.floor(phase*8)%8];
    }
    const perspective=(p.y-r.floor)/(886-r.floor);
    const h=r.height*(1+.36*perspective)*(p.hero==='vivian'?.973:1);
    drawPerson(c,sheet,frame,p.x,p.y,h,flip);
    if(!p.moving&&!p.away&&!p.toward) {
      const sparkle=p.hero==='vivian'?26:49;
      star(c,p.x+(flip?-1:1)*sparkle*h/690,p.y-h*.81,4,Math.pow(Math.max(0,Math.sin(t*1.4)),21)*.5);
    }
  }
  function draw(c,id,p,t,mark) {
    const room=rooms[id], img=load(id);
    if (!ready(img)) return;
    if (id==='blue' && ready(load('leon')) && ready(load('stage'))) {
      c.drawImage(load('stage'),0,0,W,H);
      const pose=[1,1,2,2,1,1,0,1,1,2,2,3,2,2,1,1][Math.floor((Score.beat || t)*1.5)%16];
      const sx=[88,633,1165,1666][pose];
      c.drawImage(load('leon'),sx,0,449,710,416,149,253,400);
    } else c.drawImage(img,0,0,W,H);
    effects(c,id,t);
    atmosphere(c,room,t);
    if(mark) {
      c.save();
      c.strokeStyle='#ffe4a0';
      c.globalAlpha=.6;
      c.lineWidth=2;
      c.beginPath();c.ellipse(mark.x,mark.y,18+3*Math.sin(t*7),6,0,0,Math.PI*2);c.stroke();
      c.restore();
    }
    const actors=room.people||[];
    const guest=([id,frame,x,y,height])=>{
      const interval=[14.5,12.4,18.6,16.1][frame];
      const phase=(t+frame*5.3)%interval;
      const pose=phase>interval-1.6&&ready(load('poses'));
      drawPerson(c,pose?'poses':'guests',frame,x,y,height,false);
      if(pose && id==='nell') {
        const flash=Math.max(0,1-Math.abs(phase-interval+.76)*10);
        glow(c,x-31,y-height*.85,105,'#ecf6ff',flash);
      }
    };
    actors.filter(a=>a[3]<=p.y).forEach(guest);
    drawPlayer(c,id,p,t);
    actors.filter(a=>a[3]>p.y).forEach(guest);
  }
  function seated(c,id,t) {
    const img=load(id);
    if(!ready(img))return;
    c.drawImage(img,0,0,W,H);
    if(id==='booth'){
      c.save();
      c.beginPath();
      c.rect(470,75,327,626);c.rect(904,50,602,505);c.clip();
      for(let i=0;i<142;i++){
        const x=450+(i*91.54)%1085;
        const y=(i*231.58+t*(29+i%11*9))%720;
        c.strokeStyle='rgba(191,220,255,'+(.17+.11*Math.sin(i+t))+')';
        c.beginPath();c.moveTo(x+.7,y);c.lineTo(x,y+4+i%14);c.stroke();
      }
      c.restore();
      glow(c,370,552,192,'#fdaa29',.25+.07*Math.sin(t));
      star(c,243,653,11,.3+.29*Math.sin(t*1.7));
    }else{
      glow(c,957,320,195,'#ff9524',.18+.06*Math.sin(t*1.58));
      star(c,946,330,15,Math.pow(Math.sin(t*1.3),12));
    }
  }
  function cover(c,t,tall,width,height) {
    const w = tall?887:W, h = tall?1774:H;
    if(c.canvas.width!==width || c.canvas.height!==height) {
      c.canvas.width=width;c.canvas.height=height;
    }
    c.clearRect(0,0,width,height);
    c.save();
    c.scale(width/w,height/h);
    const area = tall?[415,291,118,450]:[831,164,183,402];
    for(let i=1;i<=32;i++) {
      const x=area[0]+Math.sin(i*37)*area[2], y=area[1]+(i*73)%area[3];
      star(c,x,y,2+(i%5),Math.pow(Math.max(0,Math.sin(t*.83+i*9.56)),16)*.68);
    }
    for(const [x,y] of tall?[[82,60],[718,59],[115,559],[723,532],[444,283]]:[[52,46],[1598,57],[430,157],[1233,166],[835,159]]) {
      glow(c,x,y,118,'#ffb351',.09+.049*Math.sin(x+t));
    }
    c.restore();
  }
  function bounds(id,x) {
    const room=rooms[id];
    if(id==='lounge' && x>548 && x<1100) return 643;
    if(id==='bar' && x>1192) return 649;
    if(id==='salon' && x>794 && x<975) return 612;
    return room.floor;
  }
  return { W,H,rooms,order,adjacent,draw,seated,cover,star,glow,bounds,clamp,load,ready,warm };
})();
if(typeof module!=='undefined') module.exports=Rooms;
