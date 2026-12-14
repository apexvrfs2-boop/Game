import * as THREE from 'three';
import { VRButton } from './lib/VRButton.js';

/* =====================================================================
   THE HOLLOW: HUNTER   -   you are the monster.
   3 maps: Backrooms / Hospital / Science Lab.  Gorilla-Tag style arm locomotion.
   ===================================================================== */

/* ============================== CONFIG ============================== */
const TILE = 2.5, PROP_H = 1.0;
const NHUM = 6, KILLS_NEEDED = 4, ESC_LIMIT = 3, NST = 3, STATION_TIME = 8;
const SENSE_TIME = 4, SENSE_CD = 14;
const HAND_R = 0.11, MAX_SPEED = 9, GRAV = 9.8;
const D4 = [[1,0],[-1,0],[0,1],[0,-1]];
const SHIRTS = [0xc0392b,0x2e86c1,0x27ae60,0xf39c12,0x8e44ad,0x16a085];

/* ============================== UTIL ============================== */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const tileOf=v=>Math.floor(v/TILE);
const centerOf=i=>(i+0.5)*TILE;
function angDiff(a,b){let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d}

/* ============================== RENDERER / SCENE ============================== */
const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
try{ renderer.xr.setFoveation(1); }catch(e){}
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0x000000, 0.06);

const rig = new THREE.Group(); scene.add(rig);
const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, 0.05, 90);
camera.position.set(0,1.4,0); rig.add(camera);

const ambient = new THREE.AmbientLight(0xffffff, 0.8); scene.add(ambient);
const eyeLight = new THREE.PointLight(0xffffff, 20, 16, 2); camera.add(eyeLight);   // monster night-vision

addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});

const worldGroup = new THREE.Group(); scene.add(worldGroup);

/* ============================== TEXTURES ============================== */
function canvasTex(size, draw, rx=1, ry=1){
  const c=document.createElement('canvas'); c.width=c.height=size;
  draw(c.getContext('2d'),size);
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx,ry);
  t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t;
}
function speckle(g,s,n,a,light){const v=light?255:0;for(let i=0;i<n;i++){g.fillStyle=`rgba(${v},${v},${v},${Math.random()*a})`;g.fillRect(Math.random()*s,Math.random()*s,1+Math.random()*2,1+Math.random()*2);}}
function drips(g,s,n,rgb,a){for(let i=0;i<n;i++){const x=Math.random()*s;const gr=g.createLinearGradient(x,0,x,s*(.25+Math.random()*.7));gr.addColorStop(0,`rgba(${rgb},${a})`);gr.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=gr;g.fillRect(x,0,4+Math.random()*9,s);}}

const haloTex = canvasTex(64,(g,s)=>{const gr=g.createRadialGradient(s/2,s/2,1,s/2,s/2,s/2);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.3,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,s,s);});
const stainTex = canvasTex(128,(g,s)=>{const gr=g.createRadialGradient(s/2,s/2,2,s/2,s/2,s/2);gr.addColorStop(0,'rgba(255,255,255,.9)');gr.addColorStop(.6,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,s,s);});

/* ---- per-map textures ---- */
function makeTextures(key, GW, GH){
  const T={};
  if(key==='backrooms'){
    T.wall=canvasTex(256,(g,s)=>{g.fillStyle='#c6b157';g.fillRect(0,0,s,s);
      for(let x=0;x<s;x+=16){g.fillStyle='rgba(120,98,30,.2)';g.fillRect(x,0,3,s);}
      speckle(g,s,2500,.2,false);speckle(g,s,1500,.15,true);drips(g,s,6,'90,70,15',.35);
      g.fillStyle='rgba(80,60,15,.4)';g.fillRect(0,s*.9,s,s*.1);g.fillStyle='rgba(70,50,10,.5)';g.fillRect(0,s*.52,s,3);});
    T.floor=canvasTex(256,(g,s)=>{g.fillStyle='#6d6034';g.fillRect(0,0,s,s);speckle(g,s,9000,.35,false);speckle(g,s,4000,.18,true);},GW,GH);
    T.ceil=canvasTex(256,(g,s)=>{g.fillStyle='#d6cda4';g.fillRect(0,0,s,s);speckle(g,s,2500,.2,false);g.strokeStyle='rgba(70,60,30,.7)';g.lineWidth=4;g.strokeRect(0,0,s,s);},GW,GH);
  } else if(key==='hospital'){
    T.wall=canvasTex(256,(g,s)=>{g.fillStyle='#cfdcd3';g.fillRect(0,0,s,s);g.fillStyle='#86ab9c';g.fillRect(0,s*.52,s,s*.48);
      g.fillStyle='#4c6f60';g.fillRect(0,s*.5,s,5);speckle(g,s,2500,.22,false);speckle(g,s,1200,.15,true);drips(g,s,5,'90,20,20',.25);
      g.strokeStyle='rgba(30,50,40,.6)';g.lineWidth=3;g.strokeRect(0,0,s,s);});
    T.floor=canvasTex(128,(g,s)=>{g.fillStyle='#8e9e96';g.fillRect(0,0,s,s);g.fillStyle='#788880';g.fillRect(0,0,s/2,s/2);g.fillRect(s/2,s/2,s/2,s/2);speckle(g,s,1500,.25,false);},GW*2,GH*2);
    T.ceil=canvasTex(256,(g,s)=>{g.fillStyle='#d9dedb';g.fillRect(0,0,s,s);speckle(g,s,2000,.18,false);g.strokeStyle='rgba(40,50,45,.6)';g.lineWidth=3;g.strokeRect(0,0,s,s);},GW,GH);
  } else {
    T.wall=canvasTex(256,(g,s)=>{g.fillStyle='#cdd5dd';g.fillRect(0,0,s,s);g.fillStyle='#2a6fb5';g.fillRect(0,s*.33,s,s*.1);
      g.fillStyle='rgba(30,40,50,.45)';for(let i=0;i<5;i++)g.fillRect(s*.1,s*.6+i*9,s*.35,4);
      speckle(g,s,2000,.2,false);g.strokeStyle='rgba(20,30,40,.7)';g.lineWidth=3;g.strokeRect(0,0,s,s);g.fillStyle='rgba(60,255,160,.7)';g.fillRect(s*.8,s*.2,8,8);});
    T.floor=canvasTex(128,(g,s)=>{g.fillStyle='#282d34';g.fillRect(0,0,s,s);g.strokeStyle='rgba(110,140,170,.35)';g.lineWidth=2;for(let i=-s;i<s*2;i+=16){g.beginPath();g.moveTo(i,0);g.lineTo(i+s,s);g.stroke();}speckle(g,s,1000,.25,true);},GW*2,GH*2);
    T.ceil=canvasTex(256,(g,s)=>{g.fillStyle='#1b2026';g.fillRect(0,0,s,s);speckle(g,s,1800,.25,true);g.strokeStyle='rgba(0,0,0,.8)';g.lineWidth=4;g.strokeRect(0,0,s,s);},GW,GH);
  }
  return T;
}

/* ============================== THEMES / MAP GENERATORS ============================== */
function emptyGrid(w,h,v=1){return Array.from({length:h},()=>Array(w).fill(v));}
function carve(g,x0,y0,x1,y1,v=0){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(g[y]&&g[y][x]!==undefined)g[y][x]=v;}

