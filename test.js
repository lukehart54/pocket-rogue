const assert = require('node:assert/strict');
const {Pool} = require('./pool.js');
const {Rules} = require('./rules.js');
const {Bag} = require('./bag.js');

let seed = 1954;
function rand() {
  seed = seed * 16807 % 2147483647;
  return seed / 2147483647;
}
function simulate(balls, angle, speed, opts = {}) {
  const q = balls[0];
  q.vx = Math.cos(angle)*speed;
  q.vy = Math.sin(angle)*speed;
  for(let i=0;i<2400;i++) {
    if(!Pool.step(balls, opts, ()=>{})) return;
  }
  assert.fail('Shot did not stop within ten simulated seconds');
}

// Challenge racks can require breaking a cluster. Verify space, contact and motion.
for(let i=0;i<600;i++) {
  const index=i%Pool.layouts.length;
  const balls=Pool.deal(index,i%2?[9,10]:[11],rand);
  for(const b of balls){
    assert.ok(b.x>=Pool.R&&b.y>=Pool.R&&b.x<=Pool.W-Pool.R&&b.y<=Pool.H-Pool.R);
    assert.ok(Pool.pockets.every(([x,y])=>Math.hypot(x-b.x,y-b.y)>68));
    assert.ok(balls.every(other=>other===b||Math.hypot(b.x-other.x,b.y-other.y)>Pool.R*2));
  }
  const q=balls[0], angle=Pool.opening(balls);
  const contact=Pool.trace(balls,q,Math.cos(angle),Math.sin(angle));
  assert.ok(contact.target&&contact.target.id<9);
  const dest=Math.atan2(contact.target.y-contact.y,contact.target.x-contact.x);
  const preview=Pool.trace(balls,contact.target,Math.cos(dest),Math.sin(dest));
  simulate(balls,angle,1050);
  if(preview.pocket)assert.ok(contact.target.out,Pool.layouts[index][0]);
  assert.ok(balls.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.y)));
}

const scratch=[Pool.ball(0,500,100),Pool.ball(8,220,250)];
simulate(scratch,-Math.PI/2,600);
assert.ok(scratch[0].out);
Pool.respot(scratch);
assert.ok(!scratch[0].out && scratch[0].x!==scratch[1].x);

for (const mode of ['stop','draw']) {
  const balls=[Pool.ball(0,250,250),Pool.ball(1,435,250)];
  simulate(balls,0,700,{[mode]:true});
  if(mode==='stop')assert.ok(Math.abs(balls[0].x-398)<.01);
  else assert.ok(balls[0].x<350);
}

const s=Rules.create();
Rules.start(s,Pool.rack(0));
const one=s.balls[1],eight=s.balls[7];
assert.equal(Rules.award(s,[one,eight],false,.5).points,500);
s.shots--;Rules.finish(s,[one],false,.5);
assert.equal(s.combo,1.5);
s.shots--;Rules.finish(s,[{...eight,pocket:s.star}],false,.5);
assert.equal(s.score,438);
assert.equal(s.cash,10);
assert.equal(s.phase,'shop');
s.offers=['bank','combo','stop','echo'];
assert.ok(Rules.buy(s,3,8));
assert.ok(!Rules.buy(s,3,8));
assert.ok(!Rules.buy(s,1));
assert.ok(Rules.buy(s,0));
assert.equal(s.cash,0);
s.level=2;
Rules.start(s,Pool.rack(2,rand));
assert.equal(Rules.award(s,[{id:8,banks:1}],false,.5).points,660);
s.score=Rules.target(s);
assert.ok(!Rules.goal(s));
s.balls.find(b=>b.id===8).out=true;
assert.ok(Rules.goal(s));
s.level=5;
Rules.start(s,Pool.rack(5,rand));
assert.equal(s.shots,5);
s.gear.grip='streak';
s.combo=3;
s.shots--;Rules.finish(s,[],false,.5);
assert.equal(s.combo,1);
s.shots=0;Rules.finish(s,[],false,.5);
assert.equal(s.phase,'lost');
Rules.start(s,Pool.rack(5,rand));
s.score=Rules.target(s)-100;s.shots=0;
Rules.finish(s,[one],false,.5);
assert.equal(s.phase,'won');
console.log('Passed 600 racks, shot physics, upgrades, scoring, shop, bosses and run outcomes.');

