/* Table coordinates are measured at the cushion faces. All velocities are units/second. */
(function (root) {
  "use strict";
  const Bag=root.Bag||require('./bag.js').Bag;
  const W = 1000, H = 500, R = 18.5, DT = 1 / 240;
  const pockets = [[0,0],[500,0],[1000,0],[0,500],[500,500],[1000,500]];
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  function ball(id,x,y) {
    return {id,x,y,vx:0,vy:0,banks:0,roll:0,out:false};
  }
  // Cue, seven object balls, then two reserved hazard positions.
  const layouts = [
    ['The Opener', [235,284],[600,148.5],[382,100],[796,325],[491,390],[866,96],[205,418],[667,277],[367,331],[760,166]],
    ['Orbit', [500,250],[500,80],[620,130],[670,250],[620,370],[500,420],[380,370],[330,250],[380,130],[870,250]],
    ['Snake Eyes', [83,72],[252,172],[335,286],[410,387],[550,391],[656,300],[725,188],[818,102],[500,249],[843,321]],
    ['The Split', [498,246],[165,250],[220,215],[220,285],[780,215],[780,285],[835,250],[500,95],[500,402],[283,251]],
    ['Rail Riders', [58,250],[215,36],[794,36],[315,464],[685,464],[955,172],[955,328],[500,250],[470,78],[540,420]],
    ['Pinwheel', [505,253],[501,92],[585,92],[672,249],[672,334],[502,407],[417,407],[329,246],[329,161],[837,114]],
    ['The Vault', [161,250],[654,250],[696,226],[696,274],[738,202],[738,250],[738,298],[390,383],[463,250],[373,91]],
    ['Crossfire', [93,350],[349,99],[425,175],[501,251],[577,327],[653,403],[349,403],[653,99],[425,327],[577,175]],
    ['Thin Ice', [843,417],[500,252],[462,252],[538,252],[424,252],[576,252],[386,252],[614,252],[652,252],[348,252]],
    ['The Gauntlet', [500,429],[432,98],[568,98],[432,202],[568,202],[432,306],[568,306],[810,147],[500,150],[500,353]],
    ['Half Moon', [834,250],[811,87],[676,103],[559,164],[510,250],[559,336],[676,397],[811,413],[710,250],[310,250]],
    ['Double Take', [126,275],[325,139],[379,139],[325,193],[379,193],[717,327],[771,327],[717,381],[771,381],[533,261]],
    ['Off the Hook', [930,58],[782,75],[634,75],[486,75],[338,75],[218,172],[242,313],[386,373],[465,290],[701,246]]
  ];
  function deal(index,hazards,random=Math.random) {
    const flipX=index>0&&random()<.5,flipY=index>0&&random()<.5;
    const ids=[0,1,2,3,4,5,6,8,...hazards];
    if(index) for(let i=7;i>1;i--){
      const j=1+Math.floor(random()*i);
      [ids[i],ids[j]]=[ids[j],ids[i]];
    }
    return ids.map((id,i)=>{
      const [x,y]=layouts[index][i+1];
      return ball(id,flipX?W-x:x,flipY?H-y:y);
    });
  }
  function rack(level,random=Math.random) {
    return deal(level?1+Math.floor(random()*(layouts.length-1)):0,level?[9+level%3]:[9],random);
  }
  function opening(balls) {
    const [q,first]=balls;
    const fallback=Math.atan2(first.y-q.y,first.x-q.x);
    // Some challenge racks are built for a break instead of a straight pot.
    let best=-Infinity, angle=fallback;
    for (const b of balls.slice(1)) {
      if(Bag.hazard(b.id)||b.out)continue;
      for (const [px,py] of pockets) {
        const dir=Math.atan2(clamp(py,R,H-R)-b.y,clamp(px,R,W-R)-b.x);
        const nx=Math.cos(dir),ny=Math.sin(dir);
        const aim=Math.atan2(b.y-q.y-2*R*ny,b.x-q.x-2*R*nx);
        const t=trace(balls,q,Math.cos(aim),Math.sin(aim));
        if(t.target!==b)continue;
        const dest=trace(balls,b,nx,ny);
        const quality=Math.cos(aim-dir)-.00015*(t.dist+dest.dist);
        if(dest.pocket&&quality>best&&quality>.46){best=quality;angle=aim}
      }
    }
    return angle;
  }
  function respot(balls,subject=balls[0]) {
    for(let i=0;i<120;i++) {
      const x=220+(i%10)*57, y=250+Math.ceil(Math.floor(i/10)/2)*41*(Math.floor(i/10)%2?1:-1);
      if(!balls.some(b=>b!==subject&&!b.out&&Math.hypot(x-b.x,y-b.y)<R*2+2)) {
        Object.assign(subject,ball(subject.id,x,y));delete subject.pocket;return;
      }
    }
  }
  function shatter(b,impact,opts,emit){
    if(b.id!==12||impact<=(opts.soft?1700:850)||b.out)return false;
    b.out=true;b.shattered=true;b.vx=b.vy=0;
    opts.shattered=(opts.shattered||0)+1;emit('shatter',b,impact);
    return true;
  }
  function step(balls,opts,emit) {
    let moving=false;
    for (const b of balls) {
      if(b.out)continue;
      let v=Math.hypot(b.vx,b.vy);
      b.x+=b.vx*DT; b.y+=b.vy*DT;
      b.roll+=v*DT/R;
      const decay=v ? Math.max(0,1-(242+v*.11)*DT/v):0;
      b.vx*=decay; b.vy*=decay;
      if (b.x<65||b.x>W-65||b.y<65||b.y>H-65) {
        const p=pockets.find(([x,y])=>Math.hypot(x-b.x,y-b.y)<(x===500?39:58)+(Bag.scoring(b.id)?opts.wide||0:0));
        if(p) {
          b.out=true; b.vx=b.vy=0;
          emit('sink',b,p); continue;
        }
        for (const [k,max] of [['x',W],['y',H]]) {
          const side=b[k]<R?1:b[k]>max-R?-1:0;
          if(!side)continue;
          b[k]=side>0?R:max-R;
          if(b['v'+k]*side<0) {
            const speed=Math.abs(b['v'+k]);
            if(shatter(b,speed,opts,emit))break;
            b['v'+k]*=-.84;
            if(speed>16) {b.banks++; emit('rail',b,speed);}
          }
        }
      }
    }
    for(let i=0;i<balls.length;i++){
      const a=balls[i];
      if(a.out)continue;
      for(let j=i+1;j<balls.length;j++){
        const b=balls[j]; if(b.out)continue;
        let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
        if(d>=2*R||!d){if(opts.phasing===b)opts.phasing=null;continue}
        if(!a.id&&opts.phase){opts.phase=false;opts.phasing=b}
        if(opts.phasing===b)continue;
        // Rewind overlapping balls to first contact so thin cuts match the guide.
        const ux=a.vx-b.vx,uy=a.vy-b.vy,speed2=ux*ux+uy*uy;
        const approach=dx*ux+dy*uy;
        const rewind=approach>0?Math.min(DT,(Math.sqrt(approach*approach+speed2*(4*R*R-d*d))-approach)/speed2):0;
        a.x-=a.vx*rewind;a.y-=a.vy*rewind;
        b.x-=b.vx*rewind;b.y-=b.vy*rewind;
        dx+=ux*rewind;dy+=uy*rewind;d=Math.hypot(dx,dy);
        dx/=d;dy/=d;
        const shift=(2*R-d)*.5+.0001;
        a.x-=dx*shift; a.y-=dy*shift;
        b.x+=dx*shift; b.y+=dy*shift;
        const impact=(a.vx-b.vx)*dx+(a.vy-b.vy)*dy;
        if(impact<=0)continue;
        const ma=a.id===22?2:1,mb=b.id===22?2:1;
        const push=1.95*impact*mb/(ma+mb);
        a.vx-=push*dx; a.vy-=push*dy;
        b.vx+=push*dx*ma/mb; b.vy+=push*dy*ma/mb;
        if(a.id===0 && !opts.hit){
          opts.hit=true;
          if(opts.stop) a.vx=a.vy=0;
          const spin=(opts.spin||0)*.36-(opts.draw?.45:0);
          // Spin is applied along the impact normal. Anchor kills the tangent.
          a.vx+=push*dx*spin;a.vy+=push*dy*spin;
        }
        a.x+=a.vx*rewind;a.y+=a.vy*rewind;
        b.x+=b.vx*rewind;b.y+=b.vy*rewind;
        if(impact>14)emit('hit',b,impact,a);
        shatter(b,impact,opts,emit);
        if(shatter(a,impact,opts,emit))break;
      }
      moving=moving || !!(a.vx||a.vy);
    }
    return moving;
  }
  function trace(balls,origin,dx,dy,wide=0) {
    const {x,y}=origin;
    const tx=dx?(dx>0?W-R-x:R-x)/dx:Infinity, ty=dy?(dy>0?H-R-y:R-y)/dy:Infinity;
    let dist=Math.max(0,Math.min(tx,ty)),target=null,pocket=null;
    for(const b of balls) {
      if(b===origin||b.out||(!b.id&&origin.id))continue;
      const u=b.x-x,v=b.y-y,along=u*dx+v*dy,side=u*dy-v*dx;
      if(along<=0||Math.abs(side)>=R*2)continue;
      const t=Math.max(0,along-Math.sqrt(4*R*R-side*side));
      if(t<dist){dist=t;target=b;}
    }
    for(const p of pockets) {
      const u=p[0]-x,v=p[1]-y,along=u*dx+v*dy,side=u*dy-v*dx;
      const radius=(p[0]===500?39:58)+wide;
      if(along<0||Math.abs(side)>radius)continue;
      const t=along-Math.sqrt(radius*radius-side*side);
      if(t<dist){dist=Math.max(0,t);pocket=p;target=null;}
    }
    return {x:x+dist*dx,y:y+dist*dy,dist,target,pocket,vertical:tx<ty};
  }
  // Nudge a near-perfect pointer aim toward a clear pocket line. Keyboard aim stays exact.
  function assist(balls,angle,tolerance=5){
    const q=balls[0];
    let nearest=angle,error=.035;
    for(const b of balls.slice(1)){
      if(b.out||Bag.hazard(b.id))continue;
      const u=b.x-q.x,v=b.y-q.y;
      if(Math.abs(u*Math.sin(angle)-v*Math.cos(angle))>2*R+tolerance)continue;
      for(const p of pockets){
        const aimX=clamp(p[0],R,W-R),aimY=clamp(p[1],R,H-R);
        const heading=Math.atan2(aimY-b.y,aimX-b.x);
        const dx=Math.cos(heading),dy=Math.sin(heading);
        const x=u-dx*R*2,y=v-dy*R*2;
        if(x*dx+y*dy<.23*Math.hypot(x,y))continue;
        const candidate=Math.atan2(y,x);
        const diff=Math.abs(Math.atan2(Math.sin(candidate-angle),Math.cos(candidate-angle)));
        if(diff>=error||diff*Math.hypot(x,y)>tolerance)continue;
        if(trace(balls,q,Math.cos(candidate),Math.sin(candidate)).target!==b)continue;
        if(trace(balls,b,dx,dy).pocket!==p)continue;
        nearest=candidate;error=diff;
      }
    }
    return nearest;
  }
  function strike(balls,gear,angle,power,spin,s={}){
    const speed=(235+power*1305)*(gear.shaft==='rocket'?1.25:1)*(s.active?.includes('red')?2:1);
    for(const b of balls)b.banks=0;
    balls[0].vx=Math.cos(angle)*speed;balls[0].vy=Math.sin(angle)*speed;
    return {power,spin,phase:s.active?.includes('purple'),soft:s.wild?.includes('velvet'),stop:gear.core==='stop',draw:gear.core==='draw',wide:gear.tip==='wide'?10:0,pots:[],scratch:false};
  }
  function preview(s,angle,power){
    const lenses=s.sights||[],has=k=>lenses.includes(k);
    const full=has('clair')||has('borrowed')||has('fragile')||s.loaded||s.active?.includes('blue')||
      (has('midnight')&&s.shots===1)||(has('overclock')&&power<.5)||['cue','object','rail'].every(has);
    if(has('blind')||!full&&!['cue','object','rail','geo','tunnel','sixth','glass'].some(has))return null;
    const balls=s.balls.map(b=>({...b}));
    const shot=strike(balls,s.gear,angle,power,s.spin,s);
    const paths=[],from=new Map(),bounced=new Set();
    // Motion between contacts is straight. Record only the exact event endpoints.
    function segment(b,to,kind){
      const prev=from.get(b);
      if(prev&&Math.hypot(to[0]-prev.xy[0],to[1]-prev.xy[1])>.5){
        const allowed=has('tunnel')?b.id:full||(prev.rail?(has('geo')||has('rail')&&!bounced.has(b)):b.id&&has('object'));
        if(prev.rail)bounced.add(b);
        if(allowed)paths.push({id:b.id,points:[prev.xy,to],rail:prev.rail,kind});
      }
      from.set(b,{xy:to,rail:kind==='rail'});
    }
    for(const b of balls)if(!b.out)from.set(b,{xy:[b.x,b.y],rail:false});
    function event(kind,b,p,a){
      segment(b,kind==='sink'?p:[b.x,b.y],kind);
      if(a)segment(a,[a.x,a.y],kind);
    }
    for(let i=0;i<3000;i++)if(!step(balls,shot,event))break;
    for(const b of balls)if(!b.out)segment(b,[b.x,b.y],'stop');
    const q=balls[0];
    return {paths,full:full&&!has('tunnel'),scratch:has('sixth')&&q.out,broken:has('glass')&&!!shot.shattered,landing:!has('tunnel')&&(full||has('cue'))?{x:q.x,y:q.y,scratch:q.out}:null};
  }
  root.Pool={strike,preview,layouts,deal,opening,W,H,R,DT,pockets,clamp,ball,rack,respot,step,trace,assist};
})(typeof window==='undefined'?module.exports:window);
