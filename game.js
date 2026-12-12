(function(){
'use strict';
const $=id=>document.getElementById(id), canvas=$('game'),modal=$('modal');
const {tables,items,parts,hazards,charms}=Rules;
const icon=name=>'<svg class="ico" aria-hidden="true"><use href="#'+name+'"/></svg>';
const img=(id,k)=>'<img src="'+Art.icon(id,k)+'" alt="'+(hazards[Math.min(id,26)]?.[0]||Bag.name(id))+'">';
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const mult=n=>'×'+n.toFixed(1), money=n=>'$'+n;
const touch=matchMedia('(pointer: coarse)').matches;
const key='pocket-rogue-v1';
function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
function store(k,o){try{localStorage.setItem(k,JSON.stringify(o))}catch{}}
let s=read(key)||Rules.create(),angle=0,power=0,charging=null,started=0;
const profile=read(key+'-career')||Career.create(read(key+'-best')||0);
const atHome=()=>document.body.classList.contains('lobby');
// Keep existing runs playable, including saves made before hazards and routes.
if(!s.player&&s.level===0&&s.phase==='aim'&&s.shots===6&&s.balls?.length===8){
  s.balls.push(Pool.rack(0).at(-1));
}
s.charms??=[];s.visited??=[];s.star??=4;s.spin??=0;s.insured??=true;s.log??=[];
const legacy=s.balls&&!s.bag;
Bag.init(s);
if(legacy){
  if(s.level===0&&s.phase==='aim'&&s.shots===6&&!s.score)Bag.prepare(s);
  else{
    s.played=1;s.locks=[];s.redraws=0;s.lastBase=0;s.clean=0;
    s.route={...s.route,name:s.route?.name||tables[s.level][0],goal:s.route?.goal||[250,425,600,825,1100,1450][s.level]};
  }
}
let strokeFx=null,adjustment=null;
const hazardList=balls=>balls.filter(b=>Bag.hazard(b.id)&&!b.out);
const round=()=>s.level+1+s.lap*6;
const bounty=()=>Bag.bounties[s.bounty];
const shortEffect={13:'+$3',14:'Grows by 75',15:'Protect combo',16:'Star bonus',
  17:'+95 per rail',18:'+180 at ≤45%',19:'×2 with a pair',20:'×3 on last two',
  21:'Copies last base',22:'Double mass',23:'Returns once',24:'+140 with spin',25:'+40 per special'};
let shopTab='stock',selected=[],inspect=null;
Club.init(s);
if(s.phase==='shop'&&!s.packs){
  const {options,draft,offers}=s;
  Club.visit(s,Pool);
  s.options=options||s.options;s.draft=draft;s.event=null;s.bossPack=false;
  if(offers?.length)s.offers=offers;
}
let player='rookie',placement=null;
const dailyDate=()=>new Date().toISOString().slice(0,10);
const playerName=()=>Club.players[s.player]?.[0]||'House';
const bonus=()=>Rules.has(s,'star')?250:75;
const nameOf=()=>s.route?.name||tables[s.level][0];
const sealOpen=()=>s.balls.some(b=>b.id===8&&b.out);
function riskLabel(id){
  if(id===11&&sealOpen())return 'Unlocked • +250';
  if(Rules.has(s,'key'))return hazards[Math.min(id,26)][0]+' • Protected';
  return hazards[Math.min(id,26)][1];
}
function setSpin(value){
  if(s.phase!=='aim'||charging!==null)return;
  s.spin=value;spinUI();save();render();sound(420+value*100,.09,.05);
}
function spinUI(){
  for(const btn of $('spin').children){
    btn.setAttribute('aria-pressed',Number(btn.dataset.spin)===s.spin);
    btn.disabled=s.phase!=='aim'||charging!==null;
  }
}
for(const btn of $('spin').children)btn.onclick=()=>{setSpin(Number(btn.dataset.spin));btn.blur()};
let fx=[],shot=null,acc=0,lastFrame=0,frameId=0,toastTimer,resumeTimer;
let muted=!!read(key+'-mute'),audioCtx,lastHit=0;
function sound(freq,dur=.1,vol=.06,end=freq,delay=0,type='sine'){
  if(muted||!audioCtx)return;
  const a=audioCtx,osc=a.createOscillator(),gain=a.createGain(),t=a.currentTime+delay;
  osc.type=type;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+dur);
  gain.gain.setValueAtTime(vol,t);gain.gain.exponentialRampToValueAtTime(.0001,t+dur);
  osc.connect(gain);gain.connect(a.destination);osc.start(t);osc.stop(t+dur);
}
function unlock(){
  if(muted||!window.AudioContext)return;
  audioCtx??=new AudioContext();
  if(audioCtx.state==='suspended')audioCtx.resume();
}
document.addEventListener('pointerdown',unlock,true);
// Original four-bar lounge loop. Schedule one beat at a time so muting takes effect promptly.
let beat=0;
const progression=[[38,53,60,64,69],[43,53,59,64,69],[36,52,59,62,67],[41,52,57,60,67]];
setInterval(()=>{
  if(muted||profile.quiet||!audioCtx||audioCtx.state!=='running'||document.hidden||!(atHome()||s.phase==='shop'))return;
  const chord=progression[Math.floor(beat/4)%4],step=beat%4,hz=n=>440*2**((n-69)/12);
  const bass=hz(chord[0]+[0,12,7,10][step]);sound(bass,.64,.044,bass,0,'triangle');
  if(step===0||step===2)chord.slice(1).forEach((n,i)=>sound(hz(n),1.3,.014,hz(n),i*.018+(step ? .44 : .08)));
  if(beat%8===5||beat%8===6)sound(hz(chord[4]+(step===1?2:0)),.69,.019);
  beat++;
},825);
function chime(win=true){
  (win?[392,494,587,784]:[330,277,196]).forEach((n,i)=>sound(n,.45,.07,n,i*.11,'triangle'));
}
function audioButton(){
  $('audio').innerHTML=icon(muted?'mute':'sound');
  $('audio').setAttribute('aria-label',muted?'Turn sound on':'Mute sound');
  $('audio').title=$('audio').getAttribute('aria-label');
}
function toggleAudio(){muted=!muted;store(key+'-mute',muted);audioButton();unlock();sound(640);}
function hud(){
  if(!s.balls)return;
  const target=Rules.target(s),shots=Rules.maxShots(s);
  const name=tables[s.level][3]?tables[s.level][0]:nameOf();
  document.querySelector('.scoreboard').classList.toggle('bossTable',!!tables[s.level][3]);
  $('total').textContent=s.total.toLocaleString('en-US');
  $('cash').textContent=money(s.cash);
  $('level').textContent=s.lap?'Encore · '+round():'Table 0'+(s.level+1)+' / 06';
  $('title').textContent=name;
  $('title').classList.toggle('long',name.length>10);
  $('route').innerHTML=repeat(6,i=>'<i class="'+(i%3===2?'boss ':'')+(i===s.level?'here':i<s.level?'past':'')+'">'+(i%3===2?icon('skull'):'')+'</i>');
  const digits=String(s.score).padStart(4,'0'),old=$('score').textContent;
  if(old!==digits){
    $('score').innerHTML=[...digits].map((d,i)=>'<i class="'+(old&&old[i]!==d?'flip':'')+'">'+d+'</i>').join('');
    if(old&&s.score&&s.phase!=='roll'&&!atHome())for(let i=0;i<3;i++)sound(480+i*85,.055,.034,170,i*.064,'triangle');
  }
  $('score').classList.toggle('huge',digits.length>4);
  $('target').textContent=target.toLocaleString('en-US');
  $('progress').style.width=Math.min(100,100*s.score/target)+'%';
  $('left').textContent=s.shots;
  $('shots').innerHTML=repeat(Math.max(s.shots,shots),i=>'<i class="'+(i<s.shots?'':'used')+'"></i>');
  $('mult').textContent=(s.ice?'❄ ':'')+mult(s.combo);
  const draw=Bag.canEdit(s)&&s.redraws<3;
  $('bagBtn').disabled=s.phase!=='aim';
  $('bagBtn').innerHTML='<span class="tray">'+s.balls.slice(1,8).map(b=>'<i class="'+(b.out?'potted':Bag.linkValue(s,b.id)?'linked':'')+'">'+img(b.id,s.mods[b.id])+'</i>').join('')+'</span>'+
    '<span class="bagName">Ball bag <b>'+(draw?(s.redraws?'Redraw $'+Bag.cost(s):'Free redraw'):s.bag.length+' balls')+'</b></span>';
  $('tools').innerHTML='<span>'+icon('grid')+' Chalk '+(s.freeBlue||0)+(s.chalk.length?' + '+s.chalk.length:'')+'</span><small>'+(s.active.length?s.active.map(k=>Club.chalk[k][0]).join(' + '):s.sights.map(k=>Bag.sights[k][0]).join(' · ')||'Perception')+'</small>';
  $('callBtn').innerHTML=s.called?'Called +$'+s.called.prize:'Call shot';
  $('tools').disabled=$('callBtn').disabled=s.phase!=='aim'||!!s.trial;
  $('conditions').innerHTML='<span>★ +'+bonus()+' · '+(s.paid?'✓ ':s.trial?'One shot':bounty()?.[0]||'Rules')+(hazardList(s.balls).length?' · '+hazardList(s.balls).map(b=>hazards[Math.min(b.id,26)][0]).join(' / '):'')+'</span>';
  cueCase();
  spinUI();hint();
}
function hint(){
  const q=s.balls[0],t=Pool.trace(s.balls,q,Math.cos(angle),Math.sin(angle));
  const id=t.target?.id,hazard=Bag.hazard(id)?id:null;
  const glass=id===12&&s.phase==='aim';
  const safe=s.active.includes('red')?(s.gear.shaft==='rocket'?7:14):s.gear.shaft==='rocket'?33:45;
  $('powerBtn').style.setProperty('--safe',safe+'%');
  $('powerBtn').classList.toggle('glass',glass);
  if(phone())syncPhone();
  const html=s.sights.includes('blind')&&!placement?'Blind Faith · ×1.75 · Guides off':placement?(placement==='white'?'Tap open felt to place the cue ball':'Tap a ball to remove it')+(phone()?'':' · Esc cancels'):charging!==null?(glass?'Glass · Hard impact costs 1 shot':charging==='key'?'← → adjust · Release to shoot':adjustment?.locked?'Slide to adjust · Release to shoot':'Slide ↔ to fine-tune power'):
    s.phase==='roll'?'Shot in play…':hazard?img(hazard)+riskLabel(hazard):
    glass&&phone()?img(12)+'Glass · '+(dial>safe?'High power · Shatter risk':'Try '+Math.min(40,safe)+'% power')+' · 300 pts':
    glass?img(12)+'Glass · '+(touch?'Hold Power':'Hold')+' to '+(s.level||s.lap?safe:Math.min(40,safe))+'% · 300 pts':
    Bag.linkValue(s,id)?img(id)+'Straight · +'+Bag.linkValue(s,id)+' base':
    s.level===2&&!sealOpen()?icon('skull')+'Sink the 8 and beat the target':
    Bag.types[id]?img(id)+Bag.name(id)+' · '+(id===23&&s.revived?'Final life':shortEffect[id]):
    phone()?'Drag on felt to aim · Slide to fine-tune':
    touch?'Drag to aim · Hold Power and release':
    icon('mouse')+'Aim · Hold to charge · Release';
  if($('hint').dataset.last!==html){$('hint').innerHTML=html;$('hint').dataset.last=html}
}
function toast(text,time=1800){
  clearTimeout(toastTimer);$('toast').textContent=text;
  toastTimer=setTimeout(()=>$('toast').textContent='',time);
}
function aimDefault(){
  const [q,b]=s.balls;
  angle=s.sights.includes('object')&&!s.sights.includes('blind')?Pool.opening(s.balls):Math.atan2(b.y-q.y,b.x-q.x);
}
function newTable(route=null){
  if(phone())dial=40;
  placement=null;Club.prepare(s);s.fixedRack=false;s.first=false;
  const balls=route?.balls||Pool.rack(0);
  Rules.start(s,balls,route?{...route,balls:undefined}:null);
  Bag.prepare(s,Club.rng(s));
  s.retry=null;
  if(s.cover)s.retry=structuredClone({...s,cover:false});
  aimDefault();fx=[];strokeFx=null;toast('');save();hud();render();
  if(!profile.skipRack)openBag();
  else if(s.level||s.lap)toast(s.level===2?'Boss · Sink the 8 and score '+Rules.target(s):bounty()[1]+' · +$'+bounty()[2],3000);
}
function save(){
  if(s.phase==='roll'||!s.phase)return;
  if(!s.trial)Career.record(profile,s);
  if(s.daily&&s.balls&&!s.trial&&s.daily===dailyDate())profile.daily={date:s.daily,best:Math.max(profile.daily?.date===s.daily?profile.daily.best:0,s.total)};
  store(key,{...s,angle});store(key+'-career',profile);
}
function powerAt(t){
  return adjustment?.locked?adjustment.value:Pool.clamp((t-started)/1300,0,1);
}
function render(){if(!frameId)frameId=requestAnimationFrame(frame)}
function frame(t){
  frameId=0;
  if(modal.open||atHome()||!s.balls)return;
  if(charging!==null){
    power=powerAt(t);
    $('power').style.width=power*100+'%';
    $('amount').textContent=Math.round(power*100)+'%';
    $('powerBtn').classList.toggle('caution',power>(Number.parseFloat($('powerBtn').style.getPropertyValue('--safe'))/100));
  }
  if(s.phase==='roll'){
    acc+=Math.max(0,Math.min(.08,(t-lastFrame)/1000))*1.48;
    lastFrame=t;
    while(acc>=Pool.DT){
      acc-=Pool.DT;
      if(!Pool.step(s.balls,shot,onEvent)){resolveShot();break;}
    }
  }
  if(modal.open||!s.balls)return;
  fx=fx.filter(f=>t-f.time<(f.hit?215:1150));
  const forecast=charging!==null?Pool.preview(s,angle,power):
    phone()&&s.phase==='aim'&&!placement?Pool.preview(s,angle,dial/100):null;
  if(forecast?.broken||forecast?.scratch){
    $('hint').textContent=forecast.broken?'Glass will shatter!':'Scratch ahead!';
    $('hint').dataset.last='';
  }else if((charging!==null||phone())&&!$('hint').dataset.last)hint();
  Art.draw(s,s.phase==='aim'?angle:null,power,fx,t,forecast,strokeFx);
  if(loupePoint&&aimPointer!==null){magnify(loupePoint);loupePoint=null}
  if(fx.length||s.phase==='roll'||(charging!==null&&!adjustment?.locked&&power<1))render();
}
function onEvent(type,b,data){
  const t=performance.now();
  if(type==='shatter'){
    fx.push({x:b.x,y:b.y,time:t,color:'#96f5ff',text:'−1 shot',shards:true});
    for(let i=0;i<7;i++)sound(1250+i*390,.3,.046,525+i*350,i*.018,'triangle');
  }else if(type==='sink'){
    b.pocket=Pool.pockets.indexOf(data);
    if(!b.id)shot.scratch=true;else shot.pots.push(b);
    const amount=Rules.award(s,shot.pots,shot.scratch,shot.power).points;
    const text=!b.id?'Scratch':Bag.hazard(b.id)?hazards[Math.min(b.id,26)][0]:(b.pocket===s.star?'★ ':'')+(amount>=0?'+':'')+amount;
    fx.push({id:b.id,x:data[0],y:data[1],text,time:t,color:Bag.hazard(b.id)?'#ff839b':Bag.types[b.id]?.[3]||(b.id?'#ffdf7c':'#ff9269')});
    sound(190,.23,.22,45);sound(b.id?520+shot.pots.length*130:140,.27,.08,b.id?980:70,.07);
  }else if(t-lastHit>22){
    lastHit=t;
    const v=Math.min(.2,data/4000);
    if(type==='hit'){
      if(data>250)fx.push({hit:true,x:b.x-b.vx*.016,y:b.y-b.vy*.016,time:t});
      sound(810+Math.min(440,data*.35),.053,v,380,0,'triangle');sound(380,.07,v,180)
    }
    else sound(220,.09,v,75);
  }
}
function resolveShot(){
  if(s.trial){
    const win=!shot.scratch&&shot.pots.some(b=>b.id===8);
    s=s.trial;shot=null;fx=[];strokeFx=null;
    if(win){s.legend=true;s.notice='Hustler’s cue won · +100 per scoring ball.'}
    else{ s.cash=Math.floor(s.cash/2);s.notice='The Hustler wins half your cash.' }
    chime(win);save();shop();return;
  }
  const scratched=shot.scratch;
  if(shot.scratch)Pool.respot(s.balls);
  const combo=s.combo;
  const banks=shot.pots.some(b=>b.banks&&Bag.scoring(b.id));
  const phoenix=shot.pots.find(b=>b.id===23);
  if(phoenix&&!s.revived){
    s.revived=true;
    const i=s.balls.indexOf(phoenix);
    s.balls[i]=Pool.ball(23,0,0);Pool.respot(s.balls,s.balls[i]);
  }
  if(s.active.includes('green'))shot.scratch=false;
  const result=Rules.finish(s,shot.pots,shot.scratch,shot.power,shot.shattered);
  Club.finish(s,shot.scratch);
  if(s.phase==='lost'&&s.retry){
    s=s.retry;s.retry=null;s.cover=false;shot=null;fx=[];strokeFx=null;aimDefault();save();hud();render();
    show('Insurance redeemed','One more break','<p>Your original rack, shots and wallet have been restored. This uses your policy.</p>'+act('Try again','close'));return;
  }
  if(phoenix&&s.balls.some(b=>b.id===23&&!b.out))result.notes.push('Phoenix returns');
  if(s.phase==='shop')restock();
  const n=result.count;
  const tags=[...result.notes];
  if(banks)tags.unshift('Bank');
  if(n>1)tags.unshift(n+'-ball combo');
  if(scratched&&!shot.scratch)tags.push('Green chalk saved');
  if(shot.scratch)tags.push(s.gear.core==='safe'?'Ghost save':'Scratch');
  if(!tags.length&&!n)tags.push('Miss');
  const changes=[result.points?(result.points>0?'+':'')+result.points+' pts':'',
    result.extra>0?'+'+result.extra+' shot':'',result.cash?'+$'+result.cash:''].filter(Boolean);
  const summary=[...tags,...changes].join(' · ');
  s.log??=[];
  s.log.push({table:round(),name:nameOf(),summary,raw:result.raw,mult:combo*result.factor,points:result.points,ids:shot.pots.map(b=>b.id)});
  hud();save();toast(summary,2150);
  if(result.points>0){
    if(!profile.reduce&&!matchMedia('(prefers-reduced-motion: reduce)').matches)$('score').animate([{transform:'scale(1.19)',color:'#fffade'},{transform:'scale(1)'}],{duration:380});
    if(n>1)sound(880,.33,.1,1320);
  }
  if(s.phase!=='aim'){
    chime(s.phase!=='lost');resumeTimer=setTimeout(()=>{if(!modal.open)showPhase()},850);
  }
  shot=null;
}
function point(e){
  const r=canvas.getBoundingClientRect(),q=s.balls[0];
  const dx=(e.clientX-r.left)*1120/r.width-Art.P-q.x,dy=(e.clientY-r.top)*620/r.height-Art.P-q.y;
  if(Math.hypot(dx,dy)>6){
    const raw=Math.atan2(dy,dx);
    angle=e.shiftKey||s.sights.includes('blind')||!s.sights.includes('object')?raw:Pool.assist(s.balls,raw,e.pointerType==='touch'?10:5);
    hint();render();
  }
}
function begin(source,x){
  if(placement||charging!==null||modal.open||s.phase!=='aim')return;
  adjustment=x==null?null:{x,span:Math.min(275,canvas.getBoundingClientRect().width*.46)};
  charging=source;started=performance.now();toast('');spinUI();hint();render();
}
function resetPower(){
  $('powerBtn').classList.remove('caution');
  charging=null;adjustment=null;power=0;$('amount').textContent='Power';$('power').style.width='0%';spinUI();hint();render();
}
function fire(source){
  if(charging!==source||s.phase!=='aim'||modal.open)return;
  // Fire at the last displayed power, so release cannot outrun a rendered prediction.
  const strength=power;
  strokeFx={x:s.balls[0].x,y:s.balls[0].y,start:performance.now(),angle,power:strength};
  shot=Pool.strike(s.balls,s.gear,angle,strength,s.spin,s);
  s.phase='roll';s.shots--;resetPower();hud();sound(350,.14,.23,75,0,'triangle');sound(1020,.05,.1,330);
  acc=0;lastFrame=performance.now();render();
}
canvas.onpointermove=e=>{
  if(phone()&&e.pointerType==='touch'){
    if(aimPointer===e.pointerId&&canAdjust()){point(e);loupePoint=e}
    return;
  }
  if(!modal.open&&s.phase==='aim'&&charging===null&&(e.pointerType!=='touch'||e.buttons))point(e);
};
for(const el of [canvas,$('powerBtn')]){
  el.onpointerdown=e=>{
    if(phone()&&(!e.isPrimary||steering))return;
    if(e.button===2){resetPower();return}
    if(e.button!==0||modal.open||s.phase!=='aim'||charging!==null)return;
    if(placement){if(el===canvas)place(e);else{placement=null;hint()}return}
    el.setPointerCapture(e.pointerId);
    if(el===canvas){point(e);if(e.pointerType==='touch'){
      if(phone()){aimPointer=e.pointerId;loupePoint=e;render()}
      return;
    }}
    begin(e.pointerId,e.clientX);
  };
  el.addEventListener('pointermove',e=>{
    if(charging!==e.pointerId||!adjustment)return;
    let delta=e.clientX-adjustment.x;
    if(!adjustment.locked){
      if(Math.abs(delta)<13)return;
      adjustment.value=powerAt(performance.now());adjustment.locked=true;
      delta-=Math.sign(delta)*13;hint();
    }
    adjustment.value=Pool.clamp(adjustment.value+delta/adjustment.span,0,1);
    adjustment.x=e.clientX;render();
  });
  el.onpointerup=e=>{if(e.pointerId===aimPointer)stopSteering();if(e.button===0)fire(e.pointerId)};
  el.onpointercancel=el.onlostpointercapture=e=>{if(e.pointerId===aimPointer)stopSteering();if(charging===e.pointerId)resetPower()};
  el.oncontextmenu=e=>e.preventDefault();
}
window.addEventListener('blur',()=>{if(charging!==null)resetPower()});
window.addEventListener('keydown',e=>{
  if(modal.open||atHome()||e.target===$('dial'))return;
  if(e.code==='KeyB'&&!e.ctrlKey&&!e.metaKey&&!e.repeat){openBag();return}
  if(['KeyZ','KeyX','KeyC'].includes(e.code)&&!e.ctrlKey&&!e.metaKey)setSpin(['KeyZ','KeyX','KeyC'].indexOf(e.code)-1);
  if(e.key==='Escape'&&placement){placement=null;hint();return}
  if(e.key==='Escape'){if(charging!==null)resetPower();else pause();return}
  if(e.code==='Space'&&e.target.closest('button:not(#powerBtn)')&&e.target.matches(':focus-visible'))return;
  if(e.code==='Space'){e.preventDefault();if(!e.repeat){unlock();begin('key')}}
  if(charging==='key'&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    const step=e.shiftKey?.0025:.01;
    adjustment={locked:true,value:Pool.clamp(powerAt(performance.now())+(e.key==='ArrowLeft'?-step:step),0,1)};
    hint();render();return;
  }
  if(e.key.startsWith('Arrow')&&s.phase==='aim'&&charging===null){
    e.preventDefault();angle+=(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)*(e.shiftKey?.0015:.014);hint();render();
  }
});
window.addEventListener('keyup',e=>{if(e.code==='Space')fire('key')});
function act(label,id,cls='primary',disabled=false){
  return '<button class="'+cls+'" data-action="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
}
function show(tag,title,inside,wide=false,closable=true){
  if(charging!==null)resetPower();
  const keepScroll=phone()&&modal.open&&((title==='The Backroom'&&modal.classList.contains('backroom'))||
    (title==='Ball bag'&&modal.querySelector('.bagContent')))?modal.scrollTop:0;
  if(phone())stopSteering();
  modal.className=wide?'wide':'';
  modal.innerHTML=(closable?act(icon('close'),'close','x'):'')+'<div class="kicker">'+tag+'</div><h2 id="heading">'+title+'</h2>'+inside;
  if(!modal.open)modal.showModal();
  const x=modal.querySelector('.x');if(x)x.setAttribute('aria-label','Close');
  modal.scrollTop=keepScroll;
}
function close(){
  if(atHome()){modal.close();return}
  if(s.phase!=='aim'&&s.phase!=='roll'){showPhase();return;}
  modal.close();document.activeElement.blur();lastFrame=performance.now();render();
}
function showPhase(){
  if(s.phase==='shop')shop();
  else if(s.phase==='lost'||s.phase==='won')end();
  else close();
}
function pause(){
  if(!['aim','roll'].includes(s.phase))return showPhase();
  show(Bag.cases[s.kit][0]+' · Table '+round(),'Game paused',
    '<div class="stack">'+act('Resume','close')+(phone()?act('Table rules','phoneRules','secondary')+act('Cue workshop','case','secondary')+act('Shot history','log','secondary'):'')+act('Main menu','home','secondary')+act('Restart run','retryRun','secondary')+act('How to play','help','secondary')+act('Sound '+(muted?'off':'on'),'audio','link')+'</div>');
}
const charmRow=k=>'<p class="perk"><b>✦ '+charms[k][0]+'</b> · '+charms[k][1]+'</p>';
function journal(){
  const rows=[...(s.log||[])].reverse().map(r=>{
    const adjustment=r.points-Math.round(r.raw*r.mult);
    const math=r.raw+' × '+r.mult+(adjustment?' − '+Math.abs(adjustment):'')+' = '+r.points;
    return '<div class="record"><small>Table '+r.table+' · '+r.name+'</small><div>'+r.ids.map(id=>img(id)).join('')+'</div><strong>'+r.summary+'</strong><span>'+math+'</span></div>';
  }).join('');
  show('Run score · '+s.total.toLocaleString(),'Shot history',
    '<p>Personal best · '+profile.best.toLocaleString()+'</p>'+
    (rows||'<p>Your shots and scoring breakdowns will appear here.</p>')+act(['won','lost'].includes(s.phase)?'Run summary':'Back to table','close'));
}
function conditions(){
  const risks=hazardList(s.balls);
  const boss=tables[s.level][3];
  show('Table '+round()+' · '+nameOf(),'Table rules',
    '<div class="copy">'+(boss?'<h3>'+tables[s.level][0]+'</h3><p>'+boss+'</p>':'')+
    (bounty()?'<h3>'+bounty()[0]+' · '+(s.paid?'Paid':'$'+bounty()[2])+'</h3><p>'+bounty()[1]+'. This bounty pays once on this table.</p>':'')+
    '<h3>★ Star pocket</h3><p>Drop a scoring ball into the gold star for +'+bonus()+' base points. The star moves clockwise after every shot.</p>'+
    '<h3>Straights</h3><p>Pot adjacent numbers in order. Mint rings mark the next eligible balls. The first link adds 100, the next 200 and so on. Misses, scratches and specials end the run of numbers.</p>'+
    risks.map(b=>'<div class="risk">'+img(b.id)+'<div><h3>'+hazards[Math.min(b.id,26)][0]+'</h3><p>'+hazards[Math.min(b.id,26)][2]+'</p></div></div>').join('')+
    (risks.length?'<p>Touching hazards is safe. Only pocketing them triggers their effect.</p>':'')+
    (s.route?.reward?'<h3>Reward for clearing</h3>'+charmRow(s.route.reward):'')+
    s.charms.map(charmRow).join('')+'</div>'+act('Back to table','close'));
}
function help(){
  show('Pocket Rogue','How to play',
    '<div class="copy"><h3>The Backroom</h3><p>Pick a player and bag, then visit the shop before the break. Reserve one item, open packs and choose a route. Bank $5 to earn $1 per clear, up to $5. Find finance and sell equipment under Services.</p><h3>Chalk and calls</h3><p>Open Chalk to apply an effect to your next shot. Call a ball and pocket before shooting to risk $1 for a payout. Mint rings mark your call.</p><h3>Build a ball bag</h3><p>Draw seven balls each table. Open Ball bag (B) to inspect them. Before shooting, redraw up to three or swap two positions. The first redraw is free, then $2 and $3. One swap is free. Required balls are reserved.</p>'+
    '<h3>Beat six tables</h3><p>Meet each target before you run out of shots or balls. Blackout also requires the 8. Win to unlock Encore with your current build and higher targets.</p>'+
    '<h3>Line up a shot</h3><p>'+(phone()?'Drag on the felt to aim. The magnifier shows what’s under your finger. Slide Fine aim or tap its arrows to adjust by 0.1°. Set Power, then tap Shoot. Turn sideways for a larger table.':'Move the mouse to aim. Hold the left button to build power, then release. Press Esc to cancel. On touch, drag on the felt to aim, then hold and release Power.')+'</p>'+
    '<p>'+(phone()?'Your power stays set between shots. ':'Slide horizontally while holding to pause charging and fine-tune power. ')+'Glass pays 300 but shatters on a hard collision, costing an extra shot. Try 40% for the opening pot. Broken glass returns to your bag next table.</p>'+
    '<h3>Unlock predictions</h3><p>Start with a short aim line. Open Oracle or Occult packs to fit one perception at a time. Find a second slot at Services. Blue Chalk gives a one-shot preview. Tracer also helps align shots. Shift bypasses alignment.</p>'+
    '<h3>Control the cue ball</h3><p>Draw (Z) pulls back on impact. Center (X) gives a natural roll. Follow (C) pushes forward. Spin stays selected until the next table.</p>'+
    '<h3>Play the table</h3><p>The gold star moves clockwise after each shot. Pot any scoring ball there for +75 base points. Tap the star panel for the bounty and hazard rules. Touching a hazard is safe.</p>'+
    '<h3>Build a combo</h3><p>Classic balls score 100, or 150 for the 8. Special balls have their own values. Bank a scoring ball for +50. Sink two to double the shot, three to triple it, and so on.</p>'+
    '<p>Follow a number with its neighbor to earn a straight. A 4 then 5 adds 100 base points. Add the 6 for another 200. Mint rings show your options. Misses, scratches and special balls reset the sequence.</p>'+
    '<p>Each scoring shot adds 0.5 to your next multiplier. A miss or sinking the cue ball resets it. You keep the points and the cue ball returns.</p>'+
    '<h3>Build your bag</h3><p>Earn $6 plus $1 per unused shot. Draft a ball or take $2. Pin a guaranteed draw or cut a ball in the shop. Each gear slot and each scoring ball holds one upgrade. Clear a high-risk rack to earn a charm that stacks with your gear.</p>'+
    '<small>Keyboard · Arrows aim, Shift fine-tunes, Space charges and shoots. Hold Space and tap Left or Right to lock and adjust power. Esc cancels or pauses.</small></div>'+act('Got it','close'));
}
function details(id){
  const mod=items[s.mods[id]];
  return '<div class="detail">'+img(id,s.mods[id])+'<div><h3>'+Bag.name(id)+' · '+Bag.value(s,id)+' pts</h3><p>'+
    (hazards[Math.min(id,26)]?.[2]||Bag.types[id]?.[2]||(id===8?'Required at Blackout. Unlocks the violet Seal.':'Classic ball. Takes any ball upgrade.'))+
    (mod?'<br><b>'+mod[1]+'</b> · '+mod[3]:'')+'</p></div></div>';
}
function ballChoice(id,action,active=false,disabled=false,label=''){
  return act(img(id,s.mods[id])+'<span>'+Bag.name(id)+'</span><em>'+(label||Bag.value(s,id)+' pts')+'</em>',action+id,'token'+(active?' selected':''),disabled);
}
function openBag(){
  if(s.trial||s.phase!=='aim'||charging!==null)return;
  selected=[];inspect=Bag.active(s).find(id=>id>=12)||s.balls[1].id;bagView();
}
function bagView(message=''){
  const edit=Bag.canEdit(s),other=Bag.reserve(s);
  const rack=s.balls.slice(1,8).map(b=>ballChoice(b.id,'select-',selected.includes(b.id),false,
    b.shattered?'Shattered':b.out?'Potted':Bag.linkValue(s,b.id)?'+'+Bag.linkValue(s,b.id)+' straight':s.locks.includes(b.id)?'Reserved':'')).join('');
  const reserve=(s.sights.includes('fortune')&&s.queue?s.queue:other).map(id=>ballChoice(id,'inspect-',inspect===id,false,s.sights.includes('fortune')&&s.queue?.indexOf(id)<5?'Draw '+(s.queue.indexOf(id)+1):'')).join('');
  const cantDraw=!selected.length||s.redraws>=3||selected.some(id=>s.locks.includes(id))||s.cash<Bag.cost(s)||selected.length>other.length;
  const draw=edit?'<div class="bagActions">'+act(s.redraws>=3?'Redraws used':'Redraw '+(selected.length||'')+(s.redraws?' · $'+Bag.cost(s):' · Free'),'redraw','primary',cantDraw)+
    act(s.swapped?'Swap used':'Swap positions','swap','secondary',s.swapped||selected.length!==2)+'</div>':'';
  const locked=selected.some(id=>s.locks.includes(id));
  show('Table '+round()+' · '+s.bag.length+' balls · $'+s.cash,'Ball bag',
    '<div class="bagContent"><div class="bagTop"><img class="mini" alt="Selected positions on this table" src="'+Art.mini(s,false,selected)+'"><div>'+
    details(inspect)+'<p class="tip">'+(message||(edit?(locked?'Reserved balls can move but must stay in the rack.':'Select 1–3 balls to redraw from reserve, or select two to swap their positions. The first redraw and one swap are free.'):'The rack is locked after your first shot. Select a ball to inspect it.'))+'</p>'+draw+'</div></div>'+
    '<div class="sectionName">On the table <span>'+(edit?'Arrange before shooting':'Rack locked')+'</span></div><div class="tokens">'+rack+'</div>'+
    '<div class="sectionName">In reserve <span>'+other.length+' available</span></div><div class="tokens reserve">'+reserve+'</div>'+
    '<div class="endActions">'+act('Ball guide','guide','secondary')+act(edit?'Ready to shoot':'Back to table','close')+'</div></div>',true);
}
function guide(){
  const entries=Object.keys(Bag.types).map(Number).map(id=>{
    const count=s.log.filter(r=>r.ids.includes(id)).length;
    return '<article>'+details(id)+'<small>'+(s.bag.includes(id)?'In bag':'Outside bag')+' · '+count+' potted</small></article>';
  }).join('');
  show('This run · '+Bag.cases[s.kit][0],'Special balls','<div class="catalogue">'+entries+'</div>'+act('Ball bag','return-bag','link'),true);
}
function cases(){
  const cards=Object.entries(Bag.cases).map(([k,[name,ids,,desc]])=>'<article><div class="caseBalls">'+
    ids.map(id=>img(id)).join('')+'</div><h3>'+name+'</h3><p>'+desc+'</p>'+act('Start run','kit-'+k,'secondary')+'</article>').join('');
  show(Club.players[player][0]+' · Choose your starter','Pick a bag','<p>'+(player==='gambler'?'Each bag gets four random specials. Your choice sets the opening bounty.':'Each bag includes balls 1–8 and four specials. '+Club.players[player][2])+' Starting replaces the current run.</p><div class="trio">'+cards+'</div>'+act('Change player','players','link'),true);
}
function restock(){
  shopTab='stock';Club.visit(s,Pool);s.starter=!!s.first&&!!s.pack;
}
function reward(){
  const picks=s.draft.map(id=>'<article style="--tint:'+Bag.types[id][3]+'"><small>'+Bag.value(s,id)+' pts</small><div class="pic">'+img(id)+'</div>'+
    '<h3>'+Bag.name(id)+'</h3><p>'+Bag.types[id][2]+'</p>'+act('Add '+Bag.name(id),'draft-'+id,'secondary')+'</article>').join('');
  show('Table '+(s.history.length)+' cleared · '+s.score.toLocaleString()+' pts · +$'+s.earned,'Add to your bag',
    '<p>Pick one free ball for future draws. Seven balls are dealt per table.</p>'+
    '<div class="trio rewards">'+picks+'</div><div class="endActions">'+act('Take $2 instead','draft-0','link')+act('Main menu','home','link')+'</div>',true,false);
}
function home(){
  clearTimeout(resumeTimer);
  if(charging!==null)resetPower();
  if(s.phase)save();
  modal.close();
  document.body.classList.add('lobby');
  const resume=s.phase&&s.phase!=='lost';
  const label=s.phase==='won'?'View victory':s.phase==='shop'?'Continue in shop':'Continue';
  $('mainActions').innerHTML=(resume?act(icon('play')+'<span>'+label+'</span><small>Table '+round()+' · '+s.total.toLocaleString()+' pts</small>','continue','homePlay'):'')+
    act((resume?'':icon('play'))+'New run','new',resume?'homeNew':'homePlay')+
    '<div class="homeLinks">'+act(icon('grid')+'Collection','collection','homeLink')+act(icon('trophy')+'Trophy room','records','homeLink')+'</div>'+
    '<div class="homeLinks">'+act('✦ Daily Hustle','daily','homeLink')+act('Cue workshop','studio','homeLink')+'</div>'+
    '<div class="homeTools">'+act(icon('book')+'How to play','help','plain')+act(icon('sound')+'Settings','settings','plain')+'</div>';
  $('personal').innerHTML=icon('trophy')+'Personal best <b>'+profile.best.toLocaleString()+'</b>';
}
function gearPart(gear,slot){
  const part=parts[slot],item=items[gear[slot]];
  const title=item?.[1]||part[1],desc=item?.[3]||part[2];
  return '<div class="part '+(item?'special':'')+'"><img src="'+Art.equipment(gear,slot)+'" alt=""><div><small>'+part[0]+'</small><strong>'+title+'</strong><p>'+desc+'</p></div></div>';
}
function cueCase(){
  $('gearBtn').innerHTML='<img src="'+Art.equipment(s.gear)+'" alt="">Cue case '+icon('arrow');
}
function gear(){
  const extra=Object.entries(s.mods).map(([id,k])=>'<div class="attachment">'+img(+id,k)+'<p><b>'+Bag.name(+id)+' · '+items[k][1]+'</b><br>'+items[k][3]+'</p></div>').join('');
  const lenses=Object.entries(Bag.sights).filter(([k])=>s.sights.includes(k)).map(([k,v])=>'<div class="lens '+(s.sights.includes(k)?'fitted':'')+'">'+icon(s.sights.includes(k)?'check':'lock')+v[0]+'</div>').join('');
  show(Bag.cases[s.kit][0]+' · '+playerName(),'Cue workshop',
    '<div class="displayCase"><div class="rackCue">'+img(0,s.gear.core)+'<img src="'+Art.equipment(s.gear)+'" alt="Assembled cue"></div>'+
    '<div class="partsGrid">'+Object.keys(parts).map(slot=>gearPart(s.gear,slot)).join('')+'</div>'+
    '<div class="lenses">'+lenses+'</div>'+extras()+
    (s.sights.length?s.sights.map(k=>'<p class="lensText"><b>'+Bag.sights[k][0]+'</b> · '+Bag.sights[k][2]+'</p>').join(''):'<p class="lensText">Find perception abilities in Oracle and Occult packs.</p>')+
    (s.charms.length?'<h3>Charms</h3>'+s.charms.map(charmRow).join(''):'')+
    (extra?'<h3>Ball finishes</h3>'+extra:'')+'</div>'+
    '<div class="endActions">'+act('Collection','collection','secondary')+act(s.phase==='shop'?'Back to shop':'Back to table','close')+'</div>',true);
}
function collectArt(item){
  if(item.group==='chalk')return chalkIcon(item.key);
  if(item.group==='wild'||item.group==='relics')return '<span class="charmIcon">✦</span>';
  if(item.group==='parts')return '<img alt="" src="'+Art.equipment({[item.slot]:item.key},item.slot)+'">';
  if(item.group==='balls')return img(item.id);
  if(item.group==='mods')return img(8,item.key);
  if(item.group==='sights')return sightArt(item.key);
  return '<span class="charmIcon">'+({heart:'♥',cat:'9',key:'⚿',eight:'8',diamond:'♦',sun:'☀',moon:'☾',star:'★'}[item.key])+'</span>';
}
function collection(category='all'){
  const entries=Career.inventory,unlocked=k=>profile.unlocked.includes(k);
  const found=entries.filter(i=>unlocked(i.key));
  const tabs=Object.entries({all:'Unlocked',...Career.groups}).map(([k,v])=>act(v,'filter-'+k,'tab'+(k===category?' current':''))).join('');
  const list=category==='all'?found:entries.filter(i=>i.group===category);
  const cards=list.map(i=>{
    const name=i.name;
    const info=unlocked(i.key)?i.desc:({parts:'Equip this part from the gear shop.',mods:'Apply this finish to a ball.',sights:'Open an Oracle or Occult pack.',wild:'Open a Wildcard pack.',chalk:'Collect in the Backroom.',relics:'Visit the Antique Dealer.',charms:'Clear a high-risk rack to claim this charm.',balls:'Draft this ball or pick its starting bag.'}[i.group]);
    return '<article class="find '+(unlocked(i.key)?'known':'unknown')+'"><div class="findArt">'+(unlocked(i.key)?collectArt(i):icon('lock'))+'</div><div><small>'+ (parts[i.slot]?.[0]||Career.groups[i.group])+'</small><h3>'+name+'</h3><p>'+info+'</p></div></article>';
  }).join('');
  const intro=found.length?'Your discoveries stay here across runs. Each new run starts with fresh equipment.':'Start a run to discover your first four special balls. Browse the categories to see how to find more.';
  show(found.length+' of '+entries.length+' discovered','Collection','<div class="catalog"><div class="shelf"><i style="width:'+found.length/entries.length*100+'%"></i></div><p>'+intro+'</p><div class="tabs">'+tabs+'</div><div class="finds">'+cards+'</div></div>'+act('Back','close','link'),true);
}
function records(){
  const stats=[['Best run',profile.best],['Best shot',profile.bestShot],['Best table',profile.bestTable],['Most tables cleared',profile.deepest],['Runs started',profile.runs],['Runs won',profile.wins],['Balls potted',profile.pots],['Biggest multi-pot',profile.multi],['Shots taken',profile.shots],['Bounties paid',profile.bounties]];
  const bars=stats.map(([label,value])=>'<div><strong>'+value.toLocaleString()+'</strong><small>'+label+'</small></div>').join('');
  const runs=profile.recent.map(r=>'<tr><td>'+(r.daily?'✦ ': '')+(players[r.player]?.[0]||Bag.cases[r.kit][0])+'</td><td>'+r.status+'</td><td>'+r.clears+'</td><td>'+r.best.toLocaleString()+'</td><td>'+r.score.toLocaleString()+'</td></tr>').join('');
  show('Saved in this browser','Trophy room','<div class="statGrid">'+bars+'</div>'+
    (runs?'<h3 class="logHead">Recent runs</h3><table class="history"><thead><tr><th>Player</th><th>Result</th><th>Clears</th><th>Best shot</th><th>Score</th></tr></thead><tbody>'+runs+'</tbody></table>':'<p>Your first run will appear here.</p>')+act('Back','close','link'),true);
}
$('home').onclick=e=>{
  const action=e.target.closest('button')?.dataset.action;
  if(!action)return;
  sound(560,.08,.045);
  if(action==='continue'){
    document.body.classList.remove('lobby');
    lastFrame=performance.now();hud();render();
    if(!['roll','aim'].includes(s.phase))showPhase();
  }
  if(action==='new')characters();
  if(action==='daily')daily();
  if(action==='settings')settings();
  if(action==='studio')studio();
  if(action==='collection')collection();
  if(action==='records')records();
  if(action==='help')help();
  if(action==='sound'){toggleAudio();home()}
};
function sightArt(k){
  const lines={
    cue:'<path d="M22 68L86 35" stroke-dasharray="4 6"/><circle cx="86" cy="35" r="10" fill="#ffcb73"/><circle cx="145" cy="52" r="11" stroke="#90ffcf"/><circle cx="145" cy="52" r="2" fill="#90ffcf"/>',
    rail:'<path d="M15 68L74 15 153 67" stroke="#80eafb"/><path d="M30 12H145" stroke="#c79053" stroke-width="5"/><circle cx="74" cy="15" r="4" fill="#fff"/>',
    object:'<path d="M20 60L76 50" stroke-dasharray="4 6"/><path d="M76 50L145 19" stroke="#ffdc8f"/><circle cx="76" cy="50" r="10" fill="#efba5d"/><circle cx="145" cy="19" r="12" stroke="#ffdc8f"/>'
  };
  return '<svg class="sightArt" viewBox="0 0 170 88" aria-hidden="true"><g stroke="currentColor" fill="none" stroke-width="2.3" stroke-linecap="round">'+(lines[k]||'<path d="M24 45Q82 -14 146 45Q82 104 24 45Z"/><circle cx="85" cy="45" r="22"/><circle cx="85" cy="45" r="8" fill="currentColor"/>')+'<circle cx="20" cy="'+(k==='object'?60:68)+'" r="9" fill="currentColor"/></g></svg>';
}
function workshop(){
  if(!s.bag.includes(inspect))inspect=s.pin||s.bag.find(id=>id>=12)||8;
  const pinned=inspect===s.pin;
  const controls=act(pinned?'Unpin':'Pin · $3','pin','secondary',!pinned&&s.cash<3)+
    act(s.cut?'Cut used':'Cut · $2','cut','secondary',s.cut||inspect===8||pinned||(inspect<26&&s.bag.filter(Bag.scoring).length<=8)||s.cash<2);
  return '<div class="bench">'+details(inspect)+'<div class="bagActions">'+controls+'</div></div>'+
    '<div class="tokens reserve">'+s.bag.map(id=>ballChoice(id,'bench-',id===inspect,false,s.pin===id?'Pinned':'')).join('')+'</div>'+
    '<p class="sightStatus">Pin one guaranteed draw for the run or cut one ball per shop to improve your odds. Keep at least eight, including the 8 ball.</p>';
}
function routes(){
  const level=s.first?0:(s.level+1)%6,boss=tables[level][3];
  const cards=s.options.map(route=>{
    const risks=hazardList(route.balls).map(b=>'<span>'+img(b.id)+hazards[Math.min(b.id,26)][1]+'</span>').join('');
    return '<article class="option '+(route.high?'high':'')+'"><div><small>'+(level===5?'Finale':route.high?'High risk':'House')+'</small><b>'+route.goal.toLocaleString()+' pts</b></div>'+
    '<h3>'+route.name+'</h3><img class="mini" alt="'+route.name+' rack preview" src="'+Art.mini(route)+'">'+
    '<div class="dangers">'+risks+'</div>'+(route.reward?charmRow(route.reward):level<5?'<p>'+(route.high?'Clear for an extra $6.':'Lower target, one hazard. Standard payout on clear.')+'</p>':'')+
    act('Draw seven · '+route.name,'path'+s.options.indexOf(route),route.high?'primary':'secondary')+'</article>';
  }).join('');
  show('Table '+(s.history.length+1)+' · Draw after choosing',boss?tables[level][0]:'Choose your rack',
    (boss?'<p>'+boss+'</p>':'')+'<div class="paths">'+cards+'</div>'+act('Back to shop','close','link'),true);
}
// The Backroom. Every unresolved choice is stored on the run before it is displayed.
const {players,chalk,packs,services,wild,events,relics}=Club;
const glyph=(symbol,color='var(--gold)')=>'<span class="glyph" style="color:'+color+'">'+symbol+'</span>';
const chalkIcon=k=>'<i class="cube" style="--hue:'+chalk[k][2]+'"></i>';
function characters(){
  const cards=Object.entries(players).map(([id,[name,perk,loss,goal,ready,mark]])=>{
    const can=ready(profile);
    return act(glyph(mark,can?'#8ef2ce':'#b69b72')+'<strong>'+name+'</strong><span>'+perk+'</span><em>'+loss+'</em><b>'+(can?'Choose '+name+' →':icon('lock')+' '+goal)+'</b>','player-'+id,'person',!can);
  }).join('');
  show('New run &nbsp; / &nbsp; 01 &nbsp; Player','Pick your player','<div class="people">'+cards+'</div>'+act('Main menu','home','link'),true);
}
function settings(){
  show('Pool hall','Settings','<div class="stack">'+act('Sound · '+(muted?'Off':'On'),'volume','secondary')+
    act('Hall music · '+(profile.quiet?'Off':'On'),'music','secondary')+act('Rack preview · '+(profile.skipRack?'Off':'On'),'racksetting','secondary')+
    act('Reduced motion · '+(profile.reduce?'On':'Off'),'motion','secondary')+act('Done','close')+'</div>');
}
function daily(){
  const day=dailyDate();
  show('Daily Hustle · '+day,'Same break, new day','<p>Everyone gets the Rookie, Glass House and the same seed today. Choices change the draw. Resets at midnight UTC.</p><p>Today’s best in this browser · '+(profile.daily?.date===day?profile.daily.best:0)+'</p><p>Starting replaces your current run.</p>'+act('Play daily','day')+act('Cancel','close','link'));
}
function studio(){
  const tips=['','bank','wide','spark'].filter(k=>!k||profile.unlocked.includes(k));
  show('Permanent collection','Cue workshop','<p>Choose a familiar tip for your next standard run. A fitted starter costs $2 from your starting cash. Daily Hustle and Banker always start with a standard cue.</p><div class="goods">'+tips.map(k=>act(gearPart({tip:k},'tip')+'<small>'+((profile.tip||'')===k?'Selected':k?'Fit for $2':'Use standard')+'</small>','starter-'+k,'product')).join('')+'</div><p>Discover more tips by equipping them during play.</p>'+act('Done','close'),true);
}
function startRun(kit,id,date=null){
  clearTimeout(resumeTimer);shot=null;acc=0;placement=null;fx=[];strokeFx=null;
  s=Club.start(kit,id,date);
  if(!date&&profile.tip&&id!=='banker'){s.gear.tip=profile.tip;s.cash-=2}
  document.body.classList.remove('lobby');
  restock();save();shop();
}
function extras(){
  return '<div class="extras">'+[
    ...s.wild.map(k=>wild[k]),...s.relics.map(k=>relics[k]),
    ...(s.legend?[['Hustler’s cue','+100 per pot.']]:[]),
    ...(s.cover?[['Insured','Replay one failed table.']]:[]),
    ...(s.tax?[['Optometrist','One fewer shot each table.']]:[]),
    ...(s.bag.some(id=>id>=26)?[['Cursed balls',s.bag.filter(id=>id>=26).length+' in bag · −150 on pot.']]:[]),
    ...Object.keys(s.gilded).map(k=>['Gilded '+parts[k][0],'+30 per pot.'])
  ].map(([n,d])=>'<p><b>'+n+'</b> · '+d+'</p>').join('')+'</div>';
}
function product(k){
  if(chalk[k])return [chalk[k][0]+' Chalk',chalk[k][1],chalkIcon(k),'Consumable'];
  if(Bag.sights[k])return [Bag.sights[k][0],Bag.sights[k][2],sightArt(k),Club.levels[Bag.sights[k][1]]];
  if(wild[k])return [...wild[k],glyph('✦'),'House rule'];
  if(Bag.types[k])return [Bag.name(k),Bag.types[k][2],img(k),Bag.value(s,k)+' pts'];
  const [slot,name,,desc]=items[k];
  const art=slot==='ball'?img(8,k):'<img alt="" src="'+Art.equipment({[slot]:k},slot)+'">';
  return [name,desc,art,slot==='ball'?'Finish':parts[slot][0]+(s.gear[slot]?' · replaces '+items[s.gear[slot]][1]:'')];
}
function card(k,actions,luxury=false){
  const [name,desc,art,kind]=product(k);
  return '<article class="product"><small>'+(luxury?'Rare · Gilded ':kind)+'</small><div class="artwork">'+art+'</div><h3>'+name+'</h3><p>'+desc+(luxury?' +30 per pot.':'')+'</p><div class="buyline">'+actions+'</div></article>';
}
function packView(){
  const {k,cards,left}=s.pack;
  const html=cards.map((id,i)=>card(id,act('Choose','pick-'+i,'secondary'),k==='luxury')).join('');
  show((s.pack.boss?'Boss reward':s.first&&s.starter?'Welcome gift':'Sealed series')+' &nbsp; / &nbsp; Choose '+left,packs[k][0],
    '<div class="rip" style="--tint:'+packs[k][4]+'"><div class="foil">'+packs[k][3]+'</div></div><div class="goods reveal" style="--tint:'+packs[k][4]+'">'+html+'</div>'+
    ((s.first&&s.starter)||k==='gamble'?'':act('Pass','pass','link'))+act('Main menu','home','link'),true,false);
}
function stockView(){
  const goods=s.offers.map((k,i)=>{
    if(!k)return '<article class="product sold">✓ &nbsp; Sold</article>';
    const full=chalk[k]&&s.chalk.length===2,owned=Object.values(s.gear).includes(k),price=Club.cost(s,k);
    return card(k,act(owned?'Fitted':full?'Tray full':'Buy $'+price,'order-'+i,'secondary',owned||full||s.cash<price)+act(s.held===k?'Unhold':'Reserve','hold-'+i,'link'));
  }).join('');
  const boosters=s.packs.map((k,i)=>{
    if(!k)return '<div class="parcel sold">✓ &nbsp; Opened</div>';
    const [n,,d,g,c]=packs[k],price=Club.cost(s,k);
    return '<div class="parcel" style="--tint:'+c+'"><div class="foil">'+g+'</div><div><h3>'+n+'</h3><p>'+d+'</p></div>'+act('Open $'+price,'unwrap-'+i,'secondary',s.cash<price)+'</div>';
  }).join('');
  const fee=Club.reroll(s);
  return '<div class="goods">'+goods+'</div><div class="packs">'+boosters+'</div><div class="subrow"><span>'+ (s.held?'Reserved · '+product(s.held)[0]:'Reserve one item to keep it through rerolls and the next shop.')+'</span>'+act(icon('retry')+' Reroll '+(fee?'$'+fee:'free'),'shuffle','link',s.cash<fee)+'</div>';
}
function servicesView(){
  const item=([n,c,d],op,locked)=>'<article class="product"><h3>'+n+'</h3><p>'+d+'</p>'+act(c,op,'secondary',locked)+'</article>';
  const v=services[s.service];
  const special=v?item([v[0],'Buy $'+v[1],v[2]],'service',s.cash<v[1]):'<article class="product sold">Service completed</article>';
  const finance=item(['House loan',s.loan?'Due in '+s.loan.turns+' clears':s.debt?'Owe $'+s.debt:'Borrow $10','Repay $15 automatically after three clears. Unpaid balances carry forward.'],'borrow',s.loan||s.debt);
  const sell=Object.entries(s.gear).map(([slot,k])=>act('Sell '+items[k][1]+' · $'+Math.floor(items[k][2]/2),'sell-'+slot,'secondary')).join('');
  const discard=s.sights.map((k,i)=>act('Remove '+Bag.sights[k][0],'unfit-'+i,'link')).join('')+s.chalk.map((k,i)=>act('Discard '+chalk[k][0],'discard-'+i,'link')).join('');
  return '<div class="goods">'+special+finance+item(['Interest','Details','Bank $5 to earn '+(s.player==='banker'?'$2 on clear, up to $10.':'$1 on clear, up to $5.')+' Hold onto cash through your next table.'],'info',true)+'</div><h3>Sell fitted parts</h3><div class="row">'+(sell||'No parts to sell.')+discard+'</div>'+extras();
}
function shop(){
  if(s.draft?.length)return reward();
  if(s.bossPack){s.bossPack=false;Club.open(s,'oracle');s.pack.boss=true;save();chime()}
  if(s.pack)return packView();
  if(s.event)return eventView();
  const tabs=[['stock','Shop'],['bench','Ball bag'],['service','Services']].map(([k,v])=>act(v,'tab-'+k,'tab'+(shopTab===k?' current':''))).join('');
  const tag=(s.daily?'Daily · ':'')+playerName()+' &nbsp; / &nbsp; '+(s.first?'Opening night':'Table '+s.history.length+' cleared · +$'+s.earned+' incl. $'+(s.interest||0)+' interest'+(s.repaid?' · −$'+s.repaid+' loan':''));
  show(tag,'The Backroom','<div class="clubbar"><div class="tabs">'+tabs+'</div><div class="funds">'+icon('coins')+' $'+s.cash+'</div></div>'+
    (s.discount?'<p>Black Market · Half price · Each purchase adds one curse. Curses in bag · '+s.bag.filter(id=>id>=26).length+'.</p>':'')+
    (s.notice?'<div class="notice">'+s.notice+'</div>':'')+
    (shopTab==='stock'?stockView():shopTab==='bench'?workshop():servicesView())+
    '<div class="exitrow">'+act('Main menu','home','link')+act('<img src="'+Art.equipment(s.gear)+'" alt=""> Cue workshop','case','caseLink')+
    act('Choose table '+(s.history.length+1)+' '+icon('arrow'),'next')+'</div>',true,false);
  modal.classList.add('backroom');
}
function selectFinish(i,fromPack){
  const k=(fromPack?s.pack.cards:s.offers)[i];
  show('Select a ball · replaces its finish',items[k][1],'<p>'+items[k][3]+'</p><div class="tokens reserve">'+s.bag.filter(Bag.scoring).map(id=>
    ballChoice(id,(fromPack?'coat-':'buycoat-')+i+'-',false,s.mods[id]===k,s.mods[id]?items[s.mods[id]][1]:'')).join('')+'</div>'+act('Back','close','link'),true);
}
function eventView(){
  const [name,desc]=events[s.event];
  const choices={
    merchant:()=>[3,6,9].map((n,i)=>act(glyph('▣')+'Case '+(i+1)+' · $'+n,'deal-'+i,'secondary',s.cash<n)).join(''),
    pawn:()=>Object.entries(s.gear).map(([slot,k])=>act('Trade '+items[k][1],'deal-'+slot,'secondary')).join(''),
    optician:()=>s.sights.length<s.slots?act('Take the deal','deal-'+s.sights.length):s.sights.map((k,i)=>act('Replace '+Bag.sights[k][0],'deal-'+i,'secondary')).join(''),
    duel:()=>act('Take the shot','deal-duel'),
    antique:()=>Object.keys(relics).filter(k=>!s.relics.includes(k)).map(k=>act('<strong>'+relics[k][0]+'</strong>'+relics[k][1],'deal-'+k,'secondary')).join(''),
    market:()=>act('Enter market','deal-market')
  };
  show('After hours · $'+s.cash,name,'<p>'+desc+'</p><div class="stack">'+choices[s.event]()+'</div>'+act('Skip to shop','skip','link'),false,false);
}
function deal(k){
  const event=s.event;s.event=null;
  if(event==='duel'){
    const prior=s;s=Club.init(Rules.create());s.trial=prior;
    Rules.start(s,[Pool.ball(0,224,305),Pool.ball(8,650,180)],{name:'The Hustler',goal:150});
    s.shots=1;s.played=1;s.redraws=3;s.locks=[];s.swapped=true;angle=-.22;
    modal.close();hud();save();render();toast('Sink the 8 without scratching',3000);return;
  }
  if(event==='merchant'){
    s.cash-=[3,6,9][+k];
    Club.open(s,['gamble','workshop','luxury'][+k]);
    s.pack.cards=s.pack.cards.slice(0,1);
  }
  if(event==='pawn'){
    const old=s.gear[k];delete s.gear[k];delete s.gilded[k];
    const slots=Club.sample(s,Object.keys(parts).filter(v=>v!==k),2);
    const ids=slots.map(slot=>Club.sample(s,Object.keys(items).filter(id=>items[id][0]===slot&&id!==s.gear[slot]))[0]);
    ids.forEach(id=>Club.equip(s,id,true));s.notice=items[old][1]+' traded for gilded '+ids.map(id=>items[id][1]).join(' and ')+'.';
  }
  if(event==='optician'){Club.fit(s,'clair',+k);s.tax=true}
  if(event==='antique')s.relics.push(k);
  if(event==='market')s.discount=true;
  save();shop();
}

function toolsView(){
  if(s.phase!=='aim'||s.trial)return;
  placement=null;hint();
  const blind=s.sights.includes('blind');
  const option=(k,i)=>'<article class="product">'+chalkIcon(k)+'<h3>'+chalk[k][0]+' Chalk</h3><p>'+chalk[k][1]+'</p>'+act(i==='free'?'Use · '+s.freeBlue+' free':'Use chalk','dust-'+i,'secondary',s.active.includes(k)||(blind&&k==='blue'))+'</article>';
  const charges=(s.freeBlue?option('blue','free'):'')+s.chalk.map(option).join('');
  show(playerName()+' · '+s.chalk.length+' / 2 carried','Chalk & perception',
    (s.active.length?'<p>Ready · '+s.active.map(k=>chalk[k][0]).join(' + ')+'</p>':'')+
    (charges?'<div class="goods">'+charges+'</div>':'<p>Find single-use chalk in the Backroom.</p>')+
    '<h3>Perception · '+s.sights.length+' / '+s.slots+'</h3>'+
    (s.sights.map(k=>'<p><b>'+Bag.sights[k][0]+'</b> · '+Bag.sights[k][2]+(k==='borrowed'?' '+s.borrowed+' remaining.':'')+'</p>').join('')||'<p>Discover a lens in a pack or encounter.</p>')+
    (s.sights.includes('loaded')?act(s.loaded?'Ready':'Activate · $1','load','secondary',s.loaded||s.cash<1||blind):'')+act('Back','close','link'),true);
}
function place(e){
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*1120/r.width-Art.P,y=(e.clientY-r.top)*620/r.height-Art.P;
  if(placement==='white'){
    if(x<19||x>981||y<19||y>481||Pool.pockets.some(([u,v])=>Math.hypot(u-x,v-y)<61)||s.balls.slice(1).some(b=>!b.out&&Math.hypot(b.x-x,b.y-y)<38))return toast('Choose open felt');
    Object.assign(s.balls[0],{x,y});
  }else{
    const b=s.balls.find(b=>!b.out&&b.id&&Math.hypot(b.x-x,b.y-y)<25);
    if(!b||b.id===s.called?.id||(b.id===8&&(s.level===2||s.balls.some(t=>t.id===11&&!t.out)))||s.balls.filter(t=>!t.out&&Bag.scoring(t.id)).length===1&&Bag.scoring(b.id))return toast('Choose another ball');
    b.out=true;s.fixedRack=true;
  }
  s.chalk.splice(s.chalk.indexOf(placement),1);placement=null;save();hud();render();sound(660);
}
function callView(id,bank=false){
  if(s.phase!=='aim'||s.trial)return;
  placement=null;hint();
  if(s.called)return show('Locked in','Called shot','<p>Sink '+Bag.name(s.called.id)+' in the marked pocket'+(s.called.bank?' after a bank':'')+' for $'+s.called.prize+'.</p>'+act('Back','close'));
  const prize=(bank?7:4)*(s.player==='hustler'?2:1);
  const row=s.balls.filter(b=>!b.out&&Bag.scoring(b.id)).map(b=>ballChoice(b.id,'aimcall-',b.id===id)).join('');
  show('Optional wager · $'+s.cash,'Call your shot','<p>Pick a ball, then a pocket. Stake $1 to win $'+prize+'. A missed call still scores normally.</p><div class="tokens">'+row+'</div>'+
    (id?'<div class="row">'+act(bank?'Bank required ✓':'Require a bank · higher payout','bankcall-'+id+'-'+Number(!bank),'link')+'</div><div class="pocketgrid">'+
    ['Top left','Top middle','Top right','Bottom left','Bottom middle','Bottom right'].map((n,i)=>act(n,'bet-'+id+'-'+(i+(bank?6:0)),'secondary',s.cash<1)).join('')+'</div>':'')+
    act('Cancel','close','link'),true);
}
function hallAction(op,arg,num,action){
  const i=+arg,back=()=>{save();shop();return true},table=()=>{save();hud();close();return true};
  if(op==='players'){characters();return true}
  if(op==='player'){player=arg;cases();return true}
  if(op==='day'){startRun('classic','rookie',dailyDate());return true}
  if(op==='again'){startRun(s.kit,players[s.player]?s.player:'rookie',s.daily);return true}
  if(op==='starter'){profile.tip=arg;store(key+'-career',profile);studio();return true}
  if(['volume','racksetting','motion','music'].includes(op)){
    if(op==='volume')toggleAudio();
    if(op==='music')profile.quiet=!profile.quiet;
    if(op==='racksetting')profile.skipRack=!profile.skipRack;
    if(op==='motion'){profile.reduce=!profile.reduce;document.body.classList.toggle('reduce',profile.reduce)}
    store(key+'-career',profile);settings();return true;
  }
  if(op==='load'){s.cash--;s.loaded=true;return table()}
  if(op==='dust'){
    const k=arg==='free'?'blue':s.chalk[i];
    if(['black','white'].includes(k)){placement=k;return table()}
    if(arg==='free')s.freeBlue--;else s.chalk.splice(i,1);
    Club.apply(s,k);sound(810,.25);return table();
  }
  if(op==='aimcall'||op==='bankcall'){callView(i,!!+num);return true}
  if(op==='bet'&&s.cash>0){
    s.called={id:i,pocket:+num%6,bank:+num>=6,prize:(+num>=6?7:4)*(s.player==='hustler'?2:1)};
    s.cash--;s.fixedRack=true;return table();
  }
  if(s.phase!=='shop')return false;
  if(op==='skip'){s.event=null;return back()}
  if(op==='deal'){deal(arg);return true}
  if(op==='pass'){s.pack=null;s.starter=false;return back()}
  if(op==='pick'||op==='fit'||op==='coat'){
    const k=s.pack.cards[i];
    if(op==='pick'&&items[k]?.[0]==='ball'){selectFinish(i,true);return true}
    if(op==='pick'&&Bag.sights[k]&&s.sights.length>=s.slots){
      show('No spare slots','Fit '+Bag.sights[k][0]+'?','<div class="stack">'+s.sights.map((v,j)=>act('Replace '+Bag.sights[v][0],'fit-'+i+'-'+j,'secondary')).join('')+'</div>'+act('Back','close','link'));return true;
    }
    if(Club.claim(s,i,num===undefined?undefined:+num)){s.notice=product(k)[0]+' acquired.';chime()}
    if(!s.pack)s.starter=false;
    return back();
  }
  if(op==='unwrap'){
    const k=s.packs[i];if(!k||!Club.pay(s,k))return true;
    s.packs[i]=null;Club.open(s,k);chime();return back();
  }
  if(op==='order'||op==='buycoat'){
    const k=s.offers[i];
    if(!k)return true;
    if(op==='order'&&items[k]?.[0]==='ball'){selectFinish(i,false);return true}
    if(!Club.pay(s,k))return true;
    if(chalk[k])s.chalk.push(k);
    else if(op==='buycoat')s.mods[num]=k;
    else Club.equip(s,k);
    s.offers[i]=null;if(s.held===k)s.held=null;
    s.notice=product(k)[0]+' acquired.';sound(940,.19);return back();
  }
  if(op==='service'){Club.service(s,s.service);return back()}
  if(op==='borrow'){s.loan={turns:3};s.cash+=10;return back()}
  if(op==='unfit'){s.sights.splice(i,1);return back()}
  if(op==='discard'){s.chalk.splice(i,1);return back()}
  if(op==='sell'){
    const k=s.gear[arg];s.cash+=Math.floor(items[k][2]/2);delete s.gear[arg];delete s.gilded[arg];s.notice=items[k][1]+' sold.';return back();
  }
  if(op==='hold'){s.held=s.held===s.offers[i]?null:s.offers[i];return back()}
  if(op==='shuffle'&&s.cash>=Club.reroll(s)){s.cash-=Club.reroll(s);s.rerolls++;s.notice='';Club.stock(s);return back()}
  return false;
}
$('tools').onclick=toolsView;
$('callBtn').onclick=()=>callView();
document.body.classList.toggle('reduce',!!profile.reduce);

function end(){
  const won=s.phase==='won';
  const best=Math.max(profile.best,s.total);store(key+'-best',best);
  const top=s.log?.reduce((best,r)=>!best||r.points>best.points?r:best,null);
  const highlight=top?.points>0?'<div class="highlight"><small>Best shot · '+top.name+'</small><div>'+top.ids.map(id=>img(id)).join('')+'<strong>+'+top.points.toLocaleString()+'</strong></div></div>':'';
  show('Table '+round()+' · '+s.challenges+' bounties · '+s.shatters+' shattered',won?'Hall champion':'Run over',
    '<p>'+(won?'You beat all six tables.':s.level===2&&!s.balls.find(b=>b.id===8).out?'Blackout required sinking the 8 ball.':s.shots?'You ran out of balls.':'You ran out of shots.')+'</p>'+
    '<div class="recap"><b>'+s.score+' / '+Rules.target(s)+'</b>Table score<b>'+s.total.toLocaleString()+'</b>Run total • Best '+best.toLocaleString()+'</div>'+highlight+
    (won?'<p>Keep your bag and gear for six harder tables.</p>'+act('Continue into Encore','encore'):'')+
    '<div class="endActions">'+act('Shot history','log','secondary')+act('New run','restart',won?'secondary':'primary')+'</div>'+act('Main menu','home','link'),false,false);
}
modal.addEventListener('cancel',e=>{e.preventDefault();close()});
modal.onclick=e=>{
  const action=e.target.closest('button')?.dataset.action;if(!action)return;
  sound(470,.06,.035,680);
  const [op,arg,num]=action.split('-');
  if(action==='home')return home();
  if(hallAction(op,arg,num,action))return;
  if(action==='phoneRules')return conditions();
  if(action==='case')return gear();
  if(action==='collection')return collection();
  if(op==='filter')return collection(arg);
  if(action==='retryRun')return show('Restart · '+Bag.cases[s.kit][0],'Start over?',
    '<p>Deal a fresh rack with this starter bag. Your collection and records stay saved. Your current score, equipment and cash reset.</p><div class="endActions">'+act('Cancel','pause','secondary')+act('Restart run','again')+'</div>');
  if(op==='select'||op==='inspect'){
    inspect=+arg;
    if(op==='select'&&Bag.canEdit(s)){
      if(selected.includes(inspect))selected=selected.filter(n=>n!==inspect);
      else if(selected.length<3)selected.push(inspect);
      else return bagView('Select at most three. Tap a selected ball to release it.');
    }
    return bagView();
  }
  if(action==='redraw'||action==='swap'){
    if(Bag.change(s,selected,action==='swap',Club.rng(s))){
      const previous=selected;selected=[];inspect=Bag.active(s).find(n=>!previous.includes(n)&&n>=12)||s.balls[1].id;
      save();hud();render();sound(670,.18,.07,1020);
      return bagView(action==='swap'?'Positions swapped.':'New draw dealt. The replaced balls are back in reserve.');
    }
    return;
  }
  if(action==='encore'&&s.phase==='won'){
    s.lap++;s.visited=[];s.phase='shop';restock();save();return shop();
  }
  if(op==='draft'&&Bag.draft(s,+arg)){
    inspect=+arg;save();hud();chime();return shop();
  }
  if(op==='tab'){shopTab=arg;return shop()}
  if(op==='bench'){inspect=+arg;return shop()}
  if(action==='cut')return show('Ball bag','Cut '+Bag.name(inspect)+'?','<p>Pay $2 to remove this ball and its upgrade for the rest of the run.</p><div class="endActions">'+act('Cancel','close','secondary')+act('Cut for $2','remove')+'</div>');
  if(action==='pin'||action==='remove'){
    const ok=Bag.manage(s,action==='remove'?'cut':'pin',inspect);
    if(ok){save();hud();sound(960,.24);shop()}
    return;
  }
  if(action==='close')close();
  if(action==='help')help();
  if(action==='log')journal();
  if(action==='audio'){toggleAudio();pause()}
  if(action==='confirm'||action==='restart')return characters();
  if(action==='guide')return guide();
  if(action==='return-bag')return bagView();
  if(action==='pause')pause();
  if(action==='next')return routes();
  if(op==='kit')return startRun(arg,player);
  if(action.startsWith('path')){
    const route=s.options[Number(action.at(-1))];
    if(!s.first)s.level=(s.level+1)%6;
    s.notice='';modal.close();document.activeElement.blur();newTable(route);
  }
};
$('audio').onclick=toggleAudio;$('pauseBtn').onclick=pause;$('how').onclick=help;$('gearBtn').onclick=gear;
$('conditions').onclick=conditions;$('journal').onclick=journal;
$('bagBtn').onclick=openBag;
audioButton();
const sign=$('brand').cloneNode(true);
sign.removeAttribute('id');$('sign').append(sign);
$('home').insertAdjacentHTML('beforeend','<div class="decor" aria-hidden="true">'+[2,12,8,1].map(id=>img(id)).join('')+'</div>');
// Phones set strength independently of aiming. Mouse and keyboard keep the charge/release path.
const compact=matchMedia('(pointer: coarse) and (max-width: 760px), (pointer: coarse) and (max-height: 540px)');
const phone=()=>compact.matches;
let dial=40,steering=null,pressTimer,aimPointer=null,scope,loupePoint=null;
function setPhoneLayout(){
  document.body.classList.toggle('phone',phone());
  if(phone()&&!$('fine')){
    canvas.setAttribute('aria-label','Pool table. Drag to aim, set shot power, then tap Shoot.');
    document.querySelector('.controls').insertAdjacentHTML('beforeend',`
      <div class="handset" id="fine">
        <button type="button" data-turn="-1" aria-label="Aim counterclockwise">‹</button>
        <div id="wheel"><span>Fine aim</span><i></i></div>
        <button type="button" data-turn="1" aria-label="Aim clockwise">›</button>
      </div>
      <label class="handset" id="strength"><span>Power <b id="reading">40%</b></span>
        <input type="range" aria-label="Shot power" min="0" max="100" step="1" value="40" id="dial">
      </label>
      <button type="button" class="handset" id="strike">Shoot</button>`);
    scope=document.createElement('canvas');
    scope.className='handset';scope.id='scope';scope.width=scope.height=232;scope.hidden=true;
    scope.setAttribute('aria-hidden','true');document.querySelector('.board').append(scope);
    const track=$('fine');
    track.onpointerdown=e=>{
      if(steering||!canAdjust()||!e.isPrimary)return;
      e.preventDefault();track.setPointerCapture(e.pointerId);
      const direction=Number(e.target.closest('button')?.dataset.turn)||0;
      steering={id:e.pointerId,x:e.clientX,direction,origin:angle};
      if(direction){
        nudge(direction);
        pressTimer=setTimeout(function repeatStep(){
          if(steering&&canAdjust()){nudge(direction);pressTimer=setTimeout(repeatStep,65)}
        },300);
      }
    };
    track.onpointermove=e=>{
      if(!canAdjust()||e.pointerId!==steering?.id||steering.direction)return;
      const delta=e.clientX-steering.x;
      angle=steering.origin+delta*.00065;
      track.style.setProperty('--shift',delta+'px');hint();render();
    };
    track.onpointerup=track.onpointercancel=track.onlostpointercapture=e=>{if(e.pointerId===steering?.id)stopSteering()};
    track.onclick=e=>{if(e.detail===0&&e.target.dataset.turn&&canAdjust())nudge(Number(e.target.dataset.turn))};
    $('dial').oninput=e=>{
      dial=Number(e.target.value);hint();render();
    };
    $('strike').onclick=()=>{
      if(placement){placement=null;hint();render();return}
      if(!canAdjust()||steering||aimPointer!==null)return;
      charging='mobile';power=dial/100;fire('mobile');
    };
    for(const el of [canvas,track,$('dial')])el.addEventListener('contextmenu',e=>{if(phone())e.preventDefault()});
  }
  if(s.balls&&phone())syncPhone();
}
function canAdjust(){return phone()&&s.phase==='aim'&&!placement&&!modal.open&&!atHome()&&charging===null}
function nudge(dir){
  angle+=dir*Math.PI/1800;
  hint();render();
}
function stopSteering(){
  clearTimeout(pressTimer);steering=null;aimPointer=null;loupePoint=null;
  if(scope)scope.hidden=true;
}
function syncPhone(){
  const locked=s.phase!=='aim'||charging!==null;
  $('strike').disabled=locked;
  $('strike').textContent=placement?'Cancel':s.phase==='roll'?'Rolling…':'Shoot';
  $('dial').disabled=locked||!!placement;
  $('dial').value=dial;
  $('reading').textContent=dial+'%';
  $('strength').style.setProperty('--fill',dial+'%');
  $('strength').classList.toggle('risk',$('powerBtn').classList.contains('glass')&&dial>parseFloat($('powerBtn').style.getPropertyValue('--safe')));
  $('fine').classList.toggle('inactive',locked||!!placement);
}
// An offset crop of the visible table only. No extra prediction data.
function magnify(e){
  const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  if(x<0||y<0||x>rect.width||y>rect.height){scope.hidden=true;return}
  const u=canvas.width/rect.width,span=46*u;
  scope.hidden=false;
  scope.style.left=(x>rect.width/2?8:rect.width-106)+'px';
  scope.style.top=(y>rect.height/2?5:rect.height-103)+'px';
  const c=scope.getContext('2d');
  c.fillStyle='#081a15';c.fillRect(0,0,232,232);
  c.drawImage(canvas,x*u-span/2,y*u-span/2,span,span,0,0,232,232);
  c.beginPath();c.arc(116,116,9,0,2*Math.PI);c.lineWidth=3;c.strokeStyle='white';c.stroke();
}
compact.addEventListener('change',()=>{stopSteering();setPhoneLayout();if(s.balls){hint();render()}});
window.addEventListener('blur',stopSteering);
window.addEventListener('orientationchange',stopSteering);
setPhoneLayout();
Art.cover();
if(s.balls){angle=s.angle;hud();Art.draw(s,s.phase==='aim'?angle:null,0,[],performance.now())}
home();
})();



