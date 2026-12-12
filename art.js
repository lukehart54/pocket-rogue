(function(){
'use strict';
const {R,W,H,pockets,trace}=Pool, tau=Math.PI*2, P=60;
const colors=['#fff9df','#ffbf0a','#2365ed','#f83730','#9c48e6','#ff7119','#12bf85','#91353d','#191823','#e62749','#ff9828','#a46ffc'];
for(const [id,t] of Object.entries(Bag.types))colors[id]=t[3];
const canvas=document.getElementById('game'), ctx=canvas.getContext('2d');
const art=document.createElement('canvas');
canvas.width=art.width=2240; canvas.height=art.height=1240;
let c=art.getContext('2d');
const rect=(x,y,w,h,r=0)=>{c.beginPath();c.roundRect(x,y,w,h,r);};
const circle=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,tau);};
const path=(...pts)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));};
function fill(color){c.fillStyle=color;c.fill();}
function stroke(color,width=1){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
function gradient(g,colors){
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g;
}
const linear=(x,y,u,v,...s)=>gradient(c.createLinearGradient(x,y,u,v),s);
const radial=(x,y,r,...s)=>gradient(c.createRadialGradient(x,y,0,x,y,r),s);
const brass=()=>linear(-45,-55,40,50,'#734016','#f7cb78','#bd7f38','#75471f','#f9d188','#87501f');
function grain(wood=false){
  const tile=document.createElement('canvas');tile.width=600;tile.height=600;
  const k=tile.getContext('2d'),pixels=k.createImageData(600,600);
  let seed=42;
  const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
  const vals=Array.from({length:600},()=>rnd());
  for(let i=0;i<600*600;i++){
    const x=i%600,y=Math.floor(i/600);
    let n=rnd()-.5;
    if(wood){
      const z=y+Math.sin(x*.021)*1.2+3*Math.sin(x*.01047+y*.09);
      n=n*.4+vals[(Math.floor(z)+600)%600]-.5;
    }
    const l=n>0?255:0;
    pixels.data.set([l,l,l,Math.abs(n)*(wood?78:47)],i*4);
  }
  k.putImageData(pixels,0,0);
  const pat=c.createPattern(tile,'repeat');pat.setTransform(new DOMMatrix().scale(.5));return pat;
}
function table(){
  c.scale(2,2);c.translate(P,P);
  const felt=grain(), wood=grain(true);
  rect(-56,-53,1112,612,57);fill('#100909');
  rect(-56,-56,1112,612,57);fill(linear(0,-56,0,555,'#c4874e','#4b2916','#201612','#482113','#2e1109'));stroke('#0c0907',2);
  rect(-53,-53,1106,606,54);fill('#37180f');stroke('#edac60',1.2);
  c.save();rect(-54,-54,1108,608,55);c.clip();
  for(let i=0;i<4;i++){
    c.save();
    c.translate(500,250);c.rotate(i*Math.PI/2);
    const l=i%2?250:500, y=i%2?-500:-250;
    c.translate(0,y);
    c.beginPath();c.moveTo(-l-49,-50);c.lineTo(l+49,-50);c.lineTo(l+1,-1);c.lineTo(-l-1,-1);c.closePath();
    fill(linear(0,-50,0,-15,'#482113','#9e512b','#65301c','#77391f','#572718','#301812'));fill(wood);
    path([-l,-45],[l,-45]);stroke('#e5a05b99',1.5);
    path([-l,-27],[l,-27]);stroke('#200e08',2.5);stroke('#ca8843',.8);
    for(let j=1;j<l/62.5;j++) {
      if(l===500&&j===4)continue;
      const x=j*125-l;
      path([x-6,-36],[x,-39.5],[x+6,-36],[x,-32.5],[x-6,-36]);stroke('#321608',2);fill('#ffe2a7');
    }
    c.restore();
  }
  c.restore();
  rect(-20,-20,1040,540,26);fill('#071c16');
  rect(-10,-10,1020,520,15);
  fill(radial(488,218,606,'#16805c','#0d7655','#09654b','#07543c','#073325'));
  fill(felt);
  // Soft cushion shadows
  for(const [x,y,u,v] of [[0,0,0,25],[0,H,0,H-25],[0,0,25,0],[W,0,W-25,0]]) {
    fill(linear(x,y,u,v,'#001911a6','#00191133','#00191100'));
  }
  c.save();c.globalAlpha=.21;
  path([235,0],[235,500]);stroke('#c8efd0',1.4);
  c.beginPath();c.arc(235,250,92,Math.PI/2,-Math.PI/2);stroke('#c8efd0',1.4);
  for(const x of [235,765]){circle(x,250,3.8);fill('#f5eecf');}
  c.restore();
  // Stamped winged eight on the cloth
  c.save();c.translate(500,250);c.globalAlpha=.16;
  const ink='#023729';
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    for(let j=0;j<4;j++){
      let x=46-j*2,y=-21+j*12;
      path([x,y],[116-14*j,y-12],[105-14*j,y-2],[x,y+8]);fill(ink);
    }
    c.restore();
  }
  circle(0,0,41);stroke(ink,3);circle(0,0,35);stroke(ink,6);
  c.font='bold 57px Georgia';c.textAlign='center';c.fillStyle=ink;c.fillText('8',0,19);
  for(let j=-1;j<=1;j++) for(const side of [-1,1]) {
    c.save();c.translate(27*j,side*(57-6*Math.abs(j)));c.scale(j?.6:1,j?.6:1);
    path([0,-9],[3,-3],[9,0],[3,3],[0,9],[-3,3],[-9,0],[-3,-3]);fill(ink);c.restore();
  }
  c.restore();
  function rail(x,y,angle,size,a,b){
    c.save();c.translate(x,y);c.rotate(angle);
    path([a,0],[a-15,-21],[size-b+15,-21],[size-b,0],[a,0]);
    fill(linear(0,-21,0,0,'#0c412e','#13714a','#239365','#1b8a5b','#0b452f'));stroke('#052e21',1.5);
    fill(felt);path([a,-2],[size-b,-2]);stroke('#45b581',1.2);
    path([a-13,-20],[size-b+13,-20]);stroke('#020f0d',3);
    path([a-15,-19],[a,-1]);stroke('#0a3025',4);path([size-b+15,-19],[size-b,-1]);stroke('#0a3025',4);
    c.restore();
  }
  rail(0,0,0,500,45,34);rail(500,0,0,500,34,45);
  rail(1000,500,Math.PI,500,45,34);rail(500,500,Math.PI,500,34,45);
  rail(0,500,-Math.PI/2,500,45,45);rail(1000,0,Math.PI/2,500,45,45);
  for(const [x,y] of pockets){
    c.save();c.translate(x,y);c.scale(x===1000?-1:1,y?-1:1);
    const mid=x===500;
    if(mid)rect(-43,-56,86,38,6);
    else{
      c.beginPath();c.moveTo(-56,54);c.lineTo(-56,1);c.arcTo(-56,-56,1,-56,57);
      c.lineTo(54,-56);c.lineTo(54,-21);c.lineTo(21,-21);c.lineTo(-21,21);c.lineTo(-21,54);c.closePath();
    }
    fill(brass());stroke('#3b2513',2);
    c.save();c.clip();fill(felt);
    if(mid)rect(-40,-53,80,34,4);
    else{c.beginPath();c.moveTo(-52,54);c.arcTo(-52,-52,54,-52,53);c.lineTo(54,-52);}
    stroke('#ffda8d',1.8);c.restore();
    for(const [u,v] of mid?[[-35,-45],[35,-45]]:[[44,-39],[-39,44]]) {
      circle(u,v,3.5);fill('#46260f');circle(u,v-1,2.7);fill('#d79e55');path([u-1,v+1],[u+1,v-3]);stroke('#512e11',1);
    }
    const u=mid?0:-4,v=mid?-7:-4,r=mid?30:34;
    circle(u,v,r+5);fill(linear(0,-36,10,33,'#29180d','#684323','#181818','#060a09'));stroke('#100e0b',1.5);
    circle(u,v,r+1);fill(radial(u,v,r+1,'#010102','#010102','#060607','#15110f','#000'));
    c.beginPath();c.arc(u,v,r+1,.15,Math.PI-.15);stroke('#b88b5277',1.8);
    c.restore();
  }
}
table();
const sprites={};
const marks={
  gold:['#ffd66e','$'],ruby:['#ff7785','♦'],echo:['#c19bff','×2'],pearl:['#99ffee','+1'],
  draw:['#ff9051','↶'],safe:['#77eaff','✦'],stop:['#5876dc','■']
};
function mark(id,k){
  const [color,glyph]=marks[k];
  circle(0,0,R+2.5);stroke(color,2.2);
  if(id){
    c.translate(15,-15);circle(0,0,10.6);fill('#141816');stroke(color,1.8);
  }
  c.font='bold '+(id?13:19)+'px Arial';c.textAlign='center';
  c.fillStyle=id?color:'#282034';c.fillText(glyph,0,id?4:6);
}
function paintBall(id){
  const sprite=document.createElement('canvas');sprite.width=sprite.height=160;
  const old=c;c=sprite.getContext('2d');c.translate(80,80);c.scale(4,4);
  circle(0,0,R);fill(colors[id]);
  fill(radial(-6,-8,30,'#ffffff50','#ffffff05','#00000007','#0703036b','#020402d6'));
  stroke('#190b0555',.65);
  c.beginPath();c.arc(0,0,16.7,.3,2.4);stroke('#ffefcf44',.7);
  c.save();c.rotate((id%3-1)*.21);
  if(id===12){
    // Reflected sides, bright rim and triangular facets give glass a cut surface.
    circle(0,0,R-.4);fill(radial(4,5,24,'#1d7c80','#075564','#80ebfb','#e1ffff'));stroke('#caffff',1.2);
    path([-13,-4],[-7,-11],[7,-11],[13,-4],[0,12],[-13,-4]);stroke('#e9ffff',1.35);
    path([-13,-4],[13,-4],[0,12],[5,-4],[0,-11],[-5,-4],[0,12]);fill('#bffaff77');stroke('#ceffff',1);
    path([-7,-11],[0,-11],[-5,-4]);fill('white');
    c.beginPath();c.arc(0,0,15,.2,1.9);stroke('#cbffff',1.6);
  }else if(id>=13){
    const ink=colors[id];
    circle(0,0,13.3);fill(radial(-3,-6,22,'#32303c','#101319','#0a070a'));stroke('#ffedbf',.86);
    c.font='bold 19px "Segoe UI Symbol",Arial';c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
    c.fillText(id===26?"✖":Bag.types[id][4],0,.4,20);
    c.beginPath();c.arc(0,0,15.7,.53,2.3);stroke('#ffffff6b',1.2);
  }else if(id>=9){
    circle(0,0,15.3);fill('#1c1018');stroke('#ffe2b686',.8);
    const ink=['#ff7187','#ffc46e','#d5b5ff'][id-9];
    if(id===9){
      circle(0,-1.7,10);fill(ink);rect(-6,3,12,7,1.3);fill(ink);
      for(const sign of [-1,1]){
        circle(4*sign,-1,3);fill('#35131d');
        rect(2*sign-1,7,1.8,4);fill('#35131d');
      }
      path([0,1],[-1.6,4],[1.6,4]);fill('#35131d');
    }else if(id===10){
      path([-8,-9],[8,-9],[-8,9],[8,9],[-8,-9]);stroke(ink,2.7);
      path([-6,-7],[6,-7],[0,-1]);fill(ink);
    }else{
      rect(-8,-1,16,11,2);fill(ink);rect(-5,-10,10,14,5);stroke(ink,3);
      circle(0,3,2);fill('#2b1933');rect(-1,3,2,5);fill('#2b1933');
    }
  }else if(id){
    circle(0,.3,9.3);fill('#fff7df');c.fillStyle='#121119';c.font='900 14.8px Arial';c.textAlign='center';c.fillText(id,0,5.5);
  }
  c.restore();
  c.beginPath();c.ellipse(-6,-11,5.6,2.6,-.45,0,tau);fill('#ffffffaa');
  circle(1,-13,1.5);fill('#ffffff9c');
  c=old;return sprite;
}
colors[26]='#ff4869';
for(let id=0;id<colors.length;id++)sprites[id]=paintBall(id);
const iconCache={};
function icon(id,k){
  const key=id+':'+(k||'');
  if(iconCache[key])return iconCache[key];
  const out=document.createElement('canvas');out.width=out.height=120;
  const old=c;c=out.getContext('2d');c.translate(60,60);c.scale(k?id?2.26:2.6:3,k?id?2.26:2.6:3);
  c.drawImage(sprites[Math.min(id,26)],-20,-20,40,40);
  if(k)mark(id,k);
  c=old;
  return iconCache[key]=out.toDataURL();
}
function cue(x,y,angle,power,gear){
  c.save();c.translate(x,y);c.rotate(angle+Math.PI);c.translate(R+9+power*112,0);
  c.shadowBlur=12;c.shadowColor='#00150c';c.shadowOffsetY=9;
  path([0,-4.5],[525,-10],[525,10],[0,4.5],[0,-4.5]);fill('#36180a');stroke('#241206',1);
  c.shadowColor='transparent';c.clip();
  const band=(a,b,...cols)=>{c.fillStyle=linear(0,-5-a*.01,0,5+a*.01,...cols);c.fillRect(a,-12,b,24);};
  const gold=['#72461a','#ffdd7a','#fff5c1','#c98928','#633a19'];
  band(0,5,'#123148',gear.tip?'#fb7944':'#79c8e8','#324c55');
  band(5,18,'#847358','#fffdf2','#ece6cd','#b59e7b','#51462b');
  band(23,310,'#884c22','#ffd48a','#fff0bd','#daa25b','#7a3919');
  for(let x of [23,29,174,179,254,261,307,316,476])band(x,3,...gold);
  band(184,68,'#100c0b',gear.shaft?'#378b77':'#633021','#201213','#090809');
  path([113,0],[221,-5],[236,0],[221,5]);fill('#472018');stroke('#e3ae5b',1);
  path([157,0],[221,-2.8],[228,0],[221,2.8]);fill('#f4d38d');
  band(266,40,'#441802','#bf5f2b','#4c180b');
  band(320,154,'#07080b',gear.grip?'#905130':'#39302a','#0a090b');
  for(let x=324;x<473;x+=5){path([x,-10],[x+4,10]);stroke('#e8b98036');}
  const paints={wide:'#60cfff',bank:'#f5ae36',spark:'#ff6136',rocket:'#de4429',twin:'#a676f7',open:'#32baa9',streak:'#c95557',combo:'#4198cb',base:'#fbbd5f'};
  if(gear.tip){
    band(0,20,'#1b1814',paints[gear.tip],'#fffadc',paints[gear.tip],'#281611');
    band(20,4,...gold);
  }
  if(gear.shaft){
    band(183,121,'#231814',paints[gear.shaft],'#ffeabc',paints[gear.shaft],'#21100d');
    for(let x=189;x<302;x+=22){
      path([x,0],[x+9,-5],[x+18,0],[x+9,5]);fill('#181716');stroke('#ffe09a',.8);
    }
  }
  if(gear.grip){
    band(320,154,'#0a1114',paints[gear.grip],'#261419');
    for(let x=320;x<474;x+=10){
      path([x,-10],[x+9,10]);stroke('#070f1499',4);
      path([x+4,-10],[x-5,10]);stroke('#fff1ba66',1.4);
    }
  }
  band(482,40,'#291411','#b46737','#391608');band(515,4,...gold);
  c.restore();
}
function equipment(gear,slot='cue'){
  if(slot==='core')return icon(0,gear.core);
  const key=slot+'-'+[gear.tip,gear.shaft,gear.grip].join('/');
  if(iconCache[key])return iconCache[key];
  const out=document.createElement('canvas'),whole=slot==='cue';
  out.width=whole?1640:240;out.height=whole?108:240;
  const old=c;c=out.getContext('2d');
  c.translate(out.width/2,out.height/2);c.rotate(whole?0:-.66);
  const zoom=whole?3:slot==='tip'?6:3.8;
  c.scale(zoom,zoom);
  cue(-({cue:262,tip:14,shaft:225,grip:395}[slot])-R-9,0,Math.PI,0,gear);
  c=old;return iconCache[key]=out.toDataURL();
}
function cover(){
  const old=c;c=document.getElementById('cover').getContext('2d');c.save();
  c.drawImage(art,0,0);c.scale(2,2);c.translate(P,P);
  c.save();rect(0,0,W,H);c.clip();
  c.beginPath();c.rect(0,0,W,H);
  for(const [x,y] of pockets){const r=x===500?28:34;c.moveTo(x+r,y);c.arc(x,y,r,0,tau)}
  c.clip('evenodd');
  rect(0,0,W,H);fill(radial(500,224,570,'#00130fd9','#00281ee6','#05392e9c','#012e2370','#001e188f'));
  c.restore();
  // Brass corner flourishes and a hand of oversize balls on the felt.
  for(const x of [0,W])for(const y of [0,H]){
    c.save();c.translate(x,y);c.scale(x?-1:1,y?-1:1);
    path([27,193],[27,71],[71,27],[325,27]);stroke('#f7cb7755',1.4);
    path([34,141],[34,76],[76,34],[241,34]);stroke('#ffdb8e52',.7);
    c.restore();
  }
  function put(id,x,y,size,rotation){
    c.save();c.translate(x,y);c.rotate(rotation);
    c.shadowColor='#000a';c.shadowOffsetY=size*.22;c.shadowBlur=size*.33;
    c.drawImage(sprites[id],-size/2,-size/2,size,size);c.restore();
  }
  c.save();c.translate(110,305);c.scale(2.6,2.6);cue(0,0,-.72,0,{tip:'bank'});c.restore();
  put(0,110,305,88,-.21);
  put(12,200,393,67,.15);
  put(2,160,116,67,-.15);
  put(5,895,97,62,.32);
  put(1,756,298,89,.32);
  put(3,903,219,92,.29);
  put(8,860,308,113,-.23);
  put(14,821,401,87,-.28);
  put(4,943,382,85,-.15);
  c.restore();c=old;
}

