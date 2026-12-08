// Keyboard + mouse controls, sampled once per fixed simulation step (WASD/arrows, mouse aim,
// Space/LMB shoot, J/RMB pass, K through, Shift sprint, E press, Q switch, 1-4 tactics, F shape, C cup, M, R).
const MOVE_KEYS={KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]}
const BLOCK_DEFAULT=new Set(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Tab"])
const MOUSE_AIM_SECONDS=2.5
export class Input{constructor(target,toWorld){this.down=new Set
this.pressed=new Set
this.released=new Set
this.toWorld=toWorld
this.mouse=null
this.mouseAge=99
this.mouseLeft=false
this.mouseRight=false
this.anyPress=false
this.card=null
window.addEventListener("keydown",(e=>{if(BLOCK_DEFAULT.has(e.code))e.preventDefault()
if(!e.repeat)this.pressed.add(e.code)
this.down.add(e.code)
this.anyPress=true}))
window.addEventListener("keyup",(e=>{this.down.delete(e.code)
this.released.add(e.code)}))
window.addEventListener("blur",(()=>{for(const c of this.down)this.released.add(c)
this.down.clear()
this.mouseLeft=false
this.mouseRight=false}))
target.addEventListener("contextmenu",(e=>e.preventDefault()))
target.addEventListener("pointermove",(e=>{this.mouse=this.localPoint(target,e)
this.mouseAge=0}))
target.addEventListener("pointerdown",(e=>{this.mouse=this.localPoint(target,e)
this.mouseAge=0
this.anyPress=true
if(e.button===0){this.mouseLeft=true
this.pressed.add("Mouse0")}if(e.button===2)this.pressed.add("Mouse2")}))
window.addEventListener("pointerup",(e=>{if(e.button===0&&this.mouseLeft){this.mouseLeft=false
this.released.add("Mouse0")}}))}localPoint(target,e){const r=target.getBoundingClientRect()
return{x:(e.clientX-r.left)/r.width*1280,y:(e.clientY-r.top)/r.height*800}}setTactic(i){this.card=i}setForm(i){this.form=i}hit(...codes){return codes.some((c=>this.pressed.has(c)))}frame(dt){let mx=0,my=0
for(const[code,v]of Object.entries(MOVE_KEYS)){if(this.down.has(code)){mx+=v[0]
my+=v[1]}}this.mouseAge+=dt
const aim=this.mouse&&this.mouseAge<MOUSE_AIM_SECONDS?this.toWorld(this.mouse.x,this.mouse.y):null
let tacticKey=this.card
for(let i=0;i<4;i++)if(this.hit(`Digit${i+1}`,`Numpad${i+1}`))tacticKey=i
const form=this.hit("KeyF")?-1:this.form??null
this.card=this.form=null
const snap={move:{x:Math.sign(mx),y:Math.sign(my)},sprint:this.down.has("ShiftLeft")||this.down.has("ShiftRight"),shootHeld:this.down.has("Space")||this.mouseLeft,shootReleased:this.released.has("Space")||this.released.has("Mouse0"),pass:this.hit("KeyJ","Mouse2"),through:this.hit("KeyK"),press:this.hit("KeyE"),switch:this.hit("KeyQ"),tactic:tacticKey,form:form,cup:this.hit("KeyC"),enter:this.hit("Enter","NumpadEnter"),mute:this.hit("KeyM"),restart:this.hit("KeyR"),aim:aim,any:this.anyPress}
this.pressed.clear()
this.released.clear()
this.anyPress=false
return snap}}
