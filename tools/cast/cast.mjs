// Bake the rigged cast. Usage: node tools/cast/cast.mjs <makehuman folder> [names...]
// Naming characters rebuilds only those. The others are carried over from the existing cast.bin.
// STEP=mesh or STEP=paint runs one half.
// The folder holds base.obj, default.mhskel, default_weights.mhw, the two *-young.target files and unzipped clothes/.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadHuman, readTarget, readObj, readClo, morph, fit, joints, blend, bones, boneIndex } from './human.mjs';
import { Builder, sub, add, mul, cross, unit, mix, step, shade, blendColor, on } from './build.mjs';
import { hair, skull } from './hair.mjs';
import { people, styles } from './people.mjs';
const require=createRequire(import.meta.url);
const {Mesh,M}=require('../../src/3d/mesh.js');
const [dir,...only]=workerData||process.argv.slice(2);
if(!dir)throw new Error('Pass the folder of MakeHuman assets.');
const out=new URL('../../models/',import.meta.url);
mkdirSync(out,{recursive:true});
const human=loadHuman(dir), base=human.v, {PI,sin,cos,abs,hypot,min,max}=Math;
const SKIN=6, IRIS=16, CLOTH=25, SATIN=2, SILK=14, SPARK=26;
const targets={male:readTarget(dir+'/caucasian-male-young.target'),female:readTarget(dir+'/caucasian-female-young.target')};
const isEye=i=>i>=14598&&i<=14741, isHead=i=>base[i][1]>5.7&&abs(base[i][0])<1.15;
const garments={fluted:['toigo_halter_dress_with_fluted_skirt'],camisole:['toigo_camisole_dress_with_full_skirt']};

