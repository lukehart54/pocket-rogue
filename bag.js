(function(root){
'use strict';
// IDs 9–11 are table hazards. The bag holds unique, upgradeable balls.
const types={
  12:['Glass',300,'Shatters on hard impact. Lose 1 extra shot. Aim for 45% power or less.','#81ebff','◆'],
  13:['Mint',80,'Earn $3 when pocketed. Spend it on gear or a redraw.','#56dda1','$'],
  14:['Bloom',100,'Permanently gains 75 base points each time you sink it this run.','#ffa8df','✿'],
  15:['Frost',125,'Protect your combo from the next miss or scratch this table.','#98caff','❄'],
  16:['Solar',120,'Triggers the star bonus in any pocket. Double that bonus in the actual star.','#ff9a37','☀'],
  17:['Ricochet',90,'Add 95 base points per cushion bounce, on top of the bank bonus.','#e3b067','↯'],
  18:['Feather',120,'Add 180 base points at 45% power or less.','#bcffbe','☁'],
  19:['Nova',100,'Double the entire shot if another scoring ball drops with it.','#ff769a','✸'],
  20:['Eclipse',140,'Triple its base value with two shots or fewer left before firing.','#c8a8ff','☾'],
  21:['Echo Bell',80,'Add the base points of your previous shot this table, up to 450.','#fed87c','♪'],
  22:['Iron',260,'Twice the mass. Harder to move, plows through lighter balls.','#acb9c9','⬢'],
  23:['Phoenix',145,'Returns to the felt once per table after being pocketed.','#ff805e','♨'],
  24:['Gyro',115,'Gain 140 base points with Draw or Follow. Center earns $2 instead.','#7be7ec','↻'],
  25:['Crown',130,'Gain 40 base points for every special ball still on the felt.','#ffe38b','♛']
};
const sights={
 eagle:['Eagle Eye',0,'Extend the basic aiming line.'],
 shadow:['Ghost Ball',0,'See the cue ball at first contact.'],
 rail:['Rail Reader',1,'Preview the first bounce off a cushion.'],
 object:['Tracer',1,'See initial object paths and get subtle aim assistance.'],
 cue:['Cue Compass',2,'See the final cue position and potential scratches.'],
 shark:['Shark Eyes',2,'Highlight scoring balls with open pocket lines.'],
 fortune:['Fortune Teller',1,'See the next five balls in your redraw queue.'],
 sixth:['Sixth Sense',2,'Warn of scratches while charging.'],
 glass:['Glass Whisperer',0,'Check if Glass will shatter as you charge.'],
 geo:['Geometer',3,'Trace every cushion rebound.'],
 clair:['Clairvoyance',4,'Simulate the complete shot while charging.'],
 tunnel:['Tunnel Vision',1,'See complete object paths. Hides all cue forecasts.',true],
 midnight:['Midnight Vision',2,'Full preview on your final shot only.',true],
 loaded:['Loaded Eyes',1,'Pay $1 in the chalk tray to preview one shot.',true],
 fragile:['Fragile Lens',3,'Full previews until your first scratch.',true],
 overclock:['Overclocked Optics',2,'Full previews below 50% power only.',true],
 borrowed:['Borrowed Sight',1,'Full previews for three shots, then this breaks.',true],
 blind:['Blind Faith',2,'Disable every guide and chalk preview for ×1.75 score.',true]
};
const bounties=[
  ['Soft touch','Score at 45% power or less',3],
  ['Off the rail','Bank a scoring ball',4],
  ['Seeing stars','Pot in the star pocket',4],
  ['Double down','Sink two scoring balls in one shot',5],
  ['Clean pair','Score twice in a row without scratching',3],
  ['Spin doctor','Score with Draw or Follow',3],
  ['Heavy hitter','Score at 80% power or more',3]
];
const cases={
  classic:['Glass House',[12,13,14,15],0,'Open with Glass. Play softly, grow Bloom and build a cash reserve.'],
  hustle:['Rail Club',[17,19,22,20],1,'Open with Ricochet. Chase banks, heavy collisions and multi-ball shots.'],
  spin:['Night Shift',[24,18,21,23],5,'Open with Gyro. Use spin, repeat scoring shots and bring Phoenix back.']
};
const starter=(kit='classic')=>[1,2,3,4,5,6,7,8,...cases[kit][1]];
const hazard=id=>(id>=9&&id<=11)||id>=26;
const scoring=id=>id>0&&!hazard(id);
const name=id=>id>=26?'Curse':types[id]?.[0]||'Ball '+id;
function value(s,id){
  if(id>=26)return -150;
  return (types[id]?.[1]??(id===8?150:100))+(id===14?(s.growth||0):0);
}
function init(s){
  s.kit??='classic';s.bag??=starter(s.kit);s.sights??=[];s.growth??=0;s.lap??=0;s.log??=[];
  s.challenges??=0;s.shatters??=0;
  return s;
}
function shuffle(arr,rand=Math.random){
  const a=arr.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function prepare(s,rand=Math.random){
  init(s);
  const lock8=s.level===2||s.balls.some(b=>b.id===11)||s.charms.includes('eight');
  s.locks=[...new Set([lock8?8:null,s.pin].filter(id=>s.bag.includes(id)))];
  const forced=s.locks.slice();
  const intro=s.level===0&&!s.lap;
  const lead=cases[s.kit][1][0];
  if(intro&&s.bag.includes(lead)&&!forced.includes(lead))forced.push(lead);
  const free=shuffle(s.bag.filter(id=>!forced.includes(id)),rand);
  // Keep the rack playable even if the bag is overrun with curses.
  const need=7-forced.length;
  const good=free.filter(scoring);
  if(free.slice(0,need).filter(scoring).length<2){
    for(const id of good.slice(0,2))free.unshift(free.splice(free.indexOf(id),1)[0]);
  }
  s.queue=free.slice(need);
  const ids=shuffle([...forced,...free.slice(0,7-forced.length)],rand);
  if(intro){
    const n=ids.indexOf(lead);
    if(n>=0)[ids[n],ids[0]]=[ids[0],ids[n]];
  }
  s.balls.slice(1,8).forEach((b,i)=>b.id=ids[i]);
  Object.assign(s,{redraws:0,swapped:false,played:0,ice:false,lastBase:0,revived:false,
    bounty:intro?cases[s.kit][2]:Math.floor(rand()*bounties.length),paid:false,clean:0,draft:null,cut:false,lastNumber:0,links:0});
}
// An adjacent pair earns +100. Continue the straight to raise the next award.
function straight(s,pots){
  let last=s.lastNumber||0,links=s.links||0,bonus=0;
  for(const b of pots){
    if(!scoring(b.id))continue;
    if(b.id>8){last=links=0;continue}
    links=last&&Math.abs(last-b.id)<=(s.wild?.includes("link")?2:1)?links+1:0;
    bonus+=100*links;
    last=b.id;
  }
  return {last,links,bonus};
}
const linkValue=(s,id)=>id>0&&id<=8&&s.lastNumber&&Math.abs(s.lastNumber-id)<=(s.wild?.includes("link")?2:1)?100*(s.links+1):0;
const active=s=>s.balls.slice(1,8).map(b=>b.id);
const reserve=s=>s.bag.filter(id=>!active(s).includes(id));
const cost=s=>s.redraws===0||s.wild?.includes("freeRoll")?0:s.redraws+1;
const canEdit=s=>s.phase==='aim'&&!s.fixedRack&&s.played===0;
function change(s,ids,swap=false,rand=Math.random){
  const list=active(s);
  if(!canEdit(s)||!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!list.includes(id)))return false;
  const slots=ids.map(id=>s.balls[1+list.indexOf(id)]);
  if(swap){
    if(s.swapped||ids.length!==2)return false;
    [slots[0].id,slots[1].id]=[slots[1].id,slots[0].id];s.swapped=true;
  }else{
    const pool=reserve(s);
    if(ids.some(id=>s.locks.includes(id))||ids.length>Math.min(3,pool.length)||s.redraws>=3||s.cash<cost(s))return false;
    const next=s.queue?.length?s.queue:shuffle(pool,rand);
    if(!list.filter(id=>!ids.includes(id)).concat(next.slice(0,ids.length)).some(scoring))return false;
    s.queue=next.slice(ids.length).concat(shuffle(ids,rand));
    slots.forEach((b,i)=>b.id=next[i]);
    s.cash-=cost(s);s.redraws++;
  }
  return true;
}
function rollDraft(s,rand=Math.random){
  s.draft=shuffle(Object.keys(types).map(Number).filter(id=>!s.bag.includes(id)),rand).slice(0,3);
}
function draft(s,id){
  if(s.phase!=='shop'||!s.draft||(!s.draft.includes(id)&&id!==0))return false;
  if(id)s.bag.push(id);else s.cash+=2;
  s.draft=null;return true;
}
function manage(s,action,id){
  if(s.phase!=='shop'||!s.bag.includes(id))return false;
  if(action==='pin'){
    if(s.pin===id){s.pin=null;return true}
    if(s.cash<3)return false;
    s.cash-=3;s.pin=id;return true;
  }
  if(action==='cut'&&!s.cut&&(id>=26||s.bag.filter(scoring).length>8)&&id!==8&&s.pin!==id&&s.cash>=2){
    s.cash-=2;s.cut=true;s.bag.splice(s.bag.indexOf(id),1);delete s.mods[id];return true;
  }
  return false;
}
function settle(s,result,pots,scratch,power,shattered){
  const chain=straight(s,pots);
  s.lastNumber=!scratch&&result.count&&!result.broken?chain.last:0;
  s.links=s.lastNumber?chain.links:0;
  if(pots.some(b=>b.id===14))s.growth+=75;
  if(shattered){
    result.extra-=shattered;s.shatters+=shattered;result.notes.push('Glass −1 shot');
  }
  s.clean=result.count&&!scratch&&!shattered&&!result.broken?s.clean+1:0;
  const scored=pots.filter(b=>scoring(b.id));
  const met=[power<=.45,scored.some(b=>b.banks),scored.some(b=>b.pocket===s.star),
    scored.length>=2,s.clean>=2,s.spin!==0,power>=.8];
  if(!s.paid&&scored.length&&met[s.bounty]){
    s.paid=true;s.challenges++;result.cash+=bounties[s.bounty][2];result.notes.push('Bounty');
  }
  s.lastBase=result.raw;
}
root.Bag={types,sights,bounties,cases,starter,straight,linkValue,hazard,scoring,name,value,init,prepare,active,reserve,cost,canEdit,change,rollDraft,draft,manage,settle};
})(typeof window==='undefined'?module.exports:window);
