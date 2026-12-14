import * as T from '../vendor/three/three.module.min.js';
import {group,pi,tau} from './model.js';
import {shade} from './coast.js';

const duration=60;
const powers={
  magnet:{name:'磁铁',color:'#ff547d',frequency:587},
  shield:{name:'护盾',color:'#31d6ed',frequency:740},
  turbo:{name:'冲刺',color:'#ffb023',frequency:880}
};

// Paint each badge once and reuse the same artwork in the scene and HUD.
function badge(type) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=160;
  const ctx=canvas.getContext('2d');
  ctx.translate(80,80);
  ctx.lineJoin=ctx.lineCap='round';
  const ink='#103651', paper='#fffced', color=powers[type].color;
  function path(points,fill,stroke,width) {
    ctx.beginPath();
    points.forEach(([x,y])=>ctx.lineTo(x,y));
    ctx.closePath();
    ctx.fillStyle=fill;
    ctx.fill();
    if(!stroke) return;
    ctx.strokeStyle=stroke;
    ctx.lineWidth=width;
    ctx.stroke();
  }
  const corners=Array.from({length:6},(_,i)=>[65*Math.sin(i*pi/3),65*Math.cos(i*pi/3)]);
  path(corners,color,paper,23);
  path(corners,color,ink,12);
  path(corners.map(([x,y])=>[x*.8,y*.8]),ink);
  if(type==='magnet') {
    ctx.rotate(.48);
    ctx.beginPath();
    ctx.moveTo(-21,-21);
    ctx.lineTo(-21,6);
    ctx.arc(0,6,21,pi,0,true);
    ctx.lineTo(21,-21);
    ctx.strokeStyle=color;
    ctx.lineWidth=15;
    ctx.lineCap='butt';
    ctx.stroke();
    ctx.fillStyle=paper;
    for(const x of [-21,21]) ctx.fillRect(x-7.5,-24,15,12);
  } else if(type==='shield') {
    path([[-28,-20],[0,-31],[28,-20],[23,12],[0,32],[-23,12]],color,paper,5);
    path([[0,-22],[20,-15],[16,9],[0,23]],paper);
  } else {
    path([[5,-34],[-25,6],[-3,6],[-12,34],[27,-10],[6,-10],[17,-34]],color,paper,4);
  }
  return canvas;
}

function createEffects(scene) {
  const effects=group(scene);
  const shield=new T.Mesh(new T.SphereGeometry(1,28,20),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying float rim;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        rim=1.-max(0.,dot(normalize(normalMatrix*normal),normalize(-p.xyz)));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float rim;
      void main(){
        gl_FragColor=vec4(.04,.89,1.,.04+.83*pow(rim,2.));
        #include <colorspace_fragment>
      }`
  }));
  shield.scale.set(1.9,1.74,1.25);
  shield.position.y=1.55;
  effects.add(shield);
  const pulse=new T.Mesh(new T.RingGeometry(.94,1,40),new T.MeshBasicMaterial({
    color:powers.magnet.color,transparent:true,depthWrite:false,side:T.DoubleSide
  }));
  pulse.rotation.x=-pi/2;
  pulse.position.y=.08;
  effects.add(pulse);
  const jets=group(effects);
  const shape=new T.ConeGeometry(.085,1,8);
  for(const side of [-1,1]) {
    for(let i=0;i<3;i++){
      const m=new T.Mesh(shape,new T.MeshBasicMaterial({color:i%2?0xff972a:0xffea79}));
      m.position.set(-1.3,.39+i*.14,side*(.22+i*.075));
      m.rotation.z=pi/2;
      jets.add(m);
    }
  }
  return (type,time,z,height,reduced)=>{
    effects.visible=!!type;
    if(!type) return;
    effects.position.set(0,height,z);
    shield.visible=type==='shield';
    pulse.visible=type==='magnet';
    jets.visible=type==='turbo';
    if(pulse.visible) {
      const t=reduced ? .45 : time%1;
      pulse.scale.setScalar(2.35-1.82*t);
      pulse.material.opacity=.72*Math.sin(t*pi);
    }
    if(jets.visible) jets.children.forEach((m,i)=>{
      m.scale.y=reduced?1:1.4+.44*Math.sin(i*4+time*21);
      m.position.x=-.82-m.scale.y/2;
    });
  };
}

export function createPowers(scene,onPickup) {
  const status=document.querySelector('#power');
  const remaining=document.querySelector('#powerDistance');
  const label=document.querySelector('#powerName');
  const displayIcon=status.querySelector('canvas').getContext('2d');
  const materials={};
  for(const type of Object.keys(powers)) {
    const icon=badge(type);
    document.querySelector('[data-power="'+type+'"]').prepend(icon);
    const texture=new T.CanvasTexture(icon);
    texture.colorSpace=T.SRGBColorSpace;
    materials[type]=new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false});
  }
  // Only one pair can be within the near field at a time.
  const pair=group(scene);
  const markers=[0,1].map(()=>{
    const marker=group(pair);
    const face=new T.Sprite(materials.magnet);
    face.scale.setScalar(1.3);
    marker.add(face);
    shade(marker,0,0,.41,.49,.21);
    const pad=new T.Mesh(new T.RingGeometry(.36,.47,24),new T.MeshBasicMaterial({transparent:true,depthWrite:false}));
    pad.rotation.x=-pi/2;
    pad.position.y=.024;
    marker.add(pad);
    return {marker,face,pad};
  });
  const effects=createEffects(scene);
  let offers,index,active,until;
  function clear() {
    active=null;
    status.hidden=true;
    effects(null);
  }
  function reset(next) {
    clear();
    pair.visible=false;
    offers=next;
    index=0;
  }
  function take(type,x) {
    active=type;
    until=x+duration;
    const info=powers[type];
    status.style.setProperty('--power',info.color);
    displayIcon.clearRect(0,0,80,80);
    displayIcon.drawImage(materials[type].map.image,0,0,80,80);
    label.textContent=info.name;
    status.hidden=false;
    onPickup(info.frequency);
  }
  function update(distance,z,height,time,reduced) {
    if(active && distance>=until) clear();
    const offer=offers[index];
    const dx=offer ? offer.x-distance : Infinity;
    pair.visible=dx<48;
    if(pair.visible) {
      pair.position.x=dx;
      markers.forEach(({marker,face,pad},i)=>{
        const choice=offer.choices[i];
        marker.position.z=choice.lane*2;
        face.material=materials[choice.type];
        face.position.y=1.78+(reduced?0:.09*Math.sin(4*time+i));
        face.material.opacity=Math.min(1,(48-dx)/9);
        pad.material.color.set(powers[choice.type].color);
        pad.material.opacity=face.material.opacity*.86;
      });
      // Use the actual lane at crossing. A jump cannot accidentally skip a badge.
      if(dx<=0) {
        const picked=offer.choices.find(choice=>Math.abs(z-choice.lane*2)<.94);
        if(picked) take(picked.type,offer.x);
        index++;
        pair.visible=false;
      }
    }
    if(active) {
      const left=until-distance;
      remaining.textContent=Math.ceil(left)+' m';
      status.style.setProperty('--left',left/duration);
    }
    effects(active,time,z,height,reduced);
  }
  return {reset,update,clear,get active(){return active;}};
}