function cloth(name) {
  const folder=dir+'/clothes/'+name+'/', files=readdirSync(folder);
  const obj=readObj(folder+files.find(f=>f.endsWith('.obj')));
  return {...obj,clo:readClo(folder+files.find(f=>f.endsWith('.mhclo')))};
}
// Local sculpting around landmarks on the neutral head. Masks use neutral positions, so they never drift.
function sculpt(v,s) {
  const at=(p,x,y,z,r)=>Math.exp(-(((abs(p[0])-x)**2+(p[1]-y)**2+(p[2]-z)**2)/(r*r)));
  const centre=[0,1].map(k=>{const a=k?14670:14598;let c=[0,0,0];for(let i=a;i<a+72;i++)c=add(c,v[i]);return mul(c,1/72);});
  const mid=mul(add(...centre),.5);
  for(let i=0;i<v.length;i++) {
    if(!isHead(i))continue;
    const b=base[i], side=Math.sign(b[0])||1, p=v[i], x0=p[0], y0=p[1];
    const move=(m,x,y,z)=>{p[0]+=side*x*m*min(1,abs(b[0])/.06);p[1]+=y*m;p[2]+=z*m;};
    move(at(b,.52,6.42,.95,.30),s.jaw||0,-(s.jaw||0)*.25,0);
    move(at(b,.0,6.2,1.35,.24),0,-(s.chin||0)*.7,(s.chin||0)*.8);
    move(at(b,.2,6.22,1.3,.17),(s.jaw||0)*.45,0,0);
    move(at(b,.5,7.02,1.18,.2),(s.cheekbone||0)*.75,0,(s.cheekbone||0)*.8);
    move(at(b,.47,6.72,1.18,.19),-(s.cheekHollow||0),0,-(s.cheekHollow||0)*.6);
    move(at(b,.15,6.92,1.5,.11),(s.noseWidth||0)*.55,0,0);
    move(at(b,.0,6.95,1.66,.14),0,(s.noseUp||0)-(s.noseLen||0)*.7,(s.nose||0)+(s.noseLen||0)*.45);
    move(at(b,.0,7.2,1.52,.13),0,0,(s.nose||0)*1.15);
    move(at(b,.25,7.52,1.45,.2),0,-(s.brow||0)*.35,(s.brow||0));
    move(at(b,.12,6.69,1.55,.09)+at(b,.12,6.53,1.53,.09),0,max(-1,min(1,(b[1]-6.607)/.07))*(s.lip||0)*.6,(s.lip||0)); // the parting line stays shut
    move(at(b,.27,6.61,1.42,.15),s.mouth||0,0,0);
    if(s.fold)move(at(b,.19,7.33,1.42,.075)*s.fold,0,-.035,.028);
    if(s.age) {
      move(at(b,.42,6.5,1.15,.2)*s.age,.02,-.06,.02);move(at(b,.33,7.12,1.42,.1)*s.age,0,-.02,.03);
      move(at(b,.0,6.05,1.1,.3)*s.age,0,-.05,.03);
    }
    if(b[1]>5.9) {
      const k=step(5.9,6.4,b[1]);
      p[0]*=1+(s.faceWidth||0)*k*step(8.3,7.2,b[1]);
      if(s.faceLen&&b[1]<7.2)p[1]-=(s.faceLen)*step(7.2,6.4,b[1])*step(5.7,6.3,b[1]);
    }
    if(b[1]<6.3&&b[1]>5.7)p[0]*=1+(s.neck||0)*step(6.35,6,b[1]);
    // Eyes scale and cant with the lids, socket and lashes together.
    const ex=abs(b[0])-.308,ey=b[1]-7.284, near=(1-step(.2,.44,hypot(ex,ey)))*step(.9,1.1,b[2]);
    if(near>0&&(s.eye||s.eyeTilt||s.eyeNarrow)) {
      const c=centre[side>0?0:1], a=side*(s.eyeTilt||0)*PI/180*near, k=1+(s.eye||0)*near;
      let dx=(p[0]-c[0])*k,dy=(p[1]-c[1])*k;
      if(!isEye(i))dy*=1-(s.eyeNarrow||0)*near;
      p[0]=c[0]+dx*cos(a)-dy*sin(a);p[1]=c[1]+dx*sin(a)+dy*cos(a);
      if(isEye(i))p[2]=c[2]+(p[2]-c[2])*k;
    }
  }
  // Keep the lids on the outside of the eyeball.
  for(const [q,start] of [[1,14598],[-1,14670]]) {
    let c=[0,0,0];for(let i=start;i<start+72;i++)c=add(c,v[i]);c=mul(c,1/72);
    let r=0;for(let i=start;i<start+72;i++)r=max(r,hypot(...sub(v[i],c)));
    for(let i=0;i<13380;i++)if(isHead(i)&&base[i][0]*q>0&&base[i][2]>1.2) {
      const d=sub(v[i],c),l=hypot(...d);
      if(l<r*1.045&&d[2]>0)v[i]=add(c,mul(d,r*1.045/l));
    }
  }
  return mid;
}
// Lengthen the leg and take in the source body, which is an average build. Garments follow, they share these vertices.
function tailor(v,woman) {
  const J=joints(human,v), y=n=>J[boneIndex[n]][1], hip=y('thighL'), waist=y('waist')+.55, neck=y('neck')+.35, k=woman?.24:.12;
  const bell=(a,b,w)=>Math.exp(-(((a-b)/w)**2));
  for(const s of ['L','R']) {
    const [a,e,h]=['arm','fore','hand'].map(n=>J[boneIndex[n+s]]);
    for(const p of v) {
      if((p[0]>0)!==(a[0]>0)||abs(p[0])<1.35||p[1]>neck)continue;
      let t=axisPoint(a,e,p), q=add(a,mul(sub(e,a),max(-.1,t))), m=woman?.80:.93;
      if(t>1){t=axisPoint(e,h,p);q=add(e,mul(sub(h,e),min(1,t)));m=mix(m,woman?.90:.95,step(0,1,t));t=2-step(.75,1,t);}
      if(hypot(...sub(p,q))>1.05)continue;
      const f=step(-.12,.45,t)*(t>1?t-1:1), g=1-(1-m)*f;
      for(let i=0;i<3;i++)p[i]=q[i]+(p[i]-q[i])*g;
    }
  }
  for(const p of v) {
    if(p[1]>neck+1.2)continue;
    const x=abs(p[0]), torso=1-step(1.5,2.2,x), fade=1-step(neck-.4,neck+.5,p[1]);
    p[0]-=Math.sign(p[0])*k*step(0,1.5,x)*fade;
    p[0]*=1-torso*((woman?.115:.035)*bell(p[1],waist,.8)+(woman?.13:0)*bell(p[1],neck,.45));
    p[2]*=1-torso*((woman?.06:.05)*bell(p[1],waist,1));
    if(x<2.3&&p[1]<hip)p[1]=hip-(hip-p[1])*1.055;
  }
}
const axisPoint=(a,b,p)=>{const d=sub(b,a);return ((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1]+(p[2]-a[2])*d[2])/(d[0]**2+d[1]**2+d[2]**2);};

