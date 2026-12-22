// MakeHuman source data: base mesh, morph targets, garment fitting and a reduced game rig.
import { readFileSync } from 'node:fs';

export function readObj(path) {
  const v=[], t=[], faces=[];
  let group='';
  for (const line of readFileSync(path,'utf8').split('\n')) {
    const p=line.trim().split(/\s+/);
    if (p[0]==='v') v.push([+p[1],+p[2],+p[3]]);
    else if (p[0]==='vt') t.push([+p[1],+p[2]]);
    else if (p[0]==='g') group=p[1];
    else if (p[0]==='f') {
      const c=p.slice(1).map(s=>s.split('/').map(n=>Number(n)-1));
      faces.push({group, v:c.map(a=>a[0]), t:c.map(a=>a[1])});
    }
  }
  return {v,t,faces};
}
export function readTarget(path) {
  return readFileSync(path,'utf8').split('\n').filter(l=>/^\d/.test(l)).map(l=>l.trim().split(/\s+/).map(Number));
}
export function morph(v,target,amount=1) {
  for (const [i,x,y,z] of target) { v[i][0]+=x*amount; v[i][1]+=y*amount; v[i][2]+=z*amount; }
}
export function readClo(path) {
  const lines=readFileSync(path,'utf8').split('\n');
  const scale=[null,null,null], refs=[], hide=new Set();
  let mode='';
  for (const raw of lines) {
    const line=raw.trim(), p=line.split(/\s+/);
    if (!line || line[0]==='#') continue;
    const axis=['x_scale','y_scale','z_scale'].indexOf(p[0]);
    if (axis>=0) scale[axis]=[+p[1],+p[2],+p[3]];
    else if (p[0]==='verts') mode='verts';
    else if (p[0]==='delete_verts') mode='hide';
    else if (/^[a-z]/i.test(p[0])) mode='';
    else if (mode==='verts') {
      if (p.length===1) refs.push({v:[+p[0]],w:[1],d:[0,0,0]});
      else refs.push({v:p.slice(0,3).map(Number),w:p.slice(3,6).map(Number),d:p.slice(6,9).map(Number)});
    } else if (mode==='hide') {
      const n=line.match(/\d+|-/g);
      for (let i=0;i<n.length;i++) {
        if (n[i+1]==='-') { for (let k=+n[i];k<=+n[i+2];k++) hide.add(k); i+=2; }
        else hide.add(+n[i]);
      }
    }
  }
  return {scale,refs,hide};
}
export function fit(clo,body) {
  const s=clo.scale.map((a,k)=>Math.abs(body[a[0]][k]-body[a[1]][k])/a[2]);
  return clo.refs.map(({v,w,d})=>[0,1,2].map(k=>v.reduce((sum,i,j)=>sum+body[i][k]*w[j],0)+d[k]*s[k]));
}

