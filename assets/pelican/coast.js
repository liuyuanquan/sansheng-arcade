import * as T from '../vendor/three/three.module.min.js';
import {route} from './route.js';
import {group,mesh,box,oval,bar,batch,pi,tau} from './model.js';

const cream = 0xfff3cd, red = 0xf24d35, navy = 0x214766;
const mod = T.MathUtils.euclideanModulo;
const rock = new T.IcosahedronGeometry(1,0);
const hill = new T.IcosahedronGeometry(1,1);
const plane = new T.CircleGeometry(1,24);
export function shade(parent,x,z,w,h,alpha) {
  const m = mesh(parent,plane,navy,x,.012,z);
  m.rotation.x=-pi/2;
  m.scale.set(w,h,1);
  m.material=new T.MeshBasicMaterial({color:0x563a43,transparent:true,opacity:alpha,depthWrite:false});
  return m;
}

function lighthouse(g) {
  mesh(g,new T.CylinderGeometry(1.09,1.59,8,14),cream,0,4,0);
  for (const y of [2.3,5.6]) {
    mesh(g,new T.CylinderGeometry(1.56-y/16,1.66-y/16,1.4,14),red,0,y,0);
  }
  for (const y of [1,3.8,7]) box(g,navy,0,y,1.6-y/16,.39,.7,.1);
  mesh(g,new T.CylinderGeometry(1.56,1.56,.31,16),navy,0,8.1,0);
  mesh(g,new T.CylinderGeometry(.91,.91,1.66,10),0xffda64,0,8.98,0);
  for (let i=0;i<8;i++) {
    const x=Math.sin(i*pi/4),z=Math.cos(i*pi/4);
    bar(g,navy,[x,8,z],[x,9.86,z],.062);
  }
  mesh(g,new T.ConeGeometry(1.43,1.42,12),red,0,10.38,0);
  bar(g,navy,[0,11,0],[0,12.4,0],.052);
  box(g,red,.49,12.1,0,.98,.51,.08);
  for (let i=0;i<8;i++) {
    const x=Math.sin(i*pi/4),z=Math.cos(i*pi/4);
    mesh(g,rock,i%2 ? 0x768796 : 0x525e76,x*2,-.12,z*1.6).scale.set(1.8,1.67,2);
  }
}

function boat(g) {
  mesh(g,new T.CylinderGeometry(2,1.56,.72,8),red,0,.15).scale.z=.47;
  box(g,cream,0,.53,0,3.39,.24,1.11);
  bar(g,navy,[0,0,0],[0,5,0],.065);
  for (const s of [-1,1]) {
    const path = new T.Shape();
    path.moveTo(.135*s,1);
    path.lineTo(1.76*s,1);
    path.lineTo(.135*s,s===1?4.92:4.12);
    mesh(g,new T.ShapeGeometry(path),s===1 ? cream : 0xffb424).material.side=T.DoubleSide;
  }
}

