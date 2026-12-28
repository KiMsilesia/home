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