function genBackrooms(rng){
  const cw=14,w=cw*2+1,g=emptyGrid(w,w);
  const st=[[1,1]]; g[1][1]=0; const dirs=[[2,0],[-2,0],[0,2],[0,-2]];
  while(st.length){
    const [x,y]=st[st.length-1];
    const o=dirs.filter(([dx,dy])=>{const nx=x+dx,ny=y+dy;return nx>0&&ny>0&&nx<w-1&&ny<w-1&&g[ny][nx]===1;});
    if(!o.length){st.pop();continue;}
    const [dx,dy]=o[Math.floor(rng()*o.length)]; g[y+dy/2][x+dx/2]=0; g[y+dy][x+dx]=0; st.push([x+dx,y+dy]);
  }
  let n=0,t=0;
  while(n<55&&t<5000){t++;const x=1+Math.floor(rng()*(w-2)),y=1+Math.floor(rng()*(w-2));
    if(g[y][x]!==1)continue; if((g[y][x-1]===0&&g[y][x+1]===0)||(g[y-1][x]===0&&g[y+1][x]===0)){g[y][x]=0;n++;}}
  for(let r=0;r<7;r++){
    const big=rng()<0.5, half=big?2:1;
    const cx=3+2*Math.floor(rng()*((w-7)/2)), cy=3+2*Math.floor(rng()*((w-7)/2));
    carve(g,cx-half,cy-half,cx+half,cy+half); if(big&&rng()<0.7)g[cy][cx]=1;
  }
  carve(g,10,10,18,18); for(const [x,y] of [[12,12],[16,12],[12,16],[16,16]])g[y][x]=1;
  return {g,w,h:w};
}
function genHospital(){
  const w=31,h=21,g=emptyGrid(w,h);
  carve(g,1,9,29,10); carve(g,14,1,15,19);
  const quads=[[1,12,1,8,'top'],[17,29,1,8,'top'],[1,12,11,19,'bot'],[17,29,11,19,'bot']];
  for(const [x0,x1,y0,y1,side] of quads){
    for(let s=x0;s+2<=x1;s+=5){
      const rw=Math.min(4,x1-s+1);
      const ry0=side==='top'?y0:y0+1, ry1=side==='top'?y1-1:y1;
      carve(g,s,ry0,s+rw-1,ry1);
      const doorY=side==='top'?y1:y0; carve(g,s+1,doorY,s+rw-2,doorY);
      const by=side==='top'?y0:y1; g[by][s]=2; if(rw>=4)g[by][s+rw-1]=2;
    }
  }
  for(const x of [4,10,20,26])g[9][x]=2;   // parked gurneys
  return {g,w,h};
}
function genLab(){
  const w=31,h=25,g=emptyGrid(w,h);
  carve(g,1,1,29,23); carve(g,3,3,27,21,1); carve(g,4,4,26,20);
  carve(g,3,11,3,13); carve(g,27,11,27,13); carve(g,14,3,16,3); carve(g,14,21,16,21);
  for(const y of [7,17])for(let x=6;x<=12;x++){g[y][x]=2;g[y][x+12]=2;}
  for(const x of [8,9,10,20,21,22])g[12][x]=2;
  for(const [x,y] of [[6,5],[24,5],[6,19],[24,19],[15,12]])g[y][x]=3;
  return {g,w,h};
}
const THEMES={
  backrooms:{key:'backrooms',name:'THE BACKROOMS',gen:genBackrooms,wallH:3.0,fog:0x2a2208,fogD:0.04,amb:[0xffe9a0,1.0],eye:[0xfff0b0,10],
             lamp:0xffefa8,lampLevel:0.95,flick:0.02,stain:0x4a3a10,hum:{f:[60,120.5,180],lp:900,g:0.05,beep:0}},
  hospital:{key:'hospital',name:'ST. MERCY HOSPITAL',gen:genHospital,wallH:3.0,fog:0x05100d,fogD:0.07,amb:[0x9ec4b4,0.6],eye:[0xc8ffe8,34],
             lamp:0xcfffee,lampLevel:0.55,flick:0.07,stain:0x5a0a0a,hum:{f:[43,43.7,64.5],lp:160,g:0.08,beep:1}},
  lab:{key:'lab',name:'OMEGA SCIENCE LAB',gen:genLab,wallH:3.4,fog:0x040a14,fogD:0.055,amb:[0x7aa6dc,0.65],eye:[0xbfe0ff,34],
             lamp:0xbfe4ff,lampLevel:0.8,flick:0.03,stain:0x1a6a2a,hum:{f:[55,110,165.4],lp:300,g:0.06,beep:2}},
};

/* ============================== WORLD STATE / GRID HELPERS ============================== */
let GW=0,GH=0,WALLH=3,grid=null,W=null;
function hgt(i,j){
  if(i<0||j<0||i>=GW||j>=GH)return WALLH;
  const v=grid[j][i];
  if(v===2)return PROP_H;
  if(v!==0)return WALLH;
  if(W&&W.exit&&!W.doorOpen&&i===W.exit.i&&j===W.exit.j)return WALLH;
  return 0;
}
const blocked=(i,j)=>hgt(i,j)>0;
function hasLOS(x0,z0,x1,z1){
  const dx=x1-x0,dz=z1-z0,d=Math.hypot(dx,dz),n=Math.ceil(d/0.5);
  for(let s=1;s<n;s++){const t=s/n;if(hgt(tileOf(x0+dx*t),tileOf(z0+dz*t))>1.2)return false;}
  return true;
}
function bfsMap(si,sj){
  const d=new Int16Array(GW*GH).fill(-1); const q=[si+sj*GW]; d[q[0]]=0;
  for(let h=0;h<q.length;h++){const c=q[h],ci=c%GW,cj=(c/GW)|0;
    for(const [dx,dy] of D4){const ni=ci+dx,nj=cj+dy;if(blocked(ni,nj))continue;const n=ni+nj*GW;if(d[n]>=0)continue;d[n]=d[c]+1;q.push(n);}}
  return d;
}
function bfsTree(si,sj,maxDepth){
  const prev=new Int32Array(GW*GH).fill(-1),dep=new Int16Array(GW*GH),start=si+sj*GW,q=[start];prev[start]=start;
  for(let h=0;h<q.length;h++){const c=q[h],ci=c%GW,cj=(c/GW)|0;if(dep[c]>=maxDepth)continue;
    for(const [dx,dy] of D4){const ni=ci+dx,nj=cj+dy;if(blocked(ni,nj))continue;const n=ni+nj*GW;if(prev[n]>=0)continue;prev[n]=c;dep[n]=dep[c]+1;q.push(n);}}
  return {prev,dep,order:q,start};
}
function pathFromTree(tr,ti,tj){
  const path=[];let k=ti+tj*GW;if(tr.prev[k]<0)return null;
  while(k!==tr.start){path.push({i:k%GW,j:(k/GW)|0});k=tr.prev[k];}return path.reverse();
}
function findPath(si,sj,ti,tj){
  if(si===ti&&sj===tj)return [];
  const tr=bfsTree(si,sj,9999);return pathFromTree(tr,ti,tj);
}

/* ---- sphere vs tile-column collision ---- */
const _push=new THREE.Vector3();
function resolveSphere(p,r,horizOnly){
  _push.set(0,0,0); let hit=false;
  const ox=p.x,oy=p.y,oz=p.z;
  if(!horizOnly){
    if(p.y<r){p.y=r;hit=true;}
    if(p.y>WALLH-r){p.y=WALLH-r;hit=true;}
  }
  const ci=tileOf(p.x),cj=tileOf(p.z);
  for(let j=cj-1;j<=cj+1;j++)for(let i=ci-1;i<=ci+1;i++){
    const h=hgt(i,j); if(h<=0)continue;
    const cx=clamp(p.x,i*TILE,(i+1)*TILE),cy=horizOnly?p.y:clamp(p.y,0,h),cz=clamp(p.z,j*TILE,(j+1)*TILE);
    const dx=p.x-cx,dy=p.y-cy,dz=p.z-cz,d2=dx*dx+dy*dy+dz*dz;
    if(d2>=r*r)continue;
    if(horizOnly&&p.y>h)continue;
    hit=true;
    if(d2>1e-8){const d=Math.sqrt(d2),k=(r-d)/d;p.x+=dx*k;p.y+=dy*k;p.z+=dz*k;}
    else{ // centre inside the box: shove out through nearest side
      const l=p.x-i*TILE,rr=(i+1)*TILE-p.x,t=p.z-j*TILE,b=(j+1)*TILE-p.z,m=Math.min(l,rr,t,b);
      if(m===l)p.x=i*TILE-r;else if(m===rr)p.x=(i+1)*TILE+r;else if(m===t)p.z=j*TILE-r;else p.z=(j+1)*TILE+r;
    }
  }
  _push.set(p.x-ox,p.y-oy,p.z-oz);
  return hit;
}

