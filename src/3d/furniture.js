'use strict';

// Curved upholstery, spun brass and cut glass for the Meridian.
const Furniture = (() => {
  const {PI,sin,cos,pow,abs,sqrt}=Math;
  const gold=0xe7b467, bronze=0x9b5c27, black=0x151322, ivory=0xffe6aa;
  const sample=(count,fn)=>Array.from({length:count},(_,i)=>fn(i));
  const tint=(color,factor)=>{
    const channel=shift=>Math.min(255,Math.round(((color>>shift)&255)*factor));
    return (channel(16)<<16)|(channel(8)<<8)|channel(0);
  };
  const signed=(v,e)=>Math.sign(v)*pow(abs(v),e);

  function lounge(m,fabric,wide) {
    const w=wide?1.60:.54, d=wide?.59:.49, bow=wide?.15:.032;
    const count=wide?52:32, e=wide?.66:.76;
    // Draw concentric, kidney-shaped plan contours for the foot and boxed cushion.
    function plan(xWidth,zWidth,y,shift=0) {
      return sample(count,k=>{
        const a=2*PI*k/count, x=signed(sin(a),e);
        return [x*xWidth,y,zWidth*signed(cos(a),e)+bow*(x*x-.57)+shift];
      });
    }
    const path=r=>[...r,r[0]];
    const pad=(profile,color,material)=>{
      m.grid(profile.map(([inset,y])=>plan(w-inset,d-inset,y)),color,material);
    };
    pad([[.126,0],[.12,.025],[.105,.075],[.08,.09]],black,M.lacquer);
    pad([[.115,.035],[.115,.046],[.11,.051]],gold,M.gold);
    pad([[.088,.073],[.06,.088],[.057,.118],[.065,.125]],bronze,M.gold);
    pad([[.080,.11],[.04,.135],[.024,.184],[.028,.246],[.064,.289]],tint(fabric,.69),M.satin);
    const cushion=[[.078,.272],[.04,.288],[.012,.33],[.009,.38],[.027,.421],
      [.078,.45],[.15,.458],[d*.66,.46],[d*.81,.461]];
    const top=cushion.map(([inset,y])=>plan(w-inset,d-inset,y));
    m.grid(top,(j)=>tint(fabric,j<2?.73:j===3?.96:1.04),M.satin);
    const last=top.at(-1);
    for(let i=0;i<count;i++)m.tri([0,.461,-bow*.57],last[i],last[(i+1)%count],tint(fabric,1.04),M.satin);
    // Fan the padded seat channels toward the front rail.
    const channels=wide?13:5;
    const seat=sample(9,j=>sample(channels*6+1,i=>{
      const u=i/(channels*3)-1, v=j/8, x=u*(w-.2+.07*v);
      const depth=(d-.05)*pow(1-pow(abs(x/(w-.05)),2/e),e/2);
      const z=depth*(2*v-1)+bow*((x/w)**2-.57);
      const puff=pow(abs(sin(PI*i/6)),.56);
      return [x,.423+pow(sin(PI*v),.25)*(.045+.031*puff),z];
    }));
    m.grid(seat,(_,i)=>tint(fabric,i%6?1.055:.725),M.satin,false,null,true);
    m.tube(path(plan(w-.013,d-.013,.39)),.005,tint(fabric,1.38),M.satin,5);
    m.tube(path(plan(w-.065,d-.065,.121)),.006,gold,M.gold,5);

    // Equal arc lengths keep the channels evenly spaced as they turn into the arms.
    const raw=[], lengths=[0];
    for(let i=0;i<=160;i++) {
      const a=(i/80-1)*2.15, x=signed(sin(a),e);
      const p=[(w-.119)*x, -(d-.19)*signed(cos(a),e)+bow*(x*x-.57)-.014];
      if(i) lengths.push(lengths[i-1]+Math.hypot(p[0]-raw[i-1][0],p[1]-raw[i-1][1]));
      raw.push(p);
    }
    const arc=u=>{
      const l=u*lengths[160];
      let i=1;
      while(i<160 && lengths[i]<l)i++;
      const f=(l-lengths[i-1])/(lengths[i]-lengths[i-1]);
      return raw[i-1].map((v,k)=>v+(raw[i][k]-v)*f);
    };
    const ribs=wide?21:11, n=ribs*6;
    const rim=[];
    const sections=sample(n+1,i=>{
      const u=i/n, s=2*u-1, [x,z]=arc(u), a=arc(Math.max(0,u-.012)), b=arc(Math.min(1,u+.012));
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const shape=pow(abs(sin(PI*i/6)),.66), arm=pow(abs(s),1.8);
      const height=.98-.266*arm+.038*shape+.039*cos(PI*s);
      const side=.11+.022*arm;
      const end=Math.min(1,i/3,(n-i)/3);
      const round=sqrt(1-(1-end)**2);
      const point=(v,h)=>[x-v*sin(angle)*round,h,z+v*cos(angle)*round];
      rim.push(point(-side*.93,height-.091));
      const roll=.071+.058*shape;
      return [point(-.065,.162),point(-.093,.25),point(-side*.96,.442),
        point(-side,height-.14),point(-side*.87,height-.063),
        point(-side*.58,height-.023),point(-.021,height-.002),point(.027,height),
        point(roll*.65,height-.021),point(roll,height-.072),
        point(roll+.033,height-.14),point(roll+.065,.463),
        point(.117,.384),point(.047,.293),point(.017,.212)];
    });
    m.grid(sections,(i,j)=>tint(fabric,(j<3?.74:j<7?.91:1.08)*(.76+.24*pow(abs(sin(PI*i/6)),.44))),M.satin);
    m.tube(rim,.0065,gold,M.gold,5);
  }

  function table(m) {
    // Trumpet pedestal with a stepped, rolled rim.
    m.lathe(0,0,0,[[.24,0],[.265,.01],[.266,.031],[.25,.045],[.186,.054],
      [.148,.065],[.102,.094],[.073,.129],[.059,.205],[.059,.407],[.066,.448],
      [.116,.481],[.23,.5],[.454,.507],[.525,.523],[.531,.539],[.528,.577],[.512,.588],
      [.503,.588],[.5,.575]],bronze,M.gold,36);
    m.cylinder(0,.562,0,.504,.504,.032,black,M.lacquer,44);
    m.ring(0,.581,0,.518,.008,gold,M.gold,44,5);
    m.ring(0,.579,0,.455,.003,gold,M.gold,40,4);
    m.cylinder(0,.306,0,.063,.063,.236,black,M.lacquer,16);
    for(const y of [.192,.419])m.ring(0,y,0,.064,.008,gold,M.gold,16,5);

    // Ribbed milk-glass lamp and brass finial.
    m.place(-.242,.579,-.124,0,()=>{
      m.lathe(0,0,0,[[.079,0],[.084,.007],[.072,.018],[.039,.023],[.022,.034],
        [.016,.115],[.023,.152],[.045,.164]],gold,M.gold,16);
      m.lathe(0,0,0,[[.002,.144],[.114,.144],[.125,.161],[.122,.19],
        [.106,.223],[.082,.248],[.047,.263],[.006,.268]],0xffbc56,M.light,24);
      m.ring(0,.154,0,.122,.0045,bronze,M.gold,24,5);
      m.sphere(0,.268,0,.017,.011,.017,gold,M.gold,10,5);
      m.glow(0,.199,0,.49,0xff9c30,.47);
      m.glow(0,.11,.1,.26,0xffaa49,.24);
    });

    m.place(.137,.579,.041,-.45,()=>{
      m.cylinder(0,.006,0,.215,.217,.012,0x777789,M.glass,26);
      m.ring(0,.014,0,.215,.005,ivory,M.gold,26,5);
      for(const s of [-1,1]) {
        m.place(s*.101,.012,-s*.036,0,()=>{
          m.lathe(0,0,0,[[.048,0],[.046,.005],[.008,.012],[.004,.027],[.003,.105],
            [.013,.116],[.047,.125],[.073,.148],[.076,.164]],0x9fa6bd,M.glass,14);
          m.cylinder(0,.154,0,.07,.074,.003,s===1?0xd28832:0xae1f38,M.lacquer,14);
          m.ring(0,.164,0,.076,.0018,ivory,M.gold,14,4);
          m.sphere(.039,.151,.01,.013,.012,.013,0xa82b2a,M.lacquer,8,4);
          m.rod([.03,.14,.012],[.086,.198,.006],.0017,gold,M.gold,4);
        });
      }
    });
  }

  function palm(m) {
    // A dark fluted bronze jardinière. Gold catches only the crest of each flute.
    m.lathe(0,0,0,[[.178,0],[.194,.018],[.193,.042],[.135,.075],[.133,.11],
      [.21,.22],[.262,.43],[.259,.51],[.235,.574],[.257,.603],[.256,.636],
      [.22,.636],[.217,.568]],0x68412a,M.gold,24);
    m.cylinder(0,.596,0,.228,.228,.018,0x201413,M.matte,20);
    for(let i=0;i<22;i++) {
      const a=2*PI*i/22;
      m.tube([[.134,.105],[.215,.226],[.265,.431],[.261,.51],[.233,.575]]
        .map(([r,y])=>[sin(a)*r,y,cos(a)*r]),.006,0xd0954c,M.gold,4);
    }
    m.ring(0,.627,0,.255,.009,gold,M.gold,24,5);
    m.ring(0,.049,0,.185,.007,gold,M.gold,20,4);
    const colors=[0x396850,0x235850,0x3f6746,0x204842,0x174542,0x446f4b];
    // A cluster of three canes. The leaflet sweep follows the slope of each rachis.
    for(let i=0;i<3;i++) {
      const a=i*2*PI/3;
      m.rod([.07*sin(a),.589,.07*cos(a)],[.12*sin(a),1.39-.14*i,.12*cos(a)],
        .035,0x6a6133,M.matte,7,.021);
    }
    for(let i=0;i<14;i++) {
      const a=i*2.39996, stem=(i%3)*2*PI/3;
      const base=1.34-.14*(i%3), rise=(i+.5)/14;
      const reach=1.063-.62*rise**3, lift=.25+1.28*rise;
      const droop=1.47-.79*rise+.22*sin(i*4.75);
      const axis=(t,side=0,dy=0)=>{
        const x=reach*(.7*t+.3*t*t), z=side+.09*sin(i*1.65)*sin(t*PI);
        return [.12*sin(stem)+sin(a)*x+cos(a)*z,
          base+(lift+droop)*t-droop*t*t+dy,.12*cos(stem)+cos(a)*x-sin(a)*z];
      };
      m.tube(sample(7,k=>axis(k/6)),sample(7,k=>.016-.014*k/6),0x657441,M.matte,4);
      const green=colors[i%colors.length];
      for(const side of [-1,1]) for(let k=0;k<13;k++) {
        const t=.14+(k+.18*side+.14*sin(k*11+i))*.061, f=.3+.7*sin((k+1)*PI/14);
        const length=.335*f*(1+.14*sin(k*7+i));
        const p=axis(t), q=axis(t+.048,side*length*.57,.045*f);
        const tip=axis(t+.127,side*length,-length*(1.15-rise*.52+.24*sin(k*.72+i)));
        const left=axis(t+.019,side*length*.51,.021*f);
        const right=axis(t+.081,side*length*.56,.019*f);
        m.tri(p,left,q,green,M.satin);m.tri(q,left,tip,green,M.satin);
        m.tri(p,q,right,tint(green,.76),M.satin);m.tri(right,q,tip,tint(green,.76),M.satin);
      }
    }
  }

  function chandelier(m,crystal=0xffe4ba) {
    // Stepped ceiling rose and suspended gallery.
    m.lathe(0,0,0,[[.059,-.99],[.059,-.223],[.13,-.207],[.203,-.166],
      [.212,-.103],[.337,-.099],[.359,-.065],[.437,-.058],[.444,0]],gold,M.gold,26);
    const point=(r,a,y)=>[sin(a)*r,y,cos(a)*r];
    const drops=[[1.124,-.98,48,.294],[.859,-1.274,36,.294],[.622,-1.568,28,.264],
      [.406,-1.832,20,.225],[.226,-2.057,12,.211],[.103,-2.268,8,.151]];
    for(let i=0;i<12;i++) {
      const a=i*PI/6;
      m.tube([point(.178,a,-.161),point(.264,a,-.38),point(.438,a,-.56),
        point(.784,a,-.799),point(1.114,a,-.993)],.012,gold,M.gold,5);
      for(let k=0;k<8;k++){
        const t=(k+1)/9;
        const p=point(.19+.9*t,a+PI/12,-.158-.837*pow(t,.52));
        m.sphere(...p,.025,.034,.025,k%3===0?ivory:crystal,k%3===0?M.light:M.glass,5,3);
      }
      m.tube(sample(10,k=>point(.19+.9*k/9,a+PI/12,-.158-.837*sqrt(k/9))),.006,bronze,M.gold,4);
    }
    // Each crystal has individually lit facets. Staggered drops follow the inverted cone.
    drops.forEach(([radius,y,count,h],tier)=>{
      const angle=2*PI/count;
      m.lathe(0,y,0,[[radius-.042,-.061],[radius+.011,-.045],[radius+.016,-.019],
        [radius,.009],[radius-.07,.014],[radius-.081,-.029]],bronze,M.gold,count);
      m.ring(0,y-.014,0,radius+.016,.009,gold,M.gold,count,5);
      const lower=drops[tier+1]?.[0]||.025;
      m.lathe(0,y,0,[[lower,-h-.009],[radius-.078,-h*.73],
        [radius-.072,-.042],[lower*.72,.008]],tint(crystal,.72),M.light,count);
      for(let i=0;i<count;i++) {
        const a=(i+.5*(tier%2))*angle;
        const reach=h*(i%2?1.03:1.22);
        const tip=point(radius-.09*h,a,y-reach);
        const shoulder=point(radius,a,y-.034), w=.418*angle;
        const l=point(radius,a-w,y-.075), r=point(radius,a+w,y-.075);
        const mid=point(radius+.032,a,y-.098);
        const base=point(radius+.012,a,y-reach+.061);
        const bl=point(radius-.007,a-w*.88,y-reach+.08);
        const br=point(radius-.007,a+w*.88,y-reach+.08);
        const bright=(i+2*tier)%5===1;
        const shade=tint(crystal,.58+.09*(i%4));
        m.tri(l,mid,shoulder,crystal,M.light);
        m.tri(mid,r,shoulder,shade,M.glass);
        m.quad(bl,base,mid,l,bright?0xfff9e3:shade,bright?M.light:M.glass);
        m.quad(base,br,r,mid,crystal,M.light);
        m.tri(tip,base,bl,crystal,M.glass);
        m.tri(tip,br,base,bright?0xffffff:crystal,M.light);
        if(i%4===0) {
          const p=point(radius+.036,a,y-.03);
          m.sphere(...p,.021,.019,.021,crystal,M.light,6,3);
          if((i+tier*4)%12===0)m.glow(...p,.225,crystal,.3);
        }
      }
      m.glow(0,y-h*.4,0,radius*1.58+.28,crystal,.168);
    });
    m.lathe(0,0,0,[[0,-2.515],[.062,-2.436],[.041,-2.382],[.022,-2.35]],crystal,M.light,8);
    m.glow(0,-2.45,0,.265,crystal,.43);
  }
  return {
    sofa:(m,fabric=0x243e8a)=>lounge(m,fabric,true),
    chair:(m,fabric=0x243e8a)=>lounge(m,fabric,false),
    table,palm,chandelier
  };
})();
if(typeof module!=='undefined')module.exports=Furniture;
