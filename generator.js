import {plan,ramp,starter} from './public/game.js'

// Only the lobby generates courses. A round is reproducible after an eviction.
function randomFor(round){
  let state=round>>>0
  return (lo,hi)=>{
    state=(state+0x6d2b79f5)>>>0
    let z=state
    z=Math.imul(z^(z>>>15),z|1)
    z^=z+Math.imul(z^(z>>>7),z|61)
    return lo+Math.floor(((z^(z>>>14))>>>0)/4294967296*(hi-lo+1))
  }
}

function candidate(int){
  const right=int(730,987)
  const width=int(60,88)
  const lift=int(-48,68)
  const wind=int(-11,12)
  const mast=right>=792&&int(0,99)<60
    ? {x:int(678,right-86),height:int(54,164)} : null
  return {right,width,lift,wind,mast}
}

// Sample the legal input space, including shallow and steep pen gestures.
// Heights are stratified within the legal range for each individual length.
const probes=[]
for(let col=0;col<16;col++){
  const x=405+col*16
  const max=ramp(x,199).h
  for(let row=0;row<32;row++){
    const h=27+(max-27)*row/31
    for(const bend of [-22,-8,0,19])probes.push(ramp(x,h,bend))
  }
}

export function playtest(road){
  const start=starter()
  let phoneWins=0,adjacent=false,previous=false
  for(let i=0;i<=17;i++){
    const shot=plan(ramp(start.x,start.h+i*10),road)
    if(i<=1&&shot.hit>=road.right-5)return null
    if(shot.ok){
      phoneWins++
      if(previous)adjacent=true
    }
    previous=shot.ok
  }
  // Require a real window on the height controls, not one lucky tap.
  if(!adjacent||phoneWins>6)return null

  let wins=0,blocked=0
  for(const a of probes){
    const shot=plan(a,road)
    if(shot.ok)wins++
    if(shot.blocked)blocked++
  }
  const rate=wins/probes.length
  if(rate<.12||rate>.28)return null
  if(road.mast&&blocked<40)return null
  return {trials:probes.length,wins,phoneWins,blocked}
}

export function generate(round){
  const int=randomFor(round)
  for(let attempt=1;attempt<=16;attempt++){
    const road=candidate(int)
    const report=playtest(road)
    if(report)return {road,report,attempt}
  }
  // A bounded search prevents a bad run of candidates delaying a live round.
  const road={right:875,width:68,lift:0,wind:0,mast:null}
  const report=playtest(road)
  if(!report)throw new Error('Reference crossing failed playtesting')
  return {road,report,attempt:17}
}
