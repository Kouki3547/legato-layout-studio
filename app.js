import * as THREE from 'three';
import {icon,iconify} from './icons.js?v=20261204b';
import {createFurnishing,switchFixtures} from './furnishing.js?v=20261204b';
iconify(document);
import {OrbitControls} from './vendor/OrbitControls.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {corners,overlap,rect,distance,norm,validateLayout} from './geometry.mjs';
const $=id=>document.getElementById(id),canvas=$('canvas'),viewport=$('viewport');
const storeKey='legato-layout-default-20261204c',priorKey='legato-layout-default-20261204',legacyKey='legato-layout-default-20261202',Z=new THREE.Vector3(0,0,1);let renderer,scene,camera,controls,root,data,selected=null,items=[],view='3d',history=[],future=[],drag=null,boxHelper,grid,ground,ready=false,savingOK=true;
function toast(text){$('toast').innerHTML=icon(/invalid|unable|could not|compatible|between|small Legato/i.test(text)?'warning':'check');$('toast').title=text;$('toast').setAttribute('aria-label',text);$('toast').style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').style.display='none',3000);}
function defaultPieces(){return [...data.objects,...data.fixtures];}
function importLayout(file){
  const poses=validateLayout(file,[...items.map(o=>o.id),'nipasen'],data.objects.filter(o=>!o.model).map(o=>o.id)).filter(p=>p.id!=='nipasen');
  if(!file.furnishingRevision){
    // Only migrate the old default rug pose; keep any custom rug placement.
    const rug=poses.find(p=>p.id==='stoense');
    if(rug&&Math.hypot(rug.x-2.73,rug.y-1.51)<.001&&Math.abs(rug.angle)<.01)
      rug.y=1.68;
  }
  return poses;
}
function sameLayout(poses,baseline){
  if(poses.length!==baseline.length)return false;
  const original=new Map(baseline.map(p=>[p.id,p]));
  return poses.every(p=>{
    const q=original.get(p.id);
    return q&&Math.hypot(p.x-q.x,p.y-q.y)<.001&&Math.abs(norm(p.angle-q.angle+180)-180)<.01;
  });
}
function snapshot(){return items.map(o=>({id:o.id,x:o.x,y:o.y,angle:o.angle}));}
function fileData(){return {format:'legato-layout',version:1,furnishingRevision:2,units:'metres',axes:'X east, Y north, Z up',savedAt:new Date().toISOString(),objects:snapshot()};}
function commit(before){if(JSON.stringify(before)===JSON.stringify(snapshot()))return;history.push(before);if(history.length>80)history.shift();future=[];persist();refresh();}
function persist(){try{localStorage.setItem(storeKey,JSON.stringify(fileData()));savingOK=true;$('saveStatus').textContent='Saved in this browser';$('saveIcon').title='Saved in this browser';$('saveIcon').classList.remove('error');}catch{savingOK=false;$('saveStatus').textContent='Download to keep your layout';$('saveIcon').title='Browser saving unavailable. Download a layout file to keep your changes.';$('saveIcon').classList.add('error');}}
function apply(list){for(const p of list){let o=items.find(i=>i.id===p.id);if(!o)continue;Object.assign(o,p);sync(o);}refresh();}
function sync(o){o.node.position.set(o.x,o.y,o.floorHeight??0);o.node.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(Z,(o.angle-o.startAngle)*Math.PI/180).multiply(o.baseQuaternion));o.node.updateMatrixWorld(true);}
function select(o){selected=o;$('selectedGlyph').innerHTML=o?icon(o.id):'';$('selectedSize').textContent=o?`${Math.round(o.dimensions[0]*100)} × ${Math.round(o.dimensions[1]*100)}`:'';$('selectedSize').title=o?o.label+' · footprint in centimetres':'';for(const i of items)i.button.classList.toggle('active',i===o);$('editControls').hidden=!o;$('ceilingFixture').hidden=!o?.ceilingHeight;$('inspector').hidden=!o;$('deselect').hidden=!o;$('selectedTitle').textContent=o?o.label:'Make yourself at home';$('dimensions').textContent=o?`${Math.round(o.dimensions[0]*100)} × ${Math.round(o.dimensions[1]*100)} cm footprint · ${Math.round(o.dimensions[2]*100)} cm high`:'Choose furniture to move or rotate it.';$('diningGroup').hidden=o?.id!=='dining_table';if(boxHelper){scene.remove(boxHelper);boxHelper.geometry.dispose();boxHelper.material.dispose();boxHelper=null;}if(o){boxHelper=new THREE.BoxHelper(o.node,0x208f78);boxHelper.material.depthTest=false;boxHelper.renderOrder=10;scene.add(boxHelper);}$('status').textContent=o?`${o.label} selected · ${o.ceilingHeight?'Drag to move at ceiling height':'Drag to move · R to rotate · Arrow keys to nudge'}`:'Select a piece to begin';refresh();}
function changeSelected(x,y,angle){if(!selected)return;const old={x:selected.x,y:selected.y,angle:selected.angle},delta=(angle-old.angle)*Math.PI/180;selected.x=x;selected.y=y;selected.angle=norm(angle);sync(selected);if(selected.id==='dining_table'&&$('withChairs').checked){for(const c of items.filter(o=>o.id.startsWith('dining_chair_'))){let dx=c.x-old.x,dy=c.y-old.y;c.x=x+dx*Math.cos(delta)-dy*Math.sin(delta);c.y=y+dx*Math.sin(delta)+dy*Math.cos(delta);c.angle=norm(c.angle+(angle-old.angle));sync(c);}}refresh();}
function rotate(deg){if(!selected)return;let before=snapshot();changeSelected(selected.x,selected.y,selected.angle+deg);commit(before);}
function refresh(){if(!ready)return;requestRender();if(selected){$('posX').value=selected.x.toFixed(2);$('posY').value=selected.y.toFixed(2);$('angle').value=norm(selected.angle).toFixed(0);boxHelper?.update();let best=Infinity,other='';for(const o of items){if(o===selected||Boolean(o.ceilingHeight)!==Boolean(selected.ceilingHeight)||o.underlay||selected.underlay)continue;let d=distance(corners(selected),corners(o));if(d<best){best=d;other=o.label;}}$('nearest').textContent=other?`Nearest furniture: ${other} · ${Math.round(best*100)} cm between footprints`:'';} $('undo').disabled=!history.length;$('redo').disabled=!future.length;check();let s=items.find(o=>o.id==='sofa'),t=items.find(o=>o.id==='tv_stand');$('viewDistance').textContent=`Sofa–TV centres: ${Math.hypot(s.x-t.x,s.y-t.y).toFixed(2)} m`;}
function check(){let warnings=[],bad=new Set(),polys=items.map(corners);for(let i=0;i<items.length;i++){let o=items[i],p=polys[i];for(let j=i+1;j<items.length;j++)if(Boolean(o.ceilingHeight)===Boolean(items[j].ceilingHeight)&&!o.underlay&&!items[j].underlay&&overlap(p,polys[j])){warnings.push(`${o.label} overlaps ${items[j].label}.`);bad.add(o.id);bad.add(items[j].id);}for(const a of data.fixed){if(o.ceilingHeight&&a.max[2]<=o.ceilingHeight-o.dimensions[2])continue;if(overlap(p,rect(a.min[0],a.min[1],a.max[0],a.max[1]))){warnings.push(`${o.label} overlaps fixed architecture.`);bad.add(o.id);break;}}if(p.some(([x,y])=>x<0||x>7.2||y<0||y>6.12)){warnings.push(`${o.label} extends outside the main apartment floor.`);bad.add(o.id);}}for(const o of items)o.button.classList.toggle('conflict',bad.has(o.id));$('warnings').replaceChildren();for(const text of warnings.slice(0,6)){let p=document.createElement('p');p.textContent=text;$('warnings').append(p);}if(!warnings.length){let p=document.createElement('p');p.className='clear';p.textContent='No footprint conflicts detected.';$('warnings').append(p);}if(warnings.length>6){let p=document.createElement('p');p.textContent=`${warnings.length-6} more issues. Move highlighted furniture to review.`;$('warnings').append(p);}$('checkBadge').textContent=warnings.length?`${warnings.length} to review`:'Clear footprints';$('checkIcon').innerHTML=icon(warnings.length?'warning':'shield');$('checkIcon').classList.toggle('conflict',warnings.length>0);$('checkIcon').title=(warnings.length?warnings.join(' '):'No footprint conflicts detected.')+' The closed small closet approach, door swings and walking routes are not checked.';$('checkIcon').setAttribute('aria-label',$('checkIcon').title);$('checkIcon').onclick=()=>{const first=items.find(o=>bad.has(o.id));if(first)select(first);};}
let frameId=0;
function requestRender(){
  if(frameId||!ready)return;
  frameId=requestAnimationFrame(()=>{
    frameId=0;
    controls.update();
    renderer.render(scene,camera);
  });
}
function fitProjection(aspect){
  if(camera.isPerspectiveCamera){
    camera.aspect=aspect;
    camera.zoom=view==='sofa'?1:Math.min(1,aspect/.86);
  }else{
    const h=Math.max(4.5,4.25/aspect);
    Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h});
  }
  camera.updateProjectionMatrix();
}
function setView(mode){view=mode;controls?.dispose();const aspect=viewport.clientWidth/viewport.clientHeight;if(mode==='top'){camera=new THREE.OrthographicCamera(-5.4*aspect,5.4*aspect,5.4,-5.4,.05,100);camera.up.set(0,1,0);camera.position.set(3.6,2.5,18);camera.lookAt(3.6,2.5,0);}else{camera=new THREE.PerspectiveCamera(mode==='sofa'?65:42,aspect,.05,100);camera.up.set(0,0,1);camera.position.set(9,-6.5,12);}controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.09;controls.screenSpacePanning=true;controls.minDistance=.3;controls.maxDistance=35;controls.maxPolarAngle=Math.PI*.49;controls.target.set(3.6,2.5,0);if(mode==='top'){controls.enableRotate=false;controls.minZoom=.4;controls.maxZoom=8;controls.mouseButtons.LEFT=THREE.MOUSE.PAN;}if(mode==='sofa'){let s=items.find(o=>o.id==='sofa'),t=items.find(o=>o.id==='tv_stand'),r=s.angle*Math.PI/180;camera.position.set(s.x-.12*Math.sin(r),s.y+.12*Math.cos(r),1.08);controls.target.set(t.x,t.y,1.1);controls.maxPolarAngle=Math.PI;controls.minDistance=.1;}fitProjection(aspect);controls.addEventListener('change',requestRender);controls.update();requestRender();document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===mode));$('viewNote').textContent=mode==='top'?'Drag furniture to move · Drag empty space to pan · Scroll to zoom':'Drag furniture to move · Drag empty space to orbit · Right-drag to pan · Scroll to zoom';}
const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
function cast(e){const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);}
function onDown(e){if(!ready||e.button!==0||!e.isPrimary)return;cast(e);let hits=ray.intersectObjects(items.map(o=>o.node),true);if(!hits.length)return;let n=hits[0].object;while(n&&!n.userData.plannerId)n=n.parent;let o=items.find(i=>i.id===n?.userData.plannerId);if(!o)return;const plane=new THREE.Plane(Z,o.ceilingHeight?-hits[0].point.z:0);let p=ray.ray.intersectPlane(plane,new THREE.Vector3());if(!p)return;select(o);controls.enabled=false;
drag={id:e.pointerId,plane,before:snapshot(),offset:[o.x-p.x,o.y-p.y],start:[e.clientX,e.clientY],moved:false};canvas.setPointerCapture(e.pointerId);e.stopImmediatePropagation();}
function onMove(e){if(!drag||drag.id!==e.pointerId)return;cast(e);let p=ray.ray.intersectPlane(drag.plane,new THREE.Vector3());if(!p)return;if(Math.hypot(e.clientX-drag.start[0],e.clientY-drag.start[1])<3&&!drag.moved)return;drag.moved=true;let x=p.x+drag.offset[0],y=p.y+drag.offset[1];if($('snap').checked){x=Math.round(x*20)/20;y=Math.round(y*20)/20;}changeSelected(Math.max(-1,Math.min(8.2,x)),Math.max(-1,Math.min(7.2,y)),selected.angle);}
function onUp(e){if(!drag||drag.id!==e.pointerId)return;const before=drag.before;drag=null;controls.enabled=true;try{canvas.releasePointerCapture(e.pointerId);}catch{}commit(before);}
let daylight=[],night=false;
function setNight(enabled){
  night=enabled;requestRender();
  for(const light of daylight)light.visible=!night;
  switchFixtures(items,night);ground.visible=!night;
  scene.background.set(night?0x131a29:0xe9eff2);
  document.documentElement.classList.toggle('night',night);
  $('nightMode').setAttribute('aria-pressed',String(night));
  $('nightMode').title=night?'Switch to daylight':'Switch to lamp-lit night view';
  $('nightMode').classList.toggle('active',night);
}
function wire(){$('nightMode').onclick=()=>setNight(!night);canvas.addEventListener('pointerdown',onDown,true);canvas.addEventListener('pointermove',onMove);canvas.addEventListener('pointerup',onUp);canvas.addEventListener('pointercancel',onUp);$('deselect').onclick=()=>select(null);$('rotateLeft').onclick=()=>rotate(-90);$('rotateRight').onclick=()=>rotate(90);$('applyPosition').onclick=()=>{let x=Number($('posX').value),y=Number($('posY').value),a=Number($('angle').value);if(![x,y,a].every(Number.isFinite)||x< -1||x>9||y< -1||y>9){toast('Use positions between −1 and 9 metres.');refresh();return;}let before=snapshot();changeSelected(x,y,a);commit(before);};document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));$('fit').onclick=()=>setView(view==='sofa'?'3d':view);$('gridToggle').onchange=()=>{grid.visible=$('gridToggle').checked;requestRender();};$('undo').onclick=()=>{if(!history.length)return;future.push(snapshot());apply(history.pop());persist();};$('redo').onclick=()=>{if(!future.length)return;history.push(snapshot());apply(future.pop());persist();};$('reset').onclick=()=>$('resetDialog').showModal();$('cancelReset').onclick=()=>$('resetDialog').close();$('confirmReset').onclick=()=>{let before=snapshot();apply(defaultPieces().map(o=>({id:o.id,x:o.x,y:o.y,angle:o.angle})));commit(before);$('resetDialog').close();toast('Starting layout restored.');};$('download').onclick=()=>download(new Blob([JSON.stringify(fileData(),null,2)],{type:'application/json'}),'Legato-layout.json');$('load').onclick=()=>$('file').click();$('file').onchange=async()=>{let f=$('file').files[0];if(!f)return;try{if(f.size>100000)throw Error('Please open a small Legato layout JSON file.');const poses=importLayout(JSON.parse(await f.text()));let before=snapshot();apply(poses);commit(before);toast('Layout opened.');}catch(e){toast(e.message);}finally{$('file').value='';}};$('screenshot').onclick=()=>{renderer.render(scene,camera);canvas.toBlob(b=>{if(b)download(b,'Legato-layout.png');});};document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea')||$('resetDialog').open)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'redo':'undo').click();return;}if(e.key==='Escape'){select(null);return;}if(!selected)return;if(e.key.toLowerCase()==='r'){e.preventDefault();rotate(e.shiftKey?-90:90);}let d={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]}[e.key];if(d){e.preventDefault();let before=snapshot();changeSelected(selected.x+d[0]*(e.shiftKey?5:1),selected.y+d[1]*(e.shiftKey?5:1),selected.angle);commit(before);}});}
function download(blob,name){let url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
async function init(){renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(viewport.clientWidth,viewport.clientHeight,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;scene=new THREE.Scene();scene.background=new THREE.Color(0xe9eff2);const ambient=new THREE.HemisphereLight(0xffffff,0x93a0ad,2.3);scene.add(ambient);let light=new THREE.DirectionalLight(0xfff4df,3);light.position.set(0,-4,10);light.castShadow=true;light.shadow.mapSize.set(2048,2048);Object.assign(light.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:30});light.shadow.bias=-.0005;light.shadow.normalBias=.025;scene.add(light);let fill=new THREE.DirectionalLight(0xdceeff,1.2);fill.position.set(8,5,9);scene.add(fill);daylight=[ambient,light,fill];ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0xe9eff2,roughness:1}));ground.position.z=-.14;ground.receiveShadow=true;scene.add(ground);grid=new THREE.GridHelper(18,36,0x82a0ac,0xb5c8cf);grid.rotation.x=Math.PI/2;grid.position.set(3.6,2.5,.012);grid.visible=false;scene.add(grid);data=await fetch('assets/planner.json?v=20261204c2').then(r=>{if(!r.ok)throw Error('Model data unavailable');return r.json();});let gltf=await new GLTFLoader().loadAsync('assets/Legato_Byakko_3B.glb');root=gltf.scene;root.rotation.x=Math.PI/2;scene.add(root);root.updateMatrixWorld(true);for(const spec of defaultPieces()){
const n=spec.model?createFurnishing(spec):root.getObjectByName(spec.id);
if(!n)throw Error(`Missing furniture group: ${spec.id}`);
if(spec.model)scene.add(n);else scene.attach(n);
n.userData.plannerId=spec.id;
const o={...spec,node:n,startAngle:spec.modelAngle??0,baseQuaternion:n.quaternion.clone()};
items.push(o);sync(o);let b=document.createElement('button');b.className='piece';b.innerHTML=icon(spec.id);b.title=spec.label;b.setAttribute("aria-label",b.title);if(spec.id.startsWith("dining_chair_")){let badge=document.createElement("span");badge.className="number";badge.textContent=spec.id.slice(-1);b.append(badge);}b.onclick=()=>select(o);$('furniture').append(b);o.button=b;}
root.traverse(n=>{if(n.name.startsWith('Ceiling_lamp')||n.name.startsWith('Ceiling lamp'))n.visible=false;});scene.traverse(n=>{if(!n.isMesh)return;n.castShadow=!n.userData.noShadow;n.receiveShadow=true;if(n.material?.name==='Clear glass'){n.material.transparent=true;n.material.opacity=.20;n.material.transmission=0;n.material.depthWrite=false;n.castShadow=false;}});ready=true;setView('3d');setNight(false);wire();try{
const saved=localStorage.getItem(storeKey);
if(saved)apply(importLayout(JSON.parse(saved)));
else {
  const prior=localStorage.getItem(priorKey),legacy=localStorage.getItem(legacyKey);
  if(prior||legacy){
    const file=JSON.parse(prior||legacy), poses=importLayout(file);
    const baselines=prior?data.previousStartingLayouts:[data.objects.filter(o=>o.legacyPose).map(o=>({id:o.id,...o.legacyPose}))];
    // An untouched prior default should advance. Any custom layout stays as it was.
    if(!baselines.some(baseline=>sameLayout(file.objects,baseline)))apply(poses);
  }
}
}catch{toast('Saved layout could not be restored. Starting layout loaded.');}persist();refresh();$('loading').hidden=true;new ResizeObserver(()=>{const w=viewport.clientWidth,h=viewport.clientHeight;renderer.setSize(w,h,false);if(w&&h)fitProjection(w/h);requestRender();}).observe(viewport);requestRender();}
function isFurniture(n){while(n){if(n.userData.plannerId)return true;n=n.parent;}return false;}
init().catch(e=>{console.error(e);$('loading').replaceChildren();let b=document.createElement('button');b.innerHTML=icon('warning');b.title=e.message+' — Reload the 3D view';b.setAttribute('aria-label',b.title);b.onclick=()=>location.reload();$('loading').append(b);$('saveStatus').textContent='Model not loaded';});
