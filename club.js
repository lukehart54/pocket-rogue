(function(root){
'use strict';
const Bag=root.Bag||require('./bag').Bag,Rules=root.Rules||require('./rules').Rules;
const players={
 rookie:['Rookie','Two free Blue Chalk shots per table.','Start with $5 instead of $8.','',p=>true,'♙'],
 hustler:['Hustler','Double called-shot payouts.','One fewer shot per table.','Pot 5 balls',p=>p.pots>=5,'♠'],
 engineer:['Engineer','Start with two perception slots.','Shop stock costs $1 more.','Discover 10 items',p=>p.unlocked.length>=10,'⚙'],
 gambler:['Gambler','First reroll at every shop is free.','Four random specials replace the starter set.','',p=>true,'♦'],
 psychic:['Psychic','Start with a random perception.','Cannot buy Oracle Packs.','Clear 3 tables',p=>p.clears>=3,'◉'],
 banker:['Banker','Double interest, up to $10.','No starter pack or starting equipment.','Collect 3 bounties',p=>p.bounties>=3,'$'],
 purist:['Purist','Score ×1.5 on every shot.','No sights or Blue Chalk.','Score 800 in one shot',p=>p.bestShot>=800,'♜'],
 collector:['Collector','Choose two balls per Ball Pack.','Start with three extra balls in your bag.','Reach the fourth table',p=>p.deepest>=3,'✦']
};
const chalk={
 blue:['Blue','Preview the complete shot while charging.','#67adff'],
 red:['Red','Double cue speed for one shot. Watch out for Glass.','#ff7062'],
 green:['Green','Ignore a scratch on this shot.','#6eeaa2'],
 goldDust:['Gold','Triple shot earnings, including calls and bounties.','#ffd05a'],
 purple:['Purple','Pass through the first ball on this shot.','#c695ff'],
 white:['White','Tap an open spot to move the cue ball.','#fff7dc'],
 black:['Black','Tap a ball to remove it without penalty. Required 8s are protected.','#737487'],
 rainbow:['Rainbow','Activate three random shot effects.','#ff8ecd']
};
const packs={
 ball:['Ball Pack',4,'Pick a new ball from four draws.','⑧','#6ad9b0'],
 workshop:['Workshop Case',6,'Choose one of three cue components.','⚒','#ffaf70'],
 oracle:['Oracle Pack',7,'Reveal three perceptions. Fit one.','◉','#a997ff'],
 alchemy:['Alchemist Pack',5,'Choose a finish for any ball in your bag.','⚗','#69d9ff'],
 gamble:['Gambler’s Pack',3,'One surprise reward. Take what you get.','⚄','#ff9ab0'],
 luxury:['Luxury Case',12,'Choose rare gear with a gilded inlay. Each gilded part adds 30 per pot.','♛','#ffe38a'],
 occult:['Occult Pack',5,'Choose one powerful perception with a catch.','☾','#df8bfb'],
 wild:['Wildcard Pack',8,'Change one house rule for this run.','✦','#ff8364']
};
const wild={
 doubleStar:['Twin Suns','The opposite pocket also pays the star bonus.'],
 freeRoll:['Loaded Rack','All three bag redraws are free.'],
 link:['Skip Straight','Numbers two apart also build straights.'],
 wind:['Tailwind','Every multi-pot refunds a shot.'],
 velvet:['Soft Felt','Glass withstands twice the normal impact.'],
 tide:['High Tide','Start each table with ×2 combo.']
};
const events={
 merchant:['Traveling Salesman','Three sealed cases. Buy one at the marked price. The dearer cases hold rarer gear.'],
 pawn:['Pawn Broker','Trade a fitted part for two upgraded components in different slots. Fitting them replaces those parts.'],
 optician:['Shady Optometrist','Take Clairvoyance for one fewer shot every table for the rest of the run.'],
 duel:['The Old Hustler','Sink the 8 in one shot without scratching. Win his legendary cue, or lose half your cash. No chalk or sights.'],
 antique:['Antique Dealer','Choose a discontinued relic for the rest of this run.'],
 market:['Black Market','Half price stock this visit. Each purchase adds a curse to your bag. Each curse costs 150 points and breaks your combo if pocketed.']
};
const relics={
 chalkbox:['Ivory Box','Gain one random chalk at each table if there’s space.'],
 watch:['Pocket Watch','Earn $2 more per unused shot.'],
 mirror:['Silver Mirror','Every straight also pays $3.']
};
const services={slot:['Lens fitting',12,'Open a second perception slot.'],cover:['Insurance',6,'Replay one failed table with its original rack.'],expand:['Club membership',7,'Every future shop has a fourth offer.'],voucher:['Coupon book',2,'Get $4 off your next pack.'],polish:['Cue polish',4,'Gain one extra shot next table.']};
const levels=['Common','Uncommon','Rare','Epic','Legendary'];
function init(s){
 s.player??='house';s.slots??=Math.max(1,s.sights.length);s.chalk??=[];s.active??=[];s.wild??=[];s.relics??=[];s.gilded??={};s.curses??=0;s.rerolls??=0;
 s.seed??=Math.floor(Math.random()*4294967296);
 return s;
}
function rng(s){
 return ()=>{s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;return s.seed/4294967296};
}
function sample(s,options,n=1){
 const list=options.slice(),out=[];
 while(out.length<n&&list.length)out.push(list.splice(Math.floor(rng(s)()*list.length),1)[0]);
 return out;
}
const missing=s=>Object.keys(Bag.types).map(Number).filter(i=>!s.bag.includes(i));
const chalkList=s=>Object.keys(chalk).filter(k=>k!=='blue'||s.player!=='purist');
function lenses(s,occult=false,n=3){
 const list=Object.keys(Bag.sights).filter(k=>!s.sights.includes(k)&&!!Bag.sights[k][3]===occult);
 const out=[];
 while(list.length&&out.length<n){
   const weights=list.map(k=>[16,10,6,3,1][Bag.sights[k][1]]);
   let r=rng(s)()*weights.reduce((a,b)=>a+b);
   out.push(list.splice(weights.findIndex(w=>(r-=w)<0),1)[0]);
 }
 return out;
}
function start(kit,player,daily){
 const s=init(Rules.create(kit));
 s.player=player;s.daily=daily;
 if(daily)s.seed=Number(daily.replaceAll('-',''));
 s.cash=player==='rookie'?5:8;
 if(player==='engineer')s.slots=2;
 if(player==='psychic')s.sights=lenses(s,false,1);
 if(player==='gambler'){s.bag=s.bag.slice(0,8);s.bag.push(...sample(s,missing(s),4))}
 if(player==='collector')s.bag.push(...sample(s,missing(s),3));
 s.phase='shop';s.first=true;s.score=0;s.shots=0;s.combo=1;s.earned=0;s.spin=0;
 return s;
}
function cost(s,k){
 const base=packs[k]?.[1]??Rules.items[k]?.[2]??3;
 return Math.max(0,Math.ceil((base+Number(s.player==='engineer'))*(s.discount ? .5 : 1))-(s.coupon&&packs[k]?4:0));
}
function pay(s,k){
 const amount=cost(s,k);if(s.cash<amount)return false;
 s.cash-=amount;if(packs[k])s.coupon=false;
 if(s.discount)s.bag.push(26+s.curses++);
 return true;
}
const reroll=s=>s.player==='gambler'&&!s.rerolls?0:2+s.rerolls;
const equipment=s=>Object.keys(Rules.items).filter(k=>Rules.items[k][0]!=='ball'&&!Object.values(s.gear).includes(k));
function stock(s){
 const goods=[...equipment(s),...Object.keys(Rules.items).filter(k=>Rules.items[k][0]==='ball'),...chalkList(s)];
 const valid=Object.keys(packs).filter(k=>{
   if(k==='oracle')return !['purist','psychic'].includes(s.player);
   if(k==='occult')return s.player!=='purist';
   if(k==='ball')return missing(s).length>0;
   if(k==='wild')return s.wild.length<Object.keys(wild).length;
   return true;
 });
 const held=goods.includes(s.held)?[s.held]:[];
 if(!held.length)s.held=null;
 s.offers=held.concat(sample(s,goods.filter(k=>k!==s.held),3+Number(!!s.member)-held.length));
 s.packs=sample(s,valid,2);
}
function visit(s,pool){
 s.discount=false;s.rerolls=0;s.service=sample(s,Object.keys(services).filter(k=>!({cover:s.cover,slot:s.slots>=2||s.player==='purist',expand:s.member,voucher:s.coupon}[k])))[0];
 stock(s);
 s.options=Rules.choices({...s,level:s.first?5:s.level},pool,rng(s));
 if(s.first)s.options[0]={layout:0,name:'The Opener',goal:425,star:4,balls:pool.rack(0)};
 s.event=null;s.pack=null;s.draft=null;s.bossPack=false;
 if(s.first){
   if(s.player!=='banker')open(s,sample(s,['workshop','alchemy','ball'])[0]);
 }else{
   Bag.rollDraft(s,rng(s));
   if((s.level===2||s.level===5)&&s.player!=='purist')s.bossPack=true;
   else if(rng(s)()<.61){
     s.event=sample(s,Object.keys(events).filter(k=>!({pawn:!Object.keys(s.gear).length,optician:s.player==='purist'||s.sights.includes('clair')||s.tax,duel:s.legend,antique:s.relics.length===3}[k])))[0];
   }
 }
}
function open(s,k){
 let cards;
 const parts=equipment(s);
 switch(k){
   case 'oracle':case 'occult':cards=lenses(s,k==='occult');break;
   case 'ball':cards=sample(s,missing(s),4);break;
   case 'alchemy':cards=sample(s,['gold','pearl','echo','ruby'],3);break;
   case 'wild':cards=sample(s,Object.keys(wild).filter(i=>!s.wild.includes(i)),3);break;
   case 'gamble':cards=sample(s,[...parts,...missing(s),...Object.keys(wild).filter(i=>!s.wild.includes(i))]);break;
   default:cards=sample(s,parts,3);
 }
 if(!cards.length){s.cash+=4;s.notice='Collection complete · $4 returned.';s.pack=null;return}
 s.pack={k,cards,left:k==='ball'&&s.player==='collector'?Math.min(cards.length,2):1};
}
function equip(s,k,gild=false){
 const slot=Rules.items[k][0];s.gear[slot]=k;
 if(gild)s.gilded[slot]=true;else delete s.gilded[slot];
}
function fit(s,k,i=s.sights.length){
 if(s.player==='purist'||s.sights.includes(k)||i<0||i>=s.slots)return false;
 s.sights[i]=k;
 if(k==='borrowed')s.borrowed=3;
 return true;
}
function claim(s,i,target){
 const p=s.pack,k=p?.cards[i];if(!k)return;
 if(Bag.sights[k]){if(!fit(s,k,target))return}
 else if(wild[k])s.wild.push(k);
 else if(Bag.types[k])s.bag.push(k);
 else if(Rules.items[k][0]==='ball'){
   if(!s.bag.includes(target)||!Bag.scoring(target))return;
   s.mods[target]=k;
 }else equip(s,k,p.k==='luxury');
 p.cards.splice(i,1);
 if(!--p.left)s.pack=null;
 return true;
}
function service(s,k){
 const price=services[k]?.[1];
 if(s.service!==k||s.cash<price)return;
 if(k==='slot')s.slots=2;
 if(k==='cover')s.cover=true;
 if(k==='expand')s.member=true;
 if(k==='voucher')s.coupon=true;
 if(k==='polish')s.polish=true;
 s.cash-=price;s.service=null;
}
function apply(s,k){
 if(k==='rainbow')s.active.push(...sample(s,['red','green','goldDust','purple',...(s.player==='purist'?[]:['blue'])],3));
 else s.active.push(k);
 s.active=[...new Set(s.active)];
}
function prepare(s){
 s.active=[];s.called=null;s.freeBlue=s.player==='rookie'?2:0;s.loaded=false;s.spare=!!s.polish;s.polish=false;
 if(s.relics.includes('chalkbox')&&s.chalk.length<2)s.chalk.push(sample(s,chalkList(s))[0]);
}
function finish(s,scratch){
 if(s.sights.includes('borrowed')&&!--s.borrowed)s.sights=s.sights.filter(k=>k!=='borrowed');
 if(scratch)s.sights=s.sights.filter(k=>k!=='fragile');
 s.active=[];s.called=null;s.loaded=false;
 if(s.phase==='won'||s.phase==='shop'){
   s.interest=Math.min(5,Math.floor((s.cash-s.earned)/5))*(s.player==='banker'?2:1);
   s.cash+=s.interest;s.earned+=s.interest;
   if(s.loan&&!--s.loan.turns){s.debt=15;s.loan=null}
   if(s.debt){const paid=Math.min(s.cash,s.debt);s.cash-=paid;s.debt-=paid;s.repaid=paid}else s.repaid=0;
 }
}
root.Club={players,chalk,packs,wild,events,relics,services,levels,init,rng,sample,start,stock,visit,cost,pay,reroll,open,claim,equip,fit,service,apply,prepare,finish};
})(typeof window==='undefined'?module.exports:window);
