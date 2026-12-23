import { DurableObject } from 'cloudflare:workers'
import { DRAW, ROUND, LEFT, score, valid } from './public/game.js'

import { generate } from './generator.js'

export default {
  fetch(request,env) {
    const url = new URL(request.url)
    if(url.pathname!=='/live')return new Response('Not found',{status:404})
    if(url.searchParams.get('course')!=='2')return new Response('Reload Last Delivery',{status:426})
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('WebSocket required',{status:426})
    if(request.headers.get('Origin')!==url.origin)return new Response('Origin mismatch',{status:403})
    return env.LOBBY.getByName('world').fetch(request)
  }
}

const initial = {round:1,total:0,meters:0,record:0,archive:[]}
export class Lobby extends DurableObject {
  constructor(ctx,env){
    super(ctx,env)
    this.clients = new Map()
    this.drawings = new Map()
    this.dirty = new Map()
    this.people = new Map()
    this.events = []
    this.seq = 0;this.pulse=0
    this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS world (id INTEGER PRIMARY KEY, data TEXT)')
    this.world = JSON.parse(this.sql.exec('SELECT data FROM world WHERE id=1').toArray()[0]?.data ?? 'null') ?? initial
    // Upgrade existing records in place without resetting the lobby's scores.
    if(!this.world.road||'wind' in this.world.road)this.world={...this.world,road:generate(this.world.round).road}
    this.start=0
  }
  fetch(request) {
    const {0:client,1:ws}=new WebSocketPair()
    ws.accept()
    const now=Date.now()
    if(!this.start)this.start=now
    this.advance(now)
    const player={id:0,last:0,burst:0,joined:now}
    ws.addEventListener('message',e=>this.message(ws,player,e.data))
    ws.addEventListener('close',()=>this.leave(ws))
    ws.addEventListener('error',()=>this.leave(ws))
    this.clients.set(ws,player)
    if(!this.timer)this.timer=setInterval(()=>this.tick(),200)
    return new Response(null,{status:101,webSocket:client})
  }
  message(ws,p,data){
    const now=Date.now()
    if(typeof data!=='string'||data.length>96)return ws.close(1008,'Invalid input')
    if(!p.id){
      if(!/^[a-f0-9-]{36}$/.test(data))return ws.close(1008,'Invalid session')
      const old=this.people.get(data)
      p.id=old?.id || ++this.seq
      p.key=data
      if(old&&old!==p && old.socket)old.socket.close(1000,'Reconnected')
      p.socket=ws
      this.people.set(data,p)
      this.events.push([p.id,'joined'])
      this.advance(now)
      this.snapshot(ws,p)
      return
    }
    if(this.people.get(p.key)!==p)return
    if(now-p.last<180){
      if(++p.burst>8)ws.close(1008,'Slow down')
      return
    }
    p.burst=0;p.last=now
    if(data==='sync')return this.snapshot(ws,p)
    if(this.lock||now-this.start>=DRAW)return
    let move
    try{move=JSON.parse(data)}catch{return}
    if(!valid(move)||move[0]!==this.world.round)return
    const row=[p.id,...move.slice(1)]
    if(!this.drawings.has(p.id))this.events.push([p.id,'drawing'])
    this.drawings.set(p.id,row)
    this.dirty.set(p.id,row)
  }
  leave(ws){
    const p=this.clients.get(ws)
    if(!p)return
    this.clients.delete(ws)
    p.socket=null
    if(p.id)this.events.push([p.id,'left'])
    if(!this.clients.size&&!this.drawings.size)this.sleep()
  }
  sleep(){
    clearInterval(this.timer);this.timer=null
    if(this.lock)this.world=this.next
    this.start=0;this.lock=null
    this.people.clear();this.events=[];this.dirty.clear()
  }
  snapshot(ws,p){
    ws.send(JSON.stringify({type:'hello',id:p.id,world:this.world,start:this.start,now:Date.now(),
      count:this.clients.size,rows:Array.from(this.drawings.values()),lock:this.lock}))
  }
  send(packet){
    const data=JSON.stringify({...packet,now:Date.now(),count:this.clients.size})
    for(const [ws,p] of this.clients){
      if(!p.id)continue
      try{ws.send(data)}catch{this.leave(ws)}
    }
  }
  advance(now){
    if(!this.lock&&now-this.start>=DRAW){
      const rows=Array.from(this.drawings.values())
      const {saved,feature,bonus}=score(rows,this.world.road)
      const meters=saved?this.world.meters+(this.world.road.right-LEFT):(rows.length?0:this.world.meters)
      this.lock={saved,feature,bonus,meters,record:Math.max(meters,this.world.record),total:this.world.total+saved}
      const archive=feature?[this.drawings.get(feature),...this.world.archive].slice(0,4):this.world.archive
      // Prepare the next playtested course during the jump, before drawing opens.
      const round=this.world.round+1
      const {road}=generate(round)
      this.next={round,road,meters,record:this.lock.record,total:this.lock.total,archive}
      this.sql.exec('INSERT OR REPLACE INTO world (id,data) VALUES(1,?)',JSON.stringify(this.next))
      this.send({type:'lock',rows,lock:this.lock,round:this.world.round})
      this.dirty.clear()
    }
    if(now-this.start<ROUND)return
    this.world=this.next;this.start=now;this.lock=null
    this.drawings.clear()
    for(const [key,p] of this.people)if(!p.socket)this.people.delete(key)
    if(!this.clients.size)return this.sleep()
    this.send({type:'round',start:now,world:this.world})
  }
  tick(){
    const now=Date.now()
    this.advance(now)
    if(!this.timer)return
    for(const [ws,p] of this.clients){
      if(!p.id && now-p.joined>5000)ws.close(1008,'Missing session')
    }
    if(this.dirty.size||this.events.length||now-this.pulse>=3000){
      this.send({type:'update',round:this.world.round,rows:Array.from(this.dirty.values()),events:this.events.slice(-4)})
      this.events=[];this.dirty.clear();this.pulse=now
    }
  }
}
