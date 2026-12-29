import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditor, boundsOf, resolveRectangle, screenToWorld } from './sketch-core.js';

test('adds editable rectangle and reports dimensions',()=>{
 const e=createEditor();const s=e.add({type:'rect',x:10,y:20,w:100,h:50});
 assert.equal(e.shapes.length,1);assert.deepEqual(boundsOf(s),{x:10,y:20,w:100,h:50});
});
test('copies geometry by translation without mutating source',()=>{
 const e=createEditor();const s={type:'circle',cx:30,cy:40,r:12};const moved=e.translated(s,20,-10);
 assert.deepEqual(moved,{type:'circle',cx:50,cy:30,r:12});assert.equal(s.cx,30);
});
test('closes selected polyline',()=>{
 const e=createEditor();const s=e.add({type:'polyline',points:[{x:0,y:0},{x:20,y:0},{x:20,y:20}],closed:false});
 e.closeSelected();assert.equal(e.shapes[0].closed,true);
});
test('closing a polyline marks only its contour as closed and keeps editable vertices',()=>{
 const e=createEditor();const s=e.add({type:'polyline',points:[{x:0,y:0},{x:20,y:0},{x:20,y:20}],closed:false});
 e.select(s.id);e.closeSelected();assert.equal(s.closed,true);assert.equal(s.points.length,3);assert.deepEqual(s.points[0],{x:0,y:0});
 e.movePoint(s.id,0,-5,-5);assert.deepEqual(s.points[0],{x:-5,y:-5});
});

test('undo restores the prior document state',()=>{
 const e=createEditor();e.add({type:'rect',x:0,y:0,w:40,h:30});e.checkpoint();e.add({type:'circle',cx:10,cy:10,r:5});e.undo();
 assert.equal(e.shapes.length,1);assert.equal(e.shapes[0].type,'rect');
});
test('serializes and reopens editable geometry',()=>{
 const e=createEditor();e.add({type:'rect',x:4,y:5,w:60,h:20});const data=e.serialize();
 const reopened=createEditor();reopened.load(data);assert.equal(reopened.shapes[0].w,60);assert.equal(reopened.shapes[0].type,'rect');
});

test('moves individual control points of a polyline',()=>{
 const e=createEditor();const s=e.add({type:'polyline',points:[{x:0,y:0},{x:20,y:0},{x:20,y:20}]});
 e.movePoint(s.id,1,35,7);assert.deepEqual(e.shapes[0].points[1],{x:35,y:7});
});
test('moves the quadratic control point of a curve',()=>{
 const e=createEditor();const s=e.add({type:'curve',x1:0,y1:0,cx:10,cy:20,x2:30,y2:0});
 e.movePoint(s.id,1,15,25);assert.equal(e.shapes[0].cx,15);assert.equal(e.shapes[0].cy,25);
});
test('rotates rectangle geometry by 90 degrees around selection center',()=>{
 const e=createEditor();const s=e.add({type:'rect',x:0,y:0,w:20,h:10});e.rotateSelectedTo(90);
 const q=e.shapes[0];assert.equal(q.type,'polyline');assert.ok(Math.abs(q.points[0].x-15)<1e-8);assert.ok(Math.abs(q.points[0].y+5)<1e-8);
});
test('undo restores point edits',()=>{
 const e=createEditor();const s=e.add({type:'line',x1:0,y1:0,x2:10,y2:0});e.movePoint(s.id,1,25,5);e.undo();
 assert.deepEqual({x:e.shapes[0].x2,y:e.shapes[0].y2},{x:10,y:0});
});

test('sets a line by exact endpoint coordinates',()=>{
 const e=createEditor();const s=e.add({type:'line',x1:0,y1:0,x2:10,y2:0});
 assert.equal(e.setLineCoordinates(s.id,12.5,-4,42.5,36),true);
 assert.deepEqual({x1:s.x1,y1:s.y1,x2:s.x2,y2:s.y2},{x1:12.5,y1:-4,x2:42.5,y2:36});
});
test('sets exact line length at the entered angle',()=>{
 const e=createEditor();const s=e.add({type:'line',x1:10,y1:20,x2:20,y2:20});
 assert.equal(e.setLineLength(s.id,50,90),true);
 assert.ok(Math.abs(e.lineLength(s)-50)<1e-8);
 assert.ok(Math.abs(s.x2-10)<1e-8);assert.ok(Math.abs(s.y2-70)<1e-8);
});
test('rejects invalid line length without changing geometry',()=>{
 const e=createEditor();const s=e.add({type:'line',x1:0,y1:0,x2:10,y2:0});
 assert.equal(e.setLineLength(s.id,-5,0),false);assert.equal(s.x2,10);
});

