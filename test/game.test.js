import {test} from 'node:test'
import assert from 'node:assert/strict'
import {valid,ramp,plan,score,starter} from '../public/game.js'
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
   assert(Math.abs(f.speed-100)<=2)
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
 const road={right:875,width:88,wind:0,lift:0,mast:null}
 assert.equal(score([],road).bonus,false)
 const rows=[[9,505,127,0],[10,505,29,0]]
 assert.deepEqual(score(rows,road),{saved:1,feature:9,bonus:false})
 assert.equal(score(rows.slice(0,1),road).bonus,true)
})

test('the playtester rejects trivial, impossible and obstructed courses',()=>{
 const road={right:875,width:68,lift:0,wind:0,mast:null}
 assert(playtest(road))
 assert.equal(playtest({...road,right:665,width:400}),null)
 assert.equal(playtest({...road,lift:800}),null)
 const tower={...road,mast:{x:760,height:450}}
 assert.equal(playtest(tower),null)
 assert.equal(plan(ramp(505,127),tower).blocked,true)
 assert.equal(score([[1,505,127,0]],tower).saved,0)
})
