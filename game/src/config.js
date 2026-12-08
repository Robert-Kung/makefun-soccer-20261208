// THE RISO CUP — static tuning data for the 6-a-side Risograph Edition.
// World units are metres. x runs along the pitch (AKANE attacks +x), y runs across it
export const VIEW={W:1280,H:800}
export const FONT='Impact, Haettenschweiler, "Arial Narrow Bold", "Liberation Sans Narrow", "DejaVu Sans Condensed", sans-serif'
export const MONO='"Courier New", Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace'
export const INK="#14181F",PAPER="#F4EFE2",RED="#E63928",INDIGO="#1A2B6D",YEL="#F4C430"
export const KRED="#FF3B28",KYEL="#FFE033",COBALT="#1F49C7",WHITE="#FFFFFF"
export const TEAL="#3A937C",TEAL2="#328570",TEAL_D="#0F5F52"
export const MIS={x:2.4,y:1.6}
export const PITCH={L:56,W:36,goalW:6,goalH:2.3,goalD:1.9,boxD:9,boxW:20,areaD:3.4,areaW:10,spot:7,circleR:5.2,postR:.075}
export const GOAL_Y0=PITCH.W/2-PITCH.goalW/2
export const GOAL_Y1=PITCH.W/2+PITCH.goalW/2
export const CAMERA={focal:2074,height:106.7,nearDist:108,horizon:-1334,cx:640,lookX:28,zScale:1.6,xs:1.07}
export const SHOTS={wide:1,goalZoom:1.45,pressZoom:1.35,penZoom:1.55}
export const FLOW={chargeTime:.6,sweet:[.7,.9],sweetSpeed:1.18,chain:3,clutchMinute:85,fireTime:9}
export const PHYS={gravity:9.81,ballR:.22,airDrag:.011,rollDecel:1.6,rollDamp:.55,bounce:.56,bounceFriction:.86,magnus:.045,spinDecay:.6,postBounce:.72,netCatch:.18}
export const PLAYER={speed:6.4,sprint:8.7,accel:26,control:.9,dribbleGap:.62,staminaSprint:.07,staminaPress:.04,staminaRegen:.03,kickLock:.32,lunge:.38}
export const KEEPER={reaction:.17,dive:5.4,reach:.9,diveReach:1.3,catchSpeed:19,skill:[1.08,.9]}
export const MATCH={realSeconds:150,minutes:90,goalCelebration:4.2,slowMo:.3,slowMoTime:1.3,halfTimePause:2.8}
export const TEAMS=[{id:"AKN",name:"AKANE SC",short:"AKANE",primary:KRED,secondary:WHITE,shorts:WHITE,socks:KRED,num:WHITE,keeper:"#3FD8F0",keeperShorts:INK,roster:[{num:1,name:"Ren Kurosawa",role:"GK"},{num:4,name:"Daichi Mori",role:"LCB"},{num:3,name:"Sota Hayama",role:"RCB"},{num:8,name:"Yuki Asano",role:"LM"},{num:10,name:"Kaito Hinata",role:"RM"},{num:9,name:"Haru Tsubaki",role:"ST"}]},{id:"AIR",name:"AIRO FC",short:"AIRO",primary:KYEL,secondary:COBALT,shorts:WHITE,socks:COBALT,num:COBALT,keeper:"#C77DDB",keeperShorts:INDIGO,roster:[{num:1,name:"Shin Ogawa",role:"GK"},{num:5,name:"Kenta Iwai",role:"LCB"},{num:2,name:"Ryo Saeki",role:"RCB"},{num:6,name:"Taku Fujimoto",role:"LM"},{num:11,name:"Jun Kanda",role:"RM"},{num:7,name:"Masa Odagiri",role:"ST"}]}]
export const ROLE_LABEL={GK:"Goalkeeper",LCB:"Left Back",RCB:"Right Back",LM:"Left Mid",RM:"Right Mid",ST:"Striker"}
export const ROLE_LINE={GK:0,LCB:1,RCB:1,LM:2,RM:2,ST:3}
export const TACTICS=[{key:"balanced",label:"BALANCED",shape:"2-2-1",press:1,pressRange:13,runRate:.5,passBias:0,def:{LCB:[.18,.3],RCB:[.18,.7],LM:[.38,.22],RM:[.38,.78],ST:[.55,.5]},att:{LCB:[.36,.28],RCB:[.36,.72],LM:[.62,.18],RM:[.62,.82],ST:[.82,.46]}},{key:"press",label:"HI-PRESS",shape:"2-2-1",press:2,pressRange:26,runRate:.65,passBias:.1,def:{LCB:[.34,.3],RCB:[.34,.7],LM:[.55,.2],RM:[.55,.8],ST:[.74,.5]},att:{LCB:[.46,.28],RCB:[.46,.72],LM:[.7,.16],RM:[.7,.84],ST:[.86,.46]}},{key:"counter",label:"COUNTER",shape:"3-1-1",press:1,pressRange:8,runRate:.9,passBias:.35,def:{LCB:[.15,.34],RCB:[.15,.66],LM:[.22,.16],RM:[.32,.6],ST:[.52,.4]},att:{LCB:[.3,.34],RCB:[.3,.68],LM:[.6,.14],RM:[.56,.62],ST:[.88,.4]}},{key:"low",label:"LOW BLOCK",shape:"4-1",press:1,pressRange:7,runRate:.4,passBias:-.1,def:{LCB:[.1,.36],RCB:[.1,.64],LM:[.2,.18],RM:[.2,.82],ST:[.38,.5]},att:{LCB:[.28,.32],RCB:[.28,.68],LM:[.5,.18],RM:[.5,.82],ST:[.74,.5]}}]
export const BOARDS=["AKANE","RISO","CUP","PRINT"]

