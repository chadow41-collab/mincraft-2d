(() => {
'use strict';
const $ = s => document.querySelector(s);
const canvas = $('#game'), ctx = canvas.getContext('2d');
const W = 220, H = 56, BASE = 18, AIR = 0;
const B = {grass:1,dirt:2,stone:3,sand:4,wood:5,leaves:6,planks:7,coal:8,iron:9,gold:10,diamond:11,redstone:12,lapis:13,emerald:14,obsidian:15,bedrock:16,water:17,glass:18,brick:19,cobble:20,torch:21,chest:22,furnace:23,snow:24,cactus:25};
const defs = {
  1:['Herbe','#64a94b','🌿'],2:['Terre','#93613d','🟫'],3:['Pierre','#828b96','🪨'],4:['Sable','#e3c77a','🏖️'],5:['Bois','#936039','🪵'],6:['Feuilles','#4b9b52','🌳'],7:['Planches','#bd8955','🪚'],8:['Charbon','#343b46','⚫'],9:['Fer','#c5a58b','⛏️'],10:['Or','#f4c84a','🟡'],11:['Diamant','#49d9dd','💎'],12:['Redstone','#c84949','🔴'],13:['Lapis','#456cc5','🔷'],14:['Émeraude','#35bd83','💚'],15:['Obsidienne','#392b56','⬛'],16:['Bedrock','#252d3b','▪️'],17:['Eau','#4b9cdb','🌊'],18:['Verre','#b9e8ef','🔹'],19:['Briques','#ad594c','🧱'],20:['Cobblestone','#717b86','🪨'],21:['Torche','#ffd36b','🔥'],22:['Coffre','#b9823c','📦'],23:['Four','#646c77','🔥'],24:['Neige','#e9f4f8','❄️'],25:['Cactus','#4f9a5d','🌵']
};
const hotbar = [2,3,5,7,21,18,19,20,22], inv = {2:40,3:24,5:12,7:20,21:8,18:8,19:12,20:20,22:2,8:0,9:0,10:0,11:0,12:0,13:0,14:0};
const tribeDefs = [
  {name:'ChatGPT',short:'GPT',color:'#58d68d',dark:'#237e59',symbol:'✦',style:'bâtisseurs',aggression:0.72},
  {name:'Gemini',short:'GEM',color:'#69b8ff',dark:'#326dbd',symbol:'✧',style:'éclaireurs',aggression:0.82},
  {name:'Claude',short:'CLA',color:'#c39aef',dark:'#8153ae',symbol:'◆',style:'défenseurs',aggression:0.62},
  {name:'Grok',short:'GROK',color:'#ffad62',dark:'#bd6630',symbol:'✺',style:'raiders',aggression:1.0}
];
const tribeHomes = [22, 76, 130, 184];
const tribeData = tribeDefs.map((t,i)=>({
  homeX:tribeHomes[i],wood:8,stone:5,ore:0,kills:0,losses:0,level:1,
  structures:0,territory:12,target:(i+1)%4,raidCooldown:0
}));
const tools = {pickaxe:0,sword:0,axe:0,shovel:0,hoe:0};
const world = Array.from({length:W},()=>Array(H).fill(AIR)), surface = Array(W).fill(26);
let selected=0, zoom=1, paused=false, speed=1, day=1, clock=480, frame=0, oreMined=0, builds=0, filter='all', selectedAgent=null, follow=true, underground=false;
let camera={x:0,y:0}, player={x:8*BASE,y:0,vx:0,vy:0,onGround:false,hp:100,hunger:100,face:1};
const keys = Object.create(null), chat=[];
const rnd=(a,b)=>Math.floor(Math.random()*(b-a+1))+a;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const col=(x,y)=>world[clamp(x,0,W-1)]?.[clamp(y,0,H-1)] ?? AIR;
function set(x,y,id){if(x>=0&&x<W&&y>=0&&y<H)world[x][y]=id;}
function solid(id){return id!==AIR&&id!==B.water&&id!==B.leaves&&id!==B.torch;}
function ground(x){return surface[clamp(Math.round(x/BASE),0,W-1)]*BASE;}
function generate(){
 let h=24;
 for(let x=0;x<W;x++){
  h=clamp(h+rnd(-1,1)+(Math.sin(x*.13)*.45),16,32);
  surface[x]=Math.round(h+Math.sin(x*.055)*2);
  for(let y=surface[x];y<H;y++){
   let id=y===surface[x]?B.grass:(y<surface[x]+4?B.dirt:B.stone);
   if(y>H-3)id=B.bedrock;
   if(y===surface[x]&&(x<8||x>W-9))id=B.sand;
   if(y>surface[x]+5&&y<H-4&&Math.random()<.045)id=AIR;
   set(x,y,id);
  }
  if(x>4&&x<W-5&&Math.random()<.075&&col(x,surface[x]-1)===AIR){
   const trunk=rnd(3,5);for(let t=1;t<=trunk;t++)set(x,surface[x]-t,B.wood);
   for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=1;dy++)if(Math.abs(dx)+Math.abs(dy)<4&&col(x+dx,surface[x]-trunk+dy)===AIR)set(x+dx,surface[x]-trunk+dy,B.leaves);
  }
 }
 // Ore veins and caves
 const ores=[B.coal,B.iron,B.gold,B.redstone,B.lapis,B.diamond,B.emerald,B.obsidian];
 for(let n=0;n<380;n++){
  let x=rnd(2,W-3), y=rnd(surface[x]+5,H-5), id=ores[n%ores.length], count=rnd(2,7);
  for(let j=0;j<count;j++){let xx=x+rnd(-2,2),yy=y+rnd(-1,1);if(col(xx,yy)===B.stone)set(xx,yy,id);}
 }
 // A visible underground cavern network
 for(let n=0;n<36;n++){
  let cx=rnd(8,W-9),cy=rnd(32,49),rx=rnd(2,5),ry=rnd(1,2);
  for(let x=-rx;x<=rx;x++)for(let y=-ry;y<=ry;y++)if((x*x)/(rx*rx)+(y*y)/(ry*ry)<1)set(cx+x,cy+y,AIR);
 }
 // shallow lakes
 for(let x=25;x<34;x++)if(surface[x]<27){for(let y=surface[x]-2;y<surface[x];y++)set(x,y,B.water);}
}
generate();
const agents=[];
const agentNames=['Nova','Pixel','Echo','Atlas'];
tribeDefs.forEach((t,ti)=>{
 const home=tribeHomes[ti];
 for(let i=0;i<4;i++){
  const tile=home+[-2,0,2,4][i],x=tile*BASE;
  agents.push({
   id:ti+'-'+i,name:t.name+' '+agentNames[i],tribe:ti,role:['mineur','récolteur','bâtisseur','garde'][i],
   x,y:ground(x)-BASE*2,vx:0,vy:0,hp:100,hunger:100,wood:0,stone:0,ore:0,
   state:'Prêt à partir',face:1,rest:0,score:0,kills:0,goalX:x,goalY:0,targetX:null,targetY:null,
   job:'idle',jobTimer:0,thinkTimer:rnd(1,18),work:0,attackCooldown:0,flash:0,
   homeX:home*BASE,targetTribe:null,raidUntil:0,dead:false
  });
 }
});
player.y=ground(player.x)-BASE*2;
let lastRaidDay=1,lastDaySeen=1,warActive=false,warTicker=0;
function loadSave(){
 try{
  const raw=localStorage.getItem('mincraft2d-save-v2');if(!raw)return;
  const data=JSON.parse(raw);
  if(!data.world||data.world.length!==W)return;
  for(let x=0;x<W;x++)if(Array.isArray(data.world[x]))world[x]=data.world[x].slice(0,H);
  Object.assign(inv,data.inv||{});Object.assign(tools,data.tools||{});Object.assign(player,data.player||{});
  if(Array.isArray(data.agents)&&data.agents.length===agents.length)agents.forEach((a,i)=>Object.assign(a,data.agents[i]));
  if(Array.isArray(data.tribeData)&&data.tribeData.length===tribeData.length)tribeData.forEach((t,i)=>Object.assign(t,data.tribeData[i]));
  day=data.day||1;clock=Number.isFinite(data.clock)?data.clock:clock;oreMined=data.oreMined||0;builds=data.builds||0;
  lastRaidDay=data.lastRaidDay||1;warActive=!!data.warActive;
  agents.forEach(a=>{a.thinkTimer=Math.min(a.thinkTimer||0,20);a.dead=a.hp<=0;});
 }catch(error){console.warn('Sauvegarde locale ignorée',error);}
}
function saveGame(){
 try{localStorage.setItem('mincraft2d-save-v2',JSON.stringify({world,inv,tools,player,agents,tribeData,day,clock,oreMined,builds,lastRaidDay,warActive}));}
 catch(error){console.warn('Sauvegarde impossible',error);}
}
loadSave();
window.addEventListener('beforeunload',saveGame);
const say=(name,text,color='#b9c9de')=>{
 chat.push({name,text,color,time:Math.floor(clock/60)+':'+String(clock%60).padStart(2,'0')});
 if(chat.length>70)chat.shift();drawChat();
};
function tribeTalk(a){
 const lines=[
  ['On doit agrandir notre fort avant le prochain raid.','Je ramène du bois pour les remparts.','Le camp ChatGPT ne reculera pas !','J’ai repéré un filon près de la frontière.'],
  ['Je pars miner avant les autres.','Le camp Gemini garde un œil sur ses voisins.','Ils ne passeront pas notre ligne.','Je reviens avec du fer pour nos armes.'],
  ['On protège les nôtres, personne ne sera abandonné.','Nos murs tiendront toute la nuit.','Le prochain assaillant le regrettera.','Je sécurise le chemin des mines.'],
  ['On attaque avant qu’ils ne soient prêts !','Leur réserve de bois sera bientôt à nous.','Qu’ils essaient de défendre leur petit mur !','Grok ne demande jamais la permission.']
 ];
 say(a.name,lines[a.tribe][rnd(0,3)],tribeDefs[a.tribe].color);
}
function drawChat(){
 const feed=$('#chat-feed');if(!feed)return;
 const items=filter==='all'?chat:chat.filter(m=>m.name.startsWith(filter));
 feed.innerHTML=items.slice(-45).map(m=>'<div class="chat-message" style="--msg-color:'+m.color+'"><div class="msg-head"><b>'+escapeHtml(m.name)+'</b><time>'+m.time+'</time></div><p>'+escapeHtml(m.text)+'</p></div>').join('');
 feed.scrollTop=feed.scrollHeight;$('#message-count').textContent=chat.length;
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function cardUpdate(){
 $('#tribe-list').innerHTML=tribeDefs.map((t,i)=>{
  const members=agents.filter(a=>a.tribe===i&&a.hp>0),stats=tribeData[i];
  const score=agents.filter(a=>a.tribe===i).reduce((s,a)=>s+a.score,0)+stats.kills*18+stats.level*12;
  const subtitle=members.length+'/4 vivants · '+stats.kills+' KO · niv. '+stats.level;
  return '<div class="tribe-card '+(selectedAgent&&selectedAgent.tribe===i?'active':'')+'" data-tribe="'+i+'" style="--tribe:'+t.color+'"><div class="tribe-avatar">'+(members.length?'':'☠')+t.symbol+'</div><div class="tribe-meta"><b>'+t.name+'</b><small>'+subtitle+'</small></div><div class="tribe-score">'+score+'<small>score</small></div></div>';
 }).join('');
}
function updateHud(){
 $('#day-count').textContent=day;$('#clock').textContent=String(Math.floor(clock/60)%24).padStart(2,'0')+':'+String(Math.floor(clock%60)).padStart(2,'0');
 $('#population').textContent=agents.filter(a=>a.hp>0).length;$('#ore-count').textContent=oreMined;$('#build-count').textContent=builds;
 $('#discovered').textContent=Object.keys(B).length+' / '+Object.keys(B).length;
 $('#weather-tag').textContent=warActive?'⚔ Guerre ouverte':'☀ Clair';
 $('#hotbar').innerHTML=hotbar.map((id,i)=>'<div class="slot '+(selected===i?'selected':'')+'" data-slot="'+i+'"><span class="slot-key">'+(i+1)+'</span><span class="slot-icon">'+defs[id][2]+'</span><span class="slot-count">'+(inv[id]||0)+'</span></div>').join('');
 const a=selectedAgent;
 $('#selected-avatar').textContent=a?tribeDefs[a.tribe].symbol:'✦';$('#selected-name').textContent=a?a.name:'Explorateur';
 $('#selected-state').textContent=a?a.state:'Joueur · niveau 1';
 $('#health-bar').style.width=(a?a.hp:player.hp)+'%';$('#health-value').textContent=Math.round(a?a.hp:player.hp)+'%';
 $('#hunger-bar').style.width=(a?a.hunger:player.hunger)+'%';$('#hunger-value').textContent=Math.round(a?a.hunger:player.hunger)+'%';
 $('#zoom-label').textContent=Math.round(zoom*100)+'%';
 $('#camera-coords').textContent='X: '+Math.round(camera.x/BASE)+' · Y: '+Math.round(camera.y/BASE);
 cardUpdate();
}
function renderBlock(id,sx,sy,size){
 const d=defs[id];if(!d)return;
 ctx.fillStyle=d[1];ctx.fillRect(sx,sy,size,size);
 ctx.fillStyle='rgba(255,255,255,.10)';ctx.fillRect(sx,sy,size,2);ctx.fillRect(sx,sy,2,size);
 ctx.fillStyle='rgba(0,0,0,.13)';ctx.fillRect(sx,sy+size-2,size,2);ctx.fillRect(sx+size-2,sy,2,size);
 if(id===B.grass){ctx.fillStyle='#78c95a';ctx.fillRect(sx,sy,size,4);ctx.fillStyle='#559343';ctx.fillRect(sx+4,sy+5,3,2);}
 if(id===B.stone||id>=B.coal&&id<=B.emerald){ctx.fillStyle=id===B.stone?'#aab0b5':d[1];ctx.fillRect(sx+size*.23,sy+size*.28,size*.25,size*.16);ctx.fillRect(sx+size*.57,sy+size*.62,size*.2,size*.13);}
 if(id===B.wood||id===B.planks){ctx.fillStyle='rgba(54,29,14,.32)';ctx.fillRect(sx+size*.27,sy,size*.08,size);ctx.fillRect(sx+size*.72,sy,size*.06,size);}
 if(id===B.leaves){ctx.fillStyle='#6dc46a';ctx.fillRect(sx+3,sy+3,size-6,size-6);}
 if(id===B.water){ctx.fillStyle='rgba(200,240,255,.38)';ctx.fillRect(sx+2,sy+3,size*.7,2);}
 if(id===B.glass){ctx.strokeStyle='#e7ffff';ctx.strokeRect(sx+3,sy+3,size-6,size-6);}
 if(id===B.torch){ctx.fillStyle='#704a27';ctx.fillRect(sx+size*.45,sy+size*.35,3,size*.55);ctx.fillStyle='#ffdc67';ctx.fillRect(sx+size*.36,sy+size*.16,6,7);}
}
function drawBaseMarkers(){
 tribeDefs.forEach((t,i)=>{
  const data=tribeData[i],home=data.homeX*BASE,screenX=home*zoom-camera.x*zoom;
  const sy=surface[data.homeX]*BASE*zoom-camera.y*zoom;
  const left=screenX-6*BASE*zoom, right=screenX+6*BASE*zoom;
  ctx.save();ctx.globalAlpha=.12;ctx.fillStyle=t.color;ctx.fillRect(left,sy-BASE*5*zoom,right-left,BASE*5*zoom);ctx.restore();
  ctx.fillStyle='#26344a';ctx.fillRect(screenX-2*zoom,sy-BASE*4*zoom,4*zoom,BASE*3*zoom);
  ctx.fillStyle=t.color;ctx.fillRect(screenX-7*zoom,sy-BASE*4*zoom,16*zoom,11*zoom);
  ctx.fillStyle='#142238';ctx.fillRect(screenX-2*zoom,sy-BASE*4*zoom,4*zoom,11*zoom);
  ctx.font='bold '+Math.max(8,10*zoom)+'px Manrope';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.shadowColor='#172238';ctx.shadowBlur=4;
  ctx.fillText(t.name+' · niv '+data.level,screenX,sy-BASE*4.8*zoom);ctx.shadowBlur=0;
  ctx.restore();
 });
}
function drawCharacter(a,x,y,isPlayer=false){
 const size=BASE*zoom,t=isPlayer?{color:'#f3d16e',dark:'#b27a33',symbol:'★'}:tribeDefs[a.tribe];
 if(!isPlayer&&a.hp<=0){
  ctx.save();ctx.font=(12*zoom)+'px serif';ctx.textAlign='center';ctx.fillStyle='#e7e4dc';ctx.fillText('☠',x+size/2,y+size*.7);ctx.restore();return;
 }
 const u=size/16,flip=a.face<0,walking=Math.abs(a.vx)>.12&&a.onGround,step=walking?Math.sin(frame*.22+a.tribe)*2.1:0;
 const swing=walking?Math.sin(frame*.22+a.tribe)*2:0;
 ctx.save();ctx.translate(x+(flip?size:0),y);if(flip)ctx.scale(-1,1);
 // legs and arms animate while walking
 ctx.fillStyle='#26334a';ctx.fillRect(4*u,11*u+Math.max(0,step)*u,3*u,Math.max(2,5*u-Math.abs(step)*u));ctx.fillRect(9*u,11*u+Math.max(0,-step)*u,3*u,Math.max(2,5*u-Math.abs(step)*u));
 ctx.fillStyle=t.dark;ctx.fillRect(2*u,6*u+swing*u,2*u,5*u);ctx.fillRect(12*u,6*u-swing*u,2*u,5*u);
 ctx.fillStyle=t.dark;ctx.fillRect(3*u,6*u,10*u,6*u);
 ctx.fillStyle=t.color;ctx.fillRect(4*u,6*u,8*u,5*u);
 ctx.fillStyle='#f0c39a';ctx.fillRect(4*u,1*u,8*u,6*u);
 ctx.fillStyle=t.dark;ctx.fillRect(3*u,0,10*u,3*u);ctx.fillRect(3*u,2*u,2*u,3*u);
 ctx.fillStyle='#182234';ctx.fillRect(6*u,4*u,1.3*u,1.3*u);ctx.fillRect(10*u,4*u,1.3*u,1.3*u);
 ctx.fillStyle='#fff';ctx.fillRect(6*u,4*u,.5*u,.5*u);ctx.fillRect(10*u,4*u,.5*u,.5*u);
 ctx.fillStyle=t.color;ctx.fillRect(6*u,7*u,4*u,2*u);
 if(!isPlayer&&a.flash>0){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.strokeRect(1*u,0,14*u,16*u);}
 ctx.restore();
 if(!isPlayer){
  const barW=size*.9,bx=x+size*.05,by=y-4*zoom;
  ctx.fillStyle='#25334a';ctx.fillRect(bx,by,barW,2.5*zoom);
  ctx.fillStyle=a.hp>55?'#6cde9b':a.hp>25?'#ffc36d':'#ff7474';ctx.fillRect(bx,by,barW*clamp(a.hp/100,0,1),2.5*zoom);
  if(a===selectedAgent||zoom>1.3){ctx.font='bold '+Math.max(8,9*zoom)+'px Manrope';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.shadowColor='#172238';ctx.shadowBlur=4;ctx.fillText(a.name,x+size/2,y-7*zoom);ctx.shadowBlur=0;}
 }
}
function resize(){
 const r=canvas.getBoundingClientRect(),dpr=Math.max(1,window.devicePixelRatio||1);
 canvas.width=Math.max(1,Math.floor(r.width*dpr));canvas.height=Math.max(1,Math.floor(r.height*dpr));
 ctx.setTransform(dpr,0,0,dpr,0,0);
}
function draw(){
 const cw=canvas.clientWidth,ch=canvas.clientHeight,size=BASE*zoom;
 ctx.clearRect(0,0,cw,ch);
 const sky=ctx.createLinearGradient(0,0,0,ch);sky.addColorStop(0,'#69b4df');sky.addColorStop(.7,'#b4dce8');sky.addColorStop(1,'#e1e9d4');ctx.fillStyle=sky;ctx.fillRect(0,0,cw,ch);
 // sun and distant ridges
 ctx.fillStyle='#ffe9a7';ctx.beginPath();ctx.arc(cw*.82,ch*.18,23*zoom,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#6ca4a7';ctx.beginPath();ctx.moveTo(0,ch*.53);for(let x=0;x<=cw+50;x+=50)ctx.lineTo(x,ch*.43+Math.sin(x*.012)*24);ctx.lineTo(cw,ch);ctx.lineTo(0,ch);ctx.fill();
 const startX=Math.max(0,Math.floor(camera.x/BASE)),endX=Math.min(W,Math.ceil((camera.x+cw/zoom)/BASE)+1),startY=Math.max(0,Math.floor(camera.y/BASE)),endY=Math.min(H,Math.ceil((camera.y+ch/zoom)/BASE)+1);
 for(let x=startX;x<endX;x++)for(let y=startY;y<endY;y++){
  const id=world[x][y];if(id===AIR)continue;
  if(underground&&y<surface[x]-1)continue;
  const sx=x*size-camera.x*zoom,sy=y*size-camera.y*zoom;renderBlock(id,sx,sy,size);
 }
 drawBaseMarkers();
 // cave darkness overlay when in underground view
 if(underground){ctx.fillStyle='rgba(14,20,34,.5)';ctx.fillRect(0,0,cw,ch);for(let x=startX;x<endX;x++)for(let y=startY;y<endY;y++){let id=world[x][y];if(id!==AIR){let sx=x*size-camera.x*zoom,sy=y*size-camera.y*zoom;renderBlock(id,sx,sy,size);}}}
 agents.forEach(a=>{if(a.hp<=0)return;drawCharacter(a,a.x*zoom-camera.x*zoom,a.y*zoom-camera.y*zoom);});
 drawCharacter(player,player.x*zoom-camera.x*zoom,player.y*zoom-camera.y*zoom,true);
 // selection border
 if(selectedAgent){ctx.strokeStyle=tribeDefs[selectedAgent.tribe].color;ctx.lineWidth=2;ctx.strokeRect(selectedAgent.x*zoom-camera.x*zoom,selectedAgent.y*zoom-camera.y*zoom,size,size);}
}
function physics(a){
 a.vy=Math.min(a.vy+.38,8);a.x+=a.vx;a.y+=a.vy;
 const gx=Math.floor((a.x+BASE/2)/BASE),gy=Math.floor((a.y+BASE)/BASE);
 if(a.vy>=0&&solid(col(gx,gy))){a.y=gy*BASE-BASE;a.vy=0;a.onGround=true;}else a.onGround=false;
 a.x=clamp(a.x,BASE,W*BASE-BASE*2);
}
function agentThink(a){
 if(a.hp<=0)return;
 a.hunger=Math.max(0,a.hunger-.25);
 if(a.hunger<18){a.state='Repos';a.hunger=Math.min(100,a.hunger+12);a.hp=Math.min(100,a.hp+1);return;}
 if(a.rest>0){a.rest--;a.vx=0;return;}
 if(a.goal<=0){
  a.goal=rnd(25,75);
  const target=a.x+rnd(-8,8)*BASE;
  a.vx=Math.sign(target-a.x)*(.35+a.tribe*.025);a.face=Math.sign(a.vx)||a.face;
  const tx=Math.floor(a.x/BASE),ty=surface[clamp(tx,0,W-1)]-1;
  let found=false;
  for(let yy=ty;yy<Math.min(H-3,ty+30)&&!found;yy++)for(let xx=tx-2;xx<=tx+2;xx++){
   const id=col(xx,yy);
   if([B.coal,B.iron,B.gold,B.diamond,B.redstone,B.lapis,B.emerald].includes(id)){
    a.ore++;a.score+=id===B.diamond?12:3;inv[id]=(inv[id]||0)+1;set(xx,yy,AIR);oreMined++;a.state='Mine un filon';found=true;break;
   }
  }
  if(!found&&Math.random()<.42){a.wood++;a.score++;a.state='Récolte du bois';}
  else if(!found){a.stone++;a.score++;a.state='Exploration';}
  if(Math.random()<.18){
   const bx=clamp(Math.floor(a.x/BASE)+rnd(-2,2),1,W-2),by=surface[bx]-1;
   if(col(bx,by)===AIR){set(bx,by,B.planks);a.score+=2;builds++;a.state='Construction';}
  }
  if(Math.random()<.07)tribeTalk(a);
 }
 a.goal--;
 if(Math.random()<.018)a.rest=rnd(20,70);
 // rare faction skirmishes from the second day
 if(day>=2&&Math.random()<.0015){
  const rival=agents.find(o=>o.hp>0&&o.tribe!==a.tribe&&Math.abs(o.x-a.x)<BASE*3);
  if(rival){rival.hp=Math.max(0,rival.hp-8);a.state='Escarmouche';say(a.name,'On défend notre camp !',tribeDefs[a.tribe].color);}
 }
}
function tick(){
 if(paused){draw();requestAnimationFrame(tick);return;}
 frame++;
 for(let s=0;s<speed;s++){
  if(frame%5===0){agents.forEach(agentThink);agents.forEach(physics);}
  player.vx=(keys.KeyA||keys.ArrowLeft?-2.4:0)+(keys.KeyD||keys.ArrowRight?2.4:0);
  if(player.vx)player.face=Math.sign(player.vx);
  player.vy=Math.min(player.vy+.38,8);player.x=clamp(player.x+player.vx,0,W*BASE-BASE);player.y+=player.vy;
  const px=Math.floor((player.x+BASE/2)/BASE),py=Math.floor((player.y+BASE)/BASE);
  if(player.vy>=0&&solid(col(px,py))){player.y=py*BASE-BASE;player.vy=0;player.onGround=true;}else player.onGround=false;
  clock+=.12;if(clock>=1440){clock=0;day++;}
 }
 const maxX=Math.max(0,W*BASE-canvas.clientWidth/zoom),maxY=Math.max(0,H*BASE-canvas.clientHeight/zoom);
 const targetX=follow?player.x-canvas.clientWidth/zoom*.45:camera.x;
 camera.x=clamp(targetX,0,maxX);camera.y=clamp(player.y-canvas.clientHeight/zoom*.6,0,maxY);
 if(frame%12===0)updateHud();if(frame%600===0)saveGame();
 draw();
 requestAnimationFrame(tick);
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),1700);$('#status-message').textContent=msg;}
function selectSlot(i){selected=clamp(i,0,8);updateHud();}
function mineAt(e,place){
 const r=canvas.getBoundingClientRect(),sx=(e.clientX-r.left)/zoom+camera.x/zoom,sy=(e.clientY-r.top)/zoom+camera.y/zoom;
 const x=Math.floor(sx/BASE),y=Math.floor(sy/BASE),id=col(x,y);
 if(x<0||x>=W||y<0||y>=H)return;
 if(place){const bid=hotbar[selected];if(!inv[bid]){toast('Tu n’as plus de '+defs[bid][0].toLowerCase());return;}if(id!==AIR)return;set(x,y,bid);inv[bid]--;builds++;toast(defs[bid][0]+' posé');}
 else if(id!==AIR&&id!==B.bedrock){set(x,y,AIR);inv[id]=(inv[id]||0)+1;if([B.coal,B.iron,B.gold,B.diamond,B.redstone,B.lapis,B.emerald].includes(id))oreMined++;toast(defs[id][0]+' miné');}
 updateHud();
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('mousedown',e=>{
 if(e.button===2){mineAt(e,true);return;}
 const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/zoom+camera.x,y=(e.clientY-r.top)/zoom+camera.y;
 const hit=agents.find(a=>a.hp>0&&Math.abs(a.x+BASE/2-x)<BASE&&Math.abs(a.y+BASE/2-y)<BASE);
 if(hit){selectedAgent=hit;follow=false;updateHud();return;}
 mineAt(e,false);
});
window.addEventListener('keydown',e=>{
 keys[e.code]=true;
 if(['KeyA','KeyD','KeyW','ArrowLeft','ArrowRight','ArrowUp','Space'].includes(e.code))e.preventDefault();
 if((e.code==='KeyW'||e.code==='ArrowUp'||e.code==='Space')&&player.onGround)player.vy=-6.5;
 if(/^Digit[1-9]$/.test(e.code))selectSlot(Number(e.code.slice(5))-1);
 if(e.code==='Escape')togglePause();
});
window.addEventListener('keyup',e=>keys[e.code]=false);
window.addEventListener('resize',resize);
$('#hotbar').addEventListener('click',e=>{const el=e.target.closest('[data-slot]');if(el)selectSlot(+el.dataset.slot);});
$('#tribe-list').addEventListener('click',e=>{const el=e.target.closest('[data-tribe]');if(el){selectedAgent=agents.find(a=>a.tribe===+el.dataset.tribe&&a.hp>0)||null;follow=false;updateHud();}});
$('#pause-btn').addEventListener('click',togglePause);
function togglePause(){paused=!paused;$('#pause-btn').textContent=paused?'▶ REPRENDRE':'Ⅱ PAUSE';toast(paused?'Simulation en pause':'Simulation reprise');if(paused)draw();}
$('#speed-btn').addEventListener('click',()=>{speed=speed===1?2:speed===2?4:1;$('#speed-btn').textContent=speed+'×';toast('Vitesse '+speed+'×');});
$('#zoom-in').addEventListener('click',()=>{zoom=clamp(zoom+.15,.65,2);resize();updateHud();});
$('#zoom-out').addEventListener('click',()=>{zoom=clamp(zoom-.15,.65,2);resize();updateHud();});
$('#follow-btn').addEventListener('click',()=>{follow=!follow;selectedAgent=null;toast(follow?'Caméra sur le joueur':'Caméra libre');});
$('#view-world').addEventListener('click',()=>{underground=false;$('#view-world').classList.add('active');$('#view-underground').classList.remove('active');});
$('#view-underground').addEventListener('click',()=>{underground=true;$('#view-underground').classList.add('active');$('#view-world').classList.remove('active');});
$('#event-btn').addEventListener('click',()=>{
 const events=['Une pluie d’étoiles traverse le ciel.','Un filon rare vient d’être découvert !','Les tribus organisent un marché.','Une nuit froide approche : construisez des abris.'];
 const msg=events[rnd(0,events.length-1)];say('MONDE',msg,'#f4cf77');toast(msg);
});
document.querySelectorAll('.filter-btn').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;document.querySelectorAll('.filter-btn').forEach(x=>x.classList.toggle('active',x===b));drawChat();}));
$('#chat-form').addEventListener('submit',e=>{e.preventDefault();const input=$('#chat-input'),v=input.value.trim();if(v){say('Toi',v,'#fff');input.value='';}});
document.querySelectorAll('.craft-btn').forEach(btn=>btn.addEventListener('click',()=>{
 const recipe=btn.dataset.craft;
 const need=recipe==='planks'?[[B.wood,1]]:recipe==='torch'?[[B.coal,1],[B.wood,1]]:recipe==='pickaxe'?[[B.stone,3],[B.wood,2]]:recipe==='sword'?[[B.iron,2],[B.wood,1]]:recipe==='axe'?[[B.stone,2],[B.wood,1]]:recipe==='shovel'?[[B.iron,1],[B.wood,1]]:[[B.stone,2],[B.wood,1]];
 if(need.every(([id,n])=>(inv[id]||0)>=n)){
  need.forEach(([id,n])=>inv[id]-=n);
  if(['pickaxe','sword','axe','shovel','hoe'].includes(recipe)){tools[recipe]++;toast('Outil fabriqué : '+({pickaxe:'pioche',sword:'épée',axe:'hache',shovel:'pelle',hoe:'houe'}[recipe])+' · '+tools[recipe]+' en stock');}
  else{const reward=recipe==='planks'?B.planks:B.torch;inv[reward]=(inv[reward]||0)+(recipe==='planks'?4:4);toast('Fabrication réussie !');}
 } else toast('Ressources insuffisantes pour cette recette');
 updateHud();
}));
function init(){
 resize();say('MONDE','Bienvenue ! Les quatre tribus arrivent dans la vallée.','#f4cf77');
 say('ChatGPT','Je vais construire un camp près de la forêt.','#58d68d');
 say('Gemini','Je pars cartographier les cavernes.','#69b8ff');
 say('Claude','Je vais préparer un abri pour tout le monde.','#c39aef');
 say('Grok','On verra bien ce qui se cache sous la montagne.','#ffad62');
 updateHud();requestAnimationFrame(tick);
}
init();
})();