/* ============================== MODELS ============================== */
function haloSprite(color,scale,depthTest=true){
  const m=new THREE.SpriteMaterial({map:haloTex,color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest,fog:false});
  const s=new THREE.Sprite(m);s.scale.set(scale,scale,1);return s;
}
const coneGeo=(()=>{const g=new THREE.ConeGeometry(1.2,5.5,16,1,true);g.translate(0,-2.75,0);g.rotateX(-Math.PI/2);return g;})();
function buildHuman(shirt){
  const g=new THREE.Group(),skin=new THREE.MeshLambertMaterial({color:0xd9b08c}),
    cloth=new THREE.MeshLambertMaterial({color:shirt}),pants=new THREE.MeshLambertMaterial({color:0x2c3440}),hair=new THREE.MeshLambertMaterial({color:0x2a1f18});
  const body=new THREE.Group();g.add(body);
  const torso=new THREE.Mesh(new THREE.BoxGeometry(0.44,0.62,0.24),cloth);torso.position.y=1.17;body.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),skin);head.position.y=1.7;body.add(head);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(0.135,10,6,0,Math.PI*2,0,Math.PI/2),hair);cap.position.y=1.71;body.add(cap);
  const arms=[],legs=[];
  for(const sx of [-1,1]){
    const a=new THREE.Group();a.position.set(sx*0.28,1.45,0);body.add(a);
    const am=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.045,0.58,6),cloth);am.position.y=-0.28;a.add(am);arms.push(a);
    const l=new THREE.Group();l.position.set(sx*0.11,0.88,0);g.add(l);
    const lm=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.055,0.86,6),pants);lm.position.y=-0.43;l.add(lm);legs.push(l);
  }
  const light=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.035,0.16,8),new THREE.MeshLambertMaterial({color:0x222222}));
  light.rotation.x=Math.PI/2;light.position.set(0,-0.55,0.1);arms[1].add(light);
  const cone=new THREE.Mesh(coneGeo,new THREE.MeshBasicMaterial({color:0xfff2c0,transparent:true,opacity:0.1,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,fog:false}));
  cone.position.set(0,-0.55,0.2);cone.rotation.x=-0.15;arms[1].add(cone);arms[1].rotation.x=-1.3;
  const halo=haloSprite(0xff2a2a,1.6,false);halo.position.y=1.0;halo.visible=false;halo.renderOrder=900;g.add(halo);
  g.userData={body,arms,legs,cone,halo};return g;
}
function makeClaw(){
  const g=new THREE.Group(),skin=new THREE.MeshLambertMaterial({color:0x2a1a1c,emissive:0x240c0c}),bone=new THREE.MeshLambertMaterial({color:0xd8d0b8,emissive:0x333028});
  const palm=new THREE.Mesh(new THREE.SphereGeometry(0.06,10,8),skin);palm.scale.set(1.25,0.8,1.4);g.add(palm);
  for(let k=-1.5;k<=1.5;k+=1){
    const cg=new THREE.ConeGeometry(0.014,0.22,5);cg.rotateX(-Math.PI/2);cg.translate(0,0,-0.12);
    const c=new THREE.Mesh(cg,bone);c.position.x=k*0.035;c.rotation.y=-k*0.14;g.add(c);
  }
  return g;
}

