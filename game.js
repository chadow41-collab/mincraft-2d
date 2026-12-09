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
const keys = Object.create(null), chat=[], effects=[];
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
   id:ti+'-'+i,name:t.name+' '+agentNames[i],tribe:ti,leader:i===0,role:['mineur','récolteur','bâtisseur','garde'][i],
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
  agents.forEach((a,i)=>{
   a.thinkTimer=Math.min(a.thinkTimer||0,20);a.dead=a.hp<=0;
   a.leader=i%4===0;a.role=a.role||['mineur','récolteur','bâtisseur','garde'][i%4];
   a.homeX=a.homeX||tribeHomes[a.tribe]*BASE;a.job=a.job||'idle';
   a.goalX=Number.isFinite(a.goalX)?a.goalX:a.x;
   a.targetTribe=a.targetTribe===undefined?null:a.targetTribe;
   a.targetX=a.targetX===undefined?null:a.targetX;a.targetY=a.targetY===undefined?null:a.targetY;
   a.attackCooldown=a.attackCooldown||0;a.work=a.work||0;
  });
 }catch(error){console.warn('Sauvegarde locale ignorée',error);}
}
function saveGame(){
 try{localStorage.setItem('mincraft2d-save-v2',JSON.stringify({world,inv,tools,player,agents,tribeData,day,clock,oreMined,builds,lastRaidDay,warActive}));}
 catch(error){console.warn('Sauvegarde impossible',error);}
}
loadSave();
window.addEventListener('beforeunload',saveGame);
const say=(name,text,color='#b9c9de')=>{
 chat.push({name,text,color,time:String(Math.floor(clock/60)%24).padStart(2,'0')+':'+String(Math.floor(clock%60)).padStart(2,'0')});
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
  const subtitle=members.length+'/4 vivants · '+stats.kills+' élim. · niv. '+stats.level;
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
 $('#selected-state').textContent=a?(a.leader?'★ CHEF · ':'')+a.role.toUpperCase()+' · '+a.state:'Joueur · niveau 1';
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
 // Each faction has its own tiny pixel insignia on the tunic.
 if(!isPlayer){
  ctx.fillStyle='#f7f0d4';ctx.fillRect(7*u,8*u,2*u,1*u);
  if(a.tribe===0){ctx.fillStyle='#b9ffda';ctx.fillRect(7*u,6*u,2*u,1*u);}
  if(a.tribe===1){ctx.fillStyle='#d3eeff';ctx.fillRect(7*u,7*u,2*u,2*u);}
  if(a.tribe===2){ctx.fillStyle='#f0dbff';ctx.fillRect(7*u,6*u,2*u,2*u);}
  if(a.tribe===3){ctx.fillStyle='#ffe0b0';ctx.fillRect(7*u,6*u,2*u,1*u);ctx.fillRect(6*u,7*u,1*u,1*u);}
  if(a.leader){ctx.fillStyle='#ffd86d';ctx.fillRect(4*u,-2*u,8*u,2*u);ctx.fillRect(5*u,-3*u,2*u,2*u);ctx.fillRect(9*u,-3*u,2*u,2*u);}
 }
 if(!isPlayer&&a.flash>0){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.strokeRect(1*u,0,14*u,16*u);}
 if(!isPlayer&&(a.role==='raider'||a.state.startsWith('Combat'))){ctx.fillStyle='#c9d2dc';ctx.fillRect(13*u,8*u,2*u,7*u);ctx.fillStyle='#f8d77b';ctx.fillRect(12*u,7*u,4*u,2*u);}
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
 effects.forEach(e=>{ctx.save();ctx.globalAlpha=clamp(e.life/38,0,1);ctx.font='bold 12px Manrope';ctx.textAlign='center';ctx.fillStyle=e.color;ctx.shadowColor='#172238';ctx.shadowBlur=4;ctx.fillText(e.text,e.x*zoom-camera.x*zoom,e.y*zoom-camera.y*zoom);ctx.restore();});
 // cave darkness overlay when in underground view
 if(underground){ctx.fillStyle='rgba(14,20,34,.5)';ctx.fillRect(0,0,cw,ch);for(let x=startX;x<endX;x++)for(let y=startY;y<endY;y++){let id=world[x][y];if(id!==AIR){let sx=x*size-camera.x*zoom,sy=y*size-camera.y*zoom;renderBlock(id,sx,sy,size);}}}
 agents.forEach(a=>drawCharacter(a,a.x*zoom-camera.x*zoom,a.y*zoom-camera.y*zoom));
 drawCharacter(player,player.x*zoom-camera.x*zoom,player.y*zoom-camera.y*zoom,true);
 // selection border
 if(selectedAgent){ctx.strokeStyle=tribeDefs[selectedAgent.tribe].color;ctx.lineWidth=2;ctx.strokeRect(selectedAgent.x*zoom-camera.x*zoom,selectedAgent.y*zoom-camera.y*zoom,size,size);}
}
function findResource(a,kind){
 const center=Math.round(a.x/BASE),radius=kind==='wood'?17:13;
 let best=null,bestScore=1e9;
 const oreIds=[B.coal,B.iron,B.gold,B.redstone,B.lapis,B.diamond,B.emerald];
 for(let x=Math.max(2,center-radius);x<=Math.min(W-3,center+radius);x++){
  const top=surface[x];
  const y0=kind==='wood'?Math.max(1,top-6):top+3;
  const y1=kind==='wood'?top-1:Math.min(H-4,top+24);
  for(let y=y0;y<=y1;y++){
   const id=col(x,y);
   const good=kind==='wood'?id===B.wood:kind==='ore'?oreIds.includes(id):id===B.stone;
   if(!good)continue;
   const claimed=agents.some(o=>o!==a&&o.hp>0&&o.targetX===x&&o.targetY===y&&(o.job==='travel'||o.job==='working'));
   if(claimed)continue;
   const score=Math.abs(x-center)+(kind==='ore'?Math.max(0,y-top-8)*.07:0);
   if(score<bestScore){bestScore=score;best={x,y,id};}
  }
 }
 return best;
}
function setGoal(a,tile,job,label){
 a.goalX=clamp(tile*BASE,BASE,(W-2)*BASE);
 a.job=job;a.state=label;
}
function sendHome(a){
 a.targetX=null;a.targetY=null;a.targetTribe=null;
 setGoal(a,Math.round(a.homeX/BASE),'return','Retour au camp');
}
function depositCargo(a){
 const team=tribeData[a.tribe];
 team.wood+=a.wood;team.stone+=a.stone;team.ore+=a.ore;
 if(a.wood+a.stone+a.ore>0){a.score+=a.wood*2+a.stone+a.ore*3;}
 a.wood=0;a.stone=0;a.ore=0;
 a.hunger=Math.min(100,a.hunger+24);
 a.job='idle';a.state='Au camp · ravitaillement';
}
function tryBuild(agent){
 const team=tribeData[agent.tribe];
 if(team.wood<5||team.stone<2||team.structures>=4)return false;
 const left=Math.round(team.homeX)+4+(team.structures%2)*5;
 for(let dx=0;dx<5;dx++){
  const x=clamp(left+dx,2,W-3),floor=surface[x];
  set(x,floor-1,B.planks);
  if(dx===0||dx===4){set(x,floor-2,B.wood);set(x,floor-3,B.wood);}
  else{set(x,floor-3,B.glass);set(x,floor-2,B.air||AIR);}
  set(x,floor-4,B.planks);
 }
 set(left+2,surface[left+2]-2,B.torch);
 team.wood-=5;team.stone-=2;team.structures++;team.level++;
 team.territory=Math.min(28,team.territory+3);builds+=13;agent.score+=16;
 agent.state='Construit un abri niveau '+team.level;
 say(agent.name,'Notre village grandit. Niveau '+team.level+' !',tribeDefs[agent.tribe].color);
 return true;
}
function assignAgentJob(a){
 if(a.hp<=0||a.job==='raid'||a.job==='working'||a.job==='return'||a.job==='build')return;
 const team=tribeData[a.tribe],home=Math.round(a.homeX/BASE);
 if(a.hunger<23){sendHome(a);a.state='Affamé · retour au camp';return;}
 if(a.wood+a.stone+a.ore>=3){sendHome(a);return;}
 if(a.role==='bâtisseur'&&team.wood>=5&&team.stone>=2&&team.structures<4){
  setGoal(a,home,'build','Prépare une construction');return;
 }
 if(a.role==='garde'&&warActive){
  const intruder=agents.find(o=>o.hp>0&&o.tribe!==a.tribe&&Math.abs(o.x-a.homeX)<team.territory*BASE*.65);
  if(intruder){a.targetTribe=intruder.tribe;setGoal(a,Math.round(intruder.x/BASE),'defend','Défend le territoire');return;}
 }
 let kind=a.role==='mineur'?'ore':a.role==='bâtisseur'?'wood':a.role==='récolteur'?'wood':'stone';
 let target=findResource(a,kind);
 if(!target&&kind==='ore')target=findResource(a,'stone');
 if(target){
  a.targetX=target.x;a.targetY=target.y;a.targetId=target.id;a.workKind=kind;
  setGoal(a,target.x,'travel',kind==='wood'?'Coupe du bois':kind==='ore'?'Mine un filon':'Récolte de la pierre');
  return;
 }
 const direction=Math.random()<.5?-1:1;
 setGoal(a,home+direction*rnd(5,11),'patrol','Explore la vallée');
}
function startRaid(attacker,targetId){
 if(attacker.hp<=0||attacker.role==='bâtisseur')return;
 attacker.originalRole=attacker.role;attacker.role='raider';attacker.targetTribe=targetId;
 attacker.raidUntil=frame+2200;attacker.targetX=null;attacker.targetY=null;
 setGoal(attacker,tribeData[targetId].homeX,'raid','Raid contre '+tribeDefs[targetId].name);
 say(attacker.name,'En route pour attaquer '+tribeDefs[targetId].name+' !',tribeDefs[attacker.tribe].color);
}
function launchDailyRaids(){
 if(day<2||lastRaidDay===day)return;
 lastRaidDay=day;warActive=true;
 if(day===2)say('MONDE','La trêve est terminée : les quatre tribus sont maintenant rivales.', '#ffcf77');
 else say('MONDE','Jour '+day+' : les raids reprennent dans toute la vallée.', '#ffcf77');
 tribeDefs.forEach((t,i)=>{
  const candidates=agents.filter(a=>a.tribe===i&&a.hp>0&&a.role!=='bâtisseur'&&a.role!=='raider');
  if(!candidates.length)return;
  const target=(i+rnd(1,3))%4;
  const raider=candidates.find(a=>a.role==='garde')||candidates[0];
  startRaid(raider,target);
 });
}
function killAgent(victim,killer){
 if(victim.hp>0)return;
 victim.hp=0;victim.dead=true;victim.vx=0;victim.vy=0;victim.job='dead';victim.state='Éliminé';
 tribeData[victim.tribe].losses++;
 if(killer){killer.kills++;killer.score+=20;tribeData[killer.tribe].kills++;killer.state='Victoire au combat';}
 say('MONDE',victim.name+' est tombé'+(killer?' face à '+killer.name:'')+'.','#ff7777');
}
function fight(a,b){
 if(!a||!b||a.hp<=0||b.hp<=0||a.tribe===b.tribe||a.attackCooldown>0)return;
 a.attackCooldown=2;b.attackCooldown=Math.max(b.attackCooldown,1);
 a.flash=8;b.flash=6;
 const damage=rnd(7,12)+(a.role==='raider'?2:0)+(tribeData[a.tribe].level>2?1:0);
 b.hp=Math.max(0,b.hp-damage);
 effects.push({x:b.x,y:b.y,text:'-'+damage,life:38,color:'#ff8a78'});
 b.vx+=(b.x<a.x?-1:1)*1.5;b.vy=-1.9;
 a.state='Combat · '+tribeDefs[b.tribe].name;b.state='Sous attaque';
 if(b.hp<=0){killAgent(b,a);return;}
 // Anyone attacked tries to fight back, even a miner or a builder.
 if(b.attackCooldown<=1&&b.hp>0){
  b.attackCooldown=2;b.flash=8;
  const counter=rnd(3,8)+(b.role==='garde'?2:0);
  a.hp=Math.max(0,a.hp-counter);
  effects.push({x:a.x,y:a.y,text:'-'+counter,life:34,color:'#ffd16f'});
  if(a.hp<=0)killAgent(a,b);
 }
}
function updateRaid(a){
 const targetId=a.targetTribe;if(targetId===null)return;
 const targetTeam=tribeData[targetId],targetX=targetTeam.homeX*BASE;
 const defenders=agents.filter(o=>o.hp>0&&o.tribe===targetId&&Math.abs(o.x-a.x)<BASE*2.2);
 if(defenders.length){
  const nearest=defenders.sort((p,q)=>Math.abs(p.x-a.x)-Math.abs(q.x-a.x))[0];
  a.goalX=nearest.x;a.state='Combat contre '+tribeDefs[targetId].name;
  if(Math.abs(nearest.x-a.x)<BASE*1.6)fight(a,nearest);
 }else if(Math.abs(a.x-targetX)<BASE*2.5){
  if(frame%90===0){
   const stolen=Math.min(targetTeam.wood,rnd(1,3));targetTeam.wood-=stolen;
   a.wood+=stolen;a.score+=stolen*3;
   say(a.name,'Pille le camp '+tribeDefs[targetId].name+' : '+stolen+' bois volé(s).',tribeDefs[a.tribe].color);
  }
  if(frame%160===0){
   targetTeam.level=Math.max(1,targetTeam.level-1);targetTeam.territory=Math.max(7,targetTeam.territory-2);
   say('MONDE','Un bâtiment de '+tribeDefs[targetId].name+' est détruit !','#ff9b72');
  }
 }
 if(frame>a.raidUntil||a.hp<32){
  a.role=a.originalRole||'garde';a.targetTribe=null;sendHome(a);
  say(a.name,'Je me replie vers notre base.',tribeDefs[a.tribe].color);
 }
}
function agentThink(a){
 if(a.hp<=0)return;
 a.hunger=Math.max(0,a.hunger-.006);
 if(a.attackCooldown>0)a.attackCooldown--;
 if(a.flash>0)a.flash--;
 if(a.hunger<=0&&frame%80===0){a.hp=Math.max(0,a.hp-2);if(a.hp<=0){killAgent(a,null);return;}}
 if(a.job==='raid'){updateRaid(a);return;}
 if(a.job==='return'){
  if(Math.abs(a.x-a.homeX)<BASE*1.8){depositCargo(a);}
  return;
 }
 if(a.job==='build'){
  if(Math.abs(a.x-a.homeX)<BASE*1.7){
   if(!tryBuild(a)){a.job='idle';a.state='Attend des matériaux';}
   else a.job='idle';
  }
  return;
 }
 if(a.job==='travel'){
  if(Math.abs(a.x-a.goalX)<BASE*1.15){a.vx=0;a.job='working';a.jobTimer=kindDuration(a.workKind);a.work=0;}
  return;
 }
 if(a.job==='working'){
  a.work++;a.vx=0;
  if(a.work>=a.jobTimer){
   if(a.targetX!==null&&col(a.targetX,a.targetY)===a.targetId){
    const id=a.targetId;set(a.targetX,a.targetY,AIR);
    if(id===B.wood)a.wood++;
    else if(id===B.stone)a.stone++;
    else{a.ore++;tribeData[a.tribe].ore++;oreMined++;}
    a.score+=id===B.diamond?14:id===B.iron?5:2;
    a.state='Ressource récupérée';
   }
   a.targetX=null;a.targetY=null;a.job='idle';
   if(a.wood+a.stone+a.ore>=2)sendHome(a);
  }
  return;
 }
 if(a.job==='patrol'){
  if(Math.abs(a.x-a.goalX)<BASE*1.4){a.vx=0;a.job='idle';}
  return;
 }
 if(a.job==='defend'){
  const enemy=agents.find(o=>o.hp>0&&o.tribe!==a.tribe&&Math.abs(o.x-a.x)<BASE*5);
  if(enemy){a.goalX=enemy.x;if(Math.abs(enemy.x-a.x)<BASE*1.6)fight(a,enemy);}
  else{a.job='idle';a.targetTribe=null;}
  return;
 }
 if(a.job==='idle')assignAgentJob(a);
}
function kindDuration(kind){return kind==='ore'?6:kind==='wood'?4:5;}
function physics(a){
 if(a.hp<=0)return;
 if(a.flash>0)a.flash--;
 const moving=['travel','return','build','patrol','raid','defend'].includes(a.job);
 if(moving){
  const delta=a.goalX-a.x,dir=Math.sign(delta);
  a.vx=Math.abs(delta)>BASE*.7?dir*(a.job==='raid'?1.05:.82):0;
  if(dir)a.face=dir;
 }else a.vx=0;
 const dir=Math.sign(a.vx),currentTile=clamp(Math.round(a.x/BASE),1,W-2);
 const nextX=clamp(a.x+a.vx,BASE,(W-2)*BASE);
 const nextTile=clamp(Math.round(nextX/BASE),1,W-2);
 const currentFloor=surface[currentTile],nextFloor=surface[nextTile];
 if(dir&&nextFloor<currentFloor-1&&a.onGround){a.vy=-5.5;}
 else if(dir)a.x=nextX;
 a.vy=Math.min(a.vy+.31,7);
 a.y+=a.vy;
 const footTile=clamp(Math.round(a.x/BASE),1,W-2);
 const floorY=surface[footTile]*BASE-BASE;
 if(a.y>=floorY){a.y=floorY;a.vy=0;a.onGround=true;}
 else a.onGround=false;
 a.x=clamp(a.x,BASE,(W-2)*BASE);
}
function simulationStep(){
 frame++;
 if(frame%24===0){
  agents.forEach(agentThink);
  if(day!==lastDaySeen){lastDaySeen=day;launchDailyRaids();}
 }
 if(frame%420===0){
  const speaker=agents.filter(a=>a.hp>0)[rnd(0,Math.max(0,agents.filter(a=>a.hp>0).length-1))];
  if(speaker)tribeTalk(speaker);
 }
 agents.forEach(a=>{if(a.hp>0){physics(a);if(a.flash>0)a.flash--;}});
 player.vx=(keys.KeyA||keys.ArrowLeft?-2.4:0)+(keys.KeyD||keys.ArrowRight?2.4:0);
 if(player.vx)player.face=Math.sign(player.vx);
 player.vy=Math.min(player.vy+.38,8);player.x=clamp(player.x+player.vx,0,W*BASE-BASE);player.y+=player.vy;
 const px=Math.floor((player.x+BASE/2)/BASE),py=Math.floor((player.y+BASE)/BASE);
 if(player.vy>=0&&solid(col(px,py))){player.y=py*BASE-BASE;player.vy=0;player.onGround=true;}else player.onGround=false;
 clock+=.3;
 if(clock>=1440){clock=0;day++;}
}
function tick(){
 effects.forEach(e=>{e.life--;e.y-=.22;});
 while(effects.length&&effects[0].life<=0)effects.shift();
 if(!paused){
  for(let s=0;s<speed;s++)simulationStep();
  const maxX=Math.max(0,W*BASE-canvas.clientWidth/zoom),maxY=Math.max(0,H*BASE-canvas.clientHeight/zoom);
  const target=selectedAgent&&selectedAgent.hp>0?selectedAgent.x:player.x;
  const targetX=follow?target-canvas.clientWidth/zoom*.45:camera.x;
  camera.x=clamp(targetX,0,maxX);camera.y=clamp((selectedAgent&&selectedAgent.hp>0?selectedAgent.y:player.y)-canvas.clientHeight/zoom*.6,0,maxY);
  if(frame%12===0)updateHud();if(frame%600===0)saveGame();
 }
 draw();requestAnimationFrame(tick);
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),1700);$('#status-message').textContent=msg;}
function selectSlot(i){selected=clamp(i,0,8);updateHud();}
function mineAt(e,place){
 const r=canvas.getBoundingClientRect(),sx=(e.clientX-r.left)/zoom+camera.x,sy=(e.clientY-r.top)/zoom+camera.y;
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
 if(hit){selectedAgent=hit;follow=true;updateHud();return;}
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
$('#tribe-list').addEventListener('click',e=>{const el=e.target.closest('[data-tribe]');if(el){selectedAgent=agents.find(a=>a.tribe===+el.dataset.tribe&&a.hp>0)||null;follow=!!selectedAgent;updateHud();}});
$('#pause-btn').addEventListener('click',togglePause);
function togglePause(){paused=!paused;$('#pause-btn').textContent=paused?'▶ REPRENDRE':'Ⅱ PAUSE';toast(paused?'Simulation en pause':'Simulation reprise');if(paused)draw();}
$('#speed-btn').addEventListener('click',()=>{speed=speed===1?2:speed===2?4:1;$('#speed-btn').textContent=speed+'×';toast('Vitesse '+speed+'×');});
$('#zoom-in').addEventListener('click',()=>{zoom=clamp(zoom+.15,.65,2);resize();updateHud();});
$('#zoom-out').addEventListener('click',()=>{zoom=clamp(zoom-.15,.65,2);resize();updateHud();});
$('#follow-btn').addEventListener('click',()=>{follow=true;selectedAgent=null;toast('Caméra sur le joueur');});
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
 resize();say('MONDE','Bienvenue dans la vallée. Quatre chefs, quatre camps et une seule vie par habitant.','#f4cf77');
 say('MONDE','Les factions sont rivales dès maintenant : les premières patrouilles partent !','#ff9b72');
 say('ChatGPT','On bâtit notre fort. Gardez nos ressources !','#58d68d');
 say('Gemini','Nos éclaireurs prennent la route des mines.','#69b8ff');
 say('Claude','Je défendrai le village et ses habitants.','#c39aef');
 say('Grok','Premier arrivé, premier servi. En avant !','#ffad62');
 if(!warActive){
  warActive=true;
  tribeDefs.forEach((t,i)=>{
   const raider=agents.find(a=>a.tribe===i&&a.role==='garde'&&a.hp>0);
   if(raider)startRaid(raider,(i+1)%4);
  });
 }
 updateHud();requestAnimationFrame(tick);
}
init();
})();