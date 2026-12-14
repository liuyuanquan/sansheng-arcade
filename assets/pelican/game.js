import * as T from '../vendor/three/three.module.min.js';
import {rider,fish,group,mesh,pi,obstacleModels} from './model.js';
import {createPowers} from './powers.js';
import {makeCourse,makeOffers,multiplier,stars,loadRecords,saveRide} from './race.js';
import {districts,districtAt} from './route.js';
import {coast,shade} from './coast.js';

const $ = selector => document.querySelector(selector);
const canvas = $('#world'), dialog = $('dialog');
const {clamp,damp} = T.MathUtils;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(43,1,.05,200);
let renderer;
try {
  renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
} catch (error) {
  $('#start').textContent='无法启动 3D 场景';
  $('#record').textContent='请启用浏览器硬件加速后刷新';
  throw error;
}
const updateCoast = coast(scene);
const pelican = rider(scene);
const shadow = shade(scene,0,0,1.36,.43,.25);
const keys = new Set();
const records=loadRecords();
const length=1000;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const ui = {
  score:$('#score'),meter:$('#meter'),progress:$('progress'),speed:$('#speed'),
  note:$('#note'),record:$('#record'),start:$('#start'),
  stage:$('#stageName'),stageGold:$('#stageGold'),flap:$('#flap'),
  combo:$('#combo'),multiple:$('#multiple'),points:$('#points'),
  hint:$('#jumpHint'),leap:$('#leap'),wind:$('#wind'),speedPanel:$('.speed')
};
for (let i=0;i<28;i++) {
  const line=document.createElement('i');
  line.style.setProperty('--angle',(i%2*180+Math.sin(i*4.2)*36)+'deg');
  line.style.animationDelay=-(i*.137)+'s';
  ui.wind.append(line);
}
let noteTimer;
function notify(text) {
  ui.note.textContent = text;
  ui.note.classList.add('show');
  clearTimeout(noteTimer);
  noteTimer=setTimeout(()=>ui.note.classList.remove('show'),1450);
}

// A short plucked melody and sound effects generated at playback time.
let audio, master, windGain, muted=false, nextBeat=0, beat=0;
function enableAudio() {
  if (!window.AudioContext || muted) return;
  if (!audio) {
    audio=new AudioContext();
    master=audio.createGain();
    master.connect(audio.destination);
    const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
    const noise=buffer.getChannelData(0);
    for(let i=1;i<noise.length;i++) noise[i]=.945*noise[i-1]+.055*(Math.random()*2-1);
    const wind=audio.createBufferSource();
    wind.buffer=buffer;
    wind.loop=true;
    windGain=audio.createGain();
    windGain.gain.value=(windLevel || 0)*.22;
    wind.connect(windGain).connect(master);
    wind.start();
  }
  if (audio.state==='suspended') audio.resume().catch(()=>{});
}
function tone(f,duration,vol=.06,type='sine',delay=0,end=f) {
  if (!audio || muted) return;
  const t=audio.currentTime+delay;
  const osc=audio.createOscillator(), gain=audio.createGain();
  osc.type=type;
  osc.frequency.setValueAtTime(f,t);
  osc.frequency.exponentialRampToValueAtTime(end,t+duration);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(vol,t+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t+duration);
}
function music() {
  if (!audio || muted || audio.currentTime<nextBeat) return;
  const notes=[659,784,880,0,784,659,587,0,523,587,659,784,0,587,0,392];
  const n=notes[beat%16];
  if (n) tone(n,.53,.038,'triangle');
  if (beat%4===0) tone([131,165,110,98][(beat/4)%4],1.2,.067);
  beat++;
  nextBeat=audio.currentTime+.39-speed*.013;
}
function sound() {
  muted=!muted;
  $('#sound use').setAttribute('href', muted?'#mute':'#volume');
  if (master) master.gain.value=muted?0:1;
  if (!muted) { enableAudio(); tone(660,.32); }
}

