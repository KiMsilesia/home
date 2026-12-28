import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import openCascadeFactory from 'opencascade.js/dist/opencascade.full.js';
import openCascadeWasmUrl from 'opencascade.js/dist/opencascade.full.wasm?url';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCadDocument, addParameter, addFeature, serializeCadDocument, parseCadDocument } from './cad-core.js';
import { attachSketchEditor } from './sketch-editor.js';

const $ = id => document.getElementById(id);
const host = $('viewport');
$('extrudeButton').disabled = true;
let kernelLoading = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x091d37);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 5000);
camera.position.set(520, 430, 620);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true;
orbit.target.set(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xc5e4ff, 0x20344c, 2));
const light = new THREE.DirectionalLight(0xffffff, 2.2);
light.position.set(300, 500, 400); scene.add(light);
const grid = new THREE.GridHelper(900, 30, 0x2a5b84, 0x173b5d);
grid.position.y = -18; scene.add(grid);

const materials = [
  new THREE.MeshStandardMaterial({ color: 0x4789bd, metalness: .2, roughness: .42 }),
  new THREE.MeshStandardMaterial({ color: 0x43b9a2, metalness: .2, roughness: .4 }),
  new THREE.MeshStandardMaterial({ color: 0xd9a85d, metalness: .15, roughness: .45 }),
  new THREE.MeshStandardMaterial({ color: 0x9b86d8, metalness: .15, roughness: .45 })
];
const assembly = new THREE.Group(); scene.add(assembly);
const bodies = [];
let oc = null;
const gltfLoader = new GLTFLoader();
let currentCadUrl = null;
let featureCount = 0;
let cadDocument = createCadDocument();
const PROJECT_STORAGE_KEY = 'kim-cas-cad-studio:project:v1';
function refreshFeatureTree() {
  const tree = $('featureTree');
  tree.innerHTML = '';
  if (!cadDocument.features.length) {
    const empty = document.createElement('li'); empty.className = 'muted'; empty.textContent = 'Szkic 2D — oczekuje na profil'; tree.appendChild(empty); return;
  }
  cadDocument.features.forEach((feature, index) => {
    const item = document.createElement('li');
    const depth = feature.definition.parameters?.depth;
    item.textContent = (index + 1) + '. ' + feature.name + (depth ? ' · ' + depth.value + ' mm' : '') + ' · ' + feature.status;
    item.dataset.featureId = feature.id; tree.appendChild(item);
  });
  $('documentName').textContent = cadDocument.name.toUpperCase();
  $('documentState').textContent = cadDocument.features.length + ' cech · jednostki ' + cadDocument.units;
}
function saveProjectToBrowser() {
  try { localStorage.setItem(PROJECT_STORAGE_KEY, serializeCadDocument(cadDocument)); }
  catch (error) { console.warn('Nie udało się zapisać lokalnego dokumentu CAD.', error); }
}
let activeSketchFrame = null;
let selected = [];
let activeJoint = null;
let dragMode = 'rotate', dragging = false, dragStartX = 0, dragStartAngle = 0;
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
const base = new THREE.Mesh(new THREE.BoxGeometry(210,24,54), materials[0]);
base.position.set(-135,0,0); base.name='Element A · baza'; assembly.add(base);
const leaf = new THREE.Mesh(new THREE.BoxGeometry(240,24,54), materials[1]);
leaf.position.set(135,0,0); leaf.name='Element B · ruchomy'; const hingeRoot=new THREE.Group(); assembly.add(hingeRoot); hingeRoot.add(leaf);
bodies.push({mesh:base,name:'Element A · baza',kind:'przykładowy',root:null});
bodies.push({mesh:leaf,name:'Element B · ruchomy',kind:'przykładowy',root:hingeRoot});
const pin = new THREE.Mesh(new THREE.CylinderGeometry(11,11,62,32), new THREE.MeshStandardMaterial({color:0xd5e1ed,metalness:.85,roughness:.2}));
assembly.add(pin);
const axis = new THREE.AxesHelper(90); axis.position.set(0,28,0); assembly.add(axis);
const marker = new THREE.Mesh(new THREE.SphereGeometry(5,16,12),new THREE.MeshBasicMaterial({color:0xffc857})); assembly.add(marker);
let hingeAngle=0, minAngle=-90, maxAngle=90, playing=false;

