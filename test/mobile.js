import { chromium, webkit } from 'playwright'
import { strict as assert } from 'node:assert'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const live=process.argv[2]
const origin=live || 'http://127.0.0.1:8794'
const sizes=[[390,844],[320,568],[375,667],[430,932],[412,720],[360,640],[768,1024],[1024,768],[844,390],[667,375],[568,320],[915,412]]
const ready=p=>p.waitForFunction(()=>document.querySelector('#wbPhase').textContent==='Drawing' && +document.querySelector('#wbTime').textContent>5,null,{timeout:25000})
for(const engine of [webkit,chromium]){
 const browser=await engine.launch()
 try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(origin)
  await page.waitForFunction(()=>/online/.test(document.querySelector('#wbOnline').textContent),null,{timeout:13000})
  await ready(page)
  if(!live){
   // Exercise relative touch input below the road across the two engines.
   await page.evaluate(()=>{
     const canvas=document.querySelector('canvas')
     const capture=canvas.setPointerCapture
     canvas.setPointerCapture=()=>{}
     for(const [type,y] of [['pointerdown',535],['pointermove',515],['pointermove',555],['pointercancel',555]]){
       canvas.dispatchEvent(new PointerEvent(type,{pointerType:'touch',pointerId:9,isPrimary:true,clientX:200,clientY:y}))
     }
     canvas.setPointerCapture=capture
   })
   await page.waitForFunction(()=>/Aim for the middle/.test(document.querySelector('#wbSub').textContent))
   await page.touchscreen.tap(166,366)
   await page.locator('#wbLower').tap()
   await page.locator('#wbHigher').tap()
  }
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(180)
    const issues=await page.evaluate(()=>{
      const error=[],box=s=>document.querySelector(s).getBoundingClientRect()
      const collide=(a,b)=>a.width&&b.width&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
      for(const el of document.querySelectorAll('.keys button,#wbRanks,.top,.hint,.phase,.feed,.record,.brand,.online,.right,.actions')){
        const r=el.getBoundingClientRect()
        if(!r.width)continue
        if(r.x<-.5||r.y<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5)error.push([el.className||el.id,'overflow',r.toJSON()])
        if(el.tagName==='BUTTON'&&(r.width<44||r.height<44))error.push([el.id,'target',r.toJSON()])
      }
      for(const [a,b] of [['#wbRanks','.phase'],['.brand','.phase'],['.phase','.right'],['.brand','.right'],['.online','.right'],['.hint','.keys'],['.feed','.hint'],['.feed','.keys']]){
       if(collide(box(a),box(b)))error.push([a,b,'overlap'])
      }
      if(document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight)error.push('document scroll')
      return error
    })
    if(issues.length)errors.push([width,height,issues])
    if([320,390,844,568,768].includes(width))await page.screenshot({path:join(tmpdir(),'delivery-'+engine.name()+'-'+width+'.png'),scale:'css'})
    if([320,844,568].includes(width)){
     await page.locator('#wbRanks').tap()
     await page.waitForSelector('#wbMine .rankRow',{timeout:4000})
     assert(await page.locator('#standings').isVisible())
     assert(await page.locator('#standings').evaluate(el=>el.scrollWidth<=el.clientWidth))
     assert(await page.evaluate(()=>{
       const box=s=>document.querySelector(s).getBoundingClientRect()
       return box('#wbLeaders').bottom<=box('#wbMine').top+1&&box('#wbMine').bottom<=box('#standings button').top+1
          && box('#standings button').bottom<=innerHeight&&box('#wbLeaders').height>20
     }))
     await page.screenshot({path:join(tmpdir(),'daily-'+engine.name()+'-'+width+'.png'),scale:'css'})
     await page.locator('#standings button').tap()
     assert(!await page.locator('#standings').isVisible())
     await page.locator('#wbHelp').tap()
     assert(await page.locator('#instructions').isVisible())
     await page.locator('#instructions button').tap()
     assert(!await page.locator('#instructions').isVisible())
    }
  }
  console.log(engine.name(),sizes.length,'mobile and tablet viewports',JSON.stringify(errors))
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
