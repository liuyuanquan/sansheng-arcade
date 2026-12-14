import * as T from '../vendor/three/three.module.min.js';
import {group,box,mesh,bar,pi} from './model.js';

export const districts=['阳光沙滩','海滨小镇','跨海大桥','落日灯塔'];
export const districtAt=metres=>T.MathUtils.clamp(Math.floor(metres/250),0,3);

const cream=0xfff6df, navy=0x1c4660, teal=0x089e9f, coral=0xfb5935, honey=0xffb323;
const rock=new T.IcosahedronGeometry(1,0);
const leaf=new T.IcosahedronGeometry(1,1);
const cap=new T.ConeGeometry(1,1,8);
const wedge=new T.ConeGeometry(1,1,8,1,false,0,pi/4);
const paint=new T.MeshStandardMaterial();

// The decorations are static within each 25 m tile. Instance by shape, using
// per-instance paint so all the different façades share the same draw calls.
function bake(g) {
  const shapes=new Map();
  g.updateMatrixWorld(true);
  g.traverse(m=>{
    if(!m.isMesh) return;
    if(!shapes.has(m.geometry)) shapes.set(m.geometry,[]);
    shapes.get(m.geometry).push(m);
  });
  g.clear();
  for(const [geometry,parts] of shapes) {
    const set=new T.InstancedMesh(geometry,paint,parts.length);
    parts.forEach((part,i)=>{
      set.setMatrixAt(i,part.matrixWorld);
      set.setColorAt(i,part.material.color);
    });
    set.computeBoundingSphere();
    g.add(set);
  }
}

function palm(g,x,z) {
  const p=group(g,x,0,z);
  for(let i=0;i<9;i++) {
    const trunk=mesh(p,rock,i%2 ? 0xb96639 : 0xba7943,0,.52*i,Math.sin(i*.36)*.45);
    trunk.scale.set(.29-i*.009,.57,.29-i*.009);
  }
  for(let k=0;k<8;k++) {
    const frond=group(p,0,4.26,.13);
    frond.rotation.y=k*pi/4;
    for(let i=0;i<4;i++) {
      const seg=mesh(frond,rock,k%2 ? 0x349e69 : 0x80c63c,i*.52,Math.sin(i*.86)*.59,0);
      seg.rotation.z=.81-i*.5+(k%2)*.32;
      seg.scale.set(.54,.13,.48-i*.041);
    }
  }
}

function umbrella(g,x,z,c) {
  const p=group(g,x,0,z);
  bar(p,cream,[0,0,0],[0,2.7,0],.043);
  for(let i=0;i<8;i++) {
    const panel=mesh(p,wedge,i%2?cream:c,0,2.26,0);
    panel.scale.set(1.6,.76,1.6);
    panel.rotation.y=i*pi/4;
  }
  mesh(p,rock,honey,0,2.68,0).scale.setScalar(.115);
  box(p,c,-.3,.045,-.4,2.2,.04,.95).rotation.y=.15;
}

function beach(g,variant) {
  box(g,0xffda90,12.5,-.54,10,25,1.06,12.5);
  for(let i=0;i<10;i++) {
    const h=1+Math.sin(i*2+variant);
    mesh(g,leaf,i%2?0x57ac59:0x89c952,i*2.5,-1,13+h).scale.set(4,2+h*2.4,4);
    mesh(g,leaf,i%2?0x40b375:0xa0cf47,i*2.5,-.16,4.85+h).scale.set(1.35,.54+h*.23,.9);
    for(let k=0;k<4;k++) mesh(g,rock,k%2?cream:honey,i*2.5+k*.45,.19+.09*Math.cos(k+i),4.13).scale.set(.09,.11,.09);
  }
  palm(g,2+variant*2,5.5);
  palm(g,13+variant*3,6.2);
  umbrella(g,8,6.7,variant?teal:coral);
  umbrella(g,20,7,variant?honey:0xff6c8b);
}

function shop(g,x,wall,accent,stories) {
  const h=3+stories*2.4;
  const p=group(g,x,0,8.8);
  box(p,wall,0,h/2,0,5.7,h,5.5);
  box(p,cream,0,h-.15,0,6,.26,5.86);
  for (const s of [-1,1]) {
    box(p,accent,0,h+.58,s*1.46,6.28,.27,3.34).rotation.x=s*.4;
    for(let j=0;j<stories;j++) {
      const y=4.04+j*2.4;
      box(p,cream,s*1.32,y,-2.8,1.53,1.75,.13);
      box(p,navy,s*1.32,y,-2.9,1.22,1.46,.1);
      box(p,cream,s*1.32,y,-2.98,.078,1.45,.08);
      box(p,cream,-2.88,y,s*1.28,.14,1.68,1.55);
      box(p,teal,-2.97,y,s*1.28,.09,1.44,1.22);
      box(p,accent,-3.06,y-.8,s*1.28,.29,.15,1.68);
    }
    box(p,navy,s*1.23,1.35,-2.81,2.08,2.5,.14);
    box(p,cream,s*1.23,1.35,-2.94,.095,2.5,.12);
  }
  for(let i=-4;i<=4;i++) {
    const c=i%2?accent:cream;
    box(p,c,i*.57,2.78,-3.34,.57,.11,1.42).rotation.x=-.36;
    box(p,c,i*.57,2.46,-3.97,.57,.28,.095);
  }
  box(p,cream,1.83,h+1.24,.81,.69,1.64,.75);
  box(p,accent,1.83,h+2.07,.81,.82,.16,.91);
}

