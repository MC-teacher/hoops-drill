/* 농구 전술 시뮬레이터 엔진 (화면과 분리). 좌표: m, 골대가 위쪽(y=0이 엔드라인) */
(function(root){
const RIM={x:7.5,y:1.575}, R3=6.75;
const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const toward=(a,b,d)=>{const L=D(a,b)||1;return{x:a.x+(b.x-a.x)/L*d,y:a.y+(b.y-a.y)/L*d}};
/* 골밑 = 박스 안이면 인정 */
const inBox=(p,m=.3)=>p.x>5.05-m&&p.x<9.95+m&&p.y<5.8+m;
const LEVEL=[{v:4.5,lag:.55,r:.34,think:.9,trap:1.1},{v:5.1,lag:.36,r:.42,think:.6,trap:1.5},{v:5.6,lag:.2,r:.5,think:.42,trap:1.9}];

const DRILLS={
 tri:{name:'삼각형',kind:'공격 1',view:[-1.5,12.6],limit:15,
  goal:'가드가 부르면 5번이 들어가요. 부르지 않으면 4번 쪽에 가까이 있는 동료에게 주고 1번이 그 뒤로 돌아요. 그다음은 수비를 보고 판단해요. 틀리면 바로 멈추고 다시 해요.',quiz:true,call:true,
  roles:['포인트가드','윙','코너','하이포스트','베이스라인'],
  ours:[[8,8.7],[3,7],[13.8,1.9],[9.9,5.2],[1,1.5]],
  steps:['5번이 베이스라인으로 뛰어 삼각형 만들기','삼각형 안으로 패스','빈 사람이 슛'],
  variants:{corner:'수비가 코너를 막으러 나감',inside:'수비가 골밑을 지킴',rotate:'가운데 수비가 골밑을 도우러 옴'},
  oursB:[[8,8.7],[3,7],[12.1,6.3],[10,3],[1,1.5]],
  stepsB:['1번이 4번 쪽에 가까이 있는 3번에게 패스','1번이 3번 뒤로 돌아 삼각형 만들기','수비를 보고 빈 사람 찾기','슛'],
  variantsB:{follow:'수비 둘이 1번을 따라가고, 4번 수비가 공을 막으러 나옴',lost:'수비 둘이 공만 보다 1번을 놓침',leave:'수비 둘이 1번을 따라가고, 4번 수비는 골밑을 지킴'}},
 give:{name:'패스 후 컷인',kind:'공격 2',view:[-1.5,12.6],limit:14,
  goal:'2번에게 패스하고 바로 골밑으로 들어가 다시 받아요. 그다음은 수비 위치를 보고 바로 슛할지, 수비가 떠난 동료에게 줄지 골라요. 틀리면 바로 멈추고 다시 해요.',quiz:true,
  roles:['포인트가드','윙','코너','하이포스트','반대 코너'],
  ours:[[8,8.7],[3,7],[13.8,1.9],[9.9,5.2],[1,1.5]],
  steps:['1번이 2번에게 패스','1번이 바로 골밑으로 컷인','1번이 다시 받기','수비에 맞는 선택으로 슛'],
  variants:{shot:'1번 수비가 늦게 따라옴',kick:'다른 수비가 1번을 막으러 옴',cut:'4번이나 5번 수비가 1번을 따라감'}},
 press:{name:'13 압박',kind:'수비',view:[-1.2,24.6],limit:20,
  goal:'“13!”을 외치면 앞줄 두 명이 공을 압박해요. 상대가 안쪽으로 들어오면 뒷줄을 내려요.',
  roles:['앞줄 가드','두 번째 가드','뒷줄 왼쪽','뒷줄 가운데','뒷줄 오른쪽'],
  ours:[[7,19.4],[7,15.1],[1.9,10.8],[7.2,10.8],[12.6,10.8]],
  steps:['“13!” 외치기','앞줄 두 명이 공 압박','안쪽이 뚫리면 뒷줄 내리기','공 뺏기'],
  variants:{panic:'당황해서 급하게 패스함',drive:'드리블로 돌파하려 함',inside:'압박을 눈치채고 안쪽으로 들어감'}},
 blob:{name:'엔드라인',kind:'아웃 상황',view:[-1.8,12.3],limit:12,
  call:true,goal:'1번이 “쿵!” 하면 5번이 4번의 수비에게 스크린을 걸어요. 그러면 4번은 5번 뒤로 돌아 골밑으로 들어가요. 그다음은 수비를 보고 4번, 5번, 바깥 선수 중 빈 사람에게 줘요. 틀리면 바로 멈추고 다시 해요.',quiz:true,
  roles:['패스 넣는 사람','가까운 쪽','반대 코너','받는 사람','스크린'],
  ours:[[5.05,-.6],[2.3,4.2],[14,2.5],[5.05,5],[9.95,1.6]],
  steps:['“쿵!”에 맞춰 5번이 4번 수비에게 스크린','4번이 5번 뒤로 돌아 골밑으로','수비를 보고 빈 사람에게 패스','슛'],
  variants:{screen:'4번 수비가 스크린에 걸림',slip:'스크린에 안 걸리고 수비 두 명이 4번을 따라감',out:'바깥 수비가 골밑을 도우러 들어옴'}}
};

class Sim{
 constructor(id,o={}){
  this.id=id;this.d=DRILLS[id];this.rng=o.rng||Math.random;this.L=LEVEL[o.level??0];this.level=o.level??0;
  this.mode=this.d.variantsB?(o.variant?(o.variant in this.d.variantsB?'b':'a'):o.mode==='a'||o.mode==='b'?o.mode:this.rng()<.5?'a':'b'):'a';const B=this.B=this.mode==='b';
  this.steps=B?this.d.stepsB:this.d.steps;this.vars=B?this.d.variantsB:this.d.variants;this.triIds=B?[0,2,3]:[2,3,4];this.curvy=id==='blob'||B;this.swap=B&&(o.swap??this.rng()<.5);const vs=Object.keys(this.vars);this.variant=o.variant||vs[Math.floor(this.rng()*vs.length)];
  this.def=id==='press';
  /* 시작 대형: 번호마다 설 수 있는 범위 [x최소,x최대,y최소,y최대] */
  const Z={tri:B?[[8.2,9.6,8.1,9.1],[1.6,3.6,5.8,7.8],[11.5,12.7,5.5,7],[9.6,10.3,2.5,3.6],[.8,2.4,1.2,3.6]]:[[6.8,9,8.2,9.2],[1.8,4.8,5.2,8],[13.2,14.2,1.4,3.4],[9.4,10.3,4.6,5.8],[.8,1.8,1.2,3.4]],
   give:[[6.8,9.2,8,9.2],[2.4,4.4,5.6,7.4],[13,14.2,1.4,4.2],[9.4,10.8,4.2,6.2],[.8,2,1.2,4.2]],
   blob:[null,[1.2,3.4,3,6.4],[12.8,14.2,1.6,5.4],[4.8,5.4,4.7,5.4],[9.2,10.8,1.4,3]]}[id],u=(m,M)=>m+this.rng()*(M-m);
  const draw=()=>(B?this.d.oursB:this.d.ours).map((p,k)=>Z&&Z[k]&&o.jitter!==false?[u(Z[k][0],Z[k][1]),u(Z[k][2],Z[k][3])]:[...p]),gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  /* 4번 쪽 동료가 누가 봐도 더 가까운 문제만 낸다 */
  this.init=o.init||draw();if(B&&!o.init)for(let n=0;n<200&&gap(this.init[0],this.init[1])-gap(this.init[0],this.init[2])<1.5;n++)this.init=draw();
  this.ours=this.init.map((p,i)=>this.mk(i,p,5.6,0));
  this.t=0;this.started=false;this.done=this.steps.map(()=>false);this.result=null;this.hist=[];this.log=[];this.msg='';
  this.quiz=!!this.d.quiz;{const W={kick:[1,2],cut:[3,4],out:[1,2],shot:[0]}[this.variant];this.who=W?(W.includes(o.who)?o.who:W[Math.floor(this.rng()*W.length)]):null}this.callAt=this.d.call&&!B?(id==='blob'?.3+this.rng()*.9:.2+this.rng()*.4):null;this.told=false;this.trap=0;this.next=.8;this.line='up';this.called=false;this.passes=0;this.inbound=id==='blob';this.hold=0;
  const opp={press:[[7.5,22.6],[3,19.5],[12.2,19.5],[4.2,14.2],[11.2,12.6]],
   tri:[[6.2,7],[9.4,6.9],[4,2.9],[7.4,3],[11.6,2.8]]}[B?'man':id];
  if(opp)this.opp=opp.map((p,i)=>this.mk(i,id==='press'?[clamp(p[0]+u(-1.6,1.6),.8,14.2),p[1]+u(-1,.8)]:[p[0]+u(-.4,.4),p[1]+u(-.4,.4)],this.L.v,1));
  else{this.opp=this.ours.map((m,i)=>this.mk(i,[m.x,m.y],this.L.v,1));this.mark=[0,1,2,3,4];
   for(let i=0;i<5;i++){const g=this.manGoal(i,this.ours);this.opp[i].x=g.x;this.opp[i].y=g.y;}}
  this.ball={h:this.def?this.opp[0]:this.ours[0],x:0,y:0,f:null};this.syncBall();
 }
 mk(i,p,v,team){return{i,team,x:p[0],y:p[1],vx:0,vy:0,tx:p[0],ty:p[1],max:v,chase:null,path:[],manual:-9,slow:1}}
 syncBall(){const b=this.ball;if(b.h){b.x=b.h.x+.32;b.y=b.h.y+.22}}
 get holder(){return this.ball.h}
 bounds(p,x,y){const maxY=this.def?24:12.2;const out=this.inbound&&p.team===0&&p.i===0;
  return{x:clamp(x,.3,14.7),y:out?-.6:clamp(y,.35,maxY)}}
 /* ---- 명령 ---- */
 begin(){if(!this.started&&!this.def)this.started=true}
 move(i,x,y){if(this.result)return;const p=this.ours[i];if(this.inbound&&i===0){x=clamp(x,3.6,6.4);y=-.6}
  const q=this.bounds(p,x,y);p.tx=q.x;p.ty=q.y;p.path=[];p.chase=null;p.manual=this.t;if(!this.def)this.begin();}
 /* 끈 길을 그대로 따라 뛴다 */
 route(i,pts){if(!pts.length||this.result)return;this.move(i,pts[0].x,pts[0].y);const p=this.ours[i];p.path=pts.slice(1).map(q=>this.bounds(p,q.x,q.y))}
 chase(i,oi){const p=this.ours[i];p.chase=oi==='ball'||this.opp[oi]===this.ball.h?'ball':oi;p.manual=this.t}
 pass(i){if(this.result||this.def||!this.ball.h||this.ball.h.team!==0||this.ball.h.i===i)return false;
  this.begin();const h=this.ball.h;this.snap('pass',i);if(this.quiz){const w=this.wrongPass(i);if(w){this.end(false,...w);return true}}this.throwTo(h,this.ours[i]);if(this.quiz)this.ball.f.safe=true;this.passes++;this.onPass(h.i,i);return true}
 throwTo(a,b){this.ball={h:null,x:a.x,y:a.y,f:{from:a,to:b,sx:a.x,sy:a.y,t:0}}}
 shoot(){if(this.result||this.def||!this.ball.h||this.ball.h.team!==0||this.inbound)return false;this.begin();this.snap('shot',this.ball.h.i);if(this.quiz){const s=this.shot(this.ball.h);s.open=this.isOpen(this.ball.h);if(this.B&&this.done[1]&&!this.done[2]&&this.ball.h.i===2&&s.open)this.done[2]=true;
   if(this.B&&!this.done[2]){const f=this.done[1];this.end(false,f?'수비가 앞에 있는 슛이에요':'아직 슛할 때가 아니에요',f?'3번 앞에는 수비가 있어요. 수비가 1번을 따라가는지 보고 패스해야 해요.':'3번에게 주고 1번이 3번 뒤로 돌아가는 것이 먼저예요.');return true}
   if(this.id==='blob'&&!s.open){this.end(false,'수비가 앞에 있는 슛이에요','이 선수 앞에 수비가 있어요. 빈 동료를 찾아보세요.');return true}
   if(this.id==='give'&&!this.done[2]){this.end(false,'아직 슛할 때가 아니에요','2번에게 패스하고, 1번이 골밑으로 들어가 다시 받는 것이 먼저예요.');return true}
   if(!this.done[0]){this.end(false,'아직 슛할 때가 아니에요','가드의 지시에 맞춰 삼각형을 먼저 만들어야 해요.');return true}
   if(!s.open&&this.id==='give'){this.end(false,'수비가 앞에 있는 슛이에요',this.ball.h.i===0?'다른 수비까지 1번에게 왔어요. 그 수비가 떠난 자리를 보세요.':'이 선수 앞에 수비가 있어요.');return true}
   if(!s.open){this.end(false,'수비가 앞에 있는 슛이에요',s.d>=8?'골대에서 너무 멀어요. 삼각형 안에서 빈 사람을 찾아보세요.':'수비가 이 선수를 막고 있어요. 그러면 다른 쪽이 비어요.');return true}}this.startShot(this.ball.h);return true}
 /* 공격 1: 잘못된 패스면 [제목, 이유] */
 wrongPass(i){const d=this.decide,n=i+1;if(i===this.answer()&&(this.id!=='tri'||this.B||d.h!==this.answer())&&!(this.B&&d.h!==2))return null;
  if(this.id==='blob'){const s=this.done,v=this.variant,no=d.lane[i]===0?['패스 길이 막혔어요',`${n}번에게 가는 길 위에 수비가 있어요.`]:null;
   if(!this.told)return['아직 “쿵!” 하지 않았어요','1번이 “쿵!” 한 다음에 스크린부터 시작해요.'];
   if(!s[0])return['스크린이 먼저예요','5번이 4번 수비에게 스크린을 거는 것부터 시작해요.'];
   if(!s[1])return['아직 일러요','4번이 5번 뒤로 돌아 골밑으로 들어간 다음에 수비를 보고 골라야 해요.'];
   if(d.open[d.h])return['지금은 슛할 때예요',`공을 가진 ${d.h+1}번이 비어 있었어요.`];
   if(d.open[i]&&!no)return null;
   if(d.h!==0)return no||['수비가 막고 있는 사람이에요',`${n}번 앞에 수비가 있어요.`];
   return['수비가 막고 있는 사람이에요',v==='screen'?'4번 수비가 스크린에 걸려서 4번이 비어 있었어요.':v==='slip'?'수비 두 명이 4번을 따라가서 스크린을 건 5번이 비어 있었어요.':`바깥 수비가 안으로 들어와서 밖에 있는 ${this.who+1}번이 비어 있었어요.`]}
  if(this.B){const s=this.done,no=d.lane[i]===0?['패스 길이 막혔어요',`${n}번에게 가는 길 위에 수비가 있어요.`]:null;
   if(!s[0])return i===2?no:['삼각형이 안 만들어지는 쪽이에요','4번 쪽에 가까이 있는 3번에게 주고 1번이 그 뒤로 돌아야 1번, 3번, 4번의 삼각형이 만들어져요.'];
   if(!s[1])return['아직 일러요','1번이 3번 뒤로 돌아간 다음에 수비를 보고 골라야 해요.'];
   if(d.open[d.h])return['지금은 슛할 때예요',`공을 가진 ${d.h+1}번이 비어 있었어요.`];
   if(d.open[i]&&!no)return null;
   if(d.h===2)return[i===0?'수비가 1번을 따라갔어요':i===3?(this.variant==='lost'?'수비가 1번을 놓쳤어요':'4번은 막혀 있어요'):'삼각형 안에서 골라야 해요',this.variant==='leave'?'수비 둘이 1번을 따라가고 4번 수비는 골밑을 지켜서, 공을 가진 3번이 비어 있었어요.':this.variant==='follow'?'수비 둘이 1번을 따라가고 4번 수비가 공을 막으러 나와서, 골밑의 4번이 비어 있었어요.':'4번은 막혀 있고, 3번 뒤로 돈 1번이 비어 있었어요.'];
   return no||['수비가 막고 있는 사람이에요',`${n}번 앞에 수비가 있어요.`]}
  if(this.id==='give'){const s=this.done;
   if(!s[0])return i===1?null:['2번에게 먼저 패스해요','이 전술은 1번이 2번에게 주면서 시작해요.'];
   if(!s[2]){if(d.h!==1)return null;if(i!==0)return['컷인하는 1번을 봐야 해요','2번은 골밑으로 들어가는 1번에게 다시 줘야 해요.'];
    if(!s[1])return['아직 일러요','1번이 박스 안으로 들어간 뒤에 줘야 해요.'];return d.lane[0]?null:['패스 길이 막혔어요','1번에게 가는 길 위에 수비가 있어요.']}
   if(d.open[d.h])return['지금은 슛할 때예요',`공을 가진 ${d.h+1}번이 비어 있었어요.`];
   if(d.lane[i]===0)return['패스 길이 막혔어요',`${n}번에게 가는 길 위에 수비가 있어요.`];
   if(d.open[i])return null;
   return['수비가 막고 있는 사람이에요',`${n}번 앞에 수비가 있어요. 수비가 1번을 따라가면서 비운 ${this.who+1}번을 봤어야 해요.`]}
  if(d.lane[i]===0)return['패스 길이 막혔어요',`${n}번에게 가는 길 위에 수비가 있어요.`];
  if(!d.tri||!this.done[0])return null;
  if(d.h<2)return i<2?['삼각형으로 패스해야 해요','삼각형이 만들어졌으니 3번, 4번, 5번 중 한 명에게 줘야 해요.']:null;
  if(d.open[i]&&i>=2)return null;
  if(d.open[d.h])return['지금은 슛할 때예요',`공을 가진 ${d.h+1}번이 비어 있었어요.`];
  if([2,3,4].some(k=>k!==d.h&&d.open[k]&&d.lane[k]))return[i<2?'삼각형 안에 빈 사람이 있어요':'수비가 막고 있는 사람이에요',`수비가 ${d.h+1}번을 막으면 삼각형의 다른 쪽이 비어요.`];
  return i>=2?['수비가 막고 있는 사람이에요',`${n}번 앞에 수비가 있어요. 수비가 움직일 때까지 기다려 보세요.`]:null}
 /* 판단한 순간을 저장해 두었다가 끝난 뒤 보여 준다 */
 snap(type,to){const h=this.ball.h,c=p=>({i:p.i,x:p.x,y:p.y});this.decide={type,to,h:h.i,ours:this.ours.map(c),opp:this.opp.map(c),tri:this.id==='tri'&&this.triangle(),lane:this.ours.map(p=>p===h?null:this.lane(h,p).g),open:this.ours.map(p=>!(this.inbound&&p.i===0)&&this.isOpen(p))}}
 startShot(p){const s=this.shot(p);if(this.quiz&&this.isOpen(p)&&!s.open){s.open=true;s.p=Math.max(s.p,.4)}this.ball={h:null,x:p.x,y:p.y,f:{shot:true,from:p,sx:p.x,sy:p.y,t:0,s,make:this.rng()<s.p}}}
 call13(){if(!this.def||this.called)return false;this.called=this.started=true;this.done[0]=true;return true}
 setLine(v){this.line=v;this.lineAt=this.t;for(const p of this.ours.slice(2)){p.manual=-9;p.chase=null}
  if(v==='down'&&this.needDrop()){this.done[2]=true;this.dropLag=this.t-(this.needAt??this.t)}}
 needDrop(){if(!this.def||!this.called)return false;
  return this.ball.y<12.6||this.opp.filter(o=>o.y<8.8).length>=2}
 /* ---- 판단 ---- */
 /* 이 상황의 정답 선수(전술 순서를 마친 뒤). 수비가 움직이는 도중이라도 정답으로 본다 */
 answer(){const s=this.done,v=this.variant;if(this.id==='give')return s[2]?(v==='shot'?0:this.who):-1;
  if(this.id==='blob')return s[1]?{screen:3,slip:4}[v]??this.who:-1;
  if(this.id==='tri')return this.B?(s[1]?{follow:3,lost:0,leave:2}[v]:-1):s[0]?{corner:4,inside:2,rotate:3}[v]:-1;return -1}
 isOpen(p){const h=this.ball.h;let nat=this.shot(p);nat=nat.open&&(!h||h===p||p.team||nat.n-3.2*Math.max(0,D(h,p)/11.5-.12)>=(nat.d<2.6?1.1:1.5));
  return nat||(p.team===0&&p.i===this.answer()&&(this.ball.h!==p||this.hold<(this.id==='tri'?4:1.6)))}
 rivals(p){return p.team?this.ours:this.opp}
 shot(p){const d=D(p,RIM);let n=9;for(const o of this.rivals(p)){let e=D(o,p);if(D(o,RIM)>d+.15&&e>1)e+=.45;n=Math.min(n,e)}
  const base=d<2.4?.82:d<5?.52:d<R3?.42:d<8?.38:d<9.5?.2:.05;const need=d<2.6?1.15:1.6;
  const c=clamp((n-.4)/(need-.2),.12,1);return{d,n,open:n>=need&&d<8,p:base*c,three:d>=R3||((p.x<.95||p.x>14.05)&&p.y<3)}}
 lane(a,b){let m=9;const L=D(a,b)||1,ux=(b.x-a.x)/L,uy=(b.y-a.y)/L;
  for(const o of this.rivals(a)){const s=(o.x-a.x)*ux+(o.y-a.y)*uy;if(s<1.35||s>L+.1)continue;m=Math.min(m,Math.abs((o.x-a.x)*uy-(o.y-a.y)*ux))}
  const r=a.team?.7:this.L.r;return{m,g:m>r+.45?2:m>r?1:0}}
 onPass(a,b){const s=this.done;
  if(this.B){if(a===0&&b===2&&!s[0]){s[0]=true;this.gaveAt=this.t}else if(s[1]&&a===2)s[2]=true;return}
  if(this.id==='tri'){if(s[0]&&[2,3,4].includes(b))s[1]=true}
  if(this.id==='give'){if(a===0&&b===1&&!s[0]){s[0]=true;this.gaveAt=this.t}}
  if(this.id==='blob'){if(s[0]&&s[1])s[2]=true}}
 triangle(){const p=this.ours;if(this.B)return this.done[1];return inBox(p[4],.4)&&Math.hypot(p[4].vx,p[4].vy)<(p[4].x>8.8?9:2.5)}
 /* 공격 1: 가드의 지시 */
 orders(){if(this.id==='blob'){const far=i=>Math.hypot(this.ours[i].x-this.init[i][0],this.ours[i].y-this.init[i][1]);
   if(!this.told){if(far(4)>.7||far(3)>.7)return this.end(false,'“쿵!” 하기 전에 움직였어요','공을 든 1번이 “쿵!” 한 다음에 5번이 스크린을 시작해야 해요.',true);
    if(this.t>=this.callAt){this.told=true;this.toldAt=this.t}return}
   if(!this.done[0]&&this.inbound){const w=this.t-this.toldAt,q=this.ours[4],go=far(4)>.6||D({x:q.tx,y:q.ty},q)>.6;
    if((w>[2.4,1.9,1.5][this.level]&&!go)||w>4.6)return this.end(false,go?'스크린이 걸리지 않았어요':'“쿵!”에 움직이지 않았어요',go?'5번이 4번 수비 바로 옆까지 가서 멈춰야 스크린이 걸려요.':'1번이 “쿵!” 하면 5번이 바로 스크린을 하러 가야 해요.',true)}
   if(this.ball.h&&!this.inbound&&this.hold>4.5){this.snap('none',this.ball.h.i);this.end(false,'판단이 늦었어요','받았으면 수비가 오기 전에 슛하거나 빈 사람에게 줘야 해요.')}return}
  if(this.id==='give')return this.giveClock();if(this.B)return this.backClock();const p=this.ours[4],B={x:10,y:1.5};
  if(!this.told){if(p.x>2.9&&p.y<4.2)return this.end(false,'지시보다 먼저 들어갔어요','가드가 “들어가!”라고 한 다음에 5번이 움직여야 해요.',true);
   if(this.t>=this.callAt){this.told=true;this.toldAt=this.t}return}
  if(this.done[0])return;const w=this.t-this.toldAt,going=inBox({x:p.tx,y:p.ty},.6)||p.x>2.9;
  if((w>[2.4,1.9,1.5][this.level]&&!going)||w>4.6)this.end(false,'지시를 따르지 않았어요',going?'5번이 박스 안까지 들어가지 않아 삼각형이 만들어지지 않았어요.':'가드가 지시했는데 5번이 들어가지 않았어요.',true)}
 /* 공격 1-나: 3번에게 주고 뒤로 돌기 */
 backClock(){const s=this.done,c=this.ours[0],h=this.ball.h,late=[2.4,1.9,1.5][this.level],bad=(a,b)=>{if(h)this.snap('none',h.i);this.end(false,a,b)};
  if(!s[0]){if(h&&this.t>4.5)bad('3번에게 줄 상황이었어요','가드가 5번을 부르지 않았고, 4번 쪽에 3번이 가까이 있었어요. 3번에게 주면서 시작해요.');return}
  if(!s[1]){const w=this.t-this.gaveAt;if((w>late&&c.x<9.2&&c.tx<9.5)||w>5)bad('1번이 돌아가지 않았어요','3번에게 준 다음 1번은 바로 3번 뒤로 돌아가야 삼각형이 만들어져요.');return}
  if(h&&(h.i===2?this.t-this.behindAt:this.hold)>4.5)bad('판단이 늦었어요','수비가 1번을 따라가는지 보고 조금 더 빨리 골라 보세요.')}
 /* 공격 2: 바로 들어갔는지, 제때 골랐는지 */
 giveClock(){const s=this.done,c=this.ours[0],h=this.ball.h,late=[2.4,1.9,1.5][this.level];if(!s[0])return;
  if(h&&h.i===0&&s[1])s[2]=true;
  const bad=(a,b)=>{if(h)this.snap('none',h.i);this.end(false,a,b)};
  if(!s[1]){const w=this.t-this.gaveAt;if((w>late&&!inBox({x:c.tx,y:c.ty},.4))||w>4.5)bad('바로 들어가지 않았어요','2번에게 준 다음에는 1번이 쉬지 않고 골밑으로 뛰어야 해요.');return}
  if(!s[2]&&h&&h.i===1&&this.t-this.gaveAt>5.2)return bad('다시 주는 패스가 늦었어요','1번이 들어가는 순간 바로 줘야 수비가 따라오지 못해요.');
  if(s[2]&&h&&this.hold>4.5)bad('판단이 늦었어요','수비 위치를 보고 조금 더 빨리 골라 보세요.')}
 track(){const s=this.done,p=this.ours;
  if(this.B&&s[0]&&!s[1]&&D(p[0],p[2])<3.2&&(p[0].x>p[2].x+.8||(p[0].y>p[2].y+.8&&p[0].x>p[2].x+.2))){s[1]=true;this.behindAt=this.t}
  if(!this.B&&this.id==='tri'&&this.told&&this.triangle()){s[0]=true;if(this.ball.h&&this.ball.h.i>=2)s[1]=true}
  if(this.id==='give'){if(s[0]&&!s[1]&&inBox(p[0],.1)){s[1]=true;this.cutLag=this.t-this.gaveAt}}
  if(this.id==='blob'){const d4=this.screenDef??=this.opp[3];
   if(this.told&&!s[0]&&D(p[4],d4)<1.55&&Math.hypot(p[4].vx,p[4].vy)<2.2){s[0]=true;this.screenAt=this.t}
   if(s[0]&&!this.behind&&Math.abs(p[3].x-p[4].x)<.9&&p[3].y>p[4].y+.3)this.behind=true;
   if(this.inbound&&!s[1]&&this.behind&&p[3].x>7&&(inBox(p[3],.3)||D(p[3],RIM)<3.5))s[1]=true;
   if(this.inbound&&!s[1]&&D(p[3],RIM)<2.3){if(!this.behind)return this.end(false,s[0]?'4번이 앞으로 갔어요':'스크린이 먼저예요',s[0]?'4번은 5번 뒤로 돌아서 골밑으로 들어가야 수비가 스크린에 걸려요.':'5번이 4번 수비에게 스크린을 건 다음 4번이 움직여야 해요.',true)}}
  if(this.def){if(this.called&&!s[1]&&this.ours.slice(0,2).some(q=>D(q,this.ball)<1.7))s[1]=true;
   if(this.needDrop()&&this.needAt==null)this.needAt=this.t}}
 /* ---- 상대 수비 ---- */
 past(){const k=Math.max(0,this.hist.length-1-Math.round(this.L.lag*60));return this.hist[k]||this.ours}
 manGoal(i,ps){const m=ps[this.mark?this.mark[i]:i],b=this.ball?.h?.team===0?this.ball.h.i:0;const mi=this.mark?this.mark[i]:i;
  if(this.id==='blob'&&this.inbound!==false&&mi===0)return{x:m.x,y:.6};
  if(this.id==='blob'&&mi===4)return{x:m.x-.25,y:Math.max(.45,m.y-.85)};
  if(mi===b)return toward(m,RIM,1);
  const g=toward(m,RIM,Math.min(1.25,D(m,RIM)*.5));const bl=this.ball||ps[0];return toward(g,bl,.35)}
 /* 자기 사람을 막는 기본 자리: 공이 가까우면 붙고, 멀면 골밑 쪽으로 처져 도울 준비를 한다 */
 home(i){const m=this.ours[i],b=this.ball,d=D(m,b),k=Math.min(clamp((d-4.5)*.5,.85,2.9),Math.max(.8,D(m,RIM)-1.6));return toward(toward(m,RIM,k),b,k>1.2?.4:0)}
 defend(){const ps=this.past(),o=this.opp,h=this.ball.h||this.ball.f?.to||this.ours[0],v=this.variant,go=(i,g)=>{o[i].tx=g.x;o[i].ty=g.y};
  if(this.B){const p=this.ours,c=p[0],H=this.hold,moving=this.done[0]&&c.x>9.4,got=j=>this.ball.h===p[j],has3=h===p[2];
   for(let i=0;i<5;i++)go(i,i===h.i?toward(p[i],RIM,i===0?1:.85):this.home(i));
   go(3,toward(p[3],RIM,.8));
   if(moving){for(const q of o)q.max=6.4;
    const round=o[0].x<p[2].x+.7&&o[0].y>p[2].y-1.2?{x:p[2].x+1.2,y:p[2].y+1.5}:{x:c.x-.1,y:c.y+.8};
    if(v==='lost'){/* 1번 수비도 공을 보고 3번 옆에 남는다 */
     if(!got(0)||H<1.1)go(0,{x:p[2].x-1.3,y:p[2].y+.1})}
    else{/* 1번 수비는 뒤쫓고, 3번 수비도 1번에게 넘어간다 */
     o[0].max=7;go(0,round);if(this.done[1]||c.x>10.4)go(2,{x:Math.max(c.x-.7,12.9),y:Math.min(c.y-.7,p[2].y-1.3)});
     if(v==='follow'&&(this.done[1]||c.x>11)){if(has3)go(3,toward(p[2],RIM,1.05));else if(got(3))go(3,H<1?{x:o[3].x,y:o[3].y}:toward(p[3],RIM,.85))}
     if(has3&&this.behindAt&&this.t-this.behindAt>3.8)go(2,toward(p[2],RIM,.85))}}
   return}
  if(this.id==='tri'){const hi=h.team===0?h.i:0,k=(this.ball.x-7.5)/7.5,run=this.triangle();
   const near=(i,d)=>toward(ps[i],RIM,d);
   go(0,hi===1?near(1,1):hi===0?{x:ps[0].x-1.5,y:7.2}:{x:5.8+k,y:6});
   go(1,hi===0?near(0,1):hi===3&&v!=='rotate'?near(3,.95):hi===3?{x:9.2,y:7}:{x:9.2+k*.7,y:v==='rotate'?7:6.4});
   go(2,hi===4&&!run?near(4,1):run?{x:Math.min(5.6,ps[4].x-2.3),y:2.6}:this.told?{x:4.2,y:4.3}:{x:3.2+k,y:2.6});
   const hot=hi===4&&this.hold>.45;
   go(3,run&&(v==='rotate'||hot)?near(4,.75):{x:this.told&&this.ours[4].tx>3?Math.max(3.6,Math.min(7.4+k*.5,this.ours[4].tx-2.1)):7.4+k*.5,y:2.7});
   if(!run)go(4,hi===2?near(2,1):{x:11.6+k*.5,y:2.8});
   else if(v==='inside')go(4,hi===2&&this.hold>.9?near(2,1):near(4,.8));
   else if(v==='corner')go(4,hi===2?{x:ps[2].x-.75,y:ps[2].y+.75}:{x:ps[2].x-1.1,y:ps[2].y+.4});
   else go(4,hi===2?{x:ps[2].x-1,y:ps[2].y-.1}:{x:ps[2].x-1.4,y:ps[2].y+.2});
   return}
  for(let i=0;i<5;i++)go(i,this.manGoal(i,ps));
  if(this.id==='give'&&this.done[0]){const c=this.ours[0],w=this.who,H=this.hold,got=this.done[2]||(this.ball.f&&this.ball.f.to===c&&this.done[1]);
   const deep=D(c,RIM)<4.6;for(let i=1;i<5;i++){if(deep)o[i].max=6.2;go(i,h.i===i?toward(this.ours[i],RIM,.85):this.home(i))}
   if(v!=='shot')o[0].max=7;
   if(!got&&!(v!=='shot'&&D(c,RIM)<6.4))go(0,D(c,RIM)<6?{x:c.x+.5,y:c.y+1.9}:{x:7.1,y:7.9});
   else if(v==='shot')go(0,H>3&&h===c?toward(c,RIM,.8):{x:c.x+.5,y:c.y+1.9});
   else{/* 한 명이 1번을 따라 들어가 그 자리가 빈다 */
    go(0,w===1?toward(c,RIM,.75):{x:c.x+.1,y:c.y+.9});o[w].max=6.6;
    if((w!==1||got)&&(h.i!==w||!this.ball.h||H<1.1))go(w,h.i===w?{x:o[w].x,y:o[w].y}:w===1?{x:c.x-.2,y:c.y+.9}:toward(c,RIM,.78))}}
  if(this.id==='blob'){const p=this.ours,c=p[3],H=this.hold,w=this.who,got=j=>this.ball.h===p[j]&&!this.inbound,late=j=>got(j)&&H>1.1,stay=i=>({x:o[i].x,y:o[i].y});
   for(const q of o)q.max=6.8;
   /* 5번 수비는 골대 밑쪽에서 따라간다 */
   const under={x:p[4].x-.25,y:Math.max(.45,p[4].y-.85)},near4=c.x>7.2&&(inBox(c,.3)||D(c,RIM)<3.6),rim4=near4?toward(c,RIM,.75):{x:8.5,y:2.2+.35},help=q=>near4?rim4:q.x<6.9?{x:7.3,y:1.5}:rim4;
   go(0,this.inbound?{x:p[0].x,y:.6}:{x:3.2,y:1.1});go(1,got(1)?toward(p[1],RIM,.85):this.home(1));go(2,got(2)?toward(p[2],RIM,.85):this.home(2));go(4,under);
   if(!this.done[0]){go(3,toward(c,RIM,1.35));return}
   const turn=this.behind||this.done[1];
   if(v==='slip'){/* 스크린을 피해 4번을 바로 쫓고, 5번 수비까지 4번에게 간다 */
    go(3,late(4)?toward(p[4],RIM,.85):turn?{x:c.x+.1,y:c.y+.8}:{x:c.x+.2,y:c.y-.8});
    if(turn)go(4,rim4)}
   else{const stuck=this.t-this.screenAt<[3.6,3.2,2.9][this.level];o[3].slow=stuck?.1:1;
    go(3,got(3)&&H<1.1?stay(3):{x:c.x-.2,y:c.y+.6});
    if(v==='screen'&&late(3))go(3,rim4);
    if(v==='out'&&w===1&&(turn||c.x>5.5||c.tx>5.5)){/* 5번 수비가 4번에게 넘어가고, 2번 수비가 5번을 막으러 들어온다 */
     if(!late(4))go(4,rim4);go(1,got(1)?(late(1)?toward(p[1],RIM,.85):stay(1)):under)}
    else if(v==='out'&&(turn||c.x>5.5||c.tx>5.5)){o[w].max=6.8;go(w,got(w)?(late(w)?toward(p[w],RIM,.85):stay(w)):help(o[w]))}}}}
 /* ---- 상대 공격(13 압박) ---- */
 attack(dt){const o=this.opp,h=this.ball.h,v=this.variant,by=this.ball.y;
  const deep=by<14.5;let S=deep?[null,[2.2,7],[12.8,7],[5,3.4],[10,4.8]]:[null,[2.8,17.6],[12.4,17.6],[4.4,14],[11,12.2]];
  if(v==='inside'&&this.t>1.6&&!deep)S=[null,[2.8,16.4],[12.2,14.5],[5.2,8],[10,7.4]];
  const free=S.filter(Boolean);let k=0;
  for(const a of o){if(a===h)continue;const s=S[a.i]||[7.5,deep?9.5:19.5];a.tx=s[0]+Math.sin(this.t*1.3+a.i*2)*.5;a.ty=s[1]+Math.cos(this.t+a.i)*.4}
  if(!h||h.team!==1)return;
  const ds=this.ours.map(p=>D(p,h)).sort((a,b)=>a-b);
  const go=toward(h,RIM,3);let gx=go.x,gy=go.y;
  for(const p of this.ours){const d=D(p,h);if(d<3.2){const w=(3.2-d)*1.1;gx+=(h.x-p.x)/d*w*(v==='drive'?.7:1.1);gy+=(h.y-p.y)/d*w*(v==='drive'?.25:.7)}}
  h.tx=clamp(gx,.8,14.2);h.ty=clamp(gy,1.5,23);h.slow=ds[1]<1.5?.25:ds[0]<1.2?.6:.82;
  if(ds[1]<1.45)this.trap+=dt;else this.trap=Math.max(0,this.trap-dt*2);
  if(this.trap>this.L.trap)return this.end(true,'더블팀 성공! 공을 뺏었어요','앞줄 두 명이 함께 붙어서 상대가 패스할 곳을 잃었어요.');
  this.next-=dt;if(this.next>0)return;this.next=this.L.think*(.7+this.rng()*.6);
  const s=this.shot(h);if(s.d<7&&(s.open||s.d<2)){return this.startShot(h)}
  if(this.t>this.d.limit-2.5&&s.d<8)return this.startShot(h);
  const press=ds[0]<1.9,dbl=ds[1]<2.4;
  if(press||this.rng()<(v==='drive'?.08:.2)){let best=null,bs=-9;const noise=(dbl?1.9:press?.7:.15)*(v==='panic'?1.7:v==='inside'?.6:1)*(1.25-this.level*.35);
   for(const a of o){if(a===h||D(a,h)<2||D(a,h)>11)continue;const l=this.lane(h,a);const sc=Math.min(l.m,2.2)+(h.y-a.y)*.07-Math.max(0,D(a,h)-5)*.18+(this.rng()-.5)*2*noise;if(sc>bs){bs=sc;best=a}}
   if(best&&(bs>.9||dbl))this.throwTo(h,best)}}
 autoDefend(){const p=this.ours,b=this.ball,h=b.h;
  for(const q of p){if(q.chase!=null){const c=q.chase==='ball'?{x:b.x,y:b.y}:this.opp[q.chase];
    const g=toward(c,RIM,q.chase==='ball'&&q.i===0?.35:.7);q.tx=g.x+(q.i===1?.45:0);q.ty=g.y;if(q.i<2||this.t-q.manual<5)continue;q.chase=null}
   if(q.i<2||this.t-q.manual<2.2)continue;const X=[0,0,2.6,7.3,12.2][q.i]+(b.x-7.5)*.22;
   if(this.line==='up'){q.tx=X;q.ty=10.8}else{q.tx=X*.8+1.5;q.ty=4.4}}
  const back=p.slice(2).filter(q=>this.t-q.manual>=2.2&&q.chase==null);
  if(this.line==='down'){const A=this.opp.filter(a=>a.y<10.5).sort((a,c)=>D(a,RIM)-D(c,RIM));if(h&&h.team===1&&h.y<10.5){A.splice(A.indexOf(h),1);A.unshift(h)}
   const left=[...back];for(const a of A){if(!left.length)break;left.sort((m,n)=>D(m,a)-D(n,a));const q=left.shift();const g=toward(a,RIM,a===h?.8:1.2);q.tx=g.x;q.ty=g.y}}
  else if(h&&h.team===1&&h.y<15&&h.y>8&&back.length){back.sort((m,n)=>D(m,h)-D(n,h));const g=toward(h,RIM,.9);if(D(back[0],h)<4){back[0].tx=g.x;back[0].ty=g.y}}}
 /* ---- 진행 ---- */
 step(dt){if(this.result)return;
  if(this.started)this.t+=dt;else{if(!this.def)return;return}
  this.hist.push(this.ours.map(p=>({x:p.x,y:p.y})));if(this.hist.length>90)this.hist.shift();
  if(this.ball.h)this.hold+=dt;else this.hold=0;
  for(const a of this.opp)a.slow=1;
  if(this.def){this.attack(dt);if(this.result)return;this.autoDefend()}else this.defend();
  for(const p of this.ours)while(p.path.length&&Math.hypot(p.tx-p.x,p.ty-p.y)<.6){const q=p.path.shift();p.tx=q.x;p.ty=q.y}
  const all=[...this.ours,...this.opp];
  for(const p of all){const d=Math.hypot(p.tx-p.x,p.ty-p.y);let v=p.max*p.slow*(this.ball.h===p&&p.team===0?.88:1);v=Math.min(v,d*6);
   const wx=d>.02?(p.tx-p.x)/d*v:0,wy=d>.02?(p.ty-p.y)/d*v:0,ax=wx-p.vx,ay=wy-p.vy,A=Math.hypot(ax,ay),m=18*dt;const k=A>m?m/A:1;p.vx+=ax*k;p.vy+=ay*k;p.x+=p.vx*dt;p.y+=p.vy*dt}
  for(let i=0;i<10;i++)for(let j=i+1;j<10;j++){const a=all[i],b=all[j],d=D(a,b)||.01,min=.72;if(d<min){const va=Math.hypot(a.vx,a.vy),vb=Math.hypot(b.vx,b.vy),w=va<.5&&vb>.5?0:vb<.5&&va>.5?1:.5,u=(min-d)/d;
    const dx=(b.x-a.x)*u,dy=(b.y-a.y)*u;a.x-=dx*w;a.y-=dy*w;b.x+=dx*(1-w);b.y+=dy*(1-w)}}
  for(const p of all){if(this.inbound&&p.team===0&&p.i===0)continue;p.x=clamp(p.x,.3,14.7);p.y=clamp(p.y,p.team===0&&p.i===0&&this.id==='blob'&&p.y<.35?p.y:.35,24)}
  this.flight(dt);this.syncBall();if(this.result)return;this.track();if(this.quiz){this.orders();if(this.result)return}
  if(this.inbound&&this.told&&this.t>5+(this.screenAt||this.toldAt))return this.end(false,'5초 바이얼레이션','엔드라인 패스는 5초 안에 넣어야 해요. 스크린을 조금 더 빨리 걸어 보세요.');
  if(this.def&&this.t>8&&this.ball.y>14)return this.end(true,'8초 바이얼레이션 유도!','상대가 8초 안에 하프라인을 넘지 못했어요.');
  if(this.t>this.d.limit&&this.quiz&&this.ball.h)this.snap('none',this.ball.h.i);
  if(this.t>this.d.limit)this.def?this.end(true,'시간을 다 썼어요. 수비 성공!','끝까지 쉬운 슛을 주지 않았어요.'):this.end(false,'시간 초과','빈 사람이 보이면 바로 패스하거나 슛해 보세요.')}
 flight(dt){const b=this.ball,f=b.f;if(!f)return;f.t+=dt;
  if(f.shot){const T=.75,k=Math.min(1,f.t/T);b.x=f.sx+(RIM.x-f.sx)*k;b.y=f.sy+(RIM.y-f.sy)*k;b.z=Math.sin(k*Math.PI);if(k>=1)this.endShot(f);return}
  const to=f.to,d=D(b,to),st=11.5*dt;if(d<=st+.3){b.h=to;b.f=null;this.hold=0;if(this.inbound){this.inbound=false;const p=this.ours[0];p.tx=2.2;p.ty=.9}return}
  b.x+=(to.x-b.x)/d*st;b.y+=(to.y-b.y)/d*st;
  if(Math.hypot(b.x-f.sx,b.y-f.sy)<1.35)return;
  if(f.safe)return;
  const r=f.from.team?.7:this.L.r;for(const o of this.rivals(f.from))if(D(o,b)<r){
   if(f.from.team){this.stealer=o;return this.end(true,'패스 차단! 공을 뺏었어요',this.called?'압박에 급해진 상대의 패스를 끊었어요.':'')}
   return this.end(false,'패스가 끊겼어요','패스 길 위에 수비가 있었어요. 수비가 비운 쪽을 먼저 확인해 보세요.')}}
 endShot(f){const s=f.s,need=this.id!=='tri'||this.B?[0,1,2]:[0,1];const ok=need.every(i=>this.done[i]);this.scored=f.make;
  if(this.def){if(s.open){const late=!this.done[2]&&this.needAt!=null;return this.end(false,'상대에게 쉬운 슛을 줬어요',late?'상대가 안쪽으로 들어왔을 때 뒷줄을 내리지 않았어요.':'공을 가진 선수에게 한 명은 꼭 붙어 있어야 해요.')}
   return this.end(true,'어려운 슛으로 막아냈어요','슛하는 선수 앞에 수비가 있었어요.')}
  const res=f.make?'골!':'슛은 빗나갔지만 ';
  if(!s.open){return this.end(false,f.make?'들어갔지만 막힌 슛이었어요':'수비가 앞에 있는 슛이었어요',s.d>=8?'골대에서 너무 멀었어요. 더 가까운 빈 동료를 찾아보세요.':'수비가 이 선수를 막았다면 다른 쪽이 비어 있어요.')}
  this.done[this.done.length-1]=true;
  if(!ok)return this.end(false,res+(f.make?' 하지만 ':'')+'전술 순서가 빠졌어요','빈 슛 기회는 좋았어요. 이번에는 순서대로 만들어 보세요.');
  const who=f.from.i,w={tri:this.B?(who===0?'3번 뒤로 돈 1번':(who+1)+'번'):['','','코너','하이포스트','골밑'][who]||'바깥',give:who===0?'컷인한 1번':(who+1)+'번',blob:who===3?'컷한 4번':who===4?'스크린을 건 5번':(who+1)+'번'}[this.id];
  this.end(true,f.make?'골! 전술 성공':'전술 성공! 슛만 빗나갔어요',w+(this.id==='tri'&&!this.B?' 쪽이':'이')+' 빈 것을 잘 찾았어요.')}
 end(ok,title,why,redo){if(ok&&this.def)this.done[3]=true;this.result={ok,title,why,variant:this.vars[this.variant],scored:!!this.scored,redo:!!redo||(this.quiz&&!ok),must:!!redo,checks:this.quiz?this.grade(ok):null}}
 grade(ok){const s=this.done,d=this.decide;if(this.id==='give'){const n=this.who+1;return{list:this.d.steps.map((t,i)=>[t,i===3?ok:s[i]]),answer:s[2]?({shot:'정답: 1번이 비었으니 바로 슛',kick:`정답: 수비가 떠난 ${n}번에게 밖으로 빼기`,cut:`정답: 수비가 1번을 따라가서 빈 ${n}번에게 패스`})[this.variant]:''}}if(this.id==='blob')return{list:this.steps.map((t,i)=>[t,i===3?ok:s[i]]),answer:s[1]?({screen:'정답: 수비가 스크린에 걸렸으니 4번에게 패스',slip:'정답: 수비 두 명이 4번을 따라갔으니 5번에게 패스',out:`정답: 바깥 수비가 들어왔으니 밖의 ${this.who+1}번에게 패스`})[this.variant]:''};if(this.B)return{list:this.steps.map((t,i)=>[t,i===3?ok:s[i]]),answer:s[1]?(this.variant==='leave'?'정답: 수비 둘이 1번을 따라갔고 4번은 막혔으니 3번이 바로 슛':this.variant==='follow'?'정답: 4번 수비가 3번을 막으러 나왔으니 골밑의 4번에게 패스':'정답: 수비가 1번을 놓쳤으니 1번에게 패스'):''};const L=['','','3번 코너','4번 하이포스트','5번 골밑'];let a='';
  if(d&&d.tri){const o=[2,3,4].filter(i=>d.open[i]&&(i===d.h||d.lane[i]));if(o.length)a='그 순간 비어 있던 사람: '+o.map(i=>L[i]).join(', ')}
  return{list:[['가드의 지시에 맞춰 5번이 들어감',s[0]],['삼각형 안으로 공이 들어감',s[1]],['빈 사람을 찾아 슛',ok]],answer:a}}
 /* ---- 안내(따라하기·시범 공용) ---- */
 best(ids){const h=this.ball.h;let b=null,bs=-1;for(const i of ids){const p=this.ours[i];if(p===h)continue;const l=this.lane(h,p),s=this.shot(p);if(!l.g)continue;const v=(s.open?2:0)+Math.min(s.n,3)*.4+s.p+l.g*.25;if(v>bs){bs=v;b={i,s,l}}}return b}
 hint(){if(this.result)return null;const s=this.done,p=this.ours,h=this.ball.h,W=t=>({type:'wait',text:t});
  if(this.def){
   if(!this.called)return{type:'call',text:'“13!” 버튼을 눌러 압박을 시작하세요.'};
   if(this.needDrop()&&this.line==='up')return{type:'line',text:'상대가 안쪽으로 들어왔어요. 뒷줄을 내리세요!'};
   const f=[0,1].find(i=>p[i].chase!=='ball');if(f!=null)return{type:'chase',id:f,x:this.ball.x,y:this.ball.y,text:`${f+1}번을 공 가진 상대에게 끌어다 붙이세요.`};
   return W('좋아요. 앞줄이 공을 따라가요. 뒷줄을 내릴 때를 보세요.')}
  if(!h)return W(this.ball.f?.shot?'슛!':'패스 중…');
  /* 상황을 본 뒤에는 정답대로 */
  const A=this.answer(),settled=this.id==='blob'?!this.inbound||D(p[3],{x:9.8,y:2.9})<.6:this.B?h.i!==2||D(p[0],{x:13.9,y:3.9})<.7:true;
  if(A>=0&&settled&&(this.id!=='tri'||this.B||h.i>=2)){if(this.hold<(this.B||this.id==='blob'?.3:.5))return W('수비가 어떻게 움직이는지 봐요.');
   if(h.i===A)return{type:'shoot',text:`${A+1}번이 비었어요. 슛!`};return{type:'pass',to:A,text:`${A+1}번이 비었어요. 패스!`}}
  const sh=this.inbound?{open:false}:this.shot(h);
  if(this.B){
   if(!s[0])return{type:'pass',to:2,text:'4번 쪽에 3번이 가까이 있어요. 3번에게 패스해요.'};
   const E={x:13.9,y:3.9};if(D(p[0],E)>.6&&h.i===2)return{type:'move',id:0,...E,via:s[1]||p[0].x>10?[]:[{x:11.6,y:7.8},{x:13.5,y:7}],text:'1번이 3번 뒤로 돌아가요.'};
   if(sh.open)return{type:'shoot',text:`${h.i+1}번이 비었어요. 슛!`};
   const b=this.best([0,3]);return b&&b.s.open&&h.i===2?{type:'pass',to:b.i,text:b.i?'수비가 1번을 따라갔어요. 4번에게 패스!':'수비가 1번을 놓쳤어요. 1번에게 패스!'}:W('수비가 1번을 따라가는지 봐요.')}
  if(this.id==='tri'){
   if(!this.told)return W('가드의 지시를 기다려요.');if(!s[0])return{type:'move',id:4,x:10,y:1.5,text:'지시가 나왔어요. 5번이 베이스라인으로 들어가요.'};
   if([2,3,4].includes(h.i)){if(sh.open)return{type:'shoot',text:`${h.i+1}번이 비었어요. 슛!`};if(this.hold<.35)return W('수비가 누구를 막는지 보세요.');
    const b=this.best([2,3,4]);return b?{type:'pass',to:b.i,text:`수비가 ${h.i+1}번을 막아요. ${b.i+1}번에게 패스!`}:W('수비가 움직일 때까지 기다리세요.')}
   const c=[3,4,2].find(i=>this.lane(h,p[i]).g===2);return c!=null?{type:'pass',to:c,text:`삼각형 완성! ${c+1}번을 눌러 패스하세요.`}:W('패스 길이 열리기를 기다리세요.')}
  if(this.id==='give'){const w=this.who,n=w+1;
   if(!s[0])return{type:'pass',to:1,text:'1번이 2번에게 패스해요.'};
   if(!s[1])return{type:'move',id:0,x:6.4,y:2.9,text:'패스하고 바로 1번이 골밑으로 들어가요.'};
   if(!s[2])return this.lane(h,p[0]).g?{type:'pass',to:0,text:'들어가는 1번에게 다시 패스해요.'}:W('패스 길을 봐요.');
   if(this.hold<.4)return W('수비가 어떻게 움직이는지 봐요.');
   if(sh.open)return{type:'shoot',text:`${h.i+1}번이 비었어요. 슛!`};
   const b=this.best([1,2,3,4]);return b&&b.s.open?{type:'pass',to:b.i,text:`빈 ${b.i+1}번에게 패스!`}:W('누가 비는지 봐요.')}
  if(!this.inbound){if(sh.open)return{type:'shoot',text:`${h.i+1}번이 비었어요. 슛!`};const b=this.best([3,4,1,2]);if(b&&b.s.open&&this.hold>.3)return{type:'pass',to:b.i,text:`빈 ${b.i+1}번에게 패스!`};if(h.i===3&&D(p[4],{x:5.3,y:2.3})>.8)return{type:'move',id:4,x:5.3,y:2.3,text:'4번이 막혔어요. 5번을 빈 골밑으로 보내세요.'};return W('누가 비는지 보세요.')}
  const IN={x:9.8,y:2.9};
  if(!this.told)return W('1번의 “쿵!”을 기다려요.');
  if(!s[0])return{type:'move',id:4,x:this.opp[3].x+.8,y:this.opp[3].y+.2,text:'5번을 4번 수비 바로 옆에 붙여 스크린을 거세요.'};
  if(!s[1])return{type:'move',id:3,...IN,via:this.behind?[]:[{x:6.6,y:5.9},{x:8.2,y:6.5},{x:9.4,y:5.6}],text:'지금! 4번을 5번 뒤로 돌려 골밑으로 끌어 보내세요.'};
  if(D(p[3],IN)>.5)return W('누가 비는지 보세요.');
  const b=this.best([3,4,1,2]);return b&&b.s.open?{type:'pass',to:b.i,text:{screen:'수비가 스크린에 걸렸어요. 4번에게 패스!',slip:'수비 두 명이 4번을 따라갔어요. 5번에게 패스!',out:`바깥 수비가 들어왔어요. 밖의 ${b.i+1}번에게 패스!`}[this.variant]}:W('누가 비는지 보세요.')}
 act(h){if(!h)return;if(h.type==='move'){if(h.via&&h.via.length){if(!this.ours[h.id].path.length)this.route(h.id,[...h.via,{x:h.x,y:h.y}])}else if(!this.ours[h.id].path.length)this.move(h.id,h.x,h.y)}if(h.type==='pass')this.pass(h.to);if(h.type==='shoot')this.shoot();if(h.type==='call')this.call13();if(h.type==='line')this.setLine('down');if(h.type==='chase')this.chase(h.id,'ball')}
}
/* 나올 수 있는 모든 상황 [variant, who] */
const SCENES=(id,mode)=>{const d=DRILLS[id],W={kick:[1,2],cut:[3,4],out:[1,2]},k=[...(mode==='b'&&d.variantsB?[]:Object.keys(d.variants)),...(d.variantsB&&mode!=='a'?Object.keys(d.variantsB):[])];return k.flatMap(v=>W[v]?W[v].map(w=>[v,w]):[[v]])};
const api={SCENES,Sim,DRILLS,RIM,D};if(typeof module!=='undefined')module.exports=api;else root.Hoops=api;
})(this);