test('creates an exact vertical-down endpoint from a cursor direction',()=>{const e=createEditor();const p=e.pointAtLength({x:120,y:80},{x:121,y:300},150);assert.ok(Math.abs(p.x-120)<1e-8);assert.ok(Math.abs(p.y-230)<1e-8)});
test('creates exact horizontal and diagonal endpoints from direction',()=>{const e=createEditor();assert.deepEqual(e.pointAtLength({x:10,y:20},{x:100,y:21},50),{x:60,y:20});const p=e.pointAtLength({x:0,y:0},{x:1,y:1},100);assert.ok(Math.abs(Math.hypot(p.x,p.y)-100)<1e-8)});
test('rejects missing direction or invalid dynamic length',()=>{const e=createEditor();assert.equal(e.pointAtLength({x:0,y:0},{x:0,y:0},20),null);assert.equal(e.pointAtLength({x:0,y:0},{x:1,y:0},0),null)});


test('aligns a second rectangle to the left edge and center of the first reference',()=>{
 const e=createEditor();const a=e.add({type:'rect',x:100,y:100,w:80,h:40});const b=e.add({type:'rect',x:300,y:10,w:20,h:10});e.select(a.id);e.select(b.id,true);assert.equal(e.alignSelected('left'),true);assert.equal(e.shapes.find(s=>s.id===b.id).x,100);assert.equal(e.shapes.find(s=>s.id===b.id).y,10);assert.equal(e.shapes.find(s=>s.id===b.id).w,20);e.alignSelected('centerY');assert.equal(e.shapes.find(s=>s.id===b.id).y,115);
});
test('aligns a selected circle to a numeric point without changing its size',()=>{
 const e=createEditor();const c=e.add({type:'circle',cx:10,cy:20,r:5});assert.equal(e.alignSelected('centerX',100,200),true);assert.equal(e.shapes.find(s=>s.id===c.id).cx,100);assert.equal(e.shapes.find(s=>s.id===c.id).cy,20);assert.equal(e.shapes.find(s=>s.id===c.id).r,5);e.alignSelected('centerY',100,200);assert.equal(e.shapes.find(s=>s.id===c.id).cy,200);
});
test('undo restores geometry after alignment',()=>{
 const e=createEditor();const a=e.add({type:'rect',x:0,y:0,w:20,h:20});const b=e.add({type:'rect',x:50,y:50,w:10,h:10});e.select(a.id);e.select(b.id,true);e.alignSelected('right');e.undo();assert.equal(e.shapes.find(s=>s.id===b.id).x,50);
});


test('group selection selects every member when any member is clicked',()=>{
 const e=createEditor();const a=e.add({type:'rect',x:0,y:0,w:20,h:10});const b=e.add({type:'circle',cx:50,cy:50,r:5});const c=e.add({type:'line',x1:80,y1:0,x2:90,y2:0});
 e.select(a.id);e.select(b.id,true);assert.equal(e.groupSelected(),true);
 e.select(b.id);assert.deepEqual(new Set(e.selected),new Set([a.id,b.id]));
 e.select(c.id,true);assert.deepEqual(new Set(e.selected),new Set([a.id,b.id,c.id]));
});
test('grouped members are toggled together with shift selection',()=>{
 const e=createEditor();const a=e.add({type:'rect',x:0,y:0,w:10,h:10});const b=e.add({type:'rect',x:20,y:0,w:10,h:10});const c=e.add({type:'circle',cx:50,cy:50,r:5});
 e.select(a.id);e.select(b.id,true);e.groupSelected();e.select(c.id);e.select(a.id,true);
 assert.deepEqual(new Set(e.selected),new Set([a.id,b.id,c.id]));
 e.select(b.id,true);assert.deepEqual(e.selected,[c.id]);
});
test('group movement translates every member by the same vector',()=>{
 const e=createEditor();const a=e.add({type:'rect',x:0,y:0,w:20,h:10});const b=e.add({type:'circle',cx:40,cy:30,r:5});
 e.select(a.id);e.select(b.id,true);e.groupSelected();e.select(a.id);
 for(const id of e.selected){const s=e.shapes.find(v=>v.id===id);e.replace(id,e.translated(s,15,-7),false)}
 assert.deepEqual({x:e.shapes.find(s=>s.id===a.id).x,y:e.shapes.find(s=>s.id===a.id).y},{x:15,y:-7});
 assert.deepEqual({x:e.shapes.find(s=>s.id===b.id).cx,y:e.shapes.find(s=>s.id===b.id).cy},{x:55,y:23});
});
test('ungroup removes the relation from all members and allows independent selection',()=>{
 const e=createEditor();const a=e.add({type:'rect',x:0,y:0,w:10,h:10});const b=e.add({type:'rect',x:20,y:0,w:10,h:10});
 e.select(a.id);e.select(b.id,true);e.groupSelected();e.select(a.id);assert.equal(e.ungroupSelected(),true);
 e.select(a.id);assert.deepEqual(e.selected,[a.id]);assert.equal(e.shapes.find(s=>s.id===b.id).group,undefined);
});
test('grouping and ungrouping are undoable and survive save and reopen',()=>{
 const e=createEditor();const a=e.add({type:'rect',x:0,y:0,w:10,h:10});const b=e.add({type:'rect',x:20,y:0,w:10,h:10});
 e.select(a.id);e.select(b.id,true);e.groupSelected();const group=e.shapes[0].group;assert.ok(group);e.undo();assert.equal(e.shapes[0].group,undefined);
 e.redo();assert.equal(e.shapes[1].group,group);
 const reopened=createEditor();reopened.load(e.serialize());reopened.select(b.id);assert.deepEqual(new Set(reopened.selected),new Set([a.id,b.id]));
 reopened.ungroupSelected();reopened.undo();assert.equal(reopened.shapes[0].group,group);
});
test('cannot create an empty or single-object group',()=>{
 const e=createEditor();const a=e.add({type:'rect',x:0,y:0,w:10,h:10});assert.equal(e.groupSelected(),false);assert.equal(a.group,undefined);
});


