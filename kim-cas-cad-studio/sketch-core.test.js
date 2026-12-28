import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditor, boundsOf } from './sketch-core.js';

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