function selectBody(body, additive=false) {
  if (!additive) selected=[];
  if (body && !selected.includes(body)) selected.push(body);
  bodies.forEach(b=>{ b.mesh.material.emissive.setHex(selected.includes(b)?0x173c62:0x000000); });
  $('selectionInfo').textContent=selected.length ? selected.map(b=>b.name).join(' + ') : 'Nie wybrano elementu';
  $('bindButton').disabled=selected.length!==2;
}
function setKernelStatus(message, state='loading', detail='') {
  const badge = $('kernelBadge');
  badge.textContent = message;
  badge.className = 'kernel-badge ' + state;
  $('kernelDetail').textContent = detail;
  $('retryKernel').hidden = state !== 'error';
  $('retryKernel').disabled = state === 'loading';
}
function setStatus(message,warning=false) {
  $('status').textContent=message;
  $('status').className='status '+(warning?'warning':'good');
}
function setHingeAngle(deg) {
  const target=THREE.MathUtils.clamp(Number(deg)||0,minAngle,maxAngle);
  const start=hingeAngle, steps=Math.max(1,Math.ceil(Math.abs(target-start)/.5));
  let blocked=false;
  for(let i=1;i<=steps;i++){
    const v=start+(target-start)*i/steps;
    hingeRoot.rotation.y=THREE.MathUtils.degToRad(v);
    hingeRoot.updateMatrixWorld(true);
    // Keep a small physical clearance at the hinge; the two sample bodies are
    // checked with oriented bounding boxes by the SAT test below.
    if (obbIntersects(base,leaf)) {
      blocked=true;
      hingeAngle=start+(target-start)*(i-1)/steps;
      hingeRoot.rotation.y=THREE.MathUtils.degToRad(hingeAngle);
      break;
    }
    hingeAngle=v;
  }
  $('angleSlider').value=hingeAngle;
  $('angleValue').textContent=hingeAngle.toFixed(1)+'°';
  if(blocked) { playing=false; $('play').textContent='Uruchom ruch'; setStatus('Mechaniczny opór: bryły nie mogą przejść przez siebie.',true); }
  else setStatus('Połączenie zachowane · ruch w dozwolonym zakresie.');
}
function obbIntersects(a,b) {
  a.updateMatrixWorld(true); b.updateMatrixWorld(true);
  const qa=new THREE.Quaternion(), qb=new THREE.Quaternion(), ca=new THREE.Vector3(), cb=new THREE.Vector3();
  a.getWorldQuaternion(qa); b.getWorldQuaternion(qb); a.getWorldPosition(ca); b.getWorldPosition(cb);
  const pa=a.geometry.parameters, pb=b.geometry.parameters;
  if(!pa?.width||!pb?.width) return false;
  const ea=[pa.width/2,pa.height/2,pa.depth/2], eb=[pb.width/2,pb.height/2,pb.depth/2];
  const unit=[new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)];
  const aa=unit.map(v=>v.clone().applyQuaternion(qa)), ab=unit.map(v=>v.clone().applyQuaternion(qb));
  const delta=cb.sub(ca), axes=[...aa,...ab];
  for(const x of aa) for(const y of ab) axes.push(new THREE.Vector3().crossVectors(x,y));
  for(const raw of axes){
    if(raw.lengthSq()<1e-10) continue;
    const n=raw.normalize(); let ra=0,rb=0;
    for(let i=0;i<3;i++){ra+=ea[i]*Math.abs(n.dot(aa[i]));rb+=eb[i]*Math.abs(n.dot(ab[i]));}
    if(ra+rb-Math.abs(delta.dot(n))<=.015) return false;
  }
  return true;
}
$('angleSlider').addEventListener('input',e=>{playing=false;setHingeAngle(e.target.value);});
$('play').addEventListener('click',()=>{playing=!playing;$('play').textContent=playing?'Pauza':'Uruchom ruch';});
$('reset').addEventListener('click',()=>{playing=false;$('play').textContent='Uruchom ruch';setHingeAngle(0);});
$('limitsApply').addEventListener('click',()=>{
  minAngle=THREE.MathUtils.clamp(Number($('minAngle').value),-180,0);
  maxAngle=THREE.MathUtils.clamp(Number($('maxAngle').value),0,180);
  if(minAngle>=maxAngle){setStatus('Zakres jest nieprawidłowy: minimum musi być mniejsze od maksimum.',true);return;}
   $('angleSlider').min=minAngle; $('angleSlider').max=maxAngle;
  setHingeAngle(THREE.MathUtils.clamp(hingeAngle,minAngle,maxAngle));
  $('rangeText').textContent=minAngle+'° do '+maxAngle+'°';
});

