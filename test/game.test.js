import {test} from 'node:test'
import assert from 'node:assert/strict'
import {preview,ledgePose,AXLE,TIRE,landingPose,valid,ramp,plan,score,starter} from '../public/game.js'
import {generate,playtest} from '../generator.js'

test('only finite bounded integer ramp messages',()=>{
 for(const x of [undefined,{},[1],[1,510,-1,0],[1,500,160,100],[1,450,200,0],[1,'501',120,0],[1,600,Infinity,0]])assert(!valid(x))
 assert(valid([1,505,127,0]))
})
test('generated crossings are reproducible, playtested and accessible with phone controls',()=>{
 const unique=new Set()
 for(let n=1;n<=1000;n++){
  const {road,report}=generate(n),start=starter()
  assert.deepEqual(road,generate(n).road)
  unique.add(JSON.stringify(road))
  assert.equal(report.trials,2048)
  assert(report.wins/report.trials>=.12 && report.wins/report.trials<=.28)
  assert(plan(start,road).hit<road.right)
  assert(!plan(ramp(start.x,start.h+10),road).ok)
  let winningSteps=0
  for(let step=0;step<=17;step++){
   const a=ramp(start.x,start.h+10*step),f=plan(a,road)
   assert.equal(f.y(300),0)
   assert.equal(f.y(a.x),a.h)
   if(f.ok){
    assert(Math.abs(f.y(f.hit)-road.lift)<1e-8)
    if(road.mast)assert(f.y(road.mast.x)>road.mast.height)
   }
   assert(!("speed" in f)&&!("wind" in road))
   if(f.ok)winningSteps++
  }
  assert(winningSteps===report.phoneWins&&winningSteps>=2&&winningSteps<=6,'check crossing '+n)
 }
 assert(unique.size>995)
})
test('reusing one drawing cannot solve the course',()=>{
 const roads=Array.from({length:280},(_,i)=>generate(i+1).road)
 let successes=0,total=0
 for(let x=405;x<=650;x+=5)for(let h=27;h<=199;h+=4){
  const a=ramp(x,h)
  const wins=roads.filter(road=>plan(a,road).ok).length
  assert(wins<roads.length*.45)
  successes+=wins
  total+=roads.length
 }
 assert(successes/total>.15&&successes/total<.30)
})
test('one valid ramp is one parcel, no bonus for empty rounds',()=>{
 const road={right:875,width:88,lift:0,mast:null}
 assert.equal(score([],road).bonus,false)
 const rows=[[9,505,127,0],[10,505,29,0]]
 assert.deepEqual(score(rows,road),{saved:1,feature:9,bonus:false})
 assert.equal(score(rows.slice(0,1),road).bonus,true)
})

test('the playtester rejects trivial, impossible and obstructed courses',()=>{
 const road={right:875,width:68,lift:0,mast:null}
 assert(playtest(road))
 assert.equal(playtest({...road,right:665,width:400}),null)
 assert.equal(playtest({...road,lift:800}),null)
 const tower={...road,mast:{x:760,height:450}}
 assert.equal(playtest(tower),null)
 assert.equal(plan(ramp(505,127),tower).blocked,true)
 assert.equal(score([[1,505,127,0]],tower).saved,0)
})

const crossing={right:875,width:68,lift:0,mast:null}
test('front tire on the near flag tips back, far flag still counts',()=>{
 const a=ramp(540,120),f=plan(a,crossing)
 for(const d of [0,68,-.01,68.01]){
  const run=plan(a,{...crossing,right:f.hit-d})
  assert.equal(run.ok,d===68)
  if(d===0)assert(run.landing.tips)
  assert.equal(run.hit,f.hit)
  if(d<0)assert(run.impact)
  else assert.equal(run.stop,run.hit)
 }
})
test('tower catches both a rising front tire and the descending tail',()=>{
 for(const [x,center,height] of [[650,678,115],[540,728,67]]){
  const a=ramp(x,110),mast={x:center,height}
  const run=plan(a,{...crossing,mast})
  assert(run.y(center)>height)
  assert(run.blocked&&!run.ok)
  assert.equal(run.stop,run.impact.z)
  assert(Math.abs(run.impact.x-center)<=15)
  if(x===650)assert.equal(run.impact.x,center-15)
  else assert(Math.abs(run.impact.x+92-run.stop)<.01)
  const clear=plan(a,{...crossing,mast:{...mast,height:height-1}})
  assert(!clear.blocked&&clear.landing)
  assert.equal(clear.ok,plan(a,crossing).ok)
  assert.equal(score([[1,a.x,a.h,0]],{...crossing,mast}).saved,0)
 }
})
test('short jumps fall away or stop at the lip, overshoots touch down on the road',()=>{
 const short=plan(starter(),crossing),lip=plan(ramp(540,105),crossing)
 assert(!short.ok&&!short.impact&&short.stop<crossing.right)
 assert(!lip.ok&&!lip.blocked&&lip.hit<lip.stop&&lip.stop<crossing.right)
 assert.equal(lip.impact.x,crossing.right)
 assert.equal(lip.impact.y,crossing.lift)
 const long=plan(ramp(540,150),crossing)
 assert(!long.ok&&!long.impact&&long.hit>crossing.right+crossing.width)
 assert(Math.abs(long.y(long.stop)-crossing.lift)<1e-8)
})

