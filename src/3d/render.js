'use strict';

const Lens = (() => {
  const {sub,add,unit,cross,dot,mul}=Vec;
  function view(eye,target,degrees,aspect,near=.029){
    const f=unit(sub(target,eye)),right=unit(cross(f,[0,1,0])),up=cross(right,f);
    const tan=Math.tan(degrees*Math.PI/360);
    const x=mul(right,1/(tan*aspect)),y=mul(up,1/tan);
    const far=1800,a=(far+near)/(far-near),b=-2*far*near/(far-near);
    const m=new Float32Array([
      x[0],y[0],a*f[0],f[0],x[1],y[1],a*f[1],f[1],x[2],y[2],a*f[2],f[2],
      -dot(x,eye),-dot(y,eye),b-a*dot(f,eye),-dot(f,eye)
    ]);
    const rays=new Float32Array([...mul(right,tan*aspect),...mul(up,tan),...f]);
    function project(p) {
      const delta=sub(p,eye);
      const depth=dot(delta,f);
      return [.5+.5*dot(delta,x)/depth,.5-.5*dot(delta,y)/depth,depth];
    }
    function unproject(u,v) {
      return unit(add(f,add(mul(right,(u*2-1)*tan*aspect),mul(up,(1-2*v)*tan))));
    }
    return {m,eye,f,right,up,tan,rays,aspect,project,unproject};
  }
  return {view};
})();