let playing=false, mode='', time=0, speed, distance, lane, z, jumpTime, stunt, call, hour;
let score, combo, caught, elapsed, approach, introDistance=0;
let course, maxCombo, slowdown, lean, landing, jumpBuffer, boost;
let district, goldCounts, aerial, trickCount, manualLight, wingPose;
const trickPoints=8;
let view, yaw, elevation, zoom, pointer=null;
let offers;
const powers=createPowers(scene,frequency=>{
  sparkle();
  tone(frequency,.26,.06,'triangle');
  tone(frequency*1.5,.3,.065,'sine',.09);
  tone(frequency*2,.3,.045,'sine',.18);
});
const pickups=[];
const sparks=[];
const sparkShape=new T.OctahedronGeometry(.081);
for (let i=0;i<15;i++) {
  const m=mesh(scene,sparkShape,i%2 ? 0xffd141 : 0xfffbde);
  m.visible=false;
  sparks.push(m);
}
function sparkle() {
  sparks.forEach((m,i) => {
    m.position.set(0,1.47+pelican.root.position.y,z);
    m.visible=true;
    m.userData.velocity=new T.Vector3(Math.cos(i*2.4)*2,1+i%4,Math.sin(i*2.4)*2);
    m.userData.life=.46;
  });
}

function place(item,index) {
  const section=course[Math.floor(index/3)];
  item.g.visible=item.shadow.visible=Boolean(section);
  item.index=index;
  item.x=section ? section.x+(index%3)*6 : Infinity;
  if (!section) return;
  item.z=2*section.lane;
  item.gold=index%3===2 && section.gold;
  item.high.visible=item.gold;
  item.low.visible=!item.gold;
}

const hazards=Array.from({length:4},()=>{
  const g=group(scene);
  const models=obstacleModels(g);
  const shadeMesh=shade(g,0,0,.42,.81,.2);
  shadeMesh.position.y=.018;
  return {g,models};
});
function placeHazard(item,index) {
  const obstacle=course[index]?.obstacle;
  item.index=index;
  item.g.visible=Boolean(obstacle);
  item.passed=false;
  item.x=obstacle?.x ?? course[index]?.x ?? Infinity;
  if(!obstacle) return;
  item.g.position.z=obstacle.lane*2;
  for(const [name,model] of Object.entries(item.models)) model.visible=name===obstacle.type;
}
function updateHazards() {
  for(const item of hazards) {
    let dx=item.x-distance;
    if(dx < -4) {
      placeHazard(item,item.index+hazards.length);
      dx=item.x-distance;
    }
    if(!item.g.visible) continue;
    item.g.position.x=dx;
    item.models.crab.rotation.x=Math.sin(time*7)*.13;
    if(dx>0 || item.passed) continue;
    item.passed=true;
    if(Math.abs(z-item.g.position.z)>.9 || pelican.root.position.y>.53) continue;
    if(powers.active==='shield') {
      powers.clear();
      notify('护盾挡住了撞击');
      sparkle();
      tone(880,.38,.09,'sine',0,1470);
      continue;
    }
    slowdown=1.15;
    speed=Math.max(1.8,speed*.42);
    notify('碰到障碍，暂时减速');
    tone(145,.34,.1,'triangle',0,58);
    puff();
  }
}

const dust=Array.from({length:10},()=>{
  const m=mesh(scene,sparkShape,0xffe4b3);
  m.visible=false;
  return m;
});
const particles=[...sparks,...dust];
function puff() {
  dust.forEach((m,i)=>{
    m.position.set(-.6,.1,z);
    m.visible=true;
    m.userData.velocity=new T.Vector3(-1-i*.22,1+i%3*.45,(i%2?1:-1)*(1+i*.18));
    m.userData.life=.35;
  });
}

function updateChain() {
  ui.combo.textContent=combo+' 连收';
  ui.multiple.textContent='×'+multiplier(combo);
}
function hintJump(show) {
  if (ui.hint.hidden===!show) return;
  ui.hint.hidden=!show;
  ui.leap.classList.toggle('ready',show);
}
let windLevel;
function speedEffects(value) {
  if (value<.01) value=0;
  if (value>.99) value=1;
  if (value===windLevel) return;
  windLevel=value;
  ui.wind.classList.toggle('active',value>0);
  ui.wind.style.opacity=value*.78;
  if (windGain) windGain.gain.setTargetAtTime(value*.22,audio.currentTime,.1);
}

