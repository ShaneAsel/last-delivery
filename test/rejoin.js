import WebSocket from 'ws'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const origin='http://127.0.0.1:8794'
const url=origin.replace('http','ws')+'/live?course=4'
const sockets=[]
async function join(token){
 const s=new WebSocket(url,{origin})
 sockets.push(s)
 await once(s,'open')
 s.send(token+':'+token)
 const [raw]=await once(s,'message',{signal:AbortSignal.timeout(3000)})
 return [s,JSON.parse(raw)]
}
try{
 const key=crypto.randomUUID()
 const [watcher,watch]=await join(crypto.randomUUID())
 if(watch.now-watch.start>7000)await wait(15250-(watch.now-watch.start))
 const [one,before]=await join(key)
 assert.notEqual(before.id,watch.id)
 const n=before.world.round
 one.send(JSON.stringify([n,505,127,0]))
 await wait(300)
 one.send(JSON.stringify([n,505,500,0]))
 await wait(300)
 one.send(JSON.stringify([n-1,505,95,0]))
 await wait(250)
 one.close()
 await once(one,'close')
 const [two,after]=await join(key)
 assert.equal(after.id,before.id)
 assert.deepEqual(after.rows.filter(row=>row[0]===before.id),[[before.id,505,127,0]])
 assert.equal(after.start,before.start)
 assert.deepEqual(after.world.road,before.world.road)
 console.log('Active crossing rejoined with original identity, clock and ramp. Rejected invalid and stale updates.')
}finally{for(const ws of sockets)ws.close()}
