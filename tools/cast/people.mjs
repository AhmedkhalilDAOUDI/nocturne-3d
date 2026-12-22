// The ten characters. Lengths are decimetres in MakeHuman space, colours follow the illustrated cast.
import { around } from './hair.mjs';
const D=180/Math.PI;
const bow=[[.50,.31,.66,.34]];
const suit3={ // toigo_male_suit_3 and toigo_female_suit_2 share a layout
  shirt:[[.56,.19,.79,.41],[.67,.38,.91,.52]], tie:[[.835,.02,.95,.27]], hanky:[[.82,.43,.91,.485]]
};
const bowtie={shirt:[[.74,0,1,.22]],tie:[[.80,.23,.97,.44]],
  sleeves:[[.305,.165,.535,.47],[.495,.585,.725,.885]],
  trousers:[[.535,0,.725,.51],[.30,.465,.48,.975]],
  body:[[0,0,.52,.14],[0,.145,.31,.515],[0,.52,.31,.91]]};
const all=[[0,0,1,1]];

export const people={
  julian:{sex:'male',height:1.82,skin:0xc98d63,
    sculpt:{jaw:.015,chin:.05,cheekbone:.035,noseWidth:-.05,noseLen:.02,brow:.045,cheekHollow:.06,lip:.012,neck:.0,eyeTilt:3,faceWidth:-.04,eyeNarrow:.06},
    face:{shadow:'#5e2a1c',lip:'#8d4a3e',browColor:'#130c0d',brow:[7.462,7.500,7.455],browWidth:.052},
    eye:0x4a2a16,hair:{color:0x17131b,style:'slick'},
    clothes:'toigo_suit_with_dinner_jacket',texture:'SuitDinnerJacket.png',normal:'SuitDinnerJacket-norm.png',
    zones:[{rects:[[0,0,.67,.385],[.395,.68,.67,.985]],above:120,color:0xe3d3b2,mean:238},{rects:[[.17,.39,.235,.43]],color:0xf6efe0,mean:235},
      {rects:[[.39,.39,.67,.68]],above:110,color:0xe9e4d8,mean:240},{rects:all,below:75,color:0x17161f,mean:38}],
    extras:['shoes','carnation']},
  vivian:{sex:'female',height:1.72,skin:0xe0a981,
    sculpt:{jaw:-.03,chin:-.01,cheekbone:.04,noseWidth:-.05,noseLen:-.02,lip:.03,eye:.09,eyeTilt:5,cheekHollow:.03},
    face:{woman:true,shadow:'#6d2f27',lip:'#a80f22',lipFull:1,browColor:'#1a0f12',brow:[7.462,7.512,7.470],browWidth:.034,lidColor:'#4a2230',lidA:.6,blush:'#c2473f',beautyMark:.24},
    eye:0x3c2413,hair:{color:0x15101a,style:'waves'},gown:{base:'fluted',color:0xa30d20,straps:true,neck:.0,gloves:0x15121b,shoes:0x8a0d1c},
    extras:['longEarrings']},
  celeste:{sex:'female',height:1.71,skin:0x8a5031,
    sculpt:{jaw:.0,chin:.0,cheekbone:.05,noseWidth:.10,noseLen:-.03,lip:.055,eye:.08,eyeTilt:4,mouth:.05},
    face:{woman:true,shadow:'#32120d',lip:'#8f1420',lipFull:1.6,browColor:'#160b0b',brow:[7.445,7.500,7.440],lidColor:'#6b3a14',lidA:.7,blush:'#a5341f',blushA:.28},
    eye:0x33190c,hair:{color:0x2d1511,style:'bob'},gown:{base:'fluted',color:0xc98f3a,straps:true,neck:.1,gloves:0xe9dfd2,shoes:0xc9a35c},
    extras:['diamonds','dropEarrings']},
  reed:{sex:'male',height:1.86,skin:0xc58a65,
    sculpt:{jaw:.10,chin:.09,cheekbone:.03,noseWidth:.05,noseLen:.05,nose:.05,brow:.07,cheekHollow:.03,lip:-.02,neck:.10,eyeNarrow:.12,faceLen:.03},
    face:{shadow:'#50261b',lip:'#7d463c',browColor:'#17100f',brow:[7.410,7.465,7.455],browWidth:.062,stubble:'#2e2830'},
    eye:0x54687a,hair:{color:0x15131a,style:'under'},hat:{color:0x1d2645,band:0x0d1020},
    clothes:'toigo_male_suit_3',texture:'NewSuit3.png',normal:'NewSuit3-norm.png',
    zones:[{rects:suit3.shirt,above:110,color:0xf2eee6,mean:215},{rects:suit3.tie,color:0x9c1524,mean:75,contrast:.5},
      {rects:all,color:0x1b2340,mean:35,contrast:.5,stripe:{count:118,color:0x59648c}}],
    extras:['shoes','hanky','chain']},
  nell:{sex:'female',height:1.68,skin:0xf0c3a2,
    sculpt:{jaw:.02,chin:-.03,cheekbone:.02,noseWidth:-.02,noseLen:-.06,noseUp:.05,lip:.02,eye:.11,eyeTilt:1,faceWidth:.03},
    face:{woman:true,shadow:'#8a4434',lip:'#b5202b',lipFull:.6,browColor:'#6d2c16',brow:[7.440,7.515,7.465],lidColor:'#315244',lidA:.45,blush:'#d8604f',blushA:.42,freckles:true},
    eye:0x3d7a52,hair:{color:0x9a3512,style:'curls'},gown:{base:'camisole',full:true,color:0x0c6440,neck:0,gloves:0x15131b,shoes:0x0b3c2a},
    extras:['pearls','studs']},
  oscar:{sex:'male',height:1.76,skin:0xdba487,
    sculpt:{jaw:-.04,chin:.02,cheekbone:.03,noseWidth:.08,noseLen:.09,nose:.06,brow:.05,cheekHollow:.07,lip:-.03,age:1,eyeNarrow:.12,faceLen:.05,neck:-.05},
    face:{shadow:'#6e3527',lip:'#99594d',lipA:.3,browColor:'#d9d5ce',brow:[7.425,7.495,7.415],browWidth:.075,age:1},
    eye:0x56718a,hair:{color:0xcfcdd0,style:'silver'},
    clothes:'toigo_suit_with_jacket_and_bowtie',texture:'SuitBowtie-diff2.png',
    zones:[{rects:bowtie.shirt,color:0xf5f1e6,mean:190,contrast:.08},{rects:bowtie.tie,color:0x16151c,mean:70,contrast:.3},
      {rects:[[.84,.65,1,.76]],color:0xc69b45,mean:60},{rects:all,color:0x1a1922,mean:62,contrast:.7}],
    extras:['shoes','moustache','glasses','waistcoat','tails','hanky']},
  leo:{sex:'male',height:1.85,skin:0x7d482c,
    sculpt:{jaw:.03,chin:.03,cheekbone:.05,noseWidth:.15,noseLen:-.01,lip:.05,mouth:.05,brow:.02,cheekHollow:.03,neck:.03},
    face:{shadow:'#2c100b',lip:'#6d3029',lipFull:1,lipA:.5,browColor:'#120a0a',brow:[7.445,7.500,7.450],moustache:'#150c0c'},
    eye:0x2f1a0e,hair:{color:0x130f13,style:'under'},hat:{color:0x1b1a24,band:0x07070b,tilt:-.13},
    clothes:'toigo_male_suit_tie_and_jacket',texture:'Suit-tie-Jacket-diff.png',
    zones:[{rects:[[.745,0,1,.215]],color:0xf3eee4,mean:225,contrast:.4},{rects:[[.745,.215,1,.56]],color:0x15141c,mean:120,contrast:.25},
      {rects:all,color:0x6a1220,mean:49,contrast:.7}],
    extras:['shoes','hanky']},
  may:{sex:'female',height:1.63,skin:0xe9bb93,
    sculpt:{jaw:.01,chin:-.03,cheekbone:.045,noseWidth:.05,noseLen:-.05,nose:-.05,lip:.015,eyeTilt:6,eyeNarrow:.16,fold:1,brow:-.04,faceWidth:.035},
    face:{woman:true,shadow:'#80412f',lip:'#a5182a',lipFull:.3,browColor:'#17100f',brow:[7.445,7.490,7.460],lidColor:'#8c4a3a',lidA:.35,monolid:true,blush:'#cf5a4c',blushA:.3},
    eye:0x2a170d,hair:{color:0x100e16,style:'fringe'},gown:{base:'fluted',color:0xc3c4d2,spark:true,straps:true,wide:true,neck:-.05,shoes:0xb6b6c4},
    extras:['dropEarrings']},
  otto:{sex:'male',height:1.79,skin:0xb87950,
    sculpt:{jaw:.06,chin:.05,cheekbone:.04,noseWidth:.03,noseLen:.04,nose:.03,brow:.04,cheekHollow:.05,lip:.0,age:.4,neck:.05},
    face:{shadow:'#4d2317',lip:'#844437',browColor:'#4b4347',brow:[7.435,7.505,7.435],age:.5,moustache:'#6c6469'},
    eye:0x3f2917,hair:{color:0xbdbbc2,style:'slick'},
    clothes:'toigo_suit_with_jacket_and_bowtie',texture:'SuitBowtie-diff2.png',
    zones:[{rects:bowtie.shirt,color:0xf5f1e6,mean:190,contrast:.08},{rects:bowtie.tie,color:0x14131a,mean:70,contrast:.3},
      {rects:bowtie.sleeves,color:0xe9e3d8,mean:62,contrast:.35},{rects:all,color:0x211d26,mean:62,contrast:.7}],
    extras:['shoes','apron']},
  vera:{sex:'female',height:1.74,skin:0xf0cdb4,
    sculpt:{jaw:.03,chin:.03,cheekbone:.075,noseWidth:-.08,noseLen:.03,lip:.0,eye:.03,eyeTilt:7,eyeNarrow:.08,cheekHollow:.08,faceLen:.03},
    face:{woman:true,shadow:'#7c4038',lip:'#8c0f1f',lipFull:.2,browColor:'#5a4a46',brow:[7.455,7.525,7.470],browWidth:.018,lidColor:'#34303f',lidA:.62,blush:'#c46a5e',blushA:.28},
    eye:0x6a8c9a,hair:{color:0xdedce2,style:'crop'},
    clothes:'toigo_female_suit_2',texture:'Fsuit2.png',normal:'Fsuit2-norm.png',
    zones:[{rects:suit3.shirt,above:150,color:0xf4eadb,mean:225,contrast:.6},{rects:suit3.tie,color:0xf4eadb,mean:200,contrast:.1},{rects:suit3.hanky,color:0xf4eadb,mean:200,contrast:.1},
      {rects:all,color:0x17161e,mean:125,contrast:.8}],
    extras:['shoes','jabot','studs']}
};

