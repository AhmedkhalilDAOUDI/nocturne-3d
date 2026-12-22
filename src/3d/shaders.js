'use strict';
const Shaders = (()=>{
const baseGL=`#version 300 es
precision highp float;
precision highp int;
uniform mat4 uVP;
uniform vec3 uEye;
uniform float uTime, uMirror;
uniform vec2 uSize;
`;
const quadGL=`out vec2 uv;
void main(){
  uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(uv*2.-1.,1.,1.);
}`;
const sharedGL=`out vec4 pixel;
uniform sampler2D uNoise;
const float PI=3.141592654;
const vec3 moon=vec3(.22831,.20738,-.95129);
float noise2(vec2 p){return texture(uNoise,p/256.).r;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float cloud(vec2 p){
  return noise2(p)*.52+noise2(p*2.3)*.26+noise2(p*5.1)*.145+noise2(p*10.7)*.075;
}
vec3 horizon(vec3 d){
  return mix(vec3(.118,.193,.48),vec3(.493,.303,.56),exp(-8.*abs(d.y+.081))*.74);
}
float sat(float x){return clamp(x,0.,1.);}
float square(float x){return x*x;}
`;
const skyGL=`in vec2 uv;
uniform mat3 uRays;
void main(){
  vec3 d=normalize(uRays*vec3(uv*2.-1.,1.));
  d.y*=uMirror;
  float h=max(0.,d.y);
  float r=length(d-moon);
  vec2 p=d.xz/(h+.16);
  vec3 sky=mix(vec3(.003,.009,.065),horizon(d),exp2(-h*6.));
  sky+=vec3(.013,.046,.182)*exp(-square(h-.176)*76.);
  float n=cloud(p*3.8+vec2(.014*uTime,0.));
  float mist=smoothstep(.37,.772,n);
  sky+=vec3(.038,.048,.097)*(n*2.-.83);
  vec2 stars=vec2(atan(d.x,-d.z),d.y)*188.;
  vec2 cell=floor(stars);
  float v=hash(cell);
  float light=smoothstep(.971,.998,v)*(.69+.24*sin(v*752.+uTime*1.2));
  sky+=vec3(.83,.86,1.)*light*(1.-smoothstep(.0,.225,length(fract(stars)-.5)))*(1.-mist)*smoothstep(.06,.22,h);
  float halo=.31*exp(-r*7.)+.61*exp(-r*27.)+.42*exp(-abs(r-.053)*108.);
  sky+=vec3(.84,.91,1.1)*halo;
  vec2 disk=(d.xy-moon.xy)*18.6;
  float craters=cloud(disk*4.2)+noise2(disk*30.)*.15;
  vec3 diskColor=vec3(1.16,1.04,.84)*(.72+craters*.46);
  float a=fwidth(r)*.65;
  sky=mix(sky,diskColor,1.-smoothstep(.054-a,.054+a,r));
  float clouds=cloud(d.xz/(h+.083)*vec2(4.2,.71)+vec2(-uTime*.011,7.));
  float strand=smoothstep(.455,.72,clouds)*(.42+mist*.52)*smoothstep(.015,.143,h);
  sky=mix(sky,vec3(.13,.18,.38)+halo*vec3(1.,.965,.93)*.84,strand*.83);
  sky+=vec3(.09,.108,.146)*halo*pow(max(0.,1.-abs(clouds-.554)*22.),3.);
  float azimuth=atan(d.x,-d.z);
  for(int i=0;i<5;i++){
    float k=float(i);
    float base=-.72+.33*k+.033*cos(k*6.);
    float width=.003+.058*h;
    float x=azimuth-base-h*(.235+.41*sin(uTime*.144+k*3.8));
    float beam=1.-smoothstep(.12,1.,abs(x)/width);
    sky+=beam*vec3(.33,.416,.55)*smoothstep(0.,.093,h)*exp(-h*5.2);
  }
  pixel=vec4(sky,1.);
}`;
const modelGL=`layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 pigment;
layout(location=3) in vec3 surface;
uniform mat4 uModel;
out vec3 pos,norm,base,local;
out vec2 st;
flat out int mat;
void main(){
  mat=int(surface.x+.5);
  local=position;
  pos=(uModel*vec4(position,1.)).xyz;
  norm=mat3(uModel)*normal;
  base=pigment;
  st=surface.yz;
  gl_Position=uVP*vec4(pos.x,pos.y*uMirror,pos.z,1.);
}`;
const actorGL=`layout(location=0) in vec3 position;
layout(location=1) in vec4 normal;
layout(location=2) in vec2 surface;
layout(location=3) in vec3 pigment;
layout(location=4) in float kind;
layout(location=5) in vec4 bones;
layout(location=6) in vec4 weights;
uniform highp sampler2D uBones;
uniform int uRow;
out vec3 pos,norm,base,local;
out vec2 st;
flat out int mat;
mat3x4 bone(float i){
  int k=int(i+.5)*3;
  return mat3x4(texelFetch(uBones,ivec2(k,uRow),0),texelFetch(uBones,ivec2(k+1,uRow),0),texelFetch(uBones,ivec2(k+2,uRow),0));
}
void main(){
  mat=int(kind+.5);
  mat3x4 m=bone(bones.x)*weights.x+bone(bones.y)*weights.y+bone(bones.z)*weights.z+bone(bones.w)*weights.w;
  local=position;
  pos=vec4(position,1.)*m;
  norm=vec4(normal.xyz,0.)*m;
  base=pigment;
  st=surface;
  gl_Position=uVP*vec4(pos.x,pos.y*uMirror,pos.z,1.);
}`;
const cityGL=`in vec3 pos,norm,base,local;
in vec2 st;
flat in int mat;

vec3 towerClock(vec2 uv){
  vec2 d=uv-.5;
  float r=length(d);
  vec3 col=mix(vec3(1.13,.928,.661),vec3(.09,.051,.06),smoothstep(.46,.472,r));
  float m=atan(d.x,d.y);
  float marker=smoothstep(.93,.99,cos(m*12.))*smoothstep(.352,.367,r);
  float tick=smoothstep(.982,1.,cos(m*60.))*smoothstep(.425,.44,r);
  float hands=0.;
  for(int i=0;i<2;i++){
    float h=i==0?-.59:.74;
    float seg=i==0?.249:.366;
    vec2 b=vec2(sin(h),cos(h));
    float len=length(d-clamp(dot(b,d),-.04,seg)*b);
    hands+=1.-smoothstep(.012,.019,len);
  }
  return mix(col,vec3(.065,.031,.046),sat(marker+tick+hands));
}
void main(){
  vec3 rel=pos-uEye*vec3(1.,uMirror,1.);
  float d=length(rel);
  vec3 dir=rel/d;
  vec3 col=base;
  if(mat==20){
    vec2 pane=fract(st);
    vec2 id=floor(st)+floor(abs(norm.x)>.5?pos.x:pos.z)*vec2(.211,.537);
    float k=hash(id+55.7);
    float occupancy=noise2(floor(st/vec2(3.,1.))+id*.067);
    float lit=smoothstep(.34,.39,k*.73+occupancy*.27);
    vec2 w=abs(pane-.5);
    vec2 aa=clamp(fwidth(st)*.47,.005,.46);
    vec2 window=1.-smoothstep(vec2(.236,.303)-aa,vec2(.236,.303)+aa,w);
    float frame=window.x*window.y;
    float shade=.62+.23*abs(dot(normalize(norm),vec3(.6,.4,.74)))+.12*(.5-pane.y);
    vec3 gold=mix(vec3(1.,.49,.179),vec3(1.27,1.,.57),noise2(id*.48));
    if(hash(id*.27)>.845)gold=vec3(.52,.727,1.);
    col=base*shade+(.09+.12*occupancy)*vec3(.04,.13,.36);
    col*=.73+smoothstep(.018,.085,w.x)*.26;
    col=mix(col,vec3(.018,.04,.102)+gold*lit*(.43+.52*k)*(.88+.24*step(.38,pane.y)),frame);
    col+=gold*lit*.055;
  } else if(mat==21){
    float streak=noise2(vec2(pos.x*.26+.025*uTime,pos.z*1.8))*.85+noise2(pos.xz*vec2(.033,.06))*.24;
    col=mix(vec3(.043,.088,.28),vec3(.83,.48,.21),smoothstep(.81,1.16,streak)*.95);
    col+=vec3(.11,.32,.85)*square(streak)*.42;
  } else if(mat==22){
    float p=mod(uTime,5.6);
    col=vec3(.11,.55,1.52)*(p<.43||(p>.79&&p<1.22)?1.48:.47);
  } else if(mat==23)col=towerClock(st);
  else if(mat==4)col*=1.29;
  float haze=1.-exp(-max(0.,d-49.)*.00154);
  vec3 air=mix(vec3(.064,.108,.315),horizon(dir),smoothstep(40.,555.,d));
  haze*=mat==4||mat>=22?.6:1.;
  vec3 rgb=mix(col,air,min(.957,haze));
  rgb+=vec3(.046,.085,.19)*exp(-max(0.,pos.y+54.)*.025)*smoothstep(31.,124.,d);
  pixel=vec4(rgb,1.);
}`;
const insideGL=`in vec3 pos,norm,base,local;
in vec2 st;
flat in int mat;
uniform sampler2D uReflection,uShadow;
uniform vec4 uLights[12];
uniform vec3 uTints[12];
uniform float uOpacity;
uniform bool uFloor;
uniform vec3 uProtagonist;
uniform vec2 uSpeaker;
uniform float uTalking;
uniform vec4 uBays[5];
// Moonlight through the north windows: follow the ray back to the glass and test arch and glazing bars.
float moonbeam(vec3 p){
  float t=(p.z+8.8)/-moon.z;
  if(t<.05||p.z>3.1)return 0.;
  vec2 h=p.xy+moon.xy*t;
  float soft=.012+.011*t,side=floor((p.x+7.5)/15.);
  for(int i=0;i<5;i++){
    vec4 b=uBays[i];
    float x=(h.x-b.x)/b.y;
    if(abs(x)>=1.||floor((b.x+7.5)/15.)!=side)continue;
    float top=b.z+b.w*sqrt(1.-x*x);
    float lit=smoothstep(-soft,soft,top-h.y)*smoothstep(1.,1.-soft*1.5,abs(x));
    float w=b.y>5.?1.387:b.y/3.;
    float bar=abs(fract((h.x-b.x)/w+.5)-.5)*w;
    lit*=smoothstep(.02,.03+soft*1.6,bar)*(1.-.75*(1.-smoothstep(.02,.04+soft,abs(h.y-b.z))));
    return lit*smoothstep(.1,.25,h.y);
  }
  return 0.;
}
#ifdef ACTOR
uniform sampler2D uFace,uCloth,uWeave;
uniform bool uNormals;
#endif
vec3 gilded(vec3 r) {
  float band=pow(abs(sin(atan(r.x,r.z)*6.+r.y*2.2)),24.);
  float line=exp(-abs(r.y-.08)*21.);
  float ceiling=smoothstep(.08,.16,r.y)*(1.-smoothstep(.32,.99,r.y));
  vec3 sky=mix(vec3(.247,.156,.211),vec3(.824,.756,.528),ceiling);
  sky+=vec3(.9,.604,.29)*(band+.84*line);
  sky+=vec3(.59,.789,1.12)*exp(-abs(r.y-.44)*6.)*smoothstep(.1,.6,-r.z);
  sky+=vec3(.82,.62,.41)*pow(abs(sin(r.y*9.+r.z*2.3)),41.);
  return sky;
}
void main(){
  vec3 eye=uEye*vec3(1.,uMirror,1.);
  vec3 v=normalize(eye-pos);
  vec3 n=normalize(norm);
  if(dot(n,v)<0.)n=-n;
  if(uOpacity<1. && hash(gl_FragCoord.xy)>uOpacity)discard;
  if(uMirror>0.&&hash(gl_FragCoord.xy+3.)>smoothstep(.22,.62,distance(eye,pos)))discard; // melt whatever brushes the lens
  vec3 ref=reflect(-v,n);
  float fres=pow(1.-sat(dot(n,v)),3.);
  vec2 screen=gl_FragCoord.xy/uSize;
  vec3 albedo=base;
  bool skin=mat==6,velvet=mat==2,metal=mat==1,chrome=mat==5;
  bool polished=mat==3||mat==7||mat==13, silk=mat==14, hair=mat==10;
  vec2 uv=pos.xz+pos.y*vec2(.228,.785);
  if(mat==4||mat==8||mat==15||mat==19) {
    float wave=mat==15?1.+.22*sin(uTime*2.6+dot(pos,vec3(20.,103.,11.))):1.;
    if(mat==19)wave=.83+(noise2(vec2(pos.x*5.,pos.y*13.-uTime*4.))-.5)*.91;
    vec3 lamp=base*wave*(mat==8?1.:1.28);
    float peak=max(1.,max(lamp.r,max(lamp.g,lamp.b)));
    pixel=vec4(lamp/peak+(peak-1.)*.3,1.);return; // keep amber from clipping to yellow
  }
  if(mat==24) {
    // Fine glints catch the interior lights on the polished window panes.
    float ribbon=pow(max(0.,cos((st.x-.38*st.y)*9.7)),16.);
    float rain=noise2(vec2(st.x*375.,st.y*107.+uTime*1.4));
    float bead=smoothstep(.88,.96,rain)*smoothstep(.57,.94,noise2(st*vec2(120.,47.)));
    pixel=vec4(vec3(.38,.54,.98),.025+ribbon*.043+.045*fres+bead*.24);return;
  }
  if(mat==7||mat==9) {
    float grain=cloud(uv*1.94);
    float small=noise2(uv*44.);
    float marble=sin(uv.x*1.7+uv.y+grain*8.2+small*.21);
    albedo*=.74+.42*grain+.105*small;
    albedo+=vec3(.13,.135,.17)*smoothstep(.986,.9999,marble)*max(0.,.4-small*.24);
  } else if(mat==11){
    albedo+=vec3(.085,.07,.071)*smoothstep(.81,.97,cos(local.x*340.+local.y*3.8+local.z*70.));
  } else if(mat==12) {
    vec2 tex=pos.xz;
    float stripe=sin(17.*tex.x+4.*sin(tex.y*2.)+cloud(tex*2.)*8.+7.*sin(tex.y*.74));
    albedo=mix(vec3(.036,.032,.054),vec3(.81,.75,.68),smoothstep(-.094,.094,stripe));
  } else if(mat==13){
    albedo*=.7+.55*noise2(vec2((uv.x+uv.y)*62.,pos.y*2.3));
  } else if(mat==17)albedo*=.76+.39*noise2(uv*480.);
#ifdef ACTOR
  float strand=1.,gloss=0.;
  vec3 grain=vec3(0.);
  if(skin&&st.x+st.y>0.){
    vec4 paint=texture(uFace,st);
    albedo=mix(albedo,paint.rgb,paint.a);
  }
  if(mat==25){
    albedo=texture(uCloth,st).rgb;
    if(uNormals){
      vec3 px=dFdx(pos),py=dFdy(pos);
      vec2 tx=dFdx(st),ty=dFdy(st);
      vec3 T=px*ty.y-py*tx.y,B=py*tx.x-px*ty.x;
      float s=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));
      vec3 k=texture(uWeave,st).xyz*2.-1.;
      n=normalize(T*s*k.x*.8-B*s*k.y*.8*uMirror+n*max(.3,k.z));
    }
    velvet=true;
  }
  if(hair){
    vec3 px=dFdx(pos),py=dFdy(pos);
    vec2 tx=dFdx(st),ty=dFdy(st);
    grain=py*tx.x-px*ty.x;
    grain=dot(grain,grain)>1e-16?normalize(grain):vec3(0.,1.,0.);
    float fine=noise2(vec2(st.x*620.,st.y*1.6))*.5+noise2(vec2(st.x*210.,st.y*1.1+9.))*.5;
    strand=.70+.56*fine;
    gloss=(fine-.5)*.17;
    albedo*=strand;
  }
  if(mat==26){
    float glint=noise2(local.xy*vec2(310.,290.)+local.z*170.);
    albedo*=.72+.5*glint;
    albedo+=vec3(.9,.93,1.1)*smoothstep(.93,.99,fract(glint*3.7+dot(v,vec3(3.,5.,4.))));
    silk=true;
  }
  if(mat==16){
    // A wet eyeball: sclera, limbus, iris fibres, pupil and one steady catchlight.
    vec2 q=(st-.5)*2.;
    float r=length(q),a=atan(q.y,q.x);
    vec3 white=vec3(.80,.755,.735)*(1.-.35*smoothstep(.25,1.,abs(q.x)));
    float fibre=.7+.6*noise2(vec2(a*21.,r*6.));
    vec3 iris=base*fibre*(.8+.9*smoothstep(-.1,-.5,q.y))*(1.-smoothstep(.40,.50,r)*.75);
    vec3 eyeball=mix(iris,white,smoothstep(.455,.515,r));
    eyeball*=smoothstep(.165,.21,r);
    eyeball*=.42+.58*smoothstep(.62,.12,q.y);
    albedo=eyeball;
    skin=true;
  }
#endif
  vec3 key=normalize(vec3(-.48,.84,.25));
  vec3 cool=normalize(vec3(.42,.51,-.92));
  float upLight=dot(n,vec3(.0,1.,.0))*.5+.5;
  vec3 light=vec3(.176,.164,.242)+upLight*vec3(.12,.108,.166);
  light+=vec3(.69,.81,1.31)*sat(dot(n,cool))*.42;
  light+=vec3(1.,.736,.54)*sat(dot(n,key))*.24;
  float spotlight=exp(-.24*distance(pos.xz,uSpeaker));
  light+=vec3(.245,.159,.082)*uTalking*spotlight;
  vec3 sheen=vec3(0.);
  float spec=metal?86.:chrome?62.:silk?21.:polished?54.:velvet?20.:hair?31.:skin?28.:34.;
  for(int i=0;i<12;i++){
    vec3 d=uLights[i].xyz-pos;
    float len2=dot(d,d);
    float att=square(sat(1.-len2*uLights[i].w))/(1.+len2*.198);
    if(att<.004)continue;
    vec3 L=d*inversesqrt(max(.0001,len2));
    float facing=dot(n,L);
    float diffuse=skin?sat(facing*.6+.41):sat(facing*.88+.13);
    vec3 intens=uTints[i]*att;
    light+=intens*diffuse;
    sheen+=intens*pow(sat(dot(n,normalize(L+v))),spec);
  }
  float moonlit=moonbeam(pos);
  if(moonlit>.001)light+=vec3(.42,.62,1.25)*moonlit*(uFloor?.8:sat(dot(n,moon)*1.1+(skin?.15:.02)));
  // Stage fill and soft warm key for the faces. The rim stays cool toward the glass.
  if(skin) {
    light+=vec3(.27,.194,.144)*(.38+.62*sat(dot(n,normalize(v+vec3(-.58,.52,.15)))));
    light+=vec3(.126,.078,.045)*pow(sat(dot(n,v)),4.);
  }
  if(skin)light*=1.32/(1.+.36*max(light.r,max(light.g,light.b)));
#ifdef ACTOR
  if(hair){
    vec3 h1=normalize(key+v),h2=normalize(cool+v);
    float a=dot(grain,h1)+gloss,b=dot(grain,h2)+gloss;
    sheen+=vec3(1.,.82,.62)*pow(sqrt(max(0.,1.-a*a)),90.)*.62*strand;
    sheen+=vec3(.5,.66,1.2)*pow(sqrt(max(0.,1.-b*b)),60.)*.32*strand;
  }
  if(mat==16){
    vec2 q=(st-.5)*2.;
    sheen+=vec3(6.)*(1.-smoothstep(.05,.11,length(q-vec2(-.17,.2))));
  }
#endif
  float floorAO=.72+.28*smoothstep(.015,.48,pos.y);
  vec3 rgb=albedo*light*floorAO;
  vec3 env=gilded(ref);
  float glancing=pow(sat(1.-dot(v,n)),2.35);
  if(metal)rgb=albedo*(.15+.21*light+env*(.53+.59*glancing))+sheen*vec3(.87,.714,.42);
  else if(chrome)rgb=albedo*(.22+.54*env+.22*light)+sheen*.89+env*(.17+.46*glancing);
  else if(polished||hair)rgb+=env*(hair?.012+.07*glancing:.029+.247*glancing)+sheen*(hair?.17:.27);
  else if(silk||velvet){
    rgb+=albedo*(sheen*(silk?.89:.38)+glancing*(silk?.91:.76));
    rgb+=vec3(.233,.241,.36)*glancing+sheen*(silk?.187:.062);
  } else rgb+=sheen*(skin?.153:.048);
  if(mat==9||uFloor){
    vec2 shift=(vec2(noise2(uv*23.),noise2(uv*18.))-.5)*vec2(.0016,.003);
    vec3 mirror=texture(uReflection,screen+shift).rgb;
    float strength=.205+.36*pow(1.-dot(v,n),1.45);
    vec3 delta=pos-uProtagonist;
    float contact=texture(uShadow,vec2((pos.x+20.)/40.,(pos.z+9.)/24.)).r;
    contact*=1.-.78*exp2(-dot(delta.xz*vec2(1.,.72),delta.xz*vec2(1.,.72))*6.9);
    rgb=(rgb+mirror*strength+sheen*.077+vec3(.034,.052,.105)*moonlit)*contact;
  } else if(!metal) {
    rgb+=vec3(.127,.249,.49)*fres*sat(dot(n,cool)+.28);
  }
  float fog=1.-exp(-.009*length(eye-pos)*smoothstep(2.,17.,length(eye-pos)));
  pixel=vec4(mix(rgb,vec3(.068,.073,.161),fog),1.);
}`;
const flareV=`layout(location=0) in vec4 p;
layout(location=1) in vec4 color;
out vec2 coord;
out vec4 tint;
uniform float uScale;
void main(){
  coord=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;
  vec4 clip=uVP*vec4(p.x,p.y*uMirror,p.z,1.);
  vec2 r=vec2(uSize.y/uSize.x,1.)*uScale*p.w;
  gl_Position=clip+vec4(coord*r,0.,0.);
  tint=color;
}`;
const flareF=`in vec2 coord;
in vec4 tint;
out vec4 pixel;
void main(){
 float a=length(coord);
 float light=pow(max(0.,1.-a),3.)+.22*exp(-a*16.);
 pixel=vec4(tint.rgb*light*tint.w,0.);
}`;
const bloomGL=`in vec2 uv;
out vec4 pixel;
uniform sampler2D uMain;
uniform vec2 uAxis;
uniform bool uFilter;
void main(){
  vec3 rgb=texture(uMain,uv).rgb*.227027;
  rgb+=(texture(uMain,uv+1.384615*uAxis).rgb+texture(uMain,uv-1.384615*uAxis).rgb)*.316216;
  rgb+=(texture(uMain,uv+3.230769*uAxis).rgb+texture(uMain,uv-3.230769*uAxis).rgb)*.070270;
  float k=max(rgb.r,max(rgb.g,rgb.b));
  if(uFilter)rgb*=smoothstep(.37,.885,k);
  pixel=vec4(rgb,1.);
}`;
const finalGL=`in vec2 uv;
uniform sampler2D uMain,uBloom;
void main(){
  vec2 offset=1./uSize;
  vec3 rgb=texture(uMain,uv).rgb;
  vec3 north=texture(uMain,uv+vec2(0.,offset.y)).rgb;
  vec3 south=texture(uMain,uv-vec2(0.,offset.y)).rgb;
  vec3 east=texture(uMain,uv+vec2(offset.x,0.)).rgb;
  vec3 west=texture(uMain,uv-vec2(offset.x,0.)).rgb;
  vec3 Y=vec3(.288,.572,.14);
  vec2 dir=vec2(dot(south-north,Y),dot(east-west,Y));
  float edge=length(dir);
  vec2 a=offset*dir/max(.002,edge)*.62;
  vec3 aa=(texture(uMain,uv-a).rgb+texture(uMain,uv+a).rgb)*.5;
  rgb=mix(rgb,aa,smoothstep(.062,.42,edge)*.7);
  vec3 halo=texture(uBloom,uv).rgb;
  rgb=1.-(1.-rgb)*(1.-halo*.42);
  vec2 q=uv*2.-1.;
  float vignette=1.-.17*pow(dot(q,q)*.51,1.26);
  rgb=(rgb-vec3(.074)) * vec3(1.053,1.051,1.042)+vec3(.066,.067,.075);
  rgb=rgb*vignette+vec3(.005,.003,.011);
  rgb+=(hash(gl_FragCoord.xy+floor(uTime*23.))-.5)*.012;
  pixel=vec4(rgb,1.);
}`;
const pair=(v,f)=>[baseGL+v,baseGL+f];
return {
  sky:pair(quadGL,sharedGL+skyGL),
  outside:pair(modelGL,sharedGL+cityGL),
  actor:pair(actorGL,'#define ACTOR\n'+sharedGL+insideGL),
  inside:pair(modelGL,sharedGL+insideGL),
  glow:pair(flareV,flareF),
  blur:pair(quadGL,bloomGL),
  post:pair(quadGL,sharedGL+finalGL)
};
})();