class GLStage {
  constructor(canvas) {
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance'});
    if(!gl)throw new Error('Nocturne needs WebGL 2. Enable hardware acceleration or open the game in a browser with WebGL 2.');
    this.gl=gl;
    this.canvas=canvas;
    this.empty=gl.createVertexArray();
    this.programs={};
    for(const [name,source] of Object.entries(Shaders)) this.programs[name]=this.compile(name,source);
    this.identity=new Float32Array(Mat.move());
    this.createNoise();
    this.setShadows([]);
    this.setLights([]);
    this.quality=1;
    this.frames=0;
    this.width=0;
    this.height=0;
    this.lightData=new Float32Array(4*12);
    this.lightTints=new Float32Array(3*12);
    this.traffic=null;
  }
  compile(name,sources) {
    const gl=this.gl,p=gl.createProgram();
    sources.forEach((source,i)=>{
      const s=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);
      gl.shaderSource(s,source); gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(name+' shader '+gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    });
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(name+' pipeline '+gl.getProgramInfoLog(p));
    const slots={uNoise:0,uReflection:1,uShadow:2,uMain:3,uBloom:4,uFace:5,uCloth:6,uWeave:7,uBones:8};
    const program={p};
    gl.useProgram(p);
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const {name}=gl.getActiveUniform(p,i);
      const key=name.replace('[0]','');
      const loc=gl.getUniformLocation(p,name);
      program[key]=loc;
      if(key in slots)gl.uniform1i(loc,slots[key]);
    }
    return program;
  }
  texture(slot,width,height,data=null,repeat=false,mono=false) {
    const gl=this.gl,tex=gl.createTexture();
    this.bind(slot,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,mono?gl.R8:gl.RGBA8,width,height,0,mono?gl.RED:gl.RGBA,gl.UNSIGNED_BYTE,data);
    return tex;
  }
  bind(slot,tex){
    const gl=this.gl;
    gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,tex);
  }
  createNoise(){
    const bytes=new Uint8Array(256*256);
    let seed=27391;
    for(let i=0;i<bytes.length;i++) {seed=(Math.imul(1664525,seed)+1013904223)>>>0;bytes[i]=seed>>>24;}
    this.noise=this.texture(0,256,256,bytes,true,true);
  }
  setShadows(shadows) {
    // Persistent contact occlusion under each object. Screen-independent, in floor coordinates.
    const w=1024,h=640,bytes=new Uint8Array(w*h).fill(255);
    for(const [x,z,rx,rz,amount=.84,yaw=0] of shadows) {
      const r=Math.max(rx,rz)*1.52,c=Math.cos(yaw),s=Math.sin(yaw);
      for(let j=Math.max(0,Math.floor((z+9-r)*h/24));j<Math.min(h,(z+9+r)*h/24);j++)
        for(let i=Math.max(0,Math.floor((x+20-r)*w/40));i<Math.min(w,(x+20+r)*w/40);i++) {
          const px=(i+.5)*40/w-20-x,pz=(j+.5)*24/h-9-z;
          const d=Math.hypot((px*c-pz*s)/rx,(px*s+pz*c)/rz);
          bytes[i+j*w]*=1-amount*Math.exp(-1.6*d*d);
        }
    }
    if(this.shadow)this.gl.deleteTexture(this.shadow);
    this.shadow=this.texture(2,w,h,bytes,false,true);
  }
  setLights(lights){
    this.lights=lights.map(([x,y,z,r,color,power=1])=>({x,y,z,r,tint:[(color>>16&255)*power/255,(color>>8&255)*power/255,(color&255)*power/255]}));
  }
  sortLights(cam) {
    const x=cam.eye[0]+cam.f[0]*2.8,z=cam.eye[2]+cam.f[2]*2.8;
    for(const l of this.lights)l.priority=((l.x-x)**2+(l.z-z)**2+(l.y-2)**2)/(l.r*l.r);
    const sorted=this.lights.slice().sort((a,b)=>a.priority-b.priority);
    this.lightData.fill(0);this.lightTints.fill(0);
    for(let i=0;i<Math.min(12,sorted.length);i++) {
      const l=sorted[i];this.lightData.set([l.x,l.y,l.z,1/(l.r*l.r)],i*4);
      this.lightTints.set(l.tint,i*3);
    }
  }
  target(w,h,depth) {
    const gl=this.gl;
    const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    const tex=this.texture(3,w,h);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    let rb;
    if(depth){
      rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Could not allocate a WebGL render target.');
    return {fb,tex,w,h,rb};
  }
  resize(w,h,dpr=devicePixelRatio||1){
    const ratio=Math.min(dpr,1.8,Math.sqrt(2850000/(w*h)),2880/Math.max(w,h))*this.quality;
    const W=Math.max(2,Math.round(w*ratio)),H=Math.max(2,Math.round(h*ratio));
    if(this.width===W&&this.height===H)return;
    const gl=this.gl;
    for(const item of this.buffers||[]){
      gl.deleteFramebuffer(item.fb);gl.deleteTexture(item.tex);
      if(item.rb)gl.deleteRenderbuffer(item.rb);
    }
    this.width=this.canvas.width=W;
    this.height=this.canvas.height=H;
    const half=x=>Math.ceil(x*.48),small=x=>Math.ceil(x*.25);
    this.main=this.target(W,H,true);
    this.reflection=this.target(half(W),half(H),true);
    this.bloom=this.target(small(W),small(H),false);
    this.temp=this.target(small(W),small(H),false);
    this.buffers=[this.main,this.reflection,this.bloom,this.temp];
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  vao(sizes,instanced=false) {
    const gl=this.gl,id=gl.createVertexArray(),v=gl.createBuffer();
    gl.bindVertexArray(id);
    gl.bindBuffer(gl.ARRAY_BUFFER,v);
    const stride=sizes.reduce((a,b)=>a+b)*4;
    let offset=0;
    sizes.forEach((k,i)=>{
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,k,gl.FLOAT,false,stride,offset);
      offset+=k*4;
      if(instanced)gl.vertexAttribDivisor(i,1);
    });
    return {id,v};
  }
  upload(mesh,layer='inside',reuse=null) {
    const gl=this.gl;
    const item=reuse||this.vao([3,3,3,3,3]);
    gl.bindVertexArray(item.id);
    gl.bindBuffer(gl.ARRAY_BUFFER,item.v);
    const usage=reuse?gl.DYNAMIC_DRAW:gl.STATIC_DRAW;
    const vs=mesh.vertices instanceof Float32Array?mesh.vertices:new Float32Array(mesh.vertices);
    gl.bufferData(gl.ARRAY_BUFFER,vs,usage);
    item.ix=item.ix||gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,item.ix);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(mesh.indices),usage);
    if(!reuse) { // bounding box for culling
      const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
      for(let i=0;i<vs.length;i+=15)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],vs[i+k]);hi[k]=Math.max(hi[k],vs[i+k]);}
      item.bounds=[lo,hi];
    }
    item.count=mesh.indices.length; item.layer=layer;
    item.flareCount=mesh.glows.length/8;
    if(item.flareCount){
      item.lamps=item.lamps||this.vao([4,4],true);
      gl.bindBuffer(gl.ARRAY_BUFFER,item.lamps.v);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.glows),usage);
    }
    gl.bindVertexArray(null);
    return item;
  }
  // Packed 32-byte vertices from tools/cast. One row of the bone texture belongs to each actor.
  uploadActor(vertices,indices,count) {
    const gl=this.gl,item={id:gl.createVertexArray(),v:gl.createBuffer(),ix:gl.createBuffer(),count,layer:'inside',flareCount:0,actor:true};
    gl.bindVertexArray(item.id);
    gl.bindBuffer(gl.ARRAY_BUFFER,item.v);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    [[3,gl.FLOAT,false,0],[4,gl.BYTE,true,12],[2,gl.UNSIGNED_SHORT,true,16],[3,gl.UNSIGNED_BYTE,true,20],
      [1,gl.UNSIGNED_BYTE,false,23],[4,gl.UNSIGNED_BYTE,false,24],[4,gl.UNSIGNED_BYTE,true,28]].forEach(([n,type,norm,at],i)=>{
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,norm,32,at);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,item.ix);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return item;
  }
  picture(image) {
    const gl=this.gl,tex=gl.createTexture();
    this.bind(5,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return tex;
  }
  pose(data,width,rows) {
    const gl=this.gl;
    if(!this.boneMap){
      this.boneMap=gl.createTexture();this.bind(8,this.boneMap);
      for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    } else this.bind(8,this.boneMap);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,rows,0,gl.RGBA,gl.FLOAT,data);
  }
  drop(item){
    const gl=this.gl;
    if(!item)return;
    gl.deleteBuffer(item.ix);gl.deleteBuffer(item.v);gl.deleteVertexArray(item.id);
    if(item.lamps){gl.deleteBuffer(item.lamps.v);gl.deleteVertexArray(item.lamps.id);}
  }
  use(program,cam,mirror,time,width,height) {
    const gl=this.gl;
    gl.useProgram(program.p);
    if(program.uVP)gl.uniformMatrix4fv(program.uVP,false,cam.m);
    if(program.uEye)gl.uniform3fv(program.uEye,cam.eye);
    if(program.uTime)gl.uniform1f(program.uTime,time);
    if(program.uMirror)gl.uniform1f(program.uMirror,mirror);
    if(program.uSize)gl.uniform2f(program.uSize,width,height);
  }
  fullscreen(){
    const gl=this.gl;
    gl.bindVertexArray(this.empty);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  // True when all eight corners fall outside one side of the view.
  hiddenFrom(cam,[lo,hi],mirror) {
    const m=cam.m,out=[0,0,0,0,0];
    for(let i=0;i<8;i++) {
      const x=i&1?hi[0]:lo[0],y=(i&2?hi[1]:lo[1])*mirror,z=i&4?hi[2]:lo[2];
      const X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13],W=m[3]*x+m[7]*y+m[11]*z+m[15];
      out[0]+=X<-W;out[1]+=X>W;out[2]+=Y<-W;out[3]+=Y>W;out[4]+=W<0;
    }
    return out.includes(8);
  }
  begin(target){
    const gl=this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target?.fb||null);
    gl.viewport(0,0,target?.w||this.width,target?.h||this.height);
  }
  scene(cam,t,items,options,mirror) {
    const gl=this.gl;
    const fb=mirror<0?this.reflection:this.main;
    this.begin(fb);
    this.bind(1,mirror<0?null:this.reflection.tex);
    gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    const activate=program=>this.use(program,cam,mirror,t,fb.w,fb.h);
    activate(this.programs.sky);
    gl.uniformMatrix3fv(this.programs.sky.uRays,false,cam.rays);
    this.fullscreen();
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const light=program=>{
      if(!program.uLights)return;
      gl.uniform4fv(program.uLights,this.lightData);
      gl.uniform3fv(program.uTints,this.lightTints);
      if(this.bays)gl.uniform4fv(program.uBays,this.bays);
      gl.uniform3fv(program.uProtagonist,options.player||[100,0,100]);
      gl.uniform2fv(program.uSpeaker,options.speaker||[0,0]);
      gl.uniform1f(program.uTalking,options.speaker?1:0);
    };
    const skip=(item,layer)=>item.layer!==layer||!item.count||item.hidden||item.opacity===0||mirror<0&&(item.floor||item.skipMirror)||item.bounds&&!item.transform&&this.hiddenFrom(cam,item.bounds,mirror);
    for(const layer of ['outside','inside','glass']) {
      if(layer==='glass'&&mirror<0)continue;
      const program=layer==='outside'?this.programs.outside:this.programs.inside;
      activate(program);
      if(layer==='glass'){
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      }
      light(program);
      for(const item of items) {
        if(item.actor||skip(item,layer))continue;
        gl.bindVertexArray(item.id);
        gl.uniformMatrix4fv(program.uModel,false,item.transform||this.identity);
        if(program.uFloor)gl.uniform1i(program.uFloor,item.floor?1:0);
        if(program.uOpacity)gl.uniform1f(program.uOpacity,item.opacity??1);
        gl.drawElements(gl.TRIANGLES,item.count,gl.UNSIGNED_INT,0);
      }
      if(layer!=='inside')continue;
      const actor=this.programs.actor;
      activate(actor);light(actor);
      gl.uniform1i(actor.uFloor,0);
      if(this.boneMap)this.bind(8,this.boneMap);
      for(const item of items) {
        if(!item.actor||skip(item,layer))continue;
        this.bind(5,item.face);
        if(item.cloth)this.bind(6,item.cloth);
        if(item.weave)this.bind(7,item.weave);
        gl.bindVertexArray(item.id);
        gl.uniform1i(actor.uNormals,item.weave?1:0);
        gl.uniform1i(actor.uRow,item.row);
        gl.uniform1f(actor.uOpacity,item.opacity??1);
        gl.drawElements(gl.TRIANGLES,item.count,gl.UNSIGNED_SHORT,0);
      }
    }
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
    const halo=this.programs.glow;
    activate(halo);
    gl.uniform1f(halo.uScale,1/cam.tan);
    for(const item of items) if(!item.hidden&&item.flareCount&&!(mirror<0&&item.skipMirror)) {
      gl.bindVertexArray(item.lamps.id);
      gl.drawArraysInstanced(gl.TRIANGLES,0,3,item.flareCount);
    }
    gl.disable(gl.BLEND);gl.depthMask(true);gl.disable(gl.DEPTH_TEST);
  }
  frame(cam,t,items,options={}) {
    const gl=this.gl;
    this.sortLights(cam);
    if(options.reflect!==false)this.scene(cam,t,items,options,-1);
    this.scene(cam,t,items,options,1);
    const blur=this.programs.blur;
    gl.useProgram(blur.p);
    const pass=(src,dst,dx,dy,filter=false)=>{
      this.begin(dst);this.bind(3,src.tex);
      gl.uniform2f(blur.uAxis,dx/dst.w,dy/dst.h);
      gl.uniform1i(blur.uFilter,filter?1:0);
      this.fullscreen();
    };
    pass(this.main,this.temp,.62,0,true);
    pass(this.temp,this.bloom,0,.73);
    pass(this.bloom,this.temp,1.33,0);
    pass(this.temp,this.bloom,0,1.33);
    this.begin(null);this.bind(3,this.main.tex);this.bind(4,this.bloom.tex);
    this.use(this.programs.post,cam,1,t,this.width,this.height);
    this.fullscreen();
    this.frames++;
  }
}
if(typeof module!=='undefined')module.exports={Lens,GLStage};
