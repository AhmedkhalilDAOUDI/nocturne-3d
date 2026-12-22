// Accumulates one character mesh and writes the packed actor vertex format.
import { pack, boneIndex } from './human.mjs';
const V=(a,b,f)=>[f(a[0],b[0]),f(a[1],b[1]),f(a[2],b[2])];
export const sub=(a,b)=>V(a,b,(x,y)=>x-y), add=(a,b)=>V(a,b,(x,y)=>x+y);
export const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const unit=a=>mul(a,1/(Math.hypot(...a)||1));
export const mix=(a,b,t)=>a+(b-a)*t;
export const step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export const hex=c=>typeof c==='number'?[c>>16&255,c>>8&255,c&255]:c;
export const shade=(c,k)=>hex(c).map(v=>Math.min(255,Math.max(0,Math.round(v*k))));
export const blendColor=(a,b,t)=>{a=hex(a);b=hex(b);return a.map((v,i)=>Math.round(mix(v,b[i],t)));};

export class Builder {
  constructor(){this.v=[];this.ix=[];}
  add(p,n,uv,color,mat,bones,weights){this.v.push({p,n,uv,color:hex(color),mat,bones,weights});return this.v.length-1;}
  // Smooth normals follow shared positions, so UV seams do not crease.
  surface(points,faces,{uv,color,mat,weights,split=null}) {
    const normals=points.map(()=>[0,0,0]);
    for(const f of faces) for(let i=2;i<f.v.length;i++) {
      const a=points[f.v[0]],b=points[f.v[i-1]],c=points[f.v[i]],n=cross(sub(b,a),sub(c,a));
      for(const k of [f.v[0],f.v[i-1],f.v[i]])for(let q=0;q<3;q++)normals[k][q]+=n[q];
    }
    const seen=new Map();
    for(const f of faces) {
      const ids=f.v.map((i,j)=>{
        const key=i+'/'+(f.t?f.t[j]:0)+'/'+(split?split(f):0);
        if(!seen.has(key)) {
          const [bones,w]=pack(weights(i));
          seen.set(key,this.add(points[i],unit(normals[i]),uv?uv(i,f.t?.[j],f):[0,0],color(i,f),typeof mat==='function'?mat(i,f):mat,bones,w));
        }
        return seen.get(key);
      });
      for(let i=2;i<ids.length;i++)this.ix.push(ids[0],ids[i-1],ids[i]);
    }
  }
  // Rows by columns. Used for hair, skirts and lofted shoes.
  grid(rows,{closed=true,color,mat,weights,uv,flip=false}) {
    const w=rows[0].length, points=rows.flat(), faces=[];
    for(let j=1;j<rows.length;j++)for(let k=0;k<(closed?w:w-1);k++) {
      const a=(j-1)*w+k,b=(j-1)*w+(k+1)%w,c=j*w+(k+1)%w,d=j*w+k;
      const q=flip?[a,d,c,b]:[a,b,c,d];
      faces.push({v:q,t:closed&&k===w-1?q.map(i=>i%w===0?1:0):undefined});
    }
    this.surface(points,faces,{mat,weights:i=>weights(points[i],i),
      color:i=>typeof color==='function'?color(points[i],Math.floor(i/w),i%w):color,
      uv:(i,seam)=>uv?uv(Math.floor(i/w),seam?w:i%w):[(seam?w:i%w)/w,Math.floor(i/w)/(rows.length-1)]});
  }
  // Bring in shapes from the game's own modelling kit. Its units are metres, the bake uses decimetres.
  mesh(m,scale=10) {
    const base=this.v.length, a=m.vertices;
    for(let i=0;i<a.length;i+=15) {
      const t=Math.round(a[i+14]*255);
      this.add([a[i]*scale,a[i+1]*scale,a[i+2]*scale],[a[i+3],a[i+4],a[i+5]],[a[i+10],a[i+11]],
        [a[i+6],a[i+7],a[i+8]].map(c=>Math.round(c*255)),a[i+9],[a[i+12],a[i+13],0,0],[255-t,t,0,0]);
    }
    for(const i of m.indices)this.ix.push(i+base);
  }
  // 32 bytes: position f32x3, normal s8x4, uv u16x2, colour+material u8x4, bones u8x4, weights u8x4.
  encode(ground,scale) {
    const buf=Buffer.alloc(this.v.length*32);
    this.v.forEach((v,i)=>{
      const o=i*32;
      buf.writeFloatLE(v.p[0]*scale,o);buf.writeFloatLE((v.p[1]-ground)*scale,o+4);buf.writeFloatLE(v.p[2]*scale,o+8);
      v.n.forEach((c,k)=>buf.writeInt8(Math.max(-127,Math.min(127,Math.round((c||0)*127))),o+12+k));
      v.uv.forEach((c,k)=>buf.writeUInt16LE(Math.max(0,Math.min(65535,Math.round(c*65535))),o+16+2*k));
      v.color.forEach((c,k)=>buf.writeUInt8(c,o+20+k));buf.writeUInt8(v.mat,o+23);
      v.bones.forEach((c,k)=>buf.writeUInt8(c,o+24+k));v.weights.forEach((c,k)=>buf.writeUInt8(c,o+28+k));
    });
    if(this.v.length>65535)throw new Error('Too many vertices for 16-bit indices');
    const ix=Buffer.alloc(Math.ceil(this.ix.length/2)*4);
    this.ix.forEach((n,i)=>ix.writeUInt16LE(n,i*2));
    return {buf,ix,count:this.ix.length};
  }
}
export const on=(...pairs)=>new Map(pairs.map(([b,w])=>[boneIndex[b],w]));
