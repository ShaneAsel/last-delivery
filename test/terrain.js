import { chromium } from 'playwright'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { generate } from '../generator.js'

// Exercise steep decks and tower collisions without changing a lobby's score.
const browser=await chromium.launch()
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 let local
 await page.routeWebSocket('**/live?course=1',ws=>{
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
 assert.deepEqual(errors,[])
 console.log('Steep tower fixtures rendered in portrait, landscape and desktop')
}finally{await browser.close()}