// A clean hazard recovery can count as a scoring shot without adding a numbered pot.
const h=Rules.create();
Rules.start(h,Pool.deal(1,[9,10],rand));
h.score=h.total=300;h.combo=2;
let a=Rules.award(h,[{id:9}],false,.5);
assert.equal(a.points,-125);
assert.ok(a.broken);
assert.equal(Rules.award(h,[{id:9,banks:1}],false,.5).points,300);
assert.equal(Rules.award(h,[{id:10}],false,.5).extra,-1);
assert.equal(Rules.award(h,[{id:10},one],false,.5).extra,1);
assert.equal(Rules.award(h,[{id:11}],false,.5).points,-150);
assert.equal(Rules.award(h,[{id:11},eight],false,.5).points,800);
assert.equal(Rules.award(h,[{id:1,pocket:h.star}],false,.5).points,350);
h.charms=['key','cat','heart','star','sun','diamond','eight'];
assert.equal(Rules.award(h,[{id:9},{id:10},{id:11}],false,.5).points,0);
assert.equal(Rules.award(h,[{id:9},{id:10},{id:11}],false,.5).extra,0);
h.spin=1;
assert.equal(Rules.award(h,[{id:8,pocket:h.star,banks:1}],false,.5).points,2520);
Rules.start(h,Pool.rack(0));
assert.equal(h.shots,7);
h.shots--;Rules.finish(h,[],false,.1);assert.equal(h.shots,7);
h.shots--;Rules.finish(h,[],false,.1);assert.equal(h.shots,6);

for(let i=0;i<100;i++){
  const run=Rules.create();
  for(let level=1;level<=5;level++){
    const [left,right]=Rules.choices(run,Pool,rand);
    assert.notEqual(left.layout,right.layout);
    assert.ok(!run.visited.includes(right.layout));
    assert.ok(!run.charms.includes(right.reward));
    assert.equal(right.balls.length,10);
    assert.ok(level===5||right.goal>left.goal);
    run.level=level;
    Rules.start(run,right.balls,right);
    run.balls.find(b=>b.id===8).out=true;
    run.score=right.goal-1;
    assert.ok(!Rules.goal(run));
    Rules.finish(run,[one],false,.8);
    assert.equal(run.phase,level===5?'won':'shop');
    assert.equal(run.charms.length,Math.min(4,level));
  }
}

