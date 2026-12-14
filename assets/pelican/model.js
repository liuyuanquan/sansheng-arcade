import * as T from '../vendor/three/three.module.min.js';

export const pi = Math.PI, tau = 2 * pi;
const materials = new Map();
const sphere = new T.SphereGeometry(1, 20, 14);
const cube = new T.BoxGeometry();
const rod = new T.CylinderGeometry(1, 1, 1, 10);
const up = new T.Vector3(0, 1, 0), axis = new T.Vector3();

export function group(parent, x=0, y=0, z=0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x,y,z);
  return g;
}

export function mesh(parent, shape, color, x=0, y=0, z=0) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({color}));
  const m = new T.Mesh(shape, materials.get(color));
  m.position.set(x,y,z);
  parent.add(m);
  return m;
}

export function oval(p,c,x,y,z,w,h,d) {
  const m = mesh(p,sphere,c,x,y,z);
  m.scale.set(w,h,d);
  return m;
}

export function box(p,c,x,y,z,w,h,d) {
  const m = mesh(p,cube,c,x,y,z);
  m.scale.set(w,h,d);
  return m;
}

export function connect(m,a,b,r) {
  axis.subVectors(b,a);
  m.scale.set(r,axis.length(),r);
  m.quaternion.setFromUnitVectors(up,axis.normalize());
  m.position.lerpVectors(a,b,.5);
}

export function bar(p,c,a,b,r) {
  const m = mesh(p,rod,c);
  connect(m,new T.Vector3(...a),new T.Vector3(...b),r);
  return m;
}

export function ring(p,c,x,y,z,r,t) {
  return mesh(p,new T.TorusGeometry(r,t,8,48),c,x,y,z);
}

// Batch repeated parts of the scenery into one draw per shape and material.
export function batch(parent) {
  const sets = new Map();
  parent.updateWorldMatrix(true,true);
  const inverse = parent.matrixWorld.clone().invert();
  parent.traverse(m => {
    if (!m.isMesh) return;
    const key = m.geometry.id + ':' + m.material.id;
    if (!sets.has(key)) sets.set(key,[]);
    sets.get(key).push(m);
  });
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const first = list[0];
    const instances = new T.InstancedMesh(first.geometry,first.material,list.length);
    list.forEach((m,i) => {
      instances.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld));
      m.removeFromParent();
    });
    parent.add(instances);
  }
}

const ink = 0x192e46, white = 0xfff9e7, coral = 0xf43927, mint = 0x00a59e;
const gold = 0xffb522, steel = 0xb6d9d8, leather = 0x75392d;

function bicycle(root) {
  const wheels = [-.76,.76].map(x => {
    const wheel = group(root,x,.54);
    ring(wheel,ink,0,0,0,.484,.056);
    ring(wheel,white,0,0,0,.449,.034);
    ring(wheel,steel,0,0,0,.413,.012);
    for (let i=0;i<10;i++) {
      const t = pi*i/10;
      const u = .411*Math.cos(t), v = .411*Math.sin(t);
      bar(wheel,steel,[-u,-v,0],[u,v,0],.008);
    }
    bar(wheel,ink,[0,0,-.12],[0,0,.12],.055);
    oval(wheel,gold,0,.31,0,.035,.069,.022);
    batch(wheel);
    return wheel;
  });
  const frame = group(root);
  const crank = [0,.43,0], seat = [-.22,1.08,0], stem = [.55,1.06,0];
  for (const s of [-1,1]) {
    const rear = [-.76,.54,s*.083];
    bar(frame,mint,rear,seat,.027);
    bar(frame,mint,rear,crank,.023);
    bar(frame,mint,[.76,.54,s*.08],stem,.039);
    bar(frame,leather,[.54,1.35,s*.24],[.38,1.37,s*.34],.047);
    oval(frame,gold,.76,.54,s*.12,.039,.039,.024);
  }
  bar(frame,mint,crank,seat,.05);
  bar(frame,mint,crank,stem,.058);
  bar(frame,mint,seat,stem,.039);
  bar(frame,white,[.22,.68,0],[.34,.815,0],.06);
  bar(frame,steel,seat,[-.26,1.23,0],.031);
  oval(frame,leather,-.24,1.205,0,.23,.073,.16);
  bar(frame,steel,stem,[.49,1.36,0],.036);
  bar(frame,steel,[.54,1.35,-.27],[.54,1.35,.27],.03);
  oval(frame,gold,.52,1.42,.19,.077,.06,.077);
  oval(frame,ink,.52,1.48,.19,.029,.025,.029);
  oval(frame,ink,.64,1.16,0,.102,.104,.104);
  oval(frame,0xffe287,.702,1.16,0,.067,.088,.088);
  ring(frame,ink,0,.43,.102,.144,.022);
  bar(frame,ink,[-.76,.59,.1],[0,.574,.1],.012);
  bar(frame,ink,[-.76,.49,.1],[0,.29,.1],.012);
  bar(frame,steel,[0,.43,-.22],[0,.43,.22],.05);
  // Rolled picnic blanket on the rear rack.
  box(frame,leather,-.85,1.125,0,.52,.045,.35);
  for (const s of [-1,1]) {
    bar(frame,steel,[-.76,.54,.1*s],[-1.02,1.13,.15*s],.017);
    bar(frame,leather,[-.88,1.29,-.25*s],[-.88,1.29,-.16*s],.143);
    oval(frame,gold,-.88,1.29,s*.265,.124,.124,.034);
    ring(frame,white,-.88,1.29,s*.292,.069,.012);
  }
  bar(frame,gold,[-.88,1.29,-.21],[-.88,1.29,.21],.14);
  batch(frame);
  return wheels;
}