function drawGuide(balls,angle,enhanced,sights){
  if(sights.includes('shark')){
    for(const b of balls.slice(1)){
      if(b.out||!Bag.scoring(b.id))continue;
      if(pockets.some(p=>{
        const a=Math.atan2(p[1]-b.y,p[0]-b.x),x=Math.cos(a),y=Math.sin(a);
        const q=balls[0],u=b.x-q.x-2*R*x,v=b.y-q.y-2*R*y,d=Math.hypot(u,v);
        return u*x+v*y>0&&trace(balls,q,u/d,v/d).target===b&&trace(balls,b,x,y).pocket===p;
      })){circle(b.x,b.y,26);stroke('#a2ffb8',3)}
    }
  }
  const a=balls[0],dx=Math.cos(angle),dy=Math.sin(angle),t=trace(balls,a,dx,dy);
  const limit=Math.min(t.dist,enhanced?1100:sights.includes("eagle")?605:215);
  c.save();c.lineCap='round';
  if(limit>24){
    path([a.x+dx*24,a.y+dy*24],[a.x+dx*limit,a.y+dy*limit]);
    c.setLineDash([7,8]);stroke('#fffbdcce',2.5);c.setLineDash([]);
  }
  if(sights.includes('shadow')&&t.target){circle(t.x,t.y,R);stroke('#ffffffca',2.5)}
  if(enhanced&&t.target){
    circle(t.x,t.y,R);stroke('#ffffffba',1.8);
    const b=t.target,ang=Math.atan2(b.y-t.y,b.x-t.x);
    path([b.x,b.y],[b.x+Math.cos(ang)*102,b.y+Math.sin(ang)*102]);
    c.setLineDash([6,6]);stroke(Bag.hazard(b.id)?'#ff8095':'#ffe298',2.6);
  }
  c.restore();
}
function drawForecast(forecast){
  c.save();c.lineCap='round';c.lineJoin='round';
  for(const line of forecast.paths){
    const color=Bag.hazard(line.id)||line.kind==='shatter'||(!line.id&&line.kind==='sink')?'#ff7186':
      line.rail?'#75eaff':line.id?'#ffe298':'#e3fff8';
    path(...line.points);stroke(color+'38',8);stroke(color,2.5);
    const [x,y]=line.points[1];
    if(line.kind==='sink'){circle(x,y,34);stroke(color,2.8)}
    else if(line.kind==='rail'||line.kind==='stop'){circle(x,y,4);fill(color)}
  }
  if(forecast.landing){
    const {x,y,scratch}=forecast.landing;
    circle(x,y,R);fill(scratch?'#f9344677':'#ffffff42');stroke(scratch?'#ff7888':'white',2.1);
    if(scratch){
      path([x-8,y-8],[x+8,y+8]);stroke('#fff',3);
      path([x-8,y+8],[x+8,y-8]);stroke('#fff',3);
    }else{circle(x,y,4);fill('#fff')}
  }
  c.restore();
}
function starPocket(index){
  const [x,y]=pockets[index];
  c.save();c.translate(x,y);c.shadowColor='#ffb82e';c.shadowBlur=19;
  circle(0,0,29);stroke('#ffcf62',2.4);
  const points=Array.from({length:10},(_,i)=>{
    const a=i*tau/10,r=i%2?7:17;return [Math.sin(a)*r,-Math.cos(a)*r];
  });
  path(...points);fill('#ffde81');c.restore();
}
function mini(route,conceal=true,selected=[]){
  const out=document.createElement('canvas');out.width=784;out.height=434;
  const old=c;c=out.getContext('2d');c.drawImage(art,0,0,out.width,out.height);
  c.scale(.7,.7);c.translate(P,P);starPocket(route.star);
  for(const b of route.balls){
    if(b.out)continue;
    if(conceal&&Bag.scoring(b.id)){
      circle(b.x,b.y,20);fill('#092920');stroke('#96dec1',3);
      c.font='bold 26px Arial';c.fillStyle='#c8ffdb';c.textAlign='center';c.fillText('?',b.x,b.y+9);
    }else{
      if(selected.includes(b.id)){circle(b.x,b.y,31);stroke('#ffd269',6)}
      c.save();c.translate(b.x,b.y);c.scale(1.15,1.15);
      c.drawImage(sprites[Math.min(b.id,26)],-20,-20,40,40);
      const upgrade=b.id?route.mods?.[b.id]:route.gear?.core;
      if(upgrade)mark(b.id,upgrade);
      c.restore();
    }
  }
  c=old;return out.toDataURL();
}
function draw(state,aim,charge,fx,now,forecast,strokeFx){
  c=ctx;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,2240,1240);c.drawImage(art,0,0);
  c.scale(2,2);c.translate(P,P);
  const {balls,gear,mods}=state;
  starPocket(state.star);
  if(state.wild?.includes('doubleStar'))starPocket(5-state.star);
  if(state.called){
    const [x,y]=pockets[state.called.pocket];circle(x,y,35);stroke('#89fee1',4);
    const b=balls.find(b=>b.id===state.called.id);
    if(b&&!b.out){circle(b.x,b.y,26);stroke('#89fee1',3)}
  }
  if(aim!==null&&!state.sights.includes('blind')){
    if(!forecast?.full)drawGuide(balls,aim,!forecast&&state.sights.includes('object'),state.sights);
    if(forecast)drawForecast(forecast);
  }
  if(strokeFx){
    const {x,y,angle,start,power}=strokeFx;
    const t=(now-start)/165;
    if(t<1){
      c.save();c.globalAlpha=1-t;
      cue(x,y,angle,power*Math.pow(1-t,8)-.13,gear);c.restore();
    }
  }
  for(const b of balls){
    if(b.out)continue;
    c.save();c.translate(b.x,b.y);
    if(Math.hypot(b.vx,b.vy)>340){
      const x=-b.vx*.065,y=-b.vy*.065;
      path([0,0],[x,y]);stroke(linear(0,0,x,y,colors[Math.min(b.id,26)]+'a0',colors[Math.min(b.id,26)]+'00'),26);
    }
    if(Bag.hazard(b.id)){
      circle(0,0,34);fill(radial(0,0,34,colors[Math.min(b.id,26)],colors[Math.min(b.id,26)]+'99',colors[Math.min(b.id,26)]+'00'));
      c.setLineDash([6,5]);circle(0,0,23);stroke('#ffe6c7cb',1.7);c.setLineDash([]);
    }
    if(Bag.linkValue(state,b.id)){
      circle(0,0,23);stroke('#9dffce',2.4);
      c.beginPath();c.arc(0,0,26,-2,-1.1);stroke('#fff9d3',2);
    }
    circle(1,5,R+8);fill(radial(1,5,R+8,'#00130ce6','#00130cc7','#00130c99','#00130c00'));
    const k=b.id?mods[b.id]:gear.core;
    c.save();
    if((b.vx||b.vy)&&b.id<=8)c.rotate(b.roll*.55);
    c.drawImage(sprites[Math.min(b.id,26)],-20,-20,40,40);
    c.restore();
    if(k)mark(b.id,k);
    c.restore();
  }
  if(aim!==null)cue(balls[0].x,balls[0].y,aim,charge,gear);
  for(const f of fx){
    if(f.hit){
      const t=(now-f.time)/215;
      if(t<1){c.save();c.globalAlpha=(1-t)*.65;circle(f.x,f.y,4+t*32);stroke('#fff4be',2.8*(1-t));c.restore()}
      continue;
    }
    const t=(now-f.time)/1150; if(t>=1)continue;
    c.save();c.globalAlpha=Math.min(1,(1-t)*3);
    if(f.shards){
      for(let i=0;i<26;i++){
        const a=i*2.4,r=t*(70+52*Math.sin(i*42)),x=f.x+r*Math.cos(a),y=f.y+r*Math.sin(a)+t*t*60;
        c.save();c.translate(x,y);c.rotate(a+t*9);c.scale(1-t,1-t);
        path([-4,-7],[5,-3],[1,10]);fill(i%2?'#d4ffff':'#6ddef3');c.restore();
      }
    }
    if(f.id!=null&&!f.shards&&t<.17){
      const s=(1-t/.17)*40;
      c.drawImage(sprites[Math.min(f.id,26)],f.x-s/2,f.y-s/2,s,s);
    }
    for(let i=0;i<14;i++){
      const r=Math.sin(i*74+3)*65+45, x=f.x+Math.cos(i*21)*r*t,y=f.y+Math.sin(i*21)*r*t+40*t*t;
      circle(x,y,3*(1-t));fill(i%2?'#fff4b3':f.color);
    }
    c.textAlign='center';c.font='bold 30px Trebuchet MS, Arial';c.lineWidth=6;c.strokeStyle='#091e18';c.lineJoin='round';c.fillStyle=f.color;
    let x=Pool.clamp(f.x,95,905),y=Pool.clamp(f.y,80,467)-t*47;
    c.strokeText(f.text,x,y);c.fillText(f.text,x,y);c.restore();
  }
}
window.Art={draw,icon,mini,equipment,cover,P};
})();



