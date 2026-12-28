import openCascadeFactory from 'opencascade.js/dist/opencascade.full.js';
import openCascadeWasmUrl from 'opencascade.js/dist/opencascade.full.wasm?url';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $ = id => document.getElementById(id);
const viewport = $('viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x091d37);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 10000);
camera.position.set(900, 750, 900);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(300, 200, 60);
scene.add(new THREE.HemisphereLight(0xc5e4ff, 0x20344c, 2.0));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(500, 900, 700); scene.add(key);
const fill = new THREE.DirectionalLight(0x3c9fff, 1.0); fill.position.set(-500, 300, -400); scene.add(fill);
const grid = new THREE.GridHelper(1800, 36, 0x2a5b84, 0x173b5d); grid.position.y = -2; scene.add(grid);
let model = null, oc = null, currentUrl = null;
const progress = new THREE.LoadingManager();
const gltfLoader = new GLTFLoader(progress);

function setStatus(text, kind, detail) {
  $('kernelStatus').textContent = text;
  $('kernelStatus').className = 'state ' + kind;
  $('kernelInfo').textContent = detail;
}
function val(id) { return Number($(id).value); }

async function exportShapeToGlb(shape) {
  const doc = new oc.TDocStd_Document(new oc.TCollection_ExtendedString_1());
  const shapeTool = oc.XCAFDoc_DocumentTool.ShapeTool(doc.Main()).get();
  shapeTool.SetShape(shapeTool.NewShape(), shape);
  new oc.BRepMesh_IncrementalMesh_2(shape, 0.15, false, 0.15, false);
  const writer = new oc.RWGltf_CafWriter(new oc.TCollection_AsciiString_2('./kim-result.glb'), true);
  const progressRange = new oc.Message_ProgressRange_1();
  const written = writer.Perform_2(new oc.Handle_TDocStd_Document_2(doc), new oc.TColStd_IndexedDataMapOfStringString_1(), progressRange);
  if (written === false) throw new Error('Eksporter RWGltf_CafWriter zwrócił FALSE — zapis GLB nie powiódł się.');
  let bytes;
  try { bytes = oc.FS.readFile('./kim-result.glb', { encoding: 'binary' }); }
  catch (e) { throw new Error('OCCT nie utworzył pliku kim-result.glb: ' + (e?.message || e)); }
  if (!bytes || bytes.length < 20) throw new Error('Plik GLB jest pusty lub niekompletny.');
  return URL.createObjectURL(new Blob([bytes.buffer], { type: 'model/gltf-binary' }));
}

async function calculate() {
  if (!oc) return;
  const x = Math.max(20, val('length')), y = Math.max(20, val('width')), z = Math.max(10, val('height'));
  const d = Math.max(1, Math.min(val('diameter'), Math.min(x, y) - 2));
  const hx = Math.max(d / 2, Math.min(x - d / 2, val('holeX')));
  const hy = Math.max(d / 2, Math.min(y - d / 2, val('holeY')));
  $('build').disabled = true;
  let stage = 'MakeBox — tworzenie bryły bazowej';
  $('result').textContent = 'OCCT: ' + stage;
  try {
    // All dimensions and the final solid are calculated by the Open CASCADE B-Rep kernel.
    const boxMaker = new oc.BRepPrimAPI_MakeBox_2(x, y, z);
    stage = 'MakeCylinder — tworzenie narzędzia otworu'; $('result').textContent = 'OCCT: ' + stage;
    const toolMaker = new oc.BRepPrimAPI_MakeCylinder_2(d / 2, z + 2, 2 * Math.PI);
    stage = 'gp_Trsf — pozycjonowanie otworu'; $('result').textContent = 'OCCT: ' + stage;
    const transform = new oc.gp_Trsf_1();
    transform.SetTranslation_1(new oc.gp_Vec_4(hx, hy, -1));
    const location = new oc.TopLoc_Location_2(transform);
    const cutter = toolMaker.Shape().Moved(location, false);
    stage = 'BRepAlgoAPI_Cut — odejmowanie brył'; $('result').textContent = 'OCCT: ' + stage;
    const cut = new oc.BRepAlgoAPI_Cut_3(boxMaker.Shape(), cutter, new oc.Message_ProgressRange_1());
    cut.Build(new oc.Message_ProgressRange_1());
    if (!cut.IsDone()) throw new Error('OCCT nie zakończył operacji BRepAlgoAPI_Cut.');
    stage = 'RWGltf_CafWriter — eksport do GLB'; $('result').textContent = 'OCCT: ' + stage;
    const resultShape = cut.Shape();
    const url = await exportShapeToGlb(resultShape);
    stage = 'GLTFLoader — wczytywanie modelu'; $('result').textContent = 'OCCT: ' + stage;
    await new Promise((resolve, reject) => gltfLoader.load(url, gltf => {
      if (model) scene.remove(model);
      model = gltf.scene;
      model.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshStandardMaterial({ color: 0x2d8ed0, metalness: .24, roughness: .32, side: THREE.DoubleSide }); o.castShadow = true; } });
      scene.add(model);
      if (currentUrl) URL.revokeObjectURL(currentUrl);
      currentUrl = url;
      $('loading').style.display = 'none';
      $('result').textContent = 'Boolean Cut: OK · ' + x + ' × ' + y + ' × ' + z + ' mm · Ø' + d;
      setStatus('KERNEL GOTOWY · OPERACJA OK', 'ok', 'Wynik B-Rep został utworzony przez Open CASCADE i przekazany do Three.js jako GLB.');
      $('build').disabled = false;
      resolve();
    }, undefined, reject));
  } catch (error) {
    console.error(error);
    const message = (error?.message || String(error));
    setStatus('BŁĄD: ' + stage, 'error', message + (error?.stack ? '\\n\\n' + error.stack : ''));
    $('result').textContent = 'Awaria na etapie: ' + stage + ' — ' + message;
    $('build').disabled = false;
    $('loading').style.display = 'none';
  }
}