function setMode(mode){
  dragMode=mode;
  $('modeMove').classList.toggle('active',mode==='move');
  $('modeRotate').classList.toggle('active',mode==='rotate');
  $('interactionHint').textContent=mode==='move'?'Tryb przesuwania: przeciągnij zaznaczoną bryłę.':'Tryb obrotu: przeciągnij ruchomy element zawiasu; działa w obie strony.';
}
$('modeMove').addEventListener('click',()=>setMode('move'));
$('modeRotate').addEventListener('click',()=>setMode('rotate'));
function updatePointer(e){
  const r=renderer.domElement.getBoundingClientRect();
  pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);
  raycaster.setFromCamera(pointer,camera);
}
renderer.domElement.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  updatePointer(e);
  const hit=raycaster.intersectObjects(bodies.map(b=>b.mesh),false)[0];
  if(!hit)return;
  const body=bodies.find(b=>b.mesh===hit.object);
  selectBody(body,e.shiftKey);
  const worldNormal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
  const worldOrigin=hit.point.clone();
  const reference=Math.abs(worldNormal.z)<0.9?new THREE.Vector3(0,0,1):new THREE.Vector3(1,0,0);
  const tangentU=new THREE.Vector3().crossVectors(reference,worldNormal).normalize();
  const tangentV=new THREE.Vector3().crossVectors(worldNormal,tangentU).normalize();
  activeSketchFrame={origin:worldOrigin,u:tangentU,v:tangentV,n:worldNormal};
  $('sketchInfo').textContent='Wybrano ścianę. Możesz utworzyć szkic na tej płaszczyźnie.';
  if(dragMode==='rotate' && ((activeJoint && body===activeJoint.child) || body.mesh===leaf)){
    dragging=true;dragStartX=e.clientX;dragStartAngle=activeJoint && body!==bodies[1] ? activeJoint.angle : hingeAngle;
    renderer.domElement.setPointerCapture(e.pointerId);orbit.enabled=false;
  } else if(dragMode==='move' && body){
    const hitPoint=new THREE.Vector3();
    if(raycaster.ray.intersectPlane(dragPlane,hitPoint)){
      dragging=true;dragOffset.copy(assembly.position).sub(hitPoint);
      renderer.domElement.setPointerCapture(e.pointerId);orbit.enabled=false;
    }
  }
});
renderer.domElement.addEventListener('pointermove',e=>{
  if(!dragging)return;
  if(dragMode==='move') {
    updatePointer(e);const hitPoint=new THREE.Vector3();
    if(raycaster.ray.intersectPlane(dragPlane,hitPoint)) assembly.position.copy(hitPoint.add(dragOffset));
  } else if(dragMode==='rotate') {
    const next=dragStartAngle+(e.clientX-dragStartX)*.65;
    if(activeJoint && activeJoint.pivot && selected.includes(activeJoint.child)) {
      const clamped=THREE.MathUtils.clamp(next,activeJoint.min,activeJoint.max);
      activeJoint.angle=clamped;
      if(activeJoint.type==='revolute') activeJoint.pivot.rotation.y=THREE.MathUtils.degToRad(clamped);
      else if(activeJoint.type==='ball'){activeJoint.pivot.rotation.y=THREE.MathUtils.degToRad(clamped);}
      else if(activeJoint.type==='slider') activeJoint.pivot.position.x=activeJoint.start.x+clamped;
      $('jointMotionValue').textContent=clamped.toFixed(1);
    } else setHingeAngle(next);
  }
});
function endDrag(e){if(!dragging)return;dragging=false;orbit.enabled=true;if(renderer.domElement.hasPointerCapture(e.pointerId))renderer.domElement.releasePointerCapture(e.pointerId);}
renderer.domElement.addEventListener('pointerup',endDrag);
renderer.domElement.addEventListener('pointercancel',endDrag);
renderer.domElement.style.cursor='grab';
setMode('rotate');

