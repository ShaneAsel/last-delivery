import WebSocket from 'ws'
import assert from 'node:assert/strict'
import { score, plan, ramp } from '../public/game.js'
import { setTimeout as wait } from 'node:timers/promises'
const count=Number(process.argv[2]||32)
assert(count>0&&count<=400)
const origin='http://127.0.0.1:8794'
const clients=[]
let bytes=0,sent=0
const deadline=Date.now()+46000
async function until(predicate){
  while(!predicate()){
    assert(Date.now()<deadline,'room test timeout')
    await wait(35)
  }
}
try{
 for(let i=0;i<count;i++){
  const ws=new WebSocket(origin.replace('http','ws')+'/live?course=4',{origin})
  const client={ws}
  clients.push(client)
  ws.on('open',()=>ws.send(crypto.randomUUID()+':'+crypto.randomUUID()))
  ws.on('message',wire=>{
    bytes+=wire.length
    const m=JSON.parse(wire)
    if(m.type==='hello')client.id=m.id
    if(m.world){client.world=m.world;client.start=m.start}
    if(m.type==='lock')client.final=m
    if(m.type==='leaders')client.board=m
    client.count=m.count
  })
  if(i%10===9)await wait(60)
 }
 await until(()=>clients.every(c=>c.id&&c.count===count))
 const first=clients[0]
 await until(()=>Date.now()-first.start<3000)
 const n=first.world.round
 assert(first.world.road)
 for(const c of clients){
   assert.equal(c.start,first.start)
   assert.deepEqual(c.world.road,first.world.road)
 }
 const ids=new Set(clients.map(c=>c.id))
 assert.equal(ids.size,count)
 // Exercise both outcomes on whichever course the local lobby is running.
 let tip,win
 for(let x=540;x<=650&&(!tip||!win);x+=5){
   for(let h=27;h<=199;h++){
     const a=ramp(x,h),f=plan(a,first.world.road)
     if(f.landing?.tips)tip=a
     if(f.ok)win=a
   }
 }
 assert(win,'need one successful recovery')
 // Some towers block every shallow landing in the sample. Use the
 // guaranteed short starter for the losing group on those courses.
 const miss=tip??ramp(540,28)
 const finalRows=clients.map((c,i)=>{
   const {x,h,bend}=i%5===0?miss:win
   return [c.id,x,h,bend]
 })
 for(let tick=0;tick<10;tick++){
  for(const [i,{ws}] of clients.entries()){
   ws.send(JSON.stringify(tick===9?[n,...finalRows[i].slice(1)]:[n,505,i%5===0?36:118+tick,0]))
   sent++
   if(i%32===31)await wait(6)
  }
  await wait(520)
 }
 await until(()=>clients.every(c=>c.final?.round===n))
 const {rows,lock}=first.final
 assert.equal(rows.length,count)
 const byId=(a,b)=>a[0]-b[0]
 assert.deepEqual([...rows].sort(byId),finalRows.sort(byId))
 assert.equal(lock.saved,count-Math.ceil(count/5))
 assert.equal(lock.saved,score(rows,first.world.road).saved)
 for(const c of clients)assert.deepEqual(c.final,first.final)
 first.ws.send(JSON.stringify([n,500,100,0]))
 await until(()=>clients.every(c=>c.world.round===n+1))
 for(const c of clients){
  assert.equal(c.world.total,lock.total)
  assert.deepEqual(c.world.road,first.world.road)
  assert.equal(c.start, first.start)
 }
 const sample=clients.slice(0,3)
 for(const c of sample)c.ws.send('leaders')
 await until(()=>sample.every(c=>c.board))
 const board=sample[0].board
 assert.equal(board.mine,null)
 assert(board.top.length<=10&&board.top.length>=Math.min(10,lock.saved))
 for(const {board:b} of sample.slice(1)){
   assert.deepEqual(b.top,board.top)
   assert.equal(b.mine.delivered,1)
   if(b.top.at(-1).delivered===1)assert.equal(b.mine.rank,1+b.top.filter(a=>a.delivered>1).length)
   assert(!JSON.stringify(b).includes('driver'))
 }
 console.log({count,round:n,sent,receivedBytes:bytes,total:lock.total,saved:lock.saved,tipped:tip?Math.ceil(count/5):0})
} finally {for(const {ws} of clients)ws.close()}