function scarf(parent) {
  const cloth = group(parent,-.36,2.035,0);
  const segments = [];
  for (let i=0;i<17;i++) {
    segments.push(box(cloth,i===12 || i===14 ? white : coral,0,0,0,.13,.152,.056));
  }
  return (time,speed) => {
    let x=0, y=0;
    segments.forEach((m,i) => {
      const angle = .25*Math.sin(time*7-i*.54) + .39/(1+speed) - .095;
      m.rotation.z = angle;
      m.position.set(x-.04,y,Math.sin(i*.57-time*4)*i*.005);
      x -= .084*Math.cos(angle);
      y -= .084*Math.sin(angle);
    });
  };
}

export function rider(scene) {
  const root = group(scene);
  const wheels = bicycle(root);
  const bird = group(root);
  const trunk = group(bird);
  oval(trunk,white,-.19,1.66,0,.55,.48,.44).rotation.z=.29;
  oval(trunk,white,.01,1.92,0,.307,.43,.309).rotation.z=-.3;
  for (let i=-1;i<=1;i++) {
    oval(trunk,ink,-.67,1.645,i*.106,.28,.082,.078).rotation.z=-.29;
  }
  oval(trunk,coral,.005,2.02,0,.376,.136,.377);
  oval(trunk,coral,-.32,2.05,0,.15,.134,.16);
  batch(trunk);
  const wave = scarf(bird);
  const head = group(bird,.11,2.41);
  oval(head,white,0,0,0,.487,.478,.449);
  const jaw = group(head,.285,-.07);
  oval(jaw,0xff9827,.365,-.126,0,.507,.216,.231).rotation.z=.105;
  oval(jaw,0xffbd44,.352,-.18,0,.432,.172,.211).rotation.z=.13;
  oval(head,0x93391c,.70,-.072,0,.492,.049,.227);
  oval(head,0xffbb28,.68,-.013,0,.542,.097,.25);
  oval(head,0xff8523,1.165,-.045,0,.079,.091,.092);
  const eyes = [];
  for (const s of [-1,1]) {
    oval(head,0xda6925,.601,.061,s*.142,.05,.018,.02);
    oval(head,0xff9a71,.17,-.115,s*.402,.091,.051,.028);
    const eye = group(head,.263,.054,s*.369);
    eyes.push(eye);
    oval(eye,ink,0,0,0,.059,.087,.047);
    oval(eye,0xffffff,.018,.032,s*.034,.018,.022,.014);
    bar(head,ink,[-.21,.205,s*.442],[-.065,-.21,s*.401],.027);
    bar(head,ink,[-.065,-.21,s*.401],[-.03,-.39,s*.24],.026);
    oval(head,gold,-.083,-.164,s*.418,.048,.048,.022);
  }
  // Two-tone cycling cap with a painted stripe and pin.
  oval(head,ink,-.034,.212,0,.54,.115,.488);
  oval(head,mint,-.046,.26,0,.539,.337,.505);
  oval(head,mint,.323,.216,0,.342,.055,.388);
  oval(head,white,-.046,.268,0,.548,.342,.135);
  oval(head,gold,-.046,.272,0,.551,.346,.072);
  oval(head,gold,-.048,.61,0,.067,.04,.067);
  for (const s of [-1,1]) {
    oval(head,white,-.085,.344,s*.484,.104,.104,.028);
    oval(head,coral,-.085,.344,s*.508,.064,.064,.024);
  }

  const legs = [-1,1].map(s => {
    const wing = group(bird,-.31,1.85,s*.36);
    oval(wing,0xe3e9df,.212,-.143,0,.348,.192,.123).rotation.z=-.48;
    for (let i=0;i<3;i++) {
      oval(wing,ink,.47+i*.048,-.37+i*.068,0,.213,.06,.092).rotation.z=-.44;
    }
    oval(wing,white,.162,-.126,s*.027,.334,.184,.129).rotation.z=-.47;
    const foot = group(root);
    oval(foot,0xff9025,.059,0,0,.175,.065,.093);
    box(foot,ink,0,-.076,0,.195,.054,.169);
    const hip = new T.Vector3(-.22,1.39,s*.265);
    const knee = hip.clone(), pedal = hip.clone(), axle = new T.Vector3(0,.43,s*.209);
    const [thigh,shin,arm] = [white,0xf98821,steel].map(c => mesh(root,rod,c));
    const joint = oval(root,0xff9827,0,0,0,.069,.069,.069);
    return (angle,lift,flap) => {
      wing.scale.x=1+flap*.32;
      wing.rotation.x = -s*flap*1.24;
      wing.rotation.y = -s*flap*1.24;
      hip.y = 1.39+lift;
      pedal.set(.202*Math.cos(angle)*s,.43+.202*Math.sin(angle)*s,s*.209);
      connect(arm,axle,pedal,.029);
      foot.position.copy(pedal);
      foot.position.y += .082;
      // Two equal-length links, with the knee pointing forward in the pedal plane.
      const ankle = foot.position;
      const dx = ankle.x-hip.x, dy = ankle.y-hip.y, d = Math.hypot(dx,dy);
      const h = Math.sqrt(Math.max(0,.59**2-d*d/4))/d;
      knee.lerpVectors(hip,ankle,.5);
      knee.x -= dy*h;
      knee.y += dx*h;
      joint.position.copy(knee);
      connect(thigh,hip,knee,.083);
      connect(shin,knee,ankle,.047);
    };
  });

  return {root, bird, animate(time,distance,speed,jump,flap,call,lean) {
    const angle = -distance/.54, pedal = angle*.45;
    const lift = .029*Math.cos(2*pedal);
    wheels.forEach(w => w.rotation.z = angle);
    bird.position.y = lift;
    head.rotation.z = .045*Math.sin(pedal*2) + .12*call;
    head.rotation.y = -.15+.14*Math.sin(time*1.6)-lean*.3;
    jaw.rotation.z = -call*.43;
    eyes.forEach(eye => eye.scale.y = (time%3.45 < .105) ? .12 : 1);
    legs.forEach(update => update(pedal,lift,flap));
    wave(time,speed);
    root.position.y = jump + .17*flap;
    root.rotation.z = .235*flap;
    root.rotation.x = lean*.17;
  }};
}