test('rectangle preview uses cursor dimensions when dynamic fields are empty',()=>{
 const s=resolveRectangle({x:100,y:100},{x:260,y:180},'','');
 assert.deepEqual(s,{x:100,y:100,w:160,h:80});
});
test('rectangle preview uses entered width and cursor height',()=>{
 const s=resolveRectangle({x:100,y:100},{x:260,y:180},'220','');
 assert.deepEqual(s,{x:100,y:100,w:220,h:80});
});
test('rectangle preview accepts comma decimals and reverse drag direction',()=>{
 const s=resolveRectangle({x:260,y:180},{x:100,y:100},'125,5','75,25');
 assert.deepEqual(s,{x:134.5,y:104.75,w:125.5,h:75.25});
});
test('invalid or zero dynamic dimensions fall back to cursor dimensions',()=>{
 const s=resolveRectangle({x:10,y:20},{x:60,y:90},'0','abc');
 assert.deepEqual(s,{x:10,y:20,w:50,h:70});
});


test('edits line length directly from its dimension and preserves direction',()=>{
 const e=createEditor();const s=e.add({type:'line',x1:10,y1:20,x2:20,y2:20});assert.equal(e.setDimension(s.id,'length','75,5'),true);
 assert.ok(Math.abs(e.lineLength(s)-75.5)<1e-8);assert.ok(Math.abs(s.y2-20)<1e-8);e.undo();assert.ok(Math.abs(e.lineLength(e.shapes[0])-10)<1e-8);
});
test('edits rectangle width and height from dimension values',()=>{
 const e=createEditor();const s=e.add({type:'rect',x:-20,y:10,w:100,h:50});assert.equal(e.setDimension(s.id,'width',240),true);assert.equal(e.setDimension(s.id,'height','85,5'),true);
 assert.deepEqual({x:s.x,y:s.y,w:s.w,h:s.h},{x:-20,y:10,w:240,h:85.5});
});
test('edits circle diameter from its dimension',()=>{
 const e=createEditor();const s=e.add({type:'circle',cx:0,cy:0,r:10});assert.equal(e.setDimension(s.id,'diameter',64),true);assert.equal(s.r,32);
});
test('edits a polyline segment length while preserving its direction',()=>{
 const e=createEditor();const s=e.add({type:'polyline',points:[{x:0,y:0},{x:10,y:0},{x:10,y:10}]});assert.equal(e.setDimension(s.id,'segment',30,0),true);assert.deepEqual(s.points[1],{x:30,y:0});
});
test('rejects invalid dimension edits without changing geometry',()=>{
 const e=createEditor();const s=e.add({type:'rect',x:0,y:0,w:20,h:10});assert.equal(e.setDimension(s.id,'width',0),false);assert.equal(s.w,20);
});

