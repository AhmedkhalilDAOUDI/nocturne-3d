'use strict';

// The rigged cast: loads tools/cast output, poses 53 bones per person and drives gait, hands and faces.
const Actors = (() => {
  const {sin,cos,abs,min,max,hypot,PI,sqrt,exp}=Math;
  const {add,sub,mul,dot,cross,unit,clamp,mix,lerp,delta}=Vec;
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  const COLUMNS=192, ROWS=16;
  const data=new Float32Array(COLUMNS*ROWS*4);
  let bones=[], index={}, people={};

  // Rotations are 3×3, stored as three column vectors.
  const I=[[1,0,0],[0,1,0],[0,0,1]];
  const apply=(m,v)=>[m[0][0]*v[0]+m[1][0]*v[1]+m[2][0]*v[2],m[0][1]*v[0]+m[1][1]*v[1]+m[2][1]*v[2],m[0][2]*v[0]+m[1][2]*v[1]+m[2][2]*v[2]];
  const undo=(m,v)=>[dot(m[0],v),dot(m[1],v),dot(m[2],v)];
  const join=(a,b)=>[apply(a,b[0]),apply(a,b[1]),apply(a,b[2])];
  const flipped=m=>[[m[0][0],m[1][0],m[2][0]],[m[0][1],m[1][1],m[2][1]],[m[0][2],m[1][2],m[2][2]]];
  const spin=(axis,t)=>{
    const [x,y,z]=axis,c=cos(t),s=sin(t),k=1-c;
    return [[c+x*x*k,x*y*k+z*s,x*z*k-y*s],[x*y*k-z*s,c+y*y*k,y*z*k+x*s],[x*z*k+y*s,y*z*k-x*s,c+z*z*k]];
  };
  const euler=(x=0,y=0,z=0)=>join(spin([0,1,0],y),join(spin([1,0,0],x),spin([0,0,1],z)));
  function between(a,b) {
    const d=clamp(dot(a,b),-1,1);
    if(d>.99999)return I;
    let axis=cross(a,b);
    if(hypot(...axis)<1e-5)axis=cross(a,[1,0,0]);
    return spin(unit(axis),Math.acos(d));
  }
  const frame=(z,y)=>{const f=unit(z),r=unit(cross(y,f));return [r,cross(f,r),f];};
  // How far a rotation turns about one axis.
  function twist(m,axis) {
    const w=sqrt(max(0,1+m[0][0]+m[1][1]+m[2][2]))/2;
    if(w<1e-3)return 0;
    const v=[(m[1][2]-m[2][1])/(4*w),(m[2][0]-m[0][2])/(4*w),(m[0][1]-m[1][0])/(4*w)];
    return 2*Math.atan2(dot(v,axis),w);
  }

  class Actor {
    constructor(id,info,row) {
      Object.assign(this,{id,info,row,J:info.joints,height:info.height});
      this.pos=[0,0,0];this.yaw=0;this.goal=null;this.speed=0;this.phase=0;this.talk=0;this.voice=0;
      this.look=null;this.gaze=[0,0];this.smile=0;this.stage='idle';this.clock=row*3.7;
      this.blink=1+row*.61;this.hands={};this.rot=bones.map(()=>I);
      this.m=bones.map(()=>({r:I,p:[0,0,0]}));this.root={r:I,p:[0,0,0]};
      this.lift=0;this.lean=[0,0,0];
      const at=n=>this.J[index[n]];
      this.rest={};
      for(const s of ['L','R']) {
        const fingers=unit(sub(at('f3'+s),at('hand'+s))), across=unit(sub(at('f2'+s),at('f5'+s)));
        // Palm normal, thumb side first, mirrored for the left hand.
        const palm=unit(s==='L'?cross(fingers,across):cross(across,fingers));
        this.rest[s]={arm:unit(sub(at('fore'+s),at('arm'+s))),fore:unit(sub(at('hand'+s),at('fore'+s))),
          upper:hypot(...sub(at('fore'+s),at('arm'+s))),lower:hypot(...sub(at('hand'+s),at('fore'+s))),
          fingers,palm,across,thigh:unit(sub(at('shin'+s),at('thigh'+s))),shin:unit(sub(at('foot'+s),at('shin'+s))),
          long:hypot(...sub(at('shin'+s),at('thigh'+s))),calf:hypot(...sub(at('foot'+s),at('shin'+s))),
          grip:Math.min(.09,hypot(...sub(at('f3'+s),at('hand'+s))))};
      }
    }
    joint(name){return this.J[index[name]];}
    set(name,r){this.rot[index[name]]=r;}
    solve(name) {
      const i=index[name],parent=bones[i][1],a=parent<0?{r:I,p:[0,0,0]}:this.m[parent];
      const J=this.J[i], r=join(a.r,this.rot[i]);
      const p=add(a.p,apply(a.r,J)); // Joint position in model space
      return this.m[i]={r,p:sub(p,apply(r,J)),j:p};
    }
    // Two-segment reach. Hinge direction comes from a pole vector.
    reach(up,low,end,target,pole,a,b,ra,rb) {
      const S=this.solve(up).j, to=sub(target,S), d=clamp(hypot(...to),abs(a-b)+.001,(a+b)*.9995), dir=unit(to);
      const x=(a*a-b*b+d*d)/(2*d), h=sqrt(max(0,a*a-x*x));
      const side=unit(sub(pole,mul(dir,dot(pole,dir))));
      const E=add(S,add(mul(dir,x),mul(side,h))), T=add(S,mul(dir,d));
      const P=this.m[bones[index[up]][1]].r;
      this.set(up,between(ra,undo(P,unit(sub(E,S)))));this.solve(up);
      this.set(low,between(rb,undo(this.m[index[up]].r,unit(sub(T,E)))));this.solve(low);
    }
    arm(s,h) {
      const R=this.rest[s], k=s==='L'?1:-1;
      let target=h.at;
      const face=h.fingers?frame(h.fingers,h.palm):null;
      if(face)target=sub(target,mul(face[2],h.wrist??R.grip)); // the target is the middle of the palm
      this.reach('arm'+s,'fore'+s,'hand'+s,target,h.pole||[k*.55,-.5,-.65],R.upper,R.lower,R.arm,R.fore);
      const P=this.m[index['fore'+s]].r;
      let hand=euler(h.flex||0,0,0);
      if(face) {
        const bind=frame(R.fingers,R.palm);
        hand=join(flipped(P),join(face,flipped(bind)));
      }
      const half=twist(hand,R.fore)*.55, roll=spin(R.fore,half);
      this.set('twist'+s,roll);this.solve('twist'+s);
      this.set('hand'+s,join(flipped(roll),hand));this.solve('hand'+s);
      this.fingers(s,h.grip??.28,h.thumb);
    }
    fingers(s,grip,thumb=grip) {
      const R=this.rest[s], axis=unit(cross(R.fingers,R.palm));
      for(const f of [2,3,4,5]) {
        const g=Array.isArray(grip)?grip[f-2]:grip*(1+.08*(f-3)), t=spin(axis,g*1.42), u=spin(axis,g*1.75);
        this.set('f'+f+s,t);this.solve('f'+f+s);this.set('g'+f+s,u);this.solve('g'+f+s);
      }
      this.set('thumb'+s,spin(unit(add(R.fingers,mul(R.palm,.3))),(s==='L'?-1:1)*thumb*.5));this.solve('thumb'+s);
      this.set('thumbTip'+s,spin(axis,thumb*.5));this.solve('thumbTip'+s);
    }
    leg(s,ankle,pitch,pole=[(s==='L'?1:-1)*.14,0,1]) {
      const R=this.rest[s];
      this.reach('thigh'+s,'shin'+s,'foot'+s,ankle,pole,R.long,R.calf,R.thigh,R.shin);
      const P=this.m[index['shin'+s]].r;
      this.set('foot'+s,join(flipped(P),euler(pitch,0,0)));this.solve('foot'+s);
      this.set('toe'+s,euler(min(0,-pitch*.8),0,0));this.solve('toe'+s);
    }
    // World position of a point fixed to a bone in the bind pose.
    point(name,offset=[0,0,0]) {
      const i=index[name],m=this.m[i],q=add(m.p,apply(m.r,add(this.J[i],offset)));
      return add(this.root.p,apply(this.root.r,q));
    }
    model(p){return add(this.root.p,apply(this.root.r,p));}
    face(target,dt,rate=7){this.yaw+=delta(this.yaw,target)*(1-exp(-dt*rate));}

    update(dt,world) {
      this.clock+=dt;
      const t=this.clock, pose=Poses[this.stage]||Poses.idle;
      const talking=this.talk?1:0;
      this.voice+=(talking-this.voice)*(1-exp(-dt*6));
      this.root={r:spin([0,1,0],this.yaw),p:[this.pos[0],this.pos[1],this.pos[2]]};
      const body={hips:[0,0,0],hipTurn:[0,0,0],waist:[0,0,0],chest:[0,0,0],neck:[0,0,0],head:[0,0,0],hands:{},feet:{},smile:.18};
      const breath=sin(t*1.45);
      body.chest[0]+=breath*.010;body.neck[0]-=breath*.006;
      const ankleY=this.joint('footL')[1];
      for(const s of ['L','R']) {
        const j=this.joint('foot'+s);
        body.feet[s]={at:[j[0]*.82,ankleY,j[2]],pitch:0};
      }
      if(this.speed>.03)walk(this,body,dt);
      else {
        this.phase=0;
        pose(this,body,t,world);
      }
      this.voice>.01&&speak(this,body,t);
      // Gaze is shared between the eyes, head and neck.
      let gx=0,gy=0;
      if(this.look) {
        const eye=this.model(add(this.joint('head'),[0,.09,0])), d=undo(this.root.r,sub(this.look,eye));
        gx=clamp(Math.atan2(d[0],d[2]),-1.15,1.15);gy=clamp(-Math.atan2(d[1],hypot(d[0],d[2])),-.5,.5);
        if(abs(Math.atan2(d[0],d[2]))>2.1)gx=gy=0;
      }
      const g=1-exp(-dt*4.2);
      this.gaze[0]+=(gx-this.gaze[0])*g;this.gaze[1]+=(gy-this.gaze[1])*g;
      const [yaw,tip]=this.gaze;
      body.neck[1]+=yaw*.32;body.head[1]+=yaw*.42;body.neck[0]+=tip*.3;body.head[0]+=tip*.42;
      this.rot.fill(I);
      this.lift+=((body.hips[1])-this.lift)*(this.settled?1-exp(-dt*12):1);this.settled=true;
      this.rot[index.hips]=euler(...body.hipTurn);
      this.solve('hips');
      const h=this.m[index.hips];h.p=add(h.p,[body.hips[0],this.lift,body.hips[2]]);h.j=add(h.j,[body.hips[0],this.lift,body.hips[2]]);
      for(const n of ['waist','chest','neck','head']){this.set(n,euler(...body[n]));this.solve(n);}
      this.faceRig(body,t,dt);
      for(const s of ['L','R']) {
        this.set('clav'+s,euler(0,0,(s==='L'?1:-1)*(body['shrug'+s]||0)));this.solve('clav'+s);
        this.arm(s,this.ease(s,body.hands[s]||relaxed(this,s,body),dt));
        const f=body.feet[s];this.leg(s,f.at,f.pitch,f.pole);
      }
      this.write();
    }
    // Hands glide between poses instead of snapping.
    ease(s,h,dt) {
      const now=this.hands[s], k=h.snap||!now?1:1-exp(-dt*(h.rate||9));
      const pole=h.pole||[(s==='L'?1:-1)*.55,-.5,-.65], fingers=h.fingers||[0,-1,.12], palm=h.palm||[(s==='L'?-1:1),0,-.1];
      if(!now||k===1)return this.hands[s]={at:h.at,pole,fingers,palm,grip:h.grip??.28,thumb:h.thumb??(Array.isArray(h.grip)?.3:h.grip??.28),wrist:h.wrist};
      const grip=(a,b)=>Array.isArray(a)||Array.isArray(b)?[0,1,2,3].map(i=>mix(Array.isArray(a)?a[i]:a,Array.isArray(b)?b[i]:b,k)):mix(a,b,k);
      return this.hands[s]={at:lerp(now.at,h.at,k),pole:lerp(now.pole,pole,k),fingers:lerp(now.fingers,fingers,k),palm:lerp(now.palm,palm,k),
        grip:grip(now.grip,h.grip??.28),thumb:mix(now.thumb,h.thumb??(Array.isArray(h.grip)?.3:h.grip??.28),k),wrist:h.wrist};
    }
    faceRig(body,t,dt) {
      if((this.blink-=dt)<-.16)this.blink=1.6+((t*7.31+this.row)%1)*3.6;
      const shut=this.blink<0?sin(clamp(-this.blink/.16,0,1)*PI):0;
      const open=this.voice*clamp(.10+.20*(sin(t*11.3)*sin(t*7.1+this.row))+.10*sin(t*17.7),0,.34)+(body.jaw||0);
      this.set('jaw',euler(open*.62,0,0));this.solve('jaw');
      const grin=(body.smile+this.voice*.12)*(1+.2*sin(t*.43+this.row)), brow=(body.brow||0)+this.voice*.5*max(0,sin(t*1.9+this.row));
      for(const s of ['L','R']) {
        const k=s==='L'?1:-1;
        this.set('lid'+s,euler(max(.0,shut*.82+(body.lids??.07)+this.gaze[1]*.25),0,0));this.solve('lid'+s);
        this.set('eye'+s,euler(this.gaze[1]*.4,this.gaze[0]*.3+(body.glance||0),0));this.solve('eye'+s);
        const b=this.solve('brow'+s);b.p=add(b.p,apply(b.r,[0,brow*.0045,0]));
        const m=this.solve('smile'+s);m.p=add(m.p,apply(m.r,[k*.006*grin,.0085*grin,-.002*grin]));
      }
    }
    write() {
      const at=this.row*COLUMNS*4;
      for(let i=0;i<bones.length;i++) {
        const m=this.m[i],r=join(this.root.r,m.r),p=add(this.root.p,apply(this.root.r,m.p)),o=at+i*12;
        for(let k=0;k<3;k++){data[o+k*4]=r[0][k];data[o+k*4+1]=r[1][k];data[o+k*4+2]=r[2][k];data[o+k*4+3]=p[k];}
      }
    }
    // Column-major matrix for a prop authored around its grip, in model space.
    prop(p,z,y) {
      const f=frame(z,y),r=join(this.root.r,f),q=this.model(p);
      return new Float32Array([...r[0],0,...r[1],0,...r[2],0,...q,1]);
    }
  }

  function relaxed(a,s,body,swing=0,bend=.12) {
    const k=s==='L'?1:-1, S=a.joint('arm'+s), R=a.rest[s], hang=(R.upper+R.lower)*.985;
    const w=a.info.garment?.10:.09;
    return {at:[S[0]+k*(w-.02)+body.hips[0],S[1]-hang*cos(swing)*(1-bend*.12)-.02+a.lift,S[2]+hang*sin(swing)+.035+bend*.12],wrist:0,
      pole:[k*.35,0,-1],fingers:[k*-.04,-1,.10+swing*.5],palm:[-k,-.05,-.12],grip:.26};
  }
  function walk(a,b,dt) {
    const run=smooth(2.1,3.4,a.speed), leg=a.rest.L.long+a.rest.L.calf;
    const cadence=mix(.93,1.42,run)*sqrt(.95/leg)*mix(.72,1,smooth(.1,1.5,a.speed)), stride=a.speed/cadence, woman=!a.info.garment;
    a.phase=(a.phase+dt*cadence)%1;
    const p=a.phase*2*PI, ankle=a.joint('footL')[1], stance=mix(.61,.44,run), reach=min(stride*stance,leg*.92);
    b.hips=[sin(p)*.018,-.028-.014*run+cos(2*p+.4)*(.014+.018*run),0];
    b.hipTurn=[.03+run*.10,sin(p)*(woman?.13:.08),sin(p)*(woman?.055:.028)];
    b.waist=[.01+run*.05,-sin(p)*.05,-sin(p)*(woman?.045:.02)];b.chest=[.0+run*.03,-sin(p)*.13,-sin(p)*.012];
    b.neck=[-.02-run*.06,sin(p)*.03,0];b.head=[-run*.05,sin(p)*.03,0];
    for(const s of ['L','R']) {
      const k=s==='L'?1:-1, u=(a.phase+(s==='L'?0:.5))%1, x=k*(woman?.038:.075);
      let z,y=0,pitch;
      if(u<stance){const v=u/stance;z=reach*(.5-v);pitch=mix(-.26,0,smooth(0,.18,v))+.62*smooth(.62,1,v);y=.075*smooth(.66,1,v);}
      else {const v=(u-stance)/(1-stance);z=reach*(-.5+smooth(0,1,v));y=mix(.075,0,smooth(.4,1,v))+sin(v*PI)*(.05+.11*run);pitch=mix(.62,-.26,smooth(.05,.85,v));}
      b.feet[s]={at:[x,ankle+y,z+.0],pitch,pole:[k*.05,0,1]};
      const swing=-cos((u-.04)*2*PI)*mix(.36,.5,run)*clamp(a.speed/1.5,.3,1);
      const h=relaxed(a,s,b,swing+.05-run*.2,.4+run*1.5);
      if(run>.1){h.at[1]+=run*.10;h.at[2]+=run*.04;h.fingers=[0,-1+run,.2+run];h.grip=.26+run*.3;}
      h.rate=26;b.hands[s]=h;
    }
  }
  function speak(a,b,t) {
    const v=a.voice, q=a.row*1.7;
    b.head[0]+=v*(.045*sin(t*2.3+q)+.02*sin(t*5.1));b.head[2]+=v*.045*sin(t*1.1+q);b.head[1]+=v*.06*sin(t*.83+q);
    b.chest[1]+=v*.03*sin(t*.9+q);
    const free=a.gesture;
    if(!free||b.hands[free]?.busy)return;
    const k=free==='L'?1:-1, wave=smooth(-.15,.5,sin(t*.72+q)), S=a.joint('chest');
    if(wave<.05)return;
    const from=b.hands[free]||relaxed(a,free,b);
    const to=[k*(.27+.05*sin(t*1.7)),S[1]+.02+.05*sin(t*2.1+q),.30+.04*sin(t*1.3)];
    b.hands[free]={at:lerp(from.at,to,wave*v),pole:[k*.7,-.6,-.4],fingers:[k*.35,.35+.2*sin(t*1.9),1],palm:[-k*.35,.9,-.2],grip:.22+.1*sin(t*1.5),rate:6};
  }

  const near=(a,s,x,y,z,o)=>({at:[x,y,z],...o});
  const Poses={
    idle(a,b,t) {
      const w=sin(t*.37+a.row);
      b.hips=[w*.016,-.012,0];b.hipTurn=[0,.03*w,w*.022];b.waist=[0,0,-w*.022];b.chest[2]-=w*.008;b.head[2]+=w*.02;
      b.feet.L.at[2]+=.03;b.feet.R.at[2]-=.02;
      if(!a.info.garment) { // one hand settles on the hip
        const h=a.joint('hips');b.hands.L=near(a,'L',.185+w*.016,h[1]+.085,.045,{pole:[1,.0,-.55],fingers:[-.5,-.45,.75],palm:[-1,-.1,-.4],grip:.2,wrist:.05});
      }
    },
    celeste(a,b,t) {
      const w=sin(t*.5);
      b.hips=[.022*w+.012,-.014,0];b.hipTurn=[0,.07,.04+.02*w];b.waist=[0,0,-.04-.02*w];b.chest[1]=.05;b.smile=.5;
      const c=a.joint('chest'), sip=smooth(.93,.99,sin(t*.21));
      a.held=[-.215+.09*sip,c[1]+.205+.085*sip,.235-.04*sip];
      b.hands.R=near(a,'R',...a.held,{pole:[-.7,-.8,-.1],fingers:[.75,.25,.6],palm:[.35,-.1,.95],grip:.42,busy:true,wrist:.075});
      a.tip=.55*sip;
    },
    reed(a,b,t) {
      const w=sin(t*.29);
      b.hips=[-.03,-.012,0];b.hipTurn=[0,-.05,-.03+.008*w];b.waist=[.01,0,.03];b.chest[1]=.04;b.smile=.02;b.head[0]=.05;b.brow=-.5;
      const h=a.joint('hips'), hat=smooth(.95,.985,sin(t*.23+1));
      b.hands.L=near(a,'L',.215,h[1]+.0,.075,{pole:[.8,0,-1],fingers:[-.25,-1,.2],palm:[-1,0,-.1],grip:.3,wrist:.03,busy:true});
      b.hands.R=near(a,'R',-.215,h[1]+.0,.075,{pole:[-.8,0,-1],fingers:[.25,-1,.2],palm:[1,0,-.1],grip:.3,wrist:.03});
      if(hat>.02){const e=a.joint('head');b.hands.R=near(a,'R',mix(-.21,-.10,hat),mix(h[1],e[1]+.165,hat),mix(.07,.215,hat),{pole:[-1,-.4,.1],fingers:[.55,.8,.1],palm:[.2,-.1,-1],grip:.35,rate:7,busy:true});b.head[0]+=.1*hat;}
      b.feet.R.at[2]+=.10;b.feet.R.at[0]-=.03;
    },
    nell(a,b,t) {
      const shot=smooth(.90,.97,sin(t*.31)), c=a.joint('chest'), e=a.joint('eyeL');
      b.hips=[.02,-.012,0];b.hipTurn=[0,0,.03];b.waist=[0,0,-.03];b.smile=.45;b.head[0]+=.06*shot;
      a.held=[0,mix(c[1]+.075,e[1]-.005,shot),mix(.265,.225,shot)];a.shot=shot;
      for(const [s,k] of [['L',1],['R',-1]])b.hands[s]=near(a,s,k*.078,a.held[1]-.022,a.held[2]-.01,{pole:[k*.9,-1,-.2],fingers:[-k*.42,.35,.85],palm:[-k,.15,-.1],grip:.55,busy:true,rate:10});
    },
    oscar(a,b,t) {
      const w=sin(t*.33);
      b.hips=[.012*w,-.014,0];b.waist=[.03,0,0];b.chest[0]+=.035;b.neck[0]-=.03;b.smile=.4;
      a.held=[-.275,a.height*.505,.17];
      b.hands.R=near(a,'R',a.held[0],a.held[1]+.022,a.held[2]-.012,{pole:[-.5,.1,-1],fingers:[.18,-.35,.9],palm:[0,-1,-.3],grip:.62,busy:true});
      const h=a.joint('hips');b.hands.L=near(a,'L',.03,h[1]+.135,-.225,{pole:[1,.1,-.7],fingers:[-1,.1,-.1],palm:[0,.1,-1],grip:.35});
    },
    leo(a,b,t,world) {
      const beat=(world?.beat??t)*PI, w=sin(beat*.5), play=1-a.voice;
      b.hips=[.026*w,-.024+.010*cos(beat),0];b.hipTurn=[0,.05*w,.03*w];b.waist=[-.03-.05*play*abs(w),0,-.03*w];b.chest[0]-=.03*play;b.chest[1]=.05*w;
      b.head[0]=(.06+.05*sin(beat*.5+.6))*play;b.smile=.1+.4*a.voice;b.lids=.42*play;b.brow=.8*play;b.jaw=.03*play;
      b.feet.L.at[2]+=.07;b.feet.L.at[0]+=.035;b.feet.R.at[0]-=.035;b.feet.R.pitch=.12*max(0,sin(beat));
      // The mouthpiece meets the lips while he plays and drops to the chest while he talks.
      const e=a.joint('head'),k=a.voice;
      const mouth=a.mouth||[0,e[1]+.02,.15];
      a.held=lerp([mouth[0]*.6,mouth[1]-.004,mouth[2]+.006],[.02,mouth[1]-.17,mouth[2]+.075],k);
      a.tilt=mix(.16+.06*w*play,.36,k);
      const f=frame([-.18,-.12-a.tilt*.2,1],[0,1,.18+a.tilt*.7]);a.saxFrame=f;
      const on=(x,y,z)=>add(a.held,apply(f,[x,y,z]));
      const pat=i=>.46+.22*max(0,sin((world?.beat??t)*PI*2*(1+i%2)+i*1.9))*play;
      b.hands.L=near(a,'L',...on(.075,-.225,.205),{pole:[.9,-.75,.1],fingers:[-.75,-.1,.55],palm:[-.5,.1,-.85],grip:[pat(0),pat(1),pat(2),.5],thumb:.2,busy:true,rate:20});
      b.hands.R=near(a,'R',...on(.03,-.47,.232),{pole:[-1,-.5,-.25],fingers:[.8,-.12,.5],palm:[.5,.1,-.85],grip:[pat(3),pat(4),pat(5),.5],thumb:.2,busy:true,rate:20});
    },
    may(a,b,t,world) {
      const beat=world?.beat??t, w=sin(beat*PI*.5);
      const seat=a.seat||.50, drop=seat+.085-a.joint('thighL')[1];
      b.hips=[0,drop,0];b.hipTurn=[-.05,0,0];b.waist=[.08,.02*w,0];b.chest[0]+=.05;b.chest[1]+=.05*w;b.head[0]+=.08+.03*w;b.head[2]+=.05*w;b.smile=.42;b.lids=.16*(1-a.voice);
      for(const [s,k] of [['L',1],['R',-1]]) {
        b.feet[s]={at:[k*.075,a.joint('footL')[1]+(s==='R'?.012*max(0,sin(beat*PI)):0),.43+(s==='R'?.05:-.03)],pitch:0,pole:[k*.05,1,.4]};
        const step=s==='L'?.5:1, u=beat*step+(s==='L'?.3:0), i=Math.floor(u), f=u-i;
        const roam=n=>.5+.5*sin(n*2.4+k*1.3), x=k*(.13+.27*mix(roam(i-1),roam(i),smooth(0,.35,f)));
        const dip=exp(-(((f-.4)/.12)**2))*.018;
        const key=n=>.30+.14*max(0,sin(beat*PI*2+n*1.7+k));
        b.hands[s]=near(a,s,x,(a.keys||.775)+.048-dip,a.reachKeys||.40,{pole:[k*.9,-.55,-.35],fingers:[-k*.10,-.18,1],palm:[0,-1,-.12],grip:[key(0),key(1),key(2),key(3)],thumb:.1,busy:true,rate:18});
      }
    },
    otto(a,b,t) {
      const c=a.joint('chest'), w=sin(t*3.1);
      b.hips=[.012*sin(t*.4),-.012,0];b.waist=[.05,0,0];b.chest[0]+=.03;b.smile=.5;b.head[0]+=.05;
      a.held=[.085,c[1]-.045,.30];
      b.hands.L=near(a,'L',.115,c[1]-.055,.275,{pole:[.9,-1,-.2],fingers:[-.65,.2,.8],palm:[-.65,.25,-.55],grip:.55,busy:true});
      b.hands.R=near(a,'R',-.005+.022*cos(t*3.1),c[1]+.045+.022*w,.325,{pole:[-1,-.9,0],fingers:[.8,-.25,.45],palm:[.25,-.75,-.4],grip:.5,busy:true,rate:16});
    },
    vera(a,b,t) {
      const c=a.joint('chest'), h=a.joint('hips'), w=sin(t*.31), rest=(a.rail||.93)+.03;
      b.hips=[.016*w,-.012,0];b.hipTurn=[0,0,.03*w];b.waist=[.07,0,-.02*w];b.smile=.12;b.brow=.4;b.lids=.12;
      b.hands.L=near(a,'L',.27,rest,.31,{pole:[1,-.2,-.6],fingers:[-.2,-.12,1],palm:[0,-1,-.1],grip:.12,busy:true});
      const turn=smooth(.2,.9,sin(t*.6));
      b.hands.R=near(a,'R',mix(-.26,-.12,turn),rest+.012+.05*turn,mix(.31,.38,turn),{pole:[-1,-.2,-.6],fingers:[.2,-.12,1],palm:[.1,-1,.1],grip:.12+.3*turn});
    },
    seated(a,b,t) {
      const w=sin(t*.4), seat=a.seat||.47, drop=seat+.09-a.joint('thighL')[1];
      b.hips=[0,drop,-.02];b.hipTurn=[-.14,0,0];b.waist=[.02,0,0];b.head[1]+=.05*w;b.smile=.35;
      for(const [s,k] of [['L',1],['R',-1]]){
        b.feet[s]={at:[k*(a.info.garment?.13:.06),a.joint('footL')[1],.46-(s==='L'?.05:0)],pitch:0,pole:[k*.12,1,.4]};
        b.hands[s]=near(a,s,k*.13,seat+.175,.27,{pole:[k,-.3,-.5],fingers:[-k*.35,-.25,1],palm:[0,-1,0],grip:.25});
      }
    },
    singer(a,b,t,world) {
      const beat=(world?.beat??t)*PI,w=sin(beat*.5),c=a.joint('chest');
      b.hips=[.03*w,-.014,0];b.hipTurn=[0,.06*w,.045*w];b.waist=[0,0,-.045*w];b.head[2]+=.06*sin(beat*.25);b.head[0]-=.05;b.smile=.4;
      b.jaw=.10+.12*max(0,sin(beat*.5)*sin(beat*1.5));b.lids=.18;
      b.hands.R=near(a,'R',-.045,c[1]+.12,.29,{pole:[-1,-.8,0],fingers:[.3,.8,.4],palm:[.7,0,-.6],grip:.55,busy:true});
      const o=.5+.5*sin(beat*.25);b.hands.L=near(a,'L',.24+.14*o,c[1]-.05+.13*o,.27,{pole:[.8,-.9,-.2],fingers:[.5,.35,.8],palm:[-.3,.9,-.2],grip:.2,busy:true,rate:4});
    },
    gaze(a,b,t) { // looking out through the glass
      Poses.idle(a,b,t);b.head[0]-=.04;
      if(a.info.garment){const h=a.joint('hips');for(const [s,k] of [['L',1],['R',-1]])b.hands[s]=near(a,s,k*.205,h[1]+.0,.07,{pole:[k*.8,0,-1],fingers:[-k*.25,-1,.2],palm:[-k,0,-.1],grip:.3,wrist:.03});}
    }
  };

  const loadImage=async path=>{const i=new Image();i.src=mediaURL(path);await i.decode();return i;};
  async function load(stage,progress=()=>{}) {
    const raw=await (await fetch(mediaURL('models/cast.bin'))).arrayBuffer();
    const size=new DataView(raw).getUint32(0,true), head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,size)));
    bones=head.bones;index=Object.fromEntries(bones.map((b,i)=>[b[0],i]));
    const start=4+size, weaves={}, ids=Object.keys(head.people);
    let done=0;
    await Promise.all(ids.map(async(id,row)=>{
      const p=head.people[id];
      const item=stage.uploadActor(new Uint8Array(raw,start+p.v,p.verts*32),new Uint16Array(raw,start+p.i,p.count),p.count);
      const [face,suit,weave]=await Promise.all([loadImage(`models/${id}-face.webp`),
        p.garment&&loadImage(`models/${id}-suit.webp`),p.normal&&(weaves[p.normal]??=loadImage(`models/${p.normal}-normal.webp`))]);
      item.face=stage.picture(face);
      if(suit)item.cloth=stage.picture(suit);
      if(weave)item.weave=weave.texture??=stage.picture(weave);
      item.row=row;
      const actor=people[id]=new Actor(id,p,row);actor.item=item;
      progress(++done/ids.length);
    }));
    return people;
  }
  const commit=stage=>stage.pose(data,COLUMNS,ROWS);
  return {load,commit,people,smooth,frame};
})();
if(typeof module!=='undefined')module.exports=Actors;
