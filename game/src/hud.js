// Poster HUD: scoreboard with the cup-round stamp and live formation, clock tag with momentum ticks,
// GOAL! / set-piece banners, the 5-dot penalty board, player card, possession plate, tactics + shape
// deck with minimap, the full-time poster card and the 8-club THE RISO CUP bracket.
import{TEAMS,ROLE_LABEL,PITCH,TEAL,TEAL2,INK,WHITE}from"./config.js"
import{FORMS}from"./tactics.js"
import{RND}from"./tournament.js"
import{SIDES}from"./shootout.js"
const surname=p=>p.name.split(" ").slice(1).join(" ")
const short=p=>`${p.name[0]}. ${surname(p).toUpperCase()}`
const el=(tag,cls,text)=>{const e=document.createElement(tag)
if(cls)e.className=cls
if(text!==undefined)e.textContent=text
return e}
const ticks=(box,n)=>{box.replaceChildren(...Array.from({length:n},(()=>el("i"))))
return[...box.children]}
const BIG={"CORNER KICK":1,"FREE KICK":1}

;// QF -> SF -> FINAL -> CHAMPION columns; the human club's ties are inked, pens shown as "1-1 (4-3 P)".
export function bracket(box,cup){const v=cup.view(),champ=cup.champion>=0?v[2][0].w:null
const cols=v.map(((ties,r)=>{const col=el("div","col")
col.append(el("small","",RND[r]))
for(const t of ties){const tie=el("div",`tie${t.me?" me":""}`)
for(const[c,g]of[[t.a,t.g&&t.g[0]],[t.b,t.g&&t.g[1]]]){const row=el("p",t.w===c?"w":t.w?"l":"")
const sw=el("i")
sw.style.background=c.primary
row.append(sw,el("span","",c.name),el("b","",g??"–"))
tie.append(row)}if(t.g)tie.append(el("em",t.note.includes("P")?"pk":"",t.note))
col.append(tie)}if(!ties.length)col.append(el("div","tie tbd","TBD"))
return col}))
const last=el("div","col champ")
last.append(el("small","","CHAMPION"),el("div","cup",champ?`★ ${champ.name} ★`:"?"))
box.replaceChildren(...cols,last)}
export class Hud{constructor(on){this.el=Object.fromEntries([...document.querySelectorAll("[id]")].map((e=>[e.id.replace(/-(\w)/g,((_,c)=>c.toUpperCase())),e])))
this.cards=[...document.querySelectorAll(".card")]
this.cards.forEach(((c,i)=>c.addEventListener("click",(()=>{on.tactic(i)
c.blur()}))))
this.fms=[...document.querySelectorAll(".fm")]
this.fms.forEach(((c,i)=>c.addEventListener("click",(()=>{on.form(i)
c.blur()}))))
this.momH=ticks(this.el.momHome,10)
this.momA=ticks(this.el.momAway,10)
this.radar=this.el.radar.getContext("2d")
this.h1=this.el.goalBanner.querySelector("h1")
this.toastT=0
this.bannerT=0
this.last={}
this.cup=null
this.el.playAgain.addEventListener("click",(()=>on.restart()))
this.el.goCup.addEventListener("click",(()=>on.begin("cup")))
this.el.goQuick.addEventListener("click",(()=>on.begin("quick")))}set(key,value){if(this.last[key]===value)return
this.last[key]=value
this.el[key].textContent=value}toast(text,tone=""){this.el.toast.textContent=text
this.el.toast.className=`toast show ${tone}`
this.toastT=1.6}banner(title,line,cls,t=3.4){this.h1.textContent=title
this.el.bannerLine.textContent=line
this.el.goalBanner.className=`goal-banner show ${cls}`
this.bannerT=t}
// New fixture: opponent kit into the CSS inks, names, cup-round stamp.
fixture(match,cup){const o=TEAMS[1],st=document.getElementById("stage").style
this.cup=cup
st.setProperty("--opp",o.primary)
st.setProperty("--oi",o.ink||INK)
this.set("awayName",o.name)
this.set("awaySub",cup?`${RND[cup.round]} · ${o.id}`:`AWAY · ${o.id}`)
this.set("possName",o.short)
this.set("pensAway",o.id)
this.set("ftAway",o.name)
this.set("stamp",cup?`RISO CUP · ${RND[cup.round]}`:"QUICK MATCH")}menu(show,cup){this.el.menu.hidden=!show
if(show)bracket(this.el.mnBracket,cup)}onEvent(ev,match){const side=ev.team===0?"akn":"air",who=p=>`#${p.num} ${short(p)}`
switch(ev.type){case"goal":this.showGoal(ev)
break
case"out":if(!BIG[ev.kind]){this.toast(ev.kind,side)
break}this.banner(ev.kind,ev.by?`FOUL · ${who(ev.by)}${ev.card?" · YELLOW CARD":""} · WALL UP`:`${TEAMS[ev.team].short} · CORNER ${ev.n} · BOX RUNS`,`sp ${side}`,2)
break
case"tackle":if(ev.pinch)this.toast("PINCH WIN — BALL STOLEN",side)
break
case"tactic":this.toast(`${ev.tactic.label} ${FORMS[match.teams[0].form].key}`,"akn")
break
case"form":this.toast(`SHAPE ${ev.form.key} · ${ev.form.label}`,"akn")
break
case"clutch":this.toast("CLUTCH TIME · 85'","akn")
break
case"whistle":if(ev.kind==="half")this.toast(`HALF TIME · ${match.score[0]} | ${match.score[1]}`)
break
case"shootout":this.banner("PENALTIES",`${match.score[0]}–${match.score[1]} AFTER 90' · ${TEAMS[ev.first].short} KICK FIRST`,"sp",2.4)
break
case"pen":{const[a,b]=ev.score,res=ev.done?`${TEAMS[ev.winner].short} WIN ${Math.max(a,b)}–${Math.min(a,b)} ON PENS`:`KICK ${ev.n} · ${TEAMS[0].id} ${a}–${b} ${TEAMS[1].id}`
this.banner(ev.scored?"GOAL!":ev.saved?"SAVED!":"MISSED!",`${who(ev.k)} · ${res}`,ev.scored?side:"sp",ev.done?4:1.3)
break}case"fulltime":this.showFulltime(ev.summary)
break
default:break}}showGoal(ev){const who=ev.scorer?`#${ev.scorer.num} ${short(ev.scorer)}`:"OWN GOAL"
const tags=[ev.sweet&&"SWEET SPOT",ev.chain>=3&&`${ev.chain}-PASS CHAIN`].filter(Boolean).join(" · ")
this.banner("GOAL!",`${who} ${ev.minute}' · ${TEAMS[0].short} ${ev.score[0]}–${ev.score[1]} ${TEAMS[1].short}${tags?` · ${tags}`:""}`,ev.team===0?"akn":"air")}hideOverlays(){this.el.goalBanner.className="goal-banner"
this.el.fulltime.hidden=true
this.el.toast.className="toast"
this.bannerT=0
this.toastT=0}update(match,dt){const e=this.el,f=match.flow,so=match.so
this.set("scoreHome",String(match.score[0]))
this.set("scoreAway",String(match.score[1]))
this.set("clock",match.clockText())
const clutch=match.clutch&&match.state!=="fulltime"
this.set("half",match.state==="fulltime"?"FULL TIME":match.state==="shootout"?"PENALTIES":match.state==="halftime"?"HALF TIME":clutch?"CLUTCH":match.half===1?"1ST HALF":"2ND HALF")
e.tag.classList.toggle("clutch",clutch)
this.momH.forEach(((t,i)=>t.classList.toggle("on",i<Math.round(f.momentum[0]*10))))
this.momA.forEach(((t,i)=>t.classList.toggle("on",i<Math.round(f.momentum[1]*10))))
const fire=f.fireT[0]>0?0:f.fireT[1]>0?1:-1
this.set("momLabel",fire<0?"MOM":`${TEAMS[fire].id} ON FIRE`)
e.mom.classList.toggle("fire",fire>=0)
if(this.toastT>0&&(this.toastT-=dt)<=0)e.toast.className="toast"
if(this.bannerT>0&&(this.bannerT-=dt)<=0)e.goalBanner.className="goal-banner"

;// The hint plate doubles as the penalty coach: aim / dive keys and the current pick.
const pen=match.state==="shootout"&&so.phase!=="after"&&so.phase!=="flight"
e.kickoffHint.hidden=!(match.state==="kickoff"&&match.waiting||pen)
if(pen)this.set("kickoffHint",so.turn===0?`YOUR KICK · W/A-D/S AIM ${SIDES[so.side+1]}${so.high?" HIGH":""} · ⇧ HIGH · HOLD SPACE, GOLD = TOP BIN`:`YOU KEEP · W / A-D / S DIVE ${SIDES[so.dive+1]}`)
else this.set("kickoffHint","CLICK OR PRESS ANY KEY TO KICK OFF")

;// Penalty board: five dots a side (more in sudden death), solid = scored, × = missed.
e.pens.hidden=!so||match.state==="fulltime"
if(so){const n=Math.max(5,so.kicks[0].length,so.kicks[1].length)
for(const[i,key]of[[0,"pdHome"],[1,"pdAway"]]){const sig=so.kicks[i].join()+n
if(this.last[key]===sig)continue
this.last[key]=sig
e[key].replaceChildren(...Array.from({length:n},((_,k)=>el("i",k<so.kicks[i].length?so.kicks[i][k]?"g":"x":""))))}}const ts=match.teamStats,total=ts[0].possession+ts[1].possession
const pct=total>0?Math.round(ts[0].possession/total*100):50
this.set("possHome",`${pct}%`)
this.set("possAway",`${100-pct}%`)
e.possBar.style.width=`${pct}%`
const c=match.control
if(c){const st=Math.round(c.stamina*100)
this.set("plateNum",String(c.num))
this.set("plateName",short(c))
this.set("plateSta",String(st))
e.plateFill.style.width=`${st}%`
e.plateMeter.classList.toggle("low",st<=32)
this.set("plateStat",`${ROLE_LABEL[c.role].toUpperCase()} · G${c.stats.goals} SH${c.stats.shots} PS${c.stats.passOk}/${c.stats.passes}`)}this.drawRadar(match)
const team=match.teams[0],pressOn=team.pressCall>0
this.cards.forEach(((card,i)=>{card.classList.toggle("on",i===team.tactic||i===1&&pressOn)
card.classList.toggle("call",i===1&&pressOn&&team.tactic!==1)}))
this.fms.forEach(((b,i)=>b.classList.toggle("on",i===team.form)))
this.set("formTop",FORMS[team.form].key)
this.set("pressState",pressOn?"DOUBLE PRESS · ON":`E · PRESS · WINS ${f.pressRec[0]}`)
e.pressState.classList.toggle("on",pressOn)}drawRadar(match){const g=this.radar,w=g.canvas.width,h=g.canvas.height,sx=w/PITCH.L,sy=h/PITCH.W
const box=(x0,d,bw)=>g.strokeRect(x0,(h-bw*sy)/2,d*sx,bw*sy)
for(let i=0;i<8;i++){g.fillStyle=i%2?TEAL2:TEAL
g.fillRect(i*w/8,0,w/8+1,h)}g.strokeStyle=WHITE
g.lineWidth=2.5
g.strokeRect(4,4,w-8,h-8)
g.beginPath()
g.moveTo(w/2,4)
g.lineTo(w/2,h-4)
g.moveTo(w/2+PITCH.circleR*sx,h/2)
g.arc(w/2,h/2,PITCH.circleR*sx,0,Math.PI*2)
g.stroke()
box(4,PITCH.boxD,PITCH.boxW)
box(w-4-PITCH.boxD*sx,PITCH.boxD,PITCH.boxW)
const dot=(x,y,r,col)=>{g.beginPath()
g.arc(x*sx,y*sy,r,0,Math.PI*2)
g.fillStyle=col
g.fill()
g.stroke()}
g.strokeStyle=INK
g.lineWidth=2
for(const p of match.players){if(p.human){g.save()
g.strokeStyle=WHITE
g.lineWidth=3
g.beginPath()
g.arc(p.x*sx,p.y*sy,13,0,Math.PI*2)
g.stroke()
g.restore()}dot(p.x,p.y,8,TEAMS[p.team].primary)}dot(match.ball.x,match.ball.y,6,WHITE)}showFulltime(s){const e=this.el,[h,a]=s.teams,gr=s.grade,cup=this.cup,pk=s.pens?` (${s.pens[0]}-${s.pens[1]} P)`:""
this.hideOverlays()
this.set("ftScore",`${s.score[0]} | ${s.score[1]}`)
const champ=cup&&cup.champion===0,out=cup&&!cup.alive
this.set("ftTitle",champ?`${TEAMS[0].name} — CHAMPIONS OF THE RISO CUP${pk}`:s.winner<0?"HONOURS EVEN":`${s.teams[s.winner].team.name} WIN${cup?` THE ${RND[cup.round]}`:""}${pk}`)
const goalsOf=team=>s.goals.filter((g=>g.team===team)).map((g=>`${g.scorer?surname(g.scorer):"OG"} ${g.minute}'`)).join(" · ")||"—"
this.set("ftHomeGoals",goalsOf(0))
this.set("ftAwayGoals",goalsOf(1))
this.set("ftGrade",gr.grade)
this.set("ftPoints",`${gr.points} PTS`)
e.ftMedals.replaceChildren(...gr.medals.map((m=>{const li=el("li")
li.append(el("b","",m.title),el("small","",m.detail))
return li})))
const rows=[["Possession",h.possessionPct,a.possessionPct,"%"],["Shots",h.shots,a.shots,""],["Pass Acc",h.passPct,a.passPct,"%"],["3-Pass Chains",h.chains,a.chains,""],["Tackles",h.tackles,a.tackles,""]]
e.ftStats.replaceChildren(...rows.map((([label,l,r,unit])=>{const row=el("div","ft-row"),bar=el("div","ft-bar"),sum=l+r||1,bl=el("i","l"),br=el("i","r")
bl.style.width=`${l/sum*100}%`
br.style.width=`${r/sum*100}%`
bar.append(bl,br)
row.append(el("span","",label),el("b","",`${l}${unit}`),bar,el("b","",`${r}${unit}`))
return row})))
const m=s.mvp
if(m){const st=m.stats,q=c=>e.ftMvp.querySelector(c)
q(".mvp-name").textContent=`#${m.num} ${short(m)}`
q(".mvp-line").textContent=m.isGK?`${st.saves} saves`:`${st.goals} G · ${st.assists} A · ${st.tackles} TK`
q(".mvp-rating").textContent=m.rating.toFixed(1)}e.ftCup.hidden=!cup
if(cup){bracket(e.ftBracket,cup)
this.set("cupTitle",champ?"THE RISO CUP · AKANE LIFT THE CUP":out?"THE RISO CUP · KNOCKED OUT":`THE RISO CUP · ON TO THE ${RND[cup.round+1]}`)}e.playAgain.firstChild.nodeValue=cup?champ||out?"NEW CUP ":`NEXT: ${RND[cup.round+1]} `:"PLAY AGAIN "
e.fulltime.hidden=false}}
