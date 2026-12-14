'use strict';
// 3D Gaussian Splatting renderer. viewer.js loads this file only when a .ply/.splat is open,
// so point-cloud-only sessions never compile these shaders or start the sort worker.
//
// Each splat is 32 bytes, prepared by splat_io.pack_gpu: two RGBA32UI texels holding
// (x, y, z, rgba) and the 3D covariance as six halves. The browser only uploads the bytes and
// keeps a back-to-front order, sorted in a worker and only when the view direction turns.

(() => {
const ROW = 1024; // splats per texture row (2048 texels)
const vertex = slabVertex+`
precision highp usampler2D;
uniform usampler2D data;
uniform mat4 mvp;
uniform vec3 eye, right, up, forward, pivot;
uniform mat3 orient;
uniform vec2 focal, viewport;
layout(location=0) in vec2 corner;
layout(location=1) in uint index;
out vec4 color;
out vec2 offset;
void main() {
  ivec2 at=ivec2(int(index%${ROW}u)*2,int(index/${ROW}u));
  uvec4 a=texelFetch(data,at,0);
  vec3 p=pivot+orient*(uintBitsToFloat(a.xyz)-pivot);
  vec4 clip=mvp*vec4(p,1.);
  if (!inSlab(p) || clip.w<=0. || any(greaterThan(abs(clip.xy),vec2(1.3*clip.w)))) {
    gl_Position=vec4(0.,0.,2.,1.);
    return;
  }
  uvec4 b=texelFetch(data,at+ivec2(1,0),0);
  vec2 c0=unpackHalf2x16(b.x), c1=unpackHalf2x16(b.y), c2=unpackHalf2x16(b.z);
  mat3 sigma=orient*mat3(c0.x,c0.y,c1.x, c0.y,c1.y,c2.x, c1.x,c2.x,c2.y)*transpose(orient);
  mat3 view=transpose(mat3(right,up,forward));
  vec3 t=view*(p-eye);
  float z=max(t.z,1e-4);
  mat3 jacobian=mat3(focal.x/z,0.,0., 0.,focal.y/z,0., -focal.x*t.x/(z*z),-focal.y*t.y/(z*z),0.);
  mat3 m=jacobian*view;
  mat3 cov=m*sigma*transpose(m);
  float d1=cov[0][0]+.3, d2=cov[1][1]+.3, off=cov[0][1];
  float mid=.5*(d1+d2), radius=length(vec2(.5*(d1-d2),off));
  float l1=mid+radius, l2=max(mid-radius,.1);
  vec2 axis=normalize(vec2(off,l1-d1)+vec2(1e-9,0.));
  vec2 major=min(sqrt(2.*l1),1024.)*axis, minor=min(sqrt(2.*l2),1024.)*vec2(axis.y,-axis.x);
  gl_Position=vec4(clip.xy+(corner.x*major+corner.y*minor)*2./viewport*clip.w,clip.z,clip.w);
  color=vec4(uvec4(a.w,a.w>>8,a.w>>16,a.w>>24)&255u)/255.;
  offset=corner;
}`;
const fragment = 'precision highp float; '+toneShader+`
in vec4 color;
in vec2 offset;
out vec4 frag;
void main() {
  float power=-dot(offset,offset);
  if (power<-4.) discard;
  float alpha=exp(power)*color.a;
  if (alpha<1./255.) discard;
  frag=vec4(applyTone(color.rgb),alpha);
}`;

// Counting sort on 16-bit quantized depth, far to near. The order depends only on the view
// direction, so walking (WASD) and panning never trigger a sort.
const workerSource = `
let xyz=null;
onmessage=e=>{
  const m=e.data;
  if (m.records) {
    const words=new Float32Array(m.records), n=words.length/8;
    xyz=new Float32Array(n*3);
    for (let i=0;i<n;i++) { xyz[3*i]=words[8*i]; xyz[3*i+1]=words[8*i+1]; xyz[3*i+2]=words[8*i+2]; }
    return;
  }
  const n=xyz.length/3, [x,y,z]=m.dir, depth=new Float32Array(n);
  let low=Infinity, high=-Infinity;
  for (let i=0;i<n;i++) {
    const d=x*xyz[3*i]+y*xyz[3*i+1]+z*xyz[3*i+2];
    depth[i]=d;
    if (d<low) low=d;
    if (d>high) high=d;
  }
  const scale=65535/Math.max(high-low,1e-9), keys=new Uint16Array(n), counts=new Uint32Array(65536);
  for (let i=0;i<n;i++) { const k=((high-depth[i])*scale)|0; keys[i]=k; counts[k]++; }
  for (let i=1;i<65536;i++) counts[i]+=counts[i-1];
  const order=new Uint32Array(n);
  for (let i=n-1;i>=0;i--) order[--counts[keys[i]]]=i;
  postMessage({order,dir:m.dir},[order.buffer]);
};`;

// Picking draws each visible splat center as a point into viewer.js's 25×25 pick target,
// so clicking, Z→S focus, wheel zoom and measurement work on 3DGS too.
const pickSource = slabVertex+`
precision highp usampler2D;
uniform usampler2D data;
uniform mat4 mvp;
uniform mat3 orient;
uniform vec3 pivot;
uniform vec2 center, crop;
uniform float size;
flat out vec3 xyz;
void main() {
  uint index=uint(gl_VertexID);
  uvec4 a=texelFetch(data,ivec2(int(index%${ROW}u)*2,int(index/${ROW}u)),0);
  vec3 p=pivot+orient*(uintBitsToFloat(a.xyz)-pivot);
  vec4 c=mvp*vec4(p,1.);
  c.xy=(c.xy-center*c.w)*crop;
  // Skip faint splats so a click lands on surfaces, not on haze.
  gl_Position=(inSlab(p) && (a.w>>24)>=64u) ? c : vec4(2.,2.,2.,1.);
  gl_PointSize=size;
  xyz=p;
}`;
const shader = program(gl,vertex,fragment);
const picking = program(gl,pickSource,pickFragment);
const pu2 = Object.fromEntries(['data','mvp','orient','pivot','center','crop','size','slabs[0]','slabCount']
  .map(n => [n,uniform(gl,picking,n)]));
const emptyVao = gl.createVertexArray();
const u = Object.fromEntries(['data','mvp','eye','right','up','forward','pivot','orient','focal','viewport',
  'slabs[0]','slabCount','tone'].map(n => [n,uniform(gl,shader,n)]));
const quad = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER,quad);
gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-2,-2,2,-2,-2,2,2,2]),gl.STATIC_DRAW);
const workerUrl = URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
const maxRows = gl.getParameter(gl.MAX_TEXTURE_SIZE);
const sets = new Map(); // `${sceneKey}:${scan}` -> splat set
const ORIENTATIONS = {
  z: [1,0,0, 0,1,0, 0,0,1],
  y: [1,0,0, 0,0,-1, 0,1,0],   // file +Y becomes up (+Z)
  '-y': [1,0,0, 0,0,1, 0,-1,0] // file -Y becomes up, as in COLMAP-trained scenes
};


