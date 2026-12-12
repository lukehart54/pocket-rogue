(function(root){
'use strict';
const Bag=root.Bag||require('./bag.js').Bag;
const tables=[
  ['The Opener',425,6],
  ['Side Street',575,6],
  ['Blackout',775,6,'Sink the 8 ball AND reach the target.'],
  ['High Stakes',1050,6],
  ['The Hustle',1350,6],
  ['Last Call',1750,5,'Start with five base shots. Miss once and your combo resets, even with a Velvet Grip.']
];
const parts={
  tip:['Tip','Chalk Tip','Standard pocket openings.'],
  shaft:['Shaft','Maple Shaft','Standard shot strength.'],
  grip:['Grip','Leather Grip','Combo grows by 0.5 per scoring shot.'],
  core:['Cue ball','Ivory','Standard bounce and roll.']
};
const items={
  wide:['tip','Pocket Magnet',5,'Object balls drop from farther out.'],
  bank:['tip','Brass Tip',5,'Bank bonus rises from 50 to 180 points.'],
  spark:['tip','Hot Chalk',6,'Add 35 base points to every pot.'],
  rocket:['shaft','Break Stick',4,'25% more speed and +75 points on pots hit at 90% power or higher.'],
  twin:['shaft','Twin Peaks',4,'Double the total score of multi-ball shots.'],
  open:['shaft','Quick Draw',5,'The first scoring shot each table earns 200 extra points.'],
  streak:['grip','Velvet Grip',4,'Keep your combo on misses, except at Last Call.'],
  combo:['grip','Chain Link',6,'Combo grows by 1 instead of 0.5.'],
  base:['grip','High Roller',6,'Start and reset at ×1.5 combo.'],
  stop:['core','Anchor',4,'Stop on contact with Center spin. +30 points per pot.'],
  draw:['core','Backspin',4,'Extra draw after contact. +70 points per pot if you avoid a scratch.'],
  safe:['core','Ghost',4,'Scratches never break your combo. +100 points for a scoring scratch.'],
  gold:['ball','Gilded',3,'Earn $3 each time this ball drops.'],
  ruby:['ball','Ruby',4,'This ball is worth 150 extra base points.'],
  echo:['ball','Echo',5,'This ball doubles the score of the entire shot.'],
  pearl:['ball','Pearl',4,'Pocket this ball to gain an extra shot.']
};
const hazards={
  26:['Curse','Lose 150 points','A Black Market curse takes a spot in your rack. Sink it and lose 150 points and your combo. Redraw it or cut it at the ball bench.'],
  9:['Hex','Bank or lose 125','A direct pot costs 125 points and breaks your combo. Bounce the skull off a cushion first to score 150 base points instead.'],
  10:['Fuse','Pair or lose a shot','Sink the timer with any numbered ball to gain one shot. Sink it alone and lose one extra shot.'],
  11:['Seal','Sink the 8 first','Pocket this lock before the 8 ball and lose half your table score. After the 8, or on the same shot, it pays 250 base points.']
};
const charms={
  cat:['Nine Lives','Start each remaining table with an extra shot.'],
  heart:['Second Wind','First miss each table keeps your combo and refunds a shot.'],
  star:['North Star','Star pocket bonus rises from 75 to 250.'],
  key:['Skeleton Key','All hazard penalties are cancelled. Keep their rewards.'],
  eight:['Lucky Eight','The 8 ball doubles your shot score.'],
  diamond:['Cut Diamond','Gain 100 base points per banked numbered ball.'],
  sun:['Daybreak','Gain 80 base points per numbered ball when using Follow.'],
  moon:['Night Shift','Gain 80 base points per numbered ball when using Draw.']
};
const has=(s,k)=>s.charms.includes(k);
const baseTarget=(level,lap=0)=>tables[level][1]+lap*(1300+level*200);
const target=s=>s.route?.goal||baseTarget(s.level,s.lap);
const maxShots=s=>tables[s.level][2]+Number(has(s,'cat'))-Number(s.player==='hustler')-Number(!!s.tax)+Number(!!s.spare);
function choices(s,pool,rand=Math.random){
  const level=(s.level+1)%6, final=level===5;
  const options=pool.layouts.map((_,i)=>i).filter(i=>i&&!s.visited.includes(i));
  const take=list=>list.splice(Math.floor(rand()*list.length),1)[0];
  const rewards=Object.keys(charms).filter(k=>!has(s,k));
  const risk=[9,10,11],a=take(risk),b=take(risk);
  return [0,1].map(i=>{
    const layout=take(options);
    const danger=final?[i?a:b, risk[0]]:i?[a,b]:[b];
    return {layout,name:pool.layouts[layout][0],balls:pool.deal(layout,danger,rand),
      star:Math.floor(rand()*6),goal:baseTarget(level,s.lap)+(i&&!final?75*(level||1):0),
      reward:i&&!final&&rewards.length?take(rewards):null,high:!!i&&!final};
  });
}
function create(kit='classic'){
  return Bag.init({kit,level:0,cash:0,total:0,gear:{},mods:{},history:[],charms:[],visited:[]});
}
function base(s){return s.wild?.includes('tide')?2: s.gear.grip==='base'?1.5:1}
function start(s,balls,route=null) {
  s.route=route;
  if(route)s.visited.push(route.layout);
  Object.assign(s,{phase:'aim',score:0,combo:base(s),shots:maxShots(s),balls,offers:[],earned:0,
    rerolls:0,star:route?.star??4,spin:0,insured:true,options:null,last:null,
    bounty:null,clean:0,played:0,ice:false,revived:false,lastBase:0,cut:false,lastNumber:0,links:0});
}
function goal(s){
  return s.score>=target(s) && (s.level!==2||s.balls.find(b=>b.id===8).out);
}
function award(s,pots,scratch,power){
  const g=s.gear, numbered=pots.filter(b=>Bag.scoring(b.id)),count=numbered.length;
  let raw=0,cash=0,extra=0,factor=1,penalty=0,broken=false;
  const notes=[];
  const protectedShot=has(s,'key');
  const straight=Bag.straight(s,numbered);
  if(straight.bonus){raw+=straight.bonus;notes.push('Straight +'+straight.bonus)}
  const eight=s.balls.some(b=>b.id===8&&b.out)||numbered.some(b=>b.id===8);
  for(const b of numbered){
    raw+=Bag.value(s,b.id);
    switch(b.id){
      case 13:cash+=3;break;
      case 16:raw+=has(s,'star')?250:75;break;
      case 17:raw+=95*b.banks;break;
      case 18:if(power<=.45)raw+=180;break;
      case 19:if(count>1)factor*=2;break;
      case 20:if(s.shots<=1)raw+=280;break;
      case 21:raw+=Math.min(s.lastBase,450);break;
      case 24:if(s.spin)raw+=140;else cash+=2;break;
      case 25:raw+=40*s.balls.filter(v=>v.id>=12&&v.id<26&&!v.out).length;break;
    }
    if(b.id===8&&has(s,'eight'))factor*=2;
    if(b.banks)raw+=(g.tip==='bank'?180:50)+(has(s,'diamond')?100:0);
    if((s.spin===1&&has(s,'sun'))||(s.spin===-1&&has(s,'moon')))raw+=80;
    if(b.pocket===s.star||(s.wild?.includes('doubleStar')&&b.pocket===5-s.star)){
      const bonus=has(s,'star')?250:75;
      raw+=bonus;notes.push('Star +'+bonus);
    }
    if(g.tip==='spark')raw+=35;
    if(g.shaft==='rocket'&&power>=.9)raw+=75;
    if(g.core==='stop')raw+=30;
    if(g.core==='draw'&&!scratch)raw+=70;
    switch(s.mods[b.id]){
      case 'gold':cash+=3;break;
      case 'echo':factor*=2;break;
      case 'ruby':raw+=150;break;
      case 'pearl':extra++;break;
    }
  }
  for(const b of pots.filter(b=>Bag.hazard(b.id))){
    if(b.id===9&&b.banks){raw+=150;notes.push('Hex bank +150')}
    else if(b.id===10&&count){extra++;notes.push('Fuse saved')}
    else if(b.id===11&&eight){raw+=250;notes.push('Seal +250')}
    else if(protectedShot)notes.push('Key saved');
    else if(b.id>=26){penalty+=150;broken=true;notes.push('Curse −150')}
    else if(b.id===9){penalty+=125;broken=true;notes.push('Hex −125')}
    else if(b.id===10){extra--;notes.push('Fuse −1 shot')}
    else if(b.id===11){penalty+=Math.ceil(s.score/2);notes.push('Seal −50%')}
  }
  if(count&&scratch&&g.core==='safe')raw+=100;
  if(count&&!s.score&&g.shaft==='open')raw+=200;
  if(count>1)factor*=count*(g.shaft==='twin'?2:1);
  if(s.sights.includes('blind'))factor*=1.75;
  if(s.player==='purist')factor*=1.5;
  if(s.legend)raw+=100*count;
  raw+=30*count*Object.keys(s.gilded||{}).length;
  if(straight.bonus&&s.relics?.includes('mirror'))cash+=3;
  if(count>1&&s.wild?.includes('wind'))extra++;
  if(s.called&&numbered.some(b=>s.called.id===b.id&&s.called.pocket===b.pocket&&(!s.called.bank||b.banks))){
    cash+=s.called.prize;notes.push('Called it!');
  }
  const points=Math.max(-s.score,Math.round(raw*s.combo*factor)-penalty);
  return {points,cash,extra,raw,factor,broken,notes,count};
}
function finish(s,pots,scratch,power,shattered=0){
  const result=award(s,pots,scratch,power);
  Bag.settle(s,result,pots,scratch,power,shattered);
  if(s.active?.includes("goldDust"))result.cash*=3;
  const insured=has(s,'heart')&&s.insured&&!result.raw;
  if(insured){s.insured=false;result.extra++;result.notes.push('Second Wind')}
  const missResets=!result.raw&&(s.gear.grip!=='streak'||s.level===5);
  const risk=scratch?s.gear.core!=='safe':missResets;
  const freeze=s.ice&&!result.broken&&risk&&!insured;
  if(freeze){s.ice=false;result.notes.push('Frost save')}
  if(pots.some(b=>b.id===15)){s.ice=true;result.notes.push('Frost ready')}
  if(pots.some(b=>b.id===14))result.notes.push('Bloom +75');
  s.played++;
  s.score+=result.points;s.total+=result.points;s.cash+=result.cash;
  s.shots=Math.max(0,s.shots+result.extra);
  if(result.broken||(!insured&&!freeze&&scratch&&s.gear.core!=='safe'))s.combo=base(s);
  else if(result.raw)s.combo+=s.gear.grip==='combo'?1:.5;
  else if(!insured&&!freeze&&risk)s.combo=base(s);
  s.star=[1,2,5,0,3,4][s.star];
  if(goal(s)){
    s.earned=6+s.shots*(s.relics?.includes('watch')?3:1)+(s.route?.high&&!s.route?.reward?6:0);s.cash+=s.earned;
    if(s.route?.reward)s.charms.push(s.route.reward);
    s.history.push(s.score);
    s.phase=s.level===5?'won':'shop';
  }else if(!s.shots||s.balls.slice(1).every(b=>b.out||b.id===10||b.id>=26))s.phase='lost';
  else s.phase='aim';
  return result;
}
function stock(s,rand=Math.random){
  const pick=a=>a[Math.floor(rand()*a.length)];
  const keys=Object.keys(items).filter(k=>!Object.values(s.gear).includes(k));
  const options=slot=>keys.filter(k=>items[k][0]===slot);
  const cue=['tip','shaft','grip'],one=pick(cue);
  const offers=[pick(options(one)),pick(options(pick(cue.filter(k=>k!==one)))),pick(options('core')),pick(options('ball'))];
  return offers.map((id,i)=>{
    const a=items[id][0];
    const others=options(a).filter(k=>k!==id);
    return s.offers[i]===id&&others.length?pick(others):id;
  });
}
function buy(s,idx,num){
  const id=s.offers[idx],item=items[id];
  if(!item||s.phase!=='shop'||s.cash<item[2])return false;
  if(item[0]==='ball'){
    if(!s.bag.includes(num)||s.mods[num]===id)return false;
    s.mods[num]=id;
  }else s.gear[item[0]]=id;
  s.offers[idx]=null;s.cash-=item[2];return true;
}
root.Rules={baseTarget,charms,hazards,choices,target,maxShots,has,tables,items,parts,base,create,start,goal,award,finish,stock,buy};
})(typeof window==='undefined'?module.exports:window);