// --- 2D sketch tools: draw rectangle, circle or polygon, then extrude to a 3D solid.
const svg=$('sketchSvg'), NS='http://www.w3.org/2000/svg';
const sketchEditor=attachSketchEditor(svg, () => { $('sketchInfo').textContent='Szkic zmieniony. Kontur jest gotowy do dalszej edycji lub wyciągania.'; });
let sketchTool='rect', drawing=false, start=null, preview=null, polygonPoints=[];
function svgPoint(e){
  const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
  const m=svg.getScreenCTM().inverse();const q=p.matrixTransform(m);
  return {x:q.x,y:q.y};
}
function addSvg(tag,attrs,parent=svg){
  const el=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));parent.appendChild(el);return el;
}
function clearPreview(){if(preview){preview.remove();preview=null;}}
function finishPolygon(){
  if(polygonPoints.length<3)return;
  const poly=addSvg('polygon',{points:polygonPoints.map(p=>p.x+','+p.y).join(' '),class:'sketch-shape'});
  poly.dataset.kind='polygon';poly.dataset.points=JSON.stringify(polygonPoints);
  polygonPoints=[];clearPreview();$('sketchInfo').textContent='Kontur zamknięta. Podaj wysokość i utwórz bryłę.';
}
$('finishPolygon').addEventListener('click',finishPolygon);
document.querySelectorAll('[data-tool]').forEach(btn=>btn.addEventListener('click',()=>{
  sketchTool=btn.dataset.tool;sketchEditor.setMode('draw');document.querySelectorAll('[data-tool]').forEach(x=>x.classList.toggle('active',x===btn));
  polygonPoints=[];clearPreview();$('sketchInfo').textContent='Rysuj kontur na siatce.';
}));
svg.addEventListener('pointerdown',e=>{
  if(e.target!==svg && !e.target.classList.contains('sketch-grid'))return;
  const p=svgPoint(e);
  if(sketchTool==='polygon'){
    polygonPoints.push(p);
    clearPreview();
    if(polygonPoints.length>1) preview=addSvg('polyline',{points:polygonPoints.map(v=>v.x+','+v.y).join(' '),class:'sketch-preview'});
    return;
  }
  drawing=true;start=p;clearPreview();
});
svg.addEventListener('pointermove',e=>{
  if(!drawing)return;
  const p=svgPoint(e);clearPreview();
  if(sketchTool==='rect') preview=addSvg('rect',{x:Math.min(start.x,p.x),y:Math.min(start.y,p.y),width:Math.abs(p.x-start.x),height:Math.abs(p.y-start.y),class:'sketch-preview'});
  else preview=addSvg('ellipse',{cx:(start.x+p.x)/2,cy:(start.y+p.y)/2,rx:Math.abs(p.x-start.x)/2,ry:Math.abs(p.y-start.y)/2,class:'sketch-preview'});
});
svg.addEventListener('pointerup',e=>{
  if(!drawing)return;drawing=false;const p=svgPoint(e);clearPreview();
  if(sketchTool==='rect'&&Math.abs(p.x-start.x)>4&&Math.abs(p.y-start.y)>4){
    const el=addSvg('rect',{x:Math.min(start.x,p.x),y:Math.min(start.y,p.y),width:Math.abs(p.x-start.x),height:Math.abs(p.y-start.y),class:'sketch-shape'});
    el.dataset.kind='rect';
  } else if(sketchTool==='circle'&&Math.abs(p.x-start.x)>4&&Math.abs(p.y-start.y)>4){
    const el=addSvg('ellipse',{cx:(start.x+p.x)/2,cy:(start.y+p.y)/2,rx:Math.abs(p.x-start.x)/2,ry:Math.abs(p.y-start.y)/2,class:'sketch-shape'});
    el.dataset.kind='ellipse';
  }
  $('sketchInfo').textContent='Kontur gotowa. Podaj wysokość i kliknij „Wyciągnij bryłę”.';
});
$('clearSketch').addEventListener('click',()=>{svg.querySelectorAll('.sketch-shape,.sketch-preview').forEach(x=>x.remove());polygonPoints=[];clearPreview();$('sketchInfo').textContent='Pusta płaszczyzna szkicu.';});
function transformSketchPoint(el,x,y){const m=el.transform.baseVal.consolidate()?.matrix;if(!m)return {x,y};return {x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f};}
function shapeFromElement(el){
  const s=new THREE.Shape(),kind=el.dataset.kind;
  if(kind==='rect'){
    const x=Number(el.getAttribute('x')),y=Number(el.getAttribute('y')),w=Number(el.getAttribute('width')),h=Number(el.getAttribute('height'));
    const pts=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([a,b])=>transformSketchPoint(el,a,b));
    pts.forEach((p,i)=>{const u=p.x-300,v=200-p.y;if(i===0)s.moveTo(u,v);else s.lineTo(u,v);});s.closePath();
  } else if(kind==='ellipse'){
    const c=transformSketchPoint(el,Number(el.getAttribute('cx')),Number(el.getAttribute('cy'))),cx=c.x-300,cy=200-c.y,rx=Number(el.getAttribute('rx')),ry=Number(el.getAttribute('ry'));
    s.absellipse(cx,cy,rx,ry,0,Math.PI*2,false,0);
  } else if(kind==='polygon'){
    const pts=JSON.parse(el.dataset.points).map(p=>transformSketchPoint(el,p.x,p.y));pts.forEach((p,i)=>{const x=p.x-300,y=200-p.y;if(i===0)s.moveTo(x,y);else s.lineTo(x,y);});s.closePath();
  }
  return s;
}

