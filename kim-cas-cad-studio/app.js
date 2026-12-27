import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = id => document.getElementById(id);
const host = $('viewport');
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
light.position.set(300, 500, 400);
scene.add(light);
const grid = new THREE.GridHelper(900, 30, 0x2a5b84, 0x173b5d);
grid.position.y = -18;
scene.add(grid);

const fixedMat = new THREE.MeshStandardMaterial({ color: 0x4789bd, metalness: .25, roughness: .4 });
const movingMat = new THREE.MeshStandardMaterial({ color: 0x43b9a2, metalness: .2, roughness: .38 });
const pinMat = new THREE.MeshStandardMaterial({ color: 0xd5e1ed, metalness: .85, roughness: .2 });
const assembly = new THREE.Group();
scene.add(assembly);
const fixed = new THREE.Mesh(new THREE.BoxGeometry(210, 24, 54), fixedMat);
fixed.position.set(-135, 0, 0);
fixed.name = 'Element A · zakotwiony';
assembly.add(fixed);

const hinge = new THREE.Group();
hinge.position.set(0, 0, 0);
assembly.add(hinge);
const moving = new THREE.Mesh(new THREE.BoxGeometry(240, 24, 54), movingMat);
moving.position.set(135, 0, 0);
moving.name = 'Element B · ruchomy';
hinge.add(moving);

const pin = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 62, 32), pinMat);
pin.position.set(0, 0, 0);
assembly.add(pin);
const capTop = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 5, 32), pinMat);
capTop.position.y = 33.5;
assembly.add(capTop);
const capBottom = capTop.clone();
capBottom.position.y = -33.5;
assembly.add(capBottom);

const anchorMarker = new THREE.Mesh(
  new THREE.SphereGeometry(5, 20, 12),
  new THREE.MeshBasicMaterial({ color: 0xffc857 })
);
anchorMarker.position.set(0, 0, 0);
assembly.add(anchorMarker);

const axes = new THREE.AxesHelper(90);
axes.position.set(0, 28, 0);
assembly.add(axes);

const EPS = 0.015;
function obbIntersects(a, b) {
  a.updateMatrixWorld(true);
  b.updateMatrixWorld(true);
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  a.getWorldQuaternion(qa);
  b.getWorldQuaternion(qb);
  const ca = new THREE.Vector3();
  const cb = new THREE.Vector3();
  a.getWorldPosition(ca);
  b.getWorldPosition(cb);
  const ha = a.geometry.parameters;
  const hb = b.geometry.parameters;
  const ea = [ha.width / 2, ha.height / 2, ha.depth / 2];
  const eb = [hb.width / 2, hb.height / 2, hb.depth / 2];
  const unit = [
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 1)
  ];
  const aa = unit.map(v => v.clone().applyQuaternion(qa));
  const ab = unit.map(v => v.clone().applyQuaternion(qb));
  const delta = cb.sub(ca);
  const candidates = [...aa, ...ab];
  for (const x of aa) for (const y of ab) candidates.push(new THREE.Vector3().crossVectors(x, y));
  for (const raw of candidates) {
    if (raw.lengthSq() < 1e-10) continue;
    const axis = raw.normalize();
    let ra = 0, rb = 0;
    for (let i = 0; i < 3; i++) {
      ra += ea[i] * Math.abs(axis.dot(aa[i]));
      rb += eb[i] * Math.abs(axis.dot(ab[i]));
    }
    const overlap = ra + rb - Math.abs(delta.dot(axis));
    if (overlap <= EPS) return false;
  }
  return true;
}