/* ============================== BUILD WORLD ============================== */
const lampMats=[];
let lampMat=null,doorObj=null;
function buildWorld(key){
  while(worldGroup.children.length){const c=worldGroup.children.pop();c.traverse(o=>{if(o.geometry&&!o.userData.shared)o.geometry.dispose();});}
  const th=THEMES[key], rng=mulberry32((Math.random()*1e9)|0);
  WALLH=th.wallH; const gen=th.gen(rng); grid=gen.g; GW=gen.w; GH=gen.h; W=null;

  // spawn = floor tile nearest the middle
  let spawn=null,best=1e9;
  for(let j=0;j<GH;j++)for(let i=0;i<GW;i++)if(grid[j][i]===0){const d=(i-GW/2)**2+(j-GH/2)**2;if(d<best){best=d;spawn={i,j};}}
  // seal anything unreachable
  const seen=new Uint8Array(GW*GH),q=[spawn.i+spawn.j*GW];seen[q[0]]=1;
  for(let h=0;h<q.length;h++){const c=q[h],ci=c%GW,cj=(c/GW)|0;for(const [dx,dy] of D4){const ni=ci+dx,nj=cj+dy;
    if(ni<0||nj<0||ni>=GW||nj>=GH||grid[nj][ni]!==0||seen[ni+nj*GW])continue;seen[ni+nj*GW]=1;q.push(ni+nj*GW);}}
  const floors=[];
  for(let j=0;j<GH;j++)for(let i=0;i<GW;i++)if(grid[j][i]===0){if(!seen[i+j*GW])grid[j][i]=1;else floors.push({i,j});}
  W={key,th,spawn,doorOpen:false,exit:null,stations:[],humans:[],mdist:null,mdT:0,kills:0,escapes:0,senseT:0,senseCD:0};
  const dist=bfsMap(spawn.i,spawn.j); let maxd=0,exit=floors[0];
  for(const t of floors){const d=dist[t.i+t.j*GW];if(d>maxd){maxd=d;exit=t;}}
  W.exit={i:exit.i,j:exit.j}; W.maxd=maxd; W.dist=dist;

  const TX=makeTextures(key,GW,GH);
  const wallMat=new THREE.MeshLambertMaterial({map:TX.wall}),floorMat=new THREE.MeshLambertMaterial({map:TX.floor}),ceilMat=new THREE.MeshLambertMaterial({map:TX.ceil});
  lampMat=new THREE.MeshBasicMaterial({color:th.lamp});

  scene.background=new THREE.Color(th.fog); scene.fog=new THREE.FogExp2(th.fog,th.fogD);
  ambient.color.set(th.amb[0]); ambient.intensity=th.amb[1]; eyeLight.color.set(th.eye[0]); eyeLight.intensity=th.eye[1];

  // walls
  const m4=new THREE.Matrix4(),wt=[];
  for(let j=0;j<GH;j++)for(let i=0;i<GW;i++)if(grid[j][i]===1)wt.push([i,j]);
  const walls=new THREE.InstancedMesh(new THREE.BoxGeometry(TILE,WALLH,TILE),wallMat,wt.length);
  wt.forEach(([i,j],n)=>{m4.makeTranslation(centerOf(i),WALLH/2,centerOf(j));walls.setMatrixAt(n,m4);});
  worldGroup.add(walls);
  const spanX=GW*TILE,spanZ=GH*TILE;
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(spanX,spanZ),floorMat);fl.rotation.x=-Math.PI/2;fl.position.set(spanX/2,0,spanZ/2);worldGroup.add(fl);
  const ce=new THREE.Mesh(new THREE.PlaneGeometry(spanX,spanZ),ceilMat);ce.rotation.x=Math.PI/2;ce.position.set(spanX/2,WALLH,spanZ/2);worldGroup.add(ce);

  // ceiling lamps
  const lt=floors.filter(t=>((t.i*3+t.j*5)%4)===0);
  const lamps=new THREE.InstancedMesh(new THREE.BoxGeometry(key==='backrooms'?1.3:0.9,0.05,0.5),lampMat,lt.length);
  lt.forEach((t,n)=>{m4.makeTranslation(centerOf(t.i),WALLH-0.03,centerOf(t.j));lamps.setMatrixAt(n,m4);});worldGroup.add(lamps);

  // props
  const bedM=new THREE.MeshLambertMaterial({color:0xdfe7e3}),blanket=new THREE.MeshLambertMaterial({color:0x4a78a8}),steel=new THREE.MeshLambertMaterial({color:0x8d969d}),
        topM=new THREE.MeshLambertMaterial({color:0x2c3338}),tankM=new THREE.MeshBasicMaterial({color:0x33ff88,transparent:true,opacity:0.55,fog:true}),
        glowM=new THREE.MeshBasicMaterial({color:0x66ffcc});
  for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){
    const v=grid[j][i];const cx=centerOf(i),cz=centerOf(j);
    if(v===2){
      const p=new THREE.Group();p.position.set(cx,0,cz);
      if(key==='hospital'){
        const fr=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.5,2.2),steel);fr.position.y=0.35;p.add(fr);
        const ma=new THREE.Mesh(new THREE.BoxGeometry(1.0,0.2,2.1),bedM);ma.position.y=0.7;p.add(ma);
        const bl=new THREE.Mesh(new THREE.BoxGeometry(1.02,0.22,1.3),blanket);bl.position.set(0,0.72,0.35);p.add(bl);
        p.rotation.y=((i+j)%2)*Math.PI/2;
      } else { // lab bench
        const b=new THREE.Mesh(new THREE.BoxGeometry(TILE,0.95,1.3),steel);b.position.y=0.475;p.add(b);
        const t=new THREE.Mesh(new THREE.BoxGeometry(TILE,0.06,1.4),topM);t.position.y=0.98;p.add(t);
        if((i+j)%2===0){const fl2=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,0.28,8),glowM);fl2.position.set(0.4,1.15,0);p.add(fl2);}
      }
      worldGroup.add(p);
    } else if(v===3){
      const t=new THREE.Mesh(new THREE.CylinderGeometry(1.0,1.0,WALLH-0.2,16),tankM);t.position.set(cx,(WALLH-0.2)/2,cz);worldGroup.add(t);
      const cap=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.1,0.15,16),steel);cap.position.set(cx,WALLH-0.1,cz);worldGroup.add(cap);
      const h=haloSprite(0x33ff88,3.5);h.position.set(cx,1.6,cz);worldGroup.add(h);
    }
  }
  // floor stains
  const stM=new THREE.MeshBasicMaterial({map:stainTex,color:th.stain,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  for(let n=0;n<16;n++){const t=floors[Math.floor(rng()*floors.length)];
    const s=new THREE.Mesh(new THREE.PlaneGeometry(1.2+rng()*1.6,1.2+rng()*1.6),stM);s.rotation.x=-Math.PI/2;s.rotation.z=rng()*6.28;
    s.position.set(centerOf(t.i)+(rng()-.5)*1.2,0.012,centerOf(t.j)+(rng()-.5)*1.2);worldGroup.add(s);}

  // exit door
  const od=D4.find(([dx,dy])=>grid[exit.j+dy]&&grid[exit.j+dy][exit.i+dx]===0)||[1,0];
  const door=new THREE.Group();door.position.set(centerOf(exit.i),0,centerOf(exit.j));
  const slab=new THREE.Mesh(new THREE.BoxGeometry(TILE-0.05,WALLH-0.1,TILE-0.05),new THREE.MeshLambertMaterial({color:0x56606a}));slab.position.y=(WALLH-0.1)/2;door.add(slab);
  const panelMat=new THREE.MeshBasicMaterial({color:0xff2200});
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(1.3,0.55),panelMat);panel.position.set(od[0]*(TILE/2-0.01),1.8,od[1]*(TILE/2-0.01));panel.rotation.y=Math.atan2(od[0],od[1]);door.add(panel);
  const dh=haloSprite(0xff2200,2.6);dh.position.copy(panel.position).addScaledVector(new THREE.Vector3(od[0],0,od[1]),0.3);door.add(dh);
  worldGroup.add(door);W.door={slab,panelMat,halo:dh};

  // power stations (humans must restore all 3)
  const cands=floors.filter(t=>dist[t.i+t.j*GW]>maxd*0.2&&dist[t.i+t.j*GW]<maxd*0.95&&!(t.i===exit.i&&t.j===exit.j));
  let sep=Math.max(8,Math.floor(GW/3.2)),guard=0;
  while(W.stations.length<NST&&guard<800){guard++;const t=cands[Math.floor(rng()*cands.length)];
    if(W.stations.every(s=>Math.abs(s.i-t.i)+Math.abs(s.j-t.j)>=sep))W.stations.push({i:t.i,j:t.j,progress:0,done:false});
    if(guard%150===0)sep=Math.max(4,sep-2);}
  W.stations.forEach(st=>{
    const g=new THREE.Group();g.position.set(centerOf(st.i),0,centerOf(st.j));
    const ped=new THREE.Mesh(new THREE.BoxGeometry(0.7,1.2,0.5),new THREE.MeshLambertMaterial({color:0x4a5058}));ped.position.y=0.6;g.add(ped);
    const topP=new THREE.MeshBasicMaterial({color:0xff3322});const top=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.3,0.05),topP);top.position.set(0,1.0,0.27);g.add(top);
    const h=haloSprite(0xff5533,2.2);h.position.y=1.2;g.add(h);
    const barBg=new THREE.Mesh(new THREE.PlaneGeometry(1,0.12),new THREE.MeshBasicMaterial({color:0x111111,depthTest:false,transparent:true,opacity:0.7}));
    const barFg=new THREE.Mesh(new THREE.PlaneGeometry(1,0.12),new THREE.MeshBasicMaterial({color:0x66ff66,depthTest:false}));
    const bar=new THREE.Group();bar.position.y=1.75;barBg.renderOrder=800;barFg.renderOrder=801;bar.add(barBg,barFg);bar.visible=false;g.add(bar);
    worldGroup.add(g);Object.assign(st,{topP,halo:h,bar,barFg,x:centerOf(st.i),z:centerOf(st.j)});
  });

  // humans
  const hc=floors.filter(t=>dist[t.i+t.j*GW]>=Math.max(10,maxd*0.35));const placed=[];
  for(let n=0;n<NHUM;n++){
    let t=null;for(let k=0;k<200;k++){const c=hc[Math.floor(rng()*hc.length)];if(placed.every(p=>Math.abs(p.i-c.i)+Math.abs(p.j-c.j)>=4)){t=c;break;}}
    t=t||hc[Math.floor(rng()*hc.length)];placed.push(t);
    const obj=buildHuman(SHIRTS[n%SHIRTS.length]);obj.position.set(centerOf(t.i),0,centerOf(t.j));obj.rotation.y=rng()*6.28;worldGroup.add(obj);
    W.humans.push({obj,state:'goto',path:[],goal:null,repath:Math.random(),rot:obj.rotation.y,walk:Math.random()*6,fear:0,scream:0,st:-1,deadT:0,idx:n});
  }
  W.mdist=bfsMap(spawn.i,spawn.j);
  return W;
}

/* ============================== HUD / MENU PANELS ============================== */
function makeCanvasPlane(w,h,pw,ph,pos){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(pw,ph),new THREE.MeshBasicMaterial({map:t,transparent:true,depthTest:false,fog:false}));
  m.position.copy(pos);m.renderOrder=1000;camera.add(m);return {c,g:c.getContext('2d'),t,m};
}
const hud=makeCanvasPlane(512,220,0.36,0.155,new THREE.Vector3(0,-0.3,-0.8));
const msg=makeCanvasPlane(1024,256,0.9,0.225,new THREE.Vector3(0,0.12,-1.0));msg.m.visible=false;hud.m.visible=false;
let msgTitle='',msgSub='',msgT=0;
function say(t,s='',secs=2.5){msgTitle=t;msgSub=s;msgT=secs;drawMsg();}
function drawMsg(){
  const g=msg.g;g.clearRect(0,0,1024,256);
  if(!msgTitle){msg.m.visible=false;return;}
  msg.m.visible=true;g.textAlign='center';g.fillStyle='rgba(0,0,0,.55)';g.fillRect(0,40,1024,176);
  g.font='bold 74px monospace';g.fillStyle='#ff4a3a';g.fillText(msgTitle,512,132);
  g.font='34px monospace';g.fillStyle='#ddd';g.fillText(msgSub,512,188);msg.t.needsUpdate=true;
}
const veil=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0,depthTest:false,fog:false}));
veil.position.set(0,0,-0.25);veil.renderOrder=998;veil.visible=false;camera.add(veil);

