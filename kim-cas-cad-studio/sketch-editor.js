// KiM STUDIO CAD — edytor szkicu 2D (niezależny od renderera 3D).
export function attachSketchEditor(svg, onChange = () => {}) {
  const NS = 'http://www.w3.org/2000/svg';
  let selected = null, mode = 'draw', drag = null;
  const undoStack = [], redoStack = [];
  const shapes = () => [...svg.querySelectorAll('.sketch-shape')];
  const snapshot = () => shapes().map(el => ({ tag:el.tagName, attrs:[...el.attributes].reduce((o,a)=>(o[a.name]=a.value,o),{}) }));
  const restore = data => {
    svg.querySelectorAll('.sketch-shape,.sketch-preview,.sketch-selection').forEach(el=>el.remove());
    selected = null;
    data.forEach(item=>{ const el=document.createElementNS(NS,item.tag); Object.entries(item.attrs).forEach(([k,v])=>el.setAttribute(k,v)); svg.appendChild(el); });
    onChange(); updateSelection();
  };
  const save = () => { undoStack.push(snapshot()); if(undoStack.length>80)undoStack.shift(); redoStack.length=0; };
  const updateSelection = () => {
    shapes().forEach(el=>el.classList.toggle('sketch-selected',el===selected));
    const label=document.getElementById('sketchSelectionInfo');
    if(label) label.textContent=selected?'Zaznaczono: '+selected.dataset.kind:'Nie zaznaczono konturu';
  };
  const point = e => { const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(svg.getScreenCTM().inverse()); };
  const matrix = el => el.transform.baseVal.consolidate()?.matrix || svg.createSVGMatrix();
  const center = el => {
    const b=el.getBBox(),m=matrix(el),p=svg.createSVGPoint();p.x=b.x+b.width/2;p.y=b.y+b.height/2;
    return p.matrixTransform(m);
  };
  const setMode = next => {
    mode=next;
    document.querySelectorAll('[data-editor-tool]').forEach(b=>b.classList.toggle('active',b.dataset.editorTool===mode));
    svg.style.cursor=mode==='select'?'default':'crosshair';
    const note=document.getElementById('sketchSelectionInfo');
    if(note) note.textContent=mode==='select'?'Tryb zaznaczania: kliknij kontur i przeciągnij, aby go przesunąć.':'Tryb rysowania: wybierz kształt i narysuj kontur.';
  };
  document.querySelectorAll('[data-editor-tool]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.editorTool)));
  svg.addEventListener('pointerdown',e=>{
    if(mode!=='select') return;
    e.preventDefault();e.stopImmediatePropagation();
    const el=e.target.closest?.('.sketch-shape');
    if(!el || !svg.contains(el)){selected=null;updateSelection();return;}
    e.preventDefault();e.stopImmediatePropagation();selected=el;save();const p=point(e);
    drag={x:p.x,y:p.y,base:matrix(el),pointerId:e.pointerId};
    svg.setPointerCapture(e.pointerId);updateSelection();
  },true);
  svg.addEventListener('pointermove',e=>{
    if(!drag||!selected)return;
    const p=point(e),dx=p.x-drag.x,dy=p.y-drag.y;
    const snap=10,tx=Math.round(dx/snap)*snap,ty=Math.round(dy/snap)*snap;
    const m=drag.base;
    selected.setAttribute('transform',`matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e+tx} ${m.f+ty})`);
  });
  const end=()=>{if(!drag)return;drag=null;onChange();};
  svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
  document.getElementById('duplicateSketch')?.addEventListener('click',()=>{
    if(!selected)return;save();const copy=selected.cloneNode(true);copy.removeAttribute('id');
    const m=matrix(copy);copy.setAttribute('transform',`matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e+20} ${m.f+20})`);
    svg.appendChild(copy);selected=copy;updateSelection();onChange();
  });
  document.getElementById('deleteSketch')?.addEventListener('click',()=>{if(!selected)return;save();selected.remove();selected=null;updateSelection();onChange();});
  document.getElementById('rotateSketch')?.addEventListener('click',()=>{
    if(!selected)return;save();const c=center(selected),m=matrix(selected);
    const r=svg.createSVGMatrix().translate(c.x,c.y).rotate(15).translate(-c.x,-c.y).multiply(m);
    selected.setAttribute('transform',`matrix(${r.a} ${r.b} ${r.c} ${r.d} ${r.e} ${r.f})`);onChange();
  });
  document.getElementById('undoSketch')?.addEventListener('click',()=>{if(!undoStack.length)return;redoStack.push(snapshot());restore(undoStack.pop());});
  document.getElementById('redoSketch')?.addEventListener('click',()=>{if(!redoStack.length)return;undoStack.push(snapshot());restore(redoStack.pop());});
  document.getElementById('clearSketch')?.addEventListener('click',()=>{selected=null;updateSelection();});
  document.addEventListener('keydown',e=>{
    const tag=e.target?.tagName?.toLowerCase();if(['input','textarea','select'].includes(tag))return;
    if((e.key==='Delete'||e.key==='Backspace')&&selected){e.preventDefault();document.getElementById('deleteSketch')?.click();}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();document.getElementById(e.shiftKey?'redoSketch':'undoSketch')?.click();}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();document.getElementById('redoSketch')?.click();}
  });
  setMode('draw');
  return { setMode, getSelected:()=>selected, snapshot };
}
