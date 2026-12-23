import {preview,ledgePose,landingPose,TRAVEL,AXLE,TIRE,HALF_CAP,clamp,LEFT as L,DRAW,FLIGHT,ROUND,plan,ramp,alias,starter} from './game.js?course=4'
const pi=Math.PI
const root=document.getElementById('ldWorld'),get=k=>root.querySelector('#wb'+k),canvas=get('Play'),c=canvas.getContext('2d'),paper=document.createElement('canvas'),p=paper.getContext('2d')
const opt={ink:'#1046bb',highlight:'#ffdf55',traces:95,tags:11,grid:true}
const snow='#eef7ff',blue='#a9d9ff',pal=['#9deaff','#efbaff','#ffb69b','#a2fff4','#ffc4e0','#c0ccff','#f2f9ff']
let D,H,B,R,deck,rise=1,portrait=false,road,small,tagSize,world=null,lock=null,elapsed=0,start=0,myId=0
let me=starter(),confirmed=null,submitted=false,held=false,anchor=null,dirty=false,online=0
let socket,retry=600,frameTime=0,lastSent=0,offset=0,lastPing=0,played='',muted=true,audio
const people=new Map(),bots=[],key=crypto.randomUUID(),reduce=matchMedia('(prefers-reduced-motion: reduce)')
let driver=crypto.randomUUID()
try{
 const saved=localStorage.getItem('deliveryDriver')
 if(/^[a-f0-9-]{36}$/.test(saved))driver=saved
 else localStorage.setItem('deliveryDriver',driver)
}catch{}
let personal=0
try{personal=Number(localStorage.getItem('personal'))||0}catch{}
const touch=matchMedia('(pointer:coarse)')
function line(g,pts,col,w=1,dash=[]){g.beginPath();g.setLineDash(dash);for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.strokeStyle=col;g.lineWidth=w;g.stroke();g.setLineDash([])}
function poly(g,pts,col,edge,w=1){g.beginPath();for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.closePath();g.fillStyle=col;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=w;g.stroke()}}
function box(g,x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
function dot(g,x,y,r,col,rim,w=1){g.beginPath();g.arc(x,y,r,0,pi*2);g.fillStyle=col;g.fill();if(rim){g.strokeStyle=rim;g.lineWidth=w;g.stroke()}}
function label(g,s,x,y,col,size=15,align='left',weight=400){g.font=weight+' '+size+'px Menlo,Consolas,monospace';g.textAlign=align;g.fillStyle=col;g.fillText(s,x,y)}
function dimensions(){
 return Math.round(clamp(590,3200,root.clientHeight*1200/root.clientWidth))
}
function bridge(){
 H=dimensions()
 D=Math.min(clamp(.65,2,root.clientWidth*devicePixelRatio/1200),Math.sqrt(2800000/(H*1200)))
 B=Math.round(H*(portrait?.54:.61))
 // Only the drafting projection changes. Identical inputs have identical landings.
 rise=portrait ? clamp(1,2.55,(B-H*.28)/320) : clamp(.72,1,H/683)
 deck=B-road.lift*rise
 const ink=opt.ink
 root.style.setProperty('--yellow',opt.highlight);root.style.background=ink
 canvas.width=paper.width=D*1200;canvas.height=paper.height=D*H
 p.scale(D,D);c.setTransform(D,0,0,D,0,0)
 box(p,0,0,1200,H,ink)
 if(opt.grid){
 for(let i=0;i<1200;i+=20)line(p,[i,0,i,H],i%100?'#cfebff15':'#dcf6ff2d',i%100?.72:1)
 for(let j=B%100-100;j<H;j+=20)line(p,[0,j,1200,j],(j-B)%100?'#cfebff15':'#dcf6ff2d',(j-B)%100?.72:1)
 for(let i=0;i<1200;i+=100)for(let j=B%100;j<H;j+=100){line(p,[i-4,j,i+4,j],'#bceaff59',1);line(p,[i,j-4,i,j+4],'#bceaff59',1)}
 }
 for(const [x,end,base] of [[0,L,B],[R,1200,deck]]){
  box(p,x,base,end-x,14,'#dcf5ff1e')
  line(p,[x,base,end,base],snow,2.2);line(p,[x,base+14,end,base+14],blue,1.2)
  for(let t=x;t<end-12;t+=8)line(p,[t,base+13,t+12,base+1],'#d0edffad',.87)
  const count=Math.floor((end-x)/75),size=(end-x)/count
  for(let i=0;i<count;i++){
   const a=x+i*size,z=a+size,bot=base+84
   line(p,[a,base+14,a,bot,z,bot,z,base+14],blue,1.3)
   line(p,[a+6,base+19,z-6,bot-5,z-6,base+19,a+6,bot-5,a+6,base+19],'#a2daffc9',1)
   for(let t of [a+5,z-5])for(let y of [base+20,bot-5])dot(p,t,y,2,ink,blue)
  }
  line(p,[x,base+89,end,base+89],blue)
  const pier=x===0?end-88:x+88
  for(let i=0;i<8;i++)line(p,[pier-45+i*11,base+90,pier-51+i*11,base+147],'#cdeeff55',.95,[4,4])
  line(p,[x,base-19,end,base-19],'#b0ddff7a',.95,[12,5,2,5])
 }
 const dy=Math.max(B,deck)+(portrait?151:111)
 for(const x of [L,R]){
  line(p,[x,(x===L?B:deck)-14,x,dy+12],'#c3e6ffae',1,[4,4])
  const s=x===L?1:-1
  line(p,[x,dy,x+15*s,dy-4,x+15*s,dy+4,x,dy],'#d6edffce',1)
 }
 const mid=(L+R)/2
 line(p,[L,dy,mid-72,dy],'#c3e6ffba');line(p,[mid+72,dy,R,dy],'#c3e6ffba')
 label(p,((R-L)/10).toFixed(1)+' m',mid,dy+6,'#def0ff',small?Math.min(41,14400/root.clientWidth):17,'center')
 for(const x of [R,R+road.width]){
  const flag=portrait?86:59
  line(p,[x,deck,x,deck-flag],snow,portrait?3:2)
  poly(p,[x,deck-flag,x+(x===R?-1:1)*flag*.42,deck-flag*.82,x,deck-flag*.65],snow)
  dot(p,x,deck,4,ink,snow,1.6)
 }
 for(let i=0;i<11;i++)line(p,[R+i*road.width/11,deck-3,R+(i+.68)*road.width/11,deck-3],snow,3)
 if(road.lift!==0){
  const delta=(road.lift>0?'+':'')+(road.lift/10).toFixed(1)+' m'
  label(p,delta,R+road.width/2,deck-(portrait?114:78),snow,portrait?34:17,'center')
 }
 if(road.mast){
  const {x,height}=road.mast,top=B-height*rise,base=dy-20,half=HALF_CAP
  const accent='#ffb891'
  // The top of the striped cap is the clearance line for the wheel path.
  poly(p,[x-half,top,x+half,top,x+half,base,x-half,base],ink)
  for(let y=top+15;y+half*2<base;y+=half*2){
    line(p,[x-half,y,x+half,y+half*2,x-half,y+half*2,x+half,y],accent,1.45)
  }
  for(const dx of [-half,half])line(p,[x+dx,top,x+dx,base],accent,2.2)
  box(p,x-half,top,half*2,14,accent)
  for(let d=-half+5;d<half;d+=9)line(p,[x+d-3,top+12,x+d+3,top+2],ink,3)
 }
 for(let i=0;i<14;i++){
  const y=B-i*17*rise;line(p,[L-12,y,L-12+(i%5===0?16:7),y],'#e3f3ff99')
  if(i%5===0&&i>0&&!small)label(p,(i*1.7).toFixed(1),L-22,y+5,'#c1e3ffac',13,'right')
 }
 line(p,[L,B,L,B-232*rise],'#c3edff91',1,[5,5])
}
function stroke(v,col,w){
 const pts=[]
 for(let j=0;j<=36;j++){
  const t=j/36,x=L+(v.x-L)*t
  pts.push(x,v.screen(x))
 }
 line(c,pts,col,w)
}
function truck(x,y,ang,col,detail,rolling=false){
 // Project the axle line exactly. Keep the cab and tires recognizable
 // when a tall viewport stretches the vertical drafting scale.
 const dx=Math.cos(ang),dy=Math.sin(ang)*rise
 const length=Math.hypot(dx,dy),radius=TIRE*clamp(.9,1.25,rise)
 c.save();c.translate(x,y-TIRE*rise)
 c.rotate(-Math.atan2(dy,dx));c.scale(length,clamp(.94,1.26,length*1.1))
 c.translate(-AXLE,TIRE)
 const ink=opt.ink
 if(detail&&submitted&&!rolling)for(let i=0;i<4;i++)line(c,[-86+i*6,-15-i*5,-62,-15-i*5],snow,1.5,[14,3])
 box(c,-57,-16,114,4,ink)
 poly(c,[-58,-25,7,-25,7,-54,35,-54,52,-31,57,-28,57,-12,-58,-12],detail?col:ink,col,2.1)
 poly(c,[13,-49,33,-49,46,-31,13,-31],ink,col,1)
 line(c,[27,-50,27,-31],col,1.3)
 line(c,[-57,-19,6,-19,6,-26],ink,1.7)
 box(c,14,-27,8,2,ink);box(c,51,-24,6,5,snow);box(c,49,-16,10,4,snow)
 poly(c,[-51,-26,-51,-62,-7,-62,-7,-26],detail?snow:ink,col,1.6)
 box(c,-34,-62,9,15,detail?ink:col);box(c,-45,-37,12,6,detail?ink:col)
 c.restore()
 for(const offset of [-2*AXLE,0]){
  const u=x+offset*dx,v=y-offset*dy-radius
  line(c,[u,v,u,y-offset*dy-TIRE*rise-2],col,6)
  dot(c,u,v,radius-1,ink,col,2)
  dot(c,u,v,detail&&offset===0?radius*.58:radius*.4,col)
  dot(c,u,v,2,ink)
 }
}
function arrow(x,y,col,tag,local=false){
 c.save();c.translate(x,y);const size=tagSize;c.scale(size,size)
 poly(c,[0,0,4,21,9,14,18,13],col,opt.ink,1.5)
 if(tag){
 const w=tag.length*9.25+16
 box(c,14,16,w,23,col)
 label(c,tag,22,32,'#092468',15,'left',local?800:600)
 }
 c.restore()
}

function resize(){
 if(!road)return
 small=root.clientWidth<=760
 portrait=small&&root.clientHeight>root.clientWidth
 held=false;previous=null
 tagSize=clamp(.94,2.7,990/root.clientWidth)
 bridge()
}
function model(a){
 const f=plan(a,road)
 return {...f,screen:z=>B-rise*f.y(z)}
}
function log(id,text){
 const row=document.createElement('div'),who=document.createElement('span')
 who.style.color=id===myId?opt.highlight:pal[id%pal.length]
 who.textContent=id===myId?'You':alias(id)
 row.append(who,' '+text)
 const feed=get('Log')
 feed.appendChild(row)
 if(feed.children.length>3)feed.firstElementChild.remove()
}
function message(title,sub){
 if(get('Title').textContent!==title)get('Title').textContent=title
 if(get('Sub').textContent!==sub)get('Sub').textContent=sub
}
function initBots(){
 bots.length=0
 let seed=world.round
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<46;i++){
  const x=i<12?400+(i%4)*79+Math.floor(i/4)*15:400+random()*250
  const h=i<12?44+Math.floor(i/4)*69+random()*24:38+random()*150
  const a=ramp(x,h,random()*40-20)
  bots.push({...a,id:-i-1,amp:8+random()*31,phase:random()*2*pi,rate:.7+random(),ink:pal[i%pal.length]})
 }
}
let previous=null
function newRound(packet){
 if(!reduce.matches && packet.type==='round' && world && !document.hidden){
  previous=document.createElement('canvas')
  previous.width=canvas.width;previous.height=canvas.height
  previous.getContext('2d').drawImage(canvas,0,0)
 }else previous=null
 start=packet.start;world=packet.world;lock=null
 people.clear();held=false;dirty=false;submitted=false;confirmed=null;played=''
 road=world.road;R=road.right
 me=starter()
 initBots();resize()
 get('Gap').textContent='Crossing '+String(world.round).padStart(3,'0')
}
function applyRows(rows,final){
 for(const [id,x,h,bend] of rows){
   const a={id,x,h,bend,ink:pal[id%pal.length]}
   if(id===myId){
     confirmed=a
     if(!submitted||final){me=a;submitted=true}
   }
   const prev=people.get(id)
   a.sx=final?x:prev?.sx??x;a.sh=final?h:prev?.sh??h
   a.run=model(a)
   people.set(id,a)
 }
}
function connect(){
 const ws=socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live?course=4')
 ws.onopen=()=>{lastPing=performance.now();ws.send(key+':'+driver)}
 ws.onmessage=e=>{
  if(socket!==ws)return
  const packet=JSON.parse(e.data)
  if(packet.type==='leaders'){showLeaders(packet);return}
  const localTime=performance.now()
  if(packet.type==='hello'){
    retry=600
    offset=packet.now-localTime-(localTime-lastPing)/2
    myId=packet.id
    refreshBoard()
  }else{
    // Transit time adds noise. Use the fastest frames to refine the clock.
    offset=Math.max(offset-1,packet.now-localTime)
  }
  lastPing=localTime
  online=packet.count
  get('Online').textContent=online+' online'
  if(packet.world){
    const same=world?.round===packet.world.round && start===packet.start
    if(!same)newRound(packet)
    else people.clear()
  }
  if(packet.round&&packet.round!==world?.round)return
  if(packet.lock){
    people.clear();confirmed=null;lock=packet.lock;dirty=false;held=false
  }
  if(packet.rows)applyRows(packet.rows,!!packet.lock)
  if(packet.events)for(const [id,event] of packet.events){
    if(event==='drawing')log(id,id===myId?'drew a ramp':'is drawing')
    else log(id,event)
  }
  if(packet.type==='lock')tone(210,520,.23)
  if(packet.type==='hello'&&packet.lock&&packet.now-start>DRAW+FLIGHT)played='end'
 }
 ws.onclose=()=>{
  if(socket!==ws)return
  world=null
  refreshBoard()
  get('Online').textContent='Reconnecting…'
  get('Time').textContent='—';get('Phase').textContent='Offline'
  message('Connection lost','Rejoining the road…')
  setTimeout(()=>{if(socket===ws)connect()},retry);retry=Math.min(8000,retry*1.6)
 }
}
function tone(from,to,duration){
 if(muted||!audio||document.hidden)return
 const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
 osc.type='triangle';osc.frequency.setValueAtTime(from,t)
 osc.frequency.exponentialRampToValueAtTime(to,t+duration)
 gain.gain.setValueAtTime(.065,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
 osc.connect(gain).connect(audio.destination);osc.start();osc.stop(t+duration)
}
function send(){
 if(!dirty||!world||lock||elapsed>=DRAW||socket.readyState!==1)return
 if(performance.now()-lastSent<(DRAW-elapsed<350?215:500))return
 socket.send(JSON.stringify([world.round,me.x,me.h,me.bend]))
 dirty=false;lastSent=performance.now()
}
function aim(x,h,bend=0){
 if(!world||elapsed>=DRAW||lock)return
 me=ramp(x,h,bend);dirty=true;submitted=true;send()
}
function point(e){
 const r=canvas.getBoundingClientRect()
 return {x:(e.clientX-r.left)*1200/r.width,h:(B-(e.clientY-r.top)*H/r.height)/rise}
}
function drag(e){
 const {x,h}=point(e)
 if(anchor.relative){
   const dx=(e.clientX-anchor.px)*1200/root.clientWidth
   const dy=(anchor.py-e.clientY)*1200/root.clientWidth
   if(Math.hypot(dx,dy)>5)aim(anchor.tip.x+dx*.62,anchor.tip.h+dy*.55/rise,anchor.tip.bend)
   return
 }
 // A curved drag changes the exit tangent. A single tap sets the tip.
 if(x>anchor.x+8){anchor.sample=(anchor.sample??0)*.65+.35*(h-anchor.h)/(x-anchor.x)}
 const bend=(anchor.sample===undefined?0:(anchor.sample-h/Math.max(105,x-L))*33)
 aim(x,h,bend)
 anchor={x,h,sample:anchor.sample}
}
canvas.onpointerdown=e=>{
 if(!world||elapsed>=DRAW||!e.isPrimary)return
 previous=null
 held=true;canvas.setPointerCapture(e.pointerId);anchor=point(e)
 if(e.pointerType==='touch' && anchor.h<0){
   anchor={relative:true,px:e.clientX,py:e.clientY,tip:me}
 }else if(anchor.x>L+45)drag(e)
}
canvas.onpointermove=e=>{if(e.isPrimary&&held)drag(e)}
canvas.onlostpointercapture=()=>{held=false}
canvas.onpointercancel=()=>{held=false}
canvas.oncontextmenu=e=>e.preventDefault()
get('Lower').onclick=()=>aim(me.x,me.h-10,me.bend)
get('Higher').onclick=()=>aim(me.x,me.h+10,me.bend)
const standings=document.getElementById('standings')
let rankingTimer,lastRequest=0
function refreshBoard(){
 if(!standings.open)return
 clearTimeout(rankingTimer)
 if(socket?.readyState!==WebSocket.OPEN){
   get('Leaders').textContent='Waiting for the lobby…'
   get('Mine').replaceChildren()
   return
 }
 const wait=lastRequest+950-Date.now()
 if(wait>0){rankingTimer=setTimeout(refreshBoard,wait);return}
 socket.send('leaders')
 lastRequest=Date.now()
}
function showLeaders({top,mine}){
 function row(rank,driver,count,me){
   const div=document.createElement('div')
   div.className='rankRow'+(me?' yours':'')
   for(const text of [rank?'#'+rank:'—',driver,count]){
     const span=document.createElement('span')
     span.textContent=text
     div.append(span)
   }
   return div
 }
 const list=get('Leaders')
 list.replaceChildren()
 let rank=0
 top.forEach(({id,delivered},i)=>{
   if(!i||top[i-1].delivered!==delivered)rank=i+1
   const me=id===mine?.id
   list.append(row(rank,alias(id)+(me?' · You':''),delivered,me))
 })
 if(!top.length)list.textContent='Make the first delivery today.'
 get('Mine').replaceChildren(row(mine?.rank,'You · '+alias(mine?.id??myId),mine?.delivered??0,true))
}
get('Ranks').onclick=()=>{
 standings.showModal()
 refreshBoard()
}
const dialog=document.getElementById('instructions')
get('Help').onclick=()=>{
 document.getElementById('personal').textContent='Your deliveries on this device: '+personal
 dialog.showModal()
}
get('Sound').onclick=async()=>{
 audio??=new AudioContext()
 await audio.resume()
 muted=!muted
 get('Sound').textContent=muted?'Sound off':'Sound on'
 get('Sound').setAttribute('aria-label',muted?'Enable sound':'Disable sound')
 tone(420,780,.23)
}
document.addEventListener('keydown',e=>{
 if(dialog.open||standings.open||e.metaKey||e.ctrlKey||e.altKey)return
 const direction={ArrowDown:[0,-5],ArrowUp:[0,5],ArrowLeft:[-6,0],ArrowRight:[6,0]}[e.key]
 if(direction){e.preventDefault();aim(me.x+direction[0],me.h+direction[1],me.bend)}
})

function drafts(others){
 const f=model(me),sz=tagSize
 for(const [,x,h,bend] of world.archive)stroke(model({x,h,bend}),'#d7ebff35',1.2)
 const tags=[]
 const arc=preview(f)
 for(let i=0;i<others.length;i++){
  const a=others[i]
  let x,h
  if(a.id<0){
   const damp=reduce.matches?0:Math.min(1,(DRAW-elapsed)/1800)
   x=a.x+damp*Math.cos(elapsed*.0009+a.phase)*16
   h=a.h+damp*Math.sin(elapsed*.001*a.rate+a.phase)*a.amp
  }else{
   a.sx+=(a.x-a.sx)*.17;a.sh+=(a.h-a.sh)*.17;x=a.sx;h=a.sh
  }
  const r=model(ramp(x,h,a.bend))
  stroke(r,a.ink+(i<13?'ab':i<30?'57':'36'),i<13?1.6:1.1)
  if(i<35)tags.push([r.x,r.screen(r.x),a.ink,a.id<0?'AI·'+(-a.id):alias(a.id)])
 }
 const named=[],ghost=[];const bounds=[
  [me.x-7,f.screen(f.x)-7,me.x+65*sz,f.screen(f.x)+45*sz],
  [R-60,deck-(portrait?150:100),R+road.width+60,deck+12]
 ]
 if(road.mast){
  const {x,height}=road.mast
  bounds.push([x-24,B-height*rise-20,x+24,B+90])
 }
 for(const [x,y,ink,tag] of tags){
   const box=[x-3,y-3,x+(32+tag.length*9.25)*sz,y+42*sz]
   if(arc.some(u=>u>box[0]-6&&u<box[2]+6&&f.screen(u)>box[1]-7&&f.screen(u)<box[3]+7)||bounds.some(z=>box[0]<z[2]+5&&box[2]>z[0]-5&&box[1]<z[3]+4&&box[3]>z[1]-4)){
    if(x+18*sz<R-38&&Math.hypot(x-me.x,f.screen(f.x)-y)>78&&bounds.length<10)ghost.push([x,y,ink+'78'])
   }else if(bounds.length<=(small?5:opt.tags)){
    bounds.push(box);named.push([x,y,ink,tag])
   }
 }
 for(const a of ghost)arrow(...a)
 stroke(f,opt.highlight,portrait?6:4)
 for(const x of arc){
   const fade=x>f.apex?(x-f.apex)/48:0
   c.globalAlpha=1-.47*fade
   dot(c,x,f.screen(x),(portrait?4.2:2.6)*(1-.25*fade),opt.highlight)
 }
 c.globalAlpha=1
 for(const a of named)arrow(...a)
 dot(c,f.x,f.screen(f.x),portrait?12:7,opt.ink,opt.highlight,2.6)
 arrow(f.x,f.screen(f.x),opt.highlight,'YOU',true)
 truck(submitted?180:140,B,0,opt.highlight,true)
}
function fly(f,ms,col,local){
 if(ms<0)return
 // The clock drives horizontal travel, independent of the outcome.
 const travel=180+ms*TRAVEL
 const stopped=travel>=f.stop
 const x=Math.min(travel,f.stop)
 const y=f.y(x)
 const impact=f.impact
 if(stopped&&f.landing){
   const age=ms-(f.hit-180)/TRAVEL
   const tips=f.landing.tips
   const pose=landingPose(f,road,reduce.matches&&tips?430:age)
   if(!local&&age>(tips?1000:380))return
   if(deck-rise*pose.y<H+180*rise){
     c.save()
     if(!local)c.globalAlpha=.32*clamp(0,1,((tips?1000:380)-age)/180)
     if(tips)c.globalAlpha*=clamp(0,1,(H*.78-deck+rise*pose.y)/(H*.09))
     truck(pose.x,deck-rise*pose.y,pose.angle,col,local,true)
     c.restore()
   }
   if(local&&!tips)dot(c,x,deck,portrait?8:5,f.ok?opt.highlight:'#ffad8a',opt.ink,2)
   return
 }
 if(stopped&&impact&&!f.blocked){
   const age=ms-(f.stop-180)/TRAVEL
   const pose=ledgePose(f,reduce.matches?380:age)
   if(B-rise*pose.y<H+180*rise&&(local||age<850)){
     c.save()
     if(!local)c.globalAlpha=.32*clamp(0,1,(850-age)/210)
     c.globalAlpha*=clamp(0,1,(H*.78-B+rise*pose.y)/(H*.09))
     truck(pose.x,B-rise*pose.y,pose.angle,col,local,true)
     c.restore()
   }
 }
 if(stopped&&(!local||!impact))return
 if(stopped&&impact&&!reduce.matches){
   const k=(travel-f.stop)/210
   if(k<1)for(let j=0;j<16;j++){
     const u=impact.x+Math.sin(j*2.4)*k*86
     const v=B-rise*impact.y-k*185*(.6+.5*Math.cos(j*2.4))+k*k*215
     box(c,u,v,4+j%5,4+j%4,col)
   }
 }
 if(stopped&&!f.blocked)return
 if(local){
   truck(x,B-rise*y,f.pitch(x),col,true)
   if(!stopped)label(c,'YOU',clamp(60,1140,x-AXLE),B-rise*(y+TIRE)-77,col,16*tagSize,'center',700)
 }else{
   c.save();c.globalAlpha=.32
   truck(x,B-rise*y,f.pitch(x),col,false)
   c.restore()
 }
}
function result(others,t){
 const done=t>=FLIGHT
 if(done&&lock.bonus){
   const n=reduce.matches?0:(t-FLIGHT)/2200
   box(c,R,deck-5,road.width,10,opt.highlight)
   for(let i=0;i<75;i++){
     const phase=i*17.3
     const u=(n+i*.147)%1
     box(c,R+road.width/2+Math.cos(phase)*175*u,deck-230*u*(1-u)*3,4,6,i%3?opt.highlight:snow)
   }
 }
 if(!reduce.matches||done){
   for(let i=0;i<Math.min(others.length,45);i++){
    const a=others[i],f=a.run??model(a)
    const featured=a.id===lock.feature
    if(done&&!featured)continue
    stroke(f,a.ink+(featured?'cf':'56'),featured?2:1)
    if(done&&featured)label(c,alias(a.id)+' / closest',f.x-6,f.screen(f.x)-18,snow,15*tagSize,'center')
    if(!done)fly(f,t-i*6,a.ink,false)
   }
 }
 if(confirmed){
  const f=model(confirmed)
  stroke(f,opt.highlight,portrait?6:4)
  fly(f,reduce.matches?FLIGHT:t,opt.highlight,true)
  if(done&&!f.ok){
   const x=f.landing?.tips?R:f.impact?.x??f.hit,y=f.impact?B-rise*f.impact.y:f.tooLow?f.screen(x):deck,k=portrait?15:9
   line(c,[x-k,y-k,x+k,y+k],'#ffad8a',5)
   line(c,[x-k,y+k,x+k,y-k],'#ffad8a',5)
  }
 }else{
  truck(140,B,0,opt.highlight,true)
 }
 if(done&&played!=='end'){
   played='end'
   refreshBoard()
   if(confirmed){
    if(model(confirmed).ok){
     personal++;try{localStorage.setItem('personal',String(personal))}catch{};tone(510,1100,.4)
    }else tone(220,54,.48)
   }
   if(lock.feature)log(lock.feature,'landed closest')
 }
}
function view(){
 const slide=previous?clamp(0,1,elapsed/620):1
 if(slide===1)previous=null
 c.save()
 if(previous){
   const shift=1200*(1-slide)**3
   c.drawImage(previous,shift-1200,0,1200,H)
   c.translate(shift,0)
   c.beginPath();c.rect(0,0,1200,H);c.clip()
 }
 const drafting=elapsed<DRAW&&!lock,done=lock&&elapsed>=DRAW+FLIGHT
 const phase=drafting?'Drawing':done?'Next gap':'Jumping'
 const seconds=Math.max(0,((drafting?DRAW:done?ROUND:DRAW+FLIGHT)-elapsed)/1000)
 get('Time').textContent=seconds.toFixed(1).padStart(4,'0')
 get('Phase').textContent=phase
 get('Lower').disabled=get('Higher').disabled=!drafting
 get('Parcels').textContent=(done?lock.total:world.total).toLocaleString('en-US')
 const stats=done?lock:world
 get('Record').textContent=(stats.meters/10).toFixed(1)+' m  /  Best '+(stats.record/10).toFixed(1)+' m'
 const others=[]
 for(const a of people.values())if(a.id!==myId&&others.length<opt.traces)others.push(a)
 if(lock?.feature && lock.feature!==myId && !others.slice(0,45).includes(people.get(lock.feature))){
   const idx=others.indexOf(people.get(lock.feature));if(idx>=0)others.splice(idx,1)
   others.unshift(people.get(lock.feature))
 }
 const fill=clamp(0,bots.length,bots.length-people.size)
 get('AI').textContent=fill?'+ '+fill+' AI':''
 for(let i=0;i<fill;i++)others.push(bots[i])
 c.drawImage(paper,0,0,1200,H)
 if(drafting){
  drafts(others)
  message(!submitted?'Build your ramp':dirty||!confirmed?'Drawing…':(me.h/10).toFixed(1)+' m high',
    submitted?'Aim for the middle of the flags':road.mast?'Clear the striped tower':touch.matches?'Drag below the bridge to aim':'Drag to aim between the flags')
 }else if(lock){
  result(others,elapsed-DRAW)
  const run=confirmed&&model(confirmed)
  if(done){
   let result='Watching this round'
   if(run){
    const short=run.hit<R
    const miss=short?R-run.hit:run.hit-R-road.width
    result=run.ok?'+1  Parcel delivered':run.blocked?'Clipped the tower':run.impact?'Hit the ledge':run.tooLow?'Too low':run.landing?.tips?'Tipped back':(Math.max(1,Math.round(miss))/10).toFixed(1)+' m '+(short?'short':'too far')
   }
   message(result,people.size?lock.saved+' of '+people.size+' delivered'+(lock.bonus?'  ·  Bonus!':''):'Draw next round to launch')
  }else message(confirmed?'Follow your yellow truck':'Watching this round',confirmed?people.size+' player ramps':'No ramp submitted')
 }else message('Ramps locked','Waiting for the launch')
 c.restore()
}
function frame(t){
 if(world&&t-frameTime>=1000/(reduce.matches?14:touch.matches?40:50)){
  frameTime=t;elapsed=Math.max(0,performance.now()+offset-start)
  if(!document.hidden){send();view()}
  if(performance.now()-lastPing>15000)socket.close()
 }
 requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){held=false;return}
 if(socket?.readyState===1&&performance.now()-lastPing>3000){
   lastPing=performance.now()
   socket.send('sync')
 }
})
window.addEventListener('pageshow',e=>{if(e.persisted&&socket.readyState===WebSocket.CLOSED)connect()})
new ResizeObserver(resize).observe(root)
connect();requestAnimationFrame(frame)
