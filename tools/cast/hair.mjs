// Hair as sculpted shells. Columns run from the crown over the skull, then hang free below the ears.
import { sub, add, mul, cross, dot, unit, mix, step, shade, on } from './build.mjs';
const {PI,sin,cos,abs,atan2,max,min,hypot,pow}=Math;

// Smooth interpolation through [angle in degrees, value] stops, mirrored left to right.
export const around=stops=>az=>{
  const d=abs(az)*180/PI;
  for(let i=1;i<stops.length;i++) if(d<=stops[i][0]) {
    const [a,x]=stops[i-1],[b,y]=stops[i];
    return mix(x,y,step(a,b,d));
  }
  return stops.at(-1)[1];
};
export function skull(points,faces,c) {
  const tris=[];
  for(const f of faces)for(let i=2;i<f.v.length;i++) {
    const t=[f.v[0],f.v[i-1],f.v[i]].map(k=>sub(points[k],c));
    if(t.some(p=>abs(p[0])>.745))continue; // leave the ears out
    tris.push(t);
  }
  for(const t of tris) { // a bounding cone per triangle rejects nearly every candidate
    t.axis=unit(add(add(t[0],t[1]),t[2]));
    t.cone=min(...t.map(p=>dot(unit(p),t.axis)))-1e-4;
  }
  const W=180, Hh=90, table=new Float32Array(W*(Hh+1));
  for(let j=0;j<=Hh;j++)for(let i=0;i<W;i++) {
    const phi=j/Hh*PI,th=i/W*2*PI-PI,dir=[sin(phi)*sin(th),cos(phi),sin(phi)*cos(th)];
    let best=0;
    for(const t of tris) {
      if(dot(dir,t.axis)<t.cone)continue;
      const [a,b,d]=t,e=sub(b,a),g=sub(d,a),p=cross(dir,g),det=dot(e,p);
      if(abs(det)<1e-9)continue;
      const s=mul(a,-1),u=dot(s,p)/det; if(u<-1e-4||u>1.0001)continue;
      const q=cross(s,e),v=dot(dir,q)/det; if(v<-1e-4||u+v>1.0001)continue;
      best=max(best,dot(g,q)/det);
    }
    table[j*W+i]=best||.8;
  }
  return ([x,y,z])=>{
    const f=Math.acos(max(-1,min(1,y)))/PI*Hh, g=(atan2(x,z)+PI)/(2*PI)*W;
    const j=min(Hh-1,Math.floor(f)), i=Math.floor(g), v=f-j, u=g-i;
    const at=(a,b)=>table[b*W+(a%W+W)%W];
    return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v);
  };
}
/* style:
   tilt      crown leans back by this many radians
   line      hairline height above the head joint by azimuth
   volume    (azimuth, s, y) thickness in decimetres
   wave      {amp,freq,phase(az),power}
   hang      {from: y, end: az=>y, width: (az,t)=>radius, curl, start: degrees} */
export function hair(b,ray,c,style,color) {
  const N=style.columns||150, A=style.rows||40, H=style.hang?style.hangRows||44:0;
  const rows=Array.from({length:A+H+1},()=>[]), tone=rows.map(()=>[]);
  const tilt=style.tilt||0, ct=cos(tilt), st=sin(tilt);
  const wave=style.wave||{amp:0,freq:1};
  for(let k=0;k<N;k++) {
    const th=2*PI*k/N;
    const dirAt=phi=>{
      const y=cos(phi),r=sin(phi),x=r*sin(th),z=r*cos(th);
      return [x,y*ct+z*st,z*ct-y*st];
    };
    // Walk down the skull to the hairline.
    const surface=phi=>{const d=dirAt(phi);return add(c,mul(d,ray(d)));};
    let limit=0;
    for(let phi=.05;phi<2.6;phi+=.02) {
      const p=surface(phi), az=atan2(p[0],p[2]-c[2]);
      const stop=style.hang&&abs(az)*180/PI>(style.hang.start||50)?max(style.hang.from,style.line(az)):style.line(az);
      if(p[1]<stop+c[1])break;
      limit=phi;
    }
    let length=0, last=null;
    for(let j=0;j<=A;j++) {
      const s=j/A, phi=limit*(1-pow(1-s,1.25)), d=dirAt(max(.001,phi)), r=ray(d), p=add(c,mul(d,r));
      const az=atan2(p[0],p[2]-c[2]);
      if(last)length+=hypot(...sub(p,last)); last=p;
      const free=style.hang?step((style.hang.start||50)-7,(style.hang.start||50)+12,abs(az)*180/PI):0;
      const lip=mix(pow(max(0,1-pow(s,style.edge||7)),.5),1,free);
      const phase=wave.phase?wave.phase(az):0;
      const ridge=sin(length*wave.freq+phase), crest=Math.sign(ridge)*pow(abs(ridge),wave.power||.8);
      const h=(style.volume(az,s,p[1]-c[1])+wave.amp*crest*step(.12,.4,s))*lip;
      rows[j].push(add(p,mul(d,.012+max(0,h))));
      tone[j].push(1+.2*crest*(wave.amp?1:0)*step(.1,.35,s)-.25*(1-lip));
    }
    if(!H)continue;
    const root=rows[A][k], az=atan2(root[0],root[2]-c[2]), deg=abs(az)*180/PI;
    const free=step((style.hang.start||50)-7,(style.hang.start||50)+12,deg);
    const end=c[1]+style.hang.end(az), r0=hypot(root[0],root[2]-c[2]);
    for(let j=1;j<=H;j++) {
      const t=j/H, y=mix(root[1],end,t*free), L=length+(root[1]-y);
      const ridge=sin(L*wave.freq+(wave.phase?wave.phase(az):0)), crest=Math.sign(ridge)*pow(abs(ridge),wave.power||.8);
      const target=style.hang.width(az,t);
      let r=mix(r0,target,step(0,.45,t))+wave.amp*(style.hang.wave||1.6)*crest*step(0,.2,t);
      const curl=step(1-(style.hang.curl||.2),1,t);
      r-=curl*(style.hang.tuck??.24);
      const q=[sin(az)*r,y+curl*curl*.07,c[2]+cos(az)*r];
      rows[A+j].push(free<.02?root:q.map((v,i)=>mix(root[i],v,step(0,.35,free))));
      tone[A+j].push(1+.24*crest-.45*curl);
    }
  }
  const w=on(['head',1]);
  b.grid(rows.map(r=>r.slice()),{color:(p,j,k)=>shade(color,.92*tone[j][k]),mat:10,weights:()=>w,
    uv:(j,k)=>[k/N,j/(A+H)],flip:false});
}
