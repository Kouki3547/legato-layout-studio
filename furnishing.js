import * as THREE from 'three';

const mat = (color, roughness=.75, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
const metal = mat(0x9ba0a1,.34,.68), black = mat(0x202124,.58,.24), white = mat(0xe6e5df);
const glow = (color) => new THREE.MeshStandardMaterial({color,emissive:color,roughness:.8});
function mesh(group, geometry, material, x=0, y=0, z=0) {
  const part = new THREE.Mesh(geometry,material);
  part.position.set(x,y,z); part.castShadow=true; part.receiveShadow=true;
  group.add(part); return part;
}
function box(g,x,y,z,w,d,h,m) {return mesh(g,new THREE.BoxGeometry(w,d,h),m,x,y,z);}
function cylinder(g,x,y,z,top,bottom,h,m) {
  const part=mesh(g,new THREE.CylinderGeometry(top,bottom,h,40),m,x,y,z);
  part.rotation.x=Math.PI/2; return part;
}
function rod(g,a,b,r,m) {
  const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b), delta=end.clone().sub(start);
  const part=cylinder(g,...start.lerp(end,.5).toArray(),r,r,delta.length(),m);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
  return part;
}
function ring(g,z,r,t,m) {return mesh(g,new THREE.TorusGeometry(r,t,8,48),m,0,0,z);}
function diffuser(g,geometry,x,y,z,color=0xffe0b2) {
  const m=glow(color); m.emissiveIntensity=0;
  const p=mesh(g,geometry,m,x,y,z); p.userData.noShadow=true;
  g.userData.diffusers.push(m); return p;
}
function spotlight(g,at,to,color,intensity,angle,range) {
  const s=new THREE.SpotLight(color,0,range,angle,.65,2);
  s.position.set(...at); s.target.position.set(...to); g.add(s,s.target);
  s.castShadow=true; s.shadow.mapSize.set(512,512);
  s.shadow.bias=-.0004; s.shadow.normalBias=.015; s.shadow.camera.near=.04;
  g.userData.lights.push({light:s,intensity}); return s;
}
function torared(g,z) {
  const shadeBottom=z-.49, height=.20, fiber=[mat(0x8c643b),mat(0xad8050),mat(0xcca06c)];
  cylinder(g,0,0,z-.018,.042,.042,.036,black);
  cylinder(g,0,0,z-.15,.003,.003,.27,black);
  const radius=t=>.175-.085*t*t;
  for(let j=0;j<=13;j++) {
    const t=j/13; ring(g,shadeBottom+t*height,radius(t),j===0?.006:.003,fiber[j%3]);
  }
  // One instanced set of curved strands keeps the shade open and lightweight.
  const count=72, strands=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0022,.0022,1,5),fiber[1],count*5);
  const helper=new THREE.Object3D(), up=new THREE.Vector3(0,1,0);
  for(let i=0;i<count;i++) for(let j=0;j<5;j++) {
    const point=t=>{const a=i*2*Math.PI/count+.045*t; return new THREE.Vector3(radius(t)*Math.cos(a),radius(t)*Math.sin(a),shadeBottom+t*height);};
    const a=point(j/5), b=point((j+1)/5), d=b.clone().sub(a);
    helper.position.copy(a).lerp(b,.5); helper.quaternion.setFromUnitVectors(up,d.clone().normalize());
    helper.scale.set(1,d.length()+.003,1); helper.updateMatrix(); strands.setMatrixAt(i*5+j,helper.matrix);
  }
  strands.userData.noShadow=true; g.add(strands);
  const bulbZ=shadeBottom+.055;
  diffuser(g,new THREE.SphereGeometry(.034,20,14),0,0,bulbZ);
  spotlight(g,[0,0,shadeBottom-.018],[0,0,.1],0xffd29c,56,Math.PI*.36,4.2);
}
function gullsudare(g,z) {
  cylinder(g,0,0,z-.014,.041,.041,.028,black);
  cylinder(g,0,0,z-.035,.003,.003,.044,black);
  const centre=z-.267;
  const paper=diffuser(g,new THREE.SphereGeometry(.225,48,32),0,0,centre,0xfff4dd);
  paper.scale.z=.98;
  const rib=mat(0xd7ccba);
  for(let j=-7;j<=7;j++) {
    const t=j/8.2;
    const p=ring(g,centre+.218*t,.225*Math.sqrt(1-t*t)+.0009,.0018,rib);
    p.userData.noShadow=true;
  }
  spotlight(g,[0,0,centre-.225],[0,0,.07],0xffdfb6,92,Math.PI*.44,5.2);
}
function virrmo(g,z) {
  cylinder(g,0,0,z-.029,.185,.185,.055,metal);
  const p=diffuser(g,new THREE.CylinderGeometry(.171,.171,.015,48),0,0,z-.063,0xffecd0);
  p.rotation.x=Math.PI/2;
  spotlight(g,[0,0,z-.084],[0,0,.07],0xffdfb5,105,Math.PI*.455,4.8);
}
function isjakt(g) {
  cylinder(g,0,0,.013,.12,.12,.026,metal);
  cylinder(g,0,0,.876,.009,.009,1.73,metal);
  cylinder(g,0,0,1.753,.112,.066,.035,metal);
  const p=diffuser(g,new THREE.CircleGeometry(.108,40),0,0,1.772);
  p.material.side=THREE.DoubleSide;
  rod(g,[0,0,1.20],[0,.136,1.29],.007,metal);
  cylinder(g,0,.136,1.284,.039,.038,.029,metal);
  const q=diffuser(g,new THREE.CircleGeometry(.035,32),0,.136,1.268);
  q.rotation.x=Math.PI;
  spotlight(g,[0,.136,1.257],[0,.52,.45],0xffd6a6,34,.63,2.8);
  // The cutaway has no roof: approximate the uplighter's ceiling bounce with a broad soft pool.
  const bounce=spotlight(g,[0,0,2.32],[0,0,0],0xffd6a0,61,Math.PI*.43,4.7);
  bounce.shadow.intensity=.65;
}
function nipasenCoat(g) {
  const steel=mat(0x161719,.48,.36);
  cylinder(g,0,0,1.00,.012,.012,1.32,steel);
  ring(g,.17,.226,.006,steel);
  const tube=(a,profile,r)=>{
    const points=profile.map(([d,z])=>new THREE.Vector3(d*Math.cos(a),d*Math.sin(a),z));
    mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),20,r,8,false),steel);
    const tip=points.at(-1);
    mesh(g,new THREE.SphereGeometry(r,12,8),steel,...tip.toArray());
  };
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    tube(a,[[.023,.57],[.023,.49],[.043,.44],[.138,.31],[.226,.17],[.260,.105],[.273,.012]],.007);
    cylinder(g,.273*Math.cos(a),.273*Math.sin(a),.005,.007,.007,.010,steel);
    tube(a,[[.016,1.57],[.020,1.65],[.059,1.69],[.129,1.716],[.178,1.75],[.187,1.802]],.008);
    tube(a,[[.017,1.63],[.018,1.55],[.031,1.522],[.060,1.520],[.077,1.536]],.006);
  }
  for(let i=0;i<8;i++) tube((i+.5)*Math.PI/4,[[.012,1.08],[.016,1.032],[.039,1.018],[.066,1.033]],.005);
}
function flaknan(g) {
  const face=new THREE.Group(); face.position.set(0,.06,.735); face.rotation.x=.12; g.add(face);
  box(face,0,0,0,.30,.021,1.49,white);
  box(face,0,.012,0,.272,.006,1.435,mat(0x9cafb6,.14,.62));
  for(const x of [-.132,.132]) rod(g,[x,.045,.99],[x,-.174,.012],.008,white);
  rod(g,[-.134,-.174,.017],[.134,-.174,.017],.008,white);
}
function stoense(g,_height,[width,depth,thickness]) {
  const w=2.4,d=1.7, r=.012, shape=new THREE.Shape();
  shape.moveTo(-w/2+r,-d/2); shape.lineTo(w/2-r,-d/2); shape.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);
  shape.lineTo(w/2,d/2-r); shape.quadraticCurveTo(w/2,d/2,w/2-r,d/2);
  shape.lineTo(-w/2+r,d/2); shape.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);
  shape.lineTo(-w/2,-d/2+r); shape.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);
  const material=mat(0xf1ecdf,.98), size=128, pixels=new Uint8Array(size*size*4);
  let seed=117;
  for(let i=0;i<pixels.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    pixels[i]=pixels[i+1]=pixels[i+2]=100+(seed>>>25); pixels[i+3]=255;
  }
  const nap=new THREE.DataTexture(pixels,size,size);nap.wrapS=nap.wrapT=THREE.RepeatWrapping;
  nap.repeat.set(9,9);nap.magFilter=THREE.LinearFilter;nap.minFilter=THREE.LinearMipmapLinearFilter;
  nap.generateMipmaps=true;nap.needsUpdate=true;material.bumpMap=nap;material.bumpScale=.003;
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:4});
  geometry.scale(width/2.4,depth/1.7,1);
  mesh(g,geometry,material,0,0,.001).userData.noShadow=true;
}
const builders={torared,gullsudare,virrmo,isjakt,nipasen_coat:nipasenCoat,flaknan,stoense};
export function createFurnishing(spec) {
  const group=new THREE.Group(); group.name=spec.id;
  group.userData.lights=[]; group.userData.diffusers=[];
  builders[spec.model](group,spec.ceilingHeight,spec.dimensions);
  return group;
}
export function switchFixtures(items,enabled) {
  for(const {node} of items) {
    for(const {light,intensity} of node.userData.lights??[]) {
      light.visible=enabled; light.intensity=enabled?intensity:0;
    }
    for(const material of node.userData.diffusers??[]) material.emissiveIntensity=enabled?1.15:0;
  }
}
