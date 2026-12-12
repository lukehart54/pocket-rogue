(function(){
'use strict';
const $=id=>document.getElementById(id), canvas=$('game'),modal=$('modal');
const {tables,items,parts,hazards,charms}=Rules;
const icon=name=>'<svg class="ico" aria-hidden="true"><use href="#'+name+'"/></svg>';
const img=(id,k)=>'<img src="'+Art.icon(id,k)+'" alt="'+(hazards[id]?.[0]||Bag.name(id))+'">';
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
if(s.level===0&&s.phase==='aim'&&s.shots===6&&s.balls?.length===8){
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
let shopTab='sights',selected=[],inspect=null;
const bonus=()=>Rules.has(s,'star')?250:75;
const nameOf=()=>s.route?.name||tables[s.level][0];
const sealOpen=()=>s.balls.some(b=>b.id===8&&b.out);
function riskLabel(id){
  if(id===11&&sealOpen())return 'Unlocked • +250';
  if(Rules.has(s,'key'))return hazards[id][0]+' • Protected';
  return hazards[id][1];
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
  const target=Rules.target(s),shots=Rules.maxShots(s);
  const name=tables[s.level][3]?tables[s.level][0]:nameOf();
  document.querySelector('.scoreboard').classList.toggle('bossTable',!!tables[s.level][3]);
  $('total').textContent=s.total.toLocaleString('en-US');
  $('cash').textContent=money(s.cash);
  $('level').textContent=s.lap?'Encore · '+round():'Table 0'+(s.level+1)+' / 06';
  $('title').textContent=name;
  $('title').classList.toggle('long',name.length>10);
  $('route').innerHTML=repeat(6,i=>'<i class="'+(i%3===2?'boss ':'')+(i===s.level?'here':i<s.level?'past':'')+'">'+(i%3===2?icon('skull'):'')+'</i>');
  $('score').textContent=s.score.toLocaleString('en-US');
  $('score').style.fontSize=s.score>9999?'3cqw':'';
  $('target').textContent=target.toLocaleString('en-US');
  $('progress').style.width=Math.min(100,100*s.score/target)+'%';
  $('left').textContent=s.shots;
  $('shots').innerHTML=repeat(Math.max(s.shots,shots),i=>'<i class="'+(i<s.shots?'':'used')+'"></i>');
  $('mult').textContent=(s.ice?'❄ ':'')+mult(s.combo);
  const draw=Bag.canEdit(s)&&s.redraws<3;
  $('bagBtn').disabled=s.phase!=='aim';
  $('bagBtn').innerHTML='<span class="tray">'+s.balls.slice(1,8).map(b=>'<i class="'+(b.out?'potted':Bag.linkValue(s,b.id)?'linked':'')+'">'+img(b.id,s.mods[b.id])+'</i>').join('')+'</span>'+
    '<span class="bagName">Ball bag <b>'+(draw?(s.redraws?'Redraw $'+Bag.cost(s):'Free redraw'):s.bag.length+' balls')+'</b></span>';
  $('conditions').innerHTML='<span><b>★</b>Star pocket +'+bonus()+icon('arrow')+'</span>'+
    (bounty()?'<span class="bounty"><b>'+(s.paid?'✓':'$')+'</b>'+bounty()[0]+(s.paid?' paid':' +$'+bounty()[2])+'</span>':'')+
    hazardList(s.balls).map(b=>'<span>'+img(b.id)+riskLabel(b.id)+'</span>').join('');
  cueCase();
  spinUI();hint();
}
function hint(){
  const q=s.balls[0],t=Pool.trace(s.balls,q,Math.cos(angle),Math.sin(angle));
  const id=t.target?.id,hazard=Bag.hazard(id)?id:null;
  const glass=id===12&&s.phase==='aim';
  const safe=s.gear.shaft==='rocket'?33:45;
  $('powerBtn').style.setProperty('--safe',safe+'%');
  $('powerBtn').classList.toggle('glass',glass);
  const html=charging!==null?(glass?'Glass · Hard impact costs 1 shot':charging==='key'?'← → adjust · Release to shoot':adjustment?.locked?'Slide to adjust · Release to shoot':'Slide ↔ to fine-tune power'):
    s.phase==='roll'?'Shot in play…':hazard?img(hazard)+riskLabel(hazard):
    glass?img(12)+'Glass · '+(touch?'Hold Power':'Hold')+' to '+(s.level||s.lap?safe:40)+'% · 300 pts':
    Bag.linkValue(s,id)?img(id)+'Straight · +'+Bag.linkValue(s,id)+' base':
    s.level===2&&!sealOpen()?icon('skull')+'Sink the 8 and beat the target':
    Bag.types[id]?img(id)+Bag.name(id)+' · '+(id===23&&s.revived?'Final life':shortEffect[id]):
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
  angle=s.sights.includes('object')?Pool.opening(s.balls):Math.atan2(b.y-q.y,b.x-q.x);
}
function newTable(route=null){
  const balls=route?.balls||Pool.rack(0);
  Rules.start(s,balls,route?{...route,balls:undefined}:null);
  Bag.prepare(s);
  aimDefault();fx=[];strokeFx=null;toast('');save();hud();render();
  if(s.level||s.lap)toast(s.level===2?'Boss · Sink the 8 and score '+Rules.target(s):bounty()[1]+' · +$'+bounty()[2],3000);
}
function save(){
  if(s.phase==='roll'||!s.balls)return;
  Career.record(profile,s);
  store(key,{...s,angle});store(key+'-career',profile);
}
function powerAt(t){
  return adjustment?.locked?adjustment.value:Pool.clamp((t-started)/1300,0,1);
}
function render(){if(!frameId)frameId=requestAnimationFrame(frame)}
function frame(t){
  frameId=0;
  if(modal.open||atHome())return;
  if(charging!==null){
    power=powerAt(t);
    $('power').style.width=power*100+'%';
    $('amount').textContent=Math.round(power*100)+'%';
    $('powerBtn').classList.toggle('caution',power>(s.gear.shaft==='rocket'?.33:.45));
  }
  if(s.phase==='roll'){
    acc+=Math.max(0,Math.min(.08,(t-lastFrame)/1000))*1.48;
    lastFrame=t;
    while(acc>=Pool.DT){
      acc-=Pool.DT;
      if(!Pool.step(s.balls,shot,onEvent)){resolveShot();break;}
    }
  }
  fx=fx.filter(f=>t-f.time<(f.hit?215:1150));
  const forecast=charging!==null?Pool.preview(s,angle,power):null;
  Art.draw(s,s.phase==='aim'?angle:null,power,fx,t,forecast,strokeFx);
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
    const text=!b.id?'Scratch':Bag.hazard(b.id)?hazards[b.id][0]:(b.pocket===s.star?'★ ':'')+(amount>=0?'+':'')+amount;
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
  if(shot.scratch)Pool.respot(s.balls);
  const combo=s.combo;
  const banks=shot.pots.some(b=>b.banks&&Bag.scoring(b.id));
  const phoenix=shot.pots.find(b=>b.id===23);
  if(phoenix&&!s.revived){
    s.revived=true;
    const i=s.balls.indexOf(phoenix);
    s.balls[i]=Pool.ball(23,0,0);Pool.respot(s.balls,s.balls[i]);
  }
  const result=Rules.finish(s,shot.pots,shot.scratch,shot.power,shot.shattered);
  if(phoenix&&s.balls.some(b=>b.id===23&&!b.out))result.notes.push('Phoenix returns');
  if(s.phase==='shop')restock();
  const n=result.count;
  const tags=[...result.notes];
  if(banks)tags.unshift('Bank');
  if(n>1)tags.unshift(n+'-ball combo');
  if(shot.scratch)tags.push(s.gear.core==='safe'?'Ghost save':'Scratch');
  if(!tags.length&&!n)tags.push('Miss');
  const changes=[result.points?(result.points>0?'+':'')+result.points+' pts':'',
    result.extra>0?'+'+result.extra+' shot':'',result.cash?'+$'+result.cash:''].filter(Boolean);
  const summary=[...tags,...changes].join(' · ');
  s.log??=[];
  s.log.push({table:round(),name:nameOf(),summary,raw:result.raw,mult:combo*result.factor,points:result.points,ids:shot.pots.map(b=>b.id)});
  hud();save();toast(summary,2150);
  if(result.points>0){
    $('score').animate([{transform:'scale(1.19)',color:'#fffade'},{transform:'scale(1)'}],{duration:380});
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
    angle=e.shiftKey||!s.sights.includes('object')?raw:Pool.assist(s.balls,raw,e.pointerType==='touch'?10:5);
    hint();render();
  }
}
function begin(source,x){
  if(charging!==null||modal.open||s.phase!=='aim')return;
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
  shot=Pool.strike(s.balls,s.gear,angle,strength,s.spin);
  s.phase='roll';s.shots--;resetPower();hud();sound(350,.14,.23,75,0,'triangle');sound(1020,.05,.1,330);
  acc=0;lastFrame=performance.now();render();
}
canvas.onpointermove=e=>{
  if(!modal.open&&s.phase==='aim'&&charging===null&&(e.pointerType!=='touch'||e.buttons))point(e);
};
for(const el of [canvas,$('powerBtn')]){
  el.onpointerdown=e=>{
    if(e.button===2){resetPower();return}
    if(e.button!==0||modal.open||s.phase!=='aim'||charging!==null)return;
    el.setPointerCapture(e.pointerId);
    if(el===canvas){point(e);if(e.pointerType==='touch')return;}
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
  el.onpointerup=e=>{if(e.button===0)fire(e.pointerId)};
  el.onpointercancel=el.onlostpointercapture=e=>{if(charging===e.pointerId)resetPower()};
  el.oncontextmenu=e=>e.preventDefault();
}
window.addEventListener('blur',()=>{if(charging!==null)resetPower()});
window.addEventListener('keydown',e=>{
  if(modal.open||atHome())return;
  if(e.code==='KeyB'&&!e.ctrlKey&&!e.metaKey&&!e.repeat){openBag();return}
  if(['KeyZ','KeyX','KeyC'].includes(e.code)&&!e.ctrlKey&&!e.metaKey)setSpin(['KeyZ','KeyX','KeyC'].indexOf(e.code)-1);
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
  modal.className=wide?'wide':'';
  modal.innerHTML=(closable?act(icon('close'),'close','x'):'')+'<div class="kicker">'+tag+'</div><h2 id="heading">'+title+'</h2>'+inside;
  if(!modal.open)modal.showModal();
  const x=modal.querySelector('.x');if(x)x.setAttribute('aria-label','Close');
  modal.scrollTop=0;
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
    '<div class="stack">'+act('Resume','close')+act('Main menu','home','secondary')+act('Restart run','retryRun','secondary')+act('How to play','help','secondary')+act('Sound '+(muted?'off':'on'),'audio','link')+'</div>');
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
    risks.map(b=>'<div class="risk">'+img(b.id)+'<div><h3>'+hazards[b.id][0]+'</h3><p>'+hazards[b.id][2]+'</p></div></div>').join('')+
    (risks.length?'<p>Touching hazards is safe. Only pocketing them triggers their effect.</p>':'')+
    (s.route?.reward?'<h3>Reward for clearing</h3>'+charmRow(s.route.reward):'')+
    s.charms.map(charmRow).join('')+'</div>'+act('Back to table','close'));
}
function help(){
  show('Pocket Rogue','How to play',
    '<div class="copy"><h3>Build a ball bag</h3><p>Draw seven balls each table. Open Ball bag (B) to inspect them. Before shooting, redraw up to three or swap two positions. The first redraw is free, then $2 and $3. One swap is free. Required balls are reserved.</p>'+
    '<h3>Beat six tables</h3><p>Meet each target before you run out of shots or balls. Blackout also requires the 8. Win to unlock Encore with your current build and higher targets.</p>'+
    '<h3>Line up a shot</h3><p>Move the mouse to aim. Hold the left button to build power, then release. Press Esc to cancel. On touch, drag on the felt to aim, then hold and release Power.</p>'+
    '<p>Slide horizontally while holding to pause charging and fine-tune power. Glass pays 300 but shatters on a hard collision, costing an extra shot. Try 40% for the opening pot. Broken glass returns to your bag next table.</p>'+
    '<h3>Unlock predictions</h3><p>Start with a short aim line. Buy sights in the shop to reveal the cue landing, blue rail rebounds and gold object paths while charging. Tracer also helps align shots. Shift bypasses alignment.</p>'+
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
    (Bag.types[id]?.[2]||(id===8?'Required at Blackout. Unlocks the violet Seal.':'Classic ball. Takes any ball upgrade.'))+
    (mod?'<br><b>'+mod[1]+'</b> · '+mod[3]:'')+'</p></div></div>';
}
function ballChoice(id,action,active=false,disabled=false,label=''){
  return act(img(id,s.mods[id])+'<span>'+Bag.name(id)+'</span><em>'+(label||Bag.value(s,id)+' pts')+'</em>',action+id,'token'+(active?' selected':''),disabled);
}
function openBag(){
  if(s.phase!=='aim'||charging!==null)return;
  selected=[];inspect=Bag.active(s).find(id=>id>=12)||s.balls[1].id;bagView();
}
function bagView(message=''){
  const edit=Bag.canEdit(s),other=Bag.reserve(s);
  const rack=s.balls.slice(1,8).map(b=>ballChoice(b.id,'select-',selected.includes(b.id),false,
    b.shattered?'Shattered':b.out?'Potted':Bag.linkValue(s,b.id)?'+'+Bag.linkValue(s,b.id)+' straight':s.locks.includes(b.id)?'Reserved':'')).join('');
  const reserve=other.map(id=>ballChoice(id,'inspect-',inspect===id)).join('');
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
  show('New run · Choose your starter','Pick a bag','<p>Each bag includes balls 1–8 and four specials. Starting a run resets your score, cash and equipment.</p><div class="trio">'+cards+'</div>'+act('Cancel','close','link'),true);
}
function restock(){
  s.offers=Rules.stock(s);s.options=Rules.choices(s,Pool);
  shopTab=s.sights.length<3?'sights':'gear';
  Bag.rollDraft(s);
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
  if(s.balls)save();
  modal.close();
  document.body.classList.add('lobby');
  const resume=s.balls&&s.phase!=='lost';
  const label=s.phase==='won'?'View victory':s.phase==='shop'?'Continue in shop':'Continue';
  $('mainActions').innerHTML=(resume?act(icon('play')+'<span>'+label+'</span><small>Table '+round()+' · '+s.total.toLocaleString()+' pts</small>','continue','homePlay'):'')+
    act((resume?'':icon('play'))+'New run','new',resume?'homeNew':'homePlay')+
    '<div class="homeLinks">'+act(icon('grid')+'Collection','collection','homeLink')+act(icon('trophy')+'Records','records','homeLink')+'</div>'+
    '<div class="homeTools">'+act(icon('book')+'How to play','help','plain')+act(icon(muted?'mute':'sound')+(muted?'Sound off':'Sound on'),'sound','plain')+'</div>';
  $('personal').innerHTML=icon('trophy')+'Personal best <b>'+profile.best.toLocaleString()+'</b>';
}
function gearPart(gear,slot){
  const part=parts[slot],item=items[gear[slot]];
  const title=item?.[1]||part[1],desc=item?.[3]||part[2];
  return '<div class="part '+(item?'special':'')+'"><img src="'+Art.equipment(gear,slot)+'" alt=""><div><small>'+part[0]+'</small><strong>'+title+'</strong><p>'+desc+'</p></div></div>';
}
function cueCase(){
  $('gearBtn').innerHTML='<div class="labels"><span class="eyebrow">Cue case</span><span class="count">'+s.sights.length+' sights · '+s.charms.length+' charms</span>'+icon('arrow')+'</div>'+
    '<div class="loadout">'+Object.keys(parts).map(slot=>gearPart(s.gear,slot)).join('')+'</div>';
}
function gear(){
  const extra=Object.entries(s.mods).map(([id,k])=>'<div class="attachment">'+img(+id,k)+'<p><b>'+Bag.name(+id)+' · '+items[k][1]+'</b><br>'+items[k][3]+'</p></div>').join('');
  const lenses=Object.entries(Bag.sights).map(([k,v])=>'<div class="lens '+(s.sights.includes(k)?'fitted':'')+'">'+icon(s.sights.includes(k)?'check':'lock')+v[0]+'</div>').join('');
  show(Bag.cases[s.kit][0]+' · Table '+round(),'Cue case',
    '<div class="displayCase"><div class="rackCue">'+img(0,s.gear.core)+'<img src="'+Art.equipment(s.gear)+'" alt="Assembled cue"></div>'+
    '<div class="partsGrid">'+Object.keys(parts).map(slot=>gearPart(s.gear,slot)).join('')+'</div>'+
    '<div class="lenses">'+lenses+'</div>'+
    (s.sights.length?s.sights.map(k=>'<p class="lensText"><b>'+Bag.sights[k][0]+'</b> · '+Bag.sights[k][2]+'</p>').join(''):'<p class="lensText">Install sights in the Pro Shop to reveal shot predictions.</p>')+
    (s.charms.length?'<h3>Charms</h3>'+s.charms.map(charmRow).join(''):'')+
    (extra?'<h3>Ball finishes</h3>'+extra:'')+'</div>'+
    '<div class="endActions">'+act('Collection','collection','secondary')+act(s.phase==='shop'?'Back to shop':'Back to table','close')+'</div>',true);
}
function collectArt(item){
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
    const info=unlocked(i.key)?i.desc:({parts:'Equip this part from the gear shop.',mods:'Apply this finish to a ball.',sights:'Install this sight in the shop.',charms:'Clear a high-risk rack to claim this charm.',balls:'Draft this ball or pick its starting bag.'}[i.group]);
    return '<article class="find '+(unlocked(i.key)?'known':'unknown')+'"><div class="findArt">'+(unlocked(i.key)?collectArt(i):icon('lock'))+'</div><div><small>'+ (parts[i.slot]?.[0]||Career.groups[i.group])+'</small><h3>'+name+'</h3><p>'+info+'</p></div></article>';
  }).join('');
  const intro=found.length?'Your discoveries stay here across runs. Each new run starts with fresh equipment.':'Start a run to discover your first four special balls. Browse the categories to see how to find more.';
  show(found.length+' of '+entries.length+' discovered','Collection','<div class="catalog"><div class="shelf"><i style="width:'+found.length/entries.length*100+'%"></i></div><p>'+intro+'</p><div class="tabs">'+tabs+'</div><div class="finds">'+cards+'</div></div>'+act('Back','close','link'),true);
}
function records(){
  const stats=[['Best run',profile.best],['Best shot',profile.bestShot],['Best table',profile.bestTable],['Most tables cleared',profile.deepest],['Runs started',profile.runs],['Runs won',profile.wins],['Balls potted',profile.pots],['Biggest multi-pot',profile.multi],['Shots taken',profile.shots],['Bounties paid',profile.bounties]];
  const bars=stats.map(([label,value])=>'<div><strong>'+value.toLocaleString()+'</strong><small>'+label+'</small></div>').join('');
  const runs=profile.recent.map(r=>'<tr><td>'+Bag.cases[r.kit][0]+'</td><td>'+r.status+'</td><td>'+r.clears+'</td><td>'+r.best.toLocaleString()+'</td><td>'+r.score.toLocaleString()+'</td></tr>').join('');
  show('Saved in this browser','Personal records','<div class="statGrid">'+bars+'</div>'+
    (runs?'<h3 class="logHead">Recent runs</h3><table class="history"><thead><tr><th>Bag</th><th>Result</th><th>Clears</th><th>Best shot</th><th>Score</th></tr></thead><tbody>'+runs+'</tbody></table>':'<p>Your first run will appear here.</p>')+act('Back','close','link'),true);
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
  if(action==='new')cases();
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
  return '<svg class="sightArt" viewBox="0 0 170 88" aria-hidden="true"><g stroke="currentColor" fill="none" stroke-width="2.3" stroke-linecap="round">'+lines[k]+'<circle cx="20" cy="'+(k==='object'?60:68)+'" r="9" fill="currentColor"/></g></svg>';
}
function sightsView(){
  return '<div class="trio">'+Object.entries(Bag.sights).map(([k,[name,price,desc]])=>{
    const owned=s.sights.includes(k);
    return '<article>'+sightArt(k)+'<h3>'+name+'</h3><p>'+desc+'</p>'+
      act(owned?'Installed':'Install · $'+price,'sight-'+k,'secondary',owned||s.cash<price)+'</article>';
  }).join('')+'</div><div class="sightStatus">'+s.sights.length+' / 3 installed · '+(s.sights.length===3?'Full shot preview unlocked':'Combine all three to reveal the entire shot while charging.')+'</div>';
}
function offersView(){
  const cards=s.offers.map((k,i)=>{
    if(!k)return '<article class="sold">'+icon('check')+' Equipped</article>';
    const [slot,name,price,desc]=items[k],old=items[s.gear[slot]];
    const pic=slot==='core'||slot==='ball'?img(slot==='core'?0:8,k):'<img src="'+Art.equipment({[slot]:k},slot)+'" alt="">';
    return '<article><small>'+ (slot==='ball'?'Ball upgrade':parts[slot][0])+'</small><div class="pic '+slot+'">'+pic+'</div><h3>'+name+'</h3><p>'+desc+'</p><small class="replace">'+(old?'Replaces '+old[1]:slot==='ball'?'Choose from your bag':'')+'</small>'+act((slot==='ball'?'Choose':'Equip')+' • $'+price,'buy'+i,'secondary',s.cash<price)+'</article>';
  }).join('');
  return '<div class="cards">'+cards+'</div>';
}
function workshop(){
  if(!s.bag.includes(inspect))inspect=s.pin||s.bag.find(id=>id>=12)||8;
  const pinned=inspect===s.pin;
  const controls=act(pinned?'Unpin':'Pin · $3','pin','secondary',!pinned&&s.cash<3)+
    act(s.cut?'Cut used':'Cut · $2','cut','secondary',s.cut||inspect===8||pinned||s.bag.length<=8||s.cash<2);
  return '<div class="bench">'+details(inspect)+'<div class="bagActions">'+controls+'</div></div>'+
    '<div class="tokens reserve">'+s.bag.map(id=>ballChoice(id,'bench-',id===inspect,false,s.pin===id?'Pinned':'')).join('')+'</div>'+
    '<p class="sightStatus">Pin one guaranteed draw for the run or cut one ball per shop to improve your odds. Keep at least eight, including the 8 ball.</p>';
}
function shop(){
  if(!s.options){s.options=Rules.choices(s,Pool);save()}
  if(s.draft?.length)return reward();
  const level=(s.level+1)%6,[next,,,rule]=tables[level],cost=2+s.rerolls;
  const tabs=[['sights','Shot sights'],['gear','Gear'],['bench','Ball bag']].map(([k,v])=>act(v,'tab-'+k,'tab'+(shopTab===k?' current':''))).join('');
  show('Cleared · '+s.score.toLocaleString()+' points · +$'+s.earned,'The Pro Shop',
    '<div class="shopbar"><div class="tabs">'+tabs+'</div><div class="balance">'+
    (shopTab==='gear'?act(icon('retry')+' Reroll $'+cost,'reroll','link',s.cash<cost):'')+icon('coins')+' $'+s.cash+'</div></div>'+
    (s.route?.reward?'<p class="perk">✦ Earned '+charms[s.route.reward][0]+' · '+charms[s.route.reward][1]+'</p>':'')+
    (shopTab==='sights'?sightsView():shopTab==='bench'?workshop():offersView())+
    '<div class="next"><div><small>Next • Table '+(s.history.length+1)+'</small><h3>'+(rule?next+' • ':'')+s.options[0].goal+' pts'+(level<5?' and up':'')+'</h3>'+(rule?'<p>'+rule+'</p>':'')+'</div>'+act('Cue case','case','link')+act('Main menu','home','link')+act('Choose rack '+icon('arrow'),'next')+'</div>',true,false);
}
function routes(){
  const level=(s.level+1)%6,boss=tables[level][3];
  const cards=s.options.map(route=>{
    const risks=hazardList(route.balls).map(b=>'<span>'+img(b.id)+hazards[b.id][1]+'</span>').join('');
    return '<article class="option '+(route.high?'high':'')+'"><div><small>'+(level===5?'Finale':route.high?'High risk':'House')+'</small><b>'+route.goal.toLocaleString()+' pts</b></div>'+
    '<h3>'+route.name+'</h3><img class="mini" alt="'+route.name+' rack preview" src="'+Art.mini(route)+'">'+
    '<div class="dangers">'+risks+'</div>'+(route.reward?charmRow(route.reward):level<5?'<p>'+(route.high?'Clear for an extra $6.':'Lower target, one hazard. Standard payout on clear.')+'</p>':'')+
    act('Draw seven · '+route.name,'path'+s.options.indexOf(route),route.high?'primary':'secondary')+'</article>';
  }).join('');
  show('Table '+(s.history.length+1)+' · Draw after choosing',boss?tables[level][0]:'Choose your rack',
    (boss?'<p>'+boss+'</p>':'')+'<div class="paths">'+cards+'</div>'+act('Back to shop','close','link'),true);
}
function choose(i){
  const item=items[s.offers[i]];
  show('Ball upgrade • $'+item[2],item[1],'<p>'+item[3]+'</p><p>Pick a ball from your bag. This replaces its previous upgrade.</p><div class="tokens reserve">'+s.bag.map(n=>
    ballChoice(n,'apply-'+i+'-',false,s.mods[n]===s.offers[i],s.mods[n]?items[s.mods[n]][1]:'')).join('')+'</div>'+act('Back to shop','close','link'),true);
}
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
  if(action==='case')return gear();
  if(action==='collection')return collection();
  if(op==='filter')return collection(arg);
  if(action==='retryRun')return show('Restart · '+Bag.cases[s.kit][0],'Start over?',
    '<p>Deal a fresh rack with this starter bag. Your collection and records stay saved. Your current score, equipment and cash reset.</p><div class="endActions">'+act('Cancel','pause','secondary')+act('Restart run','kit-'+s.kit)+'</div>');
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
    if(Bag.change(s,selected,action==='swap')){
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
  if(action==='pin'||action==='remove'||op==='sight'){
    const ok=op==='sight'?Bag.buySight(s,arg):Bag.manage(s,action==='remove'?'cut':'pin',inspect);
    if(ok){save();hud();sound(960,.24);shop()}
    return;
  }
  if(action==='close')close();
  if(action==='help')help();
  if(action==='log')journal();
  if(action==='audio'){toggleAudio();pause()}
  if(action==='confirm'||action==='restart')return cases();
  if(action==='guide')return guide();
  if(action==='return-bag')return bagView();
  if(action==='pause')pause();
  if(action==='next')return routes();
  if(op==='kit'||action.startsWith('path')){
    clearTimeout(resumeTimer);
    document.body.classList.remove('lobby');shot=null;acc=0;
    const route=op==='kit'?null:s.options[Number(action.at(-1))];
    if(op==='kit')s=Rules.create(arg);else s.level=(s.level+1)%6;
    modal.close();document.activeElement.blur();newTable(route);return;
  }
  if(action==='reroll'&&s.cash>=2+s.rerolls){
    s.cash-=2+s.rerolls++;s.offers=Rules.stock(s);save();hud();shop();
  }
  if(action.startsWith('buy')||op==='apply'){
    const i=op==='apply'?+arg:Number(action.at(-1));
    if(op!=='apply'&&items[s.offers[i]][0]==='ball')return choose(i);
    if(Rules.buy(s,i,+num)){sound(960,.2);save();hud();shop()}
  }
};
$('audio').onclick=toggleAudio;$('pauseBtn').onclick=pause;$('how').onclick=help;$('gearBtn').onclick=gear;
$('conditions').onclick=conditions;$('journal').onclick=journal;
$('bagBtn').onclick=openBag;
audioButton();
const sign=$('brand').cloneNode(true);
sign.removeAttribute('id');$('sign').append(sign);
$('home').insertAdjacentHTML('beforeend','<div class="decor" aria-hidden="true">'+[2,12,8,1].map(id=>img(id)).join('')+'</div>');
Art.cover();
if(s.balls){angle=s.angle;hud();Art.draw(s,s.phase==='aim'?angle:null,0,[],performance.now())}
home();
})();