const low=fish(scene,false), high=fish(scene,true);
scene.remove(low,high);
for (let i=0;i<9;i++) {
  const g=group(scene);
  const item={g,low:low.clone(),high:high.clone(),shadow:shade(scene,0,0,.24,.35,.18)};
  g.add(item.low,item.high);
  pickups.push(item);
}
function showDistrict(index) {
  district=index;
  ui.stage.textContent=districts[index];
  ui.stageGold.textContent=goldCounts[index]+'/5';
  if(index>0) {
    tone(660,.37,.05);
    tone(988,.43,.05,'sine',.12);
  }
}

function spreadWings() {
  if(aerial) return;
  stunt=1.15;
  if(jumpTime>=0) {
    aerial=true;
    tone(480,.22,.04,'triangle',0,940);
  }
}

function isFast() {
  return Math.round(speed*3.6)>=30;
}
function collect(item) {
  item.g.visible=item.shadow.visible=false;
  caught++;
  combo++;
  maxCombo=Math.max(maxCombo,combo);
  const trick=item.gold && aerial;
  const points=(item.gold?5:1)*multiplier(combo)+(isFast()?1:0)+(trick?trickPoints:0);
  if(item.gold) {
    goldCounts[districtAt(item.x)]++;
    ui.stageGold.textContent=goldCounts[district]+'/5';
    if(trick) {
      trickCount++;
      tone(1568,.44,.05,'sine',.22);
    }
  }
  score+=points;
  ui.score.textContent=score;
  updateChain();
  ui.points.textContent=(trick?'展翅 ':'')+'+'+points;
  ui.points.classList.toggle('trick',trick);
  ui.points.classList.toggle('gold',item.gold);
  ui.points.getAnimations().forEach(a=>a.cancel());
  ui.points.animate([
    {opacity:1,transform:'translateY(0) scale(.8)'},
    {opacity:1,transform:'translateY(-10px) scale(1.14)',offset:.22},
    {opacity:0,transform:'translateY(-48px)'}
  ],{duration:reducedMotion.matches?0:650,fill:'forwards'});
  sparkle();
  const pitch=[523,587,659,784,880,988,1047,1175][Math.min(combo-1,7)];
  tone(pitch,.25);
  tone(pitch*(item.gold?2:1.5),.31,.04,'sine',.062);
  if(item.gold) tone(pitch*2.5,.36,.04,'sine',.14);
}

function formatTime(seconds) {
  const tenths=Math.round(seconds*10);
  return Math.floor(tenths/600)+':'+((tenths%600)/10).toFixed(1).padStart(4,'0');
}

