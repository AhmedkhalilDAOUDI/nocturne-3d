'use strict';

// Indexed geometry in meters. Matrices are column-major throughout, Y is up.
const Vec = (() => {
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,v)=>[a[0]*v,a[1]*v,a[2]*v];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/(Math.sqrt(dot(a,a))||1));
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const mix=(a,b,u)=>a+(b-a)*u;
  const lerp=(a,b,u)=>[mix(a[0],b[0],u),mix(a[1],b[1],u),mix(a[2],b[2],u)];
  const delta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
  return {add,sub,mul,dot,cross,unit,clamp,mix,lerp,delta};
})();
const Mat = (() => {
  const move=(x=0,y=0,z=0)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1];
  const scale=(x,y=x,z=x)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1];
  const rotX=t=>{const c=Math.cos(t),s=Math.sin(t);return [1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];};
  const rotY=t=>{const c=Math.cos(t),s=Math.sin(t);return [c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1];};
  const rotZ=t=>{const c=Math.cos(t),s=Math.sin(t);return [c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1];};
  const mul=(a,b)=>{
    const m=new Array(16);
    for(let i=0;i<16;i+=4) for(let j=0;j<4;j++)
      m[i+j]=a[j]*b[i]+a[j+4]*b[i+1]+a[j+8]*b[i+2]+a[j+12]*b[i+3];
    return m;
  };
  const chain=(first,...args)=>args.reduce(mul,first);
  const rotate=(rx,ry,rz)=>chain(rotZ(rz),rotY(ry),rotX(rx));
  const hinge=(p,m)=>chain(move(...p),m,move(-p[0],-p[1],-p[2]));
  const point=(m,[x,y,z],w=1)=>[m[0]*x+m[4]*y+m[8]*z+w*m[12],m[1]*x+m[5]*y+m[9]*z+w*m[13],m[2]*x+m[6]*y+m[10]*z+w*m[14]];
  return {move,scale,mul,chain,rotX,rotY,rotZ,rotate,hinge,point};
})();
const M = Object.freeze({
  matte:0, gold:1, satin:2, lacquer:3, light:4, glass:5, soft:6, marble:7, unlit:8,
  floor:9, hair:10, pinstripe:11, zebra:12, wood:13, silk:14, spark:15, iris:16, rug:17, key:18, fire:19,
  facade:20, river:21, beacon:22, dial:23, pane:24, cloth:25, sequin:26, moonlit:27
});