const S={mode:'menu',vr:false,loc:'arm',speed:0,t:0,modeT:0,hb:0};
function drawHud(){
  const g=hud.g;g.clearRect(0,0,512,220);g.fillStyle='rgba(20,0,0,.55)';g.fillRect(0,0,512,220);g.textAlign='left';
  g.font='bold 40px monospace';g.fillStyle='#ff6a5a';g.fillText(`KILLS ${W.kills}/${KILLS_NEEDED}`,16,48);
  g.fillStyle=W.escapes>0?'#ffb04a':'#bbb';g.fillText(`ESCAPED ${W.escapes}/${ESC_LIMIT}`,16,94);
  const done=W.stations.filter(s=>s.done).length;
  g.font='32px monospace';g.fillStyle='#7df';g.fillText(`POWER ${done}/${NST}${W.doorOpen?'  EXIT OPEN':''}`,16,140);
  g.fillStyle=W.senseCD>0?'#999':'#ff4';g.fillText(W.senseT>0?'SENSE ACTIVE':W.senseCD>0?`SENSE ${Math.ceil(W.senseCD)}s`:'SENSE READY',16,184);
  g.fillStyle='#aaa';g.font='24px monospace';g.fillText(S.loc==='arm'?'ARMS':'STICK',420,184);
  hud.t.needsUpdate=true;
}

/* ---- VR menu panel ---- */
const MAPS=[{key:'backrooms',label:'THE BACKROOMS',sub:'endless yellow halls'},{key:'hospital',label:'ST. MERCY HOSPITAL',sub:'wards & flickering lights'},{key:'lab',label:'OMEGA SCIENCE LAB',sub:'tanks, benches, cold light'}];
const menu={group:new THREE.Group(),hover:-1,c:document.createElement('canvas')};
menu.c.width=1024;menu.c.height=700;menu.g=menu.c.getContext('2d');menu.t=new THREE.CanvasTexture(menu.c);menu.t.colorSpace=THREE.SRGBColorSpace;
menu.mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.0,2.0*700/1024),new THREE.MeshBasicMaterial({map:menu.t,fog:false}));menu.group.add(menu.mesh);
menu.group.visible=false;scene.add(menu.group);
function drawMenu(){
  const g=menu.g;g.fillStyle='#0a0405';g.fillRect(0,0,1024,700);g.strokeStyle='#8a1a1a';g.lineWidth=6;g.strokeRect(6,6,1012,688);
  g.textAlign='center';g.font='bold 74px monospace';g.fillStyle='#e23a2e';g.fillText('HUNTER',512,100);
  g.font='28px monospace';g.fillStyle='#b9a';g.fillText(`You are the monster. Kill ${KILLS_NEEDED} of ${NHUM} before ${ESC_LIMIT} escape.`,512,145);
  MAPS.forEach((m,n)=>{const y=190+n*150;g.fillStyle=menu.hover===n?'#6a1410':'#2a0d0d';g.fillRect(112,y,800,126);g.strokeStyle=menu.hover===n?'#ff6a5a':'#7a2a2a';g.lineWidth=4;g.strokeRect(112,y,800,126);
    g.fillStyle='#fff';g.font='bold 46px monospace';g.fillText(m.label,512,y+58);g.fillStyle='#a99';g.font='26px monospace';g.fillText(m.sub,512,y+100);});
  menu.t.needsUpdate=true;
}
drawMenu();

/* ============================== AUDIO ============================== */
let AC=null,master=null,ambNodes=[];
function initAudio(){
  if(AC){if(AC.state==='suspended')AC.resume();return;}
  try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}
  master=AC.createGain();master.gain.value=0.85;master.connect(AC.destination);
}
addEventListener('pointerdown',initAudio);
function startAmbience(hum){
  if(!AC)return;stopAmbience();
  const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=hum.lp;const dg=AC.createGain();dg.gain.value=hum.g;lp.connect(dg);dg.connect(master);
  ambNodes.push(lp,dg);
  hum.f.forEach(f=>{const o=AC.createOscillator();o.type='sawtooth';o.frequency.value=f;o.connect(lp);o.start();ambNodes.push(o);});
}
function stopAmbience(){ambNodes.forEach(n=>{try{if(n.stop)n.stop();n.disconnect();}catch(e){}});ambNodes=[];}
function thump(f0,f1,vol,dur){
  if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();
  o.type='sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+0.05);
}
function setPanner(p,x,y,z){if(p.positionX){p.positionX.value=x;p.positionY.value=y;p.positionZ.value=z;}else p.setPosition(x,y,z);}
function soundAt(pos,fn){
  if(!AC)return;const p=AC.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=3;p.rolloffFactor=1;
  setPanner(p,pos.x,pos.y+1.4,pos.z);p.connect(master);fn(p);setTimeout(()=>{try{p.disconnect();}catch(e){}},2500);
}
function scream(pos,death){
  soundAt(pos,p=>{const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain(),lp=AC.createBiquadFilter(),lfo=AC.createOscillator(),lg=AC.createGain();
    o.type='sawtooth';const f0=death?900:650;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(death?1500:1000,t+(death?0.5:0.7));
    lfo.frequency.value=9;lg.gain.value=60;lfo.connect(lg);lg.connect(o.frequency);lp.type='lowpass';lp.frequency.value=3200;
    g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(0.35,t+0.06);g.gain.exponentialRampToValueAtTime(0.001,t+(death?0.55:0.9));
    o.connect(lp);lp.connect(g);g.connect(p);o.start(t);lfo.start(t);o.stop(t+1);lfo.stop(t+1);});
}
function siren(){
  if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type='square';
  for(let k=0;k<6;k++){o.frequency.setValueAtTime(k%2?600:900,t+k*0.4);}
  g.gain.setValueAtTime(0.12,t);g.gain.linearRampToValueAtTime(0,t+2.4);o.connect(g);g.connect(master);o.start(t);o.stop(t+2.5);
}
function chime(){thump(880,1320,0.25,0.35);}
const _l=new THREE.Vector3(),_lf=new THREE.Vector3();
function updateListener(){
  if(!AC)return;camera.getWorldPosition(_l);camera.getWorldDirection(_lf);const L=AC.listener;
  if(L.positionX){L.positionX.value=_l.x;L.positionY.value=_l.y;L.positionZ.value=_l.z;L.forwardX.value=_lf.x;L.forwardY.value=_lf.y;L.forwardZ.value=_lf.z;L.upX.value=0;L.upY.value=1;L.upZ.value=0;}
  else{L.setPosition(_l.x,_l.y,_l.z);L.setOrientation(_lf.x,_lf.y,_lf.z,0,1,0);}
}

/* ============================== INPUT ============================== */
const keysDown=new Set(),flags={sense:false,start:false,loc:false};
let yaw=0,pitch=0;
addEventListener('keydown',e=>{if(e.repeat)return;keysDown.add(e.code);if(e.code==='KeyQ')flags.sense=true;if(e.code==='Enter'||e.code==='KeyR')flags.start=true;});
addEventListener('keyup',e=>keysDown.delete(e.code));
addEventListener('mousemove',e=>{if(document.pointerLockElement!==renderer.domElement||renderer.xr.isPresenting)return;yaw-=e.movementX*0.0022;pitch=clamp(pitch-e.movementY*0.0022,-1.4,1.4);});
renderer.domElement.addEventListener('mousedown',()=>{if(document.pointerLockElement===renderer.domElement){if(S.mode==='play')flags.sense=true;else flags.start=true;}});