// Preview is read-only. Its endpoints agree with movement at the selected spin.
const sample={balls:[Pool.ball(0,300,250),Pool.ball(1,480,250)],gear:{},sights:[]};
assert.equal(Pool.preview(sample,0,.52),null);
sample.sights=['cue'];
for(const spin of [-1,0,1]){
  sample.spin=spin;
  const lines=Pool.preview(sample,0,.52);
  assert.equal(sample.balls[0].x,300);
  const moving=sample.balls.map(b=>({...b}));
  const strike=Pool.strike(moving,{},0,.52,spin);
  while(Pool.step(moving,strike,()=>{})){}
  const dir=Math.sign(moving[0].x-443);
  assert.equal(dir,spin===-1?-1:1);
  assert.equal(lines.paths.length,0);
  assert.equal(lines.landing.x,moving[0].x);
}
console.log('Passed hazards, preview, spin, charms and 100 complete route selections.');
function ready(kit='classic',level=0,hazards=[9]){
  const run=Rules.create(kit);run.level=level;
  Rules.start(run,Pool.deal(0,hazards,rand));
  Bag.prepare(run,rand);
  return run;
}
function play(run,angle,power){
  const shot=Pool.strike(run.balls,run.gear,angle,power,run.spin);
  run.shots--;
  function event(kind,b,p){
    if(kind!=='sink')return;
    b.pocket=Pool.pockets.indexOf(p);
    if(b.id)shot.pots.push(b);
    else shot.scratch=true;
  }
  let steps=0;
  while(Pool.step(run.balls,shot,event))assert.ok(++steps<3000);
  return Rules.finish(run,shot.pots,shot.scratch,power,shot.shattered);
}
for(const power of [.4,.8]){
  const run=ready();
  const [q,b]=run.balls;
  const score=play(run,Math.atan2(b.y-q.y,b.x-q.x),power);
  assert.equal(b.id,12);
  assert.equal(b.out,true);
  assert.equal(run.shatters,power===.8?1:0);
  assert.equal(run.shots,power===.8?4:5);
  assert.equal(score.points,power===.8?0:300);
  assert.equal(run.cash,power===.8?0:3);
  assert.ok(run.bag.includes(12));
}
for(const kit of Object.keys(Bag.cases)){
  const run=ready(kit);
  assert.equal(run.bag.length,12);
  assert.equal(run.balls[1].id,Bag.cases[kit][1][0]);
}
for(let i=0;i<250;i++){
  const run=ready('classic',i%6,i%2?[11]:[9,10]);
  run.pin=14;
  Bag.prepare(run,rand);
  const forcedEight=run.level===2||i%2;
  assert.ok(Bag.active(run).includes(14));
  if(forcedEight)assert.ok(Bag.active(run).includes(8));
  assert.ok(!Bag.change(run,[14],false,rand));
  const replace=Bag.active(run).filter(id=>!run.locks.includes(id)).slice(0,3);
  assert.ok(Bag.change(run,replace,false,rand));
  assert.ok(replace.every(id=>Bag.reserve(run).includes(id)));
  assert.equal(new Set(Bag.active(run)).size,7);
  const pair=Bag.active(run).slice(0,2);
  assert.ok(Bag.change(run,pair,true,rand));
  assert.deepEqual(Bag.active(run).slice(0,2),pair.reverse());
  assert.ok(!Bag.change(run,pair,true,rand));
  const id=()=>Bag.active(run).find(v=>!run.locks.includes(v));
  assert.ok(!Bag.change(run,[id()],false,rand));
  run.cash=15;
  assert.ok(Bag.change(run,[id()],false,rand));
  assert.ok(Bag.change(run,[id()],false,rand));
  assert.equal(run.cash,10);
  assert.ok(!Bag.change(run,[id()],false,rand));
  run.phase='shop';
  Bag.rollDraft(run,rand);
  assert.ok(run.draft.every(n=>!run.bag.includes(n)));
  const chosen=run.draft[0];
  assert.ok(Bag.draft(run,chosen));
  assert.ok(!Bag.draft(run,chosen));
  assert.ok(run.bag.includes(chosen));
  assert.ok(Bag.manage(run,'pin',chosen));
  assert.ok(!Bag.manage(run,'cut',chosen));
  assert.ok(!Bag.manage(run,'cut',8));
  assert.ok(Bag.manage(run,'cut',3));
  assert.ok(!Bag.manage(run,'cut',4));
  assert.equal(run.cash,5);
  run.offers=['echo'];
  assert.ok(Rules.buy(run,0,chosen));
  assert.equal(run.mods[chosen],'echo');
}
const {Club}=require('./club');
const optics=Club.init(ready());
assert.ok(Club.fit(optics,'cue'));
assert.ok(!Club.fit(optics,'object'));
assert.ok(Club.fit(optics,'rail',0));
for(let i=0;i<175;i++){
  const run=ready('spin',1);
  run.balls=Pool.deal(1+i%12,[9,10],rand);Bag.prepare(run,rand);
  const angle=rand()*Math.PI*2,power=rand();
  run.spin=i%3-1;
  if(i%2)run.gear.shaft='rocket';
  run.sights=['cue','rail','object'];
  const prediction=Pool.preview(run,angle,power);
  play(run,angle,power);
  assert.equal(prediction.landing.scratch,run.balls[0].out);
  assert.equal(prediction.landing.x,run.balls[0].x);
  assert.equal(prediction.landing.y,run.balls[0].y);
}
const isolated={balls:[Pool.ball(0,300,250),Pool.ball(1,480,250)],gear:{},spin:0};
isolated.sights=['object'];
let view=Pool.preview(isolated,0,.8);
assert.equal(view.landing,null);
assert.ok(view.paths.length&&view.paths.every(p=>p.id===1&&!p.rail));
isolated.sights=['rail'];view=Pool.preview(isolated,0,.8);
assert.equal(view.landing,null);
assert.ok(view.paths.length&&view.paths.every(p=>p.rail));
isolated.sights=['cue'];view=Pool.preview(isolated,0,.8);
assert.ok(view.landing&&!view.paths.length);
const combo=ready();
combo.bounty=null;
assert.equal(Rules.award(combo,[{id:3},{id:4},{id:5}],false,.5).raw,600);
Rules.finish(combo,[{id:14}],false,.5);
assert.equal(Bag.value(combo,14),175);
Rules.finish(combo,[{id:15}],false,.5);
const before=combo.combo;Rules.finish(combo,[],false,.5);
assert.equal(combo.combo,before);
assert.ok(!combo.ice);
assert.equal(Rules.award(combo,[{id:17,banks:2}],false,.5).raw,330);
assert.equal(Rules.award(combo,[{id:18}],false,.4).raw,300);
assert.equal(Rules.award(combo,[{id:19},{id:24}],false,.4).factor,4);
console.log('Passed 250 bag cycles, drafts, glass, straights, sight isolation and 175 landing comparisons.');