function reset(ride,reuse=false) {
  playing=ride;
  document.body.dataset.screen=ride?'ride':'intro';
  if(!reuse) {
    course=makeCourse();
    offers=makeOffers(course);
  }
  powers.reset(offers);
  maxCombo=slowdown=lean=landing=jumpBuffer=boost=0;
  score=combo=caught=elapsed=distance=lane=z=stunt=call=0;
  jumpTime=-1;
  speed=5.4;
  view=0;
  zoom=1;
  hour=12;
  manualLight=false;
  aerial=false;
  trickCount=wingPose=0;
  goldCounts=districts.map(()=>0);
  showDistrict(0);
  ui.flap.classList.remove('ready');
  approach=ride?1:0;
  ui.record.textContent=records.recent.length || records.best ? '最佳 '+records.best+' 分　·　骑行纪录  ›' : '1 公里　·　玩法说明  ›';
  ui.record.setAttribute('aria-label',ui.record.textContent);
  updateChain();
  hintJump(false);
  speedEffects(0);
  ui.points.textContent='';
  ui.speedPanel.classList.remove('boost');
  ui.score.textContent='0';
  ui.note.classList.remove('show');
  pickups.forEach((item,i) => {
    place(item,i);
    if (!ride) item.g.visible=item.shadow.visible=false;
  });
  hazards.forEach((item,i)=>{
    placeHazard(item,i);
    if(!ride) item.g.visible=false;
  });
  particles.forEach(m=>m.visible=false);
  if (ride) enableAudio();
}
function release() {
  keys.clear();
  pointer=null;
  clearStick();
}
function modal(type) {
  release();
  mode=type;
  if (!type) {
    dialog.close();
    return;
  }
  speedEffects(0);
  if (type==='finish') {
    const record=score>records.best;
    const saved=saveRide(records,{score,seconds:elapsed});
    $('#tricks').textContent=trickCount
      ? '展翅接鱼 '+trickCount+' 次　·　额外 +'+trickCount*trickPoints+' 分'
      : '下次试试在空中展翅接金鱼，每次多得 8 分';
    const stamps=$('#stamps');
    stamps.replaceChildren();
    districts.forEach((name,i)=>{
      const stamp=document.createElement('span');
      stamp.classList.toggle('complete',goldCounts[i]===5);
      stamp.textContent=name;
      const count=document.createElement('b');
      count.textContent=goldCounts[i]+'/5';
      stamp.append(count);
      stamps.append(stamp);
    });
    const rating=stars(score);
    $('#stars').innerHTML='<span>'+'★'.repeat(rating)+'</span>'+'★'.repeat(3-rating);
    $('#total').textContent=score+' 分';
    $('#caught').textContent=caught+'/'+(course.length*3);
    $('#longest').textContent=maxCombo;
    $('#elapsed').textContent=formatTime(elapsed);
    $('#targets').textContent=rating===3?'三星达成！': '再得 '+((rating===1?160:400)-score)+' 分可达 '+(rating+1)+' 星';
    $('h2').textContent=record?'刷新纪录！':'抵达终点！';
    $('#bests').textContent=saved ? bests() : '无法写入本机，本次纪录仅在当前页面保留';
    tone(659,.42);tone(784,.45,.07,'sine',.15);tone(1047,.62,.08,'sine',.3);
  } else if(type==='history') {
    $('h2').textContent='骑行纪录';
    $('#bests').textContent=bests();
    const list=$('#history ol');
    list.replaceChildren();
    records.recent.forEach((run,i)=>{
      const row=document.createElement('li');
      for(const value of [i===0?'最近一局':'前 '+i+' 局','★'.repeat(stars(run.score)),run.score+' 分',formatTime(run.seconds)]) {
        const span=document.createElement('span');
        span.textContent=value;
        row.append(span);
      }
      list.append(row);
    });
  } else $('h2').textContent=type==='help'?'玩法说明':'骑行暂停';
  $('#instructions').hidden=type!=='help';
  $('#result').hidden=type!=='finish';
  $('#history').hidden=type!=='finish' && type!=='history';
  $('#history ol').hidden=type!=='history';
  $('#reset').hidden=!playing;
  $('#replay').hidden=type!=='finish' && type!=='pause';
  $('#resume').textContent=type==='finish'?'换条路线':playing?'继续骑行':'知道了';
  dialog.showModal();
  dialog.scrollTop=0;
  if(type==='help') $('#instructions').scrollTop=0;
}
function bests() {
  return '最高 '+records.best+' 分'+(records.fastest?'　·　最快 '+formatTime(records.fastest):'');
}
function resume() {
  if (mode==='finish') reset(true);
  modal('');
}
function jump() {
  if (jumpTime>=0) {
    if (jumpTime>.79) jumpBuffer=.18;
    return;
  }
  jumpBuffer=0;
  landing=0;
  jumpTime=0;
  aerial=false;
  tone(260,.28,.06,'sine',0,740);
}
function changeView() {
  view=view===4 ? 0 : (view+1)%4;
  zoom=1;
  notify(['跟随视角','侧面跟拍','海岸远景','车头视角'][view]);
}
function changeTime() {
  manualLight=true;
  hour=(Math.floor(hour/6)*6+6)%24;
  notify(['月夜','晨曦','正午','黄昏'][hour/6]);
}
function ringBell() {
  tone(1396,.8,.14);
  tone(1864,.67,.07,'sine',.117);
}
function honk() {
  call=.53;
  tone(276,.25,.072,'triangle',0,156);
  tone(320,.28,.061,'triangle',.2,198);
}
const actions={
  KeyB:ringBell, KeyH:honk, Space:jump, KeyT:spreadWings,
  KeyC:changeView,KeyN:changeTime,KeyP:()=>modal('pause'),Escape:()=>modal('pause')
};
$('#sound').onclick=sound;
$('#help').onclick=()=>modal('help');
$('#stop').onclick=()=>modal('pause');
$('#resume').onclick=resume;
$('#replay').onclick=()=>{ modal(''); reset(true,true); };
$('#reset').onclick=()=>{ modal(''); reset(false); };
dialog.oncancel=e=>{ e.preventDefault(); if (mode!=='finish') resume(); };
$('#view').onclick=changeView;
$('#light').onclick=changeTime;
// Secondary touches do not reliably emit a click while the joystick is held.
for (const [selector,action] of [['#ring',ringBell],['#flap',actions.KeyT],['#leap',jump]]) {
  const button=$(selector);
  button.onpointerdown=e=>{ if (e.button===0) action(); };
  button.onclick=e=>{ if (e.detail===0) action(); };
}
ui.record.onclick=()=>modal(records.recent.length || records.best?'history':'help');
ui.start.onclick=()=>reset(true);
function steer(direction) {
  lane=clamp(lane+direction,-1,1);
}
window.addEventListener('keydown',e=>{
  const code=e.code;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (mode) {
    if (code==='KeyP' && mode==='pause' && !e.repeat) resume();
    return;
  }
  if (code==='KeyM' && !e.repeat) sound();
  if (!playing) {
    if (code==='Enter' && document.activeElement===document.body) ui.start.click();
    return;
  }
  if (code==='Space' || code==='Escape' || code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  keys.add(code);
  if (code==='KeyA'||code==='ArrowLeft') steer(-1);
  if (code==='KeyD'||code==='ArrowRight') steer(1);
  actions[code]?.();
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && playing && !mode) modal('pause');
});
const stick=$('#stick'), cap=stick.firstElementChild;
let stickId=null, stickX=0, stickY=0;
function clearStick() {
  stickId=null;
  stickX=stickY=0;
  cap.style.transform='';
}
function moveStick(e) {
  if (e.pointerId!==stickId) return;
  const rect=stick.getBoundingClientRect(), r=rect.width/2;
  const x=(e.clientX-rect.left-r)/r, y=(e.clientY-rect.top-r)/r;
  const scale=Math.max(1,Math.hypot(x,y));
  const next=Math.abs(x)>.33?Math.sign(x):0;
  if (next && next!==stickX) steer(next);
  stickX=next;
  stickY=clamp(y,-1,1);
  cap.style.transform='translate('+x*r*.64/scale+'px,'+y*r*.64/scale+'px)';
}
stick.onpointerdown=e=>{
  stickId=e.pointerId;
  stick.setPointerCapture(stickId);
  moveStick(e);
};
stick.onpointermove=moveStick;
stick.onlostpointercapture=e=>{if(e.pointerId===stickId) clearStick();};
canvas.onpointerdown=e=>{
  if (!playing) return;
  canvas.setPointerCapture(e.pointerId);
  pointer={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false,touch:e.pointerType==='touch',start:e.timeStamp};
};
canvas.onpointermove=e=>{
  if (e.pointerId!==pointer?.id) return;
  if (pointer.swiped) return;
  if (pointer.touch && !pointer.moved && e.timeStamp-pointer.start<320) {
    const dx=e.clientX-pointer.x, dy=e.clientY-pointer.y;
    if (Math.max(Math.abs(dx),Math.abs(dy))<28) return;
    if (Math.abs(dx)>Math.abs(dy)) steer(Math.sign(dx));
    else if (dy<0) jump();
    pointer.moved=pointer.swiped=true;
    return;
  }
  if (!pointer.moved && Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<5) return;
  pointer.moved=true;
  if (view!==4) {
    yaw=[pi,pi/2,2.3,pi][view];
    elevation=[.48,.12,.64,.48][view];
    view=4;
  }
  yaw-=(e.clientX-pointer.x)*.009;
  elevation=clamp(elevation+(e.clientY-pointer.y)*.008,.04,1.42);
  pointer.x=e.clientX;
  pointer.y=e.clientY;
};
canvas.onpointerup=e=>{
  if (pointer?.id!==e.pointerId || pointer.moved) return;
  const ray=new T.Raycaster();
  ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera);
  if (ray.intersectObject(pelican.bird,true).length) honk();
};
canvas.onlostpointercapture=()=>pointer=null;
canvas.onwheel=e=>{if(playing) zoom=clamp(zoom+e.deltaY*.001,.76,1.65);};

