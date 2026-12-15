'use strict';

// Older Qt WebEngine versions do not have replaceChildren.
if (!Element.prototype.replaceChildren) {
  Element.prototype.replaceChildren = function (...nodes) {
    while (this.firstChild) this.removeChild(this.firstChild);
    this.append(...nodes);
  };
}

const $ = id => document.getElementById(id);

const UI_EN = {
'言語':'Language','3DGSの上方向':'3DGS up axis','追加':'Add','キャッシュをクリア…':'Clear cache…','点群を追加（Ctrl+Shift+O / Ctrl を押しながらドロップ）':'Add point clouds (Ctrl+Shift+O / drop while holding Ctrl)','点群を追加…':'Add point clouds…','この点群を閉じる':'Close this point cloud','Ctrl+Shift+O / Ctrl を押しながらドロップ':'Ctrl+Shift+O / drop while holding Ctrl','設定':'Settings','点群設定':'Point cloud settings','表示':'Display','色味調整':'Color adjustment','点群':'Point cloud','点サイズ':'Point size','表示点数':'Point budget','撮影位置を表示':'Show photo locations','全体表示':'Fit view','選択点にフォーカス':'Focus selected point','クリッピング':'Clipping','断面を有効にする':'Enable clipping','操作する断面':'Active section','複数断面':'Multiple sections','いずれかの範囲':'Any section','重なる範囲のみ':'Intersection only','表示幅 (m)':'Width (m)','2点で追加':'Add using 2 points','削除':'Delete','断面外を薄く表示':'Show points outside section faintly','書き出し形式':'Export format','書き出し範囲':'Export region','断面内を残す':'Keep points inside section','断面内を除く':'Remove points inside section','書き出す…':'Export…','中止':'Stop','計測':'Measurement','2点間距離':'Distance between 2 points','点の座標':'Point coordinates','クリア':'Clear','3D距離':'3D distance','水平距離':'Horizontal distance','高低差 (B−A)':'Elevation difference (B−A)','パノラマ':'Panorama','表示方法':'Display mode','左右に並べる':'Side by side','重ね合わせ':'Overlay','写真の不透明度':'Photo opacity','写真と点群の回転を同期':'Synchronize photo and point-cloud rotation','壁の奥の撮影マーカーを隠す':'Hide photo markers behind walls','撮影地点':'Photo locations','色':'Color','反射強度':'Intensity','反射強度（カラー）':'Intensity (color)','標高（段彩）':'Elevation (hypsometric)','強度の下限':'Intensity minimum','強度の上限':'Intensity maximum','下限 (m)':'Minimum (m)','上限 (m)':'Maximum (m)','段数':'Bands','範囲を自動':'Auto range','断面外の点群の濃さ':'Outside-section point opacity','写真の不透明度':'Photo opacity','EDLの強さ':'EDL strength','陰影の強さ':'Shading strength','X-RAYの強さ':'X-ray strength','撮影地点':'Photo locations','点群上をクリックしてください':'Click in the point cloud','点群上で':'in the point cloud','点を拾えませんでした。点群上をクリックしてください':'Could not pick a point. Click in the point cloud.','1点目とXY位置が離れた点を指定してください':'Choose a point separated from the first point in XY.','WebGL 2 を初期化できません':'Could not initialize WebGL 2','GPU の描画コンテキストが失われました。ビューアーを開き直してください':'The GPU rendering context was lost. Restart the viewer.','明るさ':'Brightness','コントラスト':'Contrast','彩度':'Saturation','色味をリセット':'Reset color adjustments','描画効果':'Rendering effects','陰影':'Shading','点群の情報と点数バジェット':'Point cloud information and point budget','総点数':'Total points','スキャン':'Scans','点数バジェット':'Point budget','GPU上限':'GPU limit','設定上限':'Configured limit','読み込み目標':'Loading target','GPU送信点数':'Points sent to GPU','この視野に点群タイルなし':'No point-cloud tiles in this view','左ドラッグで回転 · ホイールで拡大 · WASDで移動 · Q/Eで下降/上昇':'Left-drag to rotate · Scroll to zoom · WASD to move · Q/E to descend/ascend','360度パノラマ':'360-degree panorama','前の撮影地点':'Previous photo location','次の撮影地点':'Next photo location','撮影位置に移動':'Move to photo location','ドラッグで見回す · ホイールで拡大':'Drag to look around · Scroll to zoom','ファイルを開く':'Open file','キャッシュをクリア':'Clear cache','点群を開く…':'Open point cloud…','E57 / LAS / 3DGS をウィンドウにドロップできます':'Drop an E57 / LAS / 3DGS file into the window','撮影位置で表示中':'Viewing from photo location','ドラッグで点群を回転 · Shift＋ドラッグで写真を回転':'Drag to rotate point cloud · Shift-drag to rotate photo','写真を読み込んでいます':'Loading photo','撮影位置と向きがない写真では計測できません':'Cannot measure a photo without a position and orientation','点群を拾えませんでした。近くの位置をクリックしてください':'Could not pick a point. Click a nearby location.','指定中…':'Selecting…','点群上で2点目を指定':'Select the second point in the point cloud','点群上で1点目を指定':'Select the first point in the point cloud','取消':'Cancel','読込中':'Loading','パノラマを読み込めませんでした':'Could not load panorama','範囲を自動':'Auto range','断面外の点群の濃さ':'Outside-section point opacity','写真の不透明度':'Photo opacity','EDLの強さ':'EDL strength','陰影の強さ':'Shading strength','X-RAYの強さ':'X-ray strength','撮影地点':'Photo locations','点群上をクリックしてください':'Click in the point cloud','点群上で':'in the point cloud','点を拾えませんでした。点群上をクリックしてください':'Could not pick a point. Click in the point cloud.','1点目とXY位置が離れた点を指定してください':'Choose a point separated from the first point in XY.','WebGL 2 を初期化できません':'Could not initialize WebGL 2','GPU の描画コンテキストが失われました。ビューアーを開き直してください':'The GPU rendering context was lost. Restart the viewer.'
};
let currentLanguage='ja';
function tr(text){ return currentLanguage==='en' ? (UI_EN[text] || text) : text; }
function applyLanguage(language){
  currentLanguage=language==='en'?'en':'ja';
  document.documentElement.lang=currentLanguage;
  const select=$('languageSelect'); if(select) select.value=currentLanguage;
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); let n;
  while((n=walker.nextNode())){
    const original=n.nodeValue.trim(); if(!original) continue;
    const translated=UI_EN[original];
    if(currentLanguage==='en' && translated) n.nodeValue=n.nodeValue.replace(original,translated);
    else if(currentLanguage==='ja'){
      const source=Object.keys(UI_EN).find(k=>UI_EN[k]===original);
      if(source) n.nodeValue=n.nodeValue.replace(original,source);
    }
  }
  for(const el of document.querySelectorAll('[title],[aria-label]')) for(const attr of ['title','aria-label']){
    const v=el.getAttribute(attr); if(!v) continue;
    if(currentLanguage==='en' && UI_EN[v]) el.setAttribute(attr,UI_EN[v]);
    else if(currentLanguage==='ja'){const k=Object.keys(UI_EN).find(k=>UI_EN[k]===v);if(k)el.setAttribute(attr,k);}
  }
  refreshLocalizedUi();
}
function refreshLocalizedUi(){
  if(typeof syncLocalizedDynamic==='function') syncLocalizedDynamic();
}

const cloud = $('cloud');
const sphere = $('sphere');
const overlay = $('overlay');
const markers = overlay.getContext('2d');
const glOptions = {alpha: false, antialias: false, powerPreference: 'high-performance'};
const gl = cloud.getContext('webgl2', glOptions);
const pg = sphere.getContext('webgl2', {...glOptions,alpha:true});
const format = new Intl.NumberFormat('ja-JP');
const compact = {format: value => new Intl.NumberFormat(currentLanguage==='en'?'en-US':'ja-JP',{notation:'compact',maximumSignificantDigits:3}).format(value)};
const pointPresets = [10000,100000,1000000,3000000,12000000,24000000,48000000];
const photoMarkers = $('photoMarkers');
const photoMarkerContext = photoMarkers.getContext('2d');
let photoMarkerHits = [];
let budgetPreference = '24000000';
let gpuPoints = 96000000;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const add = (a,b) => a.map((v,i) => v+b[i]);
const sub = (a,b) => a.map((v,i) => v-b[i]);
const scale = (a,s) => a.map(v => v*s);
const dot = (a,b) => a.reduce((sum,v,i) => sum+v*b[i],0);
const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
const norm = a => scale(a,1/(Math.hypot(...a)||1));

function frame(yaw, pitch) {
  const f = [Math.cos(yaw)*Math.cos(pitch), Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch)];
  const r = [Math.sin(yaw), -Math.cos(yaw), 0];
  return {f, r, u: cross(r,f)};
}

function rotate([w,x,y,z], v) {
  const q = [x,y,z];
  const t = scale(cross(q,v),2);
  return add(add(v,scale(t,w)),cross(q,t));
}

function program(ctx, vertex, fragment) {
  const p = ctx.createProgram();
  for (const [type,source] of [[ctx.VERTEX_SHADER,vertex],[ctx.FRAGMENT_SHADER,fragment]]) {
    const shader = ctx.createShader(type);
    ctx.shaderSource(shader, '#version 300 es\n'+source);
    ctx.compileShader(shader);
    if (!ctx.getShaderParameter(shader,ctx.COMPILE_STATUS)) throw new Error(ctx.getShaderInfoLog(shader));
    ctx.attachShader(p,shader);
    ctx.deleteShader(shader);
  }
  ctx.linkProgram(p);
  if (!ctx.getProgramParameter(p,ctx.LINK_STATUS)) throw new Error(ctx.getProgramInfoLog(p));
  return p;
}

