'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const p=require('./press');

test('dimension checks precede image decode',()=>{
  const png=new ArrayBuffer(24), view=new DataView(png);
  view.setUint32(0,0x89504e47);view.setUint32(12,0x49484452);
  view.setUint32(16,1200);view.setUint32(20,400);
  assert.deepEqual(p.rasterSize(png,'image/png'),[1200,400]);
  view.setUint32(20,100000);
  assert.throws(()=>p.rasterSize(png,'image/png'),/50 MP/);
  assert.throws(()=>p.rasterSize(png,'image/webp'));
  assert.throws(()=>p.rasterSize(new ArrayBuffer(0),'image/jpeg'));
});

test('flat fields give no spurious boundaries',()=>{
  for(const t of [0,1,2]) assert.deepEqual(p.contours([1,1,1,1],2,2,t),[]);
});
test('shared crossings join across rows with interpolation',()=>{
  const paths=p.contours([0,1,0,1,0,1],2,3,.25);
  assert.deepEqual(paths,[[[.25,0],[.25,1],[.25,2]]]);
});
test('an isolated hill closes once',()=>{
  const [ring]=p.contours([0,0,0,0,1,0,0,0,0],3,3,.5);
  assert.equal(ring.length,5);
  assert.deepEqual(ring.at(-1),ring[0]);
  assert.ok(Math.abs(p.length(ring)-Math.sqrt(8))<1e-9);
});
test('the bilinear saddle decider changes connectivity',()=>{
  const edges=field=>p.contours(field,2,2,0).map(path=>path.map(([x,y])=>
    x===0?'L':x===1?'R':y===0?'T':'B').sort().join('')).sort();
  assert.deepEqual(edges([2,-1,-1,2]),['BL','RT']);
  assert.deepEqual(edges([1,-2,-2,1]),['BR','LT']);
});
test('alpha is composited over paper',()=>{
  assert.deepEqual([...p.luminance([0,0,0,0,0,0,0,255,255,255,255,255])],[1,0,1]);
});
test('route can reverse strokes without mutating the original',()=>{
  const paths=[[[0,0],[5,0]],[[12,0],[6,0]]];
  const result=p.route(paths);
  assert.equal(p.travel(result),1);
  assert.equal(p.travel(paths),7);
  assert.equal(p.length(result[1]),6);
});
test('study stays inside physical margins on each paper size',()=>{
  for(const page of Object.keys(p.pages)){
    const job=p.plan(p.study('dune',60,40),{page,levels:12});
    assert.ok(job.count>0 && job.travelMm<=job.originalMm);
    for(const {paths} of job.layers) for(const line of paths) for(const [x,y] of line)
      assert.ok(x>=12 && y>=12 && x<=job.width-12 && y<=job.height-12);
  }
});
test('routing preserves every stroke and palette layer',()=>{
  const input=p.study('orbit',80,56);
  const normal=p.plan(input,{sort:false}), sorted=p.plan(input);
  function inventory(job){
    return job.layers.map(l=>l.paths.map(line=>[line.join('/'),line.slice().reverse().join('/')].sort()[0]).sort());
  }
  assert.deepEqual(inventory(sorted),inventory(normal));
  assert.equal(normal.inkMm,sorted.inkMm);
  assert.ok(sorted.travelMm<normal.travelMm);
});
test('dense artwork is stopped, empty artwork can be detected',()=>{
  const field=Array.from({length:101*101},(_,i)=>i%2);
  assert.throws(()=>p.plan({field,w:101,h:101},{minLength:0}),/dense/);
  assert.equal(p.plan({field:[1,1,1,1],w:2,h:2}).count,0);
});
test('plotter export omits moves and source pixels',()=>{
  const job=p.plan(p.study());
  const output=p.svg(job);
  assert.match(p.svg(job,true),/stroke-dasharray/);
  assert.doesNotMatch(output,/stroke-dasharray|NaN|<image|<script/);
  assert.equal((output.match(/<path /g)||[]).length,job.count);
  assert.equal((output.match(/inkscape:groupmode/g)||[]).length,3);
});