test('screen coordinates map the canvas center to the origin and left to negative X',()=>{
 assert.deepEqual(screenToWorld(600,400,1200,800),{x:0,y:0});
 assert.deepEqual(screenToWorld(0,400,1200,800),{x:-600,y:0});
 assert.deepEqual(screenToWorld(1200,400,1200,800),{x:600,y:0});
 assert.deepEqual(screenToWorld(600,0,1200,800),{x:0,y:400});
 assert.deepEqual(screenToWorld(600,800,1200,800),{x:0,y:-400});
});
test('old top-left-origin projects migrate to centered X/Y-up coordinates',()=>{
 const editor=createEditor();editor.load({format:'kim-studio-sketch',version:1,shapes:[{id:'r',type:'rect',x:100,y:50,w:200,h:100},{id:'l',type:'line',x1:0,y1:400,x2:1200,y2:400}]});
 assert.deepEqual(editor.shapes[0],{id:'r',type:'rect',x:-500,y:250,w:200,h:100});
 assert.deepEqual(editor.shapes[1],{id:'l',type:'line',x1:-600,y1:0,x2:600,y2:0});
 assert.equal(editor.serialize().version,2);
});

test('inserts a polyline point on the closest segment, including a closing segment',()=>{const e=createEditor();const s=e.add({type:'polyline',points:[{x:0,y:0},{x:20,y:0},{x:20,y:20}],closed:false});const i=e.insertPolylinePoint(s.id,{x:10,y:2});assert.equal(i,1);assert.deepEqual(s.points[1],{x:10,y:0});assert.equal(s.points.length,4);});
test('removes selected polyline points and preserves remaining order',()=>{const e=createEditor();const s=e.add({type:'polyline',points:[{x:0,y:0},{x:10,y:0},{x:20,y:0},{x:20,y:20}]});assert.equal(e.removePolylinePoints(s.id,[1,2]),true);assert.deepEqual(s.points,[{x:0,y:0},{x:20,y:20}]);});
test('rejects deleting points if fewer than two would remain and supports undo',()=>{const e=createEditor();const s=e.add({type:'polyline',points:[{x:0,y:0},{x:10,y:0},{x:20,y:0}]});assert.equal(e.removePolylinePoints(s.id,[0,1]),false);assert.equal(s.points.length,3);assert.equal(e.removePolylinePoints(s.id,[1]),true);e.undo();assert.equal(e.shapes[0].points.length,3);});


test('ellipse bounds, translation and editable center/radii',()=>{
 const e=createEditor();const s=e.add({type:'ellipse',cx:10,cy:20,rx:30,ry:15});
 assert.deepEqual(boundsOf(s),{x:-20,y:5,w:60,h:30});
 const moved=e.translated(s,5,-2);assert.deepEqual({cx:moved.cx,cy:moved.cy},{cx:15,cy:18});
 e.movePoint(s.id,1,55,20);assert.equal(s.rx,45);
 e.movePoint(s.id,2,10,42);assert.equal(s.ry,22);
});
test('regular polygon stores editable vertices and closes its contour',()=>{
 const e=createEditor();const s=e.add({type:'polygon',points:[{x:0,y:0},{x:20,y:0},{x:10,y:20}],closed:true,sides:3});
 assert.deepEqual(boundsOf(s),{x:0,y:0,w:20,h:20});
 e.movePoint(s.id,1,25,0);assert.equal(s.points[1].x,25);
 const saved=e.serialize(),reopened=createEditor();reopened.load(saved);assert.equal(reopened.shapes[0].type,'polygon');
});
test('reference point can be moved and survives serialization',()=>{
 const e=createEditor();const s=e.add({type:'point',x:12,y:-8});e.movePoint(s.id,0,20,30);
 assert.deepEqual({x:s.x,y:s.y},{x:20,y:30});const reopened=createEditor();reopened.load(e.serialize());assert.equal(reopened.shapes[0].type,'point');
});

test('spline uses editable guide points and survives transforms and save/reopen',()=>{
 const e=createEditor();const s=e.add({type:'spline',points:[{x:0,y:0},{x:20,y:30},{x:40,y:0}],closed:false});
 assert.deepEqual(boundsOf(s),{x:0,y:0,w:40,h:30});e.movePoint(s.id,1,20,40);assert.equal(s.points[1].y,40);
 const moved=e.translated(s,5,-5);assert.equal(moved.points[0].x,5);
 const reopened=createEditor();reopened.load(e.serialize());assert.equal(reopened.shapes[0].type,'spline');
});