const maxClips = 8;
const slabVertex = `uniform vec4 slabs[${maxClips}]; uniform int slabCount;
bool inSlab(vec3 p) {
  if (slabCount==0) return true;
  bool intersection=slabCount<0;
  for (int i=0;i<abs(slabCount);i++) {
    vec4 slab=slabs[i];
    bool hit=abs(dot(p.xy,slab.xy)-slab.z)<=slab.w;
    if (hit!=intersection) return hit;
  }
  return intersection;
}`;
// Color ramps: mode 0 RGB, 1 intensity (gray), 2 intensity (turbo), 3 elevation (hypsometric bands).
// colorRange: x,y = ramp minimum/maximum (intensity 0-1, or elevation in file meters), z = bands (0 = smooth), w = origin Z.
const colorRamps = `
vec3 turbo(float t) {
  t=clamp(t,0.,1.);
  vec4 v4=vec4(1.,t,t*t,t*t*t);
  vec2 v2=v4.zw*v4.z;
  return clamp(vec3(
    dot(v4,vec4(.13572138,4.61539260,-42.66032258,132.13108234))+dot(v2,vec2(-152.94239396,59.28637943)),
    dot(v4,vec4(.09140261,2.19418839,4.84296658,-14.18503333))+dot(v2,vec2(4.27729857,2.82956604)),
    dot(v4,vec4(.10667330,12.64194608,-60.58204836,110.36276771))+dot(v2,vec2(-89.90310912,27.34824973))),0.,1.);
}
vec3 hypsometric(float t) {
  const vec3 c0=vec3(.17,.33,.73), c1=vec3(.20,.68,.84), c2=vec3(.33,.74,.37),
             c3=vec3(.95,.90,.32), c4=vec3(.93,.56,.20), c5=vec3(.70,.22,.15);
  t=clamp(t,0.,1.)*5.;
  if (t<1.) return mix(c0,c1,t);
  if (t<2.) return mix(c1,c2,t-1.);
  if (t<3.) return mix(c2,c3,t-2.);
  if (t<4.) return mix(c3,c4,t-3.);
  return mix(c4,c5,t-4.);
}
uniform vec4 colorRange;
vec3 pointColor(int mode, vec3 pos, vec4 rgba) {
  if (mode==0) return rgba.rgb;
  if (mode==1) return vec3(rgba.a);
  float span=max(1e-6,colorRange.y-colorRange.x);
  if (mode==2) return turbo((rgba.a-colorRange.x)/span);
  float t=clamp((pos.z+colorRange.w-colorRange.x)/span,0.,.99999);
  if (colorRange.z>=1.) t=(floor(t*colorRange.z)+.5)/colorRange.z;
  return hypsometric(t);
}`;
const pointVertex = slabVertex+colorRamps+'layout(location=0) in vec3 pos; layout(location=1) in vec4 rgba; uniform mat4 mvp; uniform float size; uniform int mode; uniform bool outsideSlab; out vec3 rgb; void main(){gl_Position=(inSlab(pos)!=outsideSlab)?mvp*vec4(pos,1):vec4(2.,2.,2.,1.);gl_PointSize=size;rgb=pointColor(mode,pos,rgba);}';
const toneShader = `uniform vec3 tone;
vec3 applyTone(vec3 color) {
  vec3 adjusted=(color-.5)*tone.y+.5+tone.x;
  float luminance=dot(adjusted,vec3(.2126,.7152,.0722));
  return clamp(mix(vec3(luminance),adjusted,tone.z),0.,1.);
}`;
const pointFragment = 'precision highp float; '+toneShader+' in vec3 rgb; uniform float ghost; out vec4 frag; void main(){vec3 color=applyTone(rgb); if (ghost>0.) color=mix(vec3(.045,.065,.085),mix(vec3(.78),color,.5),ghost); frag=vec4(color,1.);}';
const pickVertex = slabVertex+'layout(location=0) in vec3 pos; uniform mat4 mvp; uniform vec2 center, crop; uniform float size; flat out vec3 xyz; void main(){vec4 p=mvp*vec4(pos,1);p.xy=(p.xy-center*p.w)*crop;gl_Position=inSlab(pos)?p:vec4(2.,2.,2.,1.);gl_PointSize=size;xyz=pos;}';
const pickFragment = 'precision highp float; flat in vec3 xyz; out vec4 frag; void main(){frag=vec4(xyz,1.);}';
const occlusionVertex = 'layout(location=0) in vec3 pos; uniform mat4 mvp; flat out float distanceZ; void main(){gl_Position=mvp*vec4(pos,1.);gl_PointSize=2.;distanceZ=gl_Position.w;}';
const occlusionFragment = `precision highp float;
flat in float distanceZ;
out vec4 frag;
void main() {
  uint z=uint(round(distanceZ*1000.));
  frag=vec4(float(z & 255u),float((z>>8u)&255u),float((z>>16u)&255u),255.)/255.;
}`;
const photoVertex = 'layout(location=0) in vec2 position; out vec2 uv; void main(){uv=position;gl_Position=vec4(uv,0,1);}';
const xrayFragment = `
precision highp float;
${toneShader}
in vec3 rgb;
uniform sampler2D frontDepth;
uniform vec2 clipping;
out vec4 frag;
float linearDepth(float d) {
  float n=clipping.x, f=clipping.y;
  return n*f/(f-d*(f-n));
}
void main() {
  float front=texelFetch(frontDepth,ivec2(gl_FragCoord.xy),0).r;
  if (front>=1. || gl_FragCoord.z<=front) discard;
  float z=linearDepth(front), back=linearDepth(gl_FragCoord.z);
  if (back-z<max(.025,z*.001)) discard;
  float weight=.25/(1.+(back-z)/max(1.,z*.12));
  frag=vec4(applyTone(rgb)*weight,weight);
}`;
const effectFragment = `
precision highp float;
uniform sampler2D colors, depths, hiddenLayers;
uniform vec2 viewport, projection, clipping;
uniform float edl, shading, xray;
uniform int radius;
out vec4 frag;

float depthAt(ivec2 p) {
  if (any(lessThan(p,ivec2(0))) || any(greaterThanEqual(p,ivec2(viewport)))) return -1.;
  float d=texelFetch(depths,p,0).r;
  if (d>=1.) return -1.;
  float n=clipping.x, f=clipping.y;
  return n*f/(f-d*(f-n));
}

vec3 positionAt(ivec2 p,float z) {
  return vec3(((vec2(p)+.5)/viewport*2.-1.)*projection*z,z);
}

float edge(float center,float other) {
  return other>0. ? max(0.,log2(center/other)) : 0.;
}

// Prefer neighbours on the same surface when a sample straddles an edge.
vec3 gradient(ivec2 p,ivec2 step,float z) {
  float a=depthAt(p-step), b=depthAt(p+step);
  if (a<0. && b<0.) return vec3(0.);
  vec3 center=positionAt(p,z);
  if (b>0. && (a<0. || abs(b-z)<=abs(a-z))) return positionAt(p+step,b)-center;
  return center-positionAt(p-step,a);
}

void main() {
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 color=texelFetch(colors,p,0);
  // Keep the points' depth so 3DGS splats drawn afterwards are hidden behind them.
  gl_FragDepth=texelFetch(depths,p,0).r;
  float z=depthAt(p);
  if (z<0.) { frag=color; return; }
  float illumination=1.;
  if (edl>0.) {
    float response=0.;
    for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) {
      if (x!=0 || y!=0) response+=edge(z,depthAt(p+ivec2(x,y)*radius));
    }
    illumination*=exp(-edl*18.*response/8.);
  }
  if (shading>0.) {
    vec3 gx=gradient(p,ivec2(radius,0),z), gy=gradient(p,ivec2(0,radius),z);
    vec3 normal=cross(gy,gx);
    if (dot(normal,normal)>1e-18) {
      normal=normalize(normal);
      if (normal.z>0.) normal=-normal;
      vec3 light=normalize(vec3(-.4,.55,-.75));
      illumination*=mix(1.,.48+.69*max(0.,dot(normal,light)),shading);
    }
  }
  vec3 surface=color.rgb*illumination;
  if (xray>0.) {
    vec4 hidden=texelFetch(hiddenLayers,p,0);
    float visibility=1.-exp(-hidden.a*2.);
    vec3 rear=hidden.rgb/max(hidden.a,.00001);
    surface=mix(surface*(1.-xray*.58),rear,xray*visibility);
  }
  frag=vec4(surface,color.a);
}`;
const photoFragment = 'precision highp float; in vec2 uv; uniform sampler2D image; uniform vec3 front,right,up; uniform vec2 zoom,angular; out vec4 frag; void main(){vec3 d=normalize(front+uv.x*zoom.x*right+uv.y*zoom.y*up);vec2 t=vec2(.5-atan(d.y,d.x)/angular.x,.5-asin(clamp(d.z,-1.,1.))/angular.y);if(t.y<0.||t.y>1.||(angular.x<6.28&&(t.x<0.||t.x>1.))){frag=vec4(0.);return;}frag=texture(image,t);}';

let pointShader, photoShader, texture, fatal;
try {
  if (!gl || !pg) throw new Error('WebGL 2 を初期化できません');
  pointShader = program(gl,pointVertex,pointFragment);
  photoShader = program(pg,photoVertex,photoFragment);
  texture = pg.createTexture();
  const triangle = pg.createBuffer();
  pg.bindBuffer(pg.ARRAY_BUFFER,triangle);
  pg.bufferData(pg.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),pg.STATIC_DRAW);
  pg.enableVertexAttribArray(0);
  pg.vertexAttribPointer(0,2,pg.FLOAT,false,0,0);
  gl.enable(gl.DEPTH_TEST);
} catch (error) {
  fatal = error.message;
  $('status').textContent = fatal;
}

const uniform = (ctx,p,name) => ctx.getUniformLocation(p,name);
const pu = pointShader && Object.fromEntries(['mvp','size','mode','slabs[0]','slabCount','outsideSlab','tone','ghost','colorRange'].map(n => [n,uniform(gl,pointShader,n)]));
const su = photoShader && Object.fromEntries(['front','right','up','zoom','angular'].map(n => [n,uniform(pg,photoShader,n)]));
const pickSize = 25;
const picker = pointShader && setupPicker();
const occlusion = pointShader && setupOcclusion();
const effects = pointShader && setupEffects();
const xrayPass = effects && setupXray();
const previews = new Map();
const loaded = new Map();
let ds, tiles, selected, imageReady, syncPhoto, hasFit = false;
let selectedPoint, wheelAnchor;
let desired = new Map(), active = 0, tileTimer, tileGeneration = 0;
let previewBusy = false;
let raf, markerHits = [];
const camera = {yaw: .75,pitch: -.62,target: [0,0,0],distance: 100};
const pano = {yaw: 0,pitch: 0,fov: 1.25};
const cloudPano = {yaw: 0,pitch: 0};
const hiddenScans = new Set();
let clip = null, clipPoints = null;
let clipWidth = 1;
let clips = [], desktop, panoramaLevel = true, clipRevision = 0;
let exportBusy = false;
let measurePoints=[], measuring=false, measurementMode=null;

function clippingActive() {
  return clips.length && !clipPoints && $('clipEnabled').checked;
}

function setSlab(uniforms) {
  if (!clippingActive()) {
    gl.uniform1i(uniforms.slabCount,0);
    return;
  }
  gl.uniform1i(uniforms.slabCount,clips.length*($('clipMode').value==='all' ? -1 : 1));
  gl.uniform4fv(uniforms['slabs[0]'],clips.flatMap(item =>
    [...item.normal,item.center,item.width/2]));
}

function setColorRange(location) {
  const mode = +$('colors').value;
  if (mode===3) {
    const low = +$('elevMin').value, high = +$('elevMax').value;
    gl.uniform4f(location,Math.min(low,high),Math.max(low,high),Math.max(0,Math.round(+$('elevBands').value)),ds?.origin?.[2] ?? 0);
  } else {
    const low = +$('intensityMin').value/100, high = +$('intensityMax').value/100;
    gl.uniform4f(location,Math.min(low,high),Math.max(low,high),0,0);
  }
}

function setTone(location) {
  gl.uniform3f(location,+$('brightness').value/200,2**(+$('contrast').value/100),
    1+ +$('saturation').value/100);
}

function setupPicker() {
  if (!gl.getExtension('EXT_color_buffer_float')) return null;
  const shader = program(gl,pickVertex,pickFragment);
  const target = gl.createFramebuffer();
  const color = gl.createTexture(), depth = gl.createRenderbuffer();
  gl.bindTexture(gl.TEXTURE_2D,color);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,pickSize,pickSize);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,pickSize,pickSize);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  const ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return ready ? {shader,target,uniforms:Object.fromEntries(
    ['mvp','center','crop','size','slabs[0]','slabCount'].map(n => [n,uniform(gl,shader,n)]))} : null;
}

