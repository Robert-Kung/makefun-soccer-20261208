// Screenshot director: ?shot=cover|goal|tactics|fulltime&seed=N stages a moment of THE RISO CUP in the
// real engine (placed line-ups + scripted inputs), then freezes it. Index: GK LCB RCB LM RM ST.
// Road to the cup: QF AKANE 2-1 AIRO · SF AKANE 1-1 SORA (4-3 P) · FINAL AKANE 3-2 KIIRO CITY
// (23' Tsubaki, 41' Kiyama, 66' Hinata 3-pass chain, 78' Tsubaki sweet spot, 81' Yagi).
import{PITCH,GOAL_Y0,GOAL_Y1,FLOW}from"./config.js"
import{NO_INPUT as IDLE}from"./match.js"
import{award,aimCorner}from"./setpieces.js"
import{startShootout,nextKick}from"./shootout.js"
const input=(over={})=>({...IDLE,...over})
const PI=Math.PI,{L:L,W:W}=PITCH
const GOALS=[[0,5,23],[1,5,41],[0,4,66,3],[0,5,78,0,true],[1,3,81]]
const goalsBefore=min=>GOALS.filter((g=>g[2]<min))
// The bracket up to `round`: scripted other ties (KOB 1-1 VER on pens, KIIRO through) and AKANE's results.

