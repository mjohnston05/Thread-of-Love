'use strict';
(async()=>{
  const D=MAZE_DATA,canvas=document.querySelector('#game'),ctx=canvas.getContext('2d'),dialog=document.querySelector('#dialog'),art=document.querySelector('#dialog-art'),dc=art.getContext('2d'),buttons=document.querySelector('#dialog-buttons');
  const TORCH_HAND_OFFSETS={"down":[[6,-9],[6,-8],[6,-9],[6,-10]],"left":[[3,-8],[3,-9],[3,-8],[4,-9]],"right":[[-3,-8],[-4,-9],[-3,-8],[-5,-8]],"up":[[6,-8],[6,-8],[6,-8],[5,-9]]};
  const W=912,H=956,assets={},cache=new Map();ctx.imageSmoothingEnabled=false;dc.imageSmoothingEnabled=false;
  function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function lines(text,width,scale){const max=Math.max(1,Math.floor(width/(6*scale))),result=[];for(const paragraph of text.toUpperCase().replace(/[’‘]/g,"'").replace(/[—–]/g,'-').split('\n')){let line='';for(const word of paragraph.split(/\s+/)){if(line&&line.length+word.length+1>max){result.push(line);line='';}if(word.length>max){if(line){result.push(line);line='';}for(let i=0;i<word.length;i+=max)result.push(word.slice(i,i+max));}else line+=(line?' ':'')+word;}result.push(line);}return result;}
  function pixelText(context,text,x,y,width,scale=2,color='#fff4d4',align='center'){
    const key=[text,width,scale,color,align].join('|');let image=cache.get(key);
    if(!image){const rows=lines(text,width,scale);image=makeCanvas(width,Math.max(1,rows.length*9*scale-2*scale));const c=image.getContext('2d');c.fillStyle=color;rows.forEach((line,li)=>{const offset=align==='center'?Math.floor((width-(line.length*6*scale-scale))/2):0;[...line].forEach((ch,ci)=>{(D.font[ch]||D.font['?']).split('/').forEach((row,ri)=>[...row].forEach((bit,bi)=>{if(bit==='1')c.fillRect(offset+ci*6*scale+bi*scale,li*9*scale+ri*scale,scale,scale);}));});});if(cache.size>220)cache.delete(cache.keys().next().value);cache.set(key,image);}
    context.drawImage(image,Math.round(x),Math.round(y));return image.height;
  }
  function polygon(context,points,color){context.fillStyle=color;context.beginPath();context.moveTo(...points[0]);for(const p of points.slice(1))context.lineTo(...p);context.closePath();context.fill();}
  function frame(context,width,height){
    context.clearRect(0,0,width,height);for(const [n,color] of [[0,'#17120e'],[3,'#704b24'],[6,'#d8aa51'],[9,'#ffe2a0'],[12,'#8d622e'],[15,'#1e3450'],[18,'#365c85']])polygon(context,[[n+6,n],[width-n-6,n],[width-n,n+6],[width-n,height-n-6],[width-n-6,height-n],[n+6,height-n],[n,height-n-6],[n,n+6]],color);
    context.fillStyle='#3b618a';for(let y=26;y<height-24;y+=12)for(let x=26;x<width-24;x+=16)if((x*7+y*3)%11<3)context.fillRect(x,y,2,2);
    for(const flipX of [false,true])for(const flipY of [false,true])for(const [x,y,w,h,col] of [[8,8,20,20,'#30200f'],[10,10,16,16,'#be8d3c'],[12,12,12,12,'#f4d27e'],[14,14,8,8,'#8d622e'],[14,14,6,2,'#ffebba'],[14,16,2,4,'#e8bd65']]){context.fillStyle=col;context.fillRect(flipX?width-x-w:x,flipY?height-y-h:y,w,h);}
    context.fillStyle='#162d4a';context.fillRect(40,109,width-80,2);context.fillStyle='#5378a1';context.fillRect(40,111,width-80,2);
  }
  function button(text,x,y,w,h,action,disabled=false){
    const b=document.createElement('button');b.type='button';b.className='pixel-button';b.setAttribute('aria-label',text);b.disabled=disabled;Object.assign(b.style,{left:x/art.width*100+'%',top:y/art.height*100+'%',width:w/art.width*100+'%',height:h/art.height*100+'%'});
    const c=makeCanvas(w,h),cctx=c.getContext('2d');cctx.imageSmoothingEnabled=false;
    function paint(hover=false){cctx.fillStyle='#24190e';cctx.fillRect(0,0,w,h);cctx.fillStyle='#b48235';cctx.fillRect(4,4,w-8,h-8);cctx.fillStyle=hover&&!disabled?'#3c6591':'#254568';cctx.fillRect(6,6,w-12,h-12);cctx.fillStyle='#e7c678';cctx.fillRect(6,6,w-12,2);pixelText(cctx,text,14,Math.floor((h-14)/2),w-28,2,disabled?'#8b9aab':'#fff1cd');}
    paint();b.append(c);b.addEventListener('pointerenter',()=>paint(true));b.addEventListener('pointerleave',()=>paint());b.addEventListener('click',()=>{action();renderDialog();});buttons.append(b);return b;
  }
  const names=['floor','walls','heart','empty-heart','spikes','mirror','guardian','door-wall','key','lock','skull','trophy',...['down','left','right','up'].flatMap(d=>[0,1,2,3].map(i=>d+'_'+i))];
  try{
    await Promise.all([...new Set(names)].map(name=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{assets[name]=im;resolve();};im.onerror=()=>reject(new Error('Could not load assets/'+name+'.png'));im.src='assets/'+name+'.png';})));
    const heartObstacle=new Image();await new Promise((resolve,reject)=>{heartObstacle.onload=resolve;heartObstacle.onerror=()=>reject(new Error('Could not load the burning heart.'));heartObstacle.src='assets/burning-heart.png';});assets.burningHeart=heartObstacle;
  }catch(error){document.querySelector('#loading').textContent='The game could not load. Please refresh the page. '+error.message;return;}
  const engine=new MazeEngine();let elapsed=0,last=performance.now(),dialogRevision=-1,worldRoute=-1,wallCanvas;
  // Expose gameplay state for local testing without storing personal data.
  window.threadOfLove={engine};
  const sprites={};for(const direction of ['down','up','left','right'])for(let f=0;f<4;f++){
    const name=direction+'_'+f;for(let level=0;level<=32;level++){const c=makeCanvas(32,40),cc=c.getContext('2d');cc.drawImage(assets[name],0,0);cc.globalCompositeOperation='source-atop';cc.fillStyle=`rgba(0,0,0,${1-level/32})`;cc.fillRect(0,0,32,40);sprites[name+'_'+level]=c;}
  }
  function rebuildWalls(){wallCanvas=makeCanvas(W,W);const c=wallCanvas.getContext('2d');c.drawImage(assets.walls,0,0);if(engine.route!==0)c.clearRect(engine.exitX+8,engine.exitY-12,32,24);worldRoute=engine.route;}
  function imageCenter(im,x,y){ctx.drawImage(im,Math.round(x-im.width/2),Math.round(y-im.height/2));}
  function drawKey(x,y){
    // Scale the original artwork at draw time, never rewrite its pixels.
    const im=assets.key,w=im.width*.8,h=im.height*.8;
    ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(im,x-w/2,y-h/2,w,h);ctx.restore();
  }
  function drawThreads(){for(const route of engine.routes()){
    ctx.lineCap='round';ctx.lineJoin='round';for(const [width,color] of [[13,'#3c0b20'],[8,'#81142e'],[4,'#f53c5f'],[1,'#ffc0c9']]){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(...route[0]);for(const p of route.slice(1))ctx.lineTo(...p);ctx.stroke();}
    let segments=[],length=0;for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);segments.push([length,l,a,b]);length+=l;}
    for(let d=(elapsed*38)%48;d<length;d+=48){const segment=segments.find(([start,l])=>d>=start&&d<=start+l);if(!segment)continue;const [start,l,a,b]=segment,t=(d-start)/l,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l;ctx.lineWidth=2;ctx.strokeStyle='#ffe0e5';ctx.beginPath();ctx.moveTo(x-dx*6-dy*4,y-dy*6+dx*4);ctx.lineTo(x,y);ctx.lineTo(x-dx*6+dy*4,y-dy*6-dx*4);ctx.stroke();}
  }}
  function drawWorld(){
    if(worldRoute!==engine.route)rebuildWalls();ctx.clearRect(0,0,W,H);ctx.fillStyle='black';ctx.fillRect(0,0,W,W);ctx.save();
    if(engine.limited){const points=engine.visibility.polygon(engine.x,engine.y,engine.gateRect());ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.clip();}
    ctx.drawImage(assets.floor,0,0);drawThreads();
    for(const o of engine.obstacles)if(!engine.solved.has(o.id))imageCenter(o.kind==='heart'?assets.burningHeart:assets[o.kind],o.x,o.y+(o.kind==='heart'?Math.sin(elapsed*5+o.question)*1.2:0));
    if(engine.showcase){for(const cell of D.keyCells)drawKey(48+(cell[0]+.5)*48,48+(cell[1]+.5)*48);}else if(!engine.hasKey)drawKey(engine.keyX,engine.keyY);
    if(engine.limited){const gradient=ctx.createRadialGradient(engine.x,engine.y,96,engine.x,engine.y,270);for(let i=0;i<=12;i++){const t=i/12;gradient.addColorStop(t,`rgba(0,0,0,${t*t*(3-2*t)})`);}ctx.fillStyle=gradient;ctx.fillRect(0,0,W,W);}
    ctx.restore();ctx.drawImage(wallCanvas,0,0);if(engine.route!==0)imageCenter(assets['door-wall'],456,864);
    if(!engine.exitOpen){imageCenter(assets['door-wall'],engine.exitX+24,engine.exitY);if(engine.lockDiscovered)imageCenter(assets.lock,engine.exitX+24,engine.exitY);}
    const brightness=engine.limited?engine.brightness:1;ctx.fillStyle=`rgba(0,0,0,${1-brightness})`;ctx.fillRect(0,0,W,W);
    const f=engine.walking?Math.floor(engine.animation/.11)%4:0;
    const playerSprite=sprites[engine.facing+'_'+f+'_'+Math.round(brightness*32)];
    if(engine.facing!=='up')imageCenter(playerSprite,engine.x,engine.y-5);
    const [handDX,handDY]=TORCH_HAND_OFFSETS[engine.facing][f];
    const gripX=engine.x+handDX,lean=engine.facing==='down'?4:0;
    const tx=gripX+lean,ty=engine.y+handDY,sway=1.4*Math.sin(elapsed*10+tx),color=rgb=>'#'+rgb.map(v=>Math.round(v*brightness).toString(16).padStart(2,'0')).join('');
    if(lean)polygon(ctx,[[gripX+2,ty+3],[gripX+6,ty+3],[gripX+2,ty+8],[gripX+2,ty+13],[gripX-2,ty+13],[gripX-2,ty+8]],color([128,80,42]));
    else polygon(ctx,[[tx-2,ty+3],[tx+2,ty+3],[tx+2,ty+13],[tx-2,ty+13]],color([128,80,42]));
    polygon(ctx,[[tx-3,ty+3],[tx-3,ty-2],[tx+sway,ty-12],[tx+3,ty-2],[tx+3,ty+3]],color([255,114,13]));polygon(ctx,[[tx-2,ty+2],[tx,ty-6],[tx+2,ty+2]],color([255,230,160]));
    if(engine.facing==='up')imageCenter(playerSprite,engine.x,engine.y-5);
    if(!engine.modal){const o=engine.nearObstacle();if(o)pixelText(ctx,'Press E to interact',Math.max(8,Math.min(W-248,o.x-120)),Math.max(8,o.y-48),240,2,'#ffe6a2');if(engine.nearKey())pixelText(ctx,'Press F to pick up key',Math.max(8,Math.min(W-296,engine.keyX-144)),engine.keyY-48,288,2,'#ffe6a2');if(engine.hasKey&&!engine.exitOpen&&engine.nearDoor())pixelText(ctx,'Press F to unlock',Math.max(8,Math.min(W-272,engine.exitX+24-132)),engine.exitY+(engine.exitDirection===1?-57:32),264,2,'#ffe6a2');}
    ctx.drawImage(assets.floor,0,W,W,44,0,W,W,44);for(let i=0;i<5;i++)ctx.drawImage(i<engine.health?assets.heart:assets['empty-heart'],20+i*35,W+10);if(engine.hasKey)pixelText(ctx,'Key: Found',218,W+15,240,2,'#ffe6a2','left');pixelText(ctx,'Obstacles cleared: '+engine.solved.size+'/20',W-380,W+15,360,2,'#f6edf1');
  }
  function renderDialog(){
    if(dialogRevision===engine.revision)return;dialogRevision=engine.revision;const m=engine.modal;buttons.replaceChildren();if(!m){dialog.hidden=true;canvas.focus({preventScroll:true});return;}
    dialog.hidden=false;const width=m.type==='pause'?600:720,height=m.type==='pause'?380:m.type==='thought'?340:540;art.width=width;art.height=height;dialog.style.width=(width/912*100)+'%';dialog.style.aspectRatio=width+'/'+height;dc.imageSmoothingEnabled=false;frame(dc,width,height);let description='';
    function text(y,t,scale=2,color='#d2e1ef'){description+=t+' ';pixelText(dc,t,40,y,width-80,scale,color);}
    function title(t){text(38,t,3,'#ffe6a2');dialog.setAttribute('aria-label',t);}
    if(m.type==='start'){
      title('The Thread of Love');text(82,"Mary Wroth's Sonnet 77");text(145,'Every direction has its trials.',2,'#fff6de');text(185,'Explore the maze. Answer questions to clear obstacles. Find a key, then follow the glowing thread to escape.');text(265,'Keep moving: standing still lets your light fade.');text(328,'WASD:move     E:interact     F:use     Q:pause');button('Enter the labyrinth [Space]',116,430,488,50,()=>engine.newRun());
    }else if(m.type==='pause'){
      title('Paused');button('Resume [Q]',90,138,420,48,()=>engine.togglePause());button('Restart',90,202,420,48,()=>engine.newRun());button('Showcase mode: '+(engine.showcase?'On':'Off'),90,266,420,48,()=>engine.toggleShowcase());
    }else if(m.type==='thought'){
      title('The door is locked.');text(156,'Hmm... there must be a key somewhere around here.',2,'#fff6de');button('Continue [Space]',196,258,328,42,()=>engine.setModal(null));
    }else if(m.type==='quiz'){
      const o=m.obstacle,q=D.questions[o.question],[heading,desc]=D.themes[o.kind];pixelText(dc,heading,40,32,640,3,'#ffe6a2');dialog.setAttribute('aria-label',heading);description=heading+' ';text(68,o.id==='guardian-5'?'I guard the thread of love. Answer to follow its path.':desc);text(128,q.prompt,2,'#fff6de');q.choices.forEach((choice,i)=>button((i+1)+'.  '+choice,40,198+i*52,640,42,()=>engine.answer(i),m.resolved||m.wrong.has(i)));text(366,m.feedback,2,m.resolved?'#a8efb0':m.wrong.size?'#ffb5a7':'#d2e1ef');button(m.resolved?'Continue [Space]':'Step back [Esc]',352,460,328,42,()=>engine.setModal(null));
    }else if(m.type==='dead'||m.type==='victory'){
      const won=m.type==='victory';title(won?'Congratulations!':'Your light has faded');text(82,won?'You followed the thread of love.':'The labyrinth has claimed you - for now.');const im=won?assets.trophy:assets.skull;dc.drawImage(im,Math.round(360-im.width/2),Math.round(230-im.height/2));if(won){text(344,'You escaped the labyrinth!',2,'#fff6de');text(382,'Obstacles cleared: '+engine.solved.size+'/20');text(410,'Hearts remaining: '+engine.health+'/5');}else{text(360,'Your journey is not over.',2,'#fff6de');text(412,'Press space to respawn');}button(won?'Play again [Space]':'Respawn [Space]',196,460,328,42,()=>engine.newRun());
    }
    document.querySelector('#dialog-description').textContent=description;document.querySelector('#status').textContent=description;requestAnimationFrame(()=>buttons.querySelector('button:not(:disabled)')?.focus({preventScroll:true}));
  }
  const held=new Set();document.addEventListener('keydown',event=>{const key=event.key.toLowerCase();if(event.target.closest('.pixel-button')&&key===' ')return;if(!['w','a','s','d','e','f','q',' ','escape','1','2','3'].includes(key))return;if(event.target.closest('.touch-controls'))return;event.preventDefault();if(held.has(key))return;held.add(key);engine.input(key);renderDialog();});document.addEventListener('keyup',event=>{const key=event.key.toLowerCase();held.delete(key);engine.keys.delete(key);});
  function autoPause(){held.clear();engine.keys.clear();if(!engine.modal)engine.togglePause();renderDialog();}
  window.addEventListener('blur',autoPause);document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause();});
  canvas.addEventListener('pointerdown',()=>canvas.focus({preventScroll:true}));
  document.querySelectorAll('[data-move]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);engine.input(b.dataset.move);});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>engine.keys.delete(b.dataset.move));});
  document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>{engine.input(b.dataset.action);renderDialog();}));
  document.querySelector('#fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('#game-shell').requestFullscreen();}catch{document.querySelector('#status').textContent='Full screen is not available in this browser.';}});
  document.querySelector('#loading').remove();renderDialog();
  function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;if(!engine.modal)elapsed+=dt;engine.update(dt);drawWorld();renderDialog();requestAnimationFrame(loop);}requestAnimationFrame(loop);
})();