function create(key,file,data) {
  const count = data.byteLength/32, rows = Math.ceil(count/ROW);
  if (rows>maxRows) throw new Error(currentLanguage==='en'
    ? 'Too many splats for this GPU ('+format.format(count)+')' : 'スプラット数がGPUの上限を超えています（'+format.format(count)+'）');
  const padded = new Uint32Array(rows*ROW*8);
  padded.set(new Uint32Array(data));
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32UI,ROW*2,rows,0,gl.RGBA_INTEGER,gl.UNSIGNED_INT,padded);
  gl.bindTexture(gl.TEXTURE_2D,null);
  if (gl.getError()===gl.OUT_OF_MEMORY) {
    gl.deleteTexture(texture);
    throw new Error(tr('GPU メモリが不足しています。表示点数を下げてください'));
  }
  const order = gl.createBuffer(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,order);
  gl.bufferData(gl.ARRAY_BUFFER,count*4,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribIPointer(1,1,gl.UNSIGNED_INT,0,0);
  gl.vertexAttribDivisor(1,1);
  gl.bindVertexArray(null);
  const set = {key,file,count,texture,order,vao,worker:new Worker(workerUrl),sorted:null,busy:false,want:null,ready:false};
  set.worker.onmessage = e => {
    set.busy = false;
    if (!sets.has(set.key)) return;
    gl.bindBuffer(gl.ARRAY_BUFFER,set.order);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,e.data.order);
    set.sorted = e.data.dir;
    set.ready = true;
    if (set.want) sort(set,set.want);
    schedule();
  };
  set.worker.postMessage({records:data},[data]);
  return set;
}

function dispose(set) {
  set.worker.terminate();
  gl.deleteTexture(set.texture);
  gl.deleteBuffer(set.order);
  gl.deleteVertexArray(set.vao);
  sets.delete(set.key);
}