const ctrls=[],grips=[],hands=[],claws=[];
for(let n=0;n<2;n++){
  const c=renderer.xr.getController(n);rig.add(c);ctrls.push(c);
  const g=renderer.xr.getControllerGrip(n);rig.add(g);grips.push(g);
  const laser=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,-4)]),new THREE.LineBasicMaterial({color:0xff4a3a}));laser.visible=false;c.add(laser);c.userData.laser=laser;c.userData.prev={};
  c.addEventListener('connected',e=>{const t=e.target;t.userData.gamepad=e.data.gamepad;t.userData.hand=e.data.handedness;t.userData.prev={};hands[n].has=false;hands[n].tracked=true;});
  c.addEventListener('disconnected',e=>{const t=e.target;t.userData.gamepad=null;t.userData.hand=null;hands[n].tracked=false;hands[n].has=false;});
  const claw=makeClaw();claw.visible=false;scene.add(claw);claws.push(claw);
  hands.push({prev:new THREE.Vector3(),has:false,tracked:false,wp:new THREE.Vector3(),touch:false,wasTouch:false});
}
function edge(c,name,val){const p=c.userData.prev;const r=val&&!p[name];p[name]=val;return r;}
function readVR(){
  const o={mx:0,my:0,sense:false,loc:false,start:false,turn:0,click:false};
  for(const c of ctrls){
    const gp=c.userData.gamepad;if(!gp||!c.userData.hand)continue;
    const a=gp.axes,b=gp.buttons;const x=a.length>=4?a[2]:(a[0]||0),y=a.length>=4?a[3]:(a[1]||0);
    const trig=!!(b[0]&&b[0].pressed);
    if(edge(c,'trig',trig)){o.start=true;o.click=true;}
    if(c.userData.hand==='left'){o.mx=x;o.my=y;if(edge(c,'stick',!!(b[3]&&b[3].pressed)))o.loc=true;}
    else{if(Math.abs(x)>0.7&&!readVR.latch){o.turn=-Math.sign(x)*Math.PI/6;readVR.latch=true;}if(Math.abs(x)<0.3)readVR.latch=false;}
    if(edge(c,'A',!!(b[4]&&b[4].pressed))||edge(c,'B',!!(b[5]&&b[5].pressed)))o.sense=true;
  }
  return o;
}
function readDesktop(){
  const o={mx:0,my:0,sense:flags.sense,loc:false,start:flags.start,turn:0,click:flags.start};
  if(keysDown.has('KeyD'))o.mx+=1;if(keysDown.has('KeyA'))o.mx-=1;if(keysDown.has('KeyS'))o.my+=1;if(keysDown.has('KeyW'))o.my-=1;
  flags.sense=flags.start=false;rig.rotation.y=yaw;camera.rotation.x=pitch;return o;
}
function haptic(i,strength=0.7,ms=90){const gp=ctrls[i]&&ctrls[i].userData.gamepad;try{gp&&gp.hapticActuators&&gp.hapticActuators[0]&&gp.hapticActuators[0].pulse(strength,ms);}catch(e){}}

/* ============================== PLAYER / LOCOMOTION ============================== */
const head=new THREE.Vector3(),vel=new THREE.Vector3(),tmpA=new THREE.Vector3(),tmpB=new THREE.Vector3(),tmpC=new THREE.Vector3(),hist=[];
function getHead(){camera.getWorldPosition(head);return head;}
function snapTurn(a){const b=getHead().clone();rig.rotation.y+=a;rig.updateMatrixWorld(true);const n=getHead();rig.position.x+=b.x-n.x;rig.position.z+=b.z-n.z;}
function resolveBody(horizOnly){
  let any=false;
  for(let it=0;it<2;it++){
    getHead();
    const bc=tmpA.copy(head);bc.y-=horizOnly?0:0.35;
    const o=tmpB.copy(bc);
    if(resolveSphere(bc,0.3,horizOnly)){any=true;rig.position.add(tmpC.copy(bc).sub(o));if(horizOnly)rig.position.y=0;}
    getHead();const hc=tmpA.copy(head),o2=tmpB.copy(hc);
    if(resolveSphere(hc,0.16,horizOnly)){any=true;rig.position.add(tmpC.copy(hc).sub(o2));if(horizOnly)rig.position.y=0;}
  }
  return any;
}
function armLocomotion(dt){
  const disp=tmpC.set(0,0,0);let n=0,touchAny=false;
  for(let i=0;i<2;i++){
    const H=hands[i],g=grips[i];H.touch=false;
    if(!H.tracked){H.has=false;continue;}
    g.getWorldPosition(H.wp);
    if(H.has){
      const wd=tmpA.copy(g.position).sub(H.prev).applyQuaternion(rig.quaternion);
      const t=resolveSphere(tmpB.copy(H.wp),HAND_R,false);
      // touching = overlapping a surface (with a little margin)
      if(t||H.wp.y<HAND_R+0.02){H.touch=true;touchAny=true;disp.sub(wd);n++;}
    }
    H.prev.copy(g.position);H.has=true;
  }
  if(n>1)disp.multiplyScalar(1/n);
  const dl=disp.length();if(dl>0.4)disp.multiplyScalar(0.4/dl);
  if(touchAny){
    rig.position.add(disp);
    hist.push(disp.clone().multiplyScalar(1/Math.max(dt,0.001)));if(hist.length>6)hist.shift();
    vel.set(0,0,0);
    for(let i=0;i<2;i++){if(hands[i].touch&&!hands[i].wasTouch){const sp=disp.length()/Math.max(dt,0.001);thump(110,45,clamp(0.15+sp*0.08,0.15,0.7),0.13);haptic(i,clamp(0.2+sp*0.1,0.2,1),70);}}
  } else {
    if(hist.length){vel.set(0,0,0);hist.forEach(v=>vel.add(v));vel.multiplyScalar(1/hist.length);hist.length=0;if(vel.length()>MAX_SPEED)vel.setLength(MAX_SPEED);}
    vel.y-=GRAV*dt;vel.x*=1-0.25*dt;vel.z*=1-0.25*dt;
    rig.position.addScaledVector(vel,dt);
  }
  for(const H of hands)H.wasTouch=H.touch;
  const before=rig.position.clone();
  const hit=resolveBody(false);
  if(hit){const push=rig.position.clone().sub(before);if(push.lengthSq()>1e-8){const nrm=push.normalize();const vn=vel.dot(nrm);if(vn<0)vel.addScaledVector(nrm,-vn);if(nrm.y>0.5&&!touchAny){vel.x*=1-Math.min(1,6*dt);vel.z*=1-Math.min(1,6*dt);}}}
  S.speed=touchAny?disp.length()/Math.max(dt,0.001):vel.length();
}
function stickLocomotion(inp,dt){
  const mag=Math.min(1,Math.hypot(inp.mx,inp.my));S.speed=0;
  if(S.vr)rig.position.y=0;
  if(mag>0.12){
    camera.getWorldDirection(tmpA);tmpA.y=0;if(tmpA.lengthSq()>1e-4){tmpA.normalize();
      const rx=-tmpA.z,rz=tmpA.x;let dx=tmpA.x*(-inp.my)+rx*inp.mx,dz=tmpA.z*(-inp.my)+rz*inp.mx;const l=Math.hypot(dx,dz)||1;
      const sp=3.6*mag;rig.position.x+=dx/l*sp*dt;rig.position.z+=dz/l*sp*dt;S.speed=sp;}
  }
  resolveBody(true);
}
function placeClaws(){
  for(let i=0;i<2;i++){
    const H=hands[i],c=claws[i];
    c.visible=S.vr&&H.tracked&&S.mode==='play';if(!c.visible)continue;
    grips[i].getWorldPosition(tmpA);resolveSphere(tmpA,HAND_R*0.8,false);c.position.copy(tmpA);grips[i].getWorldQuaternion(c.quaternion);
  }
}