function scenery(scene) {
  let seed=157;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const islands=group(scene);
  for (let i=0;i<36;i++) {
    const a=i*tau/36, h=rand()*16;
    const m=mesh(islands,hill,i%3 ? 0x547f9b : 0x397f89,Math.sin(a)*96,-6,Math.cos(a)*96);
    m.scale.set(10+rand()*16,h+6,19);
  }
  const clouds=group(scene);
  for (let i=0;i<19;i++) {
    const a=i*tau/19, h=rand()*13+10;
    const c=group(clouds,Math.sin(a)*62,h,Math.cos(a)*62);
    c.rotation.y=a;
    for(let j=-2;j<=2;j++) {
      mesh(c,hill,0xfff8e5,j*3,rand(),0).scale.set(4,1+(2-Math.abs(j))*rand()*1.95,3);
    }
  }
  batch(clouds);
  batch(islands);
  const towers = [], boats=[], gulls=[];
  for(let i=0;i<3;i++) {
    const g=group(scene,0,-.47,-29-i*7);
    lighthouse(g);
    batch(g);
    towers.push(g);
  }
  for (let i=0;i<5;i++) {
    const g=group(scene,0,-.92,-16-rand()*12);
    boat(g);
    g.rotation.y=rand()-.65;
    boats.push(g);
  }
  for(let i=0;i<8;i++) {
    const g=group(scene);
    for (const s of [-1,1]) {
      const wing=group(g);
      oval(wing,cream,0,0,s*.41,.155,.065,.49);
      oval(wing,navy,0,-.092,s*.895,.103,.047,.231).rotation.x=s*.42;
    }
    gulls.push(g);
  }
  const updateRoute=route(scene);
  const road=group(scene);
  const surface=box(road,0xeec599,0,-.24,0,240,.48,7.5);
  surface.material=surface.material.clone();
  const sand=new T.Color(0xeec599), deck=new T.Color(0x989ca6);
  for (const s of [-1,1]) {
    box(road,cream,0,.005,s*3.2,230,.008,.085);
    box(road,0xf0a16e,0,.002,s*3.5,230,.006,.41);
  }
  const posts=group(scene);
  for (let i=-18;i<28;i++) {
    const x=i*3.5;
    for(const s of [-1,1]) box(posts,cream,x,.004,s,1.33,.008,.085);
    box(posts,0xcc9b7d,x,.002,0,.021,.004,7.5);
    box(posts,cream,x,.32,-3.61,.19,.67,.2);
    box(posts,red,x,.5,-3.61,.2,.14,.21);
    box(posts,navy,x,.682,-3.61,.222,.08,.222);
  }
  box(road,cream,0,.35,-3.62,180,.115,.12);
  for (let i=0;i<340;i++) {
    box(posts,i%2 ? 0xe8b784 : cream,rand()*80-30,.009,rand()*6.38-3.19,rand()*.098+.025,.002,.029);
  }
  batch(road);
  batch(posts);
  return (time,distance,menu,hideLand) => {
    updateRoute(distance,menu,hideLand);
    const bridge=menu?0:T.MathUtils.smoothstep(distance,488,505)-T.MathUtils.smoothstep(distance,740,757);
    surface.material.color.copy(sand).lerp(deck,bridge);
    const d = menu ? 0 : distance;
    clouds.rotation.y = time*.006;
    posts.position.x = -mod(distance,3.5);
    towers.forEach((g,i) => {
      const x=menu ? [-25,63,151][i] : [816,915,997][i]-d;
      g.visible=x>-85 && x<112;
      g.position.x=x;
      g.position.z=menu ? -29-i*7 : -13-i*1.5;
    });
    boats.forEach((g,i) => {
      g.position.x=mod(i*35-d+62+Math.sin(time*.2)*3,175)-61;
      g.position.z= -20-5*Math.sin(i*1.71);
      g.position.y=-.91+.16*Math.sin(time*2+i);
      g.rotation.z=.06*Math.sin(time+i);
    });
    gulls.forEach((g,i) => {
      g.position.set(16*Math.cos(i*15+time*.21)+6,5+i*.32+Math.sin(i+time*1.5)*.42,-16+Math.sin(i*15+time*.21)*8);
      g.rotation.y=-i*15-time*.21-pi/2;
      g.children.forEach((w,j) => w.rotation.x=(j?1:-1)*Math.sin(time*4+i)*.44);
    });
  };
}

function finishLine(scene) {
  const gate=group(scene);
  for (const side of [-1,1]) {
    box(gate,red,0,2.7,3.33*side,.19,5.4,.19);
    oval(gate,0xffbc26,0,5.4,3.33*side,.23,.23,.23);
  }
  for (let row=0;row<2;row++) {
    for (let col=0;col<20;col++) {
      const c=(col+row)%2 ? cream : navy;
      const z=(col-9.5)*.33;
      box(gate,c,0,5-row*.33,z,.1,.33,.33);
      box(gate,c,row*.33,.02,z,.33,.01,.33);
    }
  }
  batch(gate);
  return gate;
}