const {Career}=require('./career');
const career=Career.create(800);
assert.equal(new Set(Career.inventory.map(i=>i.key)).size,Career.inventory.length);
const historyRun=ready();
historyRun.runId='first';
historyRun.gear.tip='spark';historyRun.mods[8]='echo';historyRun.sights=['cue'];historyRun.charms=['star'];
historyRun.total=historyRun.score=430;
historyRun.log.push({ids:[8,12,9],points:430});
Career.record(career,historyRun);
Career.record(career,historyRun);
assert.equal(career.best,800);
assert.equal(career.pots,2);
assert.equal(career.shots,1);
assert.equal(career.runs,1);
historyRun.gear.tip='bank';historyRun.mods[8]='ruby';
historyRun.total=1680;historyRun.history=[430,1250];historyRun.log.push({ids:[1],points:1250});
Career.record(career,historyRun);
for(const entry of ['bank','spark','echo','ruby','star','cue','ball12'])assert.ok(career.unlocked.includes(entry));
assert.equal(career.best,1680);
assert.equal(career.bestTable,1250);
assert.equal(career.bestShot,1250);
const another=ready('spin');another.runId='second';
Career.record(career,another);
assert.equal(career.recent[1].status,'Restarted');
assert.equal(career.shots,2);assert.equal(career.runs,2);
another.phase='won';another.history=Array(6).fill(200);
Career.record(career,another);another.phase='shop';Career.record(career,another);
assert.equal(career.wins,1);
assert.equal(career.clears,8);
assert.equal(career.deepest,6);
console.log('Passed career migration, discovery retention, restarts and Encore totals.');

