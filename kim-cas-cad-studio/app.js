import { createEditor, boundsOf, cloneShape, resolveRectangle } from './sketch-core.js';
const $=id=>document.getElementById(id), svg=$('drawing'), geometry=$('geometry'), annotations=$('annotations'), selectionLayer=$('selection'), preview=$('preview'), dynamicLayer=$('dynamicDimensions');
const editor=createEditor(); let tool='select',drawing=false,start=null,current=null,polyPoints=[],dragOrigin=null,nodeDrag=null,clipboard=[],dynamicDigits='',dynamicValues={},activeDimensionEdit=null,selectedPolylinePoints=[],insertPolylinePointMode=false;
const NS='http://www.w3.org/2000/svg';
const hints={select:'Kliknij obiekt, Shift+klik dodaje do zaznaczenia. Przeciągnij, aby przesunąć.',point:'Kliknij, aby wstawić punkt odniesienia.',ellipse:'Przeciągnij po przekątnej, aby określić szerokość i wysokość elipsy.',polygon:'Kliknij środek, a następnie promień wielokąta foremnego.',spline:'Klikaj kolejne punkty prowadzące krzywej. Zakończ przyciskiem lub podwójnym kliknięciem.',line:'Przeciągnij, aby narysować linię.',rect:'Przeciągnij, aby narysować prostokąt.',circle:'Przeciągnij od środka do promienia okręgu.',arc:'Przeciągnij, aby utworzyć łuk półkolisty.',curve:'Przeciągnij, aby utworzyć krzywą.',polyline:'Klikaj kolejne punkty. Podwójny klik lub „Zakończ linię” kończy polilinię.',dimension:'Kliknij obiekt, aby dodać opis wymiarów.'};
function el(tag,attrs={},parent=geometry){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);parent.appendChild(n);return n}
function setStatus(s){$('status').textContent=s}
function dynamicBase(){return tool==='polyline'&&polyPoints.length?polyPoints[polyPoints.length-1]:start}
function numberValue(v){const text=String(v??'').trim();if(!text)return null;const n=Number(text.replace(',','.'));return Number.isFinite(n)?n:null}
function activeDynamicInput(){return dynamicLayer.querySelector('input:focus')}
function dynamicField(key,label,value,x,y){
 if(dynamicValues[key]===undefined&&value!==undefined&&value!==null)dynamicValues[key]=String(value);
 const fo=el('foreignObject',{x:x-48,y:y-14,width:96,height:28},dynamicLayer);
 const wrap=document.createElement('div');wrap.setAttribute('xmlns','http://www.w3.org/1999/xhtml');wrap.className='dynamic-dimension-field';
 const input=document.createElement('input');input.type='text';input.inputMode='decimal';input.autocomplete='off';input.spellcheck=false;input.dataset.dynamicField=key;input.setAttribute('aria-label',label);input.placeholder=label;input.value=value??'';
 input.addEventListener('pointerdown',e=>e.stopPropagation());
 input.addEventListener('input',()=>{dynamicValues[key]=input.value;renderPreview()});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();commitDynamicShape()}if(e.key==='Escape'){e.preventDefault();cancelDrawing()}});
 input.addEventListener('blur',()=>{if(dynamicValues[key]!==undefined)dynamicValues[key]=input.value});
 wrap.appendChild(input);fo.appendChild(wrap);
}
function updateDynamicUI(){
 const wrap=$('dynamicEntryWrap');
 const toolbarInput=$('dynamicLengthInput');
 if(tool==='polyline'&&drawing){
  dynamicLayer.innerHTML='';wrap.hidden=false;
  if(!toolbarInput){
   wrap.innerHTML='<span>Długość segmentu</span><input id="dynamicLengthInput" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="Długość segmentu polilinii w milimetrach"><span>mm</span>';
   const input=$('dynamicLengthInput');
   input.addEventListener('pointerdown',e=>e.stopPropagation());
   input.addEventListener('input',()=>{dynamicValues.length=input.value});
   // Pole jest od razu aktywne — użytkownik może pisać bez celowania kursorem.
   input.focus();
   input.select();
   input.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(!commitDynamicShape())setStatus('Wskaż kierunek segmentu i wpisz dodatnią długość.')}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancelDrawing()}
   });
  }else if(document.activeElement!==toolbarInput){
   toolbarInput.value=dynamicValues.length??'';
  }
  return;
 }
 wrap.hidden=true;
 const focused=activeDynamicInput();if(focused)return;
 dynamicLayer.innerHTML='';
 const enabled=drawing&&['line','rect'].includes(tool);
 if(!enabled)return;
 if(tool==='line'){
  const base=dynamicBase(),cursor=current;if(!base||!cursor)return;
  const dx=cursor.x-base.x,dy=cursor.y-base.y,mag=Math.hypot(dx,dy);if(mag<.001)return;
  const nx=-dy/mag,ny=dx/mag,offset=22;
  dynamicField('length','Długość',dynamicValues.length??dynamicDigits,(base.x+cursor.x)/2+nx*offset,(base.y+cursor.y)/2+ny*offset);
 }else if(tool==='rect'&&start&&current){
  const w=Math.abs(current.x-start.x),h=Math.abs(current.y-start.y);
  dynamicField('width','Szerokość',dynamicValues.width??(w>0?w.toFixed(1):''),(start.x+current.x)/2,(start.y+current.y)/2-20);
  dynamicField('height','Wysokość',dynamicValues.height??(h>0?h.toFixed(1):''),Math.max(start.x,current.x)+48,(start.y+current.y)/2);
 }
}
function commitDynamicShape(){
 if(tool==='rect'){
  if(!start||!current)return false;
  const w=numberValue(dynamicValues.width),h=numberValue(dynamicValues.height);
  const fallbackW=Math.abs(current.x-start.x),fallbackH=Math.abs(current.y-start.y);
  const finalW=w>0?w:fallbackW,finalH=h>0?h:fallbackH;
  if(!(finalW>0&&finalH>0)){setStatus('Wpisz dodatnią szerokość i wysokość.');return false}
  const sx=Math.sign(current.x-start.x)||1,sy=Math.sign(current.y-start.y)||1;
  addShape({type:'rect',x:sx>0?start.x:start.x-finalW,y:sy>0?start.y:start.y-finalH,w:finalW,h:finalH});
  cancelDrawing();setTool('select');return true;
 }
 const value=numberValue(dynamicValues.length??dynamicDigits);if(!(value>0)){setStatus('Wpisz dodatnią długość.');return false}
 dynamicDigits=String(value);const ok=commitDynamicLength();if(ok){dynamicValues={};dynamicLayer.innerHTML=''}return ok;
}
function cancelDrawing(){drawing=false;start=null;current=null;polyPoints=[];dynamicDigits='';dynamicValues={};preview.innerHTML='';dynamicLayer.innerHTML='';$('dynamicEntryWrap').hidden=true;updateDynamicUI()}
function commitDynamicLength(){const base=dynamicBase(),cursor=current;if(!base||!cursor)return false;const length=numberValue(dynamicValues.length??dynamicDigits);if(!Number.isFinite(length)||length<=0)return false;let dx=cursor.x-base.x,dy=cursor.y-base.y,mag=Math.hypot(dx,dy);if(mag<0.001)return false;let angle=Math.atan2(dy,dx),deg=angle*180/Math.PI;const cardinals=[0,90,180,-90];for(const c of cardinals){let delta=((deg-c+540)%360)-180;if(Math.abs(delta)<=3){angle=c*Math.PI/180;break}}const end={x:base.x+Math.cos(angle)*length,y:base.y+Math.sin(angle)*length};if(tool==='polyline'){polyPoints.push(end);dynamicDigits='';dynamicValues={};const input=$('dynamicLengthInput');if(input)input.value='';updateDynamicUI();renderPreviewPolyline(current);setStatus('Odcinek polilinii: '+length+' mm · wskaż kolejny kierunek');return true}if(tool==='line'){addShape({type:'line',x1:base.x,y1:base.y,x2:end.x,y2:end.y});drawing=false;start=null;current=null;dynamicDigits='';dynamicValues={};preview.innerHTML='';dynamicLayer.innerHTML='';updateDynamicUI();setTool('select');return true}return false}
function point(e){const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());return {x:q.x-600,y:400-q.y}}
function snap(p,options={}){let q={...p};if($('snapGrid').checked){q.x=Math.round(q.x/10)*10;q.y=Math.round(q.y/10)*10}
 if(!options.skipPoints&&$('snapPoints').checked){let best=null,dist=13;for(const s of editor.shapes){for(const p2 of editor.points(s)){const d=Math.hypot(p2.x-q.x,p2.y-q.y);if(d<dist){dist=d;best=p2}}}if(best)q={...best}}
 return q}
