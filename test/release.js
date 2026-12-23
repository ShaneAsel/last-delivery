import { strict as assert } from 'node:assert'
import { chromium, webkit } from 'playwright'
import { readFile } from 'node:fs/promises'

const config=JSON.parse(await readFile(new URL('../wrangler.jsonc',import.meta.url),'utf8'))
const url=process.argv[2]||'https://'+config.routes[0].pattern
import {generate} from '../generator.js'
const sessions=[]
const errors=[]
try{
 for(const [engine,width,height] of [[webkit,390,844],[chromium,1440,900]]){
  const browser=await engine.launch()
  const page=await browser.newPage({viewport:{width,height},hasTouch:engine===webkit,isMobile:engine===webkit})
  const session={browser,page,seen:[]}
  sessions.push(session)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const data=JSON.parse(payload)
    session.seen.push(data)
  }))
  const res=await page.goto(url,{timeout:20000})
  assert.equal(res.status(),200)
  await page.waitForFunction(()=>/online/.test(document.querySelector('#wbOnline').textContent),null,{timeout:12000})
  assert(await page.locator('#wbPlay').isVisible())
  assert.equal(await page.locator('#wbHelp').count(),1)
  console.log(engine.name(),url,await page.title(),res.status())
 }
 for(const {page} of sessions)await page.waitForFunction(()=>parseInt(document.querySelector('#wbOnline').textContent)>=2)
 await sessions[0].page.waitForTimeout(16400)
 const [a,b]=sessions
 const shared=a.seen.find(m=>m.type==='round'&&b.seen.some(n=>n.type==='round'&&n.start===m.start))
 assert(shared,'both clients received the same round')
 assert.deepEqual(shared.world.road,b.seen.find(n=>n.type==='round'&&n.start===shared.start).world.road)
 assert.deepEqual(shared.world.road,generate(shared.world.round).road)
 for(const session of sessions){
  const initial=session.seen.find(m=>m.type==='hello')
  assert.deepEqual(initial.world.road,generate(initial.world.round).road)
  assert.notDeepEqual(shared.world.road, initial.world.road)
 }
 console.log('Both browsers received crossing',shared.world.round,shared.world.road)
 assert.notEqual(a.seen[0].id,b.seen[0].id)
 assert.deepEqual(errors,[])
 console.log('Shared start and distinct players confirmed. No drawings or score changes submitted.')
}finally{for(const {browser} of sessions)await browser.close()}