test('a loaded truck can catch the edge and fall, with no parcel or streak credit',()=>{
 const f=plan(ramp(540,110),crossing)
 assert(f.hit>crossing.right&&f.hit<crossing.right+TIRE)
 assert(!f.ok&&!f.impact&&f.landing.tips)
 assert.deepEqual(score([[7,540,110,0]],crossing),{saved:0,feature:null,bonus:false})
 const mixed=score([[7,540,110,0],[8,540,120,0]],crossing)
 assert.deepEqual(mixed,{saved:1,feature:8,bonus:false})
 const pose=ms=>landingPose(f,crossing,ms)
 assert.deepEqual(pose(0),{x:f.hit,y:0,angle:0})
 const pivot=pose(350),fall=pose(950)
 assert(pivot.y>0&&pivot.angle>0&&pivot.angle<Math.PI/2)
 assert(Math.abs((pivot.x-crossing.right)*Math.tan(pivot.angle)-pivot.y-TIRE)<.01)
 assert(fall.x<crossing.right&&fall.angle>Math.PI/2&&fall.y<-TIRE)
 assert.deepEqual(pose(350),pivot)
})

test('recoveries keep the rear tire out of the ledge and finish on both wheels',()=>{
 for(const lift of [-48,0,68]){
  for(let h=60;h<=180;h+=5){
   const a=ramp(540,h),hit=plan(a,{...crossing,lift}).hit
   for(let depth=0;depth<=68;depth+=2){
    const road={...crossing,lift,right:hit-depth},run=plan(a,road)
    if(!run.ok)continue
    for(let ms=0;ms<=250;ms+=2){
     const p=landingPose(run,road,ms)
     const dx=road.right-p.x+2*AXLE*Math.cos(p.angle)
     const dy=p.y+TIRE-2*AXLE*Math.sin(p.angle)
     assert(Math.hypot(Math.max(0,dx),Math.max(0,dy))>=TIRE-.01)
    }
    const end=landingPose(run,road,500)
    assert(end.x-2*AXLE>=road.right&&end.angle===0&&end.y===0)
   }
  }
 }
})

test('the same touchdown depth can tip on a steep descent and recover on a flatter one',()=>{
 const sameDepth=x=>{
  const a=ramp(x,110),right=plan(a,crossing).hit-13
  return plan(a,{...crossing,right})
 }
 assert(sameDepth(450).landing.tips)
 assert(sameDepth(650).ok)
})

test('crossing 032 tire strike falls away from the lip instead of hanging there',()=>{
 const {road}=generate(32)
 assert.equal(road.right,830)
 assert.equal(road.lift,-19)
 for(const h of [70,79,82]){
   const f=plan(ramp(540,h),road)
   assert(f.impact&&!f.blocked&&!f.landing&&!f.ok)
   const initial=ledgePose(f,0),turn=ledgePose(f,380),fall=ledgePose(f,1000)
   assert.equal(initial.x,f.stop)
   assert.equal(initial.y,f.y(f.stop))
   assert(turn.angle>0&&turn.y<initial.y&&turn.x<initial.x)
   assert(fall.angle>Math.PI/2&&fall.y<road.lift-350)
   assert.deepEqual(ledgePose(f,380),turn)
 }
})

test('preview shows the crest and fades a little way down the arc',()=>{
 for(const a of [starter(),ramp(540,81),ramp(540,145),ramp(650,199)]){
   const f=plan(a,generate(32).road),points=preview(f)
   assert(points.every((x,i)=>x>(points[i-1]??a.x)&&x<f.hit))
   assert.equal(points.at(-4),f.apex)
   const drop=f.y(f.apex)-f.y(points.at(-1))
   assert(drop>0&&drop<8)
 }
})