function person(id,spec) {
  const v=base.map(p=>p.slice()), woman=spec.sex==='female';
  morph(v,targets[spec.sex]);
  const mid=sculpt(v,spec.sculpt), c=[0,mid[1]+.17,mid[2]-.72];
  tailor(v,woman);
  const J=joints(human,v), j=n=>J[boneIndex[n]], b=new Builder();
  const weights=human.weights.map(w=>new Map(w));
  // A mouth-corner control for smiles, carved out of the neighbouring weights.
  for(let i=0;i<13380;i++)if(isHead(i)&&base[i][2]>1) {
    const m=.85*Math.exp(-(((abs(base[i][0])-.3)**2+(base[i][1]-6.63)**2)/.028));
    if(m<.02||abs(base[i][0])<.05)continue;
    for(const [k,w] of weights[i])weights[i].set(k,w*(1-m));
    weights[i].set(boneIndex[base[i][0]>0?'smileL':'smileR'],m);
  }
  const skinWeights=i=>weights[i];
  const strongest=i=>{let k=0,w=-1;for(const [q,x] of weights[i])if(x>w){w=x;k=q;}return bones[k][0];};
  const hidden=new Set();let dress=null;
  if(spec.clothes) {
    dress=cloth(spec.clothes);
    for(const i of dress.clo.hide)hidden.add(i);
  } else {
    dress=cloth(garments[spec.gown.base][0]);
    for(const i of dress.clo.hide)hidden.add(i);
  }
  const gloves=spec.gown?.gloves, tone=spec.skin;
  const legs=/^(thigh|shin|foot|toe)/, armPart=/^(fore|twist|hand|thumb|f\d|g\d)/;
  const gloved=f=>{
    if(gloves===undefined)return false;
    const p=f.v.reduce((s,i)=>add(s,v[i]),[0,0,0]).map(k=>k/f.v.length), s=p[0]>0?'L':'R';
    if(abs(p[0])<1.6)return false;
    return armPart.test(strongest(f.v[0]))||axisPoint(j('arm'+s),j('fore'+s),p)>.42;
  };
  const body=human.faces.filter(f=>f.group==='body'&&!f.v.some(i=>hidden.has(i))&&!legs.test(strongest(f.v[0]))
    &&!(spec.gown&&f.v.every(i=>v[i][1]<j('waist')[1])));
  // Slide the vertices nearest the cuff onto one plane so the glove ends in a clean line.
  if(gloves!==undefined)for(const s of ['L','R']) {
    const a=j('arm'+s),e=j('fore'+s),d=sub(e,a);
    const inside=new Set(),outside=new Set();
    for(const f of body)if(f.v[0]<13380&&(v[f.v[0]][0]>0)===(s==='L')&&abs(v[f.v[0]][0])>1.4)for(const i of f.v)(gloved(f)?inside:outside).add(i);
    for(const i of inside)if(outside.has(i))v[i]=add(v[i],mul(d,.42-axisPoint(a,e,v[i])));
  }
  // Anything in the lower face with more face in front of it is the lining of the mouth.
  const front=human.faces.filter(f=>f.group==='body'&&f.v.every(i=>base[i][2]>.8&&base[i][1]>6&&base[i][1]<7.1&&abs(base[i][0])<.5)), inner=new Set();
  for(let i=0;i<13380;i++){const p=base[i];if(p[1]>6.48&&p[1]<6.9&&p[2]>.9&&abs(p[0])<.30&&cast(base,front,add(p,[0,0,.004]),[0,0,1])>.004)inner.add(i);}
  const painted=f=>f.v.every(i=>{const p=base[i];return isHead(i)&&p[2]>.95&&p[1]>6.05&&p[1]<7.95&&abs(p[0])<.75;});
  b.surface(v,body,{weights:skinWeights,split:f=>(gloved(f)?1:0)+(painted(f)?2:0),
    mat:(i,f)=>gloved(f)?SATIN:SKIN,
    color:(i,f)=>{
      if(gloved(f))return gloves;
      const p=base[i];
      let col=tone;
      if(inner.has(i))col=blendColor(tone,0x2a0a0c,.86); // inside the mouth
      else if(abs(p[0])>.78&&p[1]>6.5)col=blendColor(tone,0xb04a35,.22);
      else if(/^(f|g|thumb)/.test(strongest(i)))col=blendColor(tone,0xb55540,.10);
      return col;
    },
    uv:(i,t,f)=>{const p=base[i];return painted(f)?[(p[0]+.75)/1.5,(7.95-p[1])/1.9]:[0,0];}});
  for(const [g,start,name] of [['helper-l-eye',14598,'eyeL'],['helper-r-eye',14670,'eyeR']]) {
    let q=[0,0,0];for(let i=start;i<start+72;i++)q=add(q,base[i]);q=mul(q,1/72);
    b.surface(v,human.faces.filter(f=>f.group===g),{weights:()=>on([name,1]),mat:IRIS,color:()=>spec.eye,
      uv:i=>[(base[i][0]-q[0])/.3+.5,(base[i][1]-q[1])/.3+.5]});
  }
  if(woman)b.surface(v,human.faces.filter(f=>/eyelashes-2/.test(f.group)),{weights:skinWeights,mat:8,color:()=>0x0b070a});
  const mouth=v.map((p,i)=>i>=14992&&i<15128?[p[0]*.88,p[1]+(i<15060?-.05:.05),p[2]-.2]:p);
  b.surface(mouth,human.faces.filter(f=>/teeth/.test(f.group)),{weights:skinWeights,mat:0,color:()=>0xb9aa9a});

  const ray=skull(v,human.faces.filter(f=>f.group==='body'&&f.v.every(i=>isHead(i)&&v[i][1]>c[1]-1.6)),c);
  const st=styles[spec.hair.style];
  hair(b,ray,c,st,spec.hair.color);
  if(spec.hat)fedora(b,c,spec.hat);
  if(spec.clothes) {
    const p=fit(dress.clo,v);
    b.surface(p,dress.faces,{weights:i=>blend(dress.clo.refs[i],weights),mat:CLOTH,color:()=>0xffffff,uv:(i,t)=>[dress.t[t][0],1-dress.t[t][1]]});
  } else gown(b,v,dress,spec,j,weights);
  const kit=new Mesh(), ground=min(...v.slice(0,13380).map(p=>p[1]))-(woman?.12:.09);
  dressUp(b,kit,spec,{v,c,j,mid,ground,weights});
  b.mesh(kit);
  const tall=max(...v.slice(0,13380).map(p=>p[1]))-ground, scale=spec.height/tall;
  const data=b.encode(ground,scale);
  return {id,...data,joints:J.map(p=>[p[0]*scale,(p[1]-ground)*scale,p[2]*scale].map(n=>+n.toFixed(4))),height:spec.height,
    verts:b.v.length};
}

