import {test} from 'node:test'
import assert from 'node:assert/strict'
import {valid,ramp,route,plan,score,starter} from '../public/game.js'
test('only finite bounded integer ramp messages',()=>{
 for(const x of [undefined,{},[1],[1,510,-1,0],[1,500,160,100],[1,450,200,0],[1,'501',120,0],[1,600,Infinity,0]])assert(!valid(x))
 assert(valid([1,505,127,0]))
})
test('all 280 crossings start short and are winnable with the phone controls',()=>{
 for(let n=1;n<=280;n++){
  const road=route(n),start=starter()
  assert(plan(start,road).hit<road.right)
  assert(!plan(ramp(start.x,start.h+10),road).ok)
  let winningSteps=0
  for(let step=0;step<=17;step++){
   const a=ramp(start.x,start.h+10*step),f=plan(a,road)
   assert.equal(f.y(300),0)
   assert.equal(f.y(a.x),a.h)
   assert(Math.abs(f.y(f.hit))<1e-8)
   assert(Math.abs(f.speed-100)<=2)
   if(f.ok)winningSteps++
  }
  assert(winningSteps>=1&&winningSteps<=8,'check crossing '+n)
 }
})
test('reusing one drawing cannot solve the course',()=>{
 const roads=Array.from({length:280},(_,i)=>route(i+1))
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
 assert.equal(score([],1).bonus,false)
 const rows=[[9,505,127,0],[10,505,29,0]]
 assert.deepEqual(score(rows,1),{saved:1,feature:9,bonus:false})
 assert.equal(score(rows.slice(0,1),1).bonus,true)
})
