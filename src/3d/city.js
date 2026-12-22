'use strict';
// The city and the apartment share a coordinate system. Distances are metres
// from the parquet, including the tracks, the lower quays and the riverbed.
const City = (() => {
  const road=-158, water=road-6, railZ=-65, railY=road+12;
  const points={tower:[103,6,-226],street:[0,road+2,-91],bridge:[12,road+24,-161]};
  const {facade:face,river,beacon:pulse,dial}=M;
  const ink=0x080e21, slate=0x223055, coal=0x111931, zinc=0x495a83, brass=0x825335;
  const honey=0xffb456, pearl=0xffe3ac, ice=0x8fc9ff, ruby=0xff3626;
  const skins=[0x0e152e,0x1f294a,0x12203b,0x202e53,0x172441,0x1a2243,0x121931];
  const {sin,cos,PI,round,hypot}=Math;
  const signs=[-1,1];
  const pick=(list,random)=>list[Math.floor(random()*list.length)];

  // Give each face a whole number of window bays, including at the setbacks.
  function block(m,x,z,w,d,base,top,skin,cut=0) {
    const l=x-w*.5,r=x+w*.5,f=z+d*.5,b=z-d*.5;
    const corners=cut?
      [[l+cut,f],[r-cut,f],[r,f-cut],[r,b+cut],[r-cut,b],[l+cut,b],[l,b+cut],[l,f-cut]]:
      [[l,f],[r,f],[r,b],[l,b]];
    const rows=Math.max(1,round((top-base)/3.45));
    for(let i=0;i<corners.length;i++){
      const [ax,az]=corners[i],[bx,bz]=corners[(i+1)%corners.length];
      const columns=Math.max(1,round(hypot(ax-bx,az-bz)/2.52));
      const solid=cut && i%2 && cut<1.8;
      m.quad([ax,base,az],[bx,base,bz],[bx,top,bz],[ax,top,az],solid?slate:skin,solid?M.unlit:face,
        [[0,0],[columns,0],[columns,rows],[0,rows]]);
    }
    m.quad([l+cut,top,f],[r-cut,top,f],[r-cut,top,b],[l+cut,top,b],slate,M.unlit);
    if(cut)for(const k of signs){
      const a=x+k*w*.5, q=a-k*cut;
      m.quad([q,top,f],[a,top,f-cut],[a,top,b+cut],[q,top,b],slate,M.unlit);
    }
  }

  function mast(m,x,y,z,length,tint) {
    m.cylinder(x,y+length*.17,z,1.06,.53,length*.34,zinc,M.unlit,6);
    m.rod([x,y+length*.33,z],[x,y+length,z],.42,tint,M.light,5,.103);
    m.box(x,y+length,z,.61,.75,.61,ruby,M.light);
    m.glow(x,y+length,z,3.5,ruby,.56);
  }

  function tank(m,x,y,z){
    for(const k of signs)for(const q of signs){
      m.rod([x+k*2.1,y,z+q*2.1],[x+k*1.8,y+5,z+q*1.8],.17,ink,M.unlit,4);
      m.rod([x+k*2.1,y,z+q*2.1],[x-k*1.8,y+5,z+q*1.8],.09,ink,M.unlit,3);
    }
    m.cylinder(x,y+7.2,z,3.14,3.14,5,0x352938,M.unlit,12);
    m.cylinder(x,y+10.72,z,3.6,.05,2.08,ink,M.unlit,12);
    for(const up of [5.1,8.9])m.cylinder(x,y+up,z,3.22,3.22,.27,ink,M.unlit,12);
  }

  // Stone fins and striped cornices on the two elevations facing the Meridian.
  // Leave the distant tiers in silhouette and spend the geometry nearer the eye.
  function cornice(m,x,z,w,d,base,head,corner,style,tint,lit){
    const detail=hypot(x,z)<210, cap=head-base;
    for(const [yaw,width,depth] of [[z>0?PI:0,w,d],[x>0?-PI/2:PI/2,d,w]]){
      m.place(x,head,z,yaw,()=>{
        const r=width/2-corner,f=depth/2+.11;
        const strip=(cx,top,breadth,height,color,offset=0,mode=M.unlit)=>{
          const l=cx-breadth/2,b=cx+breadth/2,d=f+offset;
          m.quad([l,top-height,d],[b,top-height,d],[b,top,d],[l,top,d],color,mode);
        };
        strip(0,.16,2*r,1.17,ink);
        strip(0,.23,2*r,.29,lit?0x936955:zinc,.04);
        if(detail)strip(0,-1,2*r,.26,zinc,.04);
        const n=style%3===0?2:1;
        for(let k=-n;k<=n;k++){
          const dx=k*r/(n+.41), h=cap*(.97-.11*Math.abs(k));
          strip(dx,.46,1.22,h,ink,.1);
          strip(dx,.48,.67,h,slate,.16);
          strip(dx-.32,.67,.2,h*(detail?.91:.52),zinc,.21);
          if(lit && style!==1) {
            const line=Math.min(h*.68,19-4*Math.abs(k));
            strip(dx,.32,.38,line,tint,.24,M.light);
            strip(dx,.35,.91,1.28,brass,.25);
          }
        }
        if(detail){
          for(let i=-1;i<=1;i++){
            const h=1.7+Math.abs(i)*.5;
            m.box(i*r*.53,.5,depth*.37,r*.26,h,.78,ink,M.unlit);
            m.box(i*r*.53,.54+h/2,depth*.37,r*.26+.4,.13,1.1,zinc,M.unlit);
          }
        }
      });
    }
  }

  function lantern(m,x,y,z,r,style,tint){
    const n=style%2?4:8;
    for(let i=0;i<3;i++){
      const size=r*(1-i*.18);
      m.cylinder(x,y+1+i*2,z,size,size*.91,2,zinc,M.unlit,n);
      m.cylinder(x,y+1.87+i*2,z,size*.97,size*.95,.27,tint,M.light,n);
    }
    m.cylinder(x,y+11,z,.6*r,.12,10,slate,M.unlit,n);
    for(const k of signs)m.rod([x+k*.45*r,y+6,z+.28*r],[x,y+16,z],.21,tint,M.light,4,.08);
    m.rod([x,y+16,z],[x,y+24,z],.21,pearl,M.light,4,.06);
    m.glow(x,y+5,z,11,tint,.21);
  }

  function tower(m,x,z,w,d,top,random) {
    const dist=hypot(x,z), close=dist<179, near=dist<390;
    const base=road+.35, skin=pick(skins,random), corner=near?Math.min(w,d)*(.055+.067*random()):0;
    const lit=random()>.49, tint=pick([honey,pearl,ice,0x7ddcde],random);
    const style=Math.floor(random()*6), stories=top-base;
    const crown=style===0?0:Math.min(stories*.32,10+random()*25);
    const head=top-crown;
    block(m,x,z,w,d,base,head,skin,corner);
    if(near){
      const r=1.1;
      for(const k of signs)for(const q of signs) {
        const px=x+k*(w*.5-corner-.48),pz=z+q*(d*.5+.05);
        m.box(px,(head+base)*.5,pz,r,head-base+1.2,.45,slate,M.unlit);
        if(lit && style>1){
          const h=Math.min(stories*.35,22+random()*16);
          m.box(px,head-h*.5,pz+.24*q,.24,h,.16,tint,M.light);
        }
      }
      if(stories>68){
        const wing=base+stories*(.32+.28*random());
        block(m,x,z,w*1.18,d*.67,base,wing,skin,corner);
      }
      if(close){
        for(let i=0;i<3;i++){
          m.box(x+w*(random()-.5)*.44,head+1.33,z+d*(random()-.5)*.44,3,2.65,4,ink,M.unlit);
        }
        if(!crown || random()>.67)tank(m,x-w*.28,head,z+d*.24);
      }
    }
    if(near)cornice(m,x,z,w,d,base,head,corner,style,tint,lit);
    if(top>7 && (!lit||style<3) && dist<610)lantern(m,x,top,z,Math.min(w,d)*(crown?.18:.34),style,tint);
    if(!crown)return;
    const steps=(near?2:1)+(style%2);
    for(let j=0;j<steps;j++) {
      const a=head+crown*j/steps,b=head+crown*(j+1)/steps;
      const s=1-(j+1)*.64/steps;
      block(m,x,z,w*s,d*s,a,b,skin,corner*s);
      if(near&&lit&&j===steps-1) {
        for(let k=-1;k<=1;k++) {
          m.box(x+w*s*.31*k,(a+b)*.5,z+d*s*.5+.05,.49,b-a,.22,tint,M.light);
        }
      }
    }
    if(lit && style>=3){
      m.cylinder(x,top+3,z,Math.min(w,d)*.2,.7,6,style===3?zinc:brass,M.unlit,8);
      if(near)mast(m,x,top+5,z,7+random()*18,tint);
      else m.rod([x,top+5,z],[x,top+18,z],.7,tint,M.light,4,.18);
    }
  }

  // A scalloped stainless lantern. Each arch steps in on all four sides.
  function silversmith(m,x,z){
    block(m,x,z,37,36,road,-74,coal,3);
    block(m,x,z,30,30,-74,-33,slate,3);
    block(m,x,z,24,24,-33,8,coal,2);
    for(let i=0;i<4;i++)m.place(x,0,z,i*PI/2,()=>{
      for(const k of signs){
        for(let j=0;j<3;j++){
          m.box(k*(9.88-j*.8),-21,12.08,.6,59-j*2,.56,zinc,M.unlit);
          m.box(k*(9.88-j*.8),-3,12.4,.21,22-j*2,.2,ice,M.light);
        }
        m.tri([k*8,-10,12.5],[k*16,-6,15],[k*8,-8,13.9],ice,M.light);
      }
    });
    for(let tier=0;tier<7;tier++) {
      const r=11.9-tier*1.48, y=6+tier*3.84;
      const count=11-tier;
      m.cylinder(x,y+1.8,z,r,r*.89,4.6,slate,M.unlit,12);
      for(let dir=0;dir<4;dir++)m.place(x,y,z,dir*PI/2,()=>{
        function point(k,s,depth) {
          const angle=(k/count-.5)*PI;
          return [sin(angle)*r*s,cos(angle)*r*s*.93,r+depth];
        }
        for(let k=0;k<count;k++) {
          m.quad(point(k,1,0),point(k+1,1,0),[point(k+1,1,0)[0],-.1,r],[point(k,1,0)[0],-.1,r],
            k%2?0x38598a:0x2c4370,M.unlit);
          m.quad(point(k,1,.04),point(k+1,1,.04),point(k+1,.939,.04),point(k,.939,.04),ice,M.light);
          m.tri(point(k+.15,.898,.08),point(k+.85,.898,.08),point(k+.5,.609,.08),0xffefd2,M.light);
        }
      });
    }
    mast(m,x,31,z,19,ice);
    m.glow(x,24,z,36,0x598dff,.22);
  }

  function beacon(m,x,z){
    const gold=0xffca71;
    block(m,x,z,42,39,road,-71,slate,3);
    block(m,x,z,34,32,-71,-18,coal,2);
    block(m,x,z,28,25,-18,28,slate,2);
    for(let dir=0;dir<4;dir++)m.place(x,0,z,dir*PI/2,()=>{
      for(let i=-5;i<=5;i++){
        const h=31-1.23*Math.abs(i);
        const depth=dir%2?14:12.5;
        m.box(i*2,-12+h*.5,depth+.11,.55,h+24,.45,zinc,M.unlit);
        m.box(i*2,h*.5+2,depth+.4,.29,h-4,.18,gold,M.light);
      }
    });
    for(let j=0;j<5;j++){
      const y=28+j*4.2,w=23-j*3.6;
      m.box(x,y+2.1,z,w,4.2,w,j%2?brass:0x9b6c3e,M.unlit);
      m.box(x,y+3.84,z,w+.85,.66,w+.85,gold,M.light);
      for(let i=-2;i<=2;i++) m.box(x+w*i*.19,y+1.84,z+w*.5,.5,3.2,.5,pearl,M.light);
    }
    mast(m,x,49,z,28,gold);
    m.glow(x,37,z,46,honey,.44);
  }

  function clock(m) {
    const [x,y,f]=points.tower,z=f-12;
    block(m,x,z,39,37,road,-47,coal,3);
    block(m,x,z,32,29,-47,-19,0x111628,2.4);
    block(m,x,z,25,24,-19,y+14,ink,1.65);
    m.box(x,y-4,f+.41,15,37,.95,0x17203b,M.unlit);
    for(let k of signs)for(let j=0;j<3;j++){
      const h=52-j*4,px=x+k*(8+j*1.14);
      m.box(px,y+15-h*.5-j*2,f+.3,.84,h,1.64,0x795444,M.unlit);
      m.box(px,y+15-h*.5-j*2,f+1.14,.28,h,.18,honey,M.light);
    }
    for(let j=0;j<3;j++){
      m.box(x,y+16+j*2,z,22-j*5,4,19-j*4,j===1?brass:coal,M.unlit);
      m.box(x,y+17+j*2,z,22.5-j*5,.48,19.5-j*4,pearl,M.light);
    }
    for(const i of [-1,0,1]){
      m.box(x+i*3,y-14,f+1,2.26,9,.2,ink,M.unlit);
      for(const k of [-1,1])m.box(x+i*3,y-14+k*2.25,f+1.22,1.56,3.9,.19,i?honey:ice,i?M.light:pulse);
    }
    const r=6.75;
    m.quad([x-r,y-r,f+1.3],[x+r,y-r,f+1.3],[x+r,y+r,f+1.3],[x-r,y+r,f+1.3],pearl,dial);
    mast(m,x,y+22,z,11,honey);
    m.glow(x,y,f+2,12,pearl,.115);
  }

  function suspension(m){
    m.place(12.75,road-1.15,-169,-Math.atan(25.5/110),()=>{
      m.box(0,.4,0,15,1.75,115,slate,M.unlit);
      for(const dir of signs){
        const x=dir*6.75;
        m.box(x,1.58,0,.8,.94,115,zinc,M.unlit);
        m.box(x,2.17,0,.44,.24,115,honey,M.light);
        for(const z of [-34,34]){
          m.box(x,14,z,2.94,38,3.2,slate,M.unlit);
          m.box(x,31,z,2.37,12,2.54,zinc,M.unlit);
          for(const k of signs)m.box(x+k*.86,20,z+1.64,.29,29,.25,pearl,M.light);
          m.cylinder(x,38,z,1.68,.2,4,brass,M.unlit,6);
          m.glow(x,40,z,5,honey,.64);
          m.box(x,40,z,.98,1,.98,honey,M.light);
        }
        const rise=z=>Math.abs(z)<=34?10+25*(z/34)**2:35-1.44*(Math.abs(z)-34);
        for(let i=-22;i<22;i++){
          const a=2.5*i,b=a+2.5;
          m.rod([x,rise(a),a],[x,rise(b),b],.18,pearl,M.light,4);
          m.rod([x,2.25,a],[x,rise(a),a],.092,zinc,M.unlit,3);
          m.box(x,rise(a),a,.55,.53,.55,honey,M.light);
        }
      }
      for(const z of [-34,34]){
        for(const y of [19,31]){
          m.box(0,y,z,14,1.16,2.46,zinc,M.unlit);
          m.box(0,y,z+1.35,14,.24,.29,honey,M.light);
        }
        for(const q of signs)m.rod([-5.8,25+q*5.6,z],[5.8,25-q*5.6,z],.35,slate,M.unlit,4);
      }
    });
  }

  const axis=v=>Math.min(1,Math.max(0,(v-114)/110))*25.5;
  const laneWidth=v=>4.36-Math.min(1,Math.max(0,(v-90)/24))*1.61;

  function ground(m){
    for(const [z,depth] of [[390,1018],[-558,678]]){
      m.box(0,road-3.25,z,1800,6.5,depth,0x141c32,M.unlit);
    }
    m.quad([-900,water,-119],[900,water,-119],[900,water,-219],[-900,water,-219],0x122958,river);
    suspension(m);
    for(const z of [-119,-219]){
      m.box(0,road-.75,z,1700,2,1.8,slate,M.unlit);
      for(let i=-64;i<=64;i++){
        if(Math.abs(i*7-(z===-119?0:25.5))<9)continue;
        m.box(i*7,road+1.55,z,.72,3.46,.72,ink,M.unlit);
        m.box(i*7,road+3.35,z,1.2,1.5,1.2,honey,M.light);
        if(i%2===0)m.glow(i*7,road+4,z,7,honey,.45);
      }
    }
    // Approach to the suspension bridge. Four lanes taper to the narrower
    // river crossing, then continue between towers on the opposite bank.
    for(const [a,b] of [[0,90],[90,114],[114,224],[224,335]]) {
      const strip=(x0,x1,height,c)=>{
        const pt=(v,u)=>[axis(v)+laneWidth(v)*u,road+height,-v];
        m.quad(pt(a,x0),pt(a,x1),pt(b,x1),pt(b,x0),c,M.unlit);
      };
      strip(-2.25,2.25,.146,0x19223c);
      for(const side of signs){
        strip(side*.043,side*.105,.19,0xc39059);
        if(a!==114)strip(side*2.25,side*2.86,.246,0x413550);
      }
    }
    for(let j=0;j<42;j++){
      const v=14+j*7.4;
      for(const k of signs)m.box(axis(v)+laneWidth(v)*k,road+.207,-v,.18,.07,3.1,0x918b83,M.unlit);
    }
    for(const side of signs){
      for(let j=0;j<9;j++){
        const v=13+j*12,x=side*laneWidth(v)*2.44,z=-v;
        m.box(x,road+2.4,z,.28,4.77,.28,ink,M.unlit);
        m.box(x,road+5,z,.75,1.07,.75,pearl,M.light);
        m.glow(x,road+5,z,6,honey,.57);
      }
    }
    for(const z of [-56,-74]){
      for(let j=-6;j<=6;j++)m.box(j*1.55,road+.164,z,.83,.09,3.28,0x97948b,M.unlit);
    }
    // Illuminated arcades and marquees flank the avenue. They pick up the
    // same amber as the suspension cables on the far side of the tracks.
    for(const side of signs){
      for(const z of [-38,-91]){
        const x=side*15.2;
        m.box(side*19.3,road+2.7,z,8.1,5.4,31,ink,M.unlit);
        for(let i=-4;i<=4;i++){
          const v=z+i*3.27;
          m.box(x,road+2.64,v,.24,3.71,2.43,0xd28a42,M.light);
          m.box(x-side*.16,road+3.51,v,.13,.22,2.58,ink,M.unlit);
          m.box(x-side*.17,road+2.64,v,.14,4.15,.16,ink,M.unlit);
          m.box(x-side*.46,road+2.71,v+1.59,.95,5.67,.61,slate,M.unlit);
        }
        m.box(side*15.05,road+5.77,z,2.75,1.12,32,ink,M.unlit);
        for(const dy of [5.35,6.22])m.box(side*13.64,road+dy,z,.18,.17,32,honey,M.light);
        m.box(side*13.01,road+4.92,z,5.03,.55,8.66,0x492539,M.unlit);
        for(let j=0;j<5;j++)m.box(side*13.01,road+5.21,z+(j-2)*1.7,5.06,.13,.58,brass,M.unlit);
        m.box(side*10.53,road+4.81,z,.21,.24,8.72,pearl,M.light);
      }
    }
    // Elevated double girder railway. The columns sit outside the motor lanes.
    m.box(0,railY-1.18,railZ,870,1.84,5.31,ink,M.unlit);
    for(const k of signs) {
      m.box(0,railY-.12,railZ+k*.91,870,.26,.23,zinc,M.unlit);
      m.box(0,railY-.97,railZ+k*2.69,870,.16,.15,brass,M.unlit);
    }
    for(let i=-16;i<=16;i++) {
      const x=i*23+11.5;
      m.box(x,road+5,railZ,1,10,2.7,coal,M.unlit);
      for(const k of signs)m.rod([x,road+4,railZ],[x+k*4.8,railY-1.5,railZ],.64,slate,M.unlit,4);
      m.box(x,railY,railZ+2.55,.59,.42,.61,honey,M.light);
    }
  }

  function build(m) {
    let seed=19380214;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    ground(m);
    clock(m);
    silversmith(m,-53,-244);
    beacon(m,-22,-428);
    // Preserve a clear view down Sixth Avenue, across the crossing and toward
    // the signal. The two river banks follow independent city grids.
    for(let i=-15;i<=15;i++)for(let j=-16;j<=15;j++){
      const north=j<=-3;
      const z=north?-243+(j+3)*49:j===-2?-91:j===-1?-39:j===0?0:41+(j-1)*49;
      const x=north?i*51:i*51+(i>=0?34:17);
      if(!j&&Math.abs(x)<38)continue;
      if(north && j===-3 && (i===-1||i===2))continue;
      if(north && j===-7 && (i===-1||i===0))continue;
      const dist=hypot(x,z);
      if(dist>810)continue;
      const w=25+random()*13,d=j===0?26:25+random()*(j===-1||j===-2?8:13);
      const cx=x+(random()-.5)*4,cz=z+(random()-.5)*4;
      let top=road+38+random()**1.35*153;
      if(dist>420)top+=random()*40;
      if(dist<130)top=-42-random()*79;
      if(z<0 && Math.abs(x/z)<.69){
        if(!north)top=-80-random()*36;
        else if(j===-3)top=-41-random()*48;
        else {
          const scale=x/-z;
          if(Math.abs(scale-.24)<.16||Math.abs(scale+.055)<.086||Math.abs(scale+.22)<.07)top=Math.min(top,-17);
          else top=Math.min(top,-16+random()*52);
        }
      }
      // Articulated silhouettes on the far bank break up the low skyline.
      if(j===-4&&i===-3)top=32;
      if(j===-5&&i===-2)top=22;
      if(j===-9&&i===1)top=50;
      if(j===-8&&i===3)top=19;
      if(j===-6&&i===4)top=39;
      if(j===-8&&i===-6)top=70;
      if(j===-2&&i===-2)top=-18;
      if(j===-1||j===-2){
        // Several narrower apartment blocks on the low side of the river.
        tower(m,cx,cz-8.4,w,d*.47,top,random);
        tower(m,cx,cz+8.4,w*.93,d*.43,Math.min(top+13,2),random);
      }else tower(m,cx,cz,w,d,top,random);
    }
  }

  function traffic(m,t) {
    const colors=[0x682839,0x1a1c2d,0xcd7626,0x162746,0x426a6b,0x231e39,0xa3541d];
    const flat=(x,y,z,w,d,c,light=false)=>{
      const l=x-w*.5,r=x+w*.5,b=z+d*.5,f=z-d*.5;
      m.quad([l,y,b],[r,y,b],[r,y,f],[l,y,f],c,light?M.light:M.unlit);
    };
    // The two carriageways travel in opposite directions. Lanes have slightly
    // offset flow and uneven but constant spacing so cars cannot pass through one another.
    for(const dir of signs)for(let lane=0;lane<2;lane++){
      const count=lane?18:16;
      for(let j=0;j<count;j++){
        const f=(j+.22*sin(j*2.3+dir*lane))/count;
        const v=dir>0?((f+.037*t+lane*.004*t)%1)*334:(1-(f+.035*t+lane*.004*t)%1)*334;
        const yaw=-Math.atan2(axis(v+3)-axis(v-3),6)+(dir<0?PI:0);
        const x=axis(v)+dir*laneWidth(v)*(.5+lane);
        m.place(x,road+1.07,-v,yaw,()=>{
          const color=colors[(j*3+lane+dir+1)%colors.length];
          flat(0,-.76,.38,2.39,5.38,ink);
          m.box(0,-.28,0,1.97,1.12,4.9,color,M.unlit);
          flat(0,.31,.31,1.91,2.88,ink);
          flat(0,.60,.45,1.73,1.92,color);
          m.quad([-.86,.60,-.51],[.86,.60,-.51],[.94,.31,-1.10],[-.94,.31,-1.10],zinc,M.unlit);
          for(const side of signs){
            flat(side*.72,.32,-2.13,.54,.53,pearl,true);
            flat(side*.72,.32,2.13,.55,.39,ruby,true);
          }
          m.glow(0,.6,-2.65,2.51,pearl,.59);
          m.glow(0,.41,2.45,1.79,ruby,.52);
        });
      }
    }
    const head=(t*18+238)%610-226;
    for(let j=0;j<6;j++) {
      const x=head-14.6*j;
      m.box(x,railY+1.96,railZ,14.26,3.53,3.69,0x182644,M.unlit);
      m.box(x,railY+3.78,railZ,13.94,.33,3.21,0x3c4e72,M.unlit);
      m.box(x,railY+4.02,railZ,8.48,.25,1.39,slate,M.unlit);
      for(let k=-4;k<=4;k++){
        const l=x+1.47*k-.54,r=l+1.08,z=railZ+1.87;
        m.quad([l,railY+1.54,z],[r,railY+1.54,z],[r,railY+2.87,z],[l,railY+2.87,z],(k+j)%3?honey:pearl,M.light);
      }
      if(j===0||j===5){
        const c=j===0?pearl:ruby,dx=j===0?7.2:-7.2;
        m.box(x+dx,railY+2,railZ,.34,.8,1.28,c,M.light);
        m.glow(x+dx,railY+2.55,railZ,6,c,.66);
      }
    }
    // Tug and low passenger launches pass beneath the suspension bridge.
    for(let j=0;j<3;j++){
      const x=((t*(3.1+j)+214*j+375)%850-425)*(j===1?-1:1),z=-147-20*j;
      const dir=j===1?-1:1;
      for(const k of signs){
        const bow=[x+10*dir,water+.78,z];
        if(k===1)m.tri(bow,[x+dir*7.81,water+1.48,z+k*1.97],[x+dir*7.81,water+1.48,z-k*1.97],ink,M.unlit);
        m.tri([x-dir*8,water+.2,z+k*1.78],[x-dir*21,water+.2,z+k*4.35],[x-dir*14,water+.2,z+k*2.23],0x547eb3,M.unlit);
      }
      m.box(x,water+.73,z,16.1,1.63,4.05,ink,M.unlit);
      m.box(x,water+2.13,z,10,1.28,3.43,pearl,M.light);
      m.box(x,water+3,z,10.66,.54,3.74,slate,M.unlit);
      m.box(x,water+4,z,1.32,2.07,1.09,ink,M.unlit);
    }
  }
  return {build,traffic,points};
})();
if(typeof module!=='undefined')module.exports=City;
