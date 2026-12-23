// Fixed drafting units, independent of screen size. Positive y is up.
export const LEFT = 300, DRAW = 10000, FLIGHT = 2800, ROUND = 15000
export const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v))
const digits = ['axle','bolt','crane','dune','echo','fern','gear','haze','iris','juno','kite','lane','maple','north','orbit','pixel','quill','rook','sol','tilde','ursa','vale','watt','yarn','zed']
export const alias = id => digits[id % digits.length] + Math.floor(id / digits.length)
export function ramp(x,h,bend=0) {
  x=clamp(405,650,Math.round(x))
  return {x,h:clamp(27,Math.min(199, Math.floor((x-LEFT)*.81)),Math.round(h)),bend:clamp(-25,25,Math.round(bend))}
}
// Every crossing starts with an unsubmitted ramp well short of the flags.
export function starter(){ return ramp(540,28) }
export function valid(entry) {
  if (!Array.isArray(entry)||entry.length!==4||!entry.every(Number.isSafeInteger)) return false
  const [,x,h,b]=entry,a=ramp(x,h,b)
  return x===a.x && h===a.h && b===a.bend
}
// World units. The front axle is the reference for both animation and scoring.
export const AXLE=34, TIRE=12, HALF_CAP=15
const gravity=.00305

// Check both tires and the underside from the tail to the front bumper.
// The chassis rises toward the nose, so its lowest overlap is on the left.
function contact(z,bottom,angle,left,right,top){
  const dx=Math.cos(angle),dy=Math.sin(angle)
  const axle=bottom+TIRE
  for(const offset of [0,-2*AXLE]){
    const x=z+offset*dx,y=axle+offset*dy
    const u=clamp(left,right,x),v=Math.min(y,top)
    if((x-u)**2+(y-v)**2<=TIRE*TIRE)return {z,x:u,y:v}
  }
  const d=Math.max(-58-AXLE,(left-z)/dx)
  if(d<=59-AXLE && z+d*dx<=right && axle+d*dy<=top)
    return {z,x:z+d*dx,y:axle+d*dy}
}

// Sweep in world space independent of frame rate. Refine the first impact
// to subpixel precision so even a slow frame stops at the same place.
function sweep(y,pitch,left,right,top,end){
  const start=left-26
  function check(z){
    const bottom=y(z)
    if(bottom>top+92)return
    return contact(z,bottom,pitch(z),left,right,top)
  }
  for(let z=start;z<end+2;z+=2){
    let collision=check(Math.min(end,z))
    if(!collision)continue
    let lo=z-2,hi=collision.z
    for(let i=0;i<10;i++){
      const mid=(lo+hi)/2,hit=check(mid)
      if(hit){collision=hit;hi=mid}else lo=mid
    }
    return collision
  }
}

// After the front tire lands, the unsupported rear keeps falling. Model the
// loaded truck's center of mass behind and above the front axle.
const BASE=2*AXLE, LOAD_BACK=39, LOAD_UP=16
export const TRAVEL=.41 // drafting units per ms
const ROLL=.8*TRAVEL

function landing(depth,slope){
  if(depth>=BASE)return {tips:false,roll:0,angle:0}
  // The suspension absorbs most of the impact. The bed still pitches down
  // under its own weight on a shallow approach.
  const drop=q=>q*(Math.max(.40,.36*slope)+gravity*q*(TRAVEL/ROLL)**2)
  // Find first support at the lip, either the chassis or the rear tire.
  let lo=0,hi=BASE-depth
  for(let i=0;i<14;i++){
    const q=(lo+hi)/2,d=depth+q,dy=drop(q)
    const dx=Math.sqrt(Math.max(0,BASE*BASE-dy*dy))
    if(d*dy>=TIRE*dx || Math.max(0,dx-d)**2+Math.max(0,TIRE-dy)**2<=TIRE*TIRE)hi=q
    else lo=q
  }
  const angle=Math.asin(drop(hi)/BASE)
  const balance=depth+hi-LOAD_BACK*Math.cos(angle)-LOAD_UP*Math.sin(angle)
  return {tips:balance<0,roll:hi,angle,drop}
}