function setupOcclusion() {
  const shader=program(gl,occlusionVertex,occlusionFragment);
  return {shader,mvp:uniform(gl,shader,'mvp'),target:gl.createFramebuffer(),
    color:gl.createTexture(),depth:gl.createRenderbuffer(),width:0,height:0,
    key:'',pending:'',timer:0,stamp:'',renderedAt:0,buffer:null};
}

function renderOcclusion(view,width,height) {
  const {target,color,depth,shader,mvp} = occlusion;
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  if (width!==occlusion.width || height!==occlusion.height) {
    occlusion.width=width;
    occlusion.height=height;
    gl.bindTexture(gl.TEXTURE_2D,color);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,width,height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) {
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      return null;
    }
    occlusion.buffer=new Uint8Array(width*height*4);
  }
  if (!occlusion.buffer || occlusion.buffer.length!==width*height*4) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return null;
  }
  gl.viewport(0,0,width,height);
  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DITHER);
  gl.useProgram(shader);
  gl.uniformMatrix4fv(mvp,false,matrix(view));
  gl.enableVertexAttribArray(0);
  gl.disableVertexAttribArray(1);
  let remaining=1800000;
  for (const preview of [true,false]) {
    for (const part of visiblePointBuffers(preview)) {
      const stride=preview ? 1 : 12;
      const n=Math.min(Math.ceil(part.count/stride),remaining);
      if (!n) break;
      gl.bindBuffer(gl.ARRAY_BUFFER,part.buffer);
      gl.vertexAttribPointer(0,3,gl.FLOAT,false,16*stride,0);
      gl.drawArrays(gl.POINTS,0,n);
      remaining-=n;
    }
  }
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,occlusion.buffer);
  gl.enable(gl.DITHER);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return occlusion.buffer;
}

function photoDepthMap(view,screenWidth,screenHeight) {
  const scale=Math.min(1,480/Math.max(screenWidth,screenHeight));
  const width=Math.max(1,Math.round(screenWidth*scale)), height=Math.max(1,Math.round(screenHeight*scale));
  const key=[ds.key,selected.id,view.r,view.u,view.f,view.ty,width,height,...hiddenScans].join('|');
  const stamp=loaded.size+':'+ds.preview.join(',');
  const current=occlusion.key===key;
  if ((!current || occlusion.stamp!==stamp) && occlusion.pending!==key) {
    occlusion.pending=key;
    clearTimeout(occlusion.timer);
    occlusion.timer=setTimeout(() => {
      occlusion.buffer=renderOcclusion(view,width,height);
      occlusion.key=key;
      occlusion.pending='';
      occlusion.stamp=loaded.size+':'+ds.preview.join(',');
      occlusion.renderedAt=performance.now();
      schedule();
    },current ? Math.max(0,350-(performance.now()-occlusion.renderedAt)) : 110);
  }
  return current ? (occlusion.buffer || false) : null;
}

function photoMarkerOccluded(hit,pixels,screenWidth,screenHeight) {
  const {width,height}=occlusion;
  const x=Math.min(width-1,Math.floor(hit.x*width/screenWidth));
  const y=Math.max(0,height-1-Math.floor(hit.y*height/screenHeight));
  const cutoff=hit.depth-Math.max(.35,hit.depth*.015);
  let hits=0;
  for (const [dx,dy] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]) {
    const a=x+dx,b=y+dy;
    if (a<0 || a>=width || b<0 || b>=height) continue;
    const i=(b*width+a)*4;
    if (pixels[i+3] && (pixels[i]+256*pixels[i+1]+65536*pixels[i+2])/1000<cutoff) hits++;
  }
  return hits>=3;
}

function setupEffects() {
  const shader = program(gl,photoVertex,effectFragment);
  const target = gl.createFramebuffer(), vao = gl.createVertexArray();
  const triangle = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,triangle);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindVertexArray(null);
  const color = gl.createTexture(), depth = gl.createTexture();
  for (const texture of [color,depth]) {
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  }
  gl.bindTexture(gl.TEXTURE_2D,null);
  const names = ['colors','depths','hiddenLayers','viewport','projection','clipping','edl','shading','xray','radius'];
  return {shader,target,vao,color,depth,width:0,height:0,ready:false,
    uniforms:Object.fromEntries(names.map(name => [name,uniform(gl,shader,name)]))};
}

function setupXray() {
  if (!gl.getExtension('EXT_color_buffer_float')) return null;
  const shader = program(gl,pointVertex,xrayFragment);
  const color = gl.createTexture(), target = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,color);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.bindTexture(gl.TEXTURE_2D,null);
  const names = ['mvp','size','mode','frontDepth','clipping','slabs[0]','slabCount','outsideSlab','tone','colorRange'];
  return {shader,color,target,width:0,height:0,ready:false,
    uniforms:Object.fromEntries(names.map(name => [name,uniform(gl,shader,name)]))};
}

function drawXray(view,ratio) {
  const {shader,color,target,uniforms:u} = xrayPass;
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.activeTexture(gl.TEXTURE0);
  if (xrayPass.width!==cloud.width || xrayPass.height!==cloud.height) {
    xrayPass.width=cloud.width;
    xrayPass.height=cloud.height;
    gl.bindTexture(gl.TEXTURE_2D,color);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,cloud.width,cloud.height,0,gl.RGBA,gl.HALF_FLOAT,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
    xrayPass.ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  }
  if (!xrayPass.ready) return false;
  gl.bindTexture(gl.TEXTURE_2D,effects.depth);
  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE);
  gl.useProgram(shader);
  gl.uniformMatrix4fv(u.mvp,false,matrix(view));
  setSlab(u);
  gl.uniform1i(u.outsideSlab,0);
  setTone(u.tone);
  setColorRange(u.colorRange);
  gl.uniform1f(u.size,+$('size').value*ratio);
  gl.uniform1i(u.mode,+$('colors').value);
  gl.uniform1i(u.frontDepth,0);
  gl.uniform2f(u.clipping,view.near,view.far);
  for (const part of visiblePointBuffers(true)) drawPoints(part);
  for (const part of visiblePointBuffers(false)) drawPoints(part);
  gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
  return true;
}

function prepareEffects() {
  const {target,color,depth} = effects;
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  if (effects.width===cloud.width && effects.height===cloud.height) {
    if (!effects.ready) gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return effects.ready;
  }
  effects.width = cloud.width;
  effects.height = cloud.height;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,color);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,cloud.width,cloud.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
  gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,cloud.width,cloud.height,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
  gl.bindTexture(gl.TEXTURE_2D,null);
  effects.ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  if (!effects.ready) gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return effects.ready;
}

function compositeEffects(view,ratio,edl,shading,xray) {
  const {shader,vao,color,depth,uniforms:u} = effects;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const keepDepth = Boolean(window.TwinSplats?.active());
  if (keepDepth) gl.depthFunc(gl.ALWAYS); else gl.disable(gl.DEPTH_TEST);
  gl.useProgram(shader);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,color);
  gl.uniform1i(u.colors,0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.uniform1i(u.depths,1);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D,xray ? xrayPass.color : color);
  gl.uniform1i(u.hiddenLayers,2);
  gl.uniform2f(u.viewport,cloud.width,cloud.height);
  gl.uniform2f(u.projection,view.tx,view.ty);
  gl.uniform2f(u.clipping,view.near,view.far);
  gl.uniform1f(u.edl,edl);
  gl.uniform1f(u.shading,shading);
  gl.uniform1f(u.xray,xray);
  gl.uniform1i(u.radius,Math.max(1,Math.round(2*ratio)));
  gl.bindVertexArray(vao);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindVertexArray(null);
  gl.bindTexture(gl.TEXTURE_2D,null);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,null);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,null);
  gl.depthFunc(gl.LESS);
  gl.enable(gl.DEPTH_TEST);
}

function resize(canvas, ratio = Math.min(devicePixelRatio || 1, 2)) {
  const w = Math.max(1,Math.round(canvas.clientWidth*ratio));
  const h = Math.max(1,Math.round(canvas.clientHeight*ratio));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return ratio;
}

function transformFrame(direction, q) {
  return Object.fromEntries(Object.entries(direction).map(([axis,value]) => [axis,rotate(q,value)]));
}

function photoFrames(angles=pano) {
  const direction = frame(angles.yaw,angles.pitch);
  if (!selected?.quat) return {local:direction,world:direction};
  const q = selected.quat;
  if (panoramaLevel) {
    const inverse = [q[0],-q[1],-q[2],-q[3]];
    return {local:transformFrame(direction,inverse),world:direction};
  }
  return {local:direction,world:transformFrame(direction,q)};
}

function cloudView() {
  const {f,r,u} = frame(camera.yaw,camera.pitch);
  const focus = syncPhoto && selected && ds && ds.images[selected.id];
  let eye = sub(camera.target,scale(f,camera.distance));
  let direction = {f,r,u};
  if (focus && focus.xyz && focus.quat) {
    direction = photoFrames($('rotationSync').checked ? pano : cloudPano).world;
    eye = focus.xyz;
  }
  const ty = Math.tan((focus ? pano.fov : .9)/2);
  const tx = ty*cloud.width/cloud.height;
  const near = focus ? .015 : Math.max(.004,camera.distance/10000);
  const far = Math.max(500, camera.distance*60);
  return {...direction,eye,tx,ty,near,far};
}

function matrix({f,r,u,eye,tx,ty,near,far}) {
  const a = (far+near)/(far-near), b = -2*near*far/(far-near);
  return Float32Array.from([0,1,2].flatMap(i => [r[i]/tx,u[i]/ty,f[i]*a,f[i]])
    .concat([-dot(r,eye)/tx,-dot(u,eye)/ty,b-dot(f,eye)*a,-dot(f,eye)]));
}

function schedule() {
  if (!raf && !fatal) raf = requestAnimationFrame(draw);
}

function drawPoints(part) {
  gl.bindBuffer(gl.ARRAY_BUFFER,part.buffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12);
  gl.drawArrays(gl.POINTS,0,part.count);
  return part.count;
}

function cursorPosition(event,canvas=cloud) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  return [2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height];
}

function pickPoint(cursor,view,canvas=cloud) {
  if (!picker || !ds || !cursor || fatal) return null;
  const {shader,target,uniforms:u} = picker;
  const ray = norm(add(view.f,add(scale(view.r,cursor[0]*view.tx),scale(view.u,cursor[1]*view.ty))));
  const footprint = pickSize*Math.max(view.tx/canvas.width,view.ty/canvas.height);
  const radius = ds.cell*Math.sqrt(3)/2;
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  gl.viewport(0,0,pickSize,pickSize);
  gl.clearColor(0,0,0,0);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(shader);
  gl.uniformMatrix4fv(u.mvp,false,matrix(view));
  setSlab(u);
  gl.uniform2fv(u.center,cursor);
  gl.uniform2f(u.crop,canvas.width/pickSize,canvas.height/pickSize);
  gl.uniform1f(u.size,+$('size').value*canvas.width/Math.max(1,canvas.clientWidth));
  for (const part of visiblePointBuffers(true)) drawPoints(part);
  for (const [key,part] of loaded) {
    if (!desired.has(key) || hiddenScans.has(part.scan)) continue;
    const delta = sub(part.xyz.map(x => (x+.5)*ds.cell),view.eye);
    const along = dot(delta,ray);
    if (along < -radius || Math.hypot(...sub(delta,scale(ray,along)))>radius+Math.max(0,along)*footprint) continue;
    drawPoints(part);
  }
  if (window.TwinSplats) TwinSplats.pick(view,cursor,[canvas.width/pickSize,canvas.height/pickSize],
    Math.max(3,+$('size').value*canvas.width/Math.max(1,canvas.clientWidth)));
  const pixels = new Float32Array(pickSize*pickSize*4);
  gl.readPixels(0,0,pickSize,pickSize,gl.RGBA,gl.FLOAT,pixels);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  let best = null, distance = Infinity;
  const half = (pickSize-1)/2;
  for (let y=0; y<pickSize; y++) {
    for (let x=0; x<pickSize; x++) {
      const index = (y*pickSize+x)*4, offset = (x-half)**2+(y-half)**2;
      if (pixels[index+3] && offset<distance) {
        best = Array.from(pixels.subarray(index,index+3));
        distance = offset;
      }
    }
  }
  return best;
}

