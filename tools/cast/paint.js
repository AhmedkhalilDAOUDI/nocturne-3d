// Runs in a browser canvas. Paints a transparent makeup layer in the base mesh's front projection
// (x -0.75..0.75, y 6.05..7.95 decimetres) and recolours the CC0 garment textures.
/* global document, Image */
window.Paint=(()=>{
  const S=768, sx=S/1.5, sy=S/1.9;
  function face(f) {
    const canvas=document.createElement('canvas');canvas.width=canvas.height=S;
    const c=canvas.getContext('2d');
    const both=fn=>{for(const k of [1,-1]){c.save();c.setTransform(sx*k,0,0,-sy,S/2,sy*7.95);fn(k);c.restore();}};
    const one=fn=>{c.save();c.setTransform(sx,0,0,-sy,S/2,sy*7.95);fn();c.restore();};
    const soft=(x,y,rx,ry,color,a,turn=0)=>{
      c.save();c.translate(x,y);c.rotate(turn);c.scale(rx,ry);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      for(let i=0;i<=8;i++){const t=i/8;g.addColorStop(t,color+Math.round(255*a*(1-t*t*(3-2*t))).toString(16).padStart(2,'0'));}
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    };
    const curve=(pts,closed)=>{ // Catmull-Rom through the points
      c.beginPath();c.moveTo(...pts[0]);
      const n=pts.length,at=i=>closed?pts[(i+n)%n]:pts[Math.max(0,Math.min(n-1,i))];
      for(let i=0;i<(closed?n:n-1);i++){
        const a=at(i-1),b=at(i),d=at(i+1),e=at(i+2);
        c.bezierCurveTo(b[0]+(d[0]-a[0])/6,b[1]+(d[1]-a[1])/6,d[0]-(e[0]-b[0])/6,d[1]-(e[1]-b[1])/6,...d);
      }
      if(closed)c.closePath();
    };
    const blur=(px,fn)=>{c.filter='blur('+px+'px)';fn();c.filter='none';};
    const deep=f.shadow, woman=f.woman;
    both(()=>{
      soft(.31,7.36,.25,.19,deep,woman?.34:.5);
      soft(.115,7.27,.10,.24,deep,.42);
      soft(.17,6.90,.075,.12,deep,.4);
      soft(.50,6.70,.22,.24,deep,.34,.5);
      soft(.60,7.45,.2,.42,deep,.2);
      soft(.45,6.97,.24,.15,f.blush||'#b04a38',f.blushA??(woman?.34:.16),.35);
      soft(.10,6.86,.052,.03,'#1a0808',.95);
      soft(.09,6.865,.034,.021,'#0d0405',1);
    });
    one(()=>{
      soft(0,6.815,.15,.06,deep,.5);soft(0,6.425,.22,.075,deep,.55);
      soft(0,7.0,.055,.05,'#ffe9cf',.17);soft(0,7.25,.035,.3,'#ffe9cf',.12);
      soft(0,7.72,.4,.18,'#ffe9cf',.08);soft(0,6.28,.1,.06,'#ffe9cf',.1);
    });
    if(f.age)both(()=>{
      c.lineCap='round';c.strokeStyle=deep;
      const line=(p,w,a)=>{c.globalAlpha=a*f.age;c.lineWidth=w;blur(1.4,()=>{curve(p);c.stroke();});c.globalAlpha=1;};
      line([[.19,6.93],[.27,6.82],[.32,6.67],[.335,6.55]],.013,.75);
      line([[.29,6.55],[.30,6.44],[.27,6.36]],.010,.5);
      line([[.2,7.17],[.3,7.12],[.42,7.15]],.010,.6);
      for(const [y,k] of [[7.66,.9],[7.73,.8],[7.80,.6]])line([[.0,y],[.18,y+.012],[.4,y-.015]],.008,.5*k);
      for(const y of [.03,-.005,-.04])line([[.525,7.27+y],[.61,7.275+y*2.3]],.007,.55);
      line([[.04,7.5],[.05,7.57]],.009,.6);
    });
    if(f.stubble)both(()=>{
      soft(.3,6.42,.44,.34,f.stubble,.52);soft(.16,6.76,.17,.08,f.stubble,.46);
    });
    if(f.freckles){
      let seed=77;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
      both(()=>{for(let i=0;i<120;i++){
        const x=r()*.55,y=7.02+(r()-.5)*.34*(1-x*.4);
        c.fillStyle='#a2502b';c.globalAlpha=.18+r()*.4;c.beginPath();c.ellipse(x,y,.004+r()*.006,.004+r()*.005,0,0,7);c.fill();
      }c.globalAlpha=1;});
    }
    // Brows are solid shapes with a few hair strokes over them.
    const [bi,bm,bo]=f.brow, bw=f.browWidth||(woman?.026:.048);
    both(()=>{
      const p=[[.115,bi],[.22,woman?bi+(bm-bi)*.62:bm-.016],[.36,bm],[.46,(bm+bo)/2+.012],[.545,bo]];
      const top=p.map(([x,y],i)=>[x,y+bw*[.34,.6,.6,.42,.03][i]]);
      const low=p.map(([x,y],i)=>[x+(i?0:.012),y-bw*[.5,.5,.42,.32,.03][i]]).reverse();
      c.fillStyle=f.browColor;c.globalAlpha=.86;blur(woman?1:1.6,()=>{curve(top.concat(low),true);c.fill();});
      c.strokeStyle=f.browColor;c.lineWidth=.005;c.globalAlpha=.7;
      for(let i=0;i<26;i++){
        const u=i/26,x=.105+u*.42,k=Math.min(3,Math.floor(u*4)),t=u*4-k,y=p[k][1]+(p[k+1][1]-p[k][1])*t;
        c.beginPath();c.moveTo(x-.012,y-bw*.6*(1-u*.6));c.lineTo(x+.02+.02*u,y+bw*.72*(1-u*.7));c.stroke();
      }
      c.globalAlpha=1;
    });
    // Lids, lashes and liner.
    both(()=>{
      const lid=[[.178,7.255],[.215,7.315],[.30,7.362],[.385,7.352],[.445,7.312],[.482,7.272]];
      if(f.lidColor){soft(.325,7.41,.2,.085,f.lidColor,f.lidA||.55);}
      c.lineCap='round';c.lineJoin='round';
      c.strokeStyle='#120a0d';c.lineWidth=woman?.024:.015;c.globalAlpha=woman?.96:.8;
      const path=lid.map(p=>p.slice());
      if(woman)path.splice(4,2,[.45,7.312],[.485,7.297],[.512,7.306]);
      blur(.8,()=>{curve(path);c.stroke();});
      c.lineWidth=.009;c.globalAlpha=woman?.62:.42;
      blur(1,()=>{curve([[.19,7.245],[.25,7.21],[.34,7.2],[.43,7.225],[.48,7.268]]);c.stroke();});
      c.strokeStyle=deep;c.globalAlpha=f.monolid?.25:.6;c.lineWidth=.011;
      blur(1.4,()=>{curve([[.19,7.315],[.27,7.405],[.36,7.415],[.45,7.37],[.51,7.31]]);c.stroke();});
      c.globalAlpha=1;
    });
    // Mouth: the vermilion border follows the mesh's own lip loop.
    const full=f.lipFull||0;
    const upper=[[0,6.683],[.045,6.701],[.09,6.708+full*.012],[.15,6.692],[.21,6.652],[.255,6.612]];
    const lower=[[.255,6.612],[.2,6.543],[.13,6.499],[.06,6.484-full*.012],[0,6.482-full*.012]];
    both(k=>{
      c.fillStyle=f.lip;c.globalAlpha=f.lipA??(woman?.95:.42);
      blur(woman?1:3,()=>{curve(upper.concat(lower.slice(1),[[-.004,6.6]]),true);c.fill();});
      c.globalAlpha=1;
      soft(.11,6.535,.09,.026,'#ffd9c8',woman?.42:.12);
      if(k===1)soft(0,6.545,.10,.022,'#ffd9c8',woman?.25:.06);
    });
    one(()=>{
      c.strokeStyle='#23070a';c.lineWidth=.011;c.globalAlpha=.8;c.lineCap='round';
      blur(1.2,()=>{curve([[-.262,6.618],[-.15,6.606],[0,6.612],[.15,6.606],[.262,6.618]]);c.stroke();});c.globalAlpha=1;
    });
    both(()=>soft(.275,6.61,.04,.035,deep,.6));
    if(f.moustache)both(()=>{
      c.fillStyle=f.moustache;c.globalAlpha=.93;
      blur(1.4,()=>{curve([[.012,6.765],[.10,6.772],[.2,6.722],[.262,6.668],[.2,6.7],[.09,6.733],[.012,6.727]],true);c.fill();});c.globalAlpha=1;
    });
    if(f.beautyMark)one(()=>{c.fillStyle='#2a0f10';c.beginPath();c.ellipse(f.beautyMark,6.78,.010,.010,0,0,7);c.fill();});
    // Fade out before the edge of the projection, where the plain skin takes over.
    c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-in';
    for(const [x1,y1,stops] of [[S,0,[[0,0],[.07,0],[.17,1],[.83,1],[.93,0],[1,0]]],[0,S,[[0,1],[.80,1],[.93,0],[1,0]]]]) {
      const g=c.createLinearGradient(0,0,x1,y1);for(const [t,a] of stops)g.addColorStop(t,'rgba(0,0,0,'+a+')');
      c.fillStyle=g;c.fillRect(0,0,S,S);
    }
    return canvas.toDataURL('image/webp',.92);
  }
  async function garment(url,g) {
    const img=new Image();img.src=url;await img.decode();
    const c=document.createElement('canvas');c.width=c.height=1024;
    const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,1024,1024);
    const d=x.getImageData(0,0,1024,1024),a=d.data;
    const rgb=h=>[h>>16&255,h>>8&255,h&255];
    const within=(r,u,v)=>u>=r[0]&&v>=r[1]&&u<=r[2]&&v<=r[3];
    for(let i=0;i<a.length;i+=4) {
      const u=(i/4%1024)/1024,v=Math.floor(i/4/1024)/1024;
      const lum=(a[i]*.3+a[i+1]*.59+a[i+2]*.11);
      let zone=g.zones.find(z=>z.rects.some(r=>within(r,u,v))&&(!z.above||lum>z.above)&&(!z.below||lum<z.below));
      if(!zone)continue;
      let t=rgb(zone.color),k=Math.max(.35,Math.min(1.7,1+(lum/zone.mean-1)*(zone.contrast??1)));
      if(zone.stripe){const p=Math.abs(((u*zone.stripe.count)%1)-.5);if(p<.045)t=rgb(zone.stripe.color);}
      if(zone.weave&&((Math.floor(u*1024/6)+Math.floor(v*1024/6))%2))k*=zone.weave;
      if(zone.damask){const q=Math.sin(u*260)*Math.sin(v*260)+.45*Math.sin(u*520+v*180);k*=q>.35?1.32:.86;}
      for(let j=0;j<3;j++)a[i+j]=Math.min(255,t[j]*k);
    }
    x.putImageData(d,0,0);
    return c.toDataURL('image/webp',.86);
  }
  async function normal(url) {
    const img=new Image();img.src=url;await img.decode();
    const c=document.createElement('canvas');c.width=c.height=1024;c.getContext('2d').drawImage(img,0,0,1024,1024);
    return c.toDataURL('image/webp',.86);
  }
  return {face,garment,normal};
})();