function sort(set,dir) {
  if (set.busy) { set.want = dir; return; }
  set.want = null;
  set.busy = true;
  set.worker.postMessage({dir});
}

// Rotation about the file's bounds center keeps "Fit view" valid in every orientation.
function placement(file) {
  const m = ORIENTATIONS[splatUpOf(file.name)] || ORIENTATIONS.z;
  const pivot = file.bounds ? [0,1,2].map(i => (file.bounds[0][i]+file.bounds[1][i])/2) : [0,0,0];
  return {m,pivot};
}

const loading = new Set();
async function sync(dataset) {
  const wanted = new Map();
  for (const file of dataset?.files || []) {
    if (file.splats && file.ready && !file.error) wanted.set(dataset.key+':'+file.scans[0],file);
  }
  for (const set of [...sets.values()]) if (!wanted.has(set.key)) dispose(set);
  for (const [key,file] of wanted) {
    const set = sets.get(key);
    if (set) { set.file = file; continue; }
    if (loading.has(key)) continue;
    loading.add(key);
    try {
      $('status').textContent = (currentLanguage==='en' ? 'Loading 3DGS · ' : '3DGSを読み込み中 · ')+file.name;
      const data = await request('splats/'+dataset.key+'/'+file.scans[0]);
      if (ds?.key===dataset.key && !sets.has(key)) sets.set(key,create(key,file,data));
    } catch (error) {
      $('status').textContent = file.name+': '+error.message;
    } finally {
      loading.delete(key);
    }
    changed();
  }
}

function active() {
  for (const set of sets.values()) if (set.ready && !hiddenScans.has(set.file.scans[0])) return true;
  return false;
}

function draw(view,ratio) {
  if (!sets.size) return 0;
  const width = cloud.width, height = cloud.height;
  let drawn = 0;
  const list = [...sets.values()].filter(s => !hiddenScans.has(s.file.scans[0]));
  // Farther files first so their splats blend under nearer ones.
  const depthOf = s => { const {pivot} = placement(s.file); return dot(view.f,sub(pivot,view.eye)); };
  list.sort((a,b) => depthOf(b)-depthOf(a));
  for (const set of list) {
    const {m,pivot} = placement(set.file);
    // depth = f · (pivot + M (p - pivot)) orders like (M^T f) · p.
    const dir = [0,1,2].map(j => m[j]*view.f[0]+m[3+j]*view.f[1]+m[6+j]*view.f[2]);
    if (!set.sorted || dot(set.sorted,dir)<.99998) {
      if (!set.want || dot(set.want,dir)<.99998) sort(set,dir);
    }
    if (!set.ready) continue;
    gl.useProgram(shader);
    gl.uniformMatrix4fv(u.mvp,false,matrix(view));
    gl.uniform3fv(u.eye,view.eye);
    gl.uniform3fv(u.right,view.r);
    gl.uniform3fv(u.up,view.u);
    gl.uniform3fv(u.forward,view.f);
    gl.uniform3fv(u.pivot,pivot);
    // Row-major list -> column-major mat3.
    gl.uniformMatrix3fv(u.orient,true,m);
    gl.uniform2f(u.focal,width/(2*view.tx),height/(2*view.ty));
    gl.uniform2f(u.viewport,width,height);
    setSlab(u);
    setTone(u.tone);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,set.texture);
    gl.uniform1i(u.data,0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.bindVertexArray(set.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,set.count);
    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D,null);
    drawn += set.count;
  }
  return drawn;
}

// Called by pickPoint() with the pick target bound and cleared.
function pick(view,cursor,crop,size) {
  for (const set of sets.values()) {
    if (hiddenScans.has(set.file.scans[0])) continue;
    const {m,pivot} = placement(set.file);
    gl.useProgram(picking);
    gl.uniformMatrix4fv(pu2.mvp,false,matrix(view));
    gl.uniformMatrix3fv(pu2.orient,true,m);
    gl.uniform3fv(pu2.pivot,pivot);
    gl.uniform2fv(pu2.center,cursor);
    gl.uniform2fv(pu2.crop,crop);
    gl.uniform1f(pu2.size,size);
    setSlab(pu2);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,set.texture);
    gl.uniform1i(pu2.data,0);
    gl.bindVertexArray(emptyVao);
    gl.drawArrays(gl.POINTS,0,set.count);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D,null);
  }
}

function total() {
  let n = 0;
  for (const set of sets.values()) n += set.count;
  return n;
}

window.TwinSplats = {sync,draw,active,total,pick};
})();