function bounds(shape){return boundsOf(shape)}
function drawDimension(a,b,label,offset=16,meta=null){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<0.01)return;
 const nx=-dy/len,ny=dx/len,aa={x:a.x+nx*offset,y:a.y+ny*offset},bb={x:b.x+nx*offset,y:b.y+ny*offset};
 el('line',{x1:a.x,y1:a.y,x2:aa.x,y2:aa.y,class:'dimension extension'},annotations);
 el('line',{x1:b.x,y1:b.y,x2:bb.x,y2:bb.y,class:'dimension extension'},annotations);
 el('line',{x1:aa.x,y1:aa.y,x2:bb.x,y2:bb.y,class:'dimension'},annotations);
 const tick=(p,sign)=>{const tx=dx/len*5,ty=dy/len*5;el('path',{d:`M ${p.x-tx-nx*4} ${p.y-ty-ny*4} L ${p.x+tx+nx*4} ${p.y+ty+ny*4}`,class:'dimension arrow'},annotations)};
 tick(aa,-1);tick(bb,1);
 const tx=(aa.x+bb.x)/2+nx*9,ty=(aa.y+bb.y)/2+ny*9;
 const labelNode=el('text',{x:tx,y:ty,transform:`translate(0 ${2*ty}) scale(1 -1)`,'text-anchor':'middle',class:'dimension-label'},annotations);
 labelNode.textContent=label;
 if(meta){labelNode.dataset.dimId=meta.id;labelNode.dataset.dimKind=meta.kind;if(meta.index!==undefined)labelNode.dataset.dimIndex=String(meta.index);}
}
function beginDimensionEdit(label){
 const previous=activeDimensionEdit;
 if(previous){
  if(previous.input.value!==previous.original){setStatus('Najpierw zatwierdź lub anuluj zmieniony wymiar.');previous.input.focus();previous.input.select();return}
  previous.close();
 }
 const id=label.dataset.dimId,kind=label.dataset.dimKind,index=Number(label.dataset.dimIndex||0),initial=label.textContent.match(/[0-9]+(?:[.,][0-9]+)?/);
 if(!id||!kind||!initial)return;
 const x=Number(label.getAttribute('x')),y=Number(label.getAttribute('y'));
 const fo=el('foreignObject',{x:x-52,y:y-16,width:104,height:32,class:'dimension-edit-field'},dynamicLayer);
 const wrap=document.createElement('div');wrap.setAttribute('xmlns','http://www.w3.org/1999/xhtml');wrap.className='dynamic-dimension-field';
 const input=document.createElement('input');input.type='text';input.inputMode='decimal';input.autocomplete='off';input.spellcheck=false;input.value=initial[0];input.setAttribute('aria-label','Nowy wymiar w milimetrach');
 input.addEventListener('pointerdown',e=>e.stopPropagation());
 let finished=false;
 const close=()=>{if(finished)return;finished=true;if(activeDimensionEdit?.input===input)activeDimensionEdit=null;fo.remove();render()};
 activeDimensionEdit={input,original:input.value,close};
 input.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='Enter'){e.preventDefault();const value=numberValue(input.value);if(!(value>0)){setStatus('Wpisz dodatni wymiar w milimetrach.');input.focus();input.select();return}
   if(editor.setDimension(id,kind,value,index)){setStatus('Zmieniono wymiar: '+value+' mm.');finished=true;if(activeDimensionEdit?.input===input)activeDimensionEdit=null;fo.remove();render()}else{setStatus('Nie udało się zmienić tego wymiaru.');input.focus();input.select()}
  }else if(e.key==='Escape'){e.preventDefault();close()}
 });
 input.addEventListener('blur',()=>{if(!finished)close()});
 wrap.appendChild(input);fo.appendChild(wrap);input.focus();input.select();
}
function splinePath(s){const p=s.points;if(p.length<2)return '';let d=`M ${p[0].x} ${p[0].y}`;for(let i=0;i<p.length-1;i++){const p0=p[Math.max(0,i-1)],p1=p[i],p2=p[i+1],p3=p[Math.min(p.length-1,i+2)],c1={x:p1.x+(p2.x-p0.x)/6,y:p1.y+(p2.y-p0.y)/6},c2={x:p2.x-(p3.x-p1.x)/6,y:p2.y-(p3.y-p1.y)/6};d+=` C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`}return d}
function curveSamples(s){
 const pts=[];for(let i=0;i<=32;i++){const t=i/32,u=1-t;pts.push({x:u*u*s.x1+2*u*t*s.cx+t*t*s.x2,y:u*u*s.y1+2*u*t*s.cy+t*t*s.y2})}return pts;
}
function pathLength(points){let total=0;for(let i=1;i<points.length;i++)total+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);return total}
function render(){geometry.innerHTML='';annotations.innerHTML='';selectionLayer.innerHTML='';
 for(const s of editor.shapes){let n;
  if(s.type==='line')n=el('line',{x1:s.x1,y1:s.y1,x2:s.x2,y2:s.y2});
  if(s.type==='rect')n=el('rect',{x:s.x,y:s.y,width:s.w,height:s.h,rx:0});
  if(s.type==='circle')n=el('circle',{cx:s.cx,cy:s.cy,r:s.r});
  if(s.type==='point')n=el('circle',{cx:s.x,cy:s.y,r:8,class:'cad-point'});
  if(s.type==='ellipse')n=el('ellipse',{cx:s.cx,cy:s.cy,rx:s.rx,ry:s.ry,transform:s.rotation?`rotate(${-s.rotation} ${s.cx} ${s.cy})`:''});
  if(s.type==='polygon')n=el('polygon',{points:s.points.map(p=>p.x+','+p.y).join(' ')});
  if(s.type==='spline')n=el('path',{d:splinePath(s),fill:'none'});
  if(s.type==='polyline'){const points=s.points.map(p=>p.x+' '+p.y);n=el('path',{d:points.length?`M ${points[0]} ${points.slice(1).map(p=>'L '+p).join(' ')}${s.closed?' Z':''}`:'',fill:'none','stroke-linejoin':'round'});}
  if(s.type==='arc')n=el('path',{d:`M ${s.x1} ${s.y1} A ${s.r} ${s.r} 0 0 1 ${s.x2} ${s.y2}`,fill:'none'});
  if(s.type==='curve')n=el('path',{d:`M ${s.x1} ${s.y1} Q ${s.cx} ${s.cy} ${s.x2} ${s.y2}`,fill:'none'});
  if(n){n.classList.add('shape');if(s.type==='polyline')n.classList.add(s.closed?'polyline-closed':'polyline-open');if(editor.selected.includes(s.id))n.classList.add('selected');if(s.group)n.classList.add('grouped');n.dataset.id=s.id;n.dataset.type=s.type;}
  if(s.type==='line'){
   const len=Math.hypot(s.x2-s.x1,s.y2-s.y1);
   drawDimension({x:s.x1,y:s.y1},{x:s.x2,y:s.y2},len.toFixed(1)+' mm',len<70?24:16,{id:s.id,kind:'length'});
  }
  if(s.type==='rect'){
   drawDimension({x:s.x,y:s.y},{x:s.x+s.w,y:s.y},s.w.toFixed(1)+' mm',-18,{id:s.id,kind:'width'});
   drawDimension({x:s.x+s.w,y:s.y},{x:s.x+s.w,y:s.y+s.h},s.h.toFixed(1)+' mm',18,{id:s.id,kind:'height'});
  }
  if(s.type==='ellipse'){
   drawDimension({x:s.cx-s.rx,y:s.cy},{x:s.cx+s.rx,y:s.cy},'Oś X '+(s.rx*2).toFixed(1)+' mm',-18);
   drawDimension({x:s.cx,y:s.cy-s.ry},{x:s.cx,y:s.cy+s.ry},'Oś Y '+(s.ry*2).toFixed(1)+' mm',18);
  }
  if(s.type==='circle'){
   drawDimension({x:s.cx-s.r,y:s.cy},{x:s.cx+s.r,y:s.cy},'Ø '+(s.r*2).toFixed(1)+' mm',-18,{id:s.id,kind:'diameter'});
  }
  if(s.type==='polyline'||s.type==='polygon'||s.type==='spline'){
   for(let i=0;i<s.points.length-((s.closed||s.type==='polygon')?0:1);i++){
    const a=s.points[i],b=s.points[(i+1)%s.points.length],len=Math.hypot(b.x-a.x,b.y-a.y);
    drawDimension(a,b,len.toFixed(1)+' mm',(i%2===0?1:-1)*(len<55?25:15),{id:s.id,kind:'segment',index:i});
   }
  }
  if(s.type==='arc'){
   const chord=Math.hypot(s.x2-s.x1,s.y2-s.y1),angle=2*Math.asin(Math.min(1,chord/(2*Math.max(s.r,0.001))));
   const mid={x:(s.x1+s.x2)/2,y:(s.y1+s.y2)/2};
   drawDimension({x:mid.x,y:mid.y},{x:mid.x+24,y:mid.y-24},'Łuk '+(s.r*angle).toFixed(1)+' mm',0);
  }
  if(s.type==='curve'){
   const pts=curveSamples(s),mid=pts[Math.floor(pts.length/2)];
   drawDimension({x:mid.x,y:mid.y},{x:mid.x+24,y:mid.y-24},'Krzywa '+pathLength(pts).toFixed(1)+' mm',0);
  }
 }
 if(editor.selected.length){const selected=editor.shapes.filter(s=>editor.selected.includes(s.id));const b=selected.map(bounds);const x=Math.min(...b.map(v=>v.x)),y=Math.min(...b.map(v=>v.y)),r=Math.max(...b.map(v=>v.x+v.w)),d=Math.max(...b.map(v=>v.y+v.h));el('rect',{x,y,width:r-x,height:d-y,class:'selection-box'},selectionLayer)}
 if(editor.selected.length===1){const s=editor.shapes.find(v=>v.id===editor.selected[0]);if(s){editor.points(s).forEach((p,i)=>el('circle',{cx:p.x,cy:p.y,r:s.type==='point'?11:9,class:'node-handle'+(s.type==='polyline'&&selectedPolylinePoints.includes(i)?' selected-node':''),'data-node-index':i},selectionLayer))}}
 $('selectionCount').textContent=editor.selected.length?editor.selected.length+' zaznaczone':'Brak zaznaczenia';$('historyState').textContent=editor.history.length;
 updateProps()}
