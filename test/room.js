import WebSocket from 'ws'
import assert from 'node:assert/strict'
import { score } from '../public/game.js'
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
  const ws=new WebSocket(origin.replace('http','ws')+'/live?course=2',{origin})
  const client={ws}
  clients.push(client)
  ws.on('open',()=>ws.send(crypto.randomUUID()))
  ws.on('message',wire=>{
    bytes+=wire.length
    const m=JSON.parse(wire)
    if(m.type==='hello')client.id=m.id
    if(m.world){client.world=m.world;client.start=m.start}
    if(m.type==='lock')client.final=m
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
 for(let tick=0;tick<10;tick++){
  for(const [i,{ws}] of clients.entries()){
   ws.send(JSON.stringify([n,505,i%5===0?36:118+tick,0]))
   sent++
   if(i%32===31)await wait(6)
  }
  await wait(520)
 }
 await until(()=>clients.every(c=>c.final?.round===n))
 const {rows,lock}=first.final
 assert.equal(rows.length,count)
 assert.deepEqual(rows.map(r=>r[2]).sort(),clients.map((_,i)=>i%5===0?36:127).sort())
 assert.equal(lock.saved,score(rows,first.world.road).saved)
 for(const c of clients)assert.deepEqual(c.final,first.final)
 first.ws.send(JSON.stringify([n,500,100,0]))
 await until(()=>clients.every(c=>c.world.round===n+1))
 for(const c of clients){
  assert.equal(c.world.total,lock.total)
  assert.deepEqual(c.world.road,first.world.road)
  assert.equal(c.start, first.start)
 }
 console.log({count,round:n,sent,receivedBytes:bytes,total:lock.total,saved:lock.saved})
} finally {for(const {ws} of clients)ws.close()}