function road(ctx,round){const{cup:cup}=ctx
cup.reset(ctx.seed)
cup.script=[[2,1],[1,1,[3,4]],[3,0],[0,2]]
if(round>0){cup.record([2,1])
cup.advance()}if(round>1){cup.record([1,1],[4,3])
cup.advance()}ctx.fixture(cup.opponent,round)}
function stage(ctx,{minute:minute,sec:sec=12,tactic:tactic=0,form:form=2,akn:akn,air:air}){const{match:match}=ctx,goals=goalsBefore(minute+1)
match.reset(ctx.seed)
match.waiting=false
match.state="play"
match.stateT=10
match.clock=minute*60+sec
match.half=minute>=45?2:1
match.score=[0,1].map((t=>goals.filter((g=>g[0]===t)).length))
match.teams[0].tactic=tactic
match.teams[0].form=form
for(const[team,idx,min,chain=0,sweet=false]of goals){const scorer=match.teams[team].players[idx]
scorer.stats.goals++
match.goalLog.push({team:team,scorer:scorer,assist:null,minute:min,own:false,chain:chain,sweet:sweet})}match.clutch=minute>=85;[akn,air].forEach(((list,team)=>list&&list.forEach((([x,y,face,stamina],idx)=>{const p=match.teams[team].players[idx]
Object.assign(p,{x:x,y:y,vx:0,vy:0,face:face,stamina:stamina})
p.target.x=x
p.target.y=y}))))
const share=minute/90
match.teamStats[0].possession=80*share
match.teamStats[1].possession=66*share
for(const p of match.players){if(p.isGK)continue
const fwd=p.line===3
p.stats.shots=fwd?Math.max(p.stats.goals+2,Math.round(5*share)):Math.round(2*share)
p.stats.passes=Math.round((fwd?11:14)*share)
p.stats.passOk=Math.round((fwd?8:11)*share)
p.stats.tackles=Math.round((fwd?2:4)*share)}return match}
function hold(ctx,p){const{match:match}=ctx
match.ball.reset(p.x+Math.cos(p.face)*.6,p.y+Math.sin(p.face)*.6)
match.giveBall(p,true)
if(p.team===0)match.setControl(p)}
function run(ctx,frames,inp=IDLE,until=null){for(let i=0;i<frames;i++){ctx.step(typeof inp==="function"?inp(i):inp)
if(until&&until())return i}return frames}const calm=(m,over)=>()=>{for(const p of m.teams[1].players)p.kickLock=.05
return input(over)}
const SHOTS={
// FINAL, 74' AKANE 2 | 1 KIIRO, 2-1-2: a lofted through ball in flight after a 3-pass chain, AKANE ON FIRE.
cover(ctx){road(ctx,2)
const m=stage(ctx,{minute:74,akn:[[3.5,18,0,.9],[14.9,12.6,0,.78],[16.6,24.3,0,.74],[28.9,8.1,.2,.62],[25.4,22.5,-.2,.55],[34.1,15.3,0,.47]],air:[[54.8,18,PI,.92],[43.8,14.4,PI,.7],[44.6,22.5,PI,.72],[36.8,10.8,PI,.58],[39.4,30.6,PI,.66],[30.5,17.6,PI,.81]]})
hold(ctx,m.teams[0].players[4])
Object.assign(m.flow,{chain:[2,0],best:[3,1],momentum:[.8,.3]})
const[runner,wide]=[m.teams[0].players[5],m.teams[0].players[3]]
runner.runTarget={x:44,y:12}
runner.runT=5
wide.runTarget={x:40,y:4.5}
wide.runT=5
run(ctx,34,calm(m,{move:{x:1,y:0},sprint:true}))
run(ctx,1,calm(m,{through:true,aim:{x:44,y:12}}))
run(ctx,15,calm(m,{move:{x:1,y:-1}}))
m.flow.chain[0]=3
Object.assign(m.flow,{momentum:[1,.3],fireT:[FLOW.fireTime,0]})
m.emit("chain",{team:0,n:3,x:29,y:22})
ctx.flush(.6)},
// SEMI-FINAL shootout, sudden-death-free 5th kick: Tsubaki's sweet-spot strike into the top bin past
// a full-stretch dive — AKANE win 4-3 on penalties.
goal(ctx){road(ctx,1)
const m=stage(ctx,{minute:89,sec:59})
m.clock=90*60
m.score=[1,1]
m.goalLog.length=0
startShootout(m)
Object.assign(m.so,{kicks:[[true,false,true,true],[true,true,false,true,false]],turn:0})
nextKick(m)
const k=m.so.kicker,gk=m.so.keeper
run(ctx,56)
run(ctx,29,input({move:{x:0,y:-1},sprint:true,shootHeld:true}))
run(ctx,1,input({move:{x:0,y:-1},sprint:true,shootReleased:true}))
run(ctx,40,IDLE,(()=>m.so.phase==="flight"))
gk.dive={ty:W/2-2.5,tz:1.75,t:0,dir:-1,beaten:true}
let dive=null
run(ctx,60,IDLE,(()=>{dive=gk.dive||dive
return m.so.phase==="after"}))
run(ctx,12)
gk.dive=dive&&{...dive,t:.5}
k.kickT=.2},
// FINAL, 63' 1 | 1: AKANE corner from the far flag in PRESS + 2-1-2 — near-post, far-post and spot runs,
// KIIRO marking goal-side, the curling yellow delivery onto the penalty spot.
tactics(ctx){road(ctx,2)
const m=stage(ctx,{minute:63,tactic:1})
m.teamStats[0].corners=4
award(m,"CORNER KICK",0,L-.4,.4)
run(ctx,52)
aimCorner(m,{x:L-7.4,y:W/2})
const runs={[GOAL_Y0-.6]:[L-1.2,GOAL_Y0+.8],[GOAL_Y1+1.6]:[L-3.4,GOAL_Y1+.2]}
for(const p of m.teams[0].players){const to=p.setSpot&&runs[p.setSpot.y]
if(to){p.runTarget={x:to[0],y:to[1]}
p.runT=9}}run(ctx,6)
ctx.cam.aim("pressZoom",L-8.5,W/2-7.5,1)
ctx.cam.holdT=99},
// FULL TIME in the FINAL, AKANE 3 | 2 KIIRO: grade card beside the completed THE RISO CUP bracket.
fulltime(ctx){road(ctx,2)
const m=stage(ctx,{minute:89,akn:[[4.4,18,0,.7],[19.3,12.6,0,.42],[21,23.4,0,.4],[31.5,9.9,-.4,.31],[33.3,24.3,.4,.28],[35.9,17.1,0,.22]],air:[[54.3,18,PI,.8],[42,14.4,PI,.36],[41.1,22.5,PI,.35],[38.5,10.8,PI,.3],[39.4,27,PI,.33],[26.3,18.9,PI,.29]]})
Object.assign(m.teamStats[0],{shots:15,sot:8,passes:61,passOk:50,tackles:11,saves:3,possession:81,corners:4})
Object.assign(m.teamStats[1],{shots:9,sot:5,passes:52,passOk:33,tackles:9,saves:5,possession:69,corners:3})
for(const[team,idx,s]of[[0,0,{saves:3}],[0,4,{assists:2,sot:2}],[0,5,{shots:7,sot:4}],[1,0,{saves:5}]])Object.assign(m.teams[team].players[idx].stats,s)
Object.assign(m.flow,{best:[4,2],pressRec:[6,3],sweet:[1,0],c3:[5,2]})
hold(ctx,m.teams[0].players[5])
run(ctx,20,input({move:{x:1,y:0}}))
m.clock=90*60-.2
run(ctx,72)}}
export function buildShot(name,ctx){(SHOTS[name]||SHOTS.cover)(ctx)}