// Evaluate by elapsed time so spectators and slow frames see the same pose.
// x and y refer to the bottom of the front tire, with y relative to the deck.
export function landingPose(run,road,ms){
  const {roll,angle,tips,drop}=run.landing
  const q=ms*ROLL,depth=run.hit-road.right
  if(q<roll)return {x:run.hit+q,y:0,angle:Math.asin(drop(q)/BASE)}
  if(!tips){
    const t=clamp(0,1,(q-roll)/Math.max(.01,BASE-depth-roll))
    let settle=angle*(1-t)**2
    // Limit pitch to the tangent where the rear tire rolls up the corner.
    // The front axle, rear axle and corner form a triangle of known sides.
    const d=depth+q
    if(d<BASE){
      const cosine=(BASE*BASE+d*d)/(2*BASE*Math.hypot(d,TIRE))
      if(cosine<1)settle=Math.min(settle,Math.atan2(TIRE,d)-Math.acos(cosine))
    }
    const brake=Math.max(0,q-Math.max(0,BASE-depth))
    const coast=Math.min(brake,72)
    const advance=q-brake+coast*(1-coast/144)
    return {x:Math.min(1170,run.hit+advance),y:0,angle:settle}
  }
  // Rotate about the point where the undercarriage catches the corner.
  // The cab lifts as the load drops. Once upright the truck slips free.
  const radius=Math.hypot(depth+roll,TIRE)
  const t=(q-roll)/ROLL/1000
  const hang=.46
  if(t<hang){
    const a=angle+(Math.PI/2-angle)*(t/hang)**2
    return {x:road.right+radius*Math.cos(a),y:radius*Math.sin(a)-TIRE,angle:a}
  }
  const fall=t-hang
  // In a narrow gap the tower limits how far the truck can tumble.
  const room=road.mast?road.right-road.mast.x-HALF_CAP:Infinity
  const limit=room>=140?1.35:Math.asin((room-56)/117)
  const spin=limit*(1-Math.exp(-4.8*fall/limit))
  return {x:road.right-92*Math.sin(spin)-Math.min(6,38*fall),
    y:radius-TIRE-100*fall-gravity*(1000*TRAVEL*fall)**2,angle:Math.PI/2+spin}
}

// Reveal the crest and just the first few units of descent, never touchdown.
export function preview(run){
  const span=run.apex-run.x
  const steps=Math.max(2,Math.ceil(span/15))
  const points=[]
  for(let i=1;i<=steps;i++)points.push(run.x+span*i/steps)
  const tail=run.tooLow?48:Math.min(48,(run.hit-run.apex)*.55)
  for(let i=1;i<=3&&tail>=12;i++)points.push(run.apex+tail*i/3)
  return points
}

// A strike on the vertical face or corner never supports the truck.
// Recoil away from the wall, then tumble tail-first under gravity.
export function ledgePose(run,ms){
  const t=ms/1000
  const angle=2.42*(1-Math.exp(-2.5*t*t))
  const recoil=38*(1-Math.exp(-7*t))
  return {x:run.stop-recoil+92*Math.min(0,Math.cos(angle)),
    y:run.y(run.stop)-gravity*(TRAVEL*Math.max(0,ms-120))**2,angle}
}

export function plan(a,road) {
  const {x,h,bend}=a,length=x-LEFT
  const m=clamp(.05,Math.sqrt(4*gravity*(305-h)),h*(1.55+bend/80)/length)
  const apex=x+m/(2*gravity)
  function y(z) {
    if(z<=LEFT)return 0
    if(z>x)return h+m*(z-x)-gravity*(z-x)**2
    const t=(z-LEFT)/length
    return h*t*t*(3-2*t)+m*length*t*t*(t-1)
  }
  // Follow the ramp with the rear axle, then level out past the apex.
  function pitch(z){
    if(z<=LEFT||z>=apex+AXLE)return 0
    const front=y(z)
    let lo=0,hi=1.1
    for(let i=0;i<10;i++){
      const angle=(lo+hi)/2
      if(front-y(z-2*AXLE*Math.cos(angle))>2*AXLE*Math.sin(angle))lo=angle
      else hi=angle
    }
    return lo
  }
  const {mast,right,width,lift}=road
  const disc=m*m+4*gravity*(h-lift)
  const hit=disc<0?apex:apex+Math.sqrt(disc)/(2*gravity)
  // A short jump can fall away below the visible structure before reaching it.
  const fall=apex+Math.sqrt((y(apex)+55)/gravity)
  const end=hit<right?apex+Math.sqrt(Math.max(0,y(apex)-lift+55)/gravity):hit
  const tower=mast&&sweep(y,pitch,mast.x-HALF_CAP,mast.x+HALF_CAP,mast.height,
                          Math.min(fall,end,mast.x+HALF_CAP+92))
  const ledge=!tower&&hit<right&&sweep(y,pitch,right,Infinity,lift,Math.min(end,right))
  const impact=tower||ledge||null
  const touchdown=!impact&&disc>=0&&hit>=right?landing(hit-right,Math.sqrt(disc)):null
  return {x,h,apex,hit,y,pitch,impact,landing:touchdown,tooLow:disc<0,blocked:!!tower,stop:impact?.z??end,
    ok:!!touchdown&&!touchdown.tips&&hit<=right+width}
}
export function score(rows,road,onDelivery) {
  let saved=0,feature=null,nearest=Infinity
  for(const row of rows){
    const [id,x,h,bend]=row,run=plan({x,h,bend},road)
    if(!run.ok)continue
    saved++
    onDelivery?.(id)
    const error=Math.abs(run.hit-road.right-road.width/2)
    if(error<nearest){nearest=error;feature=id}
  }
  return {saved,feature,bonus:rows.length>0&&saved*10>=rows.length*7}
}
