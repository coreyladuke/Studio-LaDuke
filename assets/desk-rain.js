// Artwork space is 1536 x 1024. Paint only the glass, above the sloping sill.
(()=>{
const pane=document.querySelector('.desk-weather canvas');
if(!pane)return;
const ctx=pane.getContext('2d');
if(!ctx)return;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let visible=true, frame=0, last=0;
const rand=(a,b)=>a+(b-a)*Math.random();
function bead(first=false){
  let y=first?rand(-10,298):rand(-85,72);
  return {x:rand(4,502),y,r:rand(2,4.6),v:rand(21,85),speed:0,hold:rand(0,1.2),phase:rand(0,6.28),trail:[]};
}
const beads=Array.from({length:19},()=>bead(true));
function paint(b,dt){
  b.hold-=dt;
  if(b.hold<0){
    if(Math.random()<.48*dt)b.hold=rand(.25,1.6);
    b.speed+=(b.v-b.speed)*dt*3.7;
  }else b.speed*=Math.exp(-dt*12);
  b.y+=b.speed*dt;
  b.x+=dt*b.speed*.065*Math.sin(b.y*.087+b.phase);
  if(b.y>370)Object.assign(b,bead());
  let {x,y,r,trail}=b;
  if(!trail.length||y-trail[trail.length-1][1]>2)trail.push([x,y]);
  if(trail.length>28)trail.shift();
  const fade=ctx.createLinearGradient(x,y-57,x,y);
  fade.addColorStop(0,'rgba(217,239,251,0)');fade.addColorStop(1,'rgba(215,242,255,.34)');
  ctx.lineWidth=r*.76;ctx.strokeStyle=fade;ctx.beginPath();
  for(const point of trail)ctx.lineTo(...point);
  ctx.stroke();
  ctx.save();ctx.translate(x,y);ctx.scale(r,r*(1.34+b.speed*.009));
  const water=ctx.createRadialGradient(.05,.58,.05,0,0,1);
  water.addColorStop(0,'rgba(240,251,255,.92)');water.addColorStop(.36,'rgba(197,238,254,.5)');
  water.addColorStop(.7,'rgba(27,67,75,.23)');water.addColorStop(1,'rgba(14,43,54,.56)');
  ctx.fillStyle=water;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#effdffd9';ctx.beginPath();ctx.ellipse(-.36,-.54,.26,.14,-.43,0,Math.PI*2);ctx.fill();ctx.restore();
}
function tick(ms){
  frame=requestAnimationFrame(tick);
  if(ms-last<40)return;
  let dt=Math.min((ms-last)/1000,.08);last=ms;
  ctx.clearRect(0,0,508,310);
  for(const b of beads)paint(b,dt);
}
function sync(){
  cancelAnimationFrame(frame);frame=0;
  if(motion.matches||document.hidden||!visible||!pane.getClientRects().length){
    ctx.clearRect(0,0,508,310);return;
  }
  last=performance.now();frame=requestAnimationFrame(tick);
}
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(pane);
const book=document.getElementById('cover');
if(book)new MutationObserver(sync).observe(book,{attributes:true,attributeFilter:['hidden']});
motion.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);sync();
})();
