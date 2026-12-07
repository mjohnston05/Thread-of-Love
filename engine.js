'use strict';
// Exact maze geometry and gameplay, independent of browser drawing.
(() => {
  const D=globalThis.MAZE_DATA, W=912, M=48, C=48;
  const center=cell=>cell.map(v=>M+(v+.5)*C);
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function rayBox(x,y,dx,dy,r){
    let near=0,far=Infinity;
    for(const [p,d,lo,hi] of [[x,dx,r[0],r[2]],[y,dy,r[1],r[3]]]){
      if(Math.abs(d)<1e-12){if(p<lo||p>hi)return null;continue;}
      let a=(lo-p)/d,b=(hi-p)/d;if(a>b)[a,b]=[b,a];
      near=Math.max(near,a);far=Math.min(far,b);if(far<near)return null;
    }
    return near;
  }
  class Visibility{
    constructor(walls){
      this.rects=walls.map(([x1,y1,x2,y2])=>[Math.min(x1,x2)-8,Math.min(y1,y2)-8,Math.max(x1,x2)+8,Math.max(y1,y2)+8]);
      this.buckets=new Map();this.radius=1400;this.cache='';
      this.rects.forEach((r,i)=>{for(let x=Math.floor(r[0]/C);x<=Math.floor(r[2]/C);x++)for(let y=Math.floor(r[1]/C);y<=Math.floor(r[3]/C);y++){
        const key=x+','+y;if(!this.buckets.has(key))this.buckets.set(key,[]);this.buckets.get(key).push(i);
      }});
    }
    cast(x,y,dx,dy,gate=null){
      let bx=Math.floor(x/C),by=Math.floor(y/C),sx=dx>=0?1:-1,sy=dy>=0?1:-1;
      let tx=Math.abs(dx)>1e-12?((bx+(sx>0?1:0))*C-x)/dx:Infinity;
      let ty=Math.abs(dy)>1e-12?((by+(sy>0?1:0))*C-y)/dy:Infinity;
      const dtx=C/Math.abs(dx),dty=C/Math.abs(dy),seen=new Set();let best=this.radius,hit=null;
      if(gate){const t=rayBox(x,y,dx,dy,gate);if(t!==null&&t<best){best=t;hit=-1;}}
      for(let step=0;step<65;step++){
        for(const i of this.buckets.get(bx+','+by)||[]){if(seen.has(i))continue;seen.add(i);const t=rayBox(x,y,dx,dy,this.rects[i]);if(t!==null&&t<best){best=t;hit=i;}}
        const edge=Math.min(tx,ty);if(best<=edge+1e-8||edge>this.radius)break;
        if(tx<ty){bx+=sx;tx+=dtx;}else if(ty<tx){by+=sy;ty+=dty;}else{bx+=sx;by+=sy;tx+=dtx;ty+=dty;}
      }
      return [best,hit];
    }
    polygon(x,y,gate){
      const key=x.toFixed(3)+','+y.toFixed(3)+','+(gate?gate.join(','):'open');if(key===this.cache)return this.points;
      let pending=new Set(Array.from({length:144},(_,i)=>i*Math.PI*2/144));const rays=new Map(),expanded=new Set();
      for(let pass=0;pass<6;pass++){
        const hits=new Set();for(const angle of pending){const dx=Math.cos(angle),dy=Math.sin(angle),[t,hit]=this.cast(x,y,dx,dy,gate);rays.set(angle,[x+t*dx,y+t*dy]);if(hit!==null)hits.add(hit);}
        pending=new Set();for(const hit of hits){if(expanded.has(hit))continue;expanded.add(hit);const r=hit===-1?gate:this.rects[hit];for(const [cx,cy] of [[r[0],r[1]],[r[2],r[1]],[r[2],r[3]],[r[0],r[3]]]){
          const angle=Math.atan2(cy-y,cx-x);for(const eps of [-.00001,0,.00001]){const a=(angle+eps+Math.PI*2)%(Math.PI*2);if(!rays.has(a))pending.add(a);}
        }}if(!pending.size)break;
      }
      this.cache=key;this.points=[...rays].sort((a,b)=>a[0]-b[0]).map(v=>v[1]);return this.points;
    }
  }
  class MazeEngine{
    constructor(rng=Math.random){this.rng=rng;this.limited=true;this.showcase=false;this.keys=new Set();this.revision=0;this.newRun();this.modal={type:'start'};}
    newRun(route=null,key=null){
      this.route=route===null?Math.floor(this.rng()*D.routes.length):route;
      const allowedKeys=D.keyCells.filter(cell=>this.route!==3||cell[0]!==15||cell[1]!==15);
      this.keyCell=key&&allowedKeys.some(cell=>cell[0]===key[0]&&cell[1]===key[1])?key:allowedKeys[Math.floor(this.rng()*allowedKeys.length)];
      [this.keyX,this.keyY]=center(this.keyCell);this.x=456;this.y=456;this.facing='down';this.walking=false;this.animation=0;
      this.health=5;this.hasKey=false;this.exitOpen=false;this.lockDiscovered=false;this.solved=new Set();this.elapsed=0;this.brightness=1;this.modal=null;this.savedModal=null;this.keys.clear();this.hintArmed=true;
      this.exitX=M+D.exitColumns[this.route]*C;this.exitY=D.exitDirections[this.route]===1?864:48;this.exitDirection=D.exitDirections[this.route];
      this.walls=D.walls.map(v=>v.slice());if(this.route!==0){this.walls=this.walls.filter(w=>!(w[0]===this.exitX&&w[1]===this.exitY&&w[2]===this.exitX+48&&w[3]===this.exitY));this.walls.push([432,864,480,864]);}
      this.visibility=new Visibility(this.walls);this.obstacles=[];let q=0;
      for(const [kind,cells] of Object.entries(D.obstacles))cells.forEach((cell,i)=>{let [x,y]=center(cell);const [ox,oy]=D.obstacleOffsets[kind+'-'+(i+1)]||[0,0];x+=ox;y+=oy;this.obstacles.push({id:kind+'-'+(i+1),kind,x,y,question:q++});});
      this.revision++;
    }
    gateRect(){return this.exitOpen?null:[this.exitX-8,this.exitY-8,this.exitX+56,this.exitY+8];}
    hitsWall(x,y){return this.walls.some(([x1,y1,x2,y2])=>Math.hypot(x-clamp(x,Math.min(x1,x2),Math.max(x1,x2)),y-clamp(y,Math.min(y1,y2),Math.max(y1,y2)))<=15);}
    blocked(x,y){return this.hitsWall(x,y)||this.obstacles.some(o=>!this.solved.has(o.id)&&Math.abs(x-o.x)<22&&Math.abs(y-o.y)<22)||(!this.exitOpen&&Math.hypot(x-clamp(x,this.exitX,this.exitX+48),y-this.exitY)<=15);}
    canSee(x,y){const dx=x-this.x,dy=y-this.y,d=Math.hypot(dx,dy);return d<1e-6||this.visibility.cast(this.x,this.y,dx/d,dy/d)[0]>=d-.5;}
    nearObstacle(){if(this.modal)return null;return this.obstacles.filter(o=>!this.solved.has(o.id)&&distance(this,o)<=38&&this.canSee(o.x,o.y)).sort((a,b)=>distance(this,a)-distance(this,b))[0]||null;}
    nearKey(){return !this.modal&&!this.hasKey&&Math.hypot(this.x-this.keyX,this.y-this.keyY)<=25&&this.canSee(this.keyX,this.keyY);}
    nearDoor(){return Math.hypot(this.x-this.exitX-24,this.y-this.exitY)<=48&&this.canSee(this.exitX+24,this.exitY);}
    setModal(modal){this.modal=modal;this.keys.clear();this.walking=false;this.revision++;}
    togglePause(){if(this.modal?.type==='start')return;if(this.modal?.type==='pause'){this.modal=this.savedModal;this.savedModal=null;}else{this.savedModal=this.modal;this.modal={type:'pause'};}this.keys.clear();this.walking=false;this.revision++;}
    toggleShowcase(){this.showcase=!this.showcase;if(this.showcase){this.savedLighting=this.limited;this.limited=false;}else this.limited=this.savedLighting;this.revision++;}
    toggleLighting(){this.limited=!this.limited;this.revision++;}
    interact(){const o=this.nearObstacle();if(o)this.setModal({type:'quiz',obstacle:o,resolved:false,wrong:new Set(),feedback:'Choose 1, 2, or 3. Wrong answers cost one heart.'});}
    use(){if(this.modal)return;if(this.nearKey()){this.hasKey=true;this.hintArmed=true;this.revision++;}else if(this.hasKey&&!this.exitOpen&&this.nearDoor()){this.exitOpen=true;this.revision++;}}
    answer(choice){const m=this.modal;if(m?.type!=='quiz'||m.resolved||m.wrong.has(choice))return;const q=D.questions[m.obstacle.question];
      if(choice===q.answer){this.solved.add(m.obstacle.id);m.resolved=true;m.feedback='Correct! '+q.explanation+'\nThis obstacle stays cleared until you die or start a new run.';}
      else{m.wrong.add(choice);this.health=Math.max(0,this.health-1);m.feedback='Not quite. One heart lost. Try another answer.';if(!this.health)this.setModal({type:'dead'});}
      this.revision++;
    }
    input(key){
      if(key==='q'){this.togglePause();return;}
      const m=this.modal;if(m){if(m.type==='pause'){if(key==='escape')this.togglePause();return;}
        if(m.type==='quiz'){if(['1','2','3'].includes(key))this.answer(Number(key)-1);else if(key==='escape'||key===' '&&m.resolved)this.setModal(null);}
        else if(key===' '){if(m.type==='start'||m.type==='dead'||m.type==='victory')this.newRun();else if(m.type==='thought')this.setModal(null);}else if(key==='escape'&&m.type==='thought')this.setModal(null);return;
      }
      if(key==='e')this.interact();else if(key==='f')this.use();else if(key==='escape')this.togglePause();
      else if('wasd'.includes(key)&&key.length===1){this.facing={w:'up',a:'left',s:'down',d:'right'}[key];this.keys.add(key);}
    }
    update(dt){
      if(this.modal)return;dt=Math.min(.05,Math.max(0,dt));const before=this.elapsed;this.elapsed+=dt;
      const dx=Number(this.keys.has('d'))-Number(this.keys.has('a')),dy=Number(this.keys.has('s'))-Number(this.keys.has('w')),length=Math.hypot(dx,dy);const ox=this.x,oy=this.y;
      if(length){if(dx&&!dy)this.facing=dx>0?'right':'left';else if(dy&&!dx)this.facing=dy>0?'down':'up';const mx=dx/length*165*dt,my=dy/length*165*dt,steps=Math.max(1,Math.ceil(Math.max(Math.abs(mx),Math.abs(my))/2));for(let i=0;i<steps;i++){if(!this.blocked(this.x+mx/steps,this.y))this.x+=mx/steps;if(!this.blocked(this.x,this.y+my/steps))this.y+=my/steps;}}
      this.walking=Math.hypot(this.x-ox,this.y-oy)>.001;this.animation=this.walking?this.animation+dt:0;
      const active=Math.max(0,this.elapsed-Math.max(before,5));if(this.elapsed<=5)this.brightness=1;else this.brightness=clamp(this.brightness+(this.walking?active:-active/10),0,1);
      if(!this.exitOpen&&this.canSee(this.exitX+24,this.exitY))this.lockDiscovered=true;
      const near=this.nearDoor();if(!near)this.hintArmed=true;if(near&&!this.hasKey&&!this.exitOpen&&this.hintArmed){this.hintArmed=false;this.setModal({type:'thought'});}
      if(this.exitOpen&&this.x>this.exitX&&this.x<this.exitX+48&&(this.exitDirection===1?this.y-7>this.exitY:this.y+7<this.exitY))this.setModal({type:'victory'});
    }
    routes(){return (this.showcase?D.routes.map((_,i)=>i):[this.route]).map(i=>{const points=D.routes[i].map(center);points.push([M+(D.exitColumns[i]+.5)*C,D.exitDirections[i]===1?892:20]);return points;});}
  }
  globalThis.MazeEngine=MazeEngine;globalThis.MazeVisibility=Visibility;
})();
