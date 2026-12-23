import { chromium } from 'playwright'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { TRAVEL, DRAW, plan, ramp } from '../public/game.js'
import { generate } from '../generator.js'

// Exercise steep decks and tower collisions without changing a lobby's score.
const browser=await chromium.launch()
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 let local
 await page.routeWebSocket('**/live?course=4',ws=>{
   ws.onMessage(()=>{local=ws})
 })
 await page.goto('http://127.0.0.1:8794')
 for(let i=0;!local&&i<50;i++)await page.waitForTimeout(50)
 assert(local)
 const examples=[...Array(1500)].map((_,i)=>({round:i+1,road:generate(i+1).road})).filter(a=>a.road.mast)
 for(const [which,entry] of [['high',examples.find(e=>e.road.lift>=65)],['low',examples.find(e=>e.road.lift<=-45)]]){
  const world={...entry,total:150,meters:1100,record:3098,archive:[]}
  const now=Date.now()
  local.send(JSON.stringify({type:'hello',id:42,start:now,now,count:1,world,rows:[]}))
  await page.waitForFunction(n=>document.querySelector('#wbGap').textContent.endsWith(n),entry.round)
  for(const [width,height] of [[390,844],[568,320],[1440,900]]){
   await page.setViewportSize({width,height})
   await page.waitForTimeout(220)
   await page.screenshot({path:join(tmpdir(),'ld-'+which+width+'.png')})
  }
 }
 // Replay locked frames using exact boundary cases from the physics tests.
 await page.setViewportSize({width:390,height:844})
 let round=1500
 for(const [name,x,h,mast,title] of [
   ['tower',650,110,{x:678,height:115},'Clipped the tower'],
   ['tail',540,110,{x:728,height:67},'Clipped the tower'],
   ['lip',540,105,null,'Hit the ledge'],
   ['long',540,150,null,'too far'],
   ['tip',540,110,null,'Tipped back'],
   ['land',540,120,null,'Parcel delivered']
 ]){
   const road={right:875,width:68,lift:0,mast}
   const world={round:++round,road,total:0,meters:0,record:0,archive:[]}
   const now=Date.now(),saved=Number(name==='land')
   const lock={saved,total:saved,meters:0,record:0,bonus:false}
   local.send(JSON.stringify({type:'hello',id:42,start:now-13000,now,count:1,world,rows:[[42,x,h,0]],lock}))
   await page.waitForFunction(([n,t])=>document.querySelector('#wbGap').textContent.endsWith(n)
     && document.querySelector('canvas').getContext('2d').getImageData(0,0,1,1).data[3]===255
     && document.querySelector('#wbTitle').textContent.includes(t),[world.round,title],{timeout:3500})
   await page.screenshot({path:join(tmpdir(),'ld-impact-'+name+'.png')})
 }
 console.log('Verified the phone recap for both ends of the truck, the lip, overshoot, tip and landing')
 // Stop the clock on the actual rendered pivot and fall, including a
 // late-joining player who receives an already locked drawing.
 for(const [width,height,h] of [[390,844,110],[1440,900,110],[393,736,79]]){
   const road=h===79?generate(32).road:{right:875,width:68,lift:0,mast:null}
   const shot=plan(ramp(540,h),road)
   const touchdown=DRAW+(shot.stop-180)/TRAVEL
   const frame=await browser.newPage({viewport:{width,height}})
   frame.on('pageerror',err=>errors.push(err.message))
   const clock=Date.now()
   await frame.clock.install({time:clock})
   await frame.clock.pauseAt(clock+1000)
   let connect
   const socket=new Promise(resolve=>{connect=resolve})
   await frame.routeWebSocket('**/live?course=4',ws=>ws.onMessage(()=>connect(ws)))
   await frame.goto('http://127.0.0.1:8794')
   const replay=await socket
   const world={round:++round,road,total:0,meters:0,record:0,archive:[]}
   const now=Date.now(),lock={saved:0,total:0,meters:0,record:0,bonus:false}
   replay.send(JSON.stringify({type:'hello',id:42,start:now-touchdown,now,count:1,world,rows:[[42,540,h,0]],lock}))
   await frame.waitForFunction(n=>document.querySelector('#wbGap').textContent.endsWith(n),world.round,{polling:25,timeout:3000})
   for(const [name,ms] of [['pivot',390],['fall',515]]){
     await frame.clock.runFor(ms)
     assert.equal(await frame.locator('#wbPhase').textContent(),'Jumping')
     await frame.screenshot({path:join(tmpdir(),'ld-'+name+width+'.png')})
   }
 }
 assert.deepEqual(errors,[])
 console.log('Steep tower fixtures rendered in portrait, landscape and desktop')
}finally{await browser.close()}
