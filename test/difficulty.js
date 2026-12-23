import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { starter, plan, ramp } from '../public/game.js'

const browser=await chromium.launch()
try {
 const pages=await Promise.all(Array.from({length:3},()=>browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})))
 const [idle,win,miss]=pages
 let road
 const sent=[]
 idle.on('websocket',ws=>ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.world)road=m.world.road}))
 idle.on('websocket',ws=>ws.on('framesent',msg=>sent.push(msg.payload)))
 await Promise.all(pages.map(p=>p.goto('http://127.0.0.1:8794')))
 const ready=p=>p.waitForFunction(()=>document.querySelector('#wbPhase').textContent==='Drawing' && +document.querySelector('#wbTime').textContent>6)
 await Promise.all(pages.map(ready))
 assert(road)
 const {x,h}=starter()
 let steps=1
 while(steps<18&&!plan(ramp(x,h+10*steps),road).ok)steps++
 assert(steps<18)
 await miss.locator('#wbHigher').tap()
 for(let i=0;i<steps;i++)await win.locator('#wbHigher').tap()
 await win.waitForTimeout(650)
 assert.doesNotMatch(await win.locator('#wbTitle').textContent(),/On target|short|overshoot/i)
 await idle.waitForFunction(()=>document.querySelector('#wbPhase').textContent==='Next gap')
 await idle.waitForTimeout(200)
 assert.equal(await idle.locator('#wbTitle').textContent(),'Watching this round')
 assert.match(await win.locator('#wbTitle').textContent(),/Parcel delivered/)
 assert.match(await miss.locator('#wbTitle').textContent(),/m short|Too low|Hit the ledge|Clipped the tower/)
 for(const page of pages)assert.match(await page.locator('#wbSub').textContent(),/1 of 2 delivered/)
 assert.equal(sent.filter(x=>x.startsWith('[')).length,0)
 await Promise.all(pages.map(ready))
 for(const page of pages)assert.match(await page.locator('#wbTitle').textContent(),/Build your ramp/)
 for(const p of [win,miss]){
   await p.locator('#wbRanks').tap()
   await p.waitForSelector('#wbMine .rankRow',{timeout:4000})
   assert.equal(await p.locator('#wbMine span:last-child').textContent(),p===win?'1':'0')
   assert(await p.locator('#wbLeaders .rankRow').count()>0)
 }
 const name=await win.locator('#wbMine span:nth-child(2)').textContent()
 await win.reload()
 await win.waitForFunction(()=>document.querySelector('#wbOnline').textContent.includes('online'))
 await win.locator('#wbRanks').tap()
 await win.waitForSelector('#wbMine .rankRow',{timeout:4000})
 assert.equal(await win.locator('#wbMine span:last-child').textContent(),'1')
 assert.equal(await win.locator('#wbMine span:nth-child(2)').textContent(),name)
 console.log('Daily leaderboard credits only the winner and survives reload')
 console.log('Verified idle spectator, intentional miss, phone button win, shared score and fresh start')
}finally{await browser.close()}