function* visiblePointBuffers(preview) {
  if (preview) {
    let remaining = pointLimit(ds.total,gpuPoints,$('budget').value);
    for (const [id,parts] of previews) {
      if (hiddenScans.has(id)) continue;
      for (const part of parts) {
        if (remaining<=0) return;
        const count = Math.min(part.count, remaining);
        yield count===part.count ? part : {...part,count};
        remaining -= count;
      }
    }
  } else {
    for (const [key,part] of loaded) {
      if (desired.has(key) && !hiddenScans.has(part.scan)) yield part;
    }
  }
}

function draw() {
  raf = null;
  const ratio = resize(cloud);
  resize(overlay,ratio);
  const v = cloudView();
  const edl = $('edl').checked ? +$('edlStrength').value/100 : 0;
  const shading = $('shade').checked ? +$('shadeStrength').value/100 : 0;
  const xray = xrayPass && $('xray').checked ? +$('xrayStrength').value/100 : 0;
  const useEffects = Boolean(effects && (edl || shading || xray) && prepareEffects());
  gl.viewport(0,0,cloud.width,cloud.height);
  gl.clearColor(.045,.065,.085,1);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(pointShader);
  gl.uniformMatrix4fv(pu.mvp,false,matrix(v));
  setSlab(pu);
  setTone(pu.tone);
  setColorRange(pu.colorRange);
  gl.uniform1f(pu.size,+$('size').value*ratio);
  gl.uniform1i(pu.mode,+$('colors').value);
  if (clippingActive() && $('clipContext').checked) {
    gl.uniform1i(pu.outsideSlab,1);
    gl.uniform1f(pu.ghost,+$('clipContextStrength').value/100);
    for (const part of visiblePointBuffers(true)) drawPoints(part);
    gl.clear(gl.DEPTH_BUFFER_BIT);
  }
  gl.uniform1i(pu.outsideSlab,0);
  gl.uniform1f(pu.ghost,0);
  let count = 0;
  let previewCount = 0;
  if (ds) {
    for (const part of visiblePointBuffers(true)) previewCount += drawPoints(part);
    count = previewCount;
    for (const part of visiblePointBuffers(false)) count += drawPoints(part);
  }
  if (useEffects) compositeEffects(v,ratio,edl,shading,xray && ds && drawXray(v,ratio) ? xray : 0);
  if (window.TwinSplats) TwinSplats.draw(v,ratio);
  if (ds) {
    let target = previewCount;
    for (const tile of desired.values()) {
      if (!hiddenScans.has(tile.scan)) target += tile.count;
    }
    $('budgetGpu').textContent = format.format(gpuPoints);
    $('budgetLimit').textContent = format.format(pointLimit(ds.total,gpuPoints,$('budget').value));
    $('budgetTarget').textContent = format.format(target);
    $('budgetDrawn').textContent = format.format(count);
    $('hudNote').hidden = !(syncPhoto && tiles?.length && !desired.size);
  }
  drawMarkers(v,ratio);
  drawPhotoMarkers();
  if (measurePoints.length && imageReady && !$('photo').hidden) {
    const view=photoPointView();
    if (view) {
      const ratio=resize(photoMarkers);
      photoMarkerContext.save();
      photoMarkerContext.scale(ratio,ratio);
      drawMeasurement(photoMarkerContext,view,photoMarkers.width/ratio,photoMarkers.height/ratio);
      photoMarkerContext.restore();
    }
  }
  if (selected && imageReady && !$('photo').hidden) {
    resize(sphere);
    pg.viewport(0,0,sphere.width,sphere.height);
    pg.useProgram(photoShader);
    const p = photoFrames().local, y = Math.tan(pano.fov/2);
    pg.uniform3fv(su.front,p.f);
    pg.uniform3fv(su.right,p.r);
    pg.uniform3fv(su.up,p.u);
    pg.uniform2f(su.zoom,y*sphere.width/sphere.height,y);
    pg.uniform2fv(su.angular,selected.angular);
    pg.drawArrays(pg.TRIANGLES,0,3);
  }
}

function drawMarkers(v,ratio) {
  markers.clearRect(0,0,overlay.width,overlay.height);
  markerHits = [];
  if (!ds) return;
  markers.save();
  markers.scale(ratio,ratio);
  const w = overlay.width/ratio, h = overlay.height/ratio;
  for (const p of ($('markers').checked && !isOverlay() ? ds.images : [])) {
    if (!p.xyz || hiddenScans.has(p.scan)) continue;
    const d = sub(p.xyz,v.eye), z = dot(v.f,d);
    if (z < v.near || z > v.far) continue;
    const x = w*(1+dot(v.r,d)/(z*v.tx))/2;
    const y = h*(1-dot(v.u,d)/(z*v.ty))/2;
    if (x<0 || y<0 || x>w || y>h) continue;
    markerHits.push({x,y,z,p});
  }
  markerHits.sort((a,b) => b.z-a.z);
  if (selected) markerHits.sort((a,b) => Number(a.p.id===selected.id)-Number(b.p.id===selected.id));
  for (const {x,y,p} of markerHits) {
    const chosen = selected && selected.id===p.id;
    markers.beginPath();
    markers.arc(x,y,chosen?7:3.4,0,Math.PI*2);
    markers.fillStyle = chosen?'#ffd17b':'#64dfc8';
    markers.strokeStyle = '#13232b';
    markers.lineWidth = 1;
    markers.fill();
    markers.stroke();
  }
  if (selectedPoint) {
    const d = sub(selectedPoint,v.eye), z = dot(v.f,d);
    if (z>v.near && z<v.far) {
      const x = w*(1+dot(v.r,d)/(z*v.tx))/2;
      const y = h*(1-dot(v.u,d)/(z*v.ty))/2;
      markers.beginPath();
      markers.arc(x,y,7,0,Math.PI*2);
      markers.strokeStyle='#0d1218';
      markers.lineWidth=4;
      markers.stroke();
      markers.strokeStyle='#ffd17b';
      markers.lineWidth=2;
      markers.stroke();
    }
  }
  const projectGuide = p => projectPoint(p,v,w,h);
  if (clipPoints?.length) {
    const p=projectGuide(clipPoints[0]);
    if (p) {
      markers.beginPath();
      markers.arc(...p,6,0,Math.PI*2);
      markers.lineWidth=2;
      markers.strokeStyle='#ffd17b';
      markers.stroke();
    }
  }
  for (const plane of (clippingActive() ? clips : [])) {
    const shift=scale([...plane.normal,0],plane.offset);
    const a=projectGuide(add(plane.a,shift)), b=projectGuide(add(plane.b,shift));
    if (a && b) {
      markers.beginPath();
      markers.moveTo(...a);
      markers.lineTo(...b);
      markers.setLineDash([5,4]);
      markers.lineWidth=2;
      markers.strokeStyle=plane===clip ? '#ffd17b' : '#64dfc8';
      markers.stroke();
    }
  }
  if (!isOverlay()) drawMeasurement(markers,v,w,h);
  markers.restore();
}

function projectPoint(point,view,width,height) {
  const d=sub(point,view.eye), z=dot(view.f,d);
  return z>view.near
    ? [width*(1+dot(view.r,d)/(z*view.tx))/2,height*(1-dot(view.u,d)/(z*view.ty))/2] : null;
}

function drawMeasurement(ctx,view,width,height) {
  if (!measurePoints.length) return;
  const [a,b]=measurePoints.map(p=>projectPoint(p,view,width,height));
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle='#f6bafa';
  ctx.fillStyle='#f6bafa';
  ctx.lineWidth=2;
  ctx.font='bold 12px "Segoe UI",sans-serif';
  if (a && b) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
    const x=(a[0]+b[0])/2+7, y=(a[1]+b[1])/2-7;
    const label=$('measureDistance').textContent;
    ctx.save();
    ctx.strokeStyle='#0d1218';
    ctx.lineWidth=4;
    ctx.strokeText(label,x,y);
    ctx.fillText(label,x,y);
    ctx.restore();
  }
  for (const [name,p] of [['A',a],['B',b]]) {
    if (!p) continue;
    ctx.beginPath();
    ctx.arc(...p,5,0,Math.PI*2);
    ctx.stroke();
    ctx.fillText(name,p[0]+8,p[1]+5);
  }
  ctx.restore();
}

function photoPointView() {
  if (!selected?.xyz || !selected?.quat) return null;
  const ty=Math.tan(pano.fov/2);
  return {...photoFrames().world,eye:selected.xyz,tx:ty*sphere.width/sphere.height,ty,near:.03,far:1000};
}

function drawPhotoMarkers() {
  photoMarkerHits=[];
  if ($('photo').hidden) return;
  const ratio=resize(photoMarkers);
  const ctx=photoMarkerContext;
  ctx.clearRect(0,0,photoMarkers.width,photoMarkers.height);
  if (!imageReady || !selected?.xyz || !selected?.quat || !$('markers').checked) return;
  resize(sphere);
  const width=photoMarkers.width/ratio, height=photoMarkers.height/ratio;
  if (!width || !height) return;
  const view=photoPointView();
  const {tx,ty}=view;
  const depthMap=$('photoOcclusion').checked && occlusion ? photoDepthMap(view,width,height) : false;
  if (depthMap===null) return;
  const candidates=[];
  for (const p of ds.images) {
    if (p.id===selected.id || !p.xyz || hiddenScans.has(p.scan)) continue;
    const delta=sub(p.xyz,selected.xyz), depth=dot(view.f,delta);
    if (depth<=.05) continue;
    const x=width*(1+dot(view.r,delta)/(tx*depth))/2;
    const y=height*(1-dot(view.u,delta)/(ty*depth))/2;
    if (x<0 || x>width || y<0 || y>height) continue;
    const hit={x,y,p,depth,distance:Math.hypot(...delta)};
    if (!depthMap || !photoMarkerOccluded(hit,depthMap,width,height)) candidates.push(hit);
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  const occupied=new Set();
  ctx.save();
  ctx.scale(ratio,ratio);
  ctx.lineWidth=1.5;
  for (const hit of candidates) {
    const cell=Math.floor(hit.x/15)+','+Math.floor(hit.y/15);
    if (occupied.has(cell)) continue;
    occupied.add(cell);
    photoMarkerHits.push(hit);
    ctx.beginPath();
    ctx.arc(hit.x,hit.y,5,0,Math.PI*2);
    ctx.fillStyle='#68ead8';
    ctx.strokeStyle='#111a24';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hit.x,hit.y,1.4,0,Math.PI*2);
    ctx.fillStyle='#162a2d';
    ctx.fill();
  }
  ctx.restore();
}