async function exportCadShape(shape) {
  const doc = new oc.TDocStd_Document(new oc.TCollection_ExtendedString_1());
  const shapeTool = oc.XCAFDoc_DocumentTool.ShapeTool(doc.Main()).get();
  shapeTool.SetShape(shapeTool.NewShape(), shape);
  new oc.BRepMesh_IncrementalMesh_2(shape, 0.2, false, 0.2, false);
  const writer = new oc.RWGltf_CafWriter(new oc.TCollection_AsciiString_2('./kim-studio-shape.glb'), true);
  const progress = new oc.Message_ProgressRange_1();
  const ok = writer.Perform_2(new oc.Handle_TDocStd_Document_2(doc), new oc.TColStd_IndexedDataMapOfStringString_1(), progress);
  if (ok === false) throw new Error('Eksport GLB z OCCT nie powiódł się.');
  const bytes = oc.FS.readFile('./kim-studio-shape.glb', { encoding: 'binary' });
  return URL.createObjectURL(new Blob([bytes.buffer], {type:'model/gltf-binary'}));
}
function makeOcctProfile(el, depth) {
  const pts=[];
  const kind=el.dataset.kind;
  if(kind==='rect'){
    const x=Number(el.getAttribute('x')), y=Number(el.getAttribute('y'));
    const w=Number(el.getAttribute('width')), h=Number(el.getAttribute('height'));
    [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].forEach(([a,b])=>{const p=transformSketchPoint(el,a,b);pts.push([p.x-300,200-p.y]);});
  } else if(kind==='polygon'){
    JSON.parse(el.dataset.points).forEach(p=>{const q=transformSketchPoint(el,p.x,p.y);pts.push([q.x-300,200-q.y]);});
  } else if(kind==='ellipse'){
    const rx=Number(el.getAttribute('rx')), ry=Number(el.getAttribute('ry'));
    if(Math.abs(rx-ry)>0.75) throw new Error('Elipsa o różnych promieniach wymaga następnego etapu obsługi krzywych. Użyj koła.');
    if($('sketchPlane').value!=='XY') throw new Error('Koło na płaszczyznach XZ/YZ będzie dostępne w kolejnym etapie.');
    const c=transformSketchPoint(el,Number(el.getAttribute('cx')),Number(el.getAttribute('cy'))),cx=c.x-300, cy=200-c.y;
    const ox=Number($('sketchOffsetX').value)||0, oy=Number($('sketchOffsetY').value)||0, oz=Number($('sketchOffsetZ').value)||0;
    if($('sketchPlane').value==='FACE'&&activeSketchFrame){
      const f=activeSketchFrame;
      const origin=f.origin.clone().addScaledVector(f.u,cx+ox).addScaledVector(f.v,cy+oy).addScaledVector(f.n,oz);
      const ax=new oc.gp_Ax2_3(new oc.gp_Pnt_3(origin.x,origin.y,origin.z),new oc.gp_Dir_4(f.n.x,f.n.y,f.n.z));
      return new oc.BRepPrimAPI_MakeCylinder_3(ax,rx,depth).Shape();
    }
    const cyl=new oc.BRepPrimAPI_MakeCylinder_2(rx,depth,2*Math.PI);
    const tr=new oc.gp_Trsf_1();tr.SetTranslation_1(new oc.gp_Vec_4(cx+ox,cy+oy,oz));
    return cyl.Shape().Moved(new oc.TopLoc_Location_2(tr),false);
  }
  if(pts.length<3) throw new Error('Profil musi mieć co najmniej trzy punkty.');
  const polygon=new oc.BRepBuilderAPI_MakePolygon_1();
  const plane=$('sketchPlane').value;
  const ox=Number($('sketchOffsetX').value)||0, oy=Number($('sketchOffsetY').value)||0, oz=Number($('sketchOffsetZ').value)||0;
  const to3D=([u,v])=>{
    if(plane==='FACE'&&activeSketchFrame){
      const f=activeSketchFrame;
      const p=f.origin.clone().addScaledVector(f.u,u+ox).addScaledVector(f.v,v+oy).addScaledVector(f.n,oz);
      return [p.x,p.y,p.z];
    }
    return plane==='XY'?[u+ox,v+oy,oz]:plane==='XZ'?[u+ox,oy,v+oz]:[ox,u+oy,v+oz];
  };
  for(const p of pts){const q=to3D(p);polygon.Add_1(new oc.gp_Pnt_3(q[0],q[1],q[2]));}
  polygon.Close();
  if(!polygon.IsDone()) throw new Error('Nie udało się zamknąć konturu szkicu.');
  const faceMaker=new oc.BRepBuilderAPI_MakeFace_15(polygon.Wire(),false);
  if(!faceMaker.IsDone()) throw new Error('Kontur nie tworzy poprawnej płaskiej powierzchni.');
  const vec=plane==='FACE'&&activeSketchFrame
    ?new oc.gp_Vec_4(activeSketchFrame.n.x*depth,activeSketchFrame.n.y*depth,activeSketchFrame.n.z*depth)
    :plane==='XY'?new oc.gp_Vec_4(0,0,depth):plane==='XZ'?new oc.gp_Vec_4(0,-depth,0):new oc.gp_Vec_4(depth,0,0);
  const prism=new oc.BRepPrimAPI_MakePrism_1(faceMaker.Face(),vec,true,true);
  if(!prism.IsDone()) throw new Error('OCCT nie utworzył bryły z profilu.');
  return prism.Shape();
}
$('extrudeButton').addEventListener('click',async()=>{
  const contours=[...svg.querySelectorAll('.sketch-shape')];
  if(contours.length!==1){$('sketchInfo').textContent='Na tym etapie wyciągaj jeden zamknięty profil naraz. Wybierz lub usuń pozostałe kontury.';return;}
  if(!oc){$('sketchInfo').textContent='Kernel OCCT jeszcze się ładuje.';return;}
  const depth=Math.max(1,Number($('extrudeDepth').value)||100);
  $('extrudeButton').disabled=true;
  try {
    let lastShape=null;
    for(const el of contours) lastShape=makeOcctProfile(el,depth);
    const operation=$('solidOperation').value;
    featureCount++;
    const target=selected.find(b=>b.shape);
    if(operation!=='new'&&!target) throw new Error('Zaznacz istniejącą bryłę OCCT jako element docelowy operacji.');
    if(operation!=='new') {
      const progress=new oc.Message_ProgressRange_1();
      const boolOp=operation==='cut'
        ? new oc.BRepAlgoAPI_Cut_3(target.shape,lastShape,progress)
        : operation==='fuse'
          ? new oc.BRepAlgoAPI_Fuse_3(target.shape,lastShape,progress)
          : new oc.BRepAlgoAPI_Common_3(target.shape,lastShape,progress);
      boolOp.Build(new oc.Message_ProgressRange_1());
      if(!boolOp.IsDone()) throw new Error('Operacja boolowska OCCT nie została zakończona. Sprawdź przecięcie brył.');
      lastShape=boolOp.Shape();
    }
    const url=await exportCadShape(lastShape);
    await new Promise((resolve,reject)=>gltfLoader.load(url,gltf=>{
      const group=new THREE.Group();
      gltf.scene.traverse(o=>{if(o.isMesh)o.material=new THREE.MeshStandardMaterial({color:0x278ed2,metalness:.22,roughness:.34,side:THREE.DoubleSide});});
      group.add(gltf.scene); assembly.add(group);
      let pickMesh=null;gltf.scene.traverse(o=>{if(o.isMesh&&!pickMesh)pickMesh=o;});
      let body;
      if(operation!=='new') {
        body=target;
        if(body.container) assembly.remove(body.container); else assembly.remove(body.mesh);
        body.mesh=pickMesh||gltf.scene; body.container=group; body.shape=lastShape;
        body.name=body.name+' · '+({cut:'wycięcie',fuse:'suma',common:'część wspólna'}[operation]);
      } else {
        body={mesh:pickMesh||gltf.scene,name:'Bryła '+featureCount,kind:'OCCT B-Rep',root:null,container:group,shape:lastShape};
        bodies.push(body);
        $('bodyList').insertAdjacentHTML('beforeend','<div class="body-row"><span class="swatch moving"></span>'+body.name+' · OCCT</div>');
      }
      selectBody(body);
      const priorFeature = cadDocument.features[cadDocument.features.length - 1];
      const depthParameterId = addParameter(cadDocument, { name: 'Wysokość wyciągnięcia ' + featureCount, value: depth, unit: 'mm' });
      const sketchDefinition = {
        plane: $('sketchPlane').value,
        offset: { x: Number($('sketchOffsetX').value)||0, y: Number($('sketchOffsetY').value)||0, z: Number($('sketchOffsetZ').value)||0 },
        contours: contours.map(el => ({ kind: el.dataset.kind, attributes: Object.fromEntries([...el.attributes].filter(a => a.name !== 'class').map(a => [a.name,a.value])), points: el.dataset.points ? JSON.parse(el.dataset.points) : null }))
      };
      const feature = addFeature(cadDocument, {
        type: operation === 'new' ? 'extrude' : 'boolean-' + operation,
        name: ({new:'Wyciągnięcie',cut:'Wycięcie',fuse:'Suma brył',common:'Część wspólna'}[operation]) + ' ' + featureCount,
        dependsOn: priorFeature ? [priorFeature.id] : [],
        parameterIds: [depthParameterId],
        definition: { sketch: sketchDefinition, parameters: { depth: { id: depthParameterId, value: depth, unit: 'mm' } }, operation },
        result: { kernel: 'OCCT', representation: 'B-Rep', valid: true }
      });
      refreshFeatureTree();
      saveProjectToBrowser();
      $('sketchInfo').textContent='Utworzono bryłę B-Rep przez Open CASCADE. Definicja szkicu i parametry zostały zapisane w historii projektu.';
      if(currentCadUrl)URL.revokeObjectURL(currentCadUrl);currentCadUrl=url;
      resolve();
    },undefined,reject));
    setStatus('OCCT · OPERACJA ZAKOŃCZONA');
  } catch(err) {
    console.error(err);$('sketchInfo').textContent='Błąd OCCT: '+(err?.message||err);
    setStatus('BŁĄD MODELOWANIA OCCT','warning',err?.message||String(err));
  } finally {$('extrudeButton').disabled=false;}
});