// The face rig keeps a jaw, lids, brows and mouth corners. The twist bones fold into the limbs.
export const bones=[
  ['hips',null,'spine05____head'],
  ['waist','hips','spine04____head'],
  ['chest','waist','spine02____head'],
  ['neck','chest','neck01____head'],
  ['head','neck','head____head'],
  ['jaw','head','jaw____head'],
  ...['L','R'].flatMap(s=>[
    ['lid'+s,'head','eye.'+s+'____head'],
    ['eye'+s,'head','eye.'+s+'____head'],
    ['brow'+s,'head','oculi01.'+s+'____tail'],
    ['smile'+s,'head','risorius03.'+s+'____tail'],
    ['clav'+s,'chest','clavicle.'+s+'____head'],
    ['arm'+s,'clav'+s,'upperarm01.'+s+'____head'],
    ['fore'+s,'arm'+s,'lowerarm01.'+s+'____head'],
    ['twist'+s,'fore'+s,'lowerarm02.'+s+'____head'],
    ['hand'+s,'twist'+s,'wrist.'+s+'____head'],
    ['thumb'+s,'hand'+s,'finger1-1.'+s+'____head'],
    ['thumbTip'+s,'thumb'+s,'finger1-2.'+s+'____head'],
    ...[2,3,4,5].flatMap(f=>[
      ['f'+f+s,'hand'+s,`finger${f}-1.${s}____head`],
      ['g'+f+s,'f'+f+s,`finger${f}-2.${s}____head`]]),
    ['thigh'+s,'hips','upperleg01.'+s+'____head'],
    ['shin'+s,'thigh'+s,'lowerleg01.'+s+'____head'],
    ['foot'+s,'shin'+s,'foot.'+s+'____head'],
    ['toe'+s,'foot'+s,'toe1-1.'+s+'____head']])
];
export const boneIndex=Object.fromEntries(bones.map((b,i)=>[b[0],i]));
function reduce(name) {
  const s=name.endsWith('.L')?'L':name.endsWith('.R')?'R':'', n=name.replace(/\.[LR]$/,'');
  if (n==='root'||n==='pelvis'||n==='spine05') return 'hips';
  if (n==='spine04'||n==='spine03') return 'waist';
  if (n==='spine02'||n==='spine01'||n==='breast') return 'chest';
  if (n==='neck01'||n==='neck02') return 'neck';
  if (n==='jaw'||n==='special04'||/^tongue/.test(n)||n==='oris01'||n==='oris02'||n==='oris06'&&s||n==='oris07') return 'jaw';
  if (n==='orbicularis03') return 'lid'+s;
  if (n==='eye') return 'eye'+s;
  if (n==='oculi01'||n==='oculi02') return 'brow'+s;
  if (n==='risorius03') return 'smile'+s;
  if (n==='clavicle'||n==='shoulder01') return 'clav'+s;
  if (/^upperarm/.test(n)) return 'arm'+s;
  if (n==='lowerarm01') return 'fore'+s;
  if (n==='lowerarm02') return 'twist'+s;
  if (n==='wrist'||/^metacarpal/.test(n)) return 'hand'+s;
  if (n==='finger1-1') return 'thumb'+s;
  if (/^finger1/.test(n)) return 'thumbTip'+s;
  const f=/^finger(\d)-(\d)/.exec(n);
  if (f) return (f[2]==='1'?'f':'g')+f[1]+s;
  if (/^upperleg/.test(n)) return 'thigh'+s;
  if (/^lowerleg/.test(n)) return 'shin'+s;
  if (n==='foot') return 'foot'+s;
  if (/^toe/.test(n)) return 'toe'+s;
  return 'head';
}
export function loadHuman(dir) {
  const obj=readObj(dir+'/base.obj');
  const rig=JSON.parse(readFileSync(dir+'/default.mhskel','utf8'));
  const raw=JSON.parse(readFileSync(dir+'/default_weights.mhw','utf8')).weights;
  const weights=obj.v.map(()=>new Map());
  for (const [name,list] of Object.entries(raw)) {
    const b=boneIndex[reduce(name)];
    for (const [i,w] of list) weights[i].set(b,(weights[i].get(b)||0)+w);
  }
  return {...obj,rig,weights};
}
export function joints(human,v) {
  return bones.map(([,,key])=>{
    const ids=human.rig.joints[key];
    if (!ids) throw new Error('Missing joint '+key);
    return [0,1,2].map(k=>ids.reduce((s,i)=>s+v[i][k],0)/ids.length);
  });
}
// The four strongest influences as bytes that always sum to 255.
export function pack(map) {
  const top=[...map].filter(a=>a[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4);
  if (!top.length) top.push([0,1]);
  const sum=top.reduce((s,a)=>s+a[1],0), out=[[0,0,0,0],[0,0,0,0]];
  let left=255;
  top.forEach(([b,w],i)=>{ out[0][i]=b; out[1][i]=Math.round(w/sum*255); left-=out[1][i]; });
  out[1][0]+=left;
  return out;
}
export function blend(ref,weights) {
  const map=new Map();
  ref.v.forEach((i,j)=>{ for (const [b,w] of weights[i]) map.set(b,(map.get(b)||0)+w*Math.max(0,ref.w[j])); });
  return map;
}