function updateRace(dt) {
  const up=keys.has('KeyW')||keys.has('ArrowUp')||stickY<-.32;
  const down=keys.has('KeyS')||keys.has('ArrowDown')||stickY>.32;
  slowdown=Math.max(0,slowdown-dt);
  const cruise=powers.active==='turbo' ? 14 : up ? 11 : 5.4;
  speed=damp(speed,down ? 1.8 : slowdown>0 ? 3 : cruise,3,dt);
  boost=damp(boost,clamp((speed-7)/4,0,1),5,dt);
  speedEffects(boost);
  ui.speedPanel.classList.toggle('boost',isFast());
  elapsed+=dt;
  distance=Math.min(length,distance+speed*dt);
  if(districtAt(distance)!==district) showDistrict(districtAt(distance));
  // A full run goes from noon to sunset at any riding speed.
  if(!manualLight) hour=12+6*T.MathUtils.smoothstep(distance,180,955);
  // Smooth the lean separately so a second lane change never snaps the frame sideways.
  lean=damp(lean,clamp(lane*2-z,-1.55,1.55),13,dt);
  z=damp(z,lane*2,9.6,dt);
  landing=Math.max(0,landing-dt);
  jumpBuffer=Math.max(0,jumpBuffer-dt);
  approach=Math.max(0,approach-dt*1.05);
  if (jumpTime>=0) {
    jumpTime+=dt;
    if (jumpTime>.95) {
      jumpTime=-1;
      aerial=false;
      landing=.23;
      puff();
      tone(114,.12,.05,'triangle',0,62);
      if(jumpBuffer>0) jump();
    }
  }
  stunt=Math.max(0,stunt-dt);
  call=Math.max(0,call-dt);
  const height=jumpTime<0?0:6.4*jumpTime*(.95-jumpTime);
  // Open quickly during a jump so the trick reads even just before a catch.
  const targetPose=aerial ? 1 : Math.sin(stunt*pi/1.15);
  wingPose=damp(wingPose,targetPose,aerial ? 21 : 14,dt);
  pelican.animate(time,distance,speed,height,wingPose,Math.sin(call*pi/.53),lean);
  const spring=Math.sin(landing*pi/.23);
  pelican.bird.position.y-=spring*.12;
  if(jumpTime>=0) pelican.root.rotation.z+=.12*Math.sin(2*pi*jumpTime/.95);
  pelican.root.position.z=shadow.position.z=z;
  shadow.material.opacity=.25-height*.09;
  powers.update(distance,z,pelican.root.position.y,time,reducedMotion.matches);
  let jumpHint=false, flapHint=false;
  for (const item of pickups) {
    let dx=item.x-distance;
    if (dx < -1.08) {
      if (item.g.visible) { combo=0; updateChain(); }
      place(item,item.index+pickups.length);
      dx=item.x-distance;
    }
    if (!item.g.visible) continue;
    if (item.gold && dx>.05 && dx<Math.min(7.4,speed*.67) && Math.abs(item.z-z)<1) {
      if (jumpTime<0) jumpHint=true;
      else if (!aerial) flapHint=true;
    }
    const attracted=!item.gold && powers.active==='magnet';
    const pull=attracted ? 1-T.MathUtils.smoothstep(dx,.92,6) : 0;
    const fishZ=T.MathUtils.lerp(item.z,z,pull);
    const fishY=(item.gold?2.83:1.12)+.09*Math.sin(time*4+dx);
    item.g.position.set(dx,fishY+pull*height+.65*Math.sin(pull*pi),fishZ);
    item.g.rotation.y=-pi*.39+Math.sin(time*3)*.34;
    item.shadow.position.set(dx,.019,fishZ);
    const inReach=Math.abs(item.z-z)<.86 && (item.gold?height>.68:height<1.1);
    if (Math.abs(dx)<.92 && (attracted || inReach)) collect(item);
  }
  hintJump(jumpHint);
  ui.flap.classList.toggle('ready',flapHint);
  updateHazards();
  for (const m of particles) {
    if (!m.visible) continue;
    const u=m.userData;
    u.velocity.y-=11*dt;
    m.position.addScaledVector(u.velocity,dt);
    m.scale.setScalar(Math.max(0,u.life*2));
    u.life-=dt;
    if (u.life<=0) m.visible=false;
  }
  ui.speed.textContent=Math.round(speed*3.6);
  ui.progress.value=distance;
  ui.meter.textContent=Math.floor(distance)+' m';
  music();
  if (distance>=length) modal('finish');
}

