// Fixed drafting units, independent of screen size. Positive y is up.
export const LEFT = 300, DRAW = 10000, FLIGHT = 2800, ROUND = 15000
export const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v))
const digits = ['axle','bolt','crane','dune','echo','fern','gear','haze','iris','juno','kite','lane','maple','north','orbit','pixel','quill','rook','sol','tilde','ursa','vale','watt','yarn','zed']
export const alias = id => digits[id % digits.length] + Math.floor(id / digits.length)
export function ramp(x,h,bend=0) {
  x=clamp(405,650,Math.round(x))
  return {x,h:clamp(27,Math.min(199, Math.floor((x-LEFT)*.81)),Math.round(h)),bend:clamp(-25,25,Math.round(bend))}
}
// Every crossing starts with an unsubmitted ramp well short of the flags.
export function starter(){ return ramp(540,28) }
export function valid(entry) {
  if (!Array.isArray(entry)||entry.length!==4||!entry.every(Number.isSafeInteger)) return false
  const [,x,h,b]=entry,a=ramp(x,h,b)
  return x===a.x && h===a.h && b===a.bend
}
// Model predictive driver. Choose a feasible approach speed. Once launched,
// gravity and wind alone determine touchdown. A bad ramp can still miss.
export function plan(a,road) {
  const {x,h,bend}=a, length=x-LEFT
  const m=clamp(.05,Math.sqrt(.0122*(305-h)),h*(1.55+bend/80)/length)
  let best=Infinity, hit, gravity, speed, blocked
  for(const v of [98,100,102]){
    const g=.00305*(100/(v+road.wind))**2
    // Use the descending root at the far deck's height. A negative
    // discriminant means the truck never rises high enough to reach it.
    const disc=m*m+4*g*(h-road.lift)
    const landing=disc<0?x+m/(2*g):x+(m+Math.sqrt(disc))/(2*g)
    const dx=road.mast?road.mast.x-x:0
    const strike=!!road.mast && landing>=road.mast.x && h+m*dx-g*dx*dx<=road.mast.height
    const error=Math.abs(landing-road.right-road.width/2)
    const loss=(strike?1000:0)+error+Math.abs(v-100)*1.35+Math.max(0,h+m*m/(4*g)-302)*2
    if(loss<best){best=loss;hit=landing;gravity=g;speed=v;blocked=strike}
  }
  function y(z) {
    if(z<=LEFT)return 0
    if(z>x)return h+m*(z-x)-gravity*(z-x)**2
    const t=(z-LEFT)/length
    return h*t*t*(3-2*t)+m*length*t*t*(t-1)
  }
  return {x,h,hit,speed,y,blocked,ok:!blocked&&hit>=road.right&&hit<=road.right+road.width}
}
export function score(rows,road) {
  let saved=0,feature=null,nearest=Infinity
  for(const row of rows){
    const [id,x,h,bend]=row,run=plan({x,h,bend},road)
    if(!run.ok)continue
    saved++
    const error=Math.abs(run.hit-road.right-road.width/2)
    if(error<nearest){nearest=error;feature=id}
  }
  return {saved,feature,bonus:rows.length>0&&saved*10>=rows.length*7}
}