const vertexShader = `
varying vec3 point;
void main(){
  point=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;

export function coast(scene) {
  const update = scenery(scene);
  const finish = finishLine(scene);
  const hemi=new T.HemisphereLight(0xfffaff,0xffd9c0,2);
  const sun=new T.DirectionalLight(0xffeee0,2);
  sun.position.set(6,10,4);
  scene.add(hemi,sun);
  scene.fog=new T.FogExp2(0xffeed9,.014);
  const colors=[
    // upper sky, horizon, sea, sunlight, sky fill, sun height
    [0x162453,0x875477,0x104873,0xffcca1,0x98bbff,.24],
    [0x578ed9,0xffad8e,0x237fa7,0xff914f,0xffdddf,.096],
    [0x008fec,0xfff5d8,0x08afc5,0xfff0cc,0xfffaff,.22],
    [0xa076c3,0xff9060,0x496992,0xff9c55,0xffc2ba,.106],
  ];
  const uniforms={sunDir:{value:new T.Vector3()}};
  for(const k of ['sky','horizon','water']) uniforms[k]={value:new T.Color()};
  for(const k of ['time','distance','night','height']) uniforms[k]={value:0};
  const sky=new T.Mesh(new T.SphereGeometry(166,40,24),new T.ShaderMaterial({
    uniforms,side:T.BackSide,vertexShader,depthWrite:false,
    fragmentShader:`
    varying vec3 point;
    uniform vec3 sky,horizon,sunDir;
    uniform float night,height;
    void main(){
      vec3 d=normalize(point-cameraPosition);
      float k=clamp(d.y*2.85,0.,1.);
      vec3 c=mix(horizon,sky,pow(k,.65));
      float r=length(d-sunDir);
      c+=vec3(.51,.29,.1)*exp(-r*6.)*(1.-night);
      c=mix(c,vec3(1.,.98,.74),1.-smoothstep(.066,.068,r));
      vec2 cell=vec2(atan(d.x,d.z),d.y)*124.;
      float id=fract(sin(dot(floor(cell),vec2(34.84,57.11)))*2324.);
      c+=night*step(.952,id)*(1.-smoothstep(.02,.13,length(fract(cell)-.5)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }));
  const sea=new T.Mesh(new T.PlaneGeometry(260,260),new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader:`
    varying vec3 point;
    uniform vec3 water,horizon,sunDir;
    uniform float time,distance,night;
    void main(){
      vec2 p=point.xz;
      float depth=length(point-cameraPosition);
      p.x+=distance;
      float w=sin(5.*p.y+2.*sin(p.x*1.6+time)+time*2.)+
         .8*sin(9.*p.y+sin(p.x*3.-time)+.4*time)+.5*sin(3.*p.x-2.*time+p.y*13.);
      vec3 c=water*mix(1.34,.68,smoothstep(4.,55.,depth));
      c+=.048*step(.76,w);
      c=mix(c,vec3(1.),.77*smoothstep(1.84,1.96,w)*(1.-night*.69));
      float glint=abs(normalize(point-cameraPosition).z-sunDir.z);
      c+=vec3(.95,.58,.24)*step(1.3,w)*exp(-glint*12.);
      gl_FragColor=vec4(mix(c,horizon,smoothstep(26.,112.,depth)),1.);
      #include <colorspace_fragment>
    }`
  }));
  sea.rotation.x=-pi/2;
  sea.position.y=-.92;
  scene.add(sky,sea);
  const sample = new T.Color();
  return (time,distance,hour,menu,hideLand,remaining) => {
    update(time,distance,menu,hideLand);
    finish.visible = !menu && remaining<80;
    finish.position.x = remaining;
    const a=Math.floor(hour/6)%4, b=(a+1)%4, t=hour/6%1;
    const mix=(c,i)=>c.setHex(colors[a][i]).lerp(sample.setHex(colors[b][i]),t);
    mix(uniforms.sky.value,0);
    mix(uniforms.horizon.value,1);
    mix(uniforms.water.value,2);
    scene.fog.color.copy(uniforms.horizon.value);
    mix(sun.color,3);
    mix(hemi.color,4);
    const night=Math.max(0,1-Math.min(hour,24-hour)/6);
    uniforms.night.value=night;
    uniforms.height.value=T.MathUtils.lerp(colors[a][5],colors[b][5],t);
    const turn=menu ? 0 : T.MathUtils.smoothstep(distance,30,760);
    const azimuth=T.MathUtils.lerp(-2.43,-Math.min(.38,.26*innerWidth/innerHeight),turn);
    uniforms.sunDir.value.set(Math.cos(azimuth),uniforms.height.value,Math.sin(azimuth)).normalize();
    uniforms.time.value=time;
    uniforms.distance.value=distance;
    hemi.intensity=1.8-night*.32;
    sun.intensity=2.26-night*1.55;
    hemi.groundColor.setHex(0xffd5ba).lerp(sample.setHex(0x504b8c),night);
  };
}
