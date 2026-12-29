let serial=0;
const id=()=> 'sk-'+Date.now().toString(36)+'-'+(++serial).toString(36);
export const cloneShape=s=>JSON.parse(JSON.stringify(s));
export function screenToWorld(x,y,width,height,viewWidth=1200,viewHeight=800){return {x:x/width*viewWidth-viewWidth/2,y:viewHeight/2-y/height*viewHeight}}
function migrateV1Shape(s){const p=(x,y)=>({x:x-600,y:400-y});const q={...s};if(s.type==='line'){const a=p(s.x1,s.y1),b=p(s.x2,s.y2);Object.assign(q,{x1:a.x,y1:a.y,x2:b.x,y2:b.y})}else if(s.type==='rect'){q.x=s.x-600;q.y=400-(s.y+s.h)}else if(s.type==='circle'){q.cx=s.cx-600;q.cy=400-s.cy}else if(s.type==='polyline'){q.points=s.points.map(v=>p(v.x,v.y))}else if(s.type==='arc'||s.type==='curve'){const a=p(s.x1,s.y1),b=p(s.x2,s.y2);Object.assign(q,{x1:a.x,y1:a.y,x2:b.x,y2:b.y});if(s.cx!==undefined){q.cx=s.cx-600;q.cy=400-s.cy}}return q}