/* ============================== HUMAN AI ============================== */
function chooseStation(h){
  let best=-1,bs=1e9;
  W.stations.forEach((s,n)=>{if(s.done)return;const taken=W.humans.filter(o=>o!==h&&o.st===n&&(o.state==='goto'||o.state==='work')).length;
    const d=Math.hypot(s.x-h.obj.position.x,s.z-h.obj.position.z);const score=taken*12+d;if(score<bs){bs=score;best=n;}});
  h.st=best;return best;
}
function followPath(h,speed,dt){
  const mp=h.obj.position;if(!h.path.length)return false;
  const n=h.path[0],tx=centerOf(n.i),tz=centerOf(n.j),ex=tx-mp.x,ez=tz-mp.z,el=Math.hypot(ex,ez);
  if(el<0.2){h.path.shift();return h.path.length>0;}
  mp.x+=ex/el*speed*dt;mp.z+=ez/el*speed*dt;h.rot+=angDiff(h.rot,Math.atan2(ex,ez))*Math.min(1,dt*8);return true;
}
function pickFleeGoal(h){
  const mi=tileOf(h.obj.position.x),mj=tileOf(h.obj.position.z);
  const tr=bfsTree(mi,mj,18);let best=null,bs=-1e9;
  for(const c of tr.order){const ci=c%GW,cj=(c/GW)|0;const md=W.mdist[c];const score=(md<0?60:md)-0.45*tr.dep[c];if(score>bs){bs=score;best={i:ci,j:cj};}}
  if(!best)return;h.goal=best;h.path=pathFromTree(tr,best.i,best.j)||[];
}
function completeStation(st){
  st.done=true;st.topP.color.set(0x33ff66);st.halo.material.color.set(0x33ff66);st.bar.visible=false;chime();
  const done=W.stations.filter(s=>s.done).length;
  if(done>=NST){
    W.doorOpen=true;W.door.panelMat.color.set(0x22ff55);W.door.halo.material.color.set(0x22ff55);W.door.slab.visible=false;siren();
    say('EXIT OPEN','they are running! stop them',4);
    for(const h of W.humans)if(h.state==='goto'||h.state==='work'){h.state='escape';h.path=[];h.goal=null;}
  } else say(`POWER ${done}/${NST} RESTORED`,'they are getting closer...',3);
}
function updateHumans(dt,P){
  W.mdT-=dt;if(W.mdT<=0){W.mdT=0.4;W.mdist=bfsMap(tileOf(P.x),tileOf(P.z));}
  for(const st of W.stations){if(st.done)continue;st.working=0;}
  for(const h of W.humans){
    const ud=h.obj.userData,mp=h.obj.position;
    if(h.state==='gone')continue;
    if(h.state==='dead'){
      h.deadT=Math.min(1,h.deadT+dt*2.2);ud.body.rotation.x=-h.deadT*Math.PI/2;ud.body.position.set(0,-0.65*h.deadT+0.0,-0.25*h.deadT);
      ud.legs.forEach(l=>l.rotation.x=0);ud.cone.visible=false;continue;
    }
    const dx=P.x-mp.x,dz=P.z-mp.z,d=Math.hypot(dx,dz);
    const sees=d<18&&hasLOS(mp.x,mp.z,P.x,P.z),hears=d<8&&S.speed>2.5;
    h.scream-=dt;
    if(sees||hears){if(h.fear<=0&&h.scream<=0){scream(mp,false);h.scream=7;}h.fear=4.5;}
    let speed=0;
    if(h.fear>0){
      h.fear-=dt;if(h.state!=='flee'){h.state='flee';h.repath=0;}
    } else if(h.state==='flee'){h.state=W.doorOpen?'escape':'goto';h.goal=null;h.path=[];}

    const mi=tileOf(mp.x),mj=tileOf(mp.z);
    if(h.state==='flee'){
      h.repath-=dt;if(h.repath<=0||!h.path.length){pickFleeGoal(h);h.repath=0.5;}
      speed=3.6;followPath(h,speed,dt);
    } else if(h.state==='escape'){
      if(!h.goal){h.goal=W.exit;h.path=findPath(mi,mj,W.exit.i,W.exit.j)||[];}
      speed=3.2;followPath(h,speed,dt);
      if(mi===W.exit.i&&mj===W.exit.j){h.state='gone';h.obj.visible=false;W.escapes++;say('ONE ESCAPED',`${W.escapes}/${ESC_LIMIT} got out`,2.5);checkEnd();}
    } else if(h.state==='goto'){
      if(h.st<0||W.stations[h.st].done)chooseStation(h);
      if(h.st<0){h.state=W.doorOpen?'escape':'goto';speed=0;}
      else{const s=W.stations[h.st];
        if(!h.path.length&&!h.goal){h.goal={i:s.i,j:s.j};h.path=findPath(mi,mj,s.i,s.j)||[];}
        speed=1.9;const moving=followPath(h,speed,dt);
        if(!moving&&Math.hypot(s.x-mp.x,s.z-mp.z)<1.4){h.state='work';h.goal=null;}
        else if(!moving&&!h.path.length){h.goal=null;}
      }
    } else if(h.state==='work'){
      const s=W.stations[h.st];
      if(s.done){h.state='goto';h.goal=null;h.path=[];}
      else{s.progress+=dt/STATION_TIME;s.working=(s.working||0)+1;h.rot+=angDiff(h.rot,Math.atan2(s.x-mp.x,s.z-mp.z))*Math.min(1,dt*5);
        if(s.progress>=1)completeStation(s);}
    }
    mp.y=0;h.obj.rotation.y=h.rot;
    // animation
    h.walk+=dt*(speed*3.2+0.3);const sw=Math.sin(h.walk),amt=Math.min(1,speed/2);
    ud.legs[0].rotation.x=sw*0.8*amt;ud.legs[1].rotation.x=-sw*0.8*amt;
    ud.arms[0].rotation.x=-sw*0.7*amt;
    ud.arms[1].rotation.x=h.state==='work'?-1.1+Math.sin(S.t*8)*0.15:-1.3;
    ud.body.position.y=Math.abs(sw)*0.04*amt;ud.body.rotation.z=h.state==='flee'?Math.sin(h.walk)*0.06:0;
    ud.cone.visible=true;
  }
  // station visuals
  for(const st of W.stations){
    if(st.done)continue;
    if(!st.working)st.progress=Math.max(0,st.progress-dt*0.05);
    st.bar.visible=st.progress>0.01;
    if(st.bar.visible){st.bar.lookAt(P.x,st.bar.getWorldPosition(tmpA).y,P.z);st.barFg.scale.x=Math.max(0.001,st.progress);st.barFg.position.x=-(1-st.progress)*0.5;}
    st.topP.color.setRGB(1,0.2+st.progress*0.8,0.13);
  }
}
function checkKills(P){
  const pts=[];
  pts.push([P.x,P.y,P.z,S.vr?0.75:1.5]);
  if(S.vr)for(let i=0;i<2;i++)if(hands[i].tracked&&hands[i].has)pts.push([hands[i].wp.x,hands[i].wp.y,hands[i].wp.z,0.5]);
  for(const h of W.humans){
    if(h.state==='dead'||h.state==='gone')continue;const hp=h.obj.position;
    for(const [x,y,z,r] of pts){
      const cy=clamp(y,0.1,1.7);if(Math.hypot(x-hp.x,y-cy,z-hp.z)<r){killHuman(h);break;}
    }
  }
}
function killHuman(h){
  h.state='dead';h.deadT=0;W.kills++;scream(h.obj.position,true);haptic(0,1,200);haptic(1,1,200);
  const st=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.5),new THREE.MeshBasicMaterial({map:stainTex,color:W.th.stain===0x1a6a2a?0x0a3a14:0x5a0a0a,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));
  st.rotation.x=-Math.PI/2;st.position.set(h.obj.position.x,0.014,h.obj.position.z);worldGroup.add(st);
  say(`KILL ${W.kills}/${KILLS_NEEDED}`,W.kills>=KILLS_NEEDED?'the hunt is over':'keep hunting',1.8);
  checkEnd();
}
function checkEnd(){
  if(S.mode!=='play')return;
  const alive=W.humans.filter(h=>h.state!=='dead'&&h.state!=='gone').length;
  if(W.kills>=KILLS_NEEDED)endGame(true);
  else if(W.kills+alive<KILLS_NEEDED||W.escapes>=ESC_LIMIT)endGame(false);
}
function endGame(win){
  S.mode=win?'win':'lose';S.modeT=0;
  veil.visible=true;veil.material.color.set(win?0x330000:0x000000);veil.material.opacity=win?0.3:0.5;
  say(win?'THEY ARE ALL YOURS':'THEY GOT AWAY',win?`${W.kills} hunted down - trigger / Enter for menu`:'too many escaped - trigger / Enter for menu',999);
}

