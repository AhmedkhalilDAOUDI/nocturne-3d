'use strict';

// Floor 86: five connected rooms and the lift lobby. Metres, city toward -z, floor at y 0.
const House = (() => {
  const {PI,sin,cos,abs,hypot,sqrt,max,min,floor}=Math;
  const H=6.4, T=.17, gold=0xe7b467, bronze=0x8f5a2c, black=0x0d0c16, pearl=0xffe0a6, amber=0xffbd6a, ruby=0x8f1025;
  const circle=(n,fn)=>{for(let i=0;i<n;i++)fn(2*PI*i/n,i);};
  const row=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));

  // box: x0, z0, x1, z1
  const rooms={
    blue:{title:'Blue Room',detail:'Leon, May and the grand piano',box:[-20,3,-2,15],start:[-11.5,5,0]},
    lounge:{title:'Moon Lounge',detail:'Celeste Bell · City view',box:[-7.5,-9,7.5,3],start:[.6,.9,PI]},
    bar:{title:'Garnet Bar',detail:'Order a drink · Meet the photographer',box:[-20,-9,-7.5,3],start:[-11.6,-.6,-2.4]},
    salon:{title:'Salon Rouge',detail:'Roulette · The house telephone',box:[4,3,20,15],start:[10.6,5.8,.35]},
    lookout:{title:'Observatory',detail:'Brass telescope · The onyx panther',box:[7.5,-9,20,3],start:[12.4,-.4,PI]}
  };
  const order=['blue','lounge','bar','salon','lookout'];
  const lobby=[-2,3,4,15];
  // Doorways: wall axis, position, centre and half width.
  const doors=[['z',-7.5,0,1.5],['z',7.5,0,1.5],['x',3,1,2.1],['x',3,-11.5,1.9],['x',3,12,1.9],['z',-2,8,1.7],['z',4,8,1.7]];
  const arch=(c,half,spring=3,rise=1)=>({c,half,spring,rise});
  // Window bays on the north wall. The shader uses the same list to throw moonlight on the floor.
  const bays=[arch(-17,2.55,3.3,2.3),arch(-10.7,2.55,3.3,2.3),arch(-3.75,3.2,3.2,2.65),arch(3.75,3.2,3.2,2.65),arch(13.75,5.55,3.5,2.3)];
  const east=[arch(5.9,2.2,3.3,2.2),arch(11,2.2,3.3,2.2)];

  const people={
    celeste:[-2.1,-5.7,.35],reed:[2.35,-6.6,-.3],nell:[-12.4,-6.3,.5],oscar:[10.2,-4.5,.55],
    leo:[-14.1,12.1,PI-.22,.36],may:[-8.72,12.55,-PI/2,.36],otto:[-18.15,-2.9,PI/2],vera:[8.35,11.72,PI]
  };
  const seats={booth:[-6.18,-5.4,PI/2],singer:[-12.3,11.32,PI+.05,.36]};
  // id, room, name, label point, where to stand
  const spots=[
    ['leo','blue','Leon King',[-14.1,2.42,12.1],[-13.9,9.75]],['may','blue','May Lin',[-8.72,1.95,12.55],[-8.0,10.1]],
    ['piano','blue','Grand piano',[-10.3,1.5,12.0],[-10.0,9.55]],['set','blue','Set list',[-12.0,.98,9.85],[-11.9,9.1]],
    ['sofa','lounge','Window booth',[-6.3,1.3,-5.4],[-5.35,-4.1]],['celeste','lounge','Celeste Bell',[-2.1,1.92,-5.7],[-1.5,-4.35]],
    ['window','lounge','Look outside',[-4.4,1.7,-8.8],[-4.2,-8.05]],['reed','lounge','Reed Mercer',[2.35,2.12,-6.6],[2.0,-5.2]],
    ['ice','lounge','Champagne',[5.05,1.25,-3.3],[4.2,-3.0]],
    ['otto','bar','Otto Silva',[-18.15,2.05,-2.9],[-15.9,-2.85]],['drink','bar','Order a drink',[-16.9,1.5,-1.3],[-15.9,-1.4]],
    ['nell','bar','Nell Quinn',[-12.4,1.92,-6.3],[-11.8,-4.95]],['window','bar','Look outside',[-10.7,1.7,-8.8],[-11.0,-8.05]],
    ['roulette','salon','Play roulette',[9.53,1.35,10.6],[9.55,9.45]],['vera','salon','Vera Cross',[8.35,1.98,11.72],[8.2,9.45]],
    ['window','salon','Look outside',[19.8,1.7,5.9],[18.95,6.1]],['phone','salon','House telephone',[15,.98,10.7],[15,9.55]],
    ['fire','salon','Fireplace',[15,1.35,14.4],[15,13.05]],
    ['charts','lookout','Star charts',[18.5,1.35,-2.6],[17.35,-2.5]],['oscar','lookout','Oscar Hart',[10.2,2.0,-4.5],[10.95,-3.3]],
    ['scope','lookout','Telescope',[13.2,2.05,-6.6],[12.85,-5.55]],['cat','lookout','Onyx panther',[17.5,2.15,-7.0],[16.55,-5.95]]
  ].map(([id,room,name,at,stand])=>({id,room,name,at,stand,person:id in people}));

  // Solid furniture. Boxes are x0, z0, x1, z1. Ellipses are x, z, rx, rz.
  const boxes=[[-20,-9,-16.4,1.4],[-9.0,-7.7,-7.5,-4.3],[-7.5,-7.1,-5.75,-3.7],[5.75,-7.1,7.5,-3.7],[7.15,9.85,10.25,11.35],
    [12.2,8.95,13.5,12.35],[16.5,8.95,17.8,12.35],[13.1,14.1,16.9,15],[17.9,-3.6,19.2,-1.6],[16.95,-7.55,18.05,-6.4],[-7,2.2,-2.2,3],[-.7,14.6,2.7,15]];
  const rounds=[[-11.5,15,6.3,5.0],[-4.85,-5.4,.55,.55],[4.85,-5.4,.55,.55],[5.05,-3.3,.28,.28],[0,-8.8,.5,.5],[-9.75,-6,.55,.55],
    [15,10.7,.62,.62],[13.2,-6.6,.62,.62],[-15.5,-5.9,.26,.26],[-15.5,-4.5,.26,.26],[-15.5,.35,.26,.26]];
  const palms=[[-6.8,-2.5],[6.8,-2.5],[-6.8,-8.2],[6.8,-8.2],[-8.3,-8.2],[-8.3,2.2],[8.4,-8.2],[19.2,-8.2],[8.3,2.2],[4.8,14.2],[19.2,14.2],
    [19.2,8.45],[11.8,14.2],[-19.2,3.9],[-3,14.2],[-1.3,3.9],[3.3,3.9],[-19.2,13.8]];
  const tables=[[-17.9,5.4,.2],[-17.9,9.2,-.1],[-5.4,4.75,.1],[-4.3,11.7,1.5],[-15.6,2.0,0],[17.4,4.6,1.2]];
  for(const p of palms)rounds.push([...p,.36,.36]);
  for(const [x,z,yaw] of tables){rounds.push([x,z,.55,.55]);for(const s of [1,-1])rounds.push([x+s*1.12*cos(yaw),z-s*1.12*sin(yaw),.52,.52]);}
  for(const id in people)if(!['leo','may','otto','vera'].includes(id))rounds.push([people[id][0],people[id][1],.3,.3]);
  for(const [axis,at,c,half] of doors)for(const s of [1,-1]){const u=c+s*(half+.02);rounds.push(axis==='x'?[u,at,.12,.34]:[at,u,.34,.12]);}

  // --- where people can walk
  const R=.27;
  const inside=(b,x,z,r)=>x>b[0]+r&&x<b[2]-r&&z>b[1]+r&&z<b[3]-r;
  const areas=[...order.map(k=>rooms[k].box),lobby];
  function open(x,z,r=T) { // inside the plan, ignoring furniture
    if(areas.some(b=>inside(b,x,z,r+T)))return true;
    return doors.some(([axis,at,c,half])=>axis==='x'?abs(z-at)<.7&&abs(x-c)<half-r:abs(x-at)<.7&&abs(z-c)<half-r);
  }
  function free(x,z,r=R) {
    return open(x,z,r)&&!boxes.some(b=>x>b[0]-r&&x<b[2]+r&&z>b[1]-r&&z<b[3]+r)
      &&!rounds.some(([a,b,p,q])=>((x-a)/(p+r))**2+((z-b)/(q+r))**2<1);
  }
  const CELL=.2, NX=200, NZ=120;
  let grid=null;
  const cell=(x,z)=>[floor((x+20)/CELL),floor((z+9)/CELL)], spot=(i,j)=>[-20+(i+.5)*CELL,-9+(j+.5)*CELL];
  function clear(a,b) {
    const d=hypot(b[0]-a[0],b[1]-a[1]), n=Math.ceil(d/.08);
    for(let i=1;i<=n;i++)if(!free(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false;
    return true;
  }
  function nearest(x,z) {
    if(free(x,z))return [x,z];
    for(let r=.1;r<4;r+=.1)for(let k=0;k<24;k++){const a=k*PI/12,p=[x+r*sin(a),z+r*cos(a)];if(free(...p))return p;}
    return null;
  }
  // A* over the floor grid, then straightened wherever the line is clear.
  function path(from,to) {
    if(!grid){grid=new Uint8Array(NX*NZ);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++)grid[i+j*NX]=free(...spot(i,j))?1:0;}
    const goal=nearest(...to), start=nearest(...from);
    if(!goal||!start)return null;
    if(clear(start,goal))return [goal];
    const snap=p=>{const [i,j]=cell(...p);let best=-1,d=9;for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++){const k=i+a+(j+b)*NX;if(i+a>=0&&i+a<NX&&grid[k]&&hypot(a,b)<d){d=hypot(a,b);best=k;}}return best;};
    const s=snap(start), e=snap(goal);
    if(s<0||e<0)return null;
    const cost=new Float32Array(NX*NZ).fill(1e9), came=new Int32Array(NX*NZ).fill(-1), heap=[[0,s]], ex=e%NX, ez=floor(e/NX);
    cost[s]=0;
    while(heap.length) {
      const [,k]=heap[0], last=heap.pop();
      if(heap.length){let i=0;heap[0]=last;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=heap[i][0])break;[heap[c],heap[i]]=[heap[i],heap[c]];i=c;}}
      if(k===e)break;
      const x=k%NX,z=floor(k/NX);
      for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++) {
        const n=k+a+b*NX;
        if(!a&&!b||x+a<0||x+a>=NX||z+b<0||z+b>=NZ||!grid[n]||!grid[k+a]||!grid[k+b*NX])continue;
        const g=cost[k]+hypot(a,b);
        if(g>=cost[n]-1e-4)continue;
        cost[n]=g;came[n]=k;
        let i=heap.push([g+hypot(x+a-ex,z+b-ez),n])-1;
        while(i&&heap[(i-1)>>1][0]>heap[i][0]){const p=(i-1)>>1;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}
      }
    }
    if(came[e]<0&&s!==e)return null;
    const all=[goal];for(let k=e;k!==s&&k>=0;k=came[k])all.unshift(spot(k%NX,floor(k/NX)));
    const out=[];let here=start;
    for(let i=0;i<all.length;) {
      let j=all.length-1;while(j>i&&!clear(here,all[j]))j--;
      out.push(here=all[j]);i=j+1;
    }
    return out;
  }
  const roomAt=(x,z)=>order.find(k=>inside(rooms[k].box,x,z,0))||null;

  // --- building
  const head=(o,u)=>o.spring+o.rise*sqrt(max(0,1-((u-o.c)/o.half)**2));
  // One wall with arched openings. `skin` holds the colours of its two faces, negative side first.
  function wall(m,axis,at,a,b,holes,skin) {
    const P=axis==='x'?(u,y,d)=>[u,y,at+d]:(u,y,d)=>[at+d,y,u];
    const put=(u0,u1,y0,y1,d,c,mat)=>m.quad(P(u0,y0,d),P(u1,y0,d),P(u1,y1,d),P(u0,y1,d),c,mat);
    const block=(u0,u1,y0,y1,d0,d1,c,mat)=>{const p=P((u0+u1)/2,(y0+y1)/2,(d0+d1)/2);m.box(...p,...(axis==='x'?[u1-u0,y1-y0,abs(d1-d0)]:[abs(d1-d0),y1-y0,u1-u0]),c,mat);};
    holes=holes.slice().sort((p,q)=>p.c-q.c);
    const solid=[];let u=a;
    for(const o of holes){solid.push([u,o.c-o.half]);u=o.c+o.half;}solid.push([u,b]);
    skin.forEach((s,side)=>{
      if(!s)return;
      const k=side?1:-1, d=k*T;
      for(const [p,q] of solid) {
        if(q-p<.02)continue;
        put(p,q,0,H,d,s.color,s.mat??M.satin);
        block(p,q,0,.26,d,d+k*.03,black,M.lacquer);block(p,q,.27,.295,d,d+k*.036,gold,M.gold);
        // Stepped brass panels
        const w=q-p, n=max(1,Math.round(w/1.9));
        if(w>.7&&!s.plain)for(let i=0;i<n;i++) {
          const l=p+w*i/n+.2,r=p+w*(i+1)/n-.2;
          for(const [e,t] of [[0,.018],[.09,.009]]) {
            for(const v of [l+e,r-e])block(v-t/2,v+t/2,.55+e,5.0-e*2.2,d,d+k*.014,gold,M.gold);
            for(const y of [.55+e,5.0-e*2.2])block(l+e,r-e,y-t/2,y+t/2,d,d+k*.014,gold,M.gold);
          }
        }
      }
      for(const o of holes) {
        const n=28;
        for(let i=0;i<n;i++) {
          const p=o.c+o.half*sin((i/n-.5)*PI),q=o.c+o.half*sin(((i+1)/n-.5)*PI);
          m.quad(P(p,head(o,p),d),P(q,head(o,q),d),P(q,H,d),P(p,H,d),s.color,s.mat??M.satin);
        }
        const line=e=>[P(o.c-o.half-e,0,d+k*.02),...row(32,t=>{const g=(t-.5)*PI;return P(o.c+(o.half+e)*sin(g),o.spring+(o.rise+e)*cos(g),d+k*.02);}),P(o.c+o.half+e,0,d+k*.02)];
        m.tube(line(.03),.036,gold,M.gold,7);m.tube(line(.13),.013,gold,M.gold,5);m.tube(line(.2),.022,bronze,M.gold,5);
      }
      // Cornice in three steps with a hidden light trough
      for(const [y0,y1,e,c,mat] of [[H-.62,H-.56,.05,gold,M.gold],[H-.56,H-.38,.10,black,M.lacquer],[H-.38,H-.35,.2,gold,M.gold],[H-.35,H-.28,.17,s.glow??0xffb45c,M.light]])block(a,b,y0,y1,d,d+k*e,c,mat);
    });
    for(const o of holes)for(let i=0;i<28;i++) { // reveal
      const p=(i/28-.5)*PI,q=((i+1)/28-.5)*PI, A=g=>[o.c+o.half*sin(g),o.spring+o.rise*cos(g)];
      m.quad(P(...A(p),-T),P(...A(q),-T),P(...A(q),T),P(...A(p),T),black,M.lacquer);
      if(!i)for(const s of [-1,1])m.quad(P(o.c+s*o.half,0,-T),P(o.c+s*o.half,o.spring,-T),P(o.c+s*o.half,o.spring,T),P(o.c+s*o.half,0,T),black,M.lacquer);
    }
  }
  // Brass glazing bars and the glass itself.
  function glazing(m,glass,axis,at,o,panes) {
    const P=axis==='x'?(u,y)=>[u,y,at]:(u,y)=>[at,y,u], bar=(a,b,r=.022)=>m.rod(P(...a),P(...b),r,gold,M.gold,6);
    for(let i=1;i<panes;i++) {
      const u=o.c-o.half+2*o.half*i/panes, inner=abs(u-o.c)<o.half*.56;
      bar([u,0],[u,inner?o.spring+o.rise*.56*sqrt(1-((u-o.c)/(o.half*.56))**2):head(o,u)],i*2===panes?.036:.022);
    }
    bar([o.c-o.half,.16],[o.c+o.half,.16],.05);bar([o.c-o.half,1.08],[o.c+o.half,1.08],.018);bar([o.c-o.half,o.spring],[o.c+o.half,o.spring],.03);
    m.tube(row(24,t=>{const g=(t-.5)*PI;return P(o.c+o.half*.56*sin(g),o.spring+o.rise*.56*cos(g));}),.024,gold,M.gold,6);
    for(let i=0;i<7;i++){const g=(i/6-.5)*2.5;bar([o.c+o.half*.56*sin(g),o.spring+o.rise*.56*cos(g)],[o.c+o.half*sin(g),o.spring+o.rise*cos(g)],.016);}
    const l=o.c-o.half,r=o.c+o.half,t=o.spring+o.rise;
    glass.quad(P(l,0),P(r,0),P(r,t),P(l,t),0x88aaff,M.pane);
  }
  // Velvet that hangs in folds from (a) to (b) along the wall, optionally drawn to one side at a tie.
  function drape(m,P,a,b,y0,y1,color,{tie=0,folds=5,depth=.09,top=null}={}) {
    const w=b-a;
    m.grid(row(26,v=>{
      const y=y0+(y1-y0)*v, pinch=tie?1-.62*Math.exp(-(((y-tie)/.55)**2))-(y<tie?.12:0):1;
      return row(folds*8,u=>{const g=u*folds*2*PI;const x=a+w*u*pinch;return P(x,top?y0+(min(y1,top(x))-y0)*v:y,depth*(.62+.38*sin(g))*(tie?pinch**.4:1)+.02*sin(g*.5+y*2));});
    }),color,M.satin,false);
    if(tie)m.tube(row(8,u=>P(a+w*u*.4,tie-.05+.05*sin(u*PI),depth+.06)),.022,gold,M.gold,6);
  }
  function column(m,x,z,r=.3,tone=0x10101d) {
    m.lathe(x,0,z,[[r+.12,0],[r+.12,.14],[r+.07,.16],[r+.07,.24],[r+.02,.27]],gold,M.gold,28);
    const flutes=16,n=flutes*4;
    m.grid([.26,5.35].map(y=>row(n-1,(_,i)=>{const a=2*PI*i/n,q=r-.022*abs(sin(a*flutes/2));return [x+q*sin(a),y,z+q*cos(a)];})),tone,M.lacquer);
    for(const y of [.5,.56,5.05])m.ring(x,y,z,r+.006,.012,gold,M.gold,30,5);
    // Fan capital
    for(let k=0;k<4;k++)m.place(x,5.32,z,k*PI/2,()=>{for(let i=-3;i<=3;i++){const a=i*.2;m.box(sin(a)*.33,.36+.26*cos(a)-.1*abs(i)*.4,r+.17-.02*abs(i),.085,.86-abs(i)*.07,.03,i%2?bronze:gold,M.gold);}});
    m.lathe(x,H-.36,z,[[r+.06,-.8],[r+.12,-.55],[r+.2,-.12],[r+.22,.36]],bronze,M.gold,28);
  }
  function sconce(m,x,y,z,yaw,tint=pearl) {
    m.place(x,y,z,yaw,()=>{
      m.box(0,-.26,.03,.12,.42,.05,bronze,M.gold);m.lathe(0,-.4,.09,[[.01,-.16],[.03,-.08],[.075,.02],[.085,.06]],gold,M.gold,14);
      for(let i=-2;i<=2;i++){const a=i*.24;
        m.quad([sin(a)*.05-.035,-.3,.09-.02*abs(i)],[sin(a)*.05+.035,-.3,.09-.02*abs(i)],[sin(a)*.62+.06*cos(a),.36*cos(a),.15-.035*abs(i)],[sin(a)*.62-.06*cos(a),.36*cos(a),.15-.035*abs(i)],tint,M.light);
        m.rod([sin(a+.12)*.05,-.3,.10],[sin(a+.12)*.60,.35*cos(a+.12),.14-.03*abs(i)],.007,gold,M.gold,4);}
      m.glow(0,.02,.2,1.15,amber,.42);
    });
  }
  function sunburst(m,x,y,z,yaw,r,mirror=0x3b4468) {
    m.place(x,y,z,yaw,()=>{
      circle(28,(a,i)=>{const q=r*(i%2?1:.84),w=.05*r;m.tri([sin(a-w)*r*.5,cos(a-w)*r*.5,.02],[sin(a+w)*r*.5,cos(a+w)*r*.5,.02],[sin(a)*q,cos(a)*q,.035],i%2?gold:bronze,M.gold);
        m.quad([sin(a-.09)*r*.48,cos(a-.09)*r*.48,.03],[sin(a+.09)*r*.48,cos(a+.09)*r*.48,.03],[sin(a+.055)*q*.88,cos(a+.055)*q*.88,.045],[sin(a-.055)*q*.88,cos(a-.055)*q*.88,.045],i%2?gold:0xf6cf86,M.gold);});
      m.tube(row(40,t=>[sin(t*2*PI)*r*.5,cos(t*2*PI)*r*.5,.06]),.03*r,gold,M.gold,8);
      m.grid([0,r*.49].map(q=>row(31,(_,i)=>[sin(2*PI*i/32)*q,cos(2*PI*i/32)*q,.055-.02*q])),mirror,M.glass);
    });
  }
  function bottle(m,x,y,z,k) {
    const h=.24+.09*((k*7)%5)/5,r=.034+.012*((k*3)%4)/3, tint=[0x9a2a1c,0xd48a26,0x2f7d4b,0xb8b6d8,0x6a2f8f,0xd9b44a,0x1f5fa8][k%7];
    m.lathe(x,y,z,[[r*.92,0],[r,.012],[r,h*.56],[r*.5,h*.72],[r*.34,h*.78],[r*.34,h],[0,h]],tint,M.glass,9);
    m.cylinder(x,y+h+.018,z,r*.42,r*.42,.036,gold,M.gold,8);
    m.cylinder(x,y+h*.3,z,r*1.02,r*1.02,h*.26,0xe9d9ae,M.matte,9);
  }
  const flute=(m,x,y,z,full=true)=>{
    m.lathe(x,y,z,[[.03,0],[.028,.004],[.005,.010],[.004,.088],[.012,.10],[.021,.13],[.024,.19],[.021,.225]],0xb9cdf2,M.glass,12);
    if(full)m.lathe(x,y,z,[[.004,.103],[.0185,.13],[.0205,.188],[0,.188]],0xe8b957,M.light,10);
  };
  function stool(m,x,z,color) {
    m.lathe(x,0,z,[[.2,0],[.205,.02],[.17,.035],[.05,.05],[.028,.08],[.028,.68],[.06,.70],[.17,.715]],gold,M.gold,20);
    m.ring(x,.27,z,.17,.011,gold,M.gold,22,5);for(let i=0;i<3;i++){const a=i*2.09;m.rod([x,.27,z],[x+.17*sin(a),.27,z+.17*cos(a)],.008,gold,M.gold,5);}
    m.lathe(x,0,z,[[.17,.71],[.195,.73],[.2,.78],[.185,.815],[.13,.83],[0,.832]],color,M.satin,22);m.ring(x,.735,z,.197,.009,gold,M.gold,24,5);
  }
  const north=z=>(u,y,d)=>[u,y,z+d], south=z=>(u,y,d)=>[u,y,z-d], west=x=>(u,y,d)=>[x+d,y,u], eastward=x=>(u,y,d)=>[x-d,y,u];

  function build() {
    const parts={}, lights=[], shadows=[], floors=new Mesh(), inlay=new Mesh(), glass=new Mesh();
    const part=(name,fn)=>{const m=new Mesh();fn(m);parts[name]=m;};
    const lamp=(x,y,z,r,c,p)=>lights.push([x,y,z,r,c,p]);
    const shade=(x,z,rx,rz,k=.8,yaw=0)=>shadows.push([x,z,rx,rz,k,yaw]);
    const skins={
      lounge:{color:0x121a48},bar:{color:0x3f0d20,glow:0xff9a5a},blue:{color:0x151c50},salon:{color:0x5e0c1a,glow:0xff8a4a},
      lookout:{color:0x1a1640,glow:0xff5a3c},lobby:{color:0x181634}
    };
    const tile=(b,c)=>floors.quad([b[0],0,b[3]],[b[2],0,b[3]],[b[2],0,b[1]],[b[0],0,b[1]],c,M.floor);
    tile(rooms.lounge.box,0x151c44);tile(rooms.bar.box,0x201430);tile(rooms.blue.box,0x181640);tile(rooms.salon.box,0x2a1120);tile(rooms.lookout.box,0x17143a);tile(lobby,0x15142c);
    // Brass inlay lines set flush with the marble
    const strip=(x0,z0,x1,z1,w=.022)=>{const dx=x1-x0,dz=z1-z0,l=hypot(dx,dz),a=-dz/l*w,b=dx/l*w;inlay.quad([x0-a,.003,z0-b],[x1-a,.003,z1-b],[x1+a,.003,z1+b],[x0+a,.003,z0+b],gold,M.gold);};
    const frame=(b,e,w)=>{const [l,k,r,f]=[b[0]+e,b[1]+e,b[2]-e,b[3]-e];strip(l,k,r,k,w);strip(l,f,r,f,w);strip(l,k,l,f,w);strip(r,k,r,f,w);};
    for(const k of order){frame(rooms[k].box,.85,.02);frame(rooms[k].box,1.0,.008);}frame(lobby,.6,.016);
    const rays=(x,z,r,from,to,n)=>{for(let i=0;i<=n;i++){const a=from+(to-from)*i/n;strip(x+sin(a)*r*.25,z+cos(a)*r*.25,x+sin(a)*r*(i%2?1:.82),z+cos(a)*r*(i%2?1:.82),.018);}};
    rays(0,2.0,2.7,PI-1.15,PI+1.15,10);rays(-11.5,10.0,2.6,PI-1.2,PI+1.2,10);
    for(const r of [3.9,4.05,5.4])for(let i=0;i<72;i++){const a=2*PI*i/72,b=2*PI*(i+1)/72;if(abs(cos(a)*r)<5.0)strip(13.75+sin(a)*r,-3+cos(a)*r,13.75+sin(b)*r,-3+cos(b)*r,.014);}

    const door=([,,c,half])=>arch(c,half,2.75,1.15);
    part('shell',m=>{
      const S=skins, seg=(axis,at,a,b,d,neg,pos)=>wall(m,axis,at,a,b,d,[neg,pos]);
      seg('x',-9,-20,-7.5,bays.slice(0,2),null,{...S.bar,plain:true});seg('x',-9,-7.5,7.5,bays.slice(2,4),null,{...S.lounge,plain:true});seg('x',-9,7.5,20,bays.slice(4),null,{...S.lookout,plain:true});
      seg('x',3,-20,-7.5,[door(doors[3])],S.bar,S.blue);
      seg('x',3,-7.5,-2,[],S.lounge,S.blue);seg('x',3,-2,4,[door(doors[2])],S.lounge,S.lobby);seg('x',3,4,7.5,[],S.lounge,S.salon);
      seg('x',3,7.5,20,[door(doors[4])],S.lookout,S.salon);
      seg('z',-7.5,-9,3,[door(doors[0])],S.bar,S.lounge);seg('z',7.5,-9,3,[door(doors[1])],S.lounge,S.lookout);
      seg('z',-2,3,15,[door(doors[5])],S.blue,S.lobby);seg('z',4,3,15,[door(doors[6])],S.lobby,S.salon);
      seg('z',-20,-9,3,[],null,{...S.bar,plain:true});seg('z',-20,3,15,[],null,S.blue);seg('z',20,-9,3,[],S.lookout,null);seg('z',20,3,15,east,{...S.salon,plain:true},null);
      seg('x',15,-20,-2,[],{...S.blue,plain:true},null);seg('x',15,-2,4,[],{...S.lobby,plain:true},null);seg('x',15,4,20,[],S.salon,null);
      for(const o of bays)glazing(m,glass,'x',-9,o,o.half>5?8:6);
      for(const o of east)glazing(m,glass,'z',20,o,4);
      // Ceilings with concentric brass and a lit rose over every chandelier
      const ceiling=(b,c,cx,cz,r)=>{
        m.quad([b[0],H,b[1]],[b[2],H,b[1]],[b[2],H,b[3]],[b[0],H,b[3]],c,M.satin);
        for(const [q,w] of [[1,.05],[.9,.02],[.62,.03]])m.ring(cx,H-.03,cz,r*q,w,gold,M.gold,56,5);
        circle(16,a=>m.rod([cx+sin(a)*r*.62,H-.02,cz+cos(a)*r*.62],[cx+sin(a)*r*.9,H-.02,cz+cos(a)*r*.9],.014,gold,M.gold,4));
      };
      ceiling(rooms.lounge.box,0x10163a,0,-3,3);ceiling(rooms.bar.box,0x250a18,-12.4,-3,2.4);ceiling(rooms.lookout.box,0x4a0b16,13.75,-3,3.4);
      ceiling(rooms.blue.box,0x10143a,-11.5,7,3);ceiling(rooms.salon.box,0x3c0913,10.4,7.6,2.7);ceiling(lobby,0x14122c,1,9,1.8);
      column(m,0,-8.72,.32);for(const x of [-7.05,7.05])column(m,x,-8.72,.2);
      for(const x of [-13.85,-19.72])column(m,x,-8.74,.2,0x190b16);for(const x of [8.0,19.6])column(m,x,-8.74,.2);
      for(const z of [8.45,3.45,14.5])column(m,19.7,z,.2,0x210910);
    });
    // Chandeliers hang from the roses
    part('crystal',m=>{
      for(const [x,z,s] of [[0,-3,1.36],[-12.4,-3,.95],[-11.5,7,1.15],[10.4,7.6,1.15],[1,9,.72]]) {
        m.transform(Mat.chain(Mat.move(x,H,z),Mat.scale(s)),()=>Furniture.chandelier(m),Mat.scale(1));
        lamp(x,H-1.9*s,z,11.5,0xffca8c,1.75*s);
      }
    });

    part('lounge',m=>{
      for(const s of [-1,1]) {
        m.place(s*6.35,0,-5.4,-s*PI/2,()=>Furniture.sofa(m,0x24398c));m.place(s*4.85,0,-5.4,0,()=>Furniture.table(m));
        shade(s*6.35,-5.4,.75,1.75);shade(s*4.85,-5.4,.6,.6);lamp(s*4.85,1.1,-5.4,4.2,0xffb45f,1.0);
        sconce(m,s*7.28,2.7,-2.5,-s*PI/2);lamp(s*6.7,2.8,-2.5,5.5,0xffb468,.95);sconce(m,s*7.28,2.7,1.95,-s*PI/2);
        for(const [a,b] of [[s*6.98,s*6.2],[s*.42,s*1.05]])drape(m,north(-8.72),a,b,.05,5.7,0x16267a,{tie:1.55,folds:4,depth:.12});
      }
      // Ice bucket on its stand
      m.place(5.05,0,-3.3,0,()=>{
        m.lathe(0,0,0,[[.19,0],[.19,.02],[.05,.05],[.022,.09],[.022,.66],[.08,.69],[.2,.70],[.2,.72],[0,.722]],gold,M.gold,24);
        m.lathe(0,.72,0,[[.09,0],[.10,.01],[.125,.2],[.135,.21],[.125,.215],[.11,.18],[0,.17]],0xcdd8f0,M.gold,22);
        for(let i=0;i<9;i++)m.box(.06*sin(i*2.4),.905+.01*(i%3),.06*cos(i*2.4),.04,.035,.04,0xcfe2ff,M.glass);
        m.rotate(0,0,-.3,()=>m.lathe(-.24,.8,0,[[.036,0],[.038,.13],[.015,.22],[.014,.29],[.018,.3],[0,.3]],0x1e5a3c,M.glass,12));
        flute(m,.15,.722,.08);flute(m,.13,.722,-.1);m.ring(.15,.77,.08,.008,.003,0xd2192f,M.satin,8,4);
      });shade(5.05,-3.3,.26,.26);
      // Console, sunburst and lamps on the inner wall
      m.box(-4.6,.82,2.52,3.2,.07,.5,black,M.lacquer);m.box(-4.6,.775,2.52,3.24,.02,.54,gold,M.gold);
      for(const x of [-5.9,-3.3])for(const e of [0,.06,.12])m.box(x,.39-e*.2,2.55,.5-e*2,.78-e*.4,.34+e*.2,e===.06?gold:black,e===.06?M.gold:M.lacquer);
      sunburst(m,-4.6,2.5,2.79,PI,1.15);shade(-4.6,2.5,1.75,.35);
      for(const x of [-6.0,-3.2])m.place(x,.855,2.52,0,()=>{m.lathe(0,0,0,[[.1,0],[.1,.02],[.03,.04],[.03,.26],[.05,.28]],gold,M.gold,18);m.lathe(0,.28,0,[[.19,0],[.17,.1],[.1,.19],[.02,.21]],pearl,M.light,20);m.glow(0,.36,0,.85,amber,.4);});
      lamp(-4.6,1.6,1.9,5.5,0xffb464,1.0);
    });

    part('bar',m=>{
      const z0=-7.2,z1=.55,x=-16.9;
      // The counter is a rounded slab with fluted lacquer and a brass foot rail.
      const plan=(e,y)=>[...row(4,t=>[x-.42-e,y,z0+(z1-z0)*t]),...row(12,t=>{const a=PI-t*PI;return [x+(.42+e)*cos(a),y,z1+(.42+e)*sin(a)];}),...row(4,t=>[x+.42+e,y,z1+(z0-z1)*t])];
      const slab=(e,y0,y1,c,mat)=>{const a=plan(e,y0),b=plan(e,y1);m.grid([a,b],c,mat,false);for(let i=1;i<b.length/2;i++)m.quad(b[i-1],b[b.length-i],b[b.length-1-i],b[i],c,mat);};
      slab(-.12,0,.98,0x14101f,M.lacquer);slab(-.09,0,.12,bronze,M.gold);slab(.06,.98,1.02,gold,M.gold);slab(.09,1.02,1.085,0x1a1020,M.lacquer);slab(.10,1.045,1.06,gold,M.gold);
      for(let i=0;i<26;i++){const z=z0+.15+i*.3;if(z>z1)break;m.box(x+.315,.55,z,.035,.78,.035,i%2?gold:bronze,M.gold);}
      for(const z of [-5.3,-2.2,.0])for(let i=-4;i<=4;i++){const a=i*.17;m.quad([x+.36,.22,z+sin(a)*.03],[x+.36,.22,z+sin(a)*.03+.03],[x+.40,.86+.08*cos(a),z+sin(a)*.86+.05],[x+.40,.86+.08*cos(a),z+sin(a)*.86-.05],i%2?gold:0xf2c87e,M.gold);}
      m.rod([x+.62,.17,z0],[x+.62,.17,z1],.026,gold,M.gold,8);for(let z=z0+.4;z<z1;z+=1.5)m.rod([x+.62,.17,z],[x+.35,.1,z],.013,gold,M.gold,6);
      for(const z of [-5.9,-4.5,.35]){stool(m,-15.5,z,0x5b1d6d);shade(-15.5,z,.26,.26);}
      shade(x,-3.3,.75,4.4,.8);
      // Back bar: mirror, lit shelves, bottles
      m.box(-19.55,.5,-3.2,.5,1.0,7.4,0x140d18,M.lacquer);m.box(-19.55,1.02,-3.2,.56,.04,7.5,gold,M.gold);
      for(const [c,w] of [[-5.85,1.9],[-3.2,2.6],[-.55,1.9]]) {
        const o=arch(c,w/2,2.7,.9), pts=row(20,t=>{const g=(t-.5)*PI;return [-19.74,o.spring+o.rise*cos(g),c+o.half*sin(g)];});
        for(let i=1;i<pts.length;i++)m.quad([-19.76,1.04,pts[i-1][2]],[-19.76,1.04,pts[i][2]],pts[i],pts[i-1],0x443a58,M.glass);
        m.tube([[-19.74,1.04,c-w/2],...pts,[-19.74,1.04,c+w/2]],.035,gold,M.gold,7);
        for(const y of [1.5,1.98,2.46]) {
          m.box(-19.58,y,c,.24,.025,w-.12,0xffd796,M.light);m.box(-19.46,y,c,.02,.045,w-.1,gold,M.gold);
          const n=floor((w-.2)/.135);for(let i=0;i<n;i++)if((i*5+y*10|0)%7)bottle(m,-19.58,y+.013,c-(w-.24)/2+i*.135,i*3+(y*9|0));
        }
        lamp(-18.9,2.2,c,3.8,0xffb866,.75);m.glow(-19.4,2.0,c,1.6,0xff9a4a,.2);
      }
      for(const z of [-4.68,-1.72])column(m,-19.62,z,.13,0x190b16);
      // On the counter: shaker, coasters, two lamps
      for(const z of [-6.5,.35])m.place(x,1.085,z,0,()=>{m.lathe(0,0,0,[[.09,0],[.09,.015],[.025,.03],[.025,.2]],gold,M.gold,16);m.lathe(0,.2,0,[[.17,0],[.15,.09],[.08,.16],[.01,.17]],0xffc27a,M.light,18);m.glow(0,.26,0,.8,amber,.42);});
      lamp(-16.5,1.7,-6.2,3.6,0xffac58,.8);lamp(-16.3,1.8,.3,3.8,0xffac58,.9);
      m.lathe(x+.05,1.085,-2.0,[[.04,0],[.05,.02],[.052,.12],[.034,.19],[.02,.21],[.02,.24],[0,.245]],0xd7deee,M.gold,16);
      for(let i=0;i<3;i++)m.cylinder(x+.18,1.09,-1.55+i*.22,.05,.05,.008,[0xb3122a,0xd9e4ff,0x1f55b8][i],M.satin,16);
      flute(m,x+.1,1.085,-3.6);flute(m,x+.16,1.085,-3.48);
      m.place(-8.3,0,-6,-PI/2,()=>Furniture.sofa(m,0x4c1b66));m.place(-9.75,0,-6,0,()=>Furniture.table(m));shade(-8.3,-6,.75,1.75);shade(-9.75,-6,.6,.6);
      lamp(-9.75,1.1,-6,4,0xffb45f,1.0);
      for(const [a,b] of [[-8.0,-7.75],[-13.6,-13.25],[-14.1,-14.45]])drape(m,north(-8.72),a,b,.05,5.7,0x5a0c2c,{tie:1.55,folds:3,depth:.12});
      sconce(m,-7.72,2.7,-3.4,-PI/2);sconce(m,-7.72,2.7,2.2,-PI/2);lamp(-8.3,2.7,-3.2,4.4,0xff9f58,.8);
      sconce(m,-14.2,2.7,2.78,PI);sconce(m,-8.7,2.7,2.78,PI);lamp(-14.4,2.6,2.0,4.6,0xff9f58,.8);
    });

    part('lookout',m=>{
      m.place(13.2,0,-6.6,-.43,()=>Props.telescope(m));shade(13.2,-6.6,.55,.55,.6);
      m.place(17.5,0,-7,-.45,()=>{
        m.box(0,.34,0,1.05,.68,1.1,0x171222,M.lacquer);m.box(0,.03,0,1.15,.06,1.2,gold,M.gold);m.box(0,.70,0,1.12,.05,1.16,gold,M.gold);
        for(let i=-3;i<=3;i++)m.box(i*.1,.34+.05*(3-abs(i)),.555,.045,.3+.1*(3-abs(i)),.02,gold,M.gold);
        m.place(.03,.725,.03,0,()=>Props.panther(m));
        m.quad([-.03,.728,.48],[.12,.728,.51],[.12,.729,.40],[-.03,.729,.38],0xf3e8c8,M.matte);
      });shade(17.5,-7,.8,.8);
      // Chart table and globe
      m.place(18.5,0,-2.6,PI/2,()=>{
        m.box(0,.74,0,1.8,.05,.95,0x3a1a16,M.lacquer);m.box(0,.71,0,1.84,.02,.99,gold,M.gold);for(const s of [-1,1])for(const e of [0,.07])m.box(s*(.62-e),.36,0,.09,.7,.6-e*2,e?gold:0x2a1210,e?M.gold:M.lacquer);
        m.quad([-.75,.768,.32],[.35,.768,.38],[.3,.768,-.3],[-.72,.768,-.34],0xd9cfa8,M.matte);
        for(let i=0;i<9;i++){const a=i*2.4,r=.06+.024*i;m.sphere(-.22+sin(a)*r,.771,cos(a)*r,.006,.002,.006,i%3?0x1c2a5c:0x9c2030,M.matte,6,4);}
        m.tube(row(24,t=>[-.22+.24*sin(t*2*PI),.77,.24*cos(t*2*PI)]),.0016,0x1c2a5c,M.matte,4);
        for(const [z,c] of [[-.34,0xe7dcb4],[-.27,0xcfc398]])m.rod([.42,.80,z],[.86,.80,z+.05],.032,c,M.matte,10);
        m.place(.6,.765,.16,0,()=>{m.lathe(0,0,0,[[.1,0],[.1,.015],[.03,.03],[.02,.09]],gold,M.gold,16);m.sphere(0,.25,0,.15,.15,.15,0x27508f,M.lacquer,22,14);m.ring(0,.25,0,.17,.007,gold,M.gold,30,5);m.tube(row(20,t=>{const a=(t-.5)*PI*1.15;return [.17*cos(a),.25+.17*sin(a),0];}),.007,gold,M.gold,5);});
      });shade(18.5,-2.6,.6,1.05);lamp(18.2,2.2,-2.4,4.8,0xffb064,.9);
      m.place(17.3,0,1.15,-2.45,()=>Furniture.chair(m,0x3b1220));shade(17.3,1.15,.6,.6);
      for(const z of [-5.0,.6]){sconce(m,19.78,2.7,z,-PI/2,0xffd09a);}sconce(m,7.72,2.7,-3.2,PI/2,0xffd09a);sconce(m,7.72,2.7,2.2,PI/2,0xffd09a);
      lamp(8.5,2.8,-3.2,5.5,0xff8f55,1.0);lamp(19,2.8,.4,5,0xff8f55,.9);lamp(13.75,5.6,-1.5,8,0xff4a33,1.15);lamp(13.2,3.2,-4.6,5.5,0xffc08a,.9);
      for(const [a,b] of [[8.15,8.55],[19.4,19.0]])drape(m,north(-8.72),a,b,.05,5.7,0x6e0f20,{tie:1.55,folds:3,depth:.12});
    });

    part('lobby',m=>{
      // Lift doors under a brass floor dial
      m.place(1,0,14.82,PI,()=>{
        for(const s of [-1,1]) {
          m.box(s*.66,1.35,.02,1.28,2.7,.05,0x6d4726,M.gold);
          for(let i=0;i<7;i++){const a=.12+i*.2;m.rod([s*.04,.35,.055],[s*(.04+min(1.2,2.2*sin(a))),.35+min(2.2,2.3*cos(a)),.055],.012,gold,M.gold,5);}
          for(const y of [.16,2.6])m.box(s*.66,y,.05,1.24,.03,.02,gold,M.gold);
          m.box(s*1.48,1.6,.03,.3,3.2,.12,black,M.lacquer);m.box(s*1.34,1.6,.08,.03,3.2,.05,gold,M.gold);m.box(s*1.62,1.6,.08,.03,3.2,.05,gold,M.gold);
        }
        m.box(0,1.35,.05,.02,2.7,.03,black,M.lacquer);m.box(0,2.86,.05,3.2,.3,.14,black,M.lacquer);m.box(0,3.02,.08,3.3,.04,.16,gold,M.gold);
        m.tube(row(24,t=>[-.6*cos(t*PI),3.12+.6*sin(t*PI),.06]),.022,gold,M.gold,7);for(let i=0;i<=8;i++){const a=i/8*PI;m.rod([-.46*cos(a),3.12+.46*sin(a),.06],[-.56*cos(a),3.12+.56*sin(a),.06],.01,pearl,M.light,4);}
        m.rod([0,3.12,.08],[.41,3.3,.08],.012,0xff7a4a,M.light,5);
      });
      m.box(1,.006,8.6,1.9,.012,10.6,0x7a0f22,M.rug);for(const s of [-1,1])m.box(1+s*.86,.009,8.6,.05,.012,10.6,gold,M.satin);
      for(const x of [-1.78,3.78])for(const z of [5.2,11.6]){sconce(m,x,2.7,z,x<0?PI/2:-PI/2);}
      lamp(1,2.8,5.4,5.5,0xffb468,.8);lamp(1,2.8,12.8,5.5,0xffb468,1.0);
    });

    part('blue',m=>{
      const X=-11.5,Z=15,rx=6.1,rz=4.8, rim=(e,y)=>row(48,t=>{const a=(t-.5)*PI;return [X+(rx+e)*sin(a),y,Z-(rz+e)*cos(a)];});
      m.grid([rim(.16,0),rim(.16,.13)],black,M.lacquer,false);m.grid([rim(.16,.13),rim(.0,.13)],black,M.lacquer,false);m.grid([rim(0,.13),rim(0,.36)],0x140f20,M.lacquer,false);
      for(const [e,y,r] of [[.17,.125,.014],[.17,.02,.02],[.012,.35,.022],[.01,.22,.008]])m.tube(rim(e,y),r,gold,M.gold,6);
      m.grid([[...rim(0,.36)],rim(0,.36).map(p=>[p[0],.36,Z])],0x3a1a1c,M.wood,false);
      for(const a of row(12,t=>(t-.5)*2.5)){m.sphere(X+(rx-.22)*sin(a),.375,Z-(rz-.22)*cos(a),.05,.03,.05,pearl,M.light,8,4);m.glow(X+(rx-.22)*sin(a),.42,Z-(rz-.22)*cos(a),.34,amber,.4);}
      shade(X,14.6,6.4,4.9,.42);
      // Proscenium: a red cove between brass ribs, with the house curtain behind
      const under=x=>2.2+2.62*sqrt(max(0,1-((x-X)/4.86)**2));
      const bow=(w,h,z)=>[[X-w,.36,z],...row(40,t=>{const a=(t-.5)*PI;return [X+w*sin(a),2.2+(h-2.2)*cos(a),z];}),[X+w,.36,z]];
      m.grid([bow(5.9,5.72,14.62),bow(5.55,5.45,14.75),bow(5.2,5.15,14.55),bow(4.8,4.8,14.68)],(j)=>[0x7c0e1c,0xa8152a,0x7c0e1c,0x5a0913][j],M.satin,false);
      for(const [w,h,z,r] of [[5.92,5.74,14.6,.05],[5.4,5.32,14.6,.03],[4.8,4.8,14.62,.05]])m.tube(bow(w,h,z),r,gold,M.gold,8);
      drape(m,south(14.8),X-4.85,X+4.85,.36,5.0,0x9a1024,{folds:26,depth:.17,top:under});
      for(const s of [-1,1]){drape(m,south(14.62),X+s*4.75,X+s*3.1,.36,4.8,0x7c0c1c,{tie:1.9,folds:6,depth:.12,top:under});column(m,X+s*6.55,14.55,.26);}
      // Grand piano, bench, microphone and a set list on its stand
      m.place(-9.2,.36,12.55,PI/2,()=>{Props.piano(m);m.box(0,.44,.5,.78,.09,.34,0x3a0c16,M.satin);m.box(0,.385,.5,.8,.03,.36,gold,M.gold);for(const s of [-1,1])for(const q of [-1,1])m.rod([s*.34,.38,.5+q*.13],[s*.36,0,.5+q*.14],.018,black,M.lacquer,8);});
      m.place(-12.3,.36,11.0,PI,()=>m.transform(Mat.scale(.88),()=>Props.mic(m)));
      m.place(-12.0,0,9.85,0,()=>{m.lathe(0,0,0,[[.16,0],[.16,.015],[.03,.04],[.014,.07],[.014,.92]],gold,M.gold,18);m.rotate(-.6,0,0,()=>{m.box(0,.76,.52,.34,.44,.015,black,M.lacquer);m.box(0,.76,.505,.28,.37,.012,0xf3e6c4,M.matte);for(let i=0;i<5;i++)m.box(0,.88-i*.06,.497,.2-.03*(i%2),.008,.004,0x2a1a22,M.matte);});});
      lamp(X-2.4,4.6,10.6,8.5,0xffd9a6,1.9);lamp(X+2.6,4.6,10.8,8,0xffcf9a,1.6);lamp(X,3.0,13.9,6.5,0xff3a2c,1.5);lamp(X,1.0,9.7,5,0xffa860,.7);
      for(const z of [4.6,7.3,10.6]){sconce(m,-19.78,2.7,z,PI/2);}lamp(-19,2.7,7.2,6,0xffb064,.95);
      for(const z of [5.0,11.2]){sconce(m,-2.24,2.7,z,-PI/2);}lamp(-3.2,2.6,6.4,5.5,0xffb064,.9);
      sconce(m,-14.6,2.7,3.24,0);sconce(m,-8.4,2.7,3.24,0);
    });

    part('salon',m=>{
      m.place(8.7,0,10.6,PI,()=>Props.roulette(m,false));shade(8.7,10.6,1.65,.85,.85);
      // Green-shaded lamps over the table
      for(const x of [7.9,9.5]){m.rod([x,H,10.6],[x,2.55,10.6],.012,gold,M.gold,6);m.lathe(x,2.3,10.6,[[.3,0],[.26,.1],[.12,.2],[.05,.24]],0x0f6a4a,M.lacquer,24);m.lathe(x,2.3,10.6,[[.28,.012],[.0,.02]],0xffe7b0,M.light,20);m.glow(x,2.3,10.6,1.0,pearl,.4);}
      lamp(8.7,2.2,10.3,4.4,0xffdca0,.55);
      m.grid([0,.33,.66,1].map(r=>row(47,(_,i)=>[15+3.3*r*sin(2*PI*i/48),.008,10.7+2.15*r*cos(2*PI*i/48)])),0xffffff,M.zebra);
      m.place(12.75,0,10.65,PI/2,()=>Furniture.sofa(m,0x8f1226));m.place(17.25,0,10.65,-PI/2,()=>Furniture.sofa(m,0x8f1226));shade(12.75,10.65,.75,1.75);shade(17.25,10.65,.75,1.75);
      m.lathe(15,0,10.7,[[.5,0],[.52,.04],[.44,.06],[.42,.1],[.42,.4],[.56,.44],[.58,.47],[.56,.5],[0,.501]],bronze,M.gold,40);m.cylinder(15,.503,10.7,.53,.53,.012,black,M.lacquer,40);
      circle(20,a=>m.box(15+.425*sin(a),.25,10.7+.425*cos(a),.03,.3,.03,gold,M.gold));shade(15,10.7,.65,.65);
      m.place(15,.51,10.62,PI,()=>Props.phone(m));flute(m,15.32,.51,10.86);flute(m,14.7,.51,10.95,false);
      // Fireplace
      m.place(15,0,14.82,PI,()=>{
        const red=0x741020;
        for(const s of [-1,1]){m.box(s*1.25,.95,.3,.75,1.9,.62,red,M.marble);m.box(s*.93,.75,.62,.06,1.5,.06,gold,M.gold);m.box(s*1.25,1.9,.32,.86,.06,.7,gold,M.gold);}
        m.box(0,1.68,.3,1.8,.46,.62,red,M.marble);m.box(0,2.0,.36,3.5,.13,.82,red,M.marble);m.box(0,2.08,.36,3.56,.03,.86,gold,M.gold);m.box(0,.04,.62,3.5,.08,.9,black,M.lacquer);
        m.box(0,.76,-.0,1.8,1.5,.04,0x0a0507,M.matte);for(const s of [-1,1])m.quad([s*.88,0,0],[s*.88,0,.6],[s*.88,1.45,.6],[s*.88,1.45,0],0x140a0c,M.matte);
        for(let i=0;i<4;i++)m.rod([-.55+.1*i,.17+.09*(i%2),.22+.07*i],[.55-.06*i,.2+.08*(i%2),.24+.05*i],.06,0x2c1610,M.matte,8);
        for(let i=0;i<9;i++){const x=-.52+i*.13,h=.42+.34*sin(i*2.3)**2;m.tri([x-.13,.2,.25+.05*(i%3)],[x+.13,.2,.25+.05*(i%3)],[x+.05*sin(i*4),.2+h,.24],i%2?0xff8a24:0xffc04a,M.fire);}
        m.glow(0,.5,.4,2.4,0xff7a28,.6);
        for(let i=-5;i<=5;i++)m.rod([i*.15,.08,.64],[i*.15,.5+.05*(5-abs(i)),.64],.007,gold,M.gold,5);m.tube(row(10,t=>[-.75+1.5*t,.5+.25*sin(t*PI),.64]),.011,gold,M.gold,5);
        sunburst(m,0,3.55,.03,0,1.25,0x4a2530);
      });lamp(15,.9,13.6,5.5,0xff7a30,1.8);
      for(const [a,b] of [[3.4,3.68],[8.3,8.05],[8.6,8.85],[13.5,13.22]])drape(m,eastward(19.72),a,b,.05,5.5,0x7c0c1c,{tie:1.55,folds:3,depth:.12});
      for(const z of [5.0,11.4])sconce(m,4.24,2.7,z,PI/2);sconce(m,8.6,2.7,3.24,0);sconce(m,15.4,2.7,3.24,0);sconce(m,12.0,2.7,14.76,PI);sconce(m,18.0,2.7,14.76,PI);sconce(m,7,2.7,14.76,PI);
      lamp(5.2,2.7,11.4,5.5,0xff9a58,1);lamp(16.6,2.7,4.4,6,0xff9a58,1);lamp(7,2.7,13.9,5,0xff9a58,.8);
    });
    part('greenery',m=>{for(const [i,[x,z]] of palms.entries()){m.place(x,0,z,i*1.9,()=>m.transform(Mat.scale(.94),()=>Furniture.palm(m)));shade(x,z,.34,.34,.8);}});
    part('seating',m=>{
      const cloth=[0x7c1226,0x7c1226,0x7c1226,0x7c1226,0x4c1b66,0x8f1226];
      tables.forEach(([x,z,yaw],i)=>{
        m.place(x,0,z,yaw,()=>{Furniture.table(m);for(const s of [1,-1])m.place(s*1.12,0,0,-s*PI/2,()=>Furniture.chair(m,cloth[i]));});
        shade(x,z,.6,.6);for(const s of [1,-1])shade(x+s*1.12*cos(yaw),z-s*1.12*sin(yaw),.6,.6);lamp(x,1.1,z,3.4,0xffb45f,.8);
      });
    });
    for(const id in people)if(id!=='may'&&id!=='leo')shade(people[id][0],people[id][1],.3,.3,.7);
    return {parts,floors,inlay,glass,lights,shadows};
  }
  return {build,flute,palms,wheel:[9.53,.89,10.6],rooms,order,lobby,doors,bays,east,people,seats,spots,free,open,path,nearest,clear,roomAt,H};
})();
if(typeof module!=='undefined')module.exports=House;