export function resolveRectangle(start,end,width,height){
 const dimension=value=>{const text=String(value??'').trim();if(!text)return null;const n=Number(text.replace(',','.'));return Number.isFinite(n)&&n>0?n:null};
 const w=dimension(width)??Math.abs(end.x-start.x),h=dimension(height)??Math.abs(end.y-start.y);
 return {x:end.x>=start.x?start.x:start.x-w,y:end.y>=start.y?start.y:start.y-h,w,h};
}
export function boundsOf(s){
 if(s.type==='rect')return {x:s.x,y:s.y,w:s.w,h:s.h};
 if(s.type==='point')return {x:s.x,y:s.y,w:0,h:0};
 if(s.type==='spline'||s.type==='polygon'){const xs=s.points.map(p=>p.x),ys=s.points.map(p=>p.y);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}}
 if(s.type==='ellipse')return {x:s.cx-s.rx,y:s.cy-s.ry,w:2*s.rx,h:2*s.ry};
 if(s.type==='polygon'){const xs=s.points.map(p=>p.x),ys=s.points.map(p=>p.y);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}}
 if(s.type==='circle')return {x:s.cx-s.r,y:s.cy-s.r,w:2*s.r,h:2*s.r};
 if(s.type==='line')return {x:Math.min(s.x1,s.x2),y:Math.min(s.y1,s.y2),w:Math.abs(s.x2-s.x1),h:Math.abs(s.y2-s.y1)};
 if(s.type==='polyline'){const xs=s.points.map(p=>p.x),ys=s.points.map(p=>p.y);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}}
 const pts=s.type==='arc'?[{x:s.x1-s.r,y:s.y1-s.r},{x:s.x2+s.r,y:s.y2+s.r}]:[{x:s.x1,y:s.y1},{x:s.x2,y:s.y2},{x:s.cx,y:s.cy}];
 const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}
}
export function createEditor(){
 const e={shapes:[],selected:[],history:[],future:[]};
 const snapshot=()=>JSON.stringify({shapes:e.shapes,selected:e.selected});
 const checkpoint=()=>{const s=snapshot();if(e.history.at(-1)!==s)e.history.push(s);if(e.history.length>100)e.history.shift();e.future=[]};
 e.checkpoint=checkpoint;
 e.add=(s,keep=false)=>{checkpoint();s={...s,id:id(),rotation:0};e.shapes.push(s);if(!keep)e.selected=[s.id];return s};
 e.select=(key,add=false)=>{
  if(!key){e.selected=[];return}
  const hit=e.shapes.find(s=>s.id===key);if(!hit)return;
  const members=hit.group?e.shapes.filter(s=>s.group===hit.group).map(s=>s.id):[hit.id];
  if(add){
   const already=members.some(id=>e.selected.includes(id));
   e.selected=already?e.selected.filter(id=>!members.includes(id)):[...e.selected.filter(id=>!members.includes(id)),...members];
  }else e.selected=[hit.id,...members.filter(id=>id!==hit.id)];
 };
 e.clearSelection=()=>e.selected=[];
 e.commitSelection=()=>{e.selected=e.shapes.slice(-1).map(s=>s.id)};
 e.replace=(key,s,save=true)=>{const i=e.shapes.findIndex(x=>x.id===key);if(i<0)return;if(save)checkpoint();e.shapes[i]={...s,id:key}};
 e.translated=(s,dx,dy)=>{const c=cloneShape(s);if(c.type==='rect'){c.x+=dx;c.y+=dy}else if(c.type==='point'){c.x+=dx;c.y+=dy}else if(c.type==='ellipse'||c.type==='circle'){c.cx+=dx;c.cy+=dy}else if(c.type==='circle'){c.cx+=dx;c.cy+=dy}else if(c.type==='line'||c.type==='arc'||c.type==='curve'){c.x1+=dx;c.y1+=dy;c.x2+=dx;c.y2+=dy;if(c.cx!==undefined){c.cx+=dx;c.cy+=dy}}else if(c.type==='polyline'||c.type==='polygon'||c.type==='spline')c.points=c.points.map(p=>({x:p.x+dx,y:p.y+dy}));return c};
 e.points=s=>{if(s.type==='point')return [{x:s.x,y:s.y}];if(s.type==='ellipse')return [{x:s.cx,y:s.cy},{x:s.cx+s.rx,y:s.cy},{x:s.cx,y:s.cy+s.ry}];if(s.type==='polygon'||s.type==='spline')return s.points;if(s.type==='line'||s.type==='arc')return [{x:s.x1,y:s.y1},{x:s.x2,y:s.y2}];if(s.type==='curve')return [{x:s.x1,y:s.y1},{x:s.cx,y:s.cy},{x:s.x2,y:s.y2}];if(s.type==='rect')return [{x:s.x,y:s.y},{x:s.x+s.w,y:s.y},{x:s.x+s.w,y:s.y+s.h},{x:s.x,y:s.y+s.h}];if(s.type==='circle')return [{x:s.cx,y:s.cy},{x:s.cx+s.r,y:s.cy}];if(s.type==='polyline')return s.points;return []};
 e.removeSelected=()=>{checkpoint();e.shapes=e.shapes.filter(s=>!e.selected.includes(s.id));e.selected=[]};
 e.groupSelected=()=>{
  const selected=e.shapes.filter(s=>e.selected.includes(s.id));if(selected.length<2)return false;
  checkpoint();const g='grp-'+id();
  selected.forEach(s=>{s.group=g});return true;
 };
 e.ungroupSelected=()=>{
  const groups=new Set(e.shapes.filter(s=>e.selected.includes(s.id)&&s.group).map(s=>s.group));
  if(!groups.size)return false;
  checkpoint();e.shapes.forEach(s=>{if(groups.has(s.group))delete s.group});return true;
 };
 e.closeSelected=()=>{checkpoint();e.shapes.forEach(s=>{if(e.selected.includes(s.id)&&s.type==='polyline')s.closed=true})};
 e.mirrorSelected=()=>{checkpoint();for(const s of e.shapes.filter(x=>e.selected.includes(x.id))){const b=boundsOf(s),mid=b.x+b.w/2;if(s.type==='rect')s.x=2*mid-(s.x+s.w);else if(s.type==='circle'||s.type==='ellipse')s.cx=2*mid-s.cx;else if(s.type==='point')s.x=2*mid-s.x;else if(s.type==='polygon'||s.type==='spline')s.points=s.points.map(p=>({...p,x:2*mid-p.x}));else if(s.type==='line'||s.type==='arc'||s.type==='curve'){s.x1=2*mid-s.x1;s.x2=2*mid-s.x2;if(s.cx!==undefined)s.cx=2*mid-s.cx}else if(s.type==='polyline')s.points=s.points.map(p=>({...p,x:2*mid-p.x}))}};
 e.applyBounds=(x,y,w,h,angle)=>{checkpoint();for(const s of e.shapes.filter(v=>e.selected.includes(v.id))){const b=boundsOf(s),sx=b.w?Math.max(.001,w/b.w):1,sy=b.h?Math.max(.001,h/b.h):1;const tx=p=>({x:x+(p.x-b.x)*sx,y:y+(p.y-b.y)*sy});if(s.type==='rect'){s.x=x;s.y=y;s.w=w;s.h=h}else if(s.type==='point'){s.x=x+w/2;s.y=y+h/2}else if(s.type==='ellipse'){s.cx=x+w/2;s.cy=y+h/2;s.rx=w/2;s.ry=h/2}else if(s.type==='polygon'||s.type==='spline')s.points=s.points.map(tx);else if(s.type==='circle'){s.cx=x+w/2;s.cy=y+h/2;s.r=Math.min(w,h)/2}else if(s.type==='line'){Object.assign(s,{...s,...{x1:x+(s.x1-b.x)*sx,y1:y+(s.y1-b.y)*sy,x2:x+(s.x2-b.x)*sx,y2:y+(s.y2-b.y)*sy}})}else if(s.type==='polyline')s.points=s.points.map(tx);else{const p1=tx({x:s.x1,y:s.y1}),p2=tx({x:s.x2,y:s.y2});Object.assign(s,{x1:p1.x,y1:p1.y,x2:p2.x,y2:p2.y});if(s.cx!==undefined){const c=tx({x:s.cx,y:s.cy});s.cx=c.x;s.cy=c.y}}}};


 e.alignSelected=(mode,pointX=0,pointY=0)=>{
  const selected=e.selected.map(id=>e.shapes.find(v=>v.id===id)).filter(Boolean);if(!selected.length)return false;
  const hasReference=selected.length>1,reference=hasReference?boundsOf(selected[0]):null,movers=hasReference?selected.slice(1):selected;
  const px=Number(pointX),py=Number(pointY);if(!hasReference&&(!Number.isFinite(px)||!Number.isFinite(py)))return false;
  if(!['left','right','centerX','top','bottom','centerY'].includes(mode))return false;
  checkpoint();
  for(const s of movers){const b=boundsOf(s);let dx=0,dy=0;
   if(mode==='left')dx=(hasReference?reference.x:px)-b.x;
   if(mode==='right')dx=(hasReference?reference.x+reference.w:px)-(b.x+b.w);
   if(mode==='centerX')dx=(hasReference?reference.x+reference.w/2:px)-(b.x+b.w/2);
   if(mode==='top')dy=(hasReference?reference.y:py)-b.y;
   if(mode==='bottom')dy=(hasReference?reference.y+reference.h:py)-(b.y+b.h);
   if(mode==='centerY')dy=(hasReference?reference.y+reference.h/2:py)-(b.y+b.h/2);
   e.replace(s.id,e.translated(s,dx,dy),false);
  }
  return true;
 };
 e.setDimension=(key,kind,value,index=0)=>{
  const s=e.shapes.find(v=>v.id===key),n=Number(String(value).trim().replace(',','.'));
  if(!s||!Number.isFinite(n)||n<=0)return false;
  if(s.type==='line'&&kind==='length'){
   const dx=s.x2-s.x1,dy=s.y2-s.y1,len=Math.hypot(dx,dy);if(len<1e-9)return false;
   checkpoint();s.x2=s.x1+dx/len*n;s.y2=s.y1+dy/len*n;return true;
  }
  if(s.type==='rect'&&(kind==='width'||kind==='height')){checkpoint();s[kind==='width'?'w':'h']=n;return true}
  if(s.type==='circle'&&kind==='diameter'){checkpoint();s.r=n/2;return true}
  if(s.type==='polyline'&&kind==='segment'){
   const count=s.points.length;if(index<0||index>=count-(s.closed?0:1))return false;
   const a=s.points[index],j=(index+1)%count,b=s.points[j],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<1e-9)return false;
   checkpoint();s.points[j]={x:a.x+dx/len*n,y:a.y+dy/len*n};return true;
  }
  return false;
 };
 e.setLineCoordinates=(key,x1,y1,x2,y2,save=true)=>{const s=e.shapes.find(v=>v.id===key);if(!s||s.type!=='line')return false;const v=[x1,y1,x2,y2].map(Number);if(!v.every(Number.isFinite))return false;if(save)checkpoint();[s.x1,s.y1,s.x2,s.y2]=v;return true};
 e.setLineLength=(key,length,angle,save=true)=>{const s=e.shapes.find(v=>v.id===key);if(!s||s.type!=='line')return false;const len=Number(length),a=Number(angle);if(!Number.isFinite(len)||len<=0||!Number.isFinite(a))return false;if(save)checkpoint();const rad=a*Math.PI/180;s.x2=s.x1+len*Math.cos(rad);s.y2=s.y1+len*Math.sin(rad);return true};
 e.lineLength=s=>s&&s.type==='line'?Math.hypot(s.x2-s.x1,s.y2-s.y1):null;
 e.pointAtLength=(start,directionPoint,length)=>{const len=Number(length),dx=directionPoint.x-start.x,dy=directionPoint.y-start.y,mag=Math.hypot(dx,dy);if(!Number.isFinite(len)||len<=0||mag<1e-9)return null;let angle=Math.atan2(dy,dx),deg=angle*180/Math.PI;for(const c of [0,90,180,-90]){const delta=((deg-c+540)%360)-180;if(Math.abs(delta)<=3){angle=c*Math.PI/180;break}}return {x:start.x+Math.cos(angle)*len,y:start.y+Math.sin(angle)*len}};
 e.insertPolylinePoint=(key,point,save=true)=>{const s=e.shapes.find(v=>v.id===key);if(!s||s.type!=='polyline'||!point||s.points.length<2)return -1;const pts=s.points,count=pts.length,segments=s.closed?count:count-1;let best=-1,bestDist=Infinity,bestPoint=null;for(let i=0;i<segments;i++){const a=pts[i],b=pts[(i+1)%count],dx=b.x-a.x,dy=b.y-a.y,len2=dx*dx+dy*dy;if(len2<1e-12)continue;const t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/len2)),q={x:a.x+t*dx,y:a.y+t*dy},dist=Math.hypot(point.x-q.x,point.y-q.y);if(dist<bestDist){bestDist=dist;best=i;bestPoint=q}}if(best<0)return -1;if(save)checkpoint();pts.splice(best+1,0,bestPoint);return best+1};
 e.removePolylinePoints=(key,indices,save=true)=>{const s=e.shapes.find(v=>v.id===key);if(!s||s.type!=='polyline'||!Array.isArray(indices))return false;const unique=[...new Set(indices.map(Number).filter(i=>Number.isInteger(i)&&i>=0&&i<s.points.length))];if(!unique.length||s.points.length-unique.length<2)return false;if(save)checkpoint();s.points=s.points.filter((p,i)=>!unique.includes(i));if(s.closed&&s.points.length<3)s.closed=false;return true};
 e.movePoint=(key,index,x,y,save=true)=>{const s=e.shapes.find(v=>v.id===key);if(!s)return false;if(save)checkpoint();const p={x:Number(x),y:Number(y)};
  if(s.type==='point'){if(index!==0)return false;s.x=p.x;s.y=p.y}
  else if(s.type==='ellipse'){if(index===0){s.cx=p.x;s.cy=p.y}else if(index===1)s.rx=Math.max(.1,Math.abs(p.x-s.cx));else if(index===2)s.ry=Math.max(.1,Math.abs(p.y-s.cy));else return false}
  else if(s.type==='polygon'||s.type==='spline'){if(!s.points[index])return false;s.points[index]=p}
  else if(s.type==='line'||s.type==='arc'){if(index===0){s.x1=p.x;s.y1=p.y}else if(index===1){s.x2=p.x;s.y2=p.y}else return false}
  else if(s.type==='curve'){if(index===0){s.x1=p.x;s.y1=p.y}else if(index===1){s.cx=p.x;s.cy=p.y}else if(index===2){s.x2=p.x;s.y2=p.y}else return false}
  else if(s.type==='polyline'){if(!s.points[index])return false;s.points[index]=p}
  else if(s.type==='circle'){if(index===0){s.cx=p.x;s.cy=p.y}else if(index===1)s.r=Math.max(.1,Math.hypot(p.x-s.cx,p.y-s.cy));else return false}
  else if(s.type==='rect'){const pts=e.points(s);if(index<0||index>3)return false;const opposite=pts[(index+2)%4];s.x=Math.min(p.x,opposite.x);s.y=Math.min(p.y,opposite.y);s.w=Math.abs(p.x-opposite.x);s.h=Math.abs(p.y-opposite.y)}
  else return false;return true};
 e.rotateSelectedTo=(angle)=>{const selected=e.shapes.filter(v=>e.selected.includes(v.id));if(!selected.length)return;const current=Number(selected[0].rotation||0),delta=Number(angle)-current;if(!Number.isFinite(delta)||Math.abs(delta)<1e-10)return;checkpoint();const all=selected.map(boundsOf),cx=(Math.min(...all.map(b=>b.x))+Math.max(...all.map(b=>b.x+b.w)))/2,cy=(Math.min(...all.map(b=>b.y))+Math.max(...all.map(b=>b.y+b.h)))/2,rad=delta*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad),rot=p=>({x:cx+(p.x-cx)*co-(p.y-cy)*si,y:cy+(p.x-cx)*si+(p.y-cy)*co});
  for(const s of selected){if(s.type==='point'){const q=rot({x:s.x,y:s.y});s.x=q.x;s.y=q.y}
   else if(s.type==='ellipse'){const q=rot({x:s.cx,y:s.cy});s.cx=q.x;s.cy=q.y;s.rotation=Number(angle)}
   else if(s.type==='polygon'||s.type==='spline')s.points=s.points.map(rot)
   else if(s.type==='rect'){const corners=[{x:s.x,y:s.y},{x:s.x+s.w,y:s.y},{x:s.x+s.w,y:s.y+s.h},{x:s.x,y:s.y+s.h}].map(rot);s.type='polyline';s.points=corners;s.closed=true;delete s.x;delete s.y;delete s.w;delete s.h}
   else if(s.type==='circle'){const q=rot({x:s.cx,y:s.cy});s.cx=q.x;s.cy=q.y}
   else if(s.type==='line'||s.type==='arc'||s.type==='curve'){const a=rot({x:s.x1,y:s.y1}),b=rot({x:s.x2,y:s.y2});s.x1=a.x;s.y1=a.y;s.x2=b.x;s.y2=b.y;if(s.cx!==undefined){const q=rot({x:s.cx,y:s.cy});s.cx=q.x;s.cy=q.y}}
   else if(s.type==='polyline')s.points=s.points.map(rot);s.rotation=Number(angle)}
 };
 e.undo=()=>{if(!e.history.length)return;e.future.push(snapshot());const p=JSON.parse(e.history.pop());e.shapes=p.shapes;e.selected=p.selected};
 e.redo=()=>{if(!e.future.length)return;e.history.push(snapshot());const p=JSON.parse(e.future.pop());e.shapes=p.shapes;e.selected=p.selected};
 e.serialize=()=>({format:'kim-studio-sketch',version:2,coordinateSystem:'center-origin-y-up',units:'mm',shapes:e.shapes});
 e.load=d=>{if(d.format!=='kim-studio-sketch'||!Array.isArray(d.shapes))throw Error('Nieobsługiwany format projektu');e.shapes=d.shapes.map(s=>({...((d.version||1)<2?migrateV1Shape(s):s),id:s.id||id()}));e.selected=[];e.history=[];e.future=[]};
 return e
}