async function fetchWasmBinary(url) {
  const response = await fetch(url, { cache: 'force-cache' });
  if (!response.ok) {
    throw new Error(`Pobranie kernela WASM nie powiodło się: HTTP ${response.status} (${url})`);
  }
  const total = Number(response.headers.get('content-length')) || 0;
  if (!response.body?.getReader) {
    setStatus('POBIERANIE KERNELU…', 'loading', 'Serwer odpowiedział poprawnie. Pobieranie pliku Open CASCADE.');
    return new Uint8Array(await response.arrayBuffer());
  }
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    const mb = (loaded / 1048576).toFixed(1);
    const totalMb = total ? (total / 1048576).toFixed(1) : null;
    const percent = total ? Math.min(100, Math.round(loaded / total * 100)) : null;
    const progressText = percent === null ? `POBIERANIE WASM… ${mb} MB` : `POBIERANIE WASM… ${percent}%`;
    const detail = totalMb ? `Pobrano ${mb} z ${totalMb} MB. Następnie rozpocznie się kompilacja WebAssembly.` : `Pobrano ${mb} MB. Oczekiwanie na koniec transferu.`;
    setStatus(progressText, 'loading', detail);
    $('loading').textContent = progressText + ' · ' + detail;
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (!loaded) throw new Error('Serwer zwrócił pusty plik WASM (0 bajtów).');
  return bytes;
}

async function start() {
  const button = $('startKernel');
  if (oc) {
    setStatus('KERNEL GOTOWY', 'ok', 'Kernel OCCT już działa. Uruchamiam ponownie test rzeczywistej bryły B-Rep.');
    await calculate();
    return;
  }
  button.disabled = true;
  button.textContent = 'Trwa uruchamianie kernela…';
  $('loading').style.display = 'grid';
  $('loading').textContent = 'Sprawdzanie pliku Open CASCADE…';
  try {
    setStatus('SPRAWDZANIE PLIKU OCCT…', 'loading', 'Sprawdzam dostępność pliku WebAssembly na GitHub Pages.');
    const wasmBinary = await fetchWasmBinary(openCascadeWasmUrl);
    $('loading').textContent = 'Pobrano plik. Kompilowanie kernela OCCT…';
    setStatus('KOMPILACJA KERNELU OCCT…', 'loading', `Pobrano ${(wasmBinary.byteLength / 1048576).toFixed(1)} MB. Przeglądarka kompiluje WebAssembly i przygotowuje powiązania CAD.`);
    // Pass the downloaded bytes explicitly. This separates network failures from
    // Emscripten/WebAssembly initialization failures and gives a visible download meter.
    oc = await openCascadeFactory({
      wasmBinary,
      locateFile: (path) => path.endsWith('.wasm') ? openCascadeWasmUrl : path
    });
    setStatus('KERNEL GOTOWY', 'ok', 'Open CASCADE WebAssembly został uruchomiony. Tworzenie brył odbywa się w kernelu.');
    button.disabled = false;
    button.textContent = 'Kernel działa — sprawdź ponownie';
    $('build').disabled = false;
    await calculate();
  } catch (error) {
    console.error(error);
    const message = error?.message || String(error);
    setStatus('NIE UDAŁO SIĘ URUCHOMIĆ OCCT', 'error', message);
    $('loading').style.display = 'grid';
    $('loading').textContent = 'Błąd uruchamiania OCCT: ' + message;
    button.disabled = false;
    button.textContent = 'Ponów próbę uruchomienia OCCT';
  }
}
function resize() { const w = viewport.clientWidth, h = viewport.clientHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); }
function animate() { requestAnimationFrame(animate); controls.update(); renderer.render(scene, camera); }
$('build').addEventListener('click', calculate);
$('startKernel').addEventListener('click', start);
$('reset').addEventListener('click', () => { Object.entries({length:600,width:400,height:120,diameter:80,holeX:300,holeY:200}).forEach(([k,v]) => $(k).value = v); calculate(); });
$('home').addEventListener('click', () => { camera.position.set(900,750,900); controls.target.set(300,200,60); controls.update(); });
['length','width','height','diameter','holeX','holeY'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') calculate(); }));
new ResizeObserver(resize).observe(viewport);
resize(); animate();