function markerAt(event,canvas,hits) {
  const rect=canvas.getBoundingClientRect();
  const x=event.clientX-rect.left, y=event.clientY-rect.top;
  let best=null, distance=10;
  for (const hit of hits) {
    const d=Math.hypot(hit.x-x,hit.y-y);
    if (d<distance) {
      best=hit.p;
      distance=d;
    }
  }
  return best;
}

function changed() {
  const focus = $('focus');
  focus.disabled = isOverlay() || !selected?.xyz || !selected?.quat;
  focus.textContent = tr(syncPhoto ? '撮影位置で表示中' : '撮影位置に移動');
  focus.setAttribute('aria-pressed', String(Boolean(syncPhoto)));
  $('photoHint').textContent = isOverlay() && !$('rotationSync').checked
    ? tr('ドラッグで点群を回転 · Shift＋ドラッグで写真を回転')
    : tr('ドラッグで見回す · ホイールで拡大');
  schedule();
  clearTimeout(tileTimer);
  tileTimer = setTimeout(selectTiles,130);
}

function isOverlay() {
  return Boolean(selected?.xyz && selected?.quat && $('photoMode').value === 'overlay');
}

function updatePhotoMode() {
  const canOverlay = Boolean(selected?.xyz && selected?.quat);
  $('photoMode').disabled = !canOverlay;
  const overlayMode = isOverlay();
  $('photo').classList.toggle('overlaid',overlayMode);
  $('scene').classList.toggle('with-overlay',overlayMode);
  $('opacityRow').hidden = !overlayMode;
  $('opacity').hidden = !overlayMode;
  sphere.style.opacity = overlayMode ? +$('opacity').value/100 : 1;
  if (overlayMode && !syncPhoto) setPhotoPosition(true);
  changed();
}

function setPhotoPosition(active) {
  if (active && !syncPhoto) Object.assign(cloudPano,{yaw:pano.yaw,pitch:pano.pitch});
  syncPhoto=active;
}

function fit() {
  if (!ds) return;
  wheelAnchor = null;
  const bounds = ds.bounds;
  const imagePositions = ds.images.filter(p => p.xyz).map(p => p.xyz);
  const fallback = imagePositions.length ? [0,1,2].map(i => imagePositions.map(p => p[i])) : null;
  const limits = bounds || (fallback && [fallback.map(a => Math.min(...a)),fallback.map(a => Math.max(...a))]);
  if (!limits) return;
  camera.target = scale(add(...limits),.5);
  const aspect = cloud.clientWidth / Math.max(1,cloud.clientHeight);
  const angle = Math.min(.45,Math.atan(Math.tan(.45)*Math.max(.1,aspect)));
  camera.distance = Math.max(2,Math.hypot(...sub(limits[1],limits[0]))*.53/Math.sin(angle));
  camera.yaw = .75;
  camera.pitch = -.62;
  syncPhoto = false;
  hasFit = true;
  if (isOverlay()) $('photoMode').value = 'split';
  updatePhotoMode();
}

function upload(data) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  if (gl.getError() === gl.OUT_OF_MEMORY) {
    gl.deleteBuffer(buffer);
    throw new Error(tr('GPU メモリが不足しています。表示点数を下げてください'));
  }
  return {buffer,count:data.byteLength/16};
}

async function request(route, json = false) {
  const response = await fetch(route,{cache:'no-store'});
  if (!response.ok) throw new Error('読み込みエラー ('+response.status+')');
  return json ? response.json() : response.arrayBuffer();
}

async function updatePreview() {
  if (!ds || previewBusy || fatal) return;
  previewBusy = true;
  const source = ds.key;
  try {
    for (const scan of ds.scans) {
      const parts = previews.get(scan.id) || [];
      const have = parts.reduce((sum,p) => sum+p.count,0);
      const need = Math.min(1000000, ds.preview[scan.id]-have);
      if (need <= 0) continue;
      const data = await request('points/'+source+'/p'+scan.id+'/'+have+'/'+need);
      if (ds.key!==source) return;
      if (data.byteLength) {
        parts.push(upload(data));
        previews.set(scan.id,parts);
        if (tiles) changed();
        else schedule();
      }
    }
  } finally {
    previewBusy = false;
  }
}

function pointLimit(datasetTotal, capacity, mode) {
  return Math.min(datasetTotal,capacity,mode==='max' ? datasetTotal : +mode);
}

function updateBudget(total) {
  const select = $('budget');
  const limit = pointLimit(total,gpuPoints,'max');
  const presets = pointPresets.filter(count => count<limit);
  if (total>1 && limit>1 && !presets.length) presets.push(Math.floor(limit/2));
  const max = new Option(currentLanguage==='en' ? 'Max '+compact.format(limit)+' points' : '最大 '+compact.format(limit)+'点','max');
  max.title = currentLanguage==='en' ? `Display limit ${format.format(limit)} points / total file points ${format.format(total)} points` : '表示上限 '+format.format(limit)+'点 / ファイル全体 '+format.format(total)+'点';
  select.replaceChildren(...presets.map(count => new Option(compact.format(count)+(currentLanguage==='en'?' points':'点'),count)),max);
  select.disabled = !total;
  select.value = presets.includes(+budgetPreference) ? budgetPreference : 'max';
  select.title = max.title;
}

function selectTiles() {
  if (!tiles || !ds || fatal) return;
  const {eye,f,r,u,tx,ty,far} = cloudView();
  const radius = ds.cell*Math.sqrt(3)/2;
  const list = [];
  for (const t of tiles) {
    if (hiddenScans.has(t.scan)) continue;
    const center = t.xyz.map(x => (x+.5)*ds.cell);
    if (clippingActive()) {
      const overlaps = plane => {
        const tileHalf=ds.cell/2*(Math.abs(plane.normal[0])+Math.abs(plane.normal[1]));
        return Math.abs(dot(plane.normal,center)-plane.center)<=tileHalf+plane.width/2;
      };
      const method=$('clipMode').value==='all' ? 'every' : 'some';
      if (!clips[method](overlaps)) continue;
    }
    const d = sub(center,eye), z = dot(d,f);
    if (z < -radius || z > far+radius || Math.abs(dot(d,r)) > z*tx + radius*Math.hypot(1,tx) || Math.abs(dot(d,u)) > z*ty + radius*Math.hypot(1,ty)) continue;
    const distance = Math.max(ds.cell*.75,Math.hypot(...d));
    list.push({t,distance,weight: 1/(distance*distance)});
  }
  list.sort((a,b) => a.distance-b.distance);
  let previewPoints = 0;
  for (const part of visiblePointBuffers(true)) previewPoints += part.count;
  const maxMode = $('budget').value === 'max';
  const budget = Math.max(0,pointLimit(ds.total,gpuPoints,$('budget').value)-previewPoints);
  const weight = list.reduce((sum,x) => sum+x.weight,0);
  desired = new Map();
  if (maxMode) {
    let remaining = budget;
    for (const {t} of list) {
      const limit = Math.min(t.count,remaining);
      for (let start = 0; start < limit; start += 1000000) {
        const count = Math.min(1000000,limit-start);
        const key = t.key+'@'+start;
        desired.set(key,{...t,key,count,route:'points/'+ds.key+'/'+t.key+'/'+start+'/'+count});
      }
      remaining -= limit;
      if (!remaining) break;
    }
  } else {
    for (const {t,weight:w} of list) {
      const quota = budget*w/weight;
      if (quota < 320) continue;
      const count = Math.min(t.count,1000000,2**Math.floor(Math.log2(quota)));
      desired.set(t.key,{...t,count,route:'sample/'+ds.key+'/'+t.key+'/'+count});
    }
  }
  // Retain a resident tile only if it still fits the current allocation.
  for (const [key,part] of loaded) {
    const want = desired.get(key);
    if (!want || part.count>want.count) {
      gl.deleteBuffer(part.buffer);
      loaded.delete(key);
    }
  }
  tileGeneration++;
  schedule();
  pumpTiles();
}

const pending = new Set();
function pumpTiles() {
  if (!ds || fatal) return;
  const source = ds.key;
  const generation = tileGeneration;
  for (const t of desired.values()) {
    if (active>=4) break;
    if (loaded.get(t.key)?.count===t.count || pending.has(t.key)) continue;
    pending.add(t.key);
    active++;
    request(t.route).then(data => {
      if (!ds || ds.key!==source || desired.get(t.key)?.count!==t.count) return;
      const next = {...upload(data),scan:t.scan,xyz:t.xyz};
      if (loaded.has(t.key)) gl.deleteBuffer(loaded.get(t.key).buffer);
      loaded.set(t.key,next);
      schedule();
    }).catch(error => {
      if (ds?.key===source && generation===tileGeneration) {
        desired.delete(t.key);
        $('status').textContent = error.message;
        schedule();
      }
    }).finally(() => {
      pending.delete(t.key);
      active--;
      pumpTiles();
    });
  }
}

function useDataset(next) {
  stopMovement();
  ds = next;
  const exportFormat=$("exportFormat");
  const allowed=ds.exportFormats || [];
  for(const option of exportFormat.options) option.disabled=!allowed.includes(option.value);
  if(!allowed.includes(exportFormat.value) && allowed.length) exportFormat.value=allowed[0];
  clearMeasurement();
  clips = [];
  clip = null;
  clipPoints = null;
  clipWidth = 1;
  $('clipWidth').value=clipWidth;
  $('clipEnabled').checked=true;
  $('clipMode').value='any';
  $('clipContext').checked=false;
  $('clipContextStrength').value=12;
  refreshClipSelect();
  updateClipStatus();
  restoreClips();
  $('budgetTotal').textContent = format.format(ds.total);
  $('hudScans').textContent = format.format(ds.scans.length);
  $('hudPhotos').textContent = format.format(ds.images.length);
  $('debugHud').hidden = false;
  setSelectedPoint(null);
  wheelAnchor = null;
  updateBudget(ds.total);
  tiles = null;
  desired.clear();
  selected = null;
  syncPhoto = false;
  imageReady = false;
  hasFit = false;
  $('photo').hidden = true;
  $('photoMode').value = 'split';
  updatePhotoMode();
  for (const parts of previews.values()) for (const p of parts) gl.deleteBuffer(p.buffer);
  for (const part of loaded.values()) gl.deleteBuffer(part.buffer);
  previews.clear();
  loaded.clear();
  hiddenScans.clear();
  $('file').textContent = ds.files?.length>1 ? ds.files.length+(currentLanguage==='en'?' point clouds · ':' 件の点群 · ')+ds.name : ds.name;
  $('file').title = ds.name;
  renderScanList();
  $('images').replaceChildren(...ds.images.map(p => new Option(String(p.id+1).padStart(3,'0')+'  '+p.name,p.id)));
  $('images').selectedIndex = -1;
  $('count').textContent = ds.images.length+(currentLanguage==='en'?' photos':' 枚');
  fit();
  schedule();
}