function updateProps(){const selected=editor.shapes.filter(s=>editor.selected.includes(s.id));$('emptyProps').hidden=!!selected.length;$('properties').hidden=!selected.length;if(!selected.length)return;const s=selected[0],b=bounds(s),isLine=s.type==='line',isPoint=s.type==='point';$('generalProps').hidden=isLine;$('lineProps').hidden=!isLine;if(isLine){$('lineX1').value=s.x1;$('lineY1').value=s.y1;$('lineX2').value=s.x2;$('lineY2').value=s.y2;$('lineLength').value=editor.lineLength(s).toFixed(2);$('lineAngle').value=(Math.atan2(s.y2-s.y1,s.x2-s.x1)*180/Math.PI).toFixed(2);return}$('propType').value=s.type;$('propAnchorRow').hidden=isPoint;$('propDimensionsRow').hidden=isPoint;$('propAngleRow').hidden=isPoint;$('propXLabel').textContent=isPoint?'Współrzędna X':'Punkt X';$('propYLabel').textContent=isPoint?'Współrzędna Y':'Punkt Y';$('propAnchor').value='left-top';$('propX').value=Number((isPoint?s.x:b.x).toFixed(2));$('propY').value=Number((isPoint?s.y:b.y).toFixed(2));$('propW').value=Number(b.w.toFixed(2));$('propH').value=Number(b.h.toFixed(2));$('propAngle').value=s.rotation||0}
function setTool(t){tool=t;insertPolylinePointMode=false;$('addPolylinePoint')?.classList.remove('active');document.querySelectorAll('.tool').forEach(b=>b.classList.toggle('active',b.dataset.tool===t));$('toolHint').textContent=hints[t];$('finishPolyline').hidden=!['polyline','spline'].includes(t);$('finishPolyline').textContent=t==='spline'?'Zakończ krzywą':'Zakończ linię';$('polygonSidesWrap').hidden=t!=='polygon';setStatus('Narzędzie: '+t)}
document.querySelectorAll('.tool').forEach(b=>b.addEventListener('click',()=>setTool(b.dataset.tool)));
function addShape(s){editor.add(s);render()}
function makeShape(a,b){const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),w=Math.abs(b.x-a.x),h=Math.abs(b.y-a.y);
 if(tool==='line'){const v=numberValue(dynamicValues.length);if(v>0){const p=editor.pointAtLength(a,b,v);if(p)return {type:'line',x1:a.x,y1:a.y,x2:p.x,y2:p.y}}return {type:'line',x1:a.x,y1:a.y,x2:b.x,y2:b.y}}
 if(tool==='rect')return {type:'rect',...resolveRectangle(a,b,dynamicValues.width,dynamicValues.height)}
 if(tool==='circle')return {type:'circle',cx:a.x,cy:a.y,r:Math.hypot(b.x-a.x,b.y-a.y)};
 if(tool==='ellipse')return {type:'ellipse',cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,rx:Math.abs(b.x-a.x)/2,ry:Math.abs(b.y-a.y)/2};
 if(tool==='polygon'){const radius=Math.hypot(b.x-a.x,b.y-a.y),sides=Math.max(3,Math.min(24,Math.round(Number($('polygonSides').value)||6))),points=Array.from({length:sides},(_,i)=>({x:a.x+radius*Math.cos(-Math.PI/2+i*2*Math.PI/sides),y:a.y+radius*Math.sin(-Math.PI/2+i*2*Math.PI/sides)}));return {type:'polygon',points,closed:true,sides}};
 if(tool==='arc')return {type:'arc',x1:a.x,y1:a.y,x2:b.x,y2:b.y,r:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)/2)};
 if(tool==='curve')return {type:'curve',x1:a.x,y1:a.y,x2:b.x,y2:b.y,cx:(a.x+b.x)/2,cy:(a.y+b.y)/2-Math.max(25,Math.hypot(b.x-a.x,b.y-a.y)/3)};
}
function finishPolyline(){if(polyPoints.length>=2){addShape({type:tool==='spline'?'spline':'polyline',points:polyPoints.map(p=>({...p})),closed:false});setTool('select')}polyPoints=[];preview.innerHTML='';drawing=false;dynamicDigits='';dynamicValues={};$('dynamicEntryWrap').hidden=true;updateDynamicUI()}
$('finishPolyline').onclick=finishPolyline;
svg.addEventListener('pointerdown',e=>{if(e.button!==0)return;const dimension=e.target.closest('[data-dim-id]');if(dimension){e.preventDefault();e.stopPropagation();beginDimensionEdit(dimension);return}const raw=point(e),p=snap(raw);$('coords').textContent='X: '+p.x.toFixed(1)+' · Y: '+p.y.toFixed(1)+' mm';
 const node=e.target.closest('[data-node-index]');
 // Polilinia: wybór węzła działa również po kliknięciu bardzo blisko punktu,
 // nawet gdy przeglądarka wskaże linię zamiast małego uchwytu SVG.
 const activeShape=editor.selected.length===1?editor.shapes.find(s=>s.id===editor.selected[0]):null;
 const canvasRect=svg.getBoundingClientRect(),nodeTolerance=Math.max(14,18*1200/Math.max(1,canvasRect.width));
 let polyNodeIndex=node&&activeShape?.type==='polyline'?Number(node.dataset.nodeIndex):-1;
 if(tool==='select'&&activeShape?.type==='polyline'&&polyNodeIndex<0){
  let nearest=nodeTolerance;
  activeShape.points.forEach((v,i)=>{const d=Math.hypot(v.x-raw.x,v.y-raw.y);if(d<nearest){nearest=d;polyNodeIndex=i}});
 }
 if(tool==='select'&&activeShape?.type==='polyline'&&polyNodeIndex>=0){
  if(e.shiftKey){selectedPolylinePoints=selectedPolylinePoints.includes(polyNodeIndex)?selectedPolylinePoints.filter(i=>i!==polyNodeIndex):[...selectedPolylinePoints,polyNodeIndex];render();e.preventDefault();return}
  selectedPolylinePoints=[polyNodeIndex];editor.checkpoint();nodeDrag={id:activeShape.id,index:polyNodeIndex};svg.setPointerCapture(e.pointerId);render();e.preventDefault();return
 }
 if(tool==='select'&&node&&editor.selected.length===1){
  const selectedShape=activeShape,index=Number(node.dataset.nodeIndex);
  if(selectedShape?.type!=='polyline'){const id=editor.selected[0];editor.checkpoint();nodeDrag={id,index};svg.setPointerCapture(e.pointerId);e.preventDefault();return}
 }
 if(tool==='dimension'){const target=e.target.closest('[data-id]');if(target){editor.select(target.dataset.id);setStatus('Wymiary obiektu pokazane na rysunku.');render()}return}
 // Kliknięcie istniejącej geometrii zawsze działa jak „Zaznacz”,
 // niezależnie od tego, które narzędzie rysunkowe było ostatnio aktywne.
 const hit=e.target.closest('[data-id]');
 if(hit){if(insertPolylinePointMode){const target=editor.shapes.find(s=>s.id===hit.dataset.id);if(target?.type==='polyline'){const inserted=editor.insertPolylinePoint(target.id,p);insertPolylinePointMode=false;$('addPolylinePoint').classList.remove('active');selectedPolylinePoints=[inserted];editor.select(target.id);render();setStatus('Dodano punkt polilinii. Możesz przesunąć go lub dodać następny.');return}}if(tool!=='select')setTool('select');const id=hit.dataset.id;editor.select(id,e.shiftKey);selectedPolylinePoints=[];render();
  // Jeśli pierwsze kliknięcie trafia w węzeł polilinii, od razu rozpoczynamy jego edycję.
  if(!e.shiftKey&&editor.selected.length===1){const target=editor.shapes.find(s=>s.id===id);if(target?.type==='polyline'){let nearest=nodeTolerance,index=-1;target.points.forEach((v,i)=>{const d=Math.hypot(v.x-raw.x,v.y-raw.y);if(d<nearest){nearest=d;index=i}});if(index>=0){selectedPolylinePoints=[index];editor.checkpoint();nodeDrag={id,index};svg.setPointerCapture(e.pointerId);render();return}}}
  editor.checkpoint();dragOrigin={p,positions:editor.shapes.filter(s=>editor.selected.includes(s.id)).map(s=>[s.id,cloneShape(s)])};svg.setPointerCapture(e.pointerId);return}
 if(tool==='point'){addShape({type:'point',x:p.x,y:p.y});setTool('select');return}
 if(tool==='polyline'||tool==='spline'){if(!drawing){drawing=true;polyPoints=[p];current=p;dynamicDigits='';dynamicValues={};updateDynamicUI()}else{polyPoints.push(p);current=p;const input=$('dynamicLengthInput');if(input)input.value='';dynamicValues={};updateDynamicUI()}renderPreviewPolyline(p);return}
 if(tool==='select'){editor.select(null);render();return}
 start=p;current=p;drawing=true;dynamicDigits='';dynamicValues={};updateDynamicUI();svg.setPointerCapture(e.pointerId);renderPreview()});