// --- Parametric document persistence: editable feature definitions and parameters.
$('saveProject').addEventListener('click', () => {
  try {
    const data = serializeCadDocument(cadDocument);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = (cadDocument.name || 'kim-projekt').replace(/[^a-z0-9-_]+/gi, '-') + '.kimcad.json';
    link.click(); URL.revokeObjectURL(url);
    saveProjectToBrowser();
    $('documentState').textContent = 'Definicja projektu zapisana · ' + cadDocument.features.length + ' cech';
  } catch (error) { setStatus('BŁĄD ZAPISU PROJEKTU', true); $('sketchInfo').textContent = error.message; }
});
$('loadProject').addEventListener('click', () => $('projectFile').click());
$('projectFile').addEventListener('change', async event => {
  const file = event.target.files?.[0]; if (!file) return;
  try {
    cadDocument = parseCadDocument(await file.text());
    featureCount = cadDocument.features.length;
    refreshFeatureTree();
    saveProjectToBrowser();
    $('documentState').textContent = 'Wczytano historię i parametry · geometria wymaga ponownego odtworzenia cech';
    $('sketchInfo').textContent = 'Wczytano definicję projektu. Ten etap odtwarza drzewo i parametry; automatyczne odtworzenie brył z historii będzie kolejnym zadaniem.';
    setStatus('DOKUMENT PARAMETRYCZNY WCZYTANY');
  } catch (error) { setStatus('BŁĄD ODCZYTU PROJEKTU', true); $('sketchInfo').textContent = error.message; }
  event.target.value = '';
});
try {
  const saved = localStorage.getItem(PROJECT_STORAGE_KEY);
  if (saved) { cadDocument = parseCadDocument(saved); featureCount = cadDocument.features.length; refreshFeatureTree(); }
} catch (error) { console.warn('Pominięto uszkodzony lokalny zapis projektu.', error); }