function renderScanList() {
  $('scans').replaceChildren();
  const files = ds.files || [{name:ds.name,scans:ds.scans.map(s => s.id)}];
  const multiple = files.length>1;
  const scanChecks = new Map();
  files.forEach((file,index) => {
    let fileCheck = null;
    if (multiple) {
      const row = document.createElement('div'), label = document.createElement('label');
      row.className = 'file-row';
      fileCheck = document.createElement('input');
      fileCheck.type = 'checkbox';
      fileCheck.checked = file.scans.some(id => !hiddenScans.has(id));
      fileCheck.onchange = () => {
        for (const id of file.scans) {
          if (fileCheck.checked) hiddenScans.delete(id); else hiddenScans.add(id);
          if (scanChecks.has(id)) scanChecks.get(id).checked = fileCheck.checked;
        }
        changed();
      };
      label.append(fileCheck,file.name);
      label.title = file.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'file-remove';
      remove.textContent = '×';
      remove.title = tr('この点群を閉じる');
      remove.setAttribute('aria-label',remove.title+' · '+file.name);
      remove.disabled = !desktop?.removeFile;
      remove.onclick = () => desktop?.removeFile(index);
      row.append(label,remove);
      $('scans').append(row);
    }
    // A file with one scan is fully controlled by its file checkbox.
    if (multiple && file.scans.length<2) {
      if (file.splats) $('scans').append(splatOrientation(file,true));
      return;
    }
    for (const id of file.scans) {
      const scan = ds.scans.find(s => s.id===id);
      if (!scan) continue;
      const label = document.createElement('label'), check = document.createElement('input');
      if (multiple) label.className = 'nested';
      check.type = 'checkbox';
      check.checked = !hiddenScans.has(scan.id);
      check.onchange = () => {
        if(check.checked) hiddenScans.delete(scan.id); else hiddenScans.add(scan.id);
        if (fileCheck) fileCheck.checked = file.scans.some(id => !hiddenScans.has(id));
        changed();
      };
      scanChecks.set(id,check);
      label.append(check,scan.name);
      $('scans').append(label);
    }
    if (file.splats) $('scans').append(splatOrientation(file,multiple));
  });
}

// Up axis of each 3DGS file by file name ('z', 'y' or '-y'), saved in the app settings.
const splatUp = new Map();
const splatUpOf = name => splatUp.get(name) || 'z';

function splatOrientation(file,nested) {
  const label = document.createElement('label'), select = document.createElement('select');
  label.className = 'splat-up'+(nested ? ' nested' : '');
  for (const [value,text] of [['z','Z'],['y','+Y'],['-y','−Y']]) select.append(new Option(text,value));
  select.value = splatUpOf(file.name);
  if (!splatUp.has(file.name) && desktop?.splatOrientation) {
    desktop.splatOrientation(file.name,value => {
      if (!['z','y','-y'].includes(value) || splatUp.has(file.name)) return;
      splatUp.set(file.name,value);
      select.value = value;
      changed();
    });
  }
  select.onchange = () => {
    splatUp.set(file.name,select.value);
    desktop?.setSplatOrientation?.(file.name,select.value);
    changed();
  };
  label.append(tr('3DGSの上方向')+' ',select);
  return label;
}

// The 3DGS renderer (splat.js) is loaded the first time a .ply/.splat file is open.
let splatScript = null;
function syncSplats() {
  if (window.TwinSplats) { TwinSplats.sync(ds); return; }
  if (!ds?.files?.some(f => f.splats) || splatScript) return;
  splatScript = document.createElement('script');
  splatScript.src = 'splat.js';
  splatScript.onload = () => TwinSplats.sync(ds);
  splatScript.onerror = () => { splatScript = null; };
  document.head.append(splatScript);
}

let polling = false;
async function poll() {
  if (polling || fatal) return;
  polling = true;
  try {
    const info = await request('info',true);
    if (!info.dataset) {
      $('status').textContent = info.error || tr('E57 / LAS / 3DGS をウィンドウにドロップできます');
      return;
    }
    gpuPoints = info.gpuPoints || gpuPoints;
    if (ds?.key!==info.dataset.key) useDataset(info.dataset);
    ds = info.dataset;
    syncSplats();
    if (ds.bounds && ds.origin && elevationKey!==ds.key) {
      elevationKey = ds.key;
      autoElevationRange();
    }
    $('measureCoordinate').disabled=!ds.origin || !picker || measuring;
    if (!hasFit) fit();
    const pct = ds.total ? 100*ds.processed/ds.total : 100;
    $('progress').firstElementChild.style.width = pct+'%';
    const splatCount = ds.files.reduce((sum,f) => sum+(f.splats||0),0);
    const converting = ds.files.find(f => f.splats && !f.ready && !f.error);
    const splatText = splatCount ? format.format(splatCount)+(currentLanguage==='en'?' splats · ':' スプラット · ') : '';
    $('status').textContent = info.error || ds.error || (converting
      ? (currentLanguage==='en'?'Converting 3DGS  ':'3DGSを変換中  ')+(100*converting.processed/converting.splats).toFixed(1)+'%  ·  '+converting.name
      : ds.ready
      ? (ds.total || !splatCount ? format.format(ds.total)+(currentLanguage==='en'?' points · ':' 点 · ') : '')+splatText+(currentLanguage==='en'?'using cache':'キャッシュを使用中')
      : (currentLanguage==='en'?'Building display cache  ':'表示用キャッシュを作成中  ')+pct.toFixed(1)+'%  ·  '+format.format(ds.processed)+' / '+format.format(ds.total)+(currentLanguage==='en'?' points':' 点'));
    await updatePreview();
    if (ds.ready && !tiles) {
      tiles = await request('tiles/'+ds.key,true);
      selectTiles();
    }
  } catch (error) {
    $('status').textContent = error.message;
  } finally {
    polling = false;
  }
}

let photoRequest = 0;
function showPhoto(index) {
  const p = ds?.images[index];
  if (!p || fatal) return;
  const requestId = ++photoRequest;
  const entering = !selected;
  if (entering) {
    const front = p.quat && panoramaLevel ? rotate(p.quat,[1,0,0]) : [1,0,0];
    pano.yaw=Math.atan2(front[1],front[0]);
    pano.pitch=0;
    pano.fov=1.25;
    Object.assign(cloudPano,{yaw:pano.yaw,pitch:pano.pitch});
  }
  selected = p;
  if (!p.xyz || !p.quat) syncPhoto = false;
  else if (entering && $('rotationSync').checked) setPhotoPosition(true);
  imageReady = false;
  sphere.style.visibility = 'hidden';
  $('images').value = index;
  $('photo').hidden = false;
  $('photoTitle').textContent = (currentLanguage==='en'?'Loading · ':'読込中 · ')+(index+1)+' / '+ds.images.length;
  $('prev').disabled = index===0;
  $('next').disabled = index===ds.images.length-1;
  pg.clearColor(0,0,0,0);
  pg.clear(pg.COLOR_BUFFER_BIT);
  const im = new Image();
  im.onload = () => {
    if (requestId!==photoRequest || selected!==p) return;
    pg.bindTexture(pg.TEXTURE_2D,texture);
    pg.texImage2D(pg.TEXTURE_2D,0,pg.RGB,pg.RGB,pg.UNSIGNED_BYTE,im);
    pg.texParameteri(pg.TEXTURE_2D,pg.TEXTURE_MIN_FILTER,pg.LINEAR);
    pg.texParameteri(pg.TEXTURE_2D,pg.TEXTURE_MAG_FILTER,pg.LINEAR);
    pg.texParameteri(pg.TEXTURE_2D,pg.TEXTURE_WRAP_S,p.angular[0]>=6.28?pg.REPEAT:pg.CLAMP_TO_EDGE);
    pg.texParameteri(pg.TEXTURE_2D,pg.TEXTURE_WRAP_T,pg.CLAMP_TO_EDGE);
    imageReady = true;
    sphere.style.visibility = '';
    $('photoTitle').textContent = (currentLanguage==='en'?'Panorama · ':'パノラマ · ')+(index+1)+' / '+ds.images.length;
    changed();
  };
  im.onerror = () => {
    if (requestId===photoRequest && selected===p) $('photoTitle').textContent = tr('パノラマを読み込めませんでした');
  };
  im.src = 'image/'+ds.key+'/'+index;
  updatePhotoMode();
}

