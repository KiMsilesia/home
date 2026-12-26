import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';

const viewport=document.querySelector('#viewport');
const loading=document.querySelector('#loading');
const scene=new THREE.Scene(); scene.background=new THREE.Color(0x091d37);
const camera=new THREE.PerspectiveCamera(42,1,1,10000); camera.position.set(850,700,850);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false}); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.shadowMap.enabled=true; viewport.appendChild(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.target.set(0,0,0);
scene.add(new THREE.HemisphereLight(0xb9dcff,0x243650,2.1));
const key=new THREE.DirectionalLight(0xffffff,2.2); key.position.set(500,800,600); key.castShadow=true; scene.add(key);
const fill=new THREE.DirectionalLight(0x3c9fff,1.0); fill.position.set(-500,250,-400); scene.add(fill);
let grid=new THREE.GridHelper(1800,36,0x2a5b84,0x173b5d); grid.position.y=-1; scene.add(grid);
let model=null;
const el=id=>document.getElementById(id);
function number(id){return Math.max(0,Number(el(id).value)||0)}
function createModel(){
 const x=Math.max(20,number('length')),y=Math.max(20,number('width')),z=Math.max(10,number('height'));
 const d=Math.min(number('diameter'),Math.min(x,y)-2); const hx=Math.min(x,number('holeX')),hy=Math.min(y,number('holeY'));
 const shape=new THREE.Shape(); shape.moveTo(-x/2,-y/2);shape.lineTo(x/2,-y/2);shape.lineTo(x/2,y/2);shape.lineTo(-x/2,y/2);shape.closePath();
 if(d>0){const hole=new THREE.Path();hole.absellipse(hx-x/2,hy-y/2,d/2,d/2,0,Math.PI*2,true,0);shape.holes.push(hole);}
 const geo=new THREE.ExtrudeGeometry(shape,{depth:z,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:1.2,bevelThickness:1.2,curveSegments:48});
 geo.translate(0,0,-z/2);geo.computeVertexNormals();
 const mat=new THREE.MeshStandardMaterial({color:0x2d8ed0,metalness:.28,roughness:.32});
 const mesh=new THREE.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=true;
 const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geo,28),new THREE.LineBasicMaterial({color:0x9bdcff,transparent:true,opacity:.58}));
 const group=new THREE.Group();group.add(mesh,edges);group.rotation.x=-Math.PI/2;
 if(model)scene.remove(model);model=group;scene.add(model);
 el('modelState').textContent=`Model podglądowy: ${x} × ${y} × ${z} mm · otwór Ø ${d} mm`;
 el('loading').style.display='none';
}
function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}
function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera)}
el('build').addEventListener('click',createModel);
el('reset').addEventListener('click',()=>{Object.entries({length:600,width:400,height:120,diameter:80,holeX:300,holeY:200}).forEach(([k,v])=>el(k).value=v);createModel();});
el('homeView').addEventListener('click',()=>{camera.position.set(850,700,850);controls.target.set(0,0,0);controls.update()});
el('gridToggle').addEventListener('click',()=>{grid.visible=!grid.visible});
['length','width','height','diameter','holeX','holeY'].forEach(id=>el(id).addEventListener('keydown',e=>{if(e.key==='Enter')createModel()}));
new ResizeObserver(resize).observe(viewport);resize();createModel();animate();