const constraintLibrary={
  fixed:{label:'Sztywne',desc:'Brak ruchu między elementami',dof:0},
  revolute:{label:'Zawias / obrót',desc:'Obrót wokół wspólnej osi z ogranicznikami',dof:1},
  slider:{label:'Prowadnica / przesuw',desc:'Przesuw wzdłuż jednej osi',dof:1},
  cylindrical:{label:'Obrót + przesuw',desc:'Dwa niezależne ruchy wzdłuż wspólnej osi',dof:2},
  ball:{label:'Przegub kulowy',desc:'Obrót w trzech osiach',dof:3}
};
$('bindButton').addEventListener('click',()=>{
  if(selected.length!==2)return;
  const type=$('constraintType').value,def=constraintLibrary[type];
  const child=selected[1].mesh;
  const parent=selected[0].mesh;
  scene.updateMatrixWorld(true);
  const a=new THREE.Box3().setFromObject(parent).getCenter(new THREE.Vector3());
  const b=new THREE.Box3().setFromObject(child).getCenter(new THREE.Vector3());
  const pivotWorld=a.add(b).multiplyScalar(.5);
  const pivotLocal=assembly.worldToLocal(pivotWorld.clone());
  const pivot=new THREE.Group();pivot.position.copy(pivotLocal);assembly.add(pivot);pivot.attach(child);
  activeJoint={type,parent:selected[0],child:selected[1],pivot,min:Number($('jointMin').value)||-90,max:Number($('jointMax').value)||90,angle:0,start:pivot.position.clone()};
  selected[1].root=pivot;
  $('jointInfo').textContent=def.label+' · '+def.dof+' stopni swobody. '+def.desc+'.';
  $('jointInfo').classList.add('visible');$('jointMotionValue').textContent='0.0';
  setStatus('Zapisano wiązanie: '+def.label+'. To wstępna definicja relacji między bryłami.');
});
$('constraintType').addEventListener('change',e=>{
  const isRev=e.target.value==='revolute';
  $('jointLimits').hidden=!isRev;
  $('jointInfo').textContent=constraintLibrary[e.target.value].desc;
});