function town(g,variant) {
  box(g,0xe7bb91,12.5,-.5,10,25,.98,12.5);
  const colors=variant?[0xf88c69,0xffdf93,0xa4dfd3]:[0xffdd79,0x8ecad9,0xffeee6];
  for(let i=0;i<3;i++) shop(g,3.4+i*8,colors[i],[teal,coral,0x355c85][i],(i+variant)%2+1);
  for(const x of [7.3,15.3,23.2]) {
    box(g,0xad5a36,x,.28,4.84,.94,.56,.94);
    bar(g,0x944f30,[x,.3,4.84],[x,2.14,4.84],.1);
    mesh(g,leaf,0x48ac63,x,2.24,4.84).scale.set(.93,1.1,.91);
  }
}

function bridge(g,side,variant,end=false) {
  const z=4.08*side;
  const steel=0xe7452c;
  if(!end) {
    box(g,steel,12.5,.82,z,25,.14,.16);
    box(g,navy,12.5,.18,z,25,.19,.25);
    for(let j=0;j<25;j++) box(g,steel,j,.46,z,.075,.89,.075);
  }
  if(!variant) {
    box(g,steel,0,5.4,z,.85,13.6,.69);
    for(const y of [1,10.9,11.6]) box(g,cream,0,y,z,.9,.24,.79);
    box(g,navy,0,12.3,z,.96,.23,.84);
    mesh(g,rock,honey,0,12.6,z).scale.setScalar(.29);
    if(side<0) {
      box(g,steel,0,10.4,0,.63,.88,8.12);
      box(g,steel,0,8.56,0,.46,.43,8.12);
      for(let j=0;j<8;j++) bar(g,steel,[0,8.6,-4+j],[0,10,-3+j],.085);
    }
  }
  if(end) return;
  const cable=x=>2.05+9.65*((variant?x:25-x)/25)**2;
  for(let j=0;j<10;j++) {
    const x=j*2.5;
    bar(g,steel,[x,cable(x),z],[x+2.5,cable(x+2.5),z],.095);
    box(g,cream,x,(cable(x)+.8)/2,z,.064,cable(x)-.8,.064);
  }
}

function headland(g,variant) {
  box(g,0xc8a754,12.5,-.51,10,25,1,12.5);
  for(let j=0;j<12;j++) {
    const x=j*2.1;
    const height=2.4+1.4*Math.sin(j+variant);
    mesh(g,rock,0x735c74,x,.08,11).scale.set(4,height*1.6,4);
    mesh(g,leaf,0x79934b,x,-.5,6.4).scale.set(2,1.3,2.1);
    for(let i=0;i<4;i++) {
      const y=.39+.17*Math.sin(i*3+j);
      mesh(g,rock,i%2 ? 0xf798a8 : 0xaa6ada,x+i*.43,y,4.6).scale.set(.15,y,.16);
    }
  }
  for(const x of [4,15,17,21]) {
    mesh(g,cap,0x285d55,x,2,6.6).scale.set(.76,4+Math.sin(x+variant)*2,.8);
  }
  for(const x of [1,13.5]) {
    bar(g,navy,[x,0,4.22],[x,3.6,4.22],.076);
    box(g,navy,x,.28,4.22,.32,.58,.32);
    box(g,0xffe699,x,3.76,4.22,.38,.61,.38);
    mesh(g,cap,navy,x,4.18,4.22).scale.set(.42,.39,.42);
  }
}

function tile(index,variant) {
  const land=new T.Group(), water=new T.Group();
  if(index===0) beach(land,variant);
  if(index===1) town(land,variant);
  if(index===2) {
    bridge(land,1,variant);
    bridge(water,-1,variant);
  }
  if(index===3) headland(land,variant);
  if(index!==2) {
    for(let i=0;i<12;i++) {
      mesh(water,rock,i%2?0x738296:0x465f73,i*2.09,-.99,-4.83).scale.set(1.49,.69,.93);
    }
  }
  if(index===1) {
    box(water,0xa56a42,6,-.32,-8,2.8,.25,9);
    for(const x of [4.8,7.2]) for(const z of [-5,-9,-12]) {
      box(water,navy,x,-.26,z,.21,1.89,.21);
      box(water,cream,x,.59,z,.24,.23,.24);
    }
    umbrella(water,6,-9,variant?coral:teal);
  }
  bake(land);
  bake(water);
  return {land,water};
}

export function route(scene) {
  const tiles=districts.map((_,i)=>[tile(i,0),tile(i,1)]);
  // Share geometry and materials across the route. Only nearby tiles are drawn.
  const sections=Array.from({length:48},(_,i)=>{
    const x=(i-3)*25;
    const proto=tiles[districtAt(x)][Math.abs(x/25)%2];
    const section=group(scene);
    if (x===750) {
      bridge(section,1,0,true);
      bridge(section,-1,0,true);
      bake(section);
    }
    const land=proto.land.clone();
    section.add(land,proto.water.clone());
    return {x,section,land};
  });
  return (distance,menu,hideLand)=>{
    for(const {x,section,land} of sections) {
      const dx=x-distance;
      section.visible=!menu && dx>-77 && dx<103;
      if (!section.visible) continue;
      section.position.x=dx;
      land.visible=!hideLand || dx>12;
    }
  };
}
