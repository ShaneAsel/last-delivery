import {test} from 'node:test'
import assert from 'node:assert/strict'
import {valid,ramp,route,plan,score} from '../public/game.js'
test('only finite bounded integer ramp messages',()=>{
 for(const x of [undefined,{},[1],[1,510,-1,0],[1,500,160,100],[1,450,200,0],[1,'501',120,0],[1,600,Infinity,0]])assert(!valid(x))
 assert(valid([1,505,127,0]))
})
test('all routes are playable and geometry is continuous',()=>{
 for(let n=1;n<=280;n++){
  let ok=0
  for(let h=27;h<=165;h+=3){
   const f=plan(ramp(505,h),route(n))
   assert.equal(f.y(300),0)
   assert.equal(f.y(505),h)
   assert(Math.abs(f.y(f.hit))<1e-8)
   if(f.ok)ok++
  }
  assert(ok>=1&&ok<45)
 }
})
test('one valid ramp is one parcel, no bonus for empty rounds',()=>{
 assert.equal(score([],1).bonus,false)
 const rows=[[9,505,127,0],[10,505,29,0]]
 assert.deepEqual(score(rows,1),{saved:1,feature:9,bonus:false})
 assert.equal(score(rows.slice(0,1),1).bonus,true)
})
