// Two tabs share a browser identity, while keeping independent drawings.
import WebSocket from 'ws'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {plan,ramp,starter} from '../public/game.js'

const origin='http://127.0.0.1:8794'
const driver=crypto.randomUUID(),clients=[]
async function waitFor(predicate){
 const deadline=Date.now()+20000
 while(!predicate()){
   assert(Date.now()<deadline,'Leaderboard test timeout')
   await wait(40)
 }
}
async function join(){
 const ws=new WebSocket('ws://127.0.0.1:8794/live?course=4',{origin})
 const player={ws}
 clients.push(player)
 ws.on('message',raw=>{
   const packet=JSON.parse(raw)
   if(packet.world)player.round=packet
   if(packet.lock)player.final=packet
   if(packet.type==='leaders')player.board=packet
 })
 await once(ws,'open')
 ws.send(crypto.randomUUID()+':'+driver)
 await waitFor(()=>player.round)
 return player
}
try{
 const a=await join(),b=await join()
 assert.notEqual(a.round.id,b.round.id)
 await waitFor(()=>Date.now()-a.round.start<7000&&a.round.start===b.round.start)
 const {road,round}=a.round.world
 const {x,h}=starter()
 let win
 for(let i=1;i<=17;i++){
   const r=ramp(x,h+i*10)
   if(plan(r,road).ok){win=r;break}
 }
 assert(win)
 for(const {ws} of clients)ws.send(JSON.stringify([round,win.x,win.h,win.bend]))
 await waitFor(()=>clients.every(c=>c.final?.round===round))
 assert.equal(a.final.lock.saved,2)
 for(const {ws} of clients)ws.send('leaders')
 await waitFor(()=>clients.every(c=>c.board))
 assert.deepEqual(a.board,b.board)
 assert.equal(a.board.mine.delivered,1)
 assert(!JSON.stringify(a.board).includes(driver))
 console.log('Two independent winning ramps earned one daily leaderboard credit in a shared browser')
}finally{for(const {ws} of clients)ws.close()}