function gown(b,v,dress,spec,j,weights) {
  const g=spec.gown, p=fit(dress.clo,v), floor=min(...v.slice(0,13380).map(q=>q[1]))-.08;
  const hip=j('thighL')[1], knee=j('shinL')[1], seam=hip-.25;
  const cut=j('armL')[1]-.62+(g.neck||0), neckZ=j('neck')[2];
  // A sweetheart line in front and a low scoop at the back replace the halter collar.
  const line=x=>cut+.10*Math.exp(-(((abs(x)-.62)/.5)**2))-.12*Math.exp(-((x/.34)**2));
  const edge=q=>mix(cut-.55+.45*min(1,abs(q[0])/1.45),line(q[0]),step(neckZ-.35,neckZ+.45,q[2]));
  let faces=dress.faces.filter(f=>f.v.some(i=>p[i][1]>seam));
  const up=new Map(); // pull the ragged lower edge back along its own panels to one level seam
  for(const f of faces)f.v.forEach((i,k)=>{for(const o of [f.v[(k+1)%f.v.length],f.v.at(k-1)])if(p[i][1]<seam&&p[o][1]>=seam)up.set(i,(up.get(i)||[]).concat(o));});
  faces=faces.filter(f=>f.v.every(i=>p[i][1]>=seam||up.has(i)));
  const cuts=[...up].map(([i,os])=>[i,mul(os.reduce((s,o)=>add(s,mul(add(p[i],mul(sub(p[o],p[i]),(seam-p[i][1])/(p[o][1]-p[i][1]))),1)),[0,0,0]),1/os.length)]);
  for(const [i,q] of cuts)p[i]=q;
  if(g.straps) {
    faces=faces.filter(f=>f.v.some(i=>p[i][1]<edge(p[i])));
    for(const i of new Set(faces.flatMap(f=>f.v)))if(p[i][1]>edge(p[i]))p[i][1]=edge(p[i]);
  }
  const drape=q=>{
    const left=step(-1.05,1.05,q[0]), down=step(hip+.35,hip-.9,q[1]), shin=.42*step(knee+.7,knee-1.1,q[1]);
    const w=new Map([[boneIndex.hips,1-down]]);
    for(const [s,k] of [['L',left],['R',1-left]]){w.set(boneIndex['thigh'+s],down*k*(1-shin));w.set(boneIndex['shin'+s],down*k*shin);}
    return w;
  };
  b.surface(p,faces,{weights:i=>p[i][1]>hip+.35?blend(dress.clo.refs[i],weights):drape(p[i]),mat:g.spark?SPARK:SILK,color:i=>shade(g.color,.94+.08*sin(p[i][0]*5+p[i][1]*2)),
    uv:i=>[(p[i][0]+3)/6,(p[i][1]-floor)/16]});
  // The skirt is lofted from the hip seam: close to the knee, then opening into folds, or an even swing for a full skirt.
  const ring=p.filter(q=>abs(q[1]-seam)<.3), mz=(max(...ring.map(q=>q[2]))+min(...ring.map(q=>q[2])))/2, N=132, R=54, rows=[];
  const hips=Array.from({length:N},(_,k)=>{const a=2*PI*k/N;return cast(p,faces,[0,seam+.02,mz],[sin(a),0,cos(a)]);});
  for(let j=0;j<=R;j++) {
    const t=j/R, y=mix(seam,floor,t);
    rows.push(hips.map((h,k)=>{
      const a=2*PI*k/N, back=.5-.5*cos(a), full=g.full;
      const fold=full?cos(a*13+.5*sin(a*3)):cos(a*9+.6*sin(a*2));
      const flare=full?t**.85*(2.1+.25*back):step(.42,1.02,t)**1.25*(1.75+.9*back**2);
      const r=mix(h,full?h:1.42,step(0,.52,t))+flare+fold*(full?.03+.17*t:.30*step(.45,1,t))*step(0,.2,t);
      return [sin(a)*r,y+(1-back)*.22*step(.8,1,t),mz+cos(a)*r*.96];
    }));
  }
  b.grid(rows,{mat:g.spark?SPARK:SILK,flip:true,weights:drape,color:q=>shade(g.color,.94+.08*sin(q[0]*5+q[1]*2)),uv:(j,k)=>[k/N,j/R]});
  if(!g.straps)return;
  // Narrow straps lie on the skin, from the bodice over the shoulder to the back.
  const torso=human.faces.filter(f=>f.group==='body'&&f.v.every(i=>v[i][1]>j('chest')[1]-1&&v[i][1]<j('neck')[1]+.6&&abs(v[i][0])<2.1));
  for(const s of [1,-1]) {
    const x=.80*s, o=[x,j('armL')[1]-.15,neckZ+.05], rows=[], half=g.wide?.14:.05;
    for(let k=0;k<=30;k++) { // sweep over the shoulder from the bodice to the back
      const a=mix(2.15,-2.0,k/30), d=[0,cos(a),sin(a)], q=[-1,-.4,.4,1].map((u,i)=>{const m=[o[0]+u*half,o[1],o[2]];return add(m,mul(d,cast(v,torso,m,d)+(i%3?.055:.02)));});
      if(q[1][1]>edge(q[1])-.10)rows.push(q);
    }
    b.grid(rows,{closed:false,color:g.color,mat:g.spark?SPARK:SILK,flip:s<0,weights:q=>{ // move exactly with the skin underneath
      let k=0,d=1e9;for(let i=0;i<13380;i++){const l=hypot(...sub(v[i],q));if(l<d){d=l;k=i;}}
      return weights[k];}});
  }
}
function fedora(b,c,h) {
  const w=on(['head',1]), n=56, tilt=h.tilt||-.05, rows=[], cols=[];
  const profile=[[.98,.36,0],[1.30,.40,.5],[1.60,.43,1],[1.625,.455,1],[1.58,.47,1],[1.28,.45,.5],[1.035,.43,0],[1.03,.47,0],[1.02,.63,0],[1.0,.65,0],[.97,.85,0],[.92,1.03,0],[.84,1.13,0],[.70,1.17,0],[.45,1.11,0],[.2,1.06,0],[.001,1.05,0]];
  profile.forEach(([r,y,brim],k)=>{
    rows.push(Array.from({length:n},(_,i)=>{
      const a=2*PI*i/n, high=step(.7,1.3,y);
      let q=r*(1-.17*high*Math.exp(-(((abs(((a+PI)%(2*PI))-PI)-.62)/.36)**2)));
      let yy=y-brim*(.20*cos(a)-.11*abs(sin(a)))+high*.05*cos(a);
      if(k>13)yy-=.05*abs(cos(a));
      let p=[sin(a)*q*.83,yy,cos(a)*q*(1.0+.02*brim)];
      p=[p[0]*cos(tilt)-p[1]*sin(tilt),p[0]*sin(tilt)+p[1]*cos(tilt),p[2]];
      return add(c,[p[0],p[1]-.05,p[2]]);
    }));cols.push(k===7||k===8?h.band:shade(h.color,k<3?.6:k<7?1.05:1));
  });
  b.grid(rows,{color:(p,j)=>cols[j],mat:0,weights:()=>w});
}
function dressUp(b,m,spec,{v,c,j,mid,ground,weights}) {
  const gold=0xeab65c, pearl=0xf6ead8, diamond=0xeaf6ff, has=n=>spec.extras.includes(n);
  const D=p=>p.map(k=>k*.1);
  const inHead=fn=>m.bind(boneIndex.head,fn), inChest=fn=>m.bind(boneIndex.chest,fn);
  const eye=[j('eyeL'),j('eyeR')], lobe=s=>{let q=null;for(let i=0;i<13380;i++)if(isHead(i)&&base[i][1]>6.4&&base[i][0]*s>.76&&(!q||base[i][1]<base[q][1]))q=i;return v[q];};
  const chestFront=(x,y)=>{let w=0,z=0;for(let i=0;i<13380;i++){if(v[i][2]<j('neck')[2]||abs(v[i][0]-x)>.5||abs(v[i][1]-y)>.5)continue;const k=Math.exp(-(((v[i][0]-x)**2+(v[i][1]-y)**2)/.02));w+=k;z+=k*v[i][2];}return z/w;};
  // Shoes are lofted along each foot because the source feet are bare.
  const women=spec.sex==='female', color=spec.gown?.shoes??0x0f0d13;
  for(const s of ['L','R']) {
    const a=j('foot'+s),t=j('toe'+s), d=unit([t[0]-a[0],0,t[2]-a[2]]), r=[d[2],0,-d[0]], n=20;
    const L=women?2.45:2.95, W=women?.40:.52, start=add([a[0],ground,a[2]],mul(d,-.62)), rows=[];
    const shape=[[0,.55,.75],[.04,.82,.95],[.14,.93,1.02],[.3,.86,1.02],[.42,.84,.82],[.55,.94,.60],[.70,1,.47],[.84,.88,.39],[.94,.6,.29],[.985,.3,.18],[1,.05,.07]];
    for(const [u,w,h] of shape)rows.push(Array.from({length:n},(_,i)=>{
      const q=2*PI*i/n, x=Math.sign(sin(q))*abs(sin(q))**.75*w*W, y=cos(q)>0?.1+cos(q)**.8*(h-.1):.1*(1+cos(q)*1.0);
      return add(add(start,mul(d,u*L)),add(mul(r,x),[0,max(0,y),0]));
    }));
    b.grid(rows,{color,mat:3,flip:true,weights:p=>{const k=step(.62,.78,axisPoint(start,add(start,mul(d,L)),p));return on(['foot'+s,1-k],['toe'+s,k]);}});
  }
  if(has('carnation')||has('hanky')) {
    const side=1, x=.98, y=j('chest')[1]+(has('carnation')?1.52:1.18), z=chestFront(x,y)+.33;
    inChest(()=>{
      if(has('carnation')) {
        for(let k=0;k<22;k++){const a=k*2.4,r=.16*Math.sqrt(k/22);m.sphere((x+sin(a)*r)*.1,(y+cos(a)*r)*.1,(z+.09-r*.35)*.1,.0066,.0066,.0048,k%3?0xb3122a:0xd42a3c,2,8,5);}
        m.rod(D([x,y-.1,z]),D([x-.02,y-.42,z-.02]),.0018,0x2d5a35,0,5);
      } else for(let k=-1;k<=1;k++)m.tri(D([x-.14+k*.09,y-.06,z]),D([x+.02+k*.09,y-.06,z+.012]),D([x-.04+k*.1,y+.17-abs(k)*.05,z+.015]),0xf6f0e4,2);
    });
  }
  if(has('chain'))inChest(()=>{const y=j('waist')[1]+.6,pts=[];for(let k=0;k<=12;k++){const x=-.62+k*.1;pts.push(D([x,y-.26*sin(k/12*PI),chestFront(x,y)+.30]));}m.tube(pts,.0022,gold,1,5);});
  if(has('glasses'))inHead(()=>{
    for(const e of eye){const s=Math.sign(e[0]),o=[e[0],e[1]-.02,e[2]+.40];
      m.tube(Array.from({length:29},(_,k)=>D(add(o,[sin(k/14*PI)*.205,cos(k/14*PI)*.20,-abs(sin(k/14*PI))*.02]))),.0016,gold,1,6);
      m.tube([D(add(o,[s*.2,.02,-.02])),D([s*.68,e[1]+.05,e[2]+.05]),D([s*.77,e[1]+.02,e[2]-.62])],.0014,gold,1,5);}
    m.tube([D(add(eye[1],[.2,.0,.39])),D([0,eye[0][1]+.06,eye[0][2]+.45]),D(add(eye[0],[-.2,.0,.39]))],.0016,gold,1,5);
  });
  if(has('moustache'))inHead(()=>{
    const y=mid[1]-.545,z=mid[2]+.36;
    for(const s of [1,-1])for(let k=0;k<5;k++)m.tube([[0,.03,.04],[.09,.035-k*.012,.05],[.18,-.02-k*.016,.0],[.29,-.07-k*.012,-.08],[.38,-.045+k*.008,-.14],[.43,.03+k*.012,-.15]].map(q=>D([s*q[0],y+q[1],z+q[2]+k*.012-.02])),[.0048,.0060,.0055,.0040,.0024,.0008],shade(0xe9e6e2,1-k*.05).reduce((a,x)=>a*256+x,0),10,8);
  });
  const ear=[lobe(1),lobe(-1)];
  if(has('studs'))inHead(()=>{for(const e of ear)m.sphere(e[0]*.1+Math.sign(e[0])*.001,e[1]*.1+.001,e[2]*.1+.004,.0062,.0062,.0062,pearl,3,10,7);});
  if(has('dropEarrings'))inHead(()=>{for(const e of ear){const p=D(e);m.sphere(p[0],p[1],p[2]+.003,.004,.004,.004,diamond,5,8,5);
    m.lathe(p[0]+Math.sign(p[0])*.002,p[1]-.031,p[2]+.003,[[.0003,.028],[.0045,.012],[.0065,.004],[.004,-.004],[.0003,-.009]],diamond,5,8);}});
  if(has('longEarrings'))inHead(()=>{for(const e of ear){const p=D(e),x=p[0]+Math.sign(p[0])*.003;
    m.box(x,p[1]-.006,p[2]+.004,.003,.010,.010,gold,1);for(let k=0;k<3;k++)m.box(x,p[1]-.026-.006*(k===1),p[2]-.002+k*.006,.003,.026+.01*(k===1),.0042,gold,1);}});
  if(has('pearls')||has('diamonds')) {
    const loops=has('pearls')?[[.62,.036],[.86,.036]]:[[.58,.030]], neck=j('neck');
    for(const [drop,r] of loops) {
      const n=has('pearls')?46+drop*16:52, all=human.faces.filter(f=>f.group==='body'&&f.v.every(i=>v[i][1]>neck[1]-1.7&&v[i][1]<neck[1]+1&&abs(v[i][0])<1.25));
      for(let k=0;k<n;k++) {
        const a=2*PI*k/n, y=neck[1]+.30-(drop+.18)*(.5+.5*cos(a))**1.5, o=[0,y,neck[2]+.18];
        const hit=cast(v,all,o,[sin(a),0,cos(a)]), p=add(o,mul([sin(a),0,cos(a)],hit+r*.6));
        m.bind(boneIndex.neck,()=>m.sphere(...D(p),r*.1,r*.1,r*.1,has('pearls')?pearl:diamond,has('pearls')?3:5,8,6),()=>[boneIndex.chest,boneIndex.neck,step(neck[1]-.25,neck[1]+.35,y)]);
        if(has('diamonds')&&k===0)inChest(()=>{for(const [dy,s] of [[-.08,.05],[-.22,.075],[-.36,.045]])m.lathe(...D(add(p,[0,dy,.02])),[[.0002,-s*.12],[s*.1,0],[.0002,s*.12]],diamond,5,4);});
      }
    }
  }
  if(has('jabot'))inChest(()=>{
    const y=j('neck')[1]-.32;
    for(let k=0;k<5;k++){const w=.16+k*.035,yy=y-.02-k*.17,z=chestFront(0,yy)+.30+k*.012;
      m.grid([0,1].map(q=>Array.from({length:17},(_,i)=>{const u=i/8-1;return D([u*w*(1+q*.4),yy-q*.26-.03*abs(u),z+.035*sin(i*1.9+k)+.03*q]);})),0xf6ecdc,2,false,null,true);}
    const z=chestFront(0,y)+.40;m.sphere(0,(y+.02)*.1,z*.1,.0125,.0155,.005,gold,1,14,7);m.sphere(0,(y+.02)*.1,(z+.045)*.1,.0085,.0115,.004,0x0b8b58,5,8,5);
  });
  if(has('waistcoat'))inChest(()=>{
    const y0=j('waist')[1]-.35,y1=j('chest')[1]+.75;
    m.grid(Array.from({length:14},(_,k)=>{const y=mix(y0,y1,k/13);return Array.from({length:9},(_,i)=>{const u=i/4-1,w=mix(.66,.36,k/13);return D([u*w,y,chestFront(u*w,y)+.115]);});}),0xc9993f,14,false);
    for(let k=0;k<4;k++)m.sphere(0,mix(y0,y1,.12+k*.23)*.1,(chestFront(0,mix(y0,y1,.12+k*.23))+.13)*.1,.0045,.0045,.003,gold,1,8,5);
  });
  if(has('tails'))for(const s of ['L','R']) {
    const k=s==='L'?1:-1,h=j('hips'),knee=j('shin'+s)[1], back=min(...v.filter((q,i)=>i<13380&&abs(q[1]-h[1]+.3)<.4).map(q=>q[2]));
    b.grid(Array.from({length:18},(_,r)=>{const t=r/17,y=mix(h[1]+.5,knee-.3,t);return Array.from({length:10},(_,i)=>{const u=i/9;return [k*mix(.03+.05*t,1.15-.45*t,u),y+.12*u*t,back-.17-.10*t+.42*u*u*(1-t*.3)];});}),
      {closed:false,color:0x181720,mat:SATIN,flip:k>0,weights:p=>{const t=step(h[1]-.2,knee,p[1])||0,q=.55*step(h[1],knee,p[1]);return on(['hips',1-q],['thigh'+s,q]);}});
  }
  if(has('apron')) {
    const h=j('hips'),knee=j('shinL')[1]+.2;
    b.grid(Array.from({length:16},(_,r)=>{const t=r/15,y=mix(h[1]+.35,knee,t);return Array.from({length:21},(_,i)=>{const a=(i/20-.5)*3.1;return [sin(a)*(2.0+.10*t),y,h[2]+.10+cos(a)*(1.80+.22*t)+.02*sin(i*1.7)*t];});}),
      {closed:false,color:0xefe9dc,mat:SATIN,flip:true,weights:p=>{const q=.96*step(h[1]+.2,h[1]-1.0,p[1]),l=step(-.45,.45,p[0]);return on(['hips',1-q],['thighL',q*l],['thighR',q*(1-l)]);}});
  }
}
function cast(v,faces,o,d) {
  let best=0;
  for(const f of faces)for(let i=2;i<f.v.length;i++) {
    const a=v[f.v[0]],e=sub(v[f.v[i-1]],a),g=sub(v[f.v[i]],a),p=cross(d,g),det=e[0]*p[0]+e[1]*p[1]+e[2]*p[2];
    if(abs(det)<1e-9)continue;
    const s=sub(o,a),u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])/det;if(u<0||u>1)continue;
    const q=cross(s,e),w=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])/det;if(w<0||u+w>1)continue;
    best=max(best,(g[0]*q[0]+g[1]*q[1]+g[2]*q[2])/det);
  }
  return best;
}