class Mesh {
  static stride=15;
  constructor() {
    this.vertices=[];
    this.indices=[];
    this.glows=[];
    this.bone=0;
    this.skin=null;
    this.model=null;
    this.normal=null;
  }
  transform(matrix,fn,normal=matrix) {
    const old=this.model,prev=this.normal;
    this.model=old?Mat.mul(old,matrix):matrix;
    this.normal=prev?Mat.mul(prev,normal):normal;
    try{fn(this);}finally{this.model=old;this.normal=prev;}
  }
  place(x,y,z,yaw,fn){this.transform(Mat.mul(Mat.move(x,y,z),Mat.rotY(yaw)),fn);}
  rotate(rx,ry,rz,fn){this.transform(Mat.rotate(rx,ry,rz),fn);}
  scale(x,y,z,fn){this.transform(Mat.scale(x,y,z),fn,Mat.scale(1/x,1/y,1/z));}
  bind(bone,fn,skin=null) {
    const previous=this.bone,old=this.skin;
    this.bone=bone; this.skin=skin;
    try{fn(this);}finally{this.bone=previous;this.skin=old;}
  }
  clear(){this.vertices.length=this.indices.length=this.glows.length=0;}
  glow(x,y,z,r,color,power=.5) {
    const p=this.model?Mat.point(this.model,[x,y,z]):[x,y,z];
    this.glows.push(...p,r,(color>>16&255)/255,(color>>8&255)/255,(color&255)/255,power);
  }
  vertex(p,n,color,mat=0,u=0,v=0) {
    if(this.model){
      p=Mat.point(this.model,p);
      n=Vec.unit(Mat.point(this.normal,n,0));
    }
    const bind=this.skin?this.skin(p,n):null;
    const i=this.vertices.length/Mesh.stride;
    this.vertices.push(p[0],p[1],p[2],n[0],n[1],n[2],
      (color>>16&255)/255,(color>>8&255)/255,(color&255)/255,
      mat,u,v,bind?bind[0]:this.bone,bind?bind[1]:this.bone,bind?bind[2]:0);
    return i;
  }
  tri(a,b,c,color,mat=0) {
    const n=Vec.unit(Vec.cross(Vec.sub(b,a),Vec.sub(c,a)));
    const i=this.vertex(a,n,color,mat);
    this.vertex(b,n,color,mat,1,0);
    this.vertex(c,n,color,mat,0,1);
    this.indices.push(i,i+1,i+2);
  }
  quad(a,b,c,d,color,mat=0,uv) {
    const n=Vec.unit(Vec.cross(Vec.sub(c,a),Vec.sub(d,b)));
    const i=this.vertex(a,n,color,mat,uv?uv[0][0]:0,uv?uv[0][1]:0);
    this.vertex(b,n,color,mat,uv?uv[1][0]:1,uv?uv[1][1]:0);
    this.vertex(c,n,color,mat,uv?uv[2][0]:1,uv?uv[2][1]:1);
    this.vertex(d,n,color,mat,uv?uv[3][0]:0,uv?uv[3][1]:1);
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  box(x,y,z,w,h,d,color,mat=0) {
    const l=x-w*.5,r=x+w*.5,t=y+h*.5,b=y-h*.5,f=z+d*.5,k=z-d*.5;
    const a=[l,b,f],c=[r,b,f],e=[r,t,f],g=[l,t,f];
    const j=[l,b,k],m=[r,b,k],p=[r,t,k],q=[l,t,k];
    this.quad(a,c,e,g,color,mat);this.quad(c,m,p,e,color,mat);
    this.quad(m,j,q,p,color,mat);this.quad(j,a,g,q,color,mat);
    this.quad(g,e,p,q,color,mat);this.quad(j,m,c,a,color,mat);
  }
  // Rows trace a series of rings. Inner seams share normals but can have separate UVs.
  grid(rows,color,mat=0,closed=true,normalAt=null,flip=false) {
    const height=rows.length,width=rows[0].length, base=this.vertices.length/Mesh.stride;
    const {unit,cross,sub,mul}=Vec;
    for(let j=0;j<height;j++) {
      const row=rows[j], upper=rows[Math.min(j+1,height-1)],lower=rows[Math.max(0,j-1)];
      for(let k=0;k<width;k++) {
        const hi=closed?(k+1)%width:Math.min(k+1,width-1);
        const lo=closed?(k+width-1)%width:Math.max(0,k-1);
        let n;
        if(normalAt)n=normalAt(j,k);
        else {
          let dx=sub(row[hi],row[lo]);
          if(Vec.dot(dx,dx)<1e-14) {
            const alt=j?lower:upper;
            dx=sub(alt[hi],alt[lo]);
          }
          n=unit(cross(dx,sub(upper[k],lower[k])));
        }
        this.vertex(row[k],flip?mul(n,-1):n,typeof color==='function'?color(j,k):color,mat,k/(closed?width:width-1),j/(height-1));
        if(j>0&&(closed||k<width-1)) {
          const a=base+(j-1)*width+k,b=a+hi-k;
          if(flip)this.indices.push(a,a+width,b+width,a,b+width,b);
          else this.indices.push(a,b,b+width,a,b+width,a+width);
        }
      }
    }
  }
  lathe(x,y,z,profile,color,mat=0,n=24) {
    const ring=Mesh.circle(n);
    const rows=profile.map(([r,h])=>ring.map(([s,c])=>[x+s*r,y+h,z+c*r]));
    this.grid(rows,color,mat,true,(j,k)=>{
      const a=profile[Math.max(0,j-1)], b=profile[Math.min(profile.length-1,j+1)];
      const len=Math.hypot(b[1]-a[1],b[0]-a[0])||1, radial=(b[1]-a[1])/len;
      return [ring[k][0]*radial,(a[0]-b[0])/len,ring[k][1]*radial];
    });
  }
  cylinder(x,y,z,rb,rt,h,color,mat=0,n=24) {
    this.lathe(x,y,z,[[rb,-h*.5],[rt,h*.5]],color,mat,n);
    for(const sign of [-1,1]) {
      const r=sign<0?rb:rt, ht=y+sign*h*.5;
      if(!r)continue;
      const normal=[0,sign,0],base=this.vertices.length/Mesh.stride;
      let i=0;
      for(const [s,c] of Mesh.circle(n)) {
        this.vertex([x+r*s,ht,z+r*c],normal,color,mat,s*.5+.5,c*.5+.5);
        if(i>1)this.indices.push(base,base+i-(sign>0?1:0),base+i-(sign<0?1:0));
        i++;
      }
    }
  }
  sphere(x,y,z,rx,ry,rz,color,mat=0,n=16,rings=10) {
    const circle=Mesh.circle(n),rows=[];
    for(let j=0;j<=rings;j++){
      const a=(j/rings-.5)*Math.PI,b=Math.cos(a);
      rows.push(circle.map(([s,c])=>[x+rx*s*b,y+ry*Math.sin(a),z+rz*c*b]));
    }
    this.grid(rows,color,mat,true,(j,k)=>{
      const p=rows[j][k];return Vec.unit([(p[0]-x)/(rx*rx),(p[1]-y)/(ry*ry),(p[2]-z)/(rz*rz)]);
    });
  }
  static circles=new Map();
  static circle(n) {
    if(!Mesh.circles.has(n))Mesh.circles.set(n,Array.from({length:n},(_,k)=>[Math.sin(k*2*Math.PI/n),Math.cos(k*2*Math.PI/n)]));
    return Mesh.circles.get(n);
  }
  rod(a,b,r,color,mat=0,n=8,r2=r) {
    this.tube([a,b],[r,r2],color,mat,n);
  }
  tube(points,r,color,mat=0,n=8) {
    const {unit,sub,cross,dot}=Vec;
    const circle=Mesh.circle(n),rows=[],normals=[];
    let dx;
    const last=points.length-1;
    const closed=last>2 && Math.hypot(...sub(points[0],points[last]))<.00001;
    for(let i=0;i<=last;i++){
      const a=points[i],dir=unit(sub(points[i===last?(closed?1:last):i+1],points[i===0?(closed?last-1:0):i-1]));
      if(!dx||Math.abs(dot(dir,dx))>.999)dx=Math.abs(dir[0])<.85?[1,0,0]:[0,1,0];
      const dz=unit(cross(dx,dir));
      dx=cross(dir,dz);
      const radius=typeof r==='number'?r:r[i];
      const normal=circle.map(([s,c])=>[s*dx[0]+c*dz[0],s*dx[1]+c*dz[1],s*dx[2]+c*dz[2]]);
      normals.push(normal);
      rows.push(normal.map(v=>[a[0]+radius*v[0],a[1]+radius*v[1],a[2]+radius*v[2]]));
    }
    this.grid(rows,color,mat,true,(i,k)=>normals[i][k]);
  }
  ring(x,y,z,r,wire,color,mat=0,n=36,sides=7) {
    const path=Mesh.circle(n).map(([s,c])=>[x+s*r,y,z+c*r]);
    path.push(path[0]);
    this.tube(path,wire,color,mat,sides);
  }
}
if(typeof module!=='undefined')module.exports={Mesh,M,Mat,Vec};