$('showAxes').addEventListener('change',e=>{axis.visible=e.target.checked;marker.visible=e.target.checked;});
function resize(){const w=host.clientWidth,h=host.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}
new ResizeObserver(resize).observe(host);
let last=0;
function animate(t){
  requestAnimationFrame(animate);
  if(playing&&t-last>16){last=t;const next=hingeAngle+.8;if(next>maxAngle){playing=false;$('play').textContent='Uruchom ruch';}else setHingeAngle(next);}
  orbit.update();renderer.render(scene,camera);
}
resize();animate(0);
async function fetchKernelWasm() {
  const response = await fetch(openCascadeWasmUrl, { cache: 'force-cache' });
  if (!response.ok) throw new Error('Nie można pobrać pliku OCCT WASM: HTTP ' + response.status);
  const total = Number(response.headers.get('content-length')) || 0;
  if (!response.body?.getReader) return new Uint8Array(await response.arrayBuffer());
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); loaded += value.byteLength;
    const mb = (loaded / 1048576).toFixed(1);
    const totalMb = total ? (total / 1048576).toFixed(1) : null;
    const pct = total ? Math.min(100, Math.round(loaded / total * 100)) : null;
    setKernelStatus(pct === null ? 'OCCT · POBIERANIE ' + mb + ' MB' : 'OCCT · POBIERANIE ' + pct + '%',
      'loading', totalMb ? mb + ' z ' + totalMb + ' MB · pobieranie WebAssembly' : mb + ' MB · pobieranie WebAssembly');
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  if (!loaded) throw new Error('Plik OCCT WASM jest pusty.');
  return bytes;
}
async function startOpenCascade() {
  if (oc || kernelLoading) return;
  kernelLoading = true;
  $('retryKernel').disabled = true;
  $('extrudeButton').disabled = true;
  try {
    setKernelStatus('OCCT · POBIERANIE', 'loading', 'Pobieranie silnika geometrii Open CASCADE WebAssembly.');
    const wasmBinary = await fetchKernelWasm();
    setKernelStatus('OCCT · KOMPILACJA', 'loading',
      'Pobrano ' + (wasmBinary.byteLength / 1048576).toFixed(1) + ' MB · kompilowanie kernela i przygotowanie API CAD.');
    oc = await openCascadeFactory({
      wasmBinary,
      locateFile: path => path.endsWith('.wasm') ? openCascadeWasmUrl : path
    });
    $('extrudeButton').disabled = false;
    setKernelStatus('OCCT · GOTOWY', 'ready',
      'Silnik B-Rep działa. Operacje bryłowe są wykonywane przez Open CASCADE; Three.js służy do wizualizacji.');
    $('sketchInfo').textContent = 'Kernel OCCT gotowy. Możesz tworzyć szkice i wyciągać rzeczywiste bryły B-Rep.';
  } catch (e) {
    console.error(e);
    oc = null;
    setKernelStatus('OCCT · BŁĄD STARTU', 'error', e?.message || String(e));
    $('sketchInfo').textContent = 'Nie uruchomiono kernela OCCT: ' + (e?.message || e);
    setStatus('BŁĄD ŁADOWANIA OCCT', true);
  } finally {
    kernelLoading = false;
    $('retryKernel').disabled = false;
  }
}
$('retryKernel').addEventListener('click', startOpenCascade);
startOpenCascade();