function pointer(canvas,onMove,onClick,onWheel) {
  let drag, moved;
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => {
    drag = {x:e.clientX,y:e.clientY,button:e.button};
    moved = 0;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => {
    if (!drag) return;
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
    moved += Math.abs(dx)+Math.abs(dy);
    if (moved>3) onMove(dx,dy,drag.button,e.shiftKey);
    drag.x=e.clientX; drag.y=e.clientY;
  };
  canvas.onpointerup = e => {
    if (drag && moved<=3 && drag.button===0 && onClick) onClick(e);
    drag=null;
  };
  canvas.onpointercancel = () => {drag=null;};
  canvas.addEventListener('wheel',e => {
    e.preventDefault();
    const unit = e.deltaMode===1 ? 16 : e.deltaMode===2 ? canvas.clientHeight : 1;
    onWheel(clamp(e.deltaY*unit,-250,250),e);
  },{passive:false});
}

function zoomCloud(dy,event) {
  const cursor = cursorPosition(event);
  if (!cursor) return;
  const view = cloudView();
  const {f,r,u,tx,ty,eye} = view;
  const now = performance.now();
  if (!wheelAnchor || now-wheelAnchor.time>450 ||
      Math.hypot(event.clientX-wheelAnchor.x,event.clientY-wheelAnchor.y)>3) {
    wheelAnchor = {x:event.clientX,y:event.clientY,point:pickPoint(cursor,view)};
  }
  wheelAnchor.time = now;
  let lateral = add(scale(r,cursor[0]*tx),scale(u,cursor[1]*ty));
  if (wheelAnchor.point) {
    const offset = sub(wheelAnchor.point,eye), depth = dot(offset,f);
    if (depth>.05) {
      camera.target = add(eye,scale(f,depth));
      camera.distance = depth;
      lateral = sub(scale(offset,1/depth),f);
    }
  }
  const requested = Math.min(1e7,camera.distance*Math.exp(dy*.0015));
  const distance = Math.max(.05,requested);
  const travel = camera.distance-requested;
  camera.target = add(camera.target,add(scale(lateral,travel),scale(f,distance-requested)));
  camera.distance = distance;
}

function zoomPhoto(dy) {
  pano.fov=clamp(pano.fov*Math.exp(dy*.0015),Math.PI/60,2.2);
  changed();
}

function setSelectedPoint(point) {
  selectedPoint = point;
  $('focusPoint').disabled = !point;
  schedule();
}

const measureFormat = new Intl.NumberFormat('ja-JP',{
  minimumFractionDigits:3,maximumFractionDigits:3
});

function updateMeasurement(message) {
  const coordinates=measurementMode==='coordinate';
  const coordinateReady=coordinates && measurePoints.length===1;
  const distanceReady=measurePoints.length===2;
  $('measureStart').disabled=!ds || !picker || measuring;
  $('measureCoordinate').disabled=!ds?.origin || !picker || measuring;
  $('measureClear').disabled=!measuring && !measurePoints.length;
  $('scene').classList.toggle('measuring',measuring);
  $('photo').classList.toggle('measuring',measuring);
  $('measureStatus').hidden=!measuring;
  const target=coordinates ? '点' : measurePoints.length ? 'B点' : 'A点';
  $('measureStatus').textContent=message ? tr(message) : (currentLanguage==='en' ? `Select ${coordinates?'a point':measurePoints.length?'point B':'point A'} in the point cloud or photo` : `点群か写真で${target}を指定`);
  $('measureResult').hidden=!distanceReady;
  $('coordinateResult').hidden=!coordinateReady;
  if (coordinateReady) {
    const world=add(measurePoints[0],ds.origin);
    ['X','Y','Z'].forEach((axis,index)=>{
      $('coordinate'+axis).textContent=measureFormat.format(world[index])+' m';
    });
  }
  if (distanceReady) {
    const [dx,dy,dz]=sub(measurePoints[1],measurePoints[0]);
    $('measureDistance').textContent=measureFormat.format(Math.hypot(dx,dy,dz))+' m';
    $('measureHorizontal').textContent=measureFormat.format(Math.hypot(dx,dy))+' m';
    $('measureHeight').textContent=measureFormat.format(dz)+' m';
  }
  schedule();
}

function clearMeasurement() {
  measurePoints=[];
  measuring=false;
  measurementMode=null;
  updateMeasurement();
}

function addMeasurementPoint(event,fromPhoto=false) {
  const canvas=fromPhoto ? sphere : cloud;
  if (fromPhoto && !imageReady) {
    updateMeasurement(tr('写真を読み込んでいます'));
    return;
  }
  resize(canvas);
  const view=fromPhoto ? photoPointView() : cloudView();
  if (!view) {
    updateMeasurement(tr('撮影位置と向きがない写真では計測できません'));
    return;
  }
  const point=pickPoint(cursorPosition(event,canvas),view,canvas);
  if (!point) {
    updateMeasurement(tr('点群を拾えませんでした。近くの位置をクリックしてください'));
    return;
  }
  measurePoints.push(point);
  measuring=measurementMode==='distance' && measurePoints.length<2;
  updateMeasurement();
}

function updateClipStatus(message) {
  $('clipCreate').disabled = !ds || !picker || clips.length>=maxClips;
  $('clipBack').disabled = $('clipNext').disabled = !clip || Boolean(clipPoints);
  $('clipClear').disabled = !clip && !clipPoints;
  $('clipClear').textContent=tr(clipPoints ? '取消' : '削除');
  $('clipEnabled').disabled = !clips.length;
  $('clipSelect').disabled = !clips.length || Boolean(clipPoints);
  $('clipMode').disabled = clips.length<2;
  $('clipContext').disabled = !clip;
  $('clipContextStrength').disabled = !clip || !$('clipContext').checked;
  updateExportControls();
  $('clipCreate').textContent = tr(clipPoints ? '指定中…' : '2点で追加');
  $('scene').classList.toggle('picking-clip',Boolean(clipPoints));
  $('clipStatus').textContent = message || (clipPoints
    ? (currentLanguage==='en' ? (clipPoints.length ? 'Select point 2 in the point cloud' : 'Select point 1 in the point cloud') : (clipPoints.length ? '点群上で2点目を指定' : '点群上で1点目を指定'))
    : clip ? (currentLanguage==='en' ? 'Offset from baseline '+format.format(clip.offset)+' m · Shift + arrows for 5 steps' : '基準から '+format.format(clip.offset)+' m · Shift＋矢印で5ステップ') : '');
}

function updateExportControls() {
  const enabled=Boolean(desktop && ds?.canExportE57 && clippingActive() && !exportBusy);
  $('exportE57').disabled=$('exportMode').disabled=$('exportFormat').disabled=!enabled;
  $('exportCancel').hidden=!exportBusy;
}

function refreshClipSelect() {
  const field=$('clipSelect');
  field.replaceChildren(...(clips.length
    ? clips.map((_,index)=>new Option((currentLanguage==='en'?'Section ':'断面 ')+(index+1),index))
    : [new Option('—','')]));
  if (clip) field.value=clips.indexOf(clip);
}

function saveClips() {
  clipRevision++;
  if (!desktop || !ds) return;
  desktop.saveClip(ds.key,JSON.stringify({
    clips,active:clips.indexOf(clip),enabled:$('clipEnabled').checked,
    mode:$('clipMode').value,context:$('clipContext').checked,
    contextStrength:+$('clipContextStrength').value
  }));
}

function restoreClips() {
  if (!desktop || !ds) return;
  const key=ds.key, revision=++clipRevision;
  desktop.loadClip(key,value => {
    if (!value || ds?.key!==key || clipRevision!==revision || clipPoints) return;
    try {
      const state=JSON.parse(value);
      const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
      clips=state.clips.filter(p=>p && vector(p.a,3) && vector(p.b,3) && vector(p.normal,2) &&
        Number.isFinite(p.base) && Number.isFinite(p.offset) && Number.isFinite(p.width) && p.width>=.01)
        .slice(0,maxClips).map(p=>({...p,center:p.base+p.offset}));
      clip=clips[state.active] || clips[0] || null;
      clipWidth=clip?.width || 1;
      $('clipWidth').value=clipWidth;
      $('clipEnabled').checked=state.enabled!==false;
      $('clipMode').value=state.mode==='all'?'all':'any';
      $('clipContext').checked=state.context===true;
      $('clipContextStrength').value=state.contextStrength ?? 12;
      refreshClipSelect();
      updateClipStatus();
      changed();
    } catch (error) {
      console.warn('Stored clipping state could not be read',error);
    }
  });
}

function addClipPoint(event) {
  const view=cloudView();
  const point=pickPoint(cursorPosition(event),view);
  if (!point) {
    updateClipStatus(tr('点を拾えませんでした。点群上をクリックしてください'));
    return;
  }
  if (!clipPoints.length) {
    clipPoints.push(point);
  } else {
    const [a]=clipPoints;
    const dx=point[0]-a[0], dy=point[1]-a[1];
    if (Math.hypot(dx,dy)<.01) {
      updateClipStatus(tr('1点目とXY位置が離れた点を指定してください'));
      return;
    }
    let normal=norm([dy,-dx]);
    const right=dot(normal,view.r);
    if (right<-.00001 || (Math.abs(right)<.00001 && dot(normal,view.f)<0)) normal=scale(normal,-1);
    const z=(a[2]+point[2])/2;
    clip={normal,base:dot(normal,a),center:dot(normal,a),offset:0,width:clipWidth,
      a:[a[0],a[1],z],b:[point[0],point[1],z]};
    clips.push(clip);
    clipPoints=null;
    $('clipEnabled').checked=true;
    wheelAnchor=null;
    refreshClipSelect();
    saveClips();
  }
  updateClipStatus();
  changed();
}

function stepClip(direction) {
  if (!clip || clipPoints) return;
  clip.offset += direction*clip.width;
  clip.center = clip.base+clip.offset;
  wheelAnchor=null;
  updateClipStatus();
  saveClips();
  changed();
}

function clearClip() {
  if (!clipPoints && clip) {
    const index=clips.indexOf(clip);
    clips.splice(index,1);
    clip=clips[Math.min(index,clips.length-1)] || null;
    clipWidth=clip?.width || 1;
    $('clipWidth').value=clipWidth;
    refreshClipSelect();
    saveClips();
  }
  clipPoints=null;
  wheelAnchor=null;
  updateClipStatus();
  changed();
}

function focusPoint() {
  if (!selectedPoint) return;
  const distance = Math.hypot(...sub(selectedPoint,cloudView().eye));
  wheelAnchor = null;
  camera.target = selectedPoint.slice();
  camera.distance = clamp(distance*.25,.3,8);
  syncPhoto = false;
  if (isOverlay()) $('photoMode').value = 'split';
  updatePhotoMode();
}

pointer(cloud,(dx,dy,button,shift) => {
  wheelAnchor = null;
  if (syncPhoto && (isOverlay() || (button===0 && !shift))) {
    if (button===0) {
      const angles = $('rotationSync').checked || shift ? pano : cloudPano;
      turnView(angles,dx,dy);
    }
    return;
  }
  if (syncPhoto && selected?.xyz) camera.target=selected.xyz.slice();
  syncPhoto=false;
  if (button===2) {
    const {r,u} = frame(camera.yaw,camera.pitch);
    const step = camera.distance/Math.max(100,cloud.clientHeight);
    camera.target=add(camera.target,scale(add(scale(r,-dx),scale(u,dy)),step));
  } else {
    camera.yaw -= dx*.006;
    camera.pitch=clamp(camera.pitch-dy*.006,-1.55,1.55);
  }
  changed();
},e => {
  if (clipPoints) { addClipPoint(e); return; }
  if (measuring) { addMeasurementPoint(e,isOverlay()); return; }
  const hit=isOverlay() ? markerAt(e,photoMarkers,photoMarkerHits) : markerAt(e,cloud,markerHits);
  if (hit) showPhoto(hit.id);
  else setSelectedPoint(pickPoint(cursorPosition(e),cloudView()));
},(dy,event) => {
  if (syncPhoto) zoomPhoto(dy);
  else {
    zoomCloud(dy,event);
    changed();
  }
});

function turnView(angles,dx,dy) {
  angles.yaw-=dx*.005;
  angles.pitch=clamp(angles.pitch-dy*.005,-1.56,1.56);
  changed();
}

pointer(sphere,(dx,dy) => turnView(pano,dx,dy),event => {
  if (measuring) { addMeasurementPoint(event,true); return; }
  const hit=markerAt(event,photoMarkers,photoMarkerHits);
  if (hit) showPhoto(hit.id);
},zoomPhoto);

$('fit').onclick=fit;
$('focusPoint').onclick=focusPoint;
function startMeasurement(mode) {
  if (clipPoints) clearClip();
  measurePoints=[];
  measurementMode=mode;
  measuring=true;
  updateMeasurement();
}
$('measureStart').onclick=() => startMeasurement('distance');
$('measureCoordinate').onclick=() => startMeasurement('coordinate');
$('measureClear').onclick=clearMeasurement;
$('clipCreate').disabled=true;
$('clipCreate').onclick=() => {
  if (clips.length>=maxClips || clipPoints) return;
  if (measuring) clearMeasurement();
  clipPoints=[];
  wheelAnchor=null;
  updateClipStatus();
  changed();
};
$('clipClear').onclick=clearClip;
$('clipBack').onclick=e => stepClip(e.shiftKey ? -5 : -1);
$('clipNext').onclick=e => stepClip(e.shiftKey ? 5 : 1);
$('clipContext').onchange=() => { updateClipStatus(); saveClips(); schedule(); };
$('clipContextStrength').oninput=schedule;
$('clipContextStrength').onchange=saveClips;
for (const id of ['clipEnabled','clipMode']) $(id).onchange=() => {
  wheelAnchor=null;
  updateClipStatus();
  saveClips();
  changed();
};
$('exportE57').onclick=() => {
  if (!desktop || !ds?.canExportE57 || !clippingActive() || exportBusy) return;
  const payload={mode:$('clipMode').value,keep:$('exportMode').value==='keep',
    planes:clips.map(p=>[...p.normal,p.center,p.width/2])};
  desktop.exportSelection(ds.key,JSON.stringify(payload),$('exportFormat').value);
};
$('exportCancel').onclick=() => desktop?.cancelExport();
$('clipSelect').onchange=() => {
  clip=clips[+$('clipSelect').value];
  clipWidth=clip.width;
  $('clipWidth').value=clipWidth;
  updateClipStatus();
  saveClips();
  schedule();
};
$('clipWidth').onchange=() => {
  const field=$('clipWidth'), value=field.valueAsNumber;
  if (Number.isFinite(value) && value>=.01) clipWidth=value;
  field.value=clipWidth;
  if (clip && !clipPoints) {
    clip.width=clipWidth;
    saveClips();
  }
  wheelAnchor=null;
  changed();
};
let focusPrefix = 0;
const moveCodes = new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE']);
const moveKeys = new Set();
let moveFrame=0, moveLast=null, fastMove=false;

function stopMovement() {
  moveKeys.clear();
  if (moveFrame) cancelAnimationFrame(moveFrame);
  moveFrame=0;
  moveLast=null;
  fastMove=false;
}

function leavePhotoPosition(view) {
  camera.yaw=Math.atan2(view.f[1],view.f[0]);
  camera.pitch=Math.asin(clamp(view.f[2],-.9999,.9999));
  camera.distance=3;
  camera.target=add(view.eye,scale(frame(camera.yaw,camera.pitch).f,camera.distance));
  syncPhoto=false;
  if (isOverlay()) $('photoMode').value='split';
  updatePhotoMode();
}

function moveCamera(now) {
  moveFrame=0;
  if (!moveKeys.size || !ds) { moveLast=null; return; }
  const elapsed=moveLast===null ? 1/60 : clamp((now-moveLast)/1000,0,.05);
  moveLast=now;
  const axis=(a,b)=>Number(moveKeys.has(a))-Number(moveKeys.has(b));
  const view=cloudView();
  const vector=add(add(scale(view.f,axis('KeyW','KeyS')),scale(view.r,axis('KeyD','KeyA'))),
    [0,0,axis('KeyE','KeyQ')]);
  if (Math.hypot(...vector)>1e-6) {
    if (syncPhoto) leavePhotoPosition(view);
    const speed=clamp(camera.distance*.35,.3,25)*(fastMove?3:1);
    camera.target=add(camera.target,scale(norm(vector),speed*elapsed));
    wheelAnchor=null;
    changed();
  }
  moveFrame=requestAnimationFrame(moveCamera);
}

document.addEventListener('keydown',event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing ||
      event.target.matches?.('input:not([type=checkbox]):not([type=range]), textarea, [contenteditable]')) return;
  if (clip && (event.key==='ArrowLeft' || event.key==='ArrowRight')) {
    if (event.target.matches?.('input[type=range], select')) return;
    event.preventDefault();
    stepClip((event.key==='ArrowRight' ? 1 : -1)*(event.shiftKey ? 5 : 1));
    return;
  }
  if (clipPoints && event.key==='Escape') { clearClip(); return; }
  if (measuring && event.key==='Escape') { clearMeasurement(); return; }
  fastMove=event.shiftKey;
  if (event.repeat) return;
  const key = event.key.toLowerCase(), now = performance.now();
  if (key==='s' && focusPrefix && now-focusPrefix<2000 && selectedPoint) {
    event.preventDefault();
    focusPrefix=0;
    focusPoint();
    return;
  }
  focusPrefix = key==='z' ? now : 0;
  if (ds && moveCodes.has(event.code)) {
    event.preventDefault();
    moveKeys.add(event.code);
    if (!moveFrame) moveFrame=requestAnimationFrame(moveCamera);
  }
});
document.addEventListener('keyup',event => {
  moveKeys.delete(event.code);
  fastMove=event.shiftKey;
  if (!moveKeys.size) stopMovement();
});
window.addEventListener('blur',stopMovement);
$('size').oninput=schedule;
for (const effect of ['edl','shade','xray']) {
  const strength = $(effect+'Strength');
  $(effect).onchange = () => {
    strength.disabled = !$(effect).checked;
    schedule();
  };
  strength.oninput=schedule;
}
$('xray').disabled=!xrayPass;
let elevationKey = null;
function autoElevationRange() {
  if (!ds?.bounds || !ds.origin) return;
  const z0 = ds.origin[2];
  $('elevMin').value = (ds.bounds[0][2]+z0).toFixed(2);
  $('elevMax').value = (ds.bounds[1][2]+z0).toFixed(2);
  updateColorLegend();
  schedule();
}
function updateColorLegend() {
  const mode = +$('colors').value;
  $('intensityRange').hidden = mode!==2;
  $('elevationRange').hidden = mode!==3;
  const legend = $('colorLegend');
  legend.hidden = mode<2;
  if (mode<2) return;
  const turbo = ['#30123b','#4669db','#26bce1','#3ff393','#a8fc3c','#f2c93a','#f36a1b','#ba2208','#7a0403'];
  const hypso = ['#2b54ba','#33add6','#54bd5e','#f2e652','#ed8f33','#b33826'];
  let stops, low, high;
  if (mode===2) {
    stops = turbo.map((c,i) => c+' '+(100*i/(turbo.length-1)).toFixed(1)+'%');
    low = Math.min(+$('intensityMin').value,+$('intensityMax').value)+'%';
    high = Math.max(+$('intensityMin').value,+$('intensityMax').value)+'%';
  } else {
    const bands = Math.max(0,Math.round(+$('elevBands').value));
    const color = t => {
      const x = Math.min(.99999,Math.max(0,t))*5, i = Math.floor(x), f = x-i;
      const a = hypso[i].match(/\w\w/g).map(h => parseInt(h,16)), b = hypso[Math.min(5,i+1)].match(/\w\w/g).map(h => parseInt(h,16));
      return 'rgb('+a.map((v,k) => Math.round(v+(b[k]-v)*f)).join(',')+')';
    };
    stops = bands>=1
      ? Array.from({length:bands},(_,i) => { const c=color((i+.5)/bands); return c+' '+(100*i/bands).toFixed(2)+'% '+(100*(i+1)/bands).toFixed(2)+'%'; })
      : hypso.map((c,i) => c+' '+(100*i/(hypso.length-1)).toFixed(1)+'%');
    const lo = Math.min(+$('elevMin').value,+$('elevMax').value), hi = Math.max(+$('elevMin').value,+$('elevMax').value);
    low = lo.toFixed(2)+' m';
    high = hi.toFixed(2)+' m';
    if (bands>=1) $('elevStep').textContent = (currentLanguage==='en'?'1 band ':'1段 ')+((hi-lo)/bands).toFixed(2)+' m';
    else $('elevStep').textContent = '';
  }
  legend.querySelector('.bar').style.background = 'linear-gradient(to right,'+stops.join(',')+')';
  legend.querySelector('.low').textContent = low;
  legend.querySelector('.high').textContent = high;
}
$('colors').onchange=() => { updateColorLegend(); schedule(); };
for (const id of ['intensityMin','intensityMax','elevMin','elevMax','elevBands'])
  $(id).oninput=() => { updateColorLegend(); schedule(); };
