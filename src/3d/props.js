'use strict';
const Props = (() => {
  const {PI, sin, cos} = Math, tau = 2*PI;
  const gilt=0xe4af58, pale=0xffdf94, bronze=0x936133, ebony=0x100f19;
  const cream=0xf3e2bf, walnut=0x54261d, silver=0xc7cbd6;
  const sides=[-1,1];
  const circle = (n,fn) => {
    for(let i=0;i<n;i++) fn(tau*i/n,i);
  };
  // Interpolate the center and cross-section together for continuous tapered forms.
  function spline(knots,steps=4) {
    const pts=[];
    for(let i=0;i<knots.length-1;i++) {
      const p=knots[Math.max(0,i-1)],a=knots[i],b=knots[i+1],q=knots[Math.min(i+2,knots.length-1)];
      for(let j=0;j<steps;j++){
        const t=j/steps;
        pts.push(a.map((x,k)=>x+.5*t*(b[k]-p[k]+t*(2*p[k]-5*x+4*b[k]-q[k]+t*(3*(x-b[k])+q[k]-p[k])))));
      }
    }
    pts.push(knots.at(-1));
    return pts;
  }
  function arc(m,pts,r,color,mat=M.gold,n=8,steps=4){
    m.tube(spline(pts,steps),r,color,mat,n);
  }
  function form(m,knots,color,mat,n=24,steps=3){
    const slices=spline(knots,steps).map(([x,y,z,w,d])=>{
      const ring=[];
      circle(n,a=>ring.push([x+w*sin(a),y,z+d*cos(a)]));
      return ring;
    });
    m.grid(slices,color,mat);
  }

  function piano(m){
    const black=M.lacquer, metal=M.gold;
    // Treble side sweeps inward while the bass string side remains straight.
    const stations=spline([
      [-.19,-.77,.77],[-.51,-.77,.77],[-.80,-.77,.757],[-1.02,-.77,.69],
      [-1.24,-.77,.47],[-1.42,-.77,.32],[-1.65,-.77,.24],[-1.93,-.77,.21],
      [-2.11,-.74,.14],[-2.24,-.64,.01],[-2.30,-.50,-.14],[-2.315,-.36,-.28]
    ],5);
    const outline=stations.map(([z,x])=>[x,z]).concat(stations.map(([z,,x])=>[x,z]).reverse());
    outline.push(outline[0]);
    function face(y,color,mat,up){
      for(let i=1;i<stations.length;i++){
        const [u,l,r]=stations[i-1], [v,x,b]=stations[i];
        const f=[[l,y,u],[r,y,u],[b,y,v],[x,y,v]];
        m.quad(...(up?f:f.reverse()),color,mat);
      }
    }
    function rim(y,h,color){
      for(let i=1;i<outline.length;i++){
        const [x,z]=outline[i-1], [a,b]=outline[i];
        m.quad([a,y,b],[x,y,z],[x,y+h,z],[a,y+h,b],color,black);
      }
    }
    function piping(y,r,c,mat=metal){
      m.tube(outline.map(([x,z])=>[x,y,z]),r,c,mat,8);
    }
    rim(.655,.364,ebony);
    face(.655,ebony,black,false);
    face(.953,0xb37b3f,metal,true);
    piping(.663,.011,0x37212a,black);
    piping(.685,.0038,gilt);
    piping(1.014,.009,gilt);
    piping(1.027,.009,ebony,black);
    // Soundboard, harp and two overlapping ranks of carefully graduated strings.
    for(const [x,z,x2,z2] of [[-.698,-.325,-.68,-2.14],[-.05,-.35,-.27,-2.20],[.65,-.34,.34,-1.17],[.28,-.32,-.05,-1.9]]){
      m.rod([x,.966,z],[x2,.965,z2],.025,bronze,metal,10);
      m.rod([x,.987,z],[x2,.986,z2],.009,pale,metal,8);
    }
    for(let i=0;i<55;i++){
      const t=i/54,x=-.657+t*1.32,z=-2.10+1.36*t*t;
      const y=i<18?.992:.976;
      m.rod([x,y,-.38],[x*.59-.22,y,z],i<18?.0023:.00145,i<18?0xe59564:cream,metal,4);
      m.cylinder(x,.982,-.354,.006,.006,.041,silver,metal,6);
    }
    m.place(-.771,1.034,0,0,()=>m.rotate(0,0,.55,()=>m.place(.771,0,0,0,()=>{
      face(0,0x281c22,black,false);face(.043,0x100d19,black,true);
      rim(0,.043,0x1c131d);
      piping(.005,.0045,bronze);
      piping(.038,.005,0x403543,black);
      m.box(0,.022,-.492,1.54,.046,.006,bronze,metal);
    })));
    m.rod([.598,.969,-.922],[.367,1.731,-1.01],.018,0x30212a,black,12,.013);
    for(const z of [-.36,-1.29,-1.82])m.rod([-.775,1.034,z],[ -.775,1.034,z-.112],.016,gilt,metal,12);
    m.box(0,.69,-.117,1.534,.082,.234,ebony,black);
    m.box(0,.704,.001,1.53,.005,.006,gilt,metal);
    m.box(0,.85,-.198,1.502,.171,.038,0x170f14,black);
    m.box(0,.772,-.181,1.42,.013,.011,0x912736,M.satin);
    for(const s of sides){
      m.box(.732*s,.759,-.115,.074,.112,.211,ebony,black);
      m.box(.734*s,.814,-.115,.071,.006,.207,bronze,metal);
    }
    const key=.0265;
    for(let i=0;i<52;i++){
      const x=(i-25.5)*key;
      m.box(x,.746,-.096,key-.0014,.028,.163,cream,black);
      if(i<51&&![1,4].includes(i%7))m.box(x+key/2,.772,-.127,.0155,.029,.098,0x0b0810,black);
    }
    // Inlaid fan above the keyboard and a folded music rack.
    for(let i=-5;i<=5;i++){
      const a=i*.214;
      m.rod([0,.82,-.176],[sin(a)*.049,.82+cos(a)*.05,-.176],.0019,pale,metal,5);
    }
    m.box(0,1.013,-.30,1.52,.041,.196,ebony,black);
    m.place(0,1.032,-.31,0,()=>m.rotate(-.23,0,0,()=>{
      m.box(0,.122,0,.66,.248,.021,ebony,black);
      m.box(0,.009,.022,.693,.025,.045,bronze,metal);
      for(const s of sides)m.place(s*.123,.129,.026,-s*.061,()=>{
        m.box(0,0,0,.244,.254,.007,cream);
        for(let j=0;j<4;j++){
          for(let k=0;k<5;k++)m.box(0,.084-j*.056-k*.0043,.004,.21,.001,.0007,0x76695c);
          for(let k=0;k<12;k++){
            const y=.084-j*.056-.0043*((k*5+j*3)%7-1);
            m.box(-.095+k*.017,y,.005,.007,.005,.001,0x49382d);
            m.box(-.092+k*.017,y+.006,.005,.0015,.013,.001,0x49382d);
          }
        }
      });
    }));
    for(const [x,z] of [[-.647,-.318],[.647,-.318],[-.366,-2.108]]){
      m.lathe(x,0,z,[[.034,.079],[.034,.156],[.055,.537],[.076,.559],[.074,.588],[.093,.619],[.093,.66]],ebony,black,12);
      for(const [y,r,h] of [[.09,.036,.068],[.551,.071,.009],[.599,.085,.012]])m.cylinder(x,y,z,r,r,h,gilt,metal,12);
      m.rod([x-.028,.031,z],[x+.028,.031,z],.031,bronze,metal,16);
      m.sphere(x,.032,z,.037,.03,.028,gilt,metal,12,7);
    }
    for(const s of sides){
      m.box(s*.073,.415,-.312,.035,.482,.061,ebony,black);
      m.rod([s*.073,.213,-.337],[s*.193,.651,-.713],.009,gilt,metal);
    }
    m.box(0,.173,-.312,.24,.096,.103,ebony,black);
    for(let j=-1;j<=1;j++){
      m.rod([j*.057,.17,-.29],[j*.057,.101,-.156],.012,gilt,metal);
      m.sphere(j*.057,.102,-.152,.021,.012,.052,pale,metal,12,5);
    }
  }

  function sax(m){
    const metal=M.gold, body=0xeab451, plated=0xffdf88;
    // Curved neck, ligature and reed. The mouthpiece tip is the attachment point.
    m.rod([0,0,0],[.004,-.018,.073],.006,ebony,M.lacquer,12,.013);
    m.rod([0,-.006,0],[.004,-.028,.071],.0027,0xe0b476,M.matte,6,.005);
    for(const z of [.038,.051,.069,.086]){
      m.rod([.004,-.249*z,z],[.004,-.249*z-.0015,z+.005],.014,plated,metal,12);
    }
    arc(m,[[.004,-.017,.072],[.005,-.024,.102],[.012,-.016,.144],[.026,-.02,.172],[.037,-.06,.19],[.04,-.127,.196]],.0127,body,metal,12);
    arc(m,[[.011,-.008,.081],[.019,0,.121],[.029,-.004,.172],[.05,-.035,.186],[.061,-.087,.196]],.0024,plated,metal);
    m.rod([.04,-.107,.194],[.091,-.639,.268],.0178,body,metal,20,.038);
    // Key pillars, longitudinal levers, tone-hole cups and mother-of-pearl touches.
    const pt=(v,x,z)=>[.04+.051*v+x,-.107-.532*v,.194+.074*v+z];
    for(const s of sides){
      m.rod(pt(.059,s*.023,-.004),pt(.908,s*.045,-.004),.0029,plated,metal,7);
      for(let i=0;i<6;i++){
        const v=.059+i*.1698;
        m.rod(pt(v,0,-.005),pt(v,s*(.026+.022*v),-.005),.0047,bronze,metal,7);
      }
    }
    for(const v of [0,.035,.084,.914,.936,1]){
      const r=.019+.021*v;
      m.rod(pt(v,0,0),pt(v+.010,0,0),r,plated,metal,16);
    }
    for(let i=0;i<14;i++){
      const v=.117+i*.058,r=.019+.021*v,s=i%2?-1:1;
      const x=i<7?-.006:.006;
      m.rod(pt(v,x,r*.7),pt(v,x,r+.004),.012,bronze,metal,10);
      m.rod(pt(v,x,r+.004),pt(v,x,r+.009),.014,plated,metal,12);
      m.rod(pt(v,s*(r+.006),-.004),pt(v,x,r+.007),.0032,body,metal,6);
      if([2,3,4,8,9,10].includes(i))m.sphere(...pt(v,x,r+.012),.008,.008,.003,cream,M.glass,9,5);
    }
    // The bow flows from the long conical tube into a turned-back flared bell.
    const bow=[[.09,-.633,.267],[.094,-.689,.282],[.105,-.721,.326],[.13,-.712,.374],[.148,-.668,.401],[.15,-.605,.4]];
    arc(m,bow,.0386,body,metal,16,5);
    arc(m,bow.slice(1,-1).map(([x,y,z])=>[x+.039,y,z]),.0056,plated,metal,7,5);
    m.place(.15,-.61,.40,0,()=>m.rotate(.21,0,-.065,()=>{
      const shape=[[.038,0],[.041,.074],[.045,.119],[.055,.16],[.072,.19],[.093,.204],[.106,.208]];
      m.lathe(0,0,0,spline(shape,3),body,metal,30);
      m.lathe(0,0,0,[[.105,.208],[.09,.202],[.069,.188],[.052,.158],[.042,.12]],0xa06629,metal,30);
      m.cylinder(0,.116,0,.041,.041,.005,0x351712,M.matte,30);
      m.ring(0,.208,0,.105,.0042,plated,metal,32,6);
      m.ring(0,.018,0,.039,.0026,plated,metal,20,5);
      for(const s of sides){
        m.rod([.038*s,.048,0],[.049*s,.048,0],.024,bronze,metal,14);
        m.rod([.049*s,.048,0],[.055*s,.048,0],.022,plated,metal,14);
        arc(m,[[.021*s,.006,0],[.06*s,.023,0],[.063*s,.063,0],[.034*s,.098,0]],.0043,body,metal,6);
      }
    }));
    m.rod([.083,-.528,.25],[.15,-.548,.4],.009,bronze,metal);
  }

  function telephone(m) {
    const metal=M.gold, black=M.lacquer;
    // A fluted Bakelite plinth narrows into the shoulders of the cradle.
    m.scale(1,1,.86,()=>{
      m.lathe(0,0,0,[[.126,0],[.134,.006],[.136,.018],[.128,.026],[.122,.03],[.114,.048],[.104,.053],[.086,.06],[.046,.064],[0,.067]],ebony,black,36);
      for(const [r,h] of [[.134,.009],[.123,.03],[.106,.052]])m.ring(0,h,0,r,.0015,gilt,metal,36,5);
    });
    m.place(0,.062,.026,0,()=>m.rotate(.38,0,0,()=>{
      m.cylinder(0,.002,0,.082,.073,.019,ebony,black,32);
      m.cylinder(0,.013,0,.067,.067,.006,gilt,metal,36);
      m.ring(0,.014,0,.072,.0022,pale,metal,36,6);
      m.cylinder(0,.017,0,.034,.033,.004,0x291e19,black,28);
      m.cylinder(0,.019,0,.024,.024,.0018,cream,M.matte,24);
      m.ring(0,.019,0,.029,.0015,pale,metal,28,5);
      for(let i=0;i<10;i++){
        const a=.64+i*.503;
        const x=.051*cos(a),z=-.051*sin(a);
        m.cylinder(x,.0165,z,.0106,.0106,.0028,0x151321,black,12);
        m.ring(x,.017,z,.0108,.0012,pale,metal,12,4);
        m.box(x,.0182,z,.004,.001,.004,cream);
      }
      m.rod([.068,.016,.027],[.04,.023,.017],.0033,pale,metal);
    }));
    for(const s of sides){
      const x=s*.057;
      m.rod([x,.043,-.045],[x,.176,-.055],.019,ebony,black,12,.012);
      m.rod([x,.127,-.051],[x,.16,-.013],.009,gilt,metal,9,.006);
      m.rod([x,.127,-.051],[x,.165,-.084],.009,gilt,metal,9,.006);
      m.place(.100*s,.183,-.048,0,()=>m.rotate(0,0,-s*.36,()=>{
        m.lathe(0,0,0,[[.001,-.06],[.046,-.06],[.048,-.052],[.043,-.044],[.035,-.035],[.031,-.003],[.026,.014],[.013,.021],[0,.022]],ebony,black,24);
        m.ring(0,-.049,0,.046,.0019,gilt,metal,24,5);
      }));
    }
    arc(m,[[-.108,.171,-.048],[-.092,.187,-.048],[-.057,.196,-.048],[0,.202,-.048],[.057,.196,-.048],[.092,.187,-.048],[.108,.171,-.048]],.018,ebony,black,12);
    arc(m,[[-.09,.197,-.033],[-.057,.205,-.0325],[0,.211,-.0325],[.057,.205,-.0325],[.09,.197,-.033]],.0015,gilt,metal,6);
    arc(m,[[-.116,.182,-.047],[-.177,.157,-.064],[-.189,.026,-.086],[-.16,.005,-.148],[-.095,.005,-.146],[-.082,.023,-.072]],.0046,0x171321,M.satin,7,6);
  }

  function telescope(m){
    const metal=M.gold, wood=M.lacquer;
    circle(3,a=>m.place(0,0,0,a+PI/3,()=>{
      for(const s of sides){
        m.rod([.013*s,.077,.57],[.061*s,1.34,.073],.019,walnut,wood,8,.031);
        m.rod([.013*s,.077,.551],[.061*s,1.34,.042],.0035,gilt,metal,6);
      }
      m.rod([0,.008,.6],[0,.14,.544],.022,bronze,metal,12,.039);
      m.rod([0,.131,.548],[0,.147,.542],.041,pale,metal,12);
      m.rod([-.055,.575,.374],[.055,.575,.374],.027,gilt,metal,12);
      m.rod([0,.565,.365],[0,.481,0],.0095,gilt,metal);
      m.rod([-.095,1.324,.077],[.095,1.324,.077],.04,gilt,metal,14);
      m.rod([-.099,1.324,.077],[.099,1.324,.077],.02,ebony,wood,12);
    }));
    m.cylinder(0,.49,0,.117,.117,.018,walnut,wood,28);
    m.ring(0,.505,0,.116,.005,gilt,metal,28,5);
    m.lathe(0,0,0,[[.099,1.288],[.134,1.323],[.132,1.367],[.103,1.381],[.086,1.389],[.069,1.424],[.064,1.456],[.129,1.479],[.132,1.50]],gilt,metal,28);
    m.cylinder(0,1.371,0,.134,.134,.017,ebony,wood,30);
    m.cylinder(0,1.495,0,.13,.13,.02,gilt,metal,30);
    for(const s of sides){
      m.rod([.093*s,1.486,0],[.128*s,1.63,0],.034,bronze,metal,10,.026);
      m.rod([.085*s,1.63,0],[.158*s,1.63,0],.052,gilt,metal,20);
      m.rod([.156*s,1.63,0],[.168*s,1.63,0],.036,ebony,wood,20);
      m.sphere(.168*s,1.63,0,.009,.021,.021,pale,metal,12,7);
    }
    m.place(0,1.63,0,0,()=>m.rotate(PI/15-PI/2,0,0,()=>{
      const rings=[[-.52,.025],[-.484,.025],[-.479,.017],[-.403,.017],[-.396,.043],[-.306,.044],[-.299,.06],[-.174,.062],[-.171,.088],[.403,.103],[.42,.118],[.659,.123]];
      m.lathe(0,0,0,rings.map(([y,r])=>[r,y]),gilt,metal,36);
      m.cylinder(0,-.518,0,.021,.021,.006,0x19223b,M.glass,20);
      m.cylinder(0,.644,0,.116,.116,.005,0x10345b,M.glass,36);
      m.sphere(0,.643,0,.11,.012,.11,0x204775,M.glass,24,8);
      m.ring(0,.654,0,.113,.006,ebony,wood,36,6);
      for(const [y,r] of [[-.504,.026],[-.377,.047],[-.291,.064],[-.181,.066],[-.153,.091],[0,.098],[.38,.106],[.441,.122],[.645,.126]]){
        m.cylinder(0,y,0,r,r,.023,ebony,wood,28);
        for(const s of sides)m.ring(0,y+s*.013,0,r,.0027,pale,metal,28,5);
      }
      for(const y of [.097,.29])m.rod([.043,y,.066],[.075,y,.149],.009,bronze,metal,9);
      m.rod([.075,-.027,.149],[.075,.358,.149],.018,bronze,metal,14,.026);
      m.rod([.075,.348,.149],[.075,.364,.149],.029,pale,metal,14);
      m.rod([.075,.358,.149],[.075,.366,.149],.020,0x18243a,M.glass,14);
      m.rod([-.083,-.07,0],[-.12,-.393,-.157],.009,gilt,metal,10);
      m.rod([-.12,-.393,-.157],[-.13,-.47,-.195],.024,walnut,wood,12);
    }));
  }


  // Small gilded markings laid flat on the baize and the wheel.
  function lettering(m,num,size,color){
    const masks=[63,6,91,79,102,109,125,7,127,111],str=String(num);
    const strokes=[[-3,-5,3,-5],[3,-5,3,0],[3,0,3,5],[-3,5,3,5],[-3,0,-3,5],[-3,-5,-3,0],[-3,0,3,0],
      [-3,-5,0,5],[0,5,3,-5],[-3,-5,3,5],[-3,-5,1,-5],[1,-5,3,-3],[3,-3,3,3],[3,3,1,5],[1,5,-3,5]];
    const letters={'-':64,E:121,V:384,N:566,O:63,D:31792};
    Array.from(str,(digit,i)=>{
      const x=(i-(str.length-1)/2)*8.5;
      strokes.forEach(([a,b,c,d],k)=>{
        if(!((masks[digit]??letters[digit])&(1<<k)))return;
        const t=.54/Math.hypot(d-b,c-a),w=(d-b)*t,h=(c-a)*t;
        m.quad([(x+a-w)*size,0,(b+h)*size],[(x+c-w)*size,0,(d+h)*size],[(x+c+w)*size,0,(d-h)*size],[(x+a+w)*size,0,(b-h)*size],color,M.matte);
      });
    });
  }
  // Rotor of the roulette wheel, centred on its spindle.
  function rotor(m) {
    const metal=M.gold, wood=M.lacquer, red=0x9b1926;
    const sector=(r,a,y)=>[sin(a)*r,y,cos(a)*r];
    m.cylinder(0,.008,0,.358,.358,.01,0x170d14,wood,56);
    const order=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
    circle(37,(angle,i)=>{
      const a=PI-angle-PI/37;
      const b=a+tau/37;
      const col=i===0?0x118659:i%2?red:ebony;
      m.quad(sector(.215,a,.014),sector(.215,b,.014),sector(.35,b,.014),sector(.35,a,.014),col,wood);
      m.rod(sector(.213,a,.018),sector(.35,a,.018),.003,bronze,metal,5);
      m.place(0,0,0,a+PI/37,()=>m.place(0,.0146,.308,0,()=>lettering(m,order[i],.00255,cream)));
    });
    m.lathe(0,0,0,[[.216,.012],[.177,.027],[.089,.076],[.065,.086],[.05,.098],[.038,.12],[.032,.177],[.045,.185],[.031,.204],[.009,.222]],gilt,metal,26);
    for(const i of [0,1])m.place(0,0,0,.36+i*PI/2,()=>{
      m.rod([-.144,.15,0],[.144,.15,0],.012,pale,metal,10);
      for(const s of sides)m.sphere(s*.142,.15,0,.027,.024,.024,gilt,metal,12,7);
    });
  }
  function roulette(m,turning=true) {
    const metal=M.gold, velvet=M.satin, wood=M.lacquer;
    const green=0x07573e, red=0x9b1926;
    // Quarter circles joined by straight sections, repeated for each bevel.
    function slab(y,r,t,c,mat){
      const edge=[];
      for(let i=0;i<4;i++){
        const sx=i<2?1:-1,sz=i===0||i===3?1:-1;
        for(let j=0;j<=8;j++){
          const a=(i+j/8)*PI/2;
          edge.push([sx*1.168+sin(a)*r,sz*.379+cos(a)*r]);
        }
      }
      const top=edge.map(([x,z])=>[x,y+t,z]),bottom=edge.map(([x,z])=>[x,y,z]);
      m.grid([bottom,top],c,mat);
      for(let i=0;i<edge.length;i++){
        const j=(i+1)%edge.length;
        m.tri([0,y+t,0],top[i],top[j],c,mat);
        m.tri([0,y,0],bottom[j],bottom[i],c,mat);
      }
    }
    for(const s of sides){
      const x=.83*s;
      m.lathe(x,0,0,[[.303,.004],[.315,.025],[.315,.052],[.262,.063],[.256,.09],[.188,.107],[.125,.178],[.112,.26],[.112,.514],[.164,.61],[.267,.688]],walnut,wood,24);
      for(const [y,r] of [[.05,.32],[.095,.248],[.222,.12],[.52,.123],[.6,.161]])m.cylinder(x,y,0,r,r,.016,gilt,metal,20);
      circle(12,a=>{
        const dx=.113*sin(a),dz=.113*cos(a);
        m.rod([x+dx,.216,dz],[x+dx,.525,dz],.008,bronze,metal,6);
      });
      m.rod([x,.205,0],[x,.205,.548],.023,bronze,metal,10);
    }
    m.rod([-1.2,.205,.55],[1.2,.205,.55],.025,gilt,metal,14);
    for(const s of sides)m.sphere(s*1.2,.205,.55,.035,.036,.035,pale,metal,10,6);
    slab(.659,.225,.148,walnut,wood);
    slab(.67,.23,.011,gilt,metal);
    slab(.78,.247,.022,bronze,metal);
    slab(.802,.292,.055,ebony,wood);
    slab(.852,.295,.009,pale,metal);
    slab(.861,.301,.018,0x782e1b,wood);
    slab(.879,.285,.006,0x8d4630,wood);
    slab(.885,.217,.003,gilt,metal);
    slab(.888,.207,.002,green,velvet);
    m.place(-.83,.89,0,0,()=>{
      m.lathe(0,0,0,[[.51,0],[.501,.052],[.486,.074],[.464,.082],[.442,.078],[.421,.046],[.404,.027],[.349,.011]],0x6a3120,wood,56);
      for(const [r,h] of [[.504,.04],[.479,.078],[.443,.077],[.401,.03],[.352,.013],[.259,.013],[.216,.012]]){
        m.ring(0,h,0,r,.0048,gilt,metal,52,5);
      }
      if(turning)rotor(m);
    });
    const reds=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
    function paint(x,z,w,d,c=cream,y=.891){
      m.quad([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],c);
    }
    const x0=-.105;
    for(let i=0;i<=12;i++)paint(x0+i*.114,-.129,.0045,.45);
    for(let j=0;j<=3;j++)paint(x0+.684,-.354+j*.15,1.368,.0045);
    for(let i=0;i<36;i++){
      const n=i+1,x=x0+.057+Math.floor(i/3)*.114,z=.021-(i%3)*.15;
      paint(x,z,.099,.132,reds.has(n)?red:0x16121b);
      m.place(x,.892,z,0,()=>lettering(m,n,.005,cream));
    }
    for(const z of [.251,.405])paint(x0+.684,z,1.37,.0045);
    for(let i=0;i<=6;i++){
      const x=x0+i*.228;
      paint(x,.326,.0045,.157);
      if(i%2===0){
        paint(x,.175,.0045,.158);
        if(i<6)m.place(x+.228,.892,.176,0,()=>lettering(m,['1-12','13-24','25-36'][i/2],.0046,cream));
      }
      if(i===6)continue;
      if(i===2||i===3)m.place(x+.114,0,.33,.785,()=>paint(0,0,.089,.089,i===2?red:ebony));
      else m.place(x+.114,.892,.329,0,()=>lettering(m,['1-18','EVEN','','','ODD','19-36'][i],.0039,cream));
    }
    paint(-.176,-.13,.005,.45);
    for(const z of [-.354,.096])paint(-.14,z,.07,.0045);
    m.place(-.14,.892,-.13,0,()=>lettering(m,0,.006,cream));
    function chips(x,z,num,color){
      for(let i=0;i<num;i++){
        const y=.897+i*.011;
        m.cylinder(x,y,z,.035,.035,.01,color,wood,14);
        if(i%2===0)m.cylinder(x,y-.002,z,.0354,.0354,.002,cream,M.matte,14);
      }
      const y=.891+.011*num;
      m.ring(x,y,z,.021,.0024,cream,M.matte,14,4);
      circle(6,a=>m.place(x,y,z,a,()=>m.box(0,.0005,.029,.009,.0022,.011,cream)));
    }
    for(let i=0;i<7;i++)chips(.08+i*.092,-.464,[7,6,5,8,4,3,5][i],[red,0x224785,bronze][i%3]);
    chips(.558,.023,2,0x224785); chips(.182,-.172,1,red);chips(.778,.322,3,red);
    m.rod([.74,.906,-.498],[1.277,.906,-.41],.012,walnut,wood,9);
    m.rod([1.288,.907,-.486],[1.267,.907,-.36],.015,gilt,metal,9);
  }

  function panther(m){
    const stone=M.lacquer, onyx=0x10101c, slate=0x18192a, shadow=0x040612;
    // Continuous haunch, rib cage and long arched neck of a seated big cat.
    form(m,[
      [0,.006,-.147,.168,.199],[0,.068,-.149,.197,.274],[0,.189,-.168,.218,.306],
      [0,.343,-.136,.188,.289],[0,.50,-.057,.147,.234],[0,.645,.058,.16,.218],
      [0,.73,.115,.175,.19],[0,.8,.145,.149,.154],[0,.90,.17,.12,.125],
      [0,1.015,.224,.123,.126],[0,1.065,.232,.081,.09]
    ],onyx,stone,36);
    for(const s of sides){
      form(m,[
        [s*.171,.009,-.154,.084,.136],[s*.166,.041,-.16,.119,.218],
        [s*.168,.148,-.13,.123,.236],[s*.167,.252,-.093,.119,.205],
        [s*.18,.327,-.047,.097,.149],[s*.18,.372,.001,.067,.092],
        [s*.172,.39,.01,.004,.006]
      ],onyx,stone,24);
      m.sphere(s*.208,.045,.10,.071,.046,.149,slate,stone,18,8);
      form(m,[
        [s*.104,.031,.301,.046,.055],[s*.106,.10,.269,.051,.067],
        [s*.111,.165,.246,.047,.057],[s*.119,.33,.211,.05,.064],
        [s*.125,.458,.157,.072,.097],[s*.127,.559,.136,.084,.123],
        [s*.124,.68,.151,.081,.125],[s*.113,.752,.14,.064,.091],
        [s*.105,.787,.132,.008,.012]
      ],onyx,stone,24);
      m.sphere(s*.106,.056,.328,.073,.054,.111,onyx,stone,18,9);
      for(let j=-1;j<=1;j++){
        m.sphere(s*.106+.043*j,.039,.391-.014*j*j,.03,.038,.058,slate,stone,12,6);
        m.sphere(s*.21+.037*j,.033,.21-.014*j*j,.025,.032,.043,slate,stone,11,6);
      }
    }
    const tail=spline([[0,.141,-.32],[-.021,.125,-.517],[-.228,.066,-.546],[-.382,.037,-.337],[-.384,.033,.01],[-.351,.029,.213],[-.263,.026,.321],[-.217,.022,.278]],6);
    m.tube(tail,tail.map((_,i)=>.043-.023*i/tail.length),onyx,stone,12);
    m.sphere(...tail.at(-1),.021,.021,.021,onyx,stone,10,5);
    m.place(0,.873,.164,0,()=>m.rotate(.297,0,0,()=>{
      m.cylinder(0,0,0,.149,.14,.058,0x8d5329,M.gold,32);
      for(const s of sides)m.ring(0,s*.029,0,s===1?.14:.149,.0049,pale,M.gold,32,5);
      circle(24,a=>m.place(0,0,0,a,()=>m.place(0,0,.145,0,()=>m.rotate(0,0,PI/4,()=>{
        m.box(0,0,0,.026,.026,.011,silver,M.gold);
        m.sphere(0,0,.008,.014,.014,.012,0xdff8ff,M.glass,6,4);
      }))));
      m.place(0,-.054,.161,0,()=>m.rotate(.095,0,.785,()=>{
        m.box(0,0,0,.061,.061,.018,gilt,M.gold);
        m.sphere(0,0,.013,.029,.029,.023,0x15868b,M.glass,8,4);
      }));
    }));
    m.place(0,1.018,.221,-.29,()=>{
      form(m,[
        [0,-.104,.065,.02,.027],[0,-.075,.059,.089,.115],
        [0,-.013,.025,.139,.153],[0,.045,.009,.151,.165],
        [0,.09,-.003,.132,.136],[0,.135,-.016,.091,.092],
        [0,.149,-.017,.003,.004]
      ],onyx,stone,32);
      m.sphere(0,-.065,.165,.071,.042,.071,onyx,stone,18,8);
      for(const s of sides){
        m.place(s*.105,.096,-.045,s*.46,()=>{
          form(m,[[0,-.038,0,.043,.025],[.015*s,.003,0,.054,.028],[.028*s,.05,-.006,.036,.019],[.036*s,.075,-.011,.024,.015],[.039*s,.088,-.012,.002,.002]],onyx,stone,16);
          m.tri([-.035,.008,.027],[.034,.006,.029],[.042*s,.068,.006],0x353552,stone);
        });
        m.sphere(s*.041,-.03,.176,.055,.043,.069,slate,stone,18,8);
        m.place(s*.072,.044,.151,.443*s,()=>m.rotate(0,0,.25*s,()=>{
          m.sphere(0,0,0,.042,.021,.014,shadow,stone,16,6);
          m.sphere(0,0,.009,.031,.013,.01,0xeac267,M.unlit,14,6);
          m.sphere(-s*.004,0,.018,.004,.012,.003,0x06050b,stone,8,5);
          m.sphere(-.006,.005,.021,.002,.002,.001,cream,M.light,6,4);
          arc(m,[[-.045,.001,.003],[-.018,.021,.01],[.018,.023,.01],[.047,.007,-.002]],.0087,slate,stone,7);
        }));
        arc(m,[[s*.051,-.063,.226],[s*.071,-.058,.219],[s*.086,-.041,.208]],.0026,shadow,stone,6);
        for(let k=0;k<3;k++)m.sphere(s*(.044+.015*k),-.031+.006*k,.244-.005*k,.002,.003,.003,shadow,stone,6,4);
      }
      form(m,[[0,-.019,.198,.033,.038],[0,.017,.173,.044,.046],[0,.061,.125,.048,.049],[0,.101,.089,.017,.03]],slate,stone,16,2);
      m.tri([-.04,.003,.244],[0,-.028,.256],[.04,.003,.244],shadow,stone);
      m.tri([-.04,.003,.244],[.04,.003,.244],[0,.018,.216],0x262734,stone);
      m.rod([0,-.023,.249],[0,-.051,.239],.0023,shadow,stone);
    });
  }

  function mic(m){
    const chrome=M.gold;
    m.lathe(0,0,0,[[.161,0],[.169,.016],[.154,.032],[.083,.038],[.048,.056],[.031,.094],[.029,.157],[.017,.17]],ebony,M.lacquer,24);
    m.ring(0,.023,0,.161,.0037,gilt,chrome,28,5);
    m.cylinder(0,.783,0,.015,.012,1.248,silver,chrome,14);
    for(const h of [.163,.899,1.392])m.cylinder(0,h,0,.023,.023,.051,gilt,chrome,14);
    arc(m,[[-.104,1.55,0],[-.104,1.462,0],[-.077,1.416,0],[0,1.406,0],[.077,1.416,0],[.104,1.462,0],[.104,1.55,0]],.009,silver,chrome);
    m.rod([-.117,1.55,0],[.117,1.55,0],.014,gilt,chrome,14);
    m.place(0,1.55,0,0,()=>m.rotate(-.13,0,0,()=>{
      m.scale(1,1,.69,()=>{
        m.lathe(0,0,0,[[0,-.106],[.046,-.102],[.069,-.084],[.075,-.064],[.075,.064],[.069,.084],[.046,.102],[0,.106]],0x1b1920,M.matte,24);
        for(let i=-6;i<=6;i++)m.ring(0,i*.014,0,Math.abs(i)===6?.07:.076,.0048,silver,chrome,20,5);
        for(const s of sides)m.sphere(0,s*.091,0,.07,.019,.07,silver,chrome,20,7);
      });
      for(const s of sides)m.box(0,0,.053*s,.016,.179,.009,gilt,chrome);
    }));
    arc(m,[[0,1.458,-.028],[.069,1.379,-.04],[.015,1.307,-.021],[.004,1.022,-.019],[.017,.401,-.029],[.046,.091,-.051],[.116,.018,-.158],[.398,.006,-.286],[.485,.006,-.387]],.005,0x150d17,M.matte,6);
  }
  return {piano,sax,phone:telephone,roulette,rotor,telescope,panther,mic};
})();
if(typeof module!=='undefined')module.exports=Props;

