// Procedural Web Audio: referee whistle, pass and power-shot kicks, post ring,
// net swish, crowd bed and goal roar. No sample files.
export class Audio{constructor(){this.ctx=null
this.muted=false
this.master=null
this.crowdGain=null}unlock(){if(this.ctx){if(this.ctx.state==="suspended")this.ctx.resume()
return}const AC=window.AudioContext||window.webkitAudioContext
if(!AC)return
const ctx=this.ctx=new AC
this.master=ctx.createGain()
this.master.gain.value=this.muted?0:.7
this.master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
this.noise=this.makeNoise(2)
this.startCrowd()}toggleMute(){this.muted=!this.muted
if(this.master)this.master.gain.setTargetAtTime(this.muted?0:.7,this.ctx.currentTime,.05)
return this.muted}makeNoise(seconds){const ctx=this.ctx,buf=ctx.createBuffer(1,ctx.sampleRate*seconds,ctx.sampleRate),d=buf.getChannelData(0)
let s=12345
for(let i=0;i<d.length;i++){s=s*1103515245+12345&2147483647
d[i]=s/2147483647*2-1}return buf}env(gainNode,t,attack,peak,decay){const g=gainNode.gain
g.setValueAtTime(1e-4,t)
g.exponentialRampToValueAtTime(peak,t+attack)
g.exponentialRampToValueAtTime(1e-4,t+attack+decay)}noiseBurst({type:type="bandpass",freq:freq=1e3,q:q=1,peak:peak=.3,attack:attack=.005,decay:decay=.2,delay:delay=0,sweep:sweep=null}){const ctx=this.ctx,t=ctx.currentTime+delay,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
src.buffer=this.noise
src.loop=true
f.type=type
f.frequency.setValueAtTime(freq,t)
if(sweep)f.frequency.exponentialRampToValueAtTime(sweep,t+attack+decay)
f.Q.value=q
this.env(g,t,attack,peak,decay)
src.connect(f).connect(g).connect(this.master)
src.start(t,Math.random()*1.5)
src.stop(t+attack+decay+.05)}tone({type:type="sine",freq:freq=440,to:to=null,peak:peak=.2,attack:attack=.005,decay:decay=.2,delay:delay=0}){const ctx=this.ctx,t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain()
o.type=type
o.frequency.setValueAtTime(freq,t)
if(to)o.frequency.exponentialRampToValueAtTime(to,t+attack+decay)
this.env(g,t,attack,peak,decay)
o.connect(g).connect(this.master)
o.start(t)
o.stop(t+attack+decay+.05)}whistle(blasts=1,long=false){const ctx=this.ctx
for(let i=0;i<blasts;i++){const dur=long&&i===blasts-1?.9:.28,t=ctx.currentTime+i*.42
const o=ctx.createOscillator(),lfo=ctx.createOscillator(),lg=ctx.createGain(),g=ctx.createGain()
o.frequency.value=2900
lfo.frequency.value=38
lg.gain.value=140
lfo.connect(lg).connect(o.frequency)
g.gain.setValueAtTime(1e-4,t)
g.gain.exponentialRampToValueAtTime(.16,t+.02)
g.gain.setValueAtTime(.16,t+dur-.05)
g.gain.exponentialRampToValueAtTime(1e-4,t+dur)
o.connect(g).connect(this.master)
for(const n of[o,lfo]){n.start(t)
n.stop(t+dur+.02)}}}kick(power){this.tone({type:"sine",freq:150+power*60,to:45,peak:.35+power*.4,decay:.12+power*.1})
this.noiseBurst({type:"lowpass",freq:900+power*1800,peak:.25+power*.3,decay:.05+power*.06})
if(power>.6)this.noiseBurst({type:"bandpass",freq:600,sweep:2400,q:2,peak:.12,attack:.02,decay:.35,delay:.03})}post(power){for(const[f,a]of[[1180,.22],[2650,.12],[3870,.08],[5300,.05]])this.tone({type:"sine",freq:f,peak:a*Math.min(1.5,power/8),decay:.9})
this.tone({type:"triangle",freq:220,to:120,peak:.25,decay:.15})}net(power){this.noiseBurst({type:"highpass",freq:1800,peak:Math.min(.35,.05+power*.02),attack:.01,decay:.45,sweep:5e3})}cheer(big=true){const peak=big?.5:.18
this.noiseBurst({type:"bandpass",freq:700,q:.6,peak:peak,attack:.25,decay:big?3.6:1.4,sweep:1100})
this.noiseBurst({type:"bandpass",freq:1500,q:1.2,peak:peak*.6,attack:.3,decay:big?3:1.1,delay:.1})
if(big)for(let i=0;i<6;i++)this.noiseBurst({type:"bandpass",freq:400+i*90,q:3,peak:.12,attack:.08,decay:.35,delay:.5+i*.45})}chime(freqs,peak){freqs.forEach(((f,i)=>this.tone({type:"triangle",freq:f,peak:peak,attack:.005,decay:.35,delay:i*.06})))}groan(){this.noiseBurst({type:"bandpass",freq:520,q:1,peak:.25,attack:.15,decay:1.2,sweep:260})}startCrowd(){const ctx=this.ctx,src=ctx.createBufferSource(),f=ctx.createBiquadFilter()
src.buffer=this.noise
src.loop=true
f.type="bandpass"
f.frequency.value=520
f.Q.value=.5
this.crowdGain=ctx.createGain()
this.crowdGain.gain.value=.05
src.connect(f).connect(this.crowdGain).connect(this.master)
src.start()}setExcitement(x){if(this.crowdGain)this.crowdGain.gain.setTargetAtTime(.04+x*.12,this.ctx.currentTime,.3)}play(ev){if(!this.ctx||this.muted)return
switch(ev.type){case"whistle":this.whistle(ev.kind==="full"?3:ev.kind==="half"?2:1,ev.kind!=="start")
break
case"pass":case"through":this.kick(ev.lofted?.35:.18)
break
case"shot":this.kick(.5+ev.power*.5)
if(ev.sweet)this.chime([880,1320,1760],.07)
break
case"chain":this.chime([660+ev.n*60,990+ev.n*60],.05)
break
case"recovery":this.tone({type:"square",freq:330,to:660,peak:.05,decay:.1})
break
case"fire":this.chime([523,659,784,1047],.06)
this.cheer(false)
break
case"clutch":this.whistle(1)
this.tone({type:"sawtooth",freq:110,to:220,peak:.06,attack:.3,decay:.8})
break
case"post":this.post(ev.power)
this.groan()
break
case"net":this.net(ev.power)
break
case"goal":this.cheer(true)
break
case"save":this.cheer(false)
this.kick(.2)
break
case"tackle":this.kick(.12)
break
case"out":this.whistle(1)
break
case"shootout":this.whistle(2,true)
break
case"pen":if(ev.scored)this.cheer(ev.done)
else this.groan()
break
case"press":this.tone({type:"square",freq:660,to:990,peak:.05,decay:.12})
break
case"tactic":this.tone({type:"triangle",freq:520,to:780,peak:.08,decay:.15})
break
default:break}}}