/* ============================== GAME FLOW ============================== */
function startMap(key){
  initAudio();menu.group.visible=false;ctrls.forEach(c=>c.userData.laser.visible=false);
  buildWorld(key);
  S.mode='play';S.t=0;S.modeT=0;vel.set(0,0,0);hist.length=0;
  S.loc=S.vr?'arm':'stick';
  document.getElementById('overlay').style.display='none';
  const sp=W.spawn;rig.position.set(centerOf(sp.i),S.vr?-0.6:0,centerOf(sp.j));
  const open=D4.find(([dx,dy])=>!blocked(sp.i+dx,sp.j+dy))||[1,0];
  yaw=Math.atan2(-open[0],-open[1]);pitch=0;rig.rotation.y=yaw;camera.rotation.x=0;
  if(!S.vr)camera.position.y=1.4;
  hands.forEach(h=>h.has=false);
  veil.visible=false;hud.m.visible=true;msgTitle='';drawMsg();
  startAmbience(W.th.hum);
  say(W.th.name,`kill ${KILLS_NEEDED} of ${NHUM} before ${ESC_LIMIT} escape`,4.5);
}
function toMenu(){
  S.mode='menu';W=null;stopAmbience();
  while(worldGroup.children.length)worldGroup.remove(worldGroup.children[0]);
  scene.background=new THREE.Color(0x050203);scene.fog=new THREE.FogExp2(0x050203,0.02);ambient.intensity=0.5;eyeLight.intensity=0;
  hud.m.visible=false;veil.visible=false;msgTitle='';drawMsg();claws.forEach(c=>c.visible=false);
  rig.position.set(0,0,0);rig.rotation.y=0;yaw=0;pitch=0;camera.rotation.x=0;
  if(S.vr){
    getHead();camera.getWorldDirection(tmpA);tmpA.y=0;tmpA.normalize();
    menu.group.position.set(head.x+tmpA.x*2.2,head.y,head.z+tmpA.z*2.2);menu.group.lookAt(head.x,head.y,head.z);menu.group.visible=true;
    ctrls.forEach(c=>c.userData.laser.visible=true);
  } else {
    document.getElementById('overlay').style.display='flex';if(document.exitPointerLock)document.exitPointerLock();
  }
}
const ray=new THREE.Raycaster();
function updateMenu(){
  const inp=readVR();let hover=-1;
  for(const c of ctrls){
    if(!c.userData.hand)continue;
    c.getWorldPosition(tmpA);tmpB.set(0,0,-1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion()));
    ray.set(tmpA,tmpB);const hit=ray.intersectObject(menu.mesh)[0];
    if(hit&&hit.uv){const x=hit.uv.x*1024,y=(1-hit.uv.y)*700;
      MAPS.forEach((m,n)=>{const by=190+n*150;if(x>112&&x<912&&y>by&&y<by+126)hover=n;});}
  }
  if(hover!==menu.hover){menu.hover=hover;drawMenu();}
  if(inp.click&&hover>=0)startMap(MAPS[hover].key);
}

/* ============================== MAIN LOOP ============================== */
let flickT=0,alarmT=0;
function update(dt){
  S.t+=dt;S.vr=renderer.xr.isPresenting;
  if(S.mode==='menu'){if(S.vr)updateMenu();return;}
  const inp=S.vr?readVR():readDesktop();
  S.modeT+=dt;
  if(msgT>0&&msgT<900){msgT-=dt;if(msgT<=0){msgTitle='';drawMsg();}}
  const P=getHead();
  if(S.mode!=='play'){
    if(inp.start&&S.modeT>2)toMenu();
    if(W)updateHumans(dt,P);return;
  }
  if(inp.turn)snapTurn(inp.turn);
  if(inp.loc&&S.vr){S.loc=S.loc==='arm'?'stick':'arm';vel.set(0,0,0);hist.length=0;if(S.loc==='stick')rig.position.y=0;else rig.position.y=-0.6;say(S.loc==='arm'?'ARM MODE':'STICK MODE','',1.2);}
  if(inp.sense&&W.senseCD<=0){W.senseT=SENSE_TIME;W.senseCD=SENSE_CD;thump(300,80,0.5,0.4);}
  if(S.vr&&S.loc==='arm')armLocomotion(dt);else stickLocomotion(inp,dt);
  getHead();
  W.senseT=Math.max(0,W.senseT-dt);W.senseCD=Math.max(0,W.senseCD-dt);
  updateHumans(dt,head);
  if(S.mode!=='play')return;
  checkKills(head);
  for(const h of W.humans)h.obj.userData.halo.visible=W.senseT>0&&h.state!=='dead'&&h.state!=='gone';
  placeClaws();

  // lamps flicker; red strobe when the exit is open
  flickT-=dt;if(flickT<=0){flickT=0.08;let f=W.th.lampLevel*(0.9+Math.random()*0.1);if(Math.random()<W.th.flick)f*=0.08;
    if(W.doorOpen){const a=Math.sin(S.t*6)>0?1:0.25;lampMat.color.setRGB(f*a*1.0,f*a*0.15,f*a*0.1);}
    else{const c=new THREE.Color(W.th.lamp);lampMat.color.setRGB(c.r*f,c.g*f,c.b*f);}}
  updateListener();
  alarmT-=dt;if(alarmT<=0){alarmT=0.2;drawHud();}
}
function frame(){
  const dt=Math.min(clock.getDelta(),0.05);
  update(dt);renderer.render(scene,camera);
}
const clock=new THREE.Clock();
renderer.setAnimationLoop(frame);

/* ============================== START / SESSION ============================== */
document.querySelectorAll('[data-map]').forEach(b=>b.addEventListener('click',e=>{
  e.stopPropagation();initAudio();
  if(renderer.domElement.requestPointerLock)renderer.domElement.requestPointerLock();
  S.vr=false;startMap(b.dataset.map);
}));
renderer.xr.addEventListener('sessionstart',()=>{S.vr=true;initAudio();document.getElementById('overlay').style.display='none';toMenu();});
renderer.xr.addEventListener('sessionend',()=>{S.vr=false;camera.position.set(0,1.4,0);toMenu();});
// when launched as an installed Quest PWA, jump straight into VR
try{
  const standalone=window.matchMedia&&(matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: minimal-ui)').matches);
  if(standalone&&navigator.xr){navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']}).then(s=>renderer.xr.setSession(s)).catch(()=>{});}
}catch(e){}
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});

window.__game={S,hands,grips,renderer,hist,vel,get W(){return W;},startMap,update,toMenu,THREE,rig,camera,
  step(n,dt=0.05){for(let i=0;i<n;i++)update(dt);}};