let needsFrame=true;
function resize() {
  needsFrame=true;
  camera.aspect=innerWidth/innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75,Math.sqrt(2600000/(innerWidth*innerHeight))));
  renderer.setSize(innerWidth,innerHeight,false);
}
window.addEventListener('resize',resize);
const cam=new T.Vector3(), look=new T.Vector3(), menuPos=new T.Vector3();
function frameCamera() {
  const portrait=camera.aspect<=.8;
  const scale=portrait ? Math.max(1.7,.88/camera.aspect) : Math.max(1,1.31/camera.aspect);
  const start=playing ? approach*approach*(3-2*approach) : 1;
  const followZ=z*.8;
  const range=zoom*Math.max(1,.57/camera.aspect);
  const horizon=portrait ? 1.77 : 1.93;
  look.set(2.3,horizon,followZ);
  cam.set(-9.85*range,horizon+3.28*range,followZ);
  if (view===1) {
    cam.set(.7,2.2,6*scale*zoom+z);
    look.set(.8,1.52,z);
  } else if(view===2) {
    cam.set(-6*range,6.5*range,7.2*range+z);
    look.set(2.25,1.1,0);
  } else if(view===3) {
    cam.set(1.28,1.88+pelican.root.position.y,z);
    look.set(11,1.1,z);
  } else if(view===4) {
    const radius=6*zoom*scale;
    cam.set(radius*Math.cos(yaw)*Math.cos(elevation),1.43+radius*Math.sin(elevation),z+radius*Math.sin(yaw)*Math.cos(elevation));
    look.set(0,1.43,z);
  }
  menuPos.set(2.38*scale,1.49+.63*scale,5.05*scale);
  if (start>0 && start<1) {
    const a=T.MathUtils.lerp(pi,Math.atan2(menuPos.z,menuPos.x),start);
    const radius=T.MathUtils.lerp(9.35*range,Math.hypot(menuPos.z,menuPos.x),start);
    cam.set(radius*Math.cos(a),T.MathUtils.lerp(cam.y,menuPos.y,start),radius*Math.sin(a));
  } else if (start===1) cam.copy(menuPos);
  look.lerp(menuPos.set(0,1.5,0),start);
  camera.fov=43+(reducedMotion.matches ? 0 : boost*6);
  camera.position.copy(cam);
  camera.lookAt(look);
  const offsetX=portrait ? 0 : -.202*innerWidth*start;
  const offsetY=-(portrait ? .034 : .07)*innerHeight*start;
  camera.setViewOffset(innerWidth,innerHeight,offsetX,offsetY,innerWidth,innerHeight);
}
let last=performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const dt=clamp((now-last)/1000,0,.08);
  last=now;
  if (mode && !needsFrame) return;
  needsFrame=false;
  if (!mode) {
    time+=dt;
    if (playing) updateRace(dt);
    else {
      introDistance+=dt*2.4;
      pelican.animate(time,introDistance,2.4,0,0,0,0);
      pelican.root.position.z=shadow.position.z=0;
      shadow.material.opacity=.25;
    }
    const hideLand = !playing || approach>0 || view===1 || view===2 || (view===4 && Math.sin(yaw)>0);
    updateCoast(time,playing?distance:introDistance,hour,!playing,hideLand,length-distance);
  }
  frameCamera();
  renderer.render(scene,camera);
}
reset(false);
resize();
tick(last);
ui.start.textContent='开始骑行';
ui.start.disabled=false;
