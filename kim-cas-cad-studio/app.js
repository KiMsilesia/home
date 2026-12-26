import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {computeBoundsTree,disposeBoundsTree} from 'three-mesh-bvh';
THREE.BufferGeometry.prototype.computeBoundsTree=computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree=disposeBoundsTree;
const $=id=>document.getElementById(id), host=$('viewport');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x091d37);
let camera=new THREE.PerspectiveCamera(42,1,.1,10000);camera.position.set(1050,900,1200);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.target.set(0,350,0);
scene.add(new THREE.HemisphereLight(0xc5e4ff,0x20344c,2));const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(700,1100,800);scene.add(sun);
const grid=new THREE.GridHelper(2400,48,0x2a5b84,0x173b5d);grid.position.y=-1;scene.add(grid);
const root=new THREE.Group();scene.add(root);let cabinet=new THREE.Group(),doorPivot=new THREE.Group(),hardware=new THREE.Group(),obstacle=new THREE.Group(),imported=null;root.add(cabinet,doorPivot,hardware,obstacle);
let doorMesh=null,doorAngle=0,viewMode='3d',exploded=false,animating=false;\nconst jointRecords=[];let activeJoint=null;
const mat=(color,metalness=.05,roughness=.55)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const wood=mat(0xc9bca8),frontMat=mat(0x9caec0),metal=mat(0x8eabbf,.75,.28),obMat=mat(0xd05d63,.1,.7),holeMat=mat(0x061326);
function box(parent,w,h,d,x,y,z,material){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}
function addHinge(y){const plate=box(hardware,36,90,5,-292,y,-18,metal);plate.name='Płytka montażowa zawiasu';const arm=box(hardware,52,16,18,-265,y,2,metal);arm.name='Ramię zawiasu';const cup=new THREE.Mesh(new THREE.CylinderGeometry((Number($('cupDia').value)||35)/2,(Number($('cupDia').value)||35)/2,4,40),metal);cup.rotation.x=Math.PI/2;cup.position.set(-doorW()/2+22,y,14);cup.name='Puszka Ø35';hardware.add(cup);for(const dx of [-11,11]){const screw=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.2,7,16),holeMat);screw.rotation.x=Math.PI/2;screw.position.set(-292+dx,y, -13);hardware.add(screw)}}
function doorW(){return Math.max(100,Number($('doorW').value)||596)}function doorH(){return Math.max(100,Number($('doorH').value)||713)}function doorT(){return Math.max(8,Number($('doorT').value)||18)}
function clearGroup(g){while(g.children.length){const o=g.children[g.children.length-1];g.remove(o);o.traverse?.(n=>{n.geometry?.dispose();if(Array.isArray(n.material))n.material.forEach(m=>m.dispose());else n.material?.dispose()})}}
function buildScene(){clearGroup(cabinet);clearGroup(doorPivot);clearGroup(hardware);clearGroup(obstacle);doorPivot.position.set(-300,0,14);doorMesh=box(doorPivot,doorW(),doorH(),doorT(),doorW()/2,doorH()/2,0,frontMat);doorMesh.name='Front';doorAngle=0;doorPivot.rotation.y=0;
const W=600,H=720,D=560,T=18;box(cabinet,W-2*T,H-2*T,T,0,T/2,-D+T/2,wood);box(cabinet,W-2*T,H-2*T,T,0,H-T/2,-D+T/2,wood);box(cabinet,T,H,D,-W/2+T/2,H/2,-D/2,wood);box(cabinet,T,H,D,W/2-T/2,H/2,-D/2,wood);box(cabinet,W-2*T,T,D,0,H/2,-D/2,wood);box(obstacle,420,210,35,120,350,220,obMat);obstacle.children[0].name='Przeszkoda: ściana / element sceny';generateHinges();updateVisibility();$('status').textContent='Odtworzono scenę demonstracyjną';}
function generateHinges(){clearGroup(hardware);const count=Number($('hingeCount').value),off=Number($('hingeOffset').value)||100;for(let i=0;i<count;i++){const y=count===1?doorH()/2:off+(doorH()-2*off)*i/(count-1);addHinge(y)}$('status').textContent='Wygenerowano '+count+' zestawy mocowań · puszka Ø'+$('cupDia').value+' mm';}
function updateVisibility(){cabinet.visible=$('showCabinet').checked;doorPivot.visible=$('showDoor').checked;hardware.visible=$('showHardware').checked;obstacle.visible=$('showObstacle').checked}
function updateDoor(angle){doorAngle=angle;doorPivot.rotation.y=THREE.MathUtils.degToRad(-angle);doorPivot.updateMatrixWorld(true)}
function meshes(group){const a=[];group.traverse(o=>{if(o.isMesh&&o.visible){if(!o.geometry.boundsTree)o.geometry.computeBoundsTree();a.push(o)}});return a}
function meshHit(a,b){a.updateMatrixWorld(true);b.updateMatrixWorld(true);const rel=new THREE.Matrix4().copy(a.matrixWorld).invert().multiply(b.matrixWorld);return a.geometry.boundsTree.intersectsGeometry(b.geometry,rel)}
function componentById(id){return ({cabinet,doorPivot,hardware,obstacle,imported})[id]||null}
function axisVector(axis){return axis==='x'?new THREE.Vector3(1,0,0):axis==='z'?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0)}
function createJoint(){
 const parentId=$('jointParent').value,childId=$('jointChild').value,parent=componentById(parentId),child=componentById(childId);
 if(!parent||!child||parent===child){$('jointReadout').textContent='Wybierz dwa różne, istniejące komponenty.';return}
 scene.updateMatrixWorld(true);root.updateMatrixWorld(true);
 const point=new THREE.Vector3(Number($('jointX').value)||0,Number($('jointY').value)||0,Number($('jointZ').value)||0);
 const axis=axisVector($('jointAxis').value);
 const frame=new THREE.Matrix4().compose(point,new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),axis),new THREE.Vector3(1,1,1));
 const parentFrame=new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(frame);
 const childFrame=new THREE.Matrix4().copy(child.matrixWorld).invert().multiply(frame);
 const type=$('jointType').value,min=Number($('jointMin').value)||0,max=Number($('jointMax').value)||0;
 const joint={id:jointRecords.length+1,parentId,childId,parent,child,type,axis,point,parentFrame,childFrame,min,max,value:0};
 jointRecords.push(joint);activeJoint=joint;$('jointDrive').min=min;$('jointDrive').max=max;$('jointDrive').value=0;
 renderJoint(joint);applyJoint(joint,0);$('status').textContent='Utworzono wiązanie '+type+' · '+parentId+' → '+childId;
}
function applyJoint(j,value){
 value=THREE.MathUtils.clamp(Number(value)||0,j.min,j.max);j.value=value;
 const motion=new THREE.Matrix4();
 if(j.type==='revolute'||j.type==='cylindrical')motion.makeRotationZ(THREE.MathUtils.degToRad(value));
 if(j.type==='slider')motion.makeTranslation(0,0,value);
 if(j.type==='cylindrical')motion.premultiply(new THREE.Matrix4().makeTranslation(0,0,value));
 const world=new THREE.Matrix4().copy(j.parent.matrixWorld).multiply(j.parentFrame).multiply(motion).multiply(new THREE.Matrix4().copy(j.childFrame).invert());
 j.child.matrix.copy(world);j.child.matrix.decompose(j.child.position,j.child.quaternion,j.child.scale);j.child.updateMatrix();root.updateMatrixWorld(true);
 if(j.child===doorPivot)doorAngle=value;
 $('jointReadout').textContent=j.type.toUpperCase()+' · '+value+(j.type==='revolute'?'°':' mm')+'\\n'+j.parentId+' → '+j.childId+'\\nZakres: '+j.min+' … '+j.max;
}
function renderJoint(j){$('jointList').innerHTML='';const row=document.createElement('div');row.className='result';row.textContent='Wiązanie #'+j.id+' · '+j.type+'\\n'+j.parentId+' → '+j.childId; $('jointList').appendChild(row)}
function checkCollisions(){const moving=meshes(doorPivot),fixed=[...meshes(obstacle),...meshes(cabinet),...(imported?meshes(imported):[])];let first=null,tests=0;const max=Number($('openAngle').value)||110;for(let deg=0;deg<=max;deg+=2){updateDoor(deg);for(const a of moving)for(const b of fixed){tests++;if(meshHit(a,b)){first={deg,a:a.name||'Front',b:b.name||'element sceny'};break}}if(first)break}updateDoor(max);const out=$('collisionResult');if(first){out.className='result bad';out.textContent='KOLIZJA WYKRYTA\nPierwszy kontakt: '+first.deg+'°\nElement: '+first.a+'\nZ przeszkodą: '+first.b+'\nSprawdzono par: '+tests; $('status').textContent='Kolizja przy '+first.deg+'°';}else{out.className='result good';out.textContent='BRAK KOLIZJI W BADANYM ZAKRESIE\n0° – '+max+'° · krok 2°\nAnaliza przecięć trójkątów siatek 3D.\nSprawdzono par: '+tests;$('status').textContent='Brak kolizji do '+max+'°'}return first}
function setView(mode){viewMode=mode;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===mode));if(mode==='2d'){camera=new THREE.OrthographicCamera(-850,850,850,-850,.1,10000);camera.position.set(0,1800,0);camera.up.set(0,0,-1);camera.lookAt(0,350,0);orbit.object=camera;orbit.target.set(0,350,0);$('viewTitle').textContent='Rzut z góry · 2D'}else{camera=new THREE.PerspectiveCamera(42,host.clientWidth/host.clientHeight,.1,10000);camera.position.set(1050,900,1200);camera.up.set(0,1,0);orbit.object=camera;orbit.target.set(0,350,0);$('viewTitle').textContent='Widok przestrzenny · 3D'}orbit.update();resize()}
function resize(){const w=host.clientWidth,h=host.clientHeight;if(camera.isPerspectiveCamera){camera.aspect=w/h;camera.updateProjectionMatrix()}else{const s=850;camera.left=-s*w/h;camera.right=s*w/h;camera.top=s;camera.bottom=-s;camera.updateProjectionMatrix()}renderer.setSize(w,h,false)}
function animate(){requestAnimationFrame(animate);if(animating){const next=doorAngle+1.5;if(next>=Number($('openAngle').value)){animating=false;updateDoor(Number($('openAngle').value))}else updateDoor(next)}orbit.update();renderer.render(scene,camera)}
$('createJoint').onclick=createJoint;$('jointDrive').oninput=e=>{if(activeJoint)applyJoint(activeJoint,e.target.value)};$('generate').onclick=generateHinges;$('check').onclick=checkCollisions;$('animate').onclick=()=>{animating=true;updateDoor(0)};$('reset').onclick=()=>{if(imported){root.remove(imported);imported=null}buildScene();updateDoor(0)};['showCabinet','showDoor','showHardware','showObstacle'].forEach(id=>$(id).onchange=updateVisibility);
$('doorW').onchange=buildScene;$('doorH').onchange=buildScene;$('doorT').onchange=buildScene;$('hingeCount').onchange=generateHinges;$('hingeOffset').onchange=generateHinges;$('cupDia').onchange=generateHinges;
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
$('fit').onclick=()=>{if(viewMode==='2d')setView('2d');else{camera.position.set(1050,900,1200);orbit.target.set(0,350,0);orbit.update()}};
$('explode').onclick=()=>{exploded=!exploded;cabinet.position.z=exploded?-90:0;hardware.position.x=exploded?-45:0;doorPivot.position.z=exploded?100:14;$('status').textContent=exploded?'Widok rozstrzelony':'Widok złożenia';};
$('importBtn').onclick=()=>$('fileInput').click();$('fileInput').onchange=async e=>{const file=e.target.files[0];if(!file)return;const url=URL.createObjectURL(file);try{const gltf=await new GLTFLoader().loadAsync(url);if(imported)root.remove(imported);imported=gltf.scene;imported.scale.setScalar(1);imported.position.set(0,0,280);imported.traverse(o=>{if(o.isMesh){o.name=o.name||file.name;o.geometry.computeBoundsTree()}});root.add(imported);$('status').textContent='Zaimportowano model Blender: '+file.name+' · dodany do sceny';$('showObstacle').checked=false;updateVisibility()}catch(err){$('status').textContent='Błąd importu: '+err.message}finally{URL.revokeObjectURL(url)}};
new ResizeObserver(resize).observe(host);buildScene();resize();animate();