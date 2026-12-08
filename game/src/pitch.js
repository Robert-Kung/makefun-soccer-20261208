// Risograph poster pitch: halftone sky and paper margins, flat peacock-teal mowing bands
// (no dots inside the turf — calm to watch), paper-white markings, an ink border pulled with
import{VIEW,PITCH,BOARDS,GOAL_Y0,GOAL_Y1,FONT,INK,PAPER,RED,INDIGO,YEL,TEAL,TEAL2,MIS}from"./config.js"
import{project as P,MARGIN}from"./camera.js"
import{Rng}from"./random.js"
const{L:L,W:W,goalH:GH,goalD:GD}=PITCH
const TAU=Math.PI*2
const X0=-MARGIN,XW=VIEW.W+2*MARGIN
const hj=v=>{const s=Math.sin(v)*43758.5453
return s-Math.floor(s)-.5}
export function poly(g,pts){g.beginPath()
pts.forEach(((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y)))
g.closePath()}const ground=(g,pts)=>poly(g,pts.map((([x,y,z])=>P(x,y,z||0))))
export function wob(g,a,b,amp=.6){const s=P(a[0],a[1],a[2]||0),e=P(b[0],b[1],b[2]||0)
const n=Math.max(2,Math.ceil(Math.hypot(e.x-s.x,e.y-s.y)/16))
g.moveTo(s.x,s.y)
for(let i=1;i<=n;i++){const q=i/n,j=i<n?amp*2:0,x=s.x+(e.x-s.x)*q,y=s.y+(e.y-s.y)*q
g.lineTo(x+hj(x*.37+y)*j,y+hj(y*.53-x)*j)}}
export function plate(g,fn,blend="multiply"){g.save()
g.translate(MIS.x,MIS.y)
g.globalCompositeOperation=blend
fn()
g.restore()}
function halftone(g,x0,y0,x1,y1,step,col,rf){g.fillStyle=col
g.beginPath()
for(let y=y0,row=0;y<y1;y+=step,row++){for(let x=x0+row%2*step*.5;x<x1;x+=step){const r=Math.min(step*.48,rf(x,y))
if(r>.35){g.moveTo(x+r,y)
g.arc(x,y,r,0,TAU)}}}g.fill()}
export function drawStands(g){g.fillStyle=PAPER
g.fillRect(X0,0,XW,VIEW.H)
plate(g,(()=>halftone(g,X0,4,X0+XW,64,8,INDIGO,((x,y)=>3.4-y/19))))
plate(g,(()=>{g.fillStyle=YEL
ground(g,[[-30,-6.8,3.4],[L+30,-6.8,3.4],[L+30,-6.8,4.5],[-30,-6.8,4.5]])
g.fill()}))
for(let i=3;i>=0;i--){const y=-2.6-i,z=.6+i*.72
g.fillStyle=i%2?"#F2DFA6":PAPER
ground(g,[[-30,y,z],[L+30,y,z],[L+30,y-1,z+.72],[-30,y-1,z+.72]])
g.fill()
g.strokeStyle=INK
g.lineWidth=1.4
g.beginPath()
wob(g,[-30,y,z],[L+30,y,z],.5)
g.stroke()}}
export function drawSun(g){const cx=878,cy=72,r=60
plate(g,(()=>{g.fillStyle=YEL
g.beginPath()
g.arc(cx,cy,r,0,TAU)
g.fill()}))
g.strokeStyle=INK
g.lineWidth=3
g.beginPath()
g.arc(cx,cy,r,Math.PI*.95,Math.PI*2.05)
g.stroke()
g.lineWidth=1.2
for(let i=1;i<4;i++){g.beginPath()
g.arc(cx,cy,r-i*12,Math.PI*1.1,Math.PI*1.9)
g.stroke()}}
export function drawPitch(g){const sx0=-2.4,sx1=L+2.4,sy0=-1.1,sy1=W+1.4
const slab=[[sx0,sy0],[sx1,sy0],[sx1,sy1],[sx0,sy1]],fl=P(sx0,sy0),fr=P(sx1,sy0)
g.save()
g.beginPath()
g.rect(X0,190,XW,VIEW.H-190)
slab.slice().reverse().forEach((([x,y],i)=>{const p=P(x,y)
i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y)}))
g.clip("evenodd")
plate(g,(()=>halftone(g,X0,194,X0+XW,VIEW.H,7,"#0F5F52",((x,y)=>Math.max(3.4-Math.hypot(x-10,y-VIEW.H)/70,3.4-Math.hypot(x-1270,y-VIEW.H)/70,2.6-Math.hypot(x-fl.x,y-fl.y)/46,2.6-Math.hypot(x-fr.x,y-fr.y)/46)))))
g.restore()
plate(g,(()=>{for(let i=0;i<14;i++){const a=sx0+(sx1-sx0)*i/14,b=sx0+(sx1-sx0)*(i+1)/14+.03
g.fillStyle=i%2?TEAL2:TEAL
ground(g,[[a,sy0],[b,sy0],[b,sy1],[a,sy1]])
g.fill()}}),"source-over")
for(const side of[0,1]){const gx=side?L:0,o=side?1:-1
g.fillStyle="rgba(15,95,82,0.5)"
ground(g,[[gx,GOAL_Y0],[gx+o*GD,GOAL_Y0],[gx+o*(GD+1.4),GOAL_Y1+1.2],[gx+o*1.2,GOAL_Y1+1.4]])
g.fill()

;// Post and crossbar shadows cast down-right by the poster sun: the frame stands off the turf.
g.fillStyle="rgba(15,60,52,0.55)"
for(const y of[GOAL_Y0,GOAL_Y1]){ground(g,[[gx-.1,y],[gx+.1,y],[gx+1.5,y+1.25],[gx+1.3,y+1.25]])
g.fill()}ground(g,[[gx+1.3,GOAL_Y0+1.25],[gx+1.5,GOAL_Y0+1.25],[gx+1.5,GOAL_Y1+1.25],[gx+1.3,GOAL_Y1+1.25]])
g.fill()}g.strokeStyle=INK
g.lineWidth=3.4
g.lineJoin="round"
g.beginPath()
slab.forEach(((a,i)=>wob(g,a,slab[(i+1)%4],.9)))
g.stroke()
g.strokeStyle=PAPER
g.lineWidth=2.8
g.lineCap="round"
g.beginPath()
const box=(x0,y0,x1,y1,closed)=>{wob(g,[x0,y0],[x1,y0])
wob(g,[x1,y0],[x1,y1])
wob(g,[x1,y1],[x0,y1])
if(closed)wob(g,[x0,y1],[x0,y0])}
box(0,0,L,W,true)
wob(g,[L/2,0],[L/2,W])
for(const side of[0,1]){const gx=side?L:0,o=side?-1:1
for(const[d,w]of[[PITCH.boxD,PITCH.boxW],[PITCH.areaD,PITCH.areaW]])box(gx,W/2-w/2,gx+o*d,W/2+w/2)}g.stroke()
const arc=(cx,cy,r,a0,a1)=>{g.beginPath()
for(let i=0;i<=56;i++){const a=a0+(a1-a0)*i/56,s=P(cx+Math.cos(a)*r,cy+Math.sin(a)*r),j=hj(i*7.1+cx)*.8
i?g.lineTo(s.x+j,s.y+j):g.moveTo(s.x,s.y)}g.stroke()}
arc(L/2,W/2,PITCH.circleR,0,TAU)
const ang=Math.acos((PITCH.boxD-PITCH.spot)/4.6)
arc(PITCH.spot,W/2,4.6,-ang,ang)
arc(L-PITCH.spot,W/2,4.6,Math.PI-ang,Math.PI+ang)
g.fillStyle=PAPER
for(const x of[L/2,PITCH.spot,L-PITCH.spot]){const s=P(x,W/2)
g.beginPath()
g.ellipse(s.x,s.y,3.4,2.4,0,0,TAU)
g.fill()}plate(g,(()=>{g.fillStyle="rgba(230,57,40,0.22)"
g.beginPath()
for(let i=0;i<=48;i++){const a=i/48*TAU,s=P(L/2+Math.cos(a)*2.2,W/2+Math.sin(a)*2.2)
i?g.lineTo(s.x,s.y):g.moveTo(s.x,s.y)}g.fill()}))
g.textAlign="center"
g.textBaseline="middle"
const B0=-33,B1=L+33
for(let x=B0,i=0;x<B1;x+=6,i++){const col=[RED,PAPER,INDIGO,PAPER][i%4],a=P(x+3,-1.7,.55),h=P(x,-1.7,0).y-P(x,-1.7,1.1).y
g.fillStyle=col
ground(g,[[x,-1.7],[x+6,-1.7],[x+6,-1.7,1.1],[x,-1.7,1.1]])
g.fill()
g.fillStyle=col===PAPER?INK:PAPER
g.font=`${Math.round(h*.62)}px ${FONT}`
g.fillText(BOARDS[i%4],a.x,a.y+1)}g.strokeStyle=INK
g.lineWidth=2.2
g.beginPath()
wob(g,[B0,-1.7,1.1],[B1,-1.7,1.1])
wob(g,[B0,-1.7],[B1,-1.7])
for(let x=B0;x<=B1;x+=6)wob(g,[x,-1.7],[x,-1.7,1.1],.3)
g.stroke()
for(const x of[-4.2,L+4.2]){g.fillStyle=PAPER
ground(g,[[x,6],[x,W-6],[x,W-6,1],[x,6,1]])
g.fill()
g.fillStyle=x<0?RED:INDIGO
ground(g,[[x,6,.75],[x,W-6,.75],[x,W-6,1],[x,6,1]])
g.fill()
g.beginPath()
wob(g,[x,6],[x,W-6])
wob(g,[x,W-6],[x,W-6,1])
wob(g,[x,W-6,1],[x,6,1])
wob(g,[x,6,1],[x,6])
g.stroke()}}
export function drawGoal(g,net,part){const gx=net.goal?L:0,o=net.goal?1:-1,bx=gx+o*GD,T=GH*.95
const V=(i,j)=>{const v=net.vertex(i,j)
return P(v.x,v.y,v.z)}

;// Side panel at y: depth slats and height rows; the roof gets cross slats.
const side=y=>{for(let q=1;q<4;q++){const x=gx+o*GD*q/4
wob(g,[x,y],[x,y,GH-(GH-T)*q/4],.15)}for(let j=1;j<net.rows;j++){const v=net.vertex(0,j)
wob(g,[gx,y,v.z],[bx,y,v.z*T/GH],.15)}}
g.lineCap="round"
g.lineJoin="round"
if(part==="back"){plate(g,(()=>{g.fillStyle="rgba(26,43,109,0.16)"
ground(g,[[bx,GOAL_Y0],[bx,GOAL_Y1],[bx,GOAL_Y1,T],[bx,GOAL_Y0,T]])
g.fill()
g.fillStyle="rgba(26,43,109,0.1)"
ground(g,[[gx,GOAL_Y0,GH],[gx,GOAL_Y1,GH],[bx,GOAL_Y1,T],[bx,GOAL_Y0,T]])
g.fill()
ground(g,[[gx,GOAL_Y0],[bx,GOAL_Y0],[bx,GOAL_Y0,T],[gx,GOAL_Y0,GH]])
g.fill()

;// Second drum: an indigo diagonal lattice under the ink mesh (the double-layer riso net).
g.strokeStyle="rgba(26,43,109,0.55)"
g.lineWidth=1.2
g.beginPath()
for(let j=0;j<net.rows-1;j++)for(let i=0;i<net.cols-1;i++){const a=V(i,j),b=V(i+1,j+1),c=V(i+1,j),d=V(i,j+1)
g.moveTo(a.x,a.y)
g.lineTo(b.x,b.y)
g.moveTo(c.x,c.y)
g.lineTo(d.x,d.y)}g.stroke()}))
g.strokeStyle="rgba(20,24,31,0.7)"
g.lineWidth=1
g.beginPath()
for(let j=0;j<net.rows;j++)for(let i=0;i<net.cols;i++){const v=V(i,j)
i?g.lineTo(v.x,v.y):g.moveTo(v.x,v.y)}for(let i=0;i<net.cols;i++)for(let j=0;j<net.rows;j++){const v=V(i,j)
j?g.lineTo(v.x,v.y):g.moveTo(v.x,v.y)}for(let i=0;i<net.cols;i++){const v=net.vertex(i,net.rows-1)
wob(g,[gx,v.y,GH],[v.x,v.y,v.z],.2)}for(let q=1;q<3;q++)wob(g,[gx+o*GD*q/3,GOAL_Y0,GH-(GH-T)*q/3],[gx+o*GD*q/3,GOAL_Y1,GH-(GH-T)*q/3],.2)
side(GOAL_Y0)
g.stroke()
for(let j=1;j<net.rows-1;j++){for(let i=1;i<net.cols-1;i++){const d=net.disp[j*net.cols+i]
if(d<.1)continue
const v=V(i,j),a=V(i+1,j),b=V(i,j+1),cell=()=>{g.beginPath()
g.moveTo(a.x,a.y)
g.lineTo(v.x,v.y)
g.lineTo(b.x,b.y)
g.stroke()}
if(net.flash>.05)plate(g,(()=>{g.strokeStyle=RED
g.lineWidth=2+d*2.5
g.globalAlpha=Math.min(1,net.flash*1.4)
cell()}))
g.strokeStyle=INK
g.lineWidth=1+d*2.2
cell()}}
// Ripple rings spreading through the mesh from the point of impact.
if(net.flash>.05)plate(g,(()=>{g.strokeStyle=RED
g.globalAlpha=net.flash
for(let k=1;k<=3;k++){const r=(1.15-net.flash)*1.5*k
g.lineWidth=2.6-k*.5
g.beginPath()
for(let i=0;i<=28;i++){const a=i/28*TAU,y=net.hy+Math.cos(a)*r,z=net.hz+Math.sin(a)*r*.7
const cut=y<GOAL_Y0||y>GOAL_Y1||z<0||z>T,p=P(bx+o*.3,y,z)
cut||!i?g.moveTo(p.x,p.y):g.lineTo(p.x,p.y)}g.stroke()}}))
return}g.strokeStyle="rgba(20,24,31,0.7)"
g.lineWidth=1
g.beginPath()
side(GOAL_Y1)
g.stroke()
plate(g,(()=>{g.fillStyle="rgba(26,43,109,0.08)"
ground(g,[[gx,GOAL_Y1],[bx,GOAL_Y1],[bx,GOAL_Y1,T],[gx,GOAL_Y1,GH]])
g.fill()}))
g.strokeStyle=INK
g.lineWidth=2.2
g.beginPath()
for(const y of[GOAL_Y0,GOAL_Y1]){wob(g,[bx,y],[bx,y,T],.3)
wob(g,[gx,y,GH],[bx,y,T],.3)
wob(g,[gx,y],[bx,y],.3)}wob(g,[bx,GOAL_Y0,T],[bx,GOAL_Y1,T],.3)
g.stroke()

;// Frame: an indigo extrusion behind a fat ink contour with paper posts — round tubes in depth.
const frame=dx=>{g.beginPath()
wob(g,[gx+dx,GOAL_Y1],[gx+dx,GOAL_Y1,GH],.4)
wob(g,[gx+dx,GOAL_Y1,GH],[gx+dx,GOAL_Y0,GH],.4)
wob(g,[gx+dx,GOAL_Y0,GH],[gx+dx,GOAL_Y0],.4)
g.stroke()}
g.lineCap="square"
g.lineJoin="miter"
g.strokeStyle=INDIGO
g.lineWidth=8
frame(o*.16)
g.strokeStyle=INK
g.lineWidth=8
frame(0)
g.strokeStyle=PAPER
g.lineWidth=3.6
frame(0)
g.strokeStyle="#FFFFFF"
g.lineWidth=1.2
frame(-o*.03)}
export function drawCornerFlags(g,t){for(const[x,y]of[[0,0],[L,0],[0,W],[L,W]]){const b=P(x,y),p=P(x,y,1.5),s=x<1?1:-1
g.strokeStyle=INK
g.lineWidth=2.2
g.beginPath()
g.moveTo(b.x,b.y)
g.lineTo(p.x,p.y)
g.stroke()
g.fillStyle=x<1?RED:INDIGO
g.beginPath()
g.moveTo(p.x,p.y)
g.lineTo(p.x+.8*p.k*s,p.y+4+Math.sin(t*6+x)*2)
g.lineTo(p.x,p.y+.5*p.k)
g.closePath()
g.fill()
g.lineWidth=1.5
g.stroke()}}let grain=null
export function drawGrain(g){if(!grain){const c=document.createElement("canvas"),x=c.getContext("2d"),rng=new Rng(4242),n=256
c.width=c.height=n
const img=x.createImageData(n,n),d=img.data
for(let i=0;i<d.length;i+=4){const v=rng.next()
if(v<.5){d[i]=70
d[i+1]=52
d[i+2]=30
d[i+3]=v*34}else{d[i]=255
d[i+1]=250
d[i+2]=238
d[i+3]=(v-.5)*50}}x.putImageData(img,0,0)
x.strokeStyle="rgba(90,70,40,0.12)"
x.lineWidth=.6
for(let i=0;i<70;i++){const px=rng.next()*n,py=rng.next()*n,a=rng.next()*TAU,l=3+rng.next()*9
x.beginPath()
x.moveTo(px,py)
x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l)
x.stroke()}grain=g.createPattern(c,"repeat")}g.save()
g.globalCompositeOperation="multiply"
g.fillStyle=grain
g.fillRect(0,0,VIEW.W,VIEW.H)
g.restore()}