// The Backroom fixtures use deterministic draws and the live preview/strike pair.
function openingShop(player='rookie',date='2026-12-11'){
  const r=Club.start('classic',player,date);
  Club.visit(r,Pool);
  return r;
}
assert.deepEqual(openingShop(),openingShop());
assert.notDeepEqual(openingShop(),openingShop('rookie','2026-12-12'));
for(const player of Object.keys(Club.players)){
  const r=openingShop(player);
  assert.equal(r.slots,player==='engineer'?2:1);
  assert.equal(!!r.pack,player!=='banker');
  assert.equal(r.sights.length,player==='psychic'?1:0);
  assert.equal(Club.reroll(r),player==='gambler'?0:2);
  for(let j=0;j<120;j++){
    const held=r.held=r.offers[1];
    Club.stock(r);
    assert.equal(r.offers[0],held);
    assert.equal(new Set(r.offers).size,3);
    assert.equal(new Set(r.packs).size,2);
    if(player==='purist'||player==='psychic')assert(!r.packs.includes('oracle'));
    if(player==='purist')assert(!r.packs.includes('occult')&&!r.offers.includes('blue'));
  }
  Club.prepare(r);Rules.start(r,Pool.rack(0));Bag.prepare(r,Club.rng(r));
  assert.equal(r.shots,player==='hustler'?5:6);
  assert.equal(r.freeBlue,player==='rookie'?2:0);
  const next=r.queue[0];assert(Bag.change(r,[r.balls[2].id]));assert.equal(r.balls[2].id,next);
  assert.equal(new Set(Bag.active(r)).size,7);
}
for(const pack of Object.keys(Club.packs)){
  const r=openingShop('collector');
  Club.open(r,pack);
  const first=r.pack.cards[0];
  assert(first);
  assert(Club.claim(r,0,pack==='alchemy'?8:undefined));
  if(pack==='ball'){assert(r.bag.includes(first));assert(Club.claim(r,0))}
  if(pack==='alchemy')assert.equal(r.mods[8],first);
  if(pack==='luxury')assert(Object.keys(r.gilded).length===1);
  if(pack==='oracle'||pack==='occult')assert.equal(r.sights[0],first);
  assert.equal(r.pack,null);
}
{
  const r=openingShop();r.discount=true;r.cash=90;
  for(let j=0;j<9;j++)assert(Club.pay(r,'wide'));
  assert.equal(r.cash,63);assert.equal(new Set(r.bag).size,21);
  Rules.start(r,Pool.rack(0));Bag.prepare(r,Club.rng(r));
  r.score=400;
  assert.equal(Rules.award(r,[{id:27}],false,.5).points,-150);
  r.phase='shop';assert(Bag.manage(r,'cut',26));
  const base=openingShop('banker');base.cash=10;base.earned=0;
  base.loan={turns:3};
  for(let n=0;n<3;n++)Club.finish(base,false);
  assert.equal(base.repaid,15);
  assert.equal(base.loan,null);
}
{
  const r=openingShop();Rules.start(r,Pool.rack(0));Bag.prepare(r);
  r.called={id:12,pocket:2,prize:4};r.active=['goldDust'];
  const result=Rules.finish(r,[{id:12,pocket:2}],false,.4);
  assert.equal(result.cash,21);
  r.sights=['blind'];assert.equal(Pool.preview(r,0,.5),null);
  r.sights=['overclock'];assert(Pool.preview(r,0,.49).full);
  assert.equal(Pool.preview(r,0,.5),null);
  r.sights=['midnight'];r.shots=1;assert(Pool.preview(r,0,.5).full);
  r.sights=['fragile'];Club.finish(r,true);assert(!r.sights.length);
  Club.fit(r,'borrowed');for(let n=0;n<3;n++)Club.finish(r,false);
  assert(!r.sights.length);
}
for(let j=0;j<60;j++){
  const r=openingShop();Rules.start(r,Pool.rack(0));Bag.prepare(r,rand);
  r.active=['blue','purple',...(j%2?['red']:[])];
  const a=rand()*Math.PI*2,p=rand(),pred=Pool.preview(r,a,p);
  const shot=Pool.strike(r.balls,r.gear,a,p,0,r);
  for(let n=0;n<3000;n++)if(!Pool.step(r.balls,shot,()=>{}))break;
  assert.equal(pred.landing.x,r.balls[0].x);
  assert.equal(pred.landing.y,r.balls[0].y);
}
console.log('Passed all players and pack types, seeded shops, curses, loan, chalk, calls, expiring lenses and 60 modified previews.');