export function fish(parent,rare) {
  const f = group(parent);
  const color = rare ? 0xff9d00 : 0x08bada;
  const tail = mesh(f,new T.ConeGeometry(.2,.29,3),color,-.32);
  tail.rotation.z=-pi/2;
  oval(f,white,0,-.048,0,.301,.151,.128);
  oval(f,color,0,.034,0,.314,.16,.136);
  for (const s of [-1,1]) {
    oval(f,ink,.16,.061,s*.106,.037,.037,.022);
    oval(f,rare ? 0xffed73 : 0x1e7bba,-.06,-.01,s*.131,.087,.057,.022).rotation.z=-.28;
  }
  ring(f,rare ? 0xffcc25 : 0xfff7ce,0,0,0,.49,.022);
  return f;
}

// Models face the approaching rider (-X).
export function obstacleModels(parent) {
  const barrier=group(parent), sand=group(parent), crab=group(parent);
  for (const side of [-1,1]) {
    box(barrier,ink,0,.36,side*.5,.09,.72,.1);
    box(barrier,ink,0,.064,side*.5,.49,.11,.24);
    oval(barrier,gold,0,.84,side*.5,.09,.106,.088);
    oval(sand,0xd38c37,side*.17,.09,side*.4,.32,.18,.31);
    oval(crab,coral,0,.43,side*.56,.17,.18,.134);
    oval(crab,coral,0,.565,side*.637,.133,.131,.077);
    oval(crab,white,-.14,.51,side*.142,.1,.117,.102);
    oval(crab,ink,-.217,.515,side*.142,.044,.061,.049);
    for(let i=-1;i<=1;i++) {
      bar(crab,coral,[.13*i,.22,side*.25],[.23*i,.04,side*.54],.046);
    }
  }
  box(barrier,coral,0,.54,0,.15,.33,1.42);
  for (let i=-2;i<=2;i++) box(barrier,white,0,.54,.264*i,.162,.321,.118).rotation.x=.43;
  oval(sand,0xffb535,0,.04,0,.54,.47,.63);
  oval(sand,0xffd664,-.03,.23,.03,.41,.3,.47);
  bar(sand,ink,[0,.49,0],[0,1.14,0],.022);
  const flag=mesh(sand,new T.ConeGeometry(.147,.39,3),coral,0,1,.19);
  flag.rotation.x=pi/2;
  oval(crab,coral,0,.3,0,.25,.213,.43);
  oval(crab,0xffb451,-.083,.23,0,.181,.119,.33);
  return {barrier,sand,crab};
}