// --- output
const names=Object.keys(people), wanted=only.length?only:names, file=new URL('cast.bin',out), make=process.env.STEP||'';
if(!isMainThread)for(const id of only)parentPort.postMessage([id,person(id,people[id])]);
else if(make!=='paint') {
  let old=null;
  if(only.length&&existsSync(file)) {
    const b=readFileSync(file), n=b.readUInt32LE(0);
    old={head:JSON.parse(b.subarray(4,4+n)),data:b.subarray(4+n)};
  }
  const built={}, queues=[[],[],[],[]]; // four characters at a time
  wanted.forEach((id,i)=>queues[i%4].push(id));
  await Promise.all(queues.filter(q=>q.length).map(q=>new Promise((done,fail)=>new Worker(new URL(import.meta.url),{workerData:[dir,...q]})
    .on('message',([id,p])=>{built[id]=p;}).on('error',fail).on('exit',done))));
  const header={bones:bones.map(([n,p])=>[n,p?boneIndex[p]:-1]),people:{}}, chunks=[];
  let offset=0;
  const place=buf=>{const at=offset;chunks.push(buf);offset+=buf.length;return at;};
  for(const id of names) {
    const was=old?.head.people[id];
    if(old&&was&&!wanted.includes(id)) {
      const ix=Math.ceil(was.count/2)*4;
      header.people[id]={...was,v:place(old.data.subarray(was.v,was.v+was.verts*32)),i:place(old.data.subarray(was.i,was.i+ix))};
      continue;
    }
    if(!wanted.includes(id))continue;
    const p=built[id];
    header.people[id]={v:place(p.buf),verts:p.verts,i:place(p.ix),count:p.count,joints:p.joints,height:p.height,
      normal:people[id].normal?people[id].clothes:null,garment:!!people[id].clothes};
    console.log(id,p.verts+' vertices',p.count/3+' triangles');
  }
  let json=Buffer.from(JSON.stringify(header));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
  const size=Buffer.alloc(4);size.writeUInt32LE(json.length);
  writeFileSync(file,Buffer.concat([size,json,...chunks]));
  console.log('cast.bin',((offset+json.length)/1048576).toFixed(1)+' MiB');
}

if(isMainThread&&make!=='mesh') {
  const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
  const browser=await chromium.launch({channel:'chrome'}), page=await browser.newPage();
  await page.addScriptTag({path:fileURLToPath(new URL('paint.js',import.meta.url))});
  const save=(name,url)=>writeFileSync(new URL(name,out),Buffer.from(url.split(',')[1],'base64'));
  const png=path=>'data:image/png;base64,'+readFileSync(path).toString('base64');
  for(const id of wanted) {
    const s=people[id];
    save(id+'-face.webp',await page.evaluate(f=>window.Paint.face(f),{...s.face,woman:s.sex==='female'}));
    if(!s.clothes)continue;
    const folder=dir+'/clothes/'+s.clothes+'/';
    save(id+'-suit.webp',await page.evaluate(([u,g])=>window.Paint.garment(u,g),[png(folder+s.texture),{zones:s.zones}]));
    const n=new URL(s.clothes+'-normal.webp',out);
    if(s.normal&&!existsSync(n))save(s.clothes+'-normal.webp',await page.evaluate(u=>window.Paint.normal(u),png(folder+s.normal)));
  }
  await browser.close();
}