let angle = 0;
let playing = false;
let dragMode = 'rotate';
let dragging = false;
let dragStartX = 0;
let dragStartAngle = 0;
let dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let dragOffset = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const selectable = [fixed, moving];
function setMode(mode) {
  dragMode = mode;
  $('modeMove').classList.toggle('active', mode === 'move');
  $('modeRotate').classList.toggle('active', mode === 'rotate');
  $('interactionHint').textContent = mode === 'move'
    ? 'Chwyć dowolny element i przeciągnij, aby przesunąć cały połączony układ.'
    : 'Chwyć element B i przeciągnij w lewo lub w prawo, aby obracać go wokół zawiasu.';
}
$('modeMove').addEventListener('click', () => setMode('move'));
$('modeRotate').addEventListener('click', () => setMode('rotate'));
function updatePointer(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
}
renderer.domElement.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  updatePointer(event);
  const hits = raycaster.intersectObjects(selectable, false);
  if (!hits.length) return;
  const picked = hits[0].object;
  dragging = true;
  renderer.domElement.setPointerCapture(event.pointerId);
  orbit.enabled = false;
  renderer.domElement.style.cursor = 'grabbing';
  dragStartX = event.clientX;
  dragStartAngle = angle;
  if (dragMode === 'move') {
    const hit = new THREE.Vector3();
    raycaster.ray.intersectPlane(dragPlane, hit);
    dragOffset.copy(assembly.position).sub(hit);
  } else if (picked === fixed) {
    dragging = false;
    orbit.enabled = true;
    renderer.domElement.releasePointerCapture(event.pointerId);
  }
});
renderer.domElement.addEventListener('pointermove', event => {
  if (!dragging) return;
  if (dragMode === 'rotate') {
    setAngle(dragStartAngle + (event.clientX - dragStartX) * 0.65);
  } else {
    updatePointer(event);
    const hit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(dragPlane, hit)) {
      assembly.position.copy(hit.add(dragOffset));
    }
  }
});
function stopDrag(event) {
  if (!dragging) return;
  dragging = false;
  orbit.enabled = true;
  renderer.domElement.style.cursor = 'grab';
  if (event && renderer.domElement.hasPointerCapture(event.pointerId)) {
    renderer.domElement.releasePointerCapture(event.pointerId);
  }
}
renderer.domElement.addEventListener('pointerup', stopDrag);
renderer.domElement.addEventListener('pointercancel', stopDrag);
renderer.domElement.style.cursor = 'grab';
setMode('rotate');
let lastFrame = 0;
function setAngle(next, report = true) {
  const target = THREE.MathUtils.clamp(Number(next) || 0, 0, 180);
  const direction = Math.sign(target - angle);
  if (!direction) return;
  const start = angle;
  const steps = Math.max(1, Math.ceil(Math.abs(target - start) / 0.5));
  let blocked = false;
  for (let i = 1; i <= steps; i++) {
    const candidate = start + (target - start) * i / steps;
    hinge.rotation.y = THREE.MathUtils.degToRad(candidate);
    hinge.updateMatrixWorld(true);
    if (obbIntersects(fixed, moving)) {
      blocked = true;
      angle = start + (target - start) * (i - 1) / steps;
      hinge.rotation.y = THREE.MathUtils.degToRad(angle);
      hinge.updateMatrixWorld(true);
      break;
    }
    angle = candidate;
  }
  $('angleValue').textContent = angle.toFixed(1) + '°';
  $('angleSlider').value = angle;
  $('status').textContent = blocked
    ? 'Ruch zatrzymany: elementy weszłyby w kolizję.'
    : 'Ruch dozwolony · punkt zawiasu pozostaje nieruchomy.';
  $('status').className = blocked ? 'status warning' : 'status good';
  if (report && blocked) { playing = false; $('play').textContent = 'Uruchom ruch'; }
}
$('angleSlider').addEventListener('input', e => { playing = false; setAngle(e.target.value); });
$('play').addEventListener('click', () => { playing = !playing; $('play').textContent = playing ? 'Pauza' : 'Uruchom ruch'; });
$('reset').addEventListener('click', () => { playing = false; setAngle(0); $('play').textContent = 'Uruchom ruch'; });
$('showAxes').addEventListener('change', e => { axes.visible = e.target.checked; anchorMarker.visible = e.target.checked; });
function resize() {
  const w = host.clientWidth, h = host.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
new ResizeObserver(resize).observe(host);
function animate(time) {
  requestAnimationFrame(animate);
  if (playing && time - lastFrame > 16) {
    lastFrame = time;
    if (angle >= 180) { playing = false; $('play').textContent = 'Uruchom ruch'; }
    else setAngle(Math.min(180, angle + 0.7));
  }
  orbit.update();
  renderer.render(scene, camera);
}
resize();
animate(0);