const short=stops=>around(stops);
const line=short([[0,.50],[22,.54],[42,.42],[58,.24],[68,-.02],[76,-.02],[84,.10],[104,.10],[122,-.32],[150,-.62],[180,-.68]]);
const womanLine=short([[0,.48],[25,.46],[42,.30],[58,.08],[80,.10],[110,-.1],[180,-.6]]);
const top=(az,s)=>Math.sin(Math.min(1,s*1.2)*Math.PI*.5);
export const styles={
  slick:{tilt:.62,line,edge:10,columns:156,rows:56,wave:{amp:.021,freq:15,phase:a=>Math.sin(a*2.2)*.9,power:.7},
    volume:(az,s,y)=>{const f=Math.abs(az)*D;return .035+.17*Math.max(0,Math.min(1,(y-.25)/.45))*(f<70?1:.72)*(.6+.4*top(az,s));}},
  silver:{tilt:.55,line:short([[0,.66],[20,.74],[38,.58],[54,.30],[66,0],[76,-.02],[84,.10],[104,.08],[122,-.36],[150,-.66],[180,-.72]]),edge:9,columns:156,rows:54,
    wave:{amp:.032,freq:12,phase:a=>Math.sin(a*3)*1.3,power:.8},
    volume:(az,s,y)=>.05+.15*Math.max(0,Math.min(1,(y-.3)/.4))+.16*Math.exp(-(((Math.abs(az)*D-96)/34)**2))*Math.max(0,1-Math.abs(y-.1)/.6)},
  under:{tilt:.5,line,edge:12,columns:120,rows:36,volume:(az,s,y)=>.03+.012*s},
  // Shoulder-length Hollywood waves, parted over one brow.
  waves:{tilt:.12,line:az=>womanLine(az)-.20*Math.exp(-(((az+.62)/.34)**2)),edge:9,columns:190,rows:44,hangRows:60,
    wave:{amp:.052,freq:7.4,phase:a=>a*.55+Math.sin(a*2)*.6,power:.85},
    volume:(az,s,y)=>.09+.17*Math.sin(Math.min(1,s)*Math.PI*.62)+.05*Math.sin(-az+.6)-.10*Math.exp(-(((az-.42)/.10)**2))*Math.min(1,s*3),
    hang:{from:.12,start:43,end:short([[0,-1.35],[60,-1.38],[100,-1.55],[180,-1.72]]),width:(az,t)=>{const d=Math.abs(az)*D;return (d<100?1.02:1.0-.0010*(d-100))+.10*Math.sin(t*2.6);},curl:.2,tuck:.22,wave:1.5}},
  bob:{tilt:.12,line:az=>womanLine(az)-.13*Math.exp(-(((az+.6)/.36)**2)),edge:9,columns:190,rows:44,hangRows:44,
    wave:{amp:.056,freq:9.4,phase:a=>Math.sin(a*2.2+.6)*1.1,power:.8},
    volume:(az,s,y)=>.10+.13*Math.sin(Math.min(1,s)*Math.PI*.6)+.03*Math.sin(az+1),
    hang:{from:.14,start:44,end:short([[0,-.76],[60,-.76],[110,-.82],[180,-.95]]),width:(az,t)=>1.02+.10*Math.sin(t*3)-.06*(Math.abs(az)/Math.PI),curl:.34,tuck:.34,wave:1.4}},
  curls:{tilt:.12,line:az=>womanLine(az)-.12*Math.exp(-(((az-.6)/.36)**2)),edge:9,columns:190,rows:44,hangRows:48,
    wave:{amp:.062,freq:9.8,phase:a=>Math.sin(a*4)*1.0+a*.9,power:.72},
    volume:(az,s,y)=>.13+.19*Math.sin(Math.min(1,s)*Math.PI*.62)+.05*Math.sin(-az+.8),
    hang:{from:.16,start:43,end:short([[0,-.86],[60,-.88],[110,-.98],[180,-1.08]]),width:(az,t)=>1.10+.14*Math.sin(t*3)-.05*(Math.abs(az)/Math.PI),curl:.36,tuck:.36,wave:1.8}},
  // May's lacquered bob with a straight fringe.
  fringe:{tilt:.06,line:short([[0,.255],[34,.25],[46,.20],[60,.12],[80,.10],[110,-.1],[180,-.6]]),edge:18,columns:190,rows:48,hangRows:44,
    wave:{amp:.006,freq:9},volume:(az,s,y)=>.09+.10*Math.sin(Math.min(1,s)*Math.PI*.6),
    hang:{from:.14,start:46,end:short([[0,-.60],[55,-.60],[100,-.66],[180,-.80]]),width:(az,t)=>.97+.16*Math.sin(t*2.9)-.05*(Math.abs(az)/Math.PI),curl:.3,tuck:.26,wave:3}},
  crop:{tilt:.14,line:az=>womanLine(az)-.12*Math.exp(-(((az-.6)/.36)**2)),edge:9,columns:190,rows:48,hangRows:36,
    wave:{amp:.05,freq:10.5,phase:a=>Math.sin(a*1.8)*1.5,power:.75},
    volume:(az,s,y)=>.07+.10*Math.sin(Math.min(1,s)*Math.PI*.6),
    hang:{from:.12,start:47,end:short([[0,-.42],[60,-.42],[110,-.55],[180,-.78]]),width:(az,t)=>.93+.04*Math.sin(t*3)-.05*(Math.abs(az)/Math.PI),curl:.4,tuck:.24,wave:1.2}}
};