$('elevAuto').onclick=autoElevationRange;
updateColorLegend();
const toneControls = ['brightness','contrast','saturation'];
for (const id of toneControls) $(id).oninput=schedule;
$('resetTone').onclick=() => {
  for (const id of toneControls) $(id).value=0;
  schedule();
};
function showSettings(color) {
  for (const [tab,panel,active] of [['displayTab','displayPanel',!color],['colorTab','colorPanel',color]]) {
    $(tab).setAttribute('aria-selected',String(active));
    $(tab).tabIndex=active ? 0 : -1;
    $(panel).hidden=!active;
  }
}
for (const [id,color] of [['displayTab',false],['colorTab',true]]) {
  $(id).onclick=() => showSettings(color);
  $(id).onkeydown=event => {
    if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    showSettings(!color);
    $(color ? 'displayTab' : 'colorTab').focus();
  };
}
function syncLocalizedDynamic(){
  if(ds){ updateBudget(ds.total); $('count').textContent=ds.images.length+(currentLanguage==='en'?' photos':' 枚'); updateClipStatus(); updateMeasurement(); }
  changed();
}
$('languageSelect').addEventListener('change',e=>{ const lang=e.target.value; applyLanguage(lang); try{localStorage.setItem('e57-viewer-language',lang);}catch(_){} if(desktop?.setLanguage) desktop.setLanguage(lang); });
$('markers').onchange=schedule;
$('photoOcclusion').onchange=schedule;
$('budget').onchange=() => {
  budgetPreference=$('budget').value;
  changed();
};
$('images').onchange=e => showPhoto(+e.target.value);
$('prev').onclick=() => showPhoto(selected.id-1);
$('next').onclick=() => showPhoto(selected.id+1);
$('focus').onclick=() => {setPhotoPosition(!syncPhoto); changed();};
$('photoMode').onchange=updatePhotoMode;
$('rotationSync').onchange=() => {
  if (!$('rotationSync').checked) Object.assign(cloudPano,{yaw:pano.yaw,pitch:pano.pitch});
  else if (selected?.xyz && selected?.quat) setPhotoPosition(true);
  changed();
};
$('opacity').oninput=() => {
  $('opacityValue').value=$('opacity').value+'%';
  sphere.style.opacity=+$('opacity').value/100;
};
function setPanoramaLevel(value) {
  if (panoramaLevel===value) return;
  panoramaLevel=value;
  if (selected?.quat) {
    const q = selected.quat;
    const transform = panoramaLevel ? q : [q[0],-q[1],-q[2],-q[3]];
    for (const angles of [pano,cloudPano]) {
      const v = rotate(transform,frame(angles.yaw,angles.pitch).f);
      angles.yaw=Math.atan2(v[1],v[0]);
      angles.pitch=Math.asin(clamp(v[2],-.9999,.9999));
    }
  }
  changed();
}
$('close').onclick=() => {
  selected=null;
  syncPhoto=false;
  imageReady=false;
  $('images').selectedIndex=-1;
  $('photo').hidden=true;
  updatePhotoMode();
};
$('open').disabled=true;
if (typeof QWebChannel !== 'undefined' && typeof qt !== 'undefined') {
  new QWebChannel(qt.webChannelTransport,channel => {
    desktop=channel.objects.desktop;
    const savedLanguage=desktop.language || (()=>{try{return localStorage.getItem('e57-viewer-language')||'ja';}catch(_){return 'ja';}})();
    applyLanguage(savedLanguage);
    $('open').disabled=false;
    $('open').onclick=() => desktop.choose();
    $('addCloud').disabled=false;
    $('addCloud').onclick=() => desktop.chooseAdd();
    if (ds) renderScanList();
    $('clearCache').disabled=false;
    $('clearCache').onclick=() => {$('settingsMenu').open=false; desktop.clearCache();};
    setPanoramaLevel(desktop.level);
    desktop.levelChanged.connect(setPanoramaLevel);
    desktop.exportStatus.connect((text,busy) => {
      exportBusy=busy;
      $('exportStatus').hidden=false;
      $('exportStatus').textContent=text;
      updateExportControls();
    });
    updateExportControls();
    restoreClips();
  });
}
window.addEventListener('resize',changed);
// Close the settings menu when clicking elsewhere or pressing Escape.
document.addEventListener('pointerdown',e => {if ($('settingsMenu').open && !$('settingsMenu').contains(e.target)) $('settingsMenu').open=false;});
$('settingsMenu').addEventListener('keydown',e => {if (e.key==='Escape') {$('settingsMenu').open=false; $('settingsMenu').querySelector('summary').focus(); e.stopPropagation();}});
cloud.addEventListener('webglcontextlost',e => {e.preventDefault(); fatal=currentLanguage==='en'?'The GPU rendering context was lost. Restart the viewer.':'GPU の描画コンテキストが失われました。ビューアーを開き直してください'; $('status').textContent=fatal;});
try{applyLanguage(localStorage.getItem('e57-viewer-language')||'ja');}catch(_){applyLanguage('ja');}
schedule();
poll();
setInterval(poll,1400);