svg.addEventListener('pointermove',e=>{const p=snap(point(e),{skipPoints:!!nodeDrag});$('coords').textContent='X: '+p.x.toFixed(1)+' · Y: '+p.y.toFixed(1)+' mm';
 if(nodeDrag){const freePoint=point(e);editor.movePoint(nodeDrag.id,nodeDrag.index,freePoint.x,freePoint.y,false);render();return}
 if((tool==='polyline'||tool==='spline')&&drawing){current=p;renderPreviewPolyline(p);updateDynamicUI();return}
 if(dragOrigin){const dx=p.x-dragOrigin.p.x,dy=p.y-dragOrigin.p.y;for(const [id,orig] of dragOrigin.positions){const s=editor.shapes.find(x=>x.id===id);editor.replace(id,editor.translated(orig,dx,dy),false)}render();return}
 if(!drawing)return;current=p;renderPreview();updateDynamicUI()});
svg.addEventListener('pointerup',e=>{if(nodeDrag){nodeDrag=null;render();return}if(dragOrigin){dragOrigin=null;render();return}if(!drawing||!start)return;const end=snap(point(e));if(tool==='rect'&&(numberValue(dynamicValues.width)>0||numberValue(dynamicValues.height)>0)){current=end;commitDynamicShape();return}const shape=makeShape(start,end);if(shape&&Math.hypot(end.x-start.x,end.y-start.y)>2){addShape(shape);setTool('select')}drawing=false;start=null;current=null;dynamicDigits='';dynamicValues={};updateDynamicUI();dynamicLayer.innerHTML='';preview.innerHTML=''});
svg.addEventListener('dblclick',e=>{if(tool==='polyline'||tool==='spline'){if(polyPoints.length>1)finishPolyline()}});
function renderPreview(){preview.innerHTML='';if(!start||!current)return;const s=makeShape(start,current);if(!s)return;let n;if(s.type==='line')n=el('line',{x1:s.x1,y1:s.y1,x2:s.x2,y2:s.y2},preview);if(s.type==='rect')n=el('rect',{x:s.x,y:s.y,width:s.w,height:s.h},preview);if(s.type==='circle')n=el('circle',{cx:s.cx,cy:s.cy,r:s.r},preview);if(s.type==='arc')n=el('path',{d:`M ${s.x1} ${s.y1} A ${s.r} ${s.r} 0 0 1 ${s.x2} ${s.y2}`},preview);if(s.type==='curve')n=el('path',{d:`M ${s.x1} ${s.y1} Q ${s.cx} ${s.cy} ${s.x2} ${s.y2}`},preview);if(s.type==='ellipse')n=el('ellipse',{cx:s.cx,cy:s.cy,rx:s.rx,ry:s.ry},preview);if(s.type==='polygon')n=el('polygon',{points:s.points.map(p=>p.x+','+p.y).join(' ')},preview);if(s.type==='spline')n=el('path',{d:splinePath(s),fill:'none'},preview);if(n)n.classList.add('preview-shape');if(tool==='rect'&&s){const a={x:s.x,y:s.y},b={x:s.x+s.w,y:s.y+s.h};el('line',{x1:a.x,y1:a.y-8,x2:b.x,y2:a.y-8,class:'dimension'},preview);el('line',{x1:b.x+8,y1:a.y,x2:b.x+8,y2:b.y,class:'dimension'},preview)}updateDynamicUI()}
function renderPreviewPolyline(cursor){preview.innerHTML='';if(polyPoints.length<1)return;const pts=cursor?[...polyPoints,cursor]:polyPoints;if(tool==='spline'){if(pts.length>1){el('path',{d:splinePath({points:pts}),class:'preview-shape preview-spline',fill:'none'},preview)}else{el('circle',{cx:pts[0].x,cy:pts[0].y,r:5,class:'preview-spline-point'},preview)}for(const p of polyPoints)el('circle',{cx:p.x,cy:p.y,r:3.5,class:'preview-spline-guide'},preview);return}el('polyline',{points:pts.map(p=>p.x+','+p.y).join(' '),class:'preview-shape preview-polyline',fill:'none'},preview)}
function action(fn){fn();render()}
$('copy').onclick=()=>{clipboard=editor.shapes.filter(s=>editor.selected.includes(s.id)).map(cloneShape);setStatus(clipboard.length+' obiektów skopiowano')};
$('paste').onclick=()=>{if(!clipboard.length)return;action(()=>{
 const remap=new Map();editor.clearSelection();
 clipboard.forEach(source=>{const s=cloneShape(source);if(s.group){if(!remap.has(s.group))remap.set(s.group,'grp-paste-'+Date.now()+'-'+remap.size);s.group=remap.get(s.group)}editor.add(editor.translated(s,20,20),true)});
 editor.commitSelection()
})};
$('duplicate').onclick=()=>{clipboard=editor.shapes.filter(s=>editor.selected.includes(s.id)).map(cloneShape);$('paste').click()};
$('delete').onclick=()=>{if(editor.selected.length===1){const s=editor.shapes.find(v=>v.id===editor.selected[0]);if(s?.type==='polyline'&&selectedPolylinePoints.length){const ok=editor.removePolylinePoints(s.id,selectedPolylinePoints);if(ok){selectedPolylinePoints=[];render();setStatus('Usunięto zaznaczone punkty polilinii.')}else setStatus('Polilinia musi zachować co najmniej dwa punkty.');return}}selectedPolylinePoints=[];action(()=>editor.removeSelected())};
$('addPolylinePoint').onclick=()=>{const s=editor.shapes.find(v=>v.id===editor.selected[0]);if(editor.selected.length!==1||s?.type!=='polyline'){setStatus('Najpierw zaznacz jedną polilinię.');return}insertPolylinePointMode=true;$('addPolylinePoint').classList.add('active');setStatus('Kliknij wybrany odcinek polilinii, aby wstawić na nim nowy punkt.')};
$('removePolylinePoints').onclick=()=>{const s=editor.shapes.find(v=>v.id===editor.selected[0]);if(s?.type!=='polyline'||!selectedPolylinePoints.length){setStatus('Zaznacz punkt lub kilka punktów polilinii: kliknij uchwyt, Shift+klik dodaje kolejne.');return}if(editor.removePolylinePoints(s.id,selectedPolylinePoints)){selectedPolylinePoints=[];render();setStatus('Usunięto zaznaczone punkty polilinii.')}else setStatus('Nie można usunąć tylu punktów — polilinia musi zachować co najmniej dwa.');};
$('group').onclick=()=>{const ok=editor.groupSelected();render();setStatus(ok?'Utworzono grupę. Kliknięcie dowolnego jej elementu zaznacza całość.':'Aby utworzyć grupę, zaznacz co najmniej dwa obiekty.')};
$('ungroup').onclick=()=>{const ok=editor.ungroupSelected();render();setStatus(ok?'Rozgrupowano obiekty.':'Zaznaczenie nie zawiera żadnej grupy.')};
$('closePath').onclick=()=>action(()=>editor.closeSelected());
$('mirror').onclick=()=>action(()=>editor.mirrorSelected());
$('undo').onclick=()=>action(()=>editor.undo());$('redo').onclick=()=>action(()=>editor.redo());
$('propAnchor').onchange=()=>{const s=editor.shapes.find(v=>v.id===editor.selected[0]);if(!s)return;const b=bounds(s),a=$('propAnchor').value;let x=b.x,y=b.y;if(a.includes('center')){x=b.x+b.w/2;y=b.y+b.h/2}else{if(a.includes('right'))x=b.x+b.w;if(a.includes('bottom'))y=b.y+b.h}$('propX').value=Number(x.toFixed(2));$('propY').value=Number(y.toFixed(2))};
$('applyProps').onclick=()=>action(()=>{
 const s=editor.shapes.find(v=>v.id===editor.selected[0]);if(!s)return;
 const ax=Number($('propX').value),ay=Number($('propY').value);
 if(s.type==='point'){if(!Number.isFinite(ax)||!Number.isFinite(ay)){setStatus('Podaj poprawne współrzędne punktu.');return}editor.checkpoint();s.x=ax;s.y=ay;setStatus('Zmieniono współrzędne punktu.');return}
 const w=Number($('propW').value),h=Number($('propH').value),anchor=$('propAnchor').value;
 if(![w,h,ax,ay].every(Number.isFinite)||w<=0||h<=0){setStatus('Podaj poprawne dodatnie wymiary.');return}
 let x=ax,y=ay;
 if(anchor.includes('center')){x-=w/2;y-=h/2}
 else {if(anchor.includes('right'))x-=w;if(anchor.includes('bottom'))y-=h}
 editor.applyBounds(x,y,w,h,0);editor.rotateSelectedTo(Number($('propAngle').value))
});
document.querySelectorAll('[data-align]').forEach(btn=>btn.addEventListener('click',()=>{
 const mode=btn.dataset.align,ok=editor.alignSelected(mode,Number($('alignX').value),Number($('alignY').value));
 if(!ok){setStatus('Zaznacz obiekt. Przy dwóch obiektach pierwszy zaznaczony jest odniesieniem.');return}
 render();setStatus(editor.selected.length>1?'Wyrównano do pierwszego zaznaczonego obiektu.':'Wyrównano do wskazanego punktu.')
}));
$('applyLineCoordinates').onclick=()=>action(()=>editor.setLineCoordinates(editor.selected[0],$('lineX1').value,$('lineY1').value,$('lineX2').value,$('lineY2').value));
$('applyLineLength').onclick=()=>action(()=>editor.setLineLength(editor.selected[0],$('lineLength').value,$('lineAngle').value));
document.addEventListener('keydown',e=>{if(drawing&&e.key==='Enter'&&!['INPUT','SELECT'].includes(document.activeElement.tagName)){if(commitDynamicShape())e.preventDefault();return}if(['INPUT','SELECT'].includes(document.activeElement.tagName))return;const mod=e.ctrlKey||e.metaKey;if(mod&&e.key.toLowerCase()==='c'){$('copy').click();e.preventDefault()}else if(mod&&e.key.toLowerCase()==='v'){$('paste').click();e.preventDefault()}else if(mod&&e.key.toLowerCase()==='z'){$('undo').click();e.preventDefault()}else if(mod&&e.key.toLowerCase()==='y'){$('redo').click();e.preventDefault()}else if(e.key==='Delete')$('delete').click();else if(e.key==='Escape'){cancelDrawing()}});
$('snapGrid').onchange=$('snapPoints').onchange=()=>{$('snapState').textContent=$('snapGrid').checked||$('snapPoints').checked?'ON':'OFF'};
$('showGrid').onchange=()=>{$('gridBackground').style.display=$('showGrid').checked?'':'none'};
$('zoom').onchange=e=>{$('drawing').style.width=(100*Number(e.target.value))+'%';$('drawing').style.height=(100*Number(e.target.value))+'%'};
$('fit').onclick=()=>{$('zoom').value='1';$('drawing').style.width='100%';$('drawing').style.height='100%'};
$('save').onclick=()=>{const blob=new Blob([JSON.stringify(editor.serialize(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='KiM-STUDIO-projekt.json';a.click();URL.revokeObjectURL(url);setStatus('Projekt zapisany do pliku JSON')};
$('open').onclick=()=>$('file').click();$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{editor.load(JSON.parse(await f.text()));render();setStatus('Projekt otwarty')}catch(err){setStatus('Błąd pliku: '+err.message)}e.target.value=''};
render();
