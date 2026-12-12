(function(root){
  'use strict';
  const Bag=root.Bag||require('./bag.js').Bag;
  const Rules=root.Rules||require('./rules.js').Rules;
  const Club=root.Club||require('./club.js').Club;
  const groups={parts:'Cue parts',mods:'Finishes',sights:'Perception',chalk:'Chalk',wild:'Rules',relics:'Relics',charms:'Charms',balls:'Special balls'};
  const inventory=[
    ...Object.entries(Rules.items).map(([key,[slot,name,,desc]])=>({key,slot,name,desc,group:slot==='ball'?'mods':'parts'})),
    ...Object.entries(Bag.sights).map(([key,[name,,desc]])=>({key,name,desc,group:'sights'})),
    ...['chalk','wild','relics'].flatMap(group=>Object.entries(Club[group]).map(([key,[name,desc]])=>({key,group,name,desc}))),
    ...Object.entries(Rules.charms).map(([key,[name,desc]])=>({key,name,desc,group:'charms'})),
    ...Object.entries(Bag.types).map(([id,[name,,desc]])=>({key:'ball'+id,id:+id,name,desc,group:'balls'}))
  ];
  function create(best=0){
    return {unlocked:[],best,bestShot:0,bestTable:0,deepest:0,multi:0,runs:0,wins:0,shots:0,pots:0,clears:0,bounties:0,recent:[]};
  }
  // Each save replaces a run snapshot. Add only differences to career totals.
  function record(p,s){
    if(!s.balls&&!s.first)return;
    s.runId??=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    let prev=p.recent.find(r=>r.id===s.runId);
    if(!prev){
      const last=p.recent[0];
      if(last?.status==='Active')last.status=last.wins?'Won':'Restarted';
      p.runs++;
    }
    const seen=new Set(p.unlocked);
    const known=[...Object.values(s.gear),...Object.values(s.mods),...s.charms,...s.sights,...(s.wild||[]),...(s.chalk||[]),...(s.relics||[]),...(s.freeBlue?['blue']:[]),
      ...s.bag.map(n=>'ball'+n),...s.log.flatMap(r=>r.ids.map(n=>'ball'+n))];
    for(const item of inventory)if(known.includes(item.key))seen.add(item.key);
    p.unlocked=[...seen];
    const clears=s.history.length;
    const current={id:s.runId,kit:s.kit,player:s.player,daily:s.daily,score:s.total,shots:s.log.length,clears,
      best:0,bounties:s.challenges,pots:0,wins:Number(clears>=6||s.phase==='won'),
      status:s.phase==='won'?'Won':s.phase==='lost'?(clears>=6?'Encore':'Lost'):'Active'};
    for(const row of s.log){
      current.best=Math.max(current.best,row.points);
      const count=row.ids.filter(Bag.scoring).length;
      current.pots+=count;p.multi=Math.max(p.multi,count);
    }
    for(const key of ['shots','clears','bounties','pots','wins'])p[key]+=current[key]-(prev?.[key]||0);
    p.best=Math.max(p.best,s.total);
    p.bestTable=Math.max(p.bestTable,s.score,...s.history);
    p.bestShot=Math.max(p.bestShot,current.best);
    p.deepest=Math.max(p.deepest,clears);
    p.recent=[current,...p.recent.filter(r=>r.id!==s.runId)].slice(0,12);
  }
  root.Career={create,record,groups,inventory};
})(typeof window==='undefined'?module.exports:window);
