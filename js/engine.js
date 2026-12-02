(function(){'use strict';
// 根据网址里的 ?theme=xxx 选配色，找不到就用 themes.js 里的第一套
const THEMES=window.THEMES||[];
const THEME_ID=new URLSearchParams(location.search).get('theme');
const T=THEMES.find(t=>t.id===THEME_ID)||THEMES[0];
if(!T){document.body.innerHTML='<p style="color:#fff;padding:40px">没有读到 js/themes.js 里的配色</p>';return;}
const $=s=>document.querySelector(s);
const cv=$('#gl');
const rs=document.documentElement.style;
rs.setProperty('--acc',T.acc);rs.setProperty('--acc2',T.acc2);rs.setProperty('--bg',T.bg);
document.title='圣诞树 · '+T.name;
$('#sub').textContent=T.name+' · 互动圣诞树';
if(('ontouchstart' in window)||navigator.maxTouchPoints>0)$('#hint').textContent='拖动旋转 · 双指缩放 · 长按让星光绽放 · 点一点星星、彩球、驯鹿、礼物和夜空';
const gl=cv.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'})||cv.getContext('experimental-webgl');
if(!gl){$('#intro').innerHTML='<p>当前浏览器不支持 WebGL，请换用 Chrome、Edge 或 Safari 打开</p>';return;}

// ---------- 基础工具
const MOBILE=Math.min(innerWidth,innerHeight)<700||/Mobi|Android|iPhone/i.test(navigator.userAgent);
const Q=MOBILE?0.55:1;
const hex=h=>{const n=parseInt(h.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
const any=a=>a[(Math.random()*a.length)|0];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const rr=(a,b)=>a+Math.random()*(b-a);
const WHITE=[1,1,1];
const FXC=T.fx.map(hex),LEAF=T.leaf.map(hex),GAR=T.garland.map(hex),ORN=T.orn.map(hex),STARC=hex(T.star),SNOWC=hex(T.snow),NOSEC=hex(T.deer.nose);

// ---------- 着色器
const HP='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
const VS_PT=`
attribute vec3 aPos;attribute vec3 aAlt;attribute vec4 aCol;attribute vec3 aMisc;
uniform mat4 uVP;uniform float uTime,uBloom,uPx,uMode,uWave,uPulse,uH,uDim;
varying vec4 vCol;varying float vKind;
void main(){
  vec3 p=aPos;float ph=aMisc.y;float kind=aMisc.z;float tw=1.0;float sz=aMisc.x;
  if(uMode<0.5){
    float b=clamp(uBloom*1.45-ph*0.45,0.0,1.0);b=b*b*(3.0-2.0*b);
    float an=uTime*0.06*(0.4+ph);float cs=cos(an),sn=sin(an);
    vec3 alt=vec3(aAlt.x*cs-aAlt.z*sn,aAlt.y+sin(uTime*0.5+ph*20.0)*0.5,aAlt.x*sn+aAlt.z*cs);
    p=mix(aPos,alt,b);
    p.x+=sin(uTime*0.9+ph*31.0)*0.025;p.y+=cos(uTime*0.7+ph*17.0)*0.025;
    tw=0.62+0.38*sin(uTime*(1.2+ph*3.5)+ph*50.0);
    float wv=exp(-pow((aPos.y-uWave)*1.5,2.0))*(1.0-b);
    tw+=wv*0.8;sz*=1.0+wv*0.35;
    if(kind>0.5&&kind<1.5)sz*=1.0+uPulse*0.45;
    if(kind>4.5){tw=0.92+0.08*sin(uTime*2.0);sz*=1.0+uPulse*0.12;}else tw*=uDim;
  }else if(uMode<1.5){
    p.y=mod(aPos.y-uTime*aAlt.x,uH);
    p.x+=sin(uTime*aAlt.y+ph*6.283)*aAlt.z;p.z+=cos(uTime*aAlt.y*0.8+ph*4.0)*aAlt.z;
    tw=smoothstep(0.0,1.2,p.y);
  }else if(uMode<2.5){
    tw=0.55+0.45*sin(uTime*(0.6+ph*2.2)+ph*40.0);
  }
  vec4 cp=uVP*vec4(p,1.0);
  gl_Position=cp;
  gl_PointSize=clamp(sz*uPx/max(cp.w,0.1),1.0,420.0);
  vCol=vec4(aCol.rgb*tw,aCol.a);vKind=kind;
}`;
const FS_PT=`precision mediump float;
varying vec4 vCol;varying float vKind;
float star5(vec2 p,float r,float rf){
  const vec2 k1=vec2(0.809016994,-0.587785252);const vec2 k2=vec2(-0.809016994,-0.587785252);
  p.x=abs(p.x);p-=2.0*max(dot(k1,p),0.0)*k1;p-=2.0*max(dot(k2,p),0.0)*k2;p.x=abs(p.x);p.y-=r;
  vec2 ba=rf*vec2(-k1.y,k1.x)-vec2(0.0,1.0);float h=clamp(dot(p,ba)/dot(ba,ba),0.0,r);
  return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);
}
void main(){
  vec2 uv=gl_PointCoord*2.0-1.0;float d=length(uv);if(d>1.0)discard;
  float e=1.0-d;vec3 col;float k=vKind;
  if(k<0.5){col=vCol.rgb*e*e;}
  else if(k<1.5){float cr=0.035/(abs(uv.x*uv.y)+0.035);col=vCol.rgb*(e*e*e*1.3+cr*e*e*0.55);}
  else if(k<2.5){
    float ball=smoothstep(0.66,0.58,d);
    float lit=clamp(1.15-length(uv-vec2(-0.2,-0.22))*1.2,0.0,1.0);
    float hl=clamp(1.0-length(uv-vec2(-0.2,-0.24))*3.2,0.0,1.0);
    col=vCol.rgb*(ball*(0.25+0.75*lit)+e*e*0.4)+vec3(hl*hl)*0.9*ball;
  }
  else if(k<3.5){float an=atan(uv.y,uv.x);float c3=abs(cos(an*3.0));float arms=c3*c3*c3*c3;arms*=arms;col=vCol.rgb*(pow(e,1.4)*(0.25+0.9*arms)+e*e*e*e);}
  else if(k<4.5){
    vec2 q=vec2(uv.x*1.3,-uv.y*1.3+0.2);float s=q.x*q.x+q.y*q.y-0.62;
    float h=s*s*s-q.x*q.x*q.y*q.y*q.y;float a=smoothstep(0.03,-0.03,h);if(a<0.01)discard;
    col=vCol.rgb*a*(0.75+0.25*e);
  }
  else{
    float sd=star5(vec2(uv.x,-uv.y)*1.15,0.55,0.45);
    float a=smoothstep(0.03,-0.03,sd)+exp(-max(sd,0.0)*5.0)*0.55*(1.0-d*d);
    col=vCol.rgb*a+vec3(1.0)*smoothstep(0.0,-0.25,sd)*0.5;
  }
  gl_FragColor=vec4(col*vCol.a,1.0);
}`;
const VS_Q='attribute vec2 aP;varying vec2 vUv;void main(){vUv=aP*0.5+0.5;gl_Position=vec4(aP,0.0,1.0);}';
const NOISE=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return v;}
`;
const FS_BG=HP+`
varying vec2 vUv;
uniform float uT,uAsp,uYaw,uAur,uFlash;
uniform vec3 uTop,uMid,uBot,uA,uB,uMoonC;uniform vec2 uMoon;
`+NOISE+`
void main(){
  vec2 uv=vUv;
  vec3 c=mix(uBot,uMid,smoothstep(0.30,0.60,uv.y));c=mix(c,uTop,smoothstep(0.52,1.0,uv.y));
  float x=uv.x*uAsp+uYaw*1.2;
  for(int l=0;l<3;l++){
    float fl=float(l);
    float y0=0.60+fl*0.085+0.07*sin(x*1.1+uT*0.11+fl*2.3)+0.07*(fbm(vec2(x*0.9+fl*5.0,uT*0.04))-0.5);
    float d=uv.y-y0;
    float edge=d>0.0?exp(-d*(5.5+fl)):exp(d*38.0);
    float rays=0.35+0.65*pow(noise(vec2(x*9.0+fl*17.0+uT*0.08,uT*0.15+fl)),1.4);
    vec3 ac=mix(uA,uB,clamp(fbm(vec2(x*0.7+fl*3.0,uT*0.05))*1.4-0.2+d*1.5,0.0,1.0));
    c+=ac*edge*rays*uAur*(0.78-fl*0.16);
  }
  vec2 m=(uv-uMoon)*vec2(uAsp,1.0);float r=length(m);float R=0.085;
  c+=uMoonC*(exp(-r*7.0)*0.55+exp(-r*2.2)*0.16);
  float disc=smoothstep(R,R-0.004,r);
  float tex=0.92+0.10*fbm(m*22.0+3.0)-0.08*smoothstep(0.55,0.75,fbm(m*9.0+11.0));
  float q=r/R;float limb=1.0-0.18*q*q*q;
  c=mix(c,uMoonC*tex*limb*1.22,disc);
  c+=uFlash*uMoonC*0.12;
  float vg=length((uv-0.5)*vec2(1.0,0.9))*1.25;
  c*=1.0-0.38*vg*vg;
  gl_FragColor=vec4(c,1.0);
}`;
const VS_GR='attribute vec2 aP;uniform mat4 uVP;uniform float uR;varying vec2 vW;void main(){vW=aP*uR;gl_Position=uVP*vec4(vW.x,0.0,vW.y,1.0);}';
const FS_GR=HP+`
varying vec2 vW;uniform vec3 uG1,uG2;uniform float uTime,uR,uGlow;
`+NOISE+`
void main(){
  float r=length(vW);float g=exp(-r*0.16);
  vec3 c=mix(uG2,uG1,g*(0.8+uGlow*0.3));
  float ring=exp(-pow((r-4.4)*2.2,2.0))*0.28*(0.7+0.3*sin(uTime*1.5));
  c+=uG1*ring;
  c*=0.9+0.2*fbm(vW*0.6);
  vec2 cell=floor(vW*13.0);float h=hash(cell);
  c+=vec3(step(0.991,h)*(0.5+0.5*sin(uTime*3.0+h*100.0))*0.7*smoothstep(15.0,6.0,r));
  float fade=smoothstep(uR,uR*0.35,r);
  gl_FragColor=vec4(c*fade,fade);
}`;
const VS_BB=`attribute vec2 aP;uniform mat4 uVP;uniform vec3 uCenter,uRight,uUp;uniform vec2 uSize;uniform float uFlip,uRot;varying vec2 vUv;
void main(){float cs=cos(uRot),sn=sin(uRot);vec2 r=vec2(aP.x*cs-aP.y*sn,aP.x*sn+aP.y*cs);
vec3 p=uCenter+uRight*r.x*uSize.x+uUp*r.y*uSize.y;gl_Position=uVP*vec4(p,1.0);vUv=vec2(aP.x*uFlip*0.5+0.5,0.5-aP.y*0.5);}`;
const FS_BB='precision mediump float;varying vec2 vUv;uniform sampler2D uTex;uniform vec3 uTint;uniform float uAlpha;void main(){vec4 t=texture2D(uTex,vUv);if(t.a<0.06)discard;gl_FragColor=vec4(t.rgb*uTint*uAlpha,t.a*uAlpha);}';

function prog(vs,fs,attrs){
  const p=gl.createProgram();
  [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].forEach(([t,s])=>{const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))console.error('shader',gl.getShaderInfoLog(sh));gl.attachShader(p,sh);});
  attrs.forEach((n,i)=>gl.bindAttribLocation(p,i,n));
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.error('link',gl.getProgramInfoLog(p));
  const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){const inf=gl.getActiveUniform(p,i);u[inf.name]=gl.getUniformLocation(p,inf.name);}
  return{p,u};
}
const PT=prog(VS_PT,FS_PT,['aPos','aAlt','aCol','aMisc']);
const BG=prog(VS_Q,FS_BG,['aP']);
const GR=prog(VS_GR,FS_GR,['aP']);
const BB=prog(VS_BB,FS_BB,['aP']);
const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
function bindQuad(){gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);gl.disableVertexAttribArray(3);}
function bindPts(buf){gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=0;i<4;i++)gl.enableVertexAttribArray(i);gl.vertexAttribPointer(0,3,gl.FLOAT,false,52,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,52,12);gl.vertexAttribPointer(2,4,gl.FLOAT,false,52,24);gl.vertexAttribPointer(3,3,gl.FLOAT,false,52,40);}
function mkBuf(arr,dyn){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,dyn?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return b;}

// ---------- 矩阵与相机
const FOV=45*Math.PI/180,TANF=Math.tan(FOV/2);
const Vm=new Float32Array(16),Pm=new Float32Array(16),VP=new Float32Array(16);
const TG=[0,5.2,0];
const cam={yaw:0,pitch:-0.1,dist:20,tyaw:0,tpitch:-0.1,tdist:20,ayaw:0,eye:[0,3,20],r:[1,0,0],u:[0,1,0],f:[0,0,-1]};
let W=1,H=1,DPR=1,aspect=1,ppu=1,userZoom=false;
function persp(o,fovy,asp,n,f){const t=1/Math.tan(fovy/2);o.fill(0);o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);}
function lookAt(o,e,c){
  let fx=c[0]-e[0],fy=c[1]-e[1],fz=c[2]-e[2];let l=Math.hypot(fx,fy,fz);fx/=l;fy/=l;fz/=l;
  let rx=-fz,rz=fx;l=Math.hypot(rx,rz);rx/=l;rz/=l;
  const ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy;
  o[0]=rx;o[1]=ux;o[2]=-fx;o[3]=0;o[4]=0;o[5]=uy;o[6]=-fy;o[7]=0;o[8]=rz;o[9]=uz;o[10]=-fz;o[11]=0;
  o[12]=-(rx*e[0]+rz*e[2]);o[13]=-(ux*e[0]+uy*e[1]+uz*e[2]);o[14]=fx*e[0]+fy*e[1]+fz*e[2];o[15]=1;
  cam.r[0]=rx;cam.r[1]=0;cam.r[2]=rz;cam.u[0]=ux;cam.u[1]=uy;cam.u[2]=uz;cam.f[0]=fx;cam.f[1]=fy;cam.f[2]=fz;
}
function mul(o,a,b){for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];}
function resize(){
  DPR=Math.min(window.devicePixelRatio||1,MOBILE?1.5:2);W=innerWidth;H=innerHeight;
  cv.width=Math.max(2,W*DPR|0);cv.height=Math.max(2,H*DPR|0);aspect=W/H;ppu=H/(2*TANF);
  if(!userZoom){cam.tdist=20*Math.max(1,0.78/aspect);}
}
addEventListener('resize',resize);resize();cam.dist=cam.tdist;
function updCam(dt,t){
  const k=1-Math.exp(-dt*6);
  cam.yaw+=(cam.tyaw-cam.yaw)*k;cam.pitch+=(cam.tpitch-cam.pitch)*k;cam.dist+=(cam.tdist-cam.dist)*k;
  const yaw=cam.yaw+Math.sin(t*0.13)*0.2;cam.ayaw=yaw;
  const p=Math.max(cam.pitch,Math.asin(clamp((1.2-TG[1])/cam.dist,-1,1)));const cp=Math.cos(p);
  cam.eye[0]=TG[0]+Math.sin(yaw)*cp*cam.dist;cam.eye[1]=TG[1]+Math.sin(p)*cam.dist;cam.eye[2]=TG[2]+Math.cos(yaw)*cp*cam.dist;
  lookAt(Vm,cam.eye,TG);persp(Pm,FOV,aspect,0.5,300);mul(VP,Pm,Vm);
}
function proj(x,y,z){
  const m=VP;const w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<0.05)return null;
  return[((m[0]*x+m[4]*y+m[8]*z+m[12])/w*0.5+0.5)*W,(1-((m[1]*x+m[5]*y+m[9]*z+m[13])/w*0.5+0.5))*H,w];
}
function v2w(u,v,D){
  const ty=TANF*D,tx=ty*aspect;const X=(u*2-1)*tx,Y=(v*2-1)*ty;
  return[cam.eye[0]+cam.f[0]*D+cam.r[0]*X+cam.u[0]*Y,cam.eye[1]+cam.f[1]*D+cam.r[1]*X+cam.u[1]*Y,cam.eye[2]+cam.f[2]*D+cam.r[2]*X+cam.u[2]*Y];
}

// ---------- 圣诞树、雪、星空
const TH=9.2,TR=3.7,TY=0.7,STAR=[0,TY+TH+0.5,0];
const treeR=h=>{const f=(h*6)%1;return TR*(1-h)*(0.78+0.22*(1-f))+0.05;};
const ornaments=[];
function buildTree(){
  const A=[];const put=(x,y,z,s,c,al,size,ph,k)=>A.push(x,y,z,s[0],s[1],s[2],c[0],c[1],c[2],al,size,ph,k);
  const scat=()=>{const u=Math.random()*2-1,a=Math.random()*6.283,r=7+Math.random()*9,s=Math.sqrt(1-u*u);return[Math.cos(a)*s*r,Math.max(0.4,5+u*r*0.62),Math.sin(a)*s*r];};
  const NL=Math.round(11500*Q);
  for(let i=0;i<NL;i++){
    const h=1-Math.sqrt(Math.random()),a=Math.random()*6.283;
    const rad=treeR(h)*(Math.random()<0.72?0.8+0.2*Math.random():Math.sqrt(Math.random()));
    const c=any(LEAF),br=(0.5+Math.random()*0.6)*(T.gain||1),sp=Math.random()<0.1;
    put(Math.cos(a)*rad,TY+h*TH,Math.sin(a)*rad,scat(),[c[0]*br,c[1]*br,c[2]*br],sp?0.9:rr(0.45,0.9),sp?rr(0.17,0.26):rr(0.06,0.13),Math.random(),sp?1:0);
  }
  for(let g=0;g<3;g++){const n=Math.round(300*Q);for(let i=0;i<n;i++){
    const h=i/n*0.97,a=h*6.283*5.5+g*2.094,rad=TR*(1-h)*0.93+0.08;
    put(Math.cos(a)*rad,TY+h*TH+Math.sin(a*3)*0.05,Math.sin(a)*rad,scat(),GAR[i%GAR.length],0.9,0.21,Math.random(),1);
  }}
  const M=Math.round(lerp(30,48,Q));
  for(let i=0;i<M;i++){
    const u=(i+0.5)/M,h=(1-Math.sqrt(1-u))*0.86+0.04,a=i*2.39996,rad=TR*(1-h)*0.98+0.06;
    const x=Math.cos(a)*rad,y=TY+h*TH,z=Math.sin(a)*rad,c=ORN[i%ORN.length];
    ornaments.push({x,y,z,c,i});put(x,y,z,scat(),c,0.95,0.5,Math.random()*0.6,2);
  }
  const NR=Math.round(380*Q);
  for(let i=0;i<NR;i++){const a=Math.random()*6.283,rad=rr(4.0,4.9);put(Math.cos(a)*rad,0.07,Math.sin(a)*rad,scat(),any(GAR),0.7,rr(0.06,0.12),Math.random(),0);}
  put(STAR[0],STAR[1],STAR[2],STAR,STARC,0.45,6.0,0.3,0);
  put(STAR[0],STAR[1],STAR[2],STAR,STARC,1,2.4,0.5,5);
  return new Float32Array(A);
}
const SNOWH=24;
function buildSnow(){
  const A=[];const n=Math.round(1500*Q);
  for(let i=0;i<n;i++){const fl=Math.random()<0.16;
    A.push(rr(-22,22),rr(0,SNOWH),rr(-22,22),rr(0.5,1.5),rr(0.4,1.2),rr(0.15,0.7),SNOWC[0],SNOWC[1],SNOWC[2],fl?0.8:rr(0.4,0.9),fl?rr(0.3,0.46):rr(0.07,0.17),Math.random(),fl?3:0);}
  return new Float32Array(A);
}
function buildStars(){
  const A=[];const n=Math.round(950*Q);
  for(let i=0;i<n;i++){const u=rr(-0.12,1),a=Math.random()*6.283,s=Math.sqrt(1-u*u),r=rr(80,92);const c=Math.random()<0.25?any(FXC):WHITE;const big=Math.random()<0.06;
    A.push(Math.cos(a)*s*r,u*r+2,Math.sin(a)*s*r,0,0,0,c[0],c[1],c[2],rr(0.4,1),big?rr(1.8,2.8):rr(0.5,1.2),Math.random(),big?1:0);}
  return new Float32Array(A);
}
const treeArr=buildTree(),treeN=treeArr.length/13,treeBuf=mkBuf(treeArr);
const snowArr=buildSnow(),snowN=snowArr.length/13,snowBuf=mkBuf(snowArr);
const starArr=buildStars(),starN=starArr.length/13,starBuf=mkBuf(starArr);

// ---------- 动态粒子
const DMAX=8000,dyn=new Float32Array(DMAX*13),dynBuf=mkBuf(dyn,true);let dn=0;
function dpush(x,y,z,c,a,size,kind){if(dn>=DMAX)return;const o=dn*13;dyn[o]=x;dyn[o+1]=y;dyn[o+2]=z;dyn[o+6]=c[0];dyn[o+7]=c[1];dyn[o+8]=c[2];dyn[o+9]=a;dyn[o+10]=size;dyn[o+11]=0;dyn[o+12]=kind;dn++;}
const NP=4600,PS=15,pp=new Float32Array(NP*PS);let pHead=0;
function emit(x,y,z,vx,vy,vz,life,size,c,kind,grav,drag){
  const o=pHead*PS;pHead=(pHead+1)%NP;
  pp[o]=x;pp[o+1]=y;pp[o+2]=z;pp[o+3]=vx;pp[o+4]=vy;pp[o+5]=vz;pp[o+6]=life;pp[o+7]=life;pp[o+8]=size;pp[o+9]=c[0];pp[o+10]=c[1];pp[o+11]=c[2];pp[o+12]=kind;pp[o+13]=grav||0;pp[o+14]=drag||0;
}
const pc=[0,0,0];
function updParticles(dt){
  for(let i=0;i<NP;i++){const o=i*PS;if(pp[o+6]<=0)continue;
    pp[o+6]-=dt;const k=Math.max(0,1-pp[o+14]*dt);
    pp[o+3]*=k;pp[o+4]=pp[o+4]*k-pp[o+13]*dt;pp[o+5]*=k;
    pp[o]+=pp[o+3]*dt;pp[o+1]+=pp[o+4]*dt;pp[o+2]+=pp[o+5]*dt;
    const lf=pp[o+6]/pp[o+7];const a=clamp(lf*1.6,0,1)*clamp((pp[o+7]-pp[o+6])*8,0,1);
    pc[0]=pp[o+9];pc[1]=pp[o+10];pc[2]=pp[o+11];
    dpush(pp[o],pp[o+1],pp[o+2],pc,a,pp[o+8]*(0.55+0.45*lf),pp[o+12]);
  }
}
function burst(x,y,z,n,sp,cols,kind,life,size){
  for(let i=0;i<n;i++){const u=Math.random()*2-1,a=Math.random()*6.283,s=Math.sqrt(1-u*u),v=sp*rr(0.3,1);
    emit(x,y,z,Math.cos(a)*s*v,u*v+sp*0.25,Math.sin(a)*s*v,(life||1.2)*rr(0.6,1.2),(size||0.24)*rr(0.6,1.4),any(cols),Math.random()<0.55?kind:1,1.4,2.2);}
}
let shapeCache=null;
function shapePts(){
  if(shapeCache)return shapeCache;const P=[];
  if(T.shape==='heart'){
    for(const sc of[1,0.62])for(let i=0;i<(sc===1?64:36);i++){const t=i/(sc===1?64:36)*6.283;P.push([Math.pow(Math.sin(t),3)*16/17*sc,(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/17*sc+0.1]);}
  }else if(T.shape==='snow'){
    for(let k=0;k<6;k++){const a=k*1.0472+1.5708,dx=Math.cos(a),dy=Math.sin(a);
      for(let j=1;j<=9;j++){P.push([dx*j/9,dy*j/9]);
        if(j===4||j===6||j===8)for(const sg of[-1,1]){const b=a+sg*0.96;for(let m=1;m<=(j===8?1:j===6?2:3);m++)P.push([dx*j/9+Math.cos(b)*m*0.11,dy*j/9+Math.sin(b)*m*0.11]);}
      }}
  }else{
    const V=[];for(let i=0;i<10;i++){const a=1.5708+i*0.62832,r=i%2?0.42:1;V.push([Math.cos(a)*r,Math.sin(a)*r]);}
    for(let i=0;i<10;i++){const a=V[i],b=V[(i+1)%10];for(let j=0;j<8;j++)P.push([lerp(a[0],b[0],j/8),lerp(a[1],b[1],j/8)]);}
    for(let i=0;i<10;i+=2)for(let j=1;j<4;j++)P.push([V[i][0]*j/4,V[i][1]*j/4]);
  }
  return shapeCache=P;
}
function shapeBurst(x,y,z,scale){
  const P=shapePts(),dg=2.4,c0=any(FXC);
  for(const q of P){const vx=q[0]*scale*dg,vy=q[1]*scale*dg;
    emit(x,y,z,cam.r[0]*vx+cam.u[0]*vy,cam.r[1]*vx+cam.u[1]*vy,cam.r[2]*vx+cam.u[2]*vy,rr(1.5,2.1),0.3,Math.random()<0.7?c0:any(FXC),T.kind,0.22,dg);}
  burst(x,y,z,26,3.2,FXC,1,1.0,0.2);
  emit(x,y,z,0,0,0,0.45,4.5,WHITE,0,0,0);
}
const emitters=[];
function spawnMeteor(){
  const dir=Math.random()<0.5?1:-1;const p=v2w(rr(0.15,0.85),rr(0.86,1.02),60);const sx=dir*rr(14,22),sy=-rr(7,11);
  emitters.push({x:p[0],y:p[1],z:p[2],vx:cam.r[0]*sx+cam.u[0]*sy,vy:cam.r[1]*sx+cam.u[1]*sy,vz:cam.r[2]*sx+cam.u[2]*sy,life:rr(0.9,1.3),rate:110,size:0.55,head:1.9});
}
function updEmitters(dt){
  for(let i=emitters.length-1;i>=0;i--){const e=emitters[i];e.life-=dt;if(e.life<=0){emitters.splice(i,1);continue;}
    e.x+=e.vx*dt;e.y+=e.vy*dt;e.z+=e.vz*dt;
    const n=Math.max(1,Math.round(e.rate*dt));
    for(let j=0;j<n;j++)emit(e.x+rr(-0.1,0.1),e.y+rr(-0.1,0.1),e.z,e.vx*0.05,e.vy*0.05,e.vz*0.05,rr(0.4,0.8),e.size*rr(0.5,1),Math.random()<0.5?WHITE:any(FXC),0,0,0);
    dpush(e.x,e.y,e.z,WHITE,clamp(e.life*3,0,1),e.head,1);
  }
}

// ---------- 画驯鹿、圣诞老人、礼物、松树
const mkC=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
function el(c,x,y,rx,ry,rot,fill){c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,rot||0,0,6.2832);c.fill();}
function ln(c,pts,w,stroke){c.strokeStyle=stroke;c.lineWidth=w;c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.stroke();}
function rrect(c,x,y,w,h,r,fill){c.fillStyle=fill;c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fill();}
const LEGS=[
  [[84,165,82,200,84,236],[100,168,102,202,100,236],[142,168,144,202,142,236],[158,165,158,200,160,236]],
  [[84,165,60,188,30,200],[98,168,72,196,46,214],[146,166,176,186,206,190],[158,165,186,194,214,204]],
  [[86,168,104,198,92,226],[100,168,122,196,112,226],[144,168,128,198,146,222],[158,165,146,196,166,218]]
];
function drawDeer(c,ox,oy,s,pose,D){
  c.save();c.translate(ox,oy);c.scale(s,s);c.lineCap='round';c.lineJoin='round';
  const L=LEGS[pose];
  const leg=(p,col)=>{ln(c,p,13,col);el(c,p[4],p[5],7.5,7,0,D.hoof);};
  leg(L[0],D.dark);leg(L[2],D.dark);
  el(c,60,132,12,9,0,D.light);
  const g=c.createLinearGradient(0,112,0,186);g.addColorStop(0,D.body);g.addColorStop(1,D.dark);
  el(c,120,148,60,36,0,g);
  el(c,120,168,40,12,0,D.light);
  [[95,128],[112,122],[130,126],[104,140],[122,136]].forEach(p=>el(c,p[0],p[1],4,4,0,D.light));
  leg(L[1],D.body);leg(L[3],D.body);
  ln(c,[160,140,186,96],30,D.body);
  el(c,170,60,16,8,-0.6,D.body);el(c,170,60,9,4,-0.6,D.light);
  ln(c,[186,56,180,36,176,14],6,D.antler);ln(c,[181,38,162,26],6,D.antler);ln(c,[178,24,192,10],6,D.antler);
  ln(c,[202,54,208,34,212,12],6,D.antler);ln(c,[207,36,226,26],6,D.antler);ln(c,[210,22,200,6],6,D.antler);
  el(c,196,80,34,28,0,D.body);
  el(c,222,92,20,15,0,D.light);
  el(c,190,93,7,6,0,'rgba(255,140,170,0.55)');
  el(c,204,74,5,5.5,0,'#2b1d33');el(c,206,72,1.9,1.9,0,'#fff');
  el(c,238,86,9.5,9.5,0,D.nose);el(c,235,83,3,3,0,'rgba(255,255,255,0.75)');
  ln(c,[156,119,190,104],13,D.scarf);ln(c,[162,121,152,152],11,D.scarf);
  c.restore();
}
function drawSleigh(c,ox,oy,s,S){
  c.save();c.translate(ox,oy);c.scale(s,s);c.lineCap='round';c.lineJoin='round';
  el(c,92,112,44,46,0,S.sack);el(c,80,100,20,22,0,'rgba(255,255,255,0.12)');
  rrect(c,52,50,34,30,5,S.gift1);rrect(c,65,50,8,30,0,'#fff');
  rrect(c,104,40,30,30,5,S.gift2);rrect(c,115,40,8,30,0,S.trim);
  el(c,196,130,40,46,0,S.suit);
  rrect(c,190,92,12,74,6,'#fff');
  rrect(c,157,134,78,12,3,'#2a2030');rrect(c,189,131,14,18,3,'#ffd76a');
  ln(c,[222,112,256,74],17,S.suit);el(c,258,72,10,10,0,'#fff');el(c,265,62,9,9,0,S.mitten);
  el(c,204,72,22,22,0,'#ffd9c2');
  el(c,208,93,25,20,0,'#fff');el(c,189,84,10,11,0,'#fff');el(c,225,83,10,11,0,'#fff');
  el(c,215,74,5,4.5,0,'#ff9a9a');el(c,210,66,2.7,3,0,'#2a2030');
  c.fillStyle=S.suit;c.beginPath();c.moveTo(182,62);c.quadraticCurveTo(186,26,214,29);c.quadraticCurveTo(228,32,227,58);c.closePath();c.fill();
  c.beginPath();c.moveTo(192,34);c.quadraticCurveTo(166,18,150,46);c.quadraticCurveTo(170,38,188,54);c.closePath();c.fill();
  el(c,150,47,9.5,9.5,0,'#fff');ln(c,[183,61,228,57],12,'#fff');
  c.fillStyle=S.sleigh;c.beginPath();c.moveTo(36,100);c.quadraticCurveTo(36,196,104,200);c.lineTo(250,200);c.quadraticCurveTo(304,200,308,146);c.quadraticCurveTo(309,122,290,122);c.quadraticCurveTo(288,158,250,160);c.lineTo(118,160);c.quadraticCurveTo(76,158,66,100);c.closePath();c.fill();
  c.strokeStyle=S.trim;c.lineWidth=5;c.beginPath();c.moveTo(36,100);c.lineTo(66,100);c.quadraticCurveTo(76,158,118,160);c.lineTo(250,160);c.quadraticCurveTo(288,158,290,122);c.stroke();
  for(let i=0;i<5;i++){const a=i*1.2566-1.5708,b=a+0.6283;if(i===0){c.fillStyle=S.trim;c.beginPath();}c.lineTo(178+Math.cos(a)*15,181+Math.sin(a)*15);c.lineTo(178+Math.cos(b)*6.5,181+Math.sin(b)*6.5);if(i===4){c.closePath();c.fill();}}
  ln(c,[100,200,100,232],5,S.trim);ln(c,[240,200,240,232],5,S.trim);
  c.strokeStyle=S.trim;c.lineWidth=6;c.beginPath();c.moveTo(30,214);c.quadraticCurveTo(30,232,50,232);c.lineTo(262,232);c.quadraticCurveTo(312,232,316,196);c.stroke();
  c.restore();
}
function drawGift(c,G){
  rrect(c,22,54,84,60,7,G[0]);rrect(c,22,54,84,14,0,'rgba(0,0,0,0.12)');
  rrect(c,15,38,98,24,7,G[1]);
  rrect(c,56,38,16,76,0,G[2]);
  el(c,47,30,18,11,0.5,G[2]);el(c,81,30,18,11,-0.5,G[2]);el(c,47,30,8,4.5,0.5,'rgba(0,0,0,0.14)');el(c,81,30,8,4.5,-0.5,'rgba(0,0,0,0.14)');
  el(c,64,35,8,7,0,G[2]);
  rrect(c,28,74,8,32,4,'rgba(255,255,255,0.28)');
}
function drawPine(c,P){
  c.fillStyle='#2a1c24';c.fillRect(58,214,12,36);
  for(let i=0;i<4;i++){const top=14+i*46,bot=top+86,hw=26+i*11;
    c.fillStyle=P[0];c.beginPath();c.moveTo(64,top);c.lineTo(64-hw,bot);c.lineTo(64+hw,bot);c.closePath();c.fill();
    c.fillStyle=P[1];c.beginPath();c.moveTo(64,top);c.lineTo(64-hw*0.5,top+43);c.quadraticCurveTo(64-hw*0.25,top+33,64,top+46);c.quadraticCurveTo(64+hw*0.25,top+33,64+hw*0.5,top+43);c.closePath();c.fill();}
}
function glowed(src,color,blur){const c=mkC(src.width,src.height),x=c.getContext('2d');x.shadowColor=color;x.shadowBlur=blur;x.drawImage(src,0,0);x.shadowBlur=blur*0.4;x.drawImage(src,0,0);return c;}
function tex(c){
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;
}
const deerTex=[0,1,2].map(p=>{const a=mkC(256,256);drawDeer(a.getContext('2d'),12,20,0.9,p,T.deer);return tex(glowed(a,T.deer.glow,14));});
const teamTex=[[1,2,1],[2,1,2]].map(poses=>{
  const a=mkC(1024,256),c=a.getContext('2d');c.lineCap='round';
  poses.forEach((p,i)=>{const ox=300+i*232,oy=28+(i%2?10:-6);c.strokeStyle=T.sleigh.trim;c.lineWidth=3;c.beginPath();c.moveTo(264,142);c.quadraticCurveTo((264+ox+135)/2,170,ox+135,oy+100);c.stroke();});
  drawSleigh(c,6,22,0.86,T.sleigh);
  poses.forEach((p,i)=>drawDeer(c,300+i*232,28+(i%2?10:-6),0.82,p,T.deer));
  return tex(glowed(a,T.deer.glow,12));
});
const giftTex=T.gifts.map(G=>{const a=mkC(128,128);drawGift(a.getContext('2d'),G);return tex(glowed(a,'rgba(255,255,255,0.75)',9));});
const pineTex=(()=>{const a=mkC(128,256);drawPine(a.getContext('2d'),T.pine);return tex(a);})();

// ---------- 场景物件
const pines=[];for(let i=0;i<22;i++){const a=i/22*6.283+rr(-0.1,0.1),r=rr(17,30),h=rr(4.2,7.6);pines.push({x:Math.sin(a)*r,z:Math.cos(a)*r,h});}
const deers=[{th:0.8,r:5.6},{th:-0.8,r:5.6}].map(d=>Object.assign(d,{hh:1.35,run:0,dirn:1,th0:d.th,hop:0,hopT:rr(3,7),flip:1,lastSx:null,y:0,x:0,z:0,pose:0}));
const gifts=[];const drops=[];
function giftSpot(){
  for(let k=0;k<12;k++){const a=Math.random()*6.283,r=rr(2.7,4.7),x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(gifts.every(g=>Math.hypot(g.x-x,g.z-z)>1.05))return[x,z];}
  const a=Math.random()*6.283;return[Math.sin(a)*3.6,Math.cos(a)*3.6];
}
function addGift(x,z,ti){const g={x,z,hh:rr(0.42,0.62),tex:ti===undefined?(Math.random()*giftTex.length)|0:ti,pop:0,state:0,t:0,ph:Math.random()*6};gifts.push(g);return g;}
for(let i=0;i<7;i++){const s=giftSpot();addGift(s[0],s[1],i%giftTex.length).pop=1;}
const santa={on:false,t:0,dir:1,dur:11,dropAt:[],pos:[0,0,0],next:1e9};
const BLESS=['愿你今年的心愿，都有回音','平安喜乐，万事胜意','愿雪落下的每个夜晚，都有人等你回家','新的一年，所求皆如愿','愿你被这个冬天温柔以待','好运正在派送中，请注意查收','愿所有美好，如期而至','今晚的星星，都为你亮着'];

// ---------- 声音
let AC=null,musicBus=null,sfxBus=null,musicOn=true,nIdx=0,nTime=0;const pulses=[];
const SONGS={
  silent:{u:0.3,tr:12,n:[[67,3],[69,1],[67,2],[64,6],[67,3],[69,1],[67,2],[64,6],[74,4],[74,2],[71,6],[72,4],[72,2],[67,6],[69,4],[69,2],[72,3],[71,1],[69,2],[67,3],[69,1],[67,2],[64,6],[69,4],[69,2],[72,3],[71,1],[69,2],[67,3],[69,1],[67,2],[64,6],[74,4],[74,2],[77,3],[74,1],[71,2],[72,6],[76,6],[72,3],[67,1],[64,2],[67,3],[65,1],[62,2],[60,6],[0,6]]},
  jingle:{u:0.19,tr:12,n:[[64,2],[64,2],[64,4],[64,2],[64,2],[64,4],[64,2],[67,2],[60,3],[62,1],[64,8],[65,2],[65,2],[65,3],[65,1],[65,2],[64,2],[64,2],[64,1],[64,1],[64,2],[62,2],[62,2],[64,2],[62,4],[67,4],[64,2],[64,2],[64,4],[64,2],[64,2],[64,4],[64,2],[67,2],[60,3],[62,1],[64,8],[65,2],[65,2],[65,3],[65,1],[65,2],[64,2],[64,2],[64,1],[64,1],[67,2],[67,2],[65,2],[62,2],[60,8],[0,4]]},
  wish:{u:0.21,tr:12,n:[[62,2],[67,2],[67,1],[69,1],[67,1],[66,1],[64,2],[64,2],[64,2],[69,2],[69,1],[71,1],[69,1],[67,1],[66,2],[62,2],[62,2],[71,2],[71,1],[72,1],[71,1],[69,1],[67,2],[64,2],[62,1],[62,1],[64,2],[69,2],[66,2],[67,4],[62,2],[67,2],[67,2],[67,2],[66,4],[66,2],[67,2],[66,2],[64,2],[62,4],[69,2],[71,2],[69,2],[67,2],[74,2],[62,2],[62,1],[62,1],[64,2],[69,2],[66,2],[67,4],[0,4]]}
};
const SONG=SONGS[T.song];
const mtof=m=>440*Math.pow(2,(m-69)/12);
const PENTA=[72,74,76,79,81,84,86,88,91];
function initAudio(){
  if(AC)return;const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  try{AC=new C();}catch(e){AC=null;return;}
  const comp=AC.createDynamicsCompressor();comp.connect(AC.destination);
  const master=AC.createGain();master.gain.value=0.55;master.connect(comp);
  const dl=AC.createDelay(1);dl.delayTime.value=0.33;const fb=AC.createGain();fb.gain.value=0.3;const wet=AC.createGain();wet.gain.value=0.3;
  master.connect(dl);dl.connect(fb);fb.connect(dl);dl.connect(wet);wet.connect(comp);
  musicBus=AC.createGain();musicBus.connect(master);sfxBus=AC.createGain();sfxBus.gain.value=0.9;sfxBus.connect(master);
  nTime=AC.currentTime+0.8;setInterval(tick,90);
}
function bell(f,when,vol,dur,bus){
  if(!AC)return;const t=Math.max(when||0,AC.currentTime);const g=AC.createGain();
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+0.006);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);g.connect(bus||sfxBus);
  [[1,1],[2,0.3],[4.02,0.12]].forEach(m=>{if(f*m[0]>18000)return;const o=AC.createOscillator();o.type='sine';o.frequency.value=f*m[0];const og=AC.createGain();og.gain.value=m[1];o.connect(og);og.connect(g);o.start(t);o.stop(t+dur+0.05);});
}
function jingle(when){[4186,5274,6645].forEach((f,i)=>bell(f*(1+(Math.random()-0.5)*0.02),when+i*0.012,0.045,0.12));}
function arp(notes,gap,vol){if(!AC)return;notes.forEach((m,i)=>bell(mtof(m),AC.currentTime+i*gap,vol||0.2,1.6));}
function tick(){
  if(!AC||!musicOn||AC.state!=='running')return;
  if(nTime<AC.currentTime)nTime=AC.currentTime+0.05;
  while(nTime<AC.currentTime+0.3){const nt=SONG.n[nIdx];
    if(nt[0]){bell(mtof(nt[0]+SONG.tr),nTime,0.2,Math.max(1.3,nt[1]*SONG.u*1.7),musicBus);if(nt[1]>=4)bell(mtof(nt[0]+SONG.tr-12),nTime,0.07,2.2,musicBus);pulses.push(nTime);}
    nTime+=nt[1]*SONG.u;nIdx=(nIdx+1)%SONG.n.length;}
}

// ---------- 状态
let gHold=false,started=false,time=0,last=0,bloom=1,holding=false,floatMode=false,pulse=0,waveY=-99,waveOn=false,starFlash=0,dim=1,wish=null,riseAcc=0,meteorT=rr(3,6);
const toastEl=$('#toast');let toastTimer=0;
function toast(s,ms){toastEl.textContent=s;toastEl.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('on'),ms||2600);}
function startWave(){waveY=STAR[1]+1;waveOn=true;}
function startSanta(){
  if(santa.on)return;santa.on=true;santa.t=0;santa.dir=-santa.dir;santa.dropAt=[0.36,0.46,0.56,0.66];
  if(AC)for(let k=0;k<24;k++)jingle(AC.currentTime+0.2+k*0.42);
  toast('圣诞老人和驯鹿来啦',2200);
}
function santaUV(t){const mu=moonUV[0],mv=moonUV[1];const u=santa.dir>0?lerp(-0.32,1.32,t):lerp(1.32,-0.32,t);return[u,mv+0.012-0.22*(u-mu)*(u-mu)+0.012*Math.sin(t*38)];}
let moonUV=[0.72,0.71];
function makeWish(text){
  text=(text||'').trim()||'圣诞快乐';
  const c=mkC(900,220),x=c.getContext('2d');let fs=150;const font=s=>`700 ${s}px "Noto Serif SC","Songti SC","STSong","Microsoft YaHei",serif`;
  x.font=font(fs);const w=x.measureText(text).width;if(w>840){fs=fs*840/w;x.font=font(fs);}
  x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.fillText(text,450,112);
  const d=x.getImageData(0,0,900,220).data;let pts=[];const st=MOBILE?4:3;
  for(let y=0;y<220;y+=st)for(let xx=0;xx<900;xx+=st)if(d[(y*900+xx)*4+3]>120)pts.push({lx:(xx-450)/450,ly:(112-y)/450});
  const max=MOBILE?1100:1900;if(pts.length>max){for(let i=pts.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;const t=pts[i];pts[i]=pts[j];pts[j]=t;}pts.length=max;}
  pts.forEach(p=>{const a=Math.random()*6.283,r=rr(1,7);p.sx=Math.cos(a)*r;p.sy=rr(0.5,11);p.sz=Math.sin(a)*r;p.dl=Math.random()*0.5;p.ph=Math.random()*6.283;p.c=Math.random()<0.55?WHITE:any(FXC);});
  wish={pts,t:0,done:false};arp([72,76,79,84],0.11,0.16);
}
function updWish(dt){
  if(!wish)return;wish.t+=dt;const t=wish.t,TI=1.3,THOLD=3.2,TO=1.9;
  const D=Math.max(6,cam.dist-5);const S=Math.min(TANF*D*aspect*0.82,7.5);
  const cx=cam.eye[0]+cam.f[0]*D+cam.u[0]*0.6,cy=cam.eye[1]+cam.f[1]*D+cam.u[1]*0.6,cz=cam.eye[2]+cam.f[2]*D+cam.u[2]*0.6;
  const ko=clamp((t-TI-THOLD)/TO,0,1);
  for(const p of wish.pts){
    const tx=cx+cam.r[0]*p.lx*S+cam.u[0]*p.ly*S,ty=cy+cam.r[1]*p.lx*S+cam.u[1]*p.ly*S,tz=cz+cam.r[2]*p.lx*S+cam.u[2]*p.ly*S;
    let x,y,z,a=1;
    if(ko<=0){let k=clamp((t-p.dl)/TI,0,1);k=1-Math.pow(1-k,3);x=lerp(p.sx,tx,k);y=lerp(p.sy,ty,k);z=lerp(p.sz,tz,k);a=0.35+0.65*k;
      const sh=Math.sin(time*3+p.ph)*0.03;x+=cam.u[0]*sh;y+=cam.u[1]*sh;z+=cam.u[2]*sh;}
    else{const k2=clamp(ko*1.25-p.dl*0.5,0,1),k=k2*k2*k2,rad=Math.sin(3.1416*k2)*1.6,an=k2*7+p.ph;
      const ox=Math.cos(an)*rad,oy=Math.sin(an)*rad;
      x=lerp(tx,STAR[0],k)+cam.r[0]*ox+cam.u[0]*oy;y=lerp(ty,STAR[1],k)+cam.r[1]*ox+cam.u[1]*oy;z=lerp(tz,STAR[2],k)+cam.r[2]*ox+cam.u[2]*oy;a=1-k*0.5;}
    dpush(x,y,z,p.c,a,0.17+0.05*Math.sin(time*5+p.ph),0);
  }
  if(ko>=1&&!wish.done){wish.done=true;wish=null;starFlash=1;startWave();burst(STAR[0],STAR[1],STAR[2],70,5,FXC,T.kind,1.6,0.3);arp([72,76,79,84,88],0.09,0.2);for(let i=0;i<4;i++)setTimeout(spawnMeteor,i*260);toast('心愿已送到树顶的星星上',2800);}
}

// ---------- 交互
function hit(x,y){
  let best=null;
  if(bloom<0.35){
    const s=proj(STAR[0],STAR[1],STAR[2]);
    if(s&&Math.hypot(s[0]-x,s[1]-y)<Math.max(30,0.9*ppu/s[2]))return{type:'star'};
    for(const o of ornaments){const p=proj(o.x,o.y,o.z);if(!p)continue;const d=Math.hypot(p[0]-x,p[1]-y);
      if(d<Math.max(15,0.3*ppu/p[2])&&(!best||p[2]<best.w))best={type:'orn',o,w:p[2]};}
    if(best)return best;
  }
  for(const d of deers){const p=proj(d.x,d.y+d.hh*0.87,d.z);if(!p)continue;const s=d.hh*ppu/p[2];
    if(Math.abs(p[0]-x)<s*0.8&&Math.abs(p[1]-y)<s*0.85&&(!best||p[2]<best.w))best={type:'deer',d,w:p[2]};}
  for(const g of gifts){if(g.state||g.pop<0.8)continue;const p=proj(g.x,g.hh*0.8,g.z);if(!p)continue;const s=g.hh*ppu/p[2];
    if(Math.abs(p[0]-x)<s*0.85&&Math.abs(p[1]-y)<s*0.85&&(!best||p[2]<best.w))best={type:'gift',g,w:p[2]};}
  return best;
}
function onClick(x,y){
  const h=hit(x,y);
  if(!h){const p=v2w(x/W,1-y/H,cam.dist);if(p[1]<0.4)p[1]=0.4;shapeBurst(p[0],p[1],p[2],rr(1.5,2.1));bell(mtof(PENTA[clamp(Math.round((1-y/H)*8),0,8)]),0,0.2,1.6);return;}
  if(h.type==='star'){starFlash=1;startWave();arp([72,76,79,84],0.1,0.2);burst(STAR[0],STAR[1],STAR[2],50,4.5,FXC,T.kind,1.4,0.28);for(let i=0;i<5;i++)setTimeout(spawnMeteor,i*220);}
  else if(h.type==='orn'){const o=h.o;bell(mtof(PENTA[o.i%PENTA.length]),0,0.24,1.8);burst(o.x,o.y,o.z,26,2.6,[o.c,WHITE],T.kind,1.1,0.22);emit(o.x,o.y,o.z,0,0,0,0.5,2.6,o.c,0,0,0);pulse=1;}
  else if(h.type==='deer'){const d=h.d;if(d.run<=0){d.run=1e-4;d.th0=d.th;d.dirn=-d.dirn;if(AC)for(let k=0;k<9;k++)jingle(AC.currentTime+k*0.4);burst(d.x,d.y+1.6,d.z,24,2.4,[NOSEC,WHITE],T.kind,1.1,0.24);}}
  else if(h.type==='gift'){const g=h.g;g.state=1;g.t=0;burst(g.x,g.hh*1.2,g.z,60,4.2,FXC,T.kind,1.7,0.3);emit(g.x,g.hh,g.z,0,0,0,0.5,4,WHITE,0,0,0);arp([76,79,84,88],0.08,0.18);toast(any(BLESS),3200);}
}
const ptrs=new Map();let down=null,holdTimer=0,pinch0=0,dist0=0,lastHover=0,lastTrail=[0,0];
function trail(x,y){
  if(Math.hypot(x-lastTrail[0],y-lastTrail[1])<10)return;lastTrail=[x,y];
  const p=v2w(x/W,1-y/H,Math.max(4,cam.dist-2));
  for(let i=0;i<2;i++)emit(p[0]+rr(-0.12,0.12),p[1]+rr(-0.12,0.12),p[2],rr(-0.3,0.3),rr(-0.1,0.5),rr(-0.3,0.3),rr(0.7,1.3),rr(0.16,0.34),any(FXC),Math.random()<0.5?T.kind:1,0.9,1);
}
cv.addEventListener('pointerdown',e=>{
  if(!started)return;try{cv.setPointerCapture(e.pointerId);}catch(_){}
  ptrs.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptrs.size===1){down={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,t:performance.now(),moved:false};clearTimeout(holdTimer);holdTimer=setTimeout(()=>{if(down&&!down.moved)holding=true;},260);cv.style.cursor='grabbing';}
  else if(ptrs.size===2){down=null;holding=false;clearTimeout(holdTimer);const a=[...ptrs.values()];pinch0=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);dist0=cam.tdist;}
});
cv.addEventListener('pointermove',e=>{
  if(!started)return;
  if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptrs.size===2){const a=[...ptrs.values()];const d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);if(pinch0>0){cam.tdist=clamp(dist0*pinch0/Math.max(20,d),11,40);userZoom=true;}return;}
  trail(e.clientX,e.clientY);
  if(down){const dx=e.clientX-down.lx,dy=e.clientY-down.ly;down.lx=e.clientX;down.ly=e.clientY;
    if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>7)down.moved=true;
    if(down.moved||holding){cam.tyaw-=dx*0.006;cam.tpitch=clamp(cam.tpitch+dy*0.003,-0.22,0.5);}
  }else{const n=performance.now();if(n-lastHover>70){lastHover=n;cv.style.cursor=hit(e.clientX,e.clientY)?'pointer':'grab';}}
});
function up(e){
  ptrs.delete(e.pointerId);clearTimeout(holdTimer);
  if(down&&ptrs.size===0){if(!down.moved&&!holding&&performance.now()-down.t<420)onClick(e.clientX,e.clientY);down=null;}
  if(ptrs.size===0){holding=false;cv.style.cursor='grab';}
}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('wheel',e=>{e.preventDefault();cam.tdist=clamp(cam.tdist*Math.exp(e.deltaY*0.001),11,40);userZoom=true;},{passive:false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
$('#bSanta').onclick=startSanta;
$('#bMode').onclick=()=>{floatMode=!floatMode;$('#bMode').textContent=floatMode?'🎄 圣诞树模式':'✦ 星光漂浮模式';};
$('#bMusic').onclick=()=>{musicOn=!musicOn;$('#bMusic').textContent=musicOn?'♪ 音乐 开':'♪ 音乐 关';if(AC&&musicBus)musicBus.gain.setTargetAtTime(musicOn?1:0,AC.currentTime,0.08);if(musicOn&&AC)nTime=AC.currentTime+0.1;};
const wishIn=$('#wishIn');
const doWish=()=>{if(wish)return;makeWish(wishIn.value);wishIn.value='';wishIn.blur();};
$('#bWish').onclick=doWish;wishIn.addEventListener('keydown',e=>{if(e.key==='Enter')doWish();});
const sw=$('#sw');
THEMES.forEach(l=>{const a=document.createElement('a');a.href='?theme='+encodeURIComponent(l.id);a.title=l.name;a.style.background='linear-gradient(135deg,'+l.acc+' 50%,'+l.acc2+' 50%)';if(l===T)a.className='cur';sw.appendChild(a);});
function begin(){
  if(started)return;started=true;initAudio();if(AC&&AC.state==='suspended')AC.resume();
  document.body.classList.add('started');arp([72,76,79,84,88],0.12,0.18);santa.next=time+4;startWave();
}
$('#intro').addEventListener('click',begin);
// 倒计时
const cd=$('#cd');
function updCd(){
  const n=new Date();let y=n.getFullYear();let x=new Date(y,11,25);
  if(n.getMonth()===11&&n.getDate()===25){cd.innerHTML='<span>今天就是圣诞节</span>';return;}
  if(n>x)x=new Date(y+1,11,25);
  let s=Math.floor((x-n)/1000);const d=Math.floor(s/86400);s-=d*86400;const h=Math.floor(s/3600);s-=h*3600;const m=Math.floor(s/60);s-=m*60;const p=v=>String(v).padStart(2,'0');
  cd.innerHTML='<i>距圣诞节</i><span>'+d+' 天</span><span>'+p(h)+' 时</span><span>'+p(m)+' 分</span><span>'+p(s)+' 秒</span>';
}
updCd();setInterval(updCd,1000);

// ---------- 每帧更新
const bbs=[];
function bbPush(tx,x,y,z,hw,hh,flip,rot,alpha,tint,view){bbs.push({tx,x,y,z,hw,hh,flip,rot,alpha,tint,view,d:(x-cam.eye[0])*cam.f[0]+(y-cam.eye[1])*cam.f[1]+(z-cam.eye[2])*cam.f[2]});}
function update(dt){
  const bt=(started&&(holding||floatMode||gHold))?1:(started?0:1);
  bloom+=(bt-bloom)*(1-Math.exp(-dt*(bt>bloom?3.2:2.2)));
  if(AC){while(pulses.length&&pulses[0]<=AC.currentTime){pulses.shift();pulse=1;}}
  pulse*=Math.exp(-dt*5);starFlash*=Math.exp(-dt*2.2);
  dim+=((wish&&wish.t>0.6?0.3:1)-dim)*(1-Math.exp(-dt*4));
  if(waveOn){waveY-=dt*8;if(waveY<-3){waveOn=false;waveY=-99;}}
  moonUV=aspect<0.8?[0.72,0.72]:[0.72,0.71];
  // 环境粒子
  riseAcc+=dt*T.rise.rate*Q;
  while(riseAcc>1){riseAcc-=1;const a=Math.random()*6.283,r=rr(1.5,10);
    emit(Math.sin(a)*r,0.15,Math.cos(a)*r,rr(-0.15,0.15),rr(0.5,1.1),rr(-0.15,0.15),rr(4,7),rr(T.rise.size*0.6,T.rise.size*1.2),any(FXC),T.rise.kind,-0.04,0.25);}
  if(started){meteorT-=dt;if(meteorT<=0){meteorT=rr(T.meteor*0.6,T.meteor*1.4);spawnMeteor();}
    if(time>santa.next){santa.next=time+rr(40,55);startSanta();}}
  // 树顶星光
  if(starFlash>0.02)dpush(STAR[0],STAR[1],STAR[2],STARC,starFlash,7+starFlash*5,0);
  // 驯鹿
  for(const d of deers){
    if(d.run>0){d.run+=dt/3.8;const k=Math.min(1,d.run),e=k*k*(3-2*k);d.th=d.th0+d.dirn*6.2832*e;d.y=Math.abs(Math.sin(k*31.4))*0.5;d.pose=1+((time*7|0)&1);
      d.x=Math.sin(d.th)*d.r;d.z=Math.cos(d.th)*d.r;
      for(let i=0;i<2;i++)emit(d.x+rr(-0.3,0.3),0.2+rr(0,0.5),d.z+rr(-0.3,0.3),rr(-0.4,0.4),rr(0.3,1.2),rr(-0.4,0.4),rr(0.6,1.2),rr(0.16,0.3),any(FXC),Math.random()<0.5?T.kind:1,0.3,0.8);
      if(k>=1){d.run=0;d.th=d.th0;d.pose=0;d.y=0;d.lastSx=null;}
    }else{d.hopT-=dt;if(d.hopT<=0){d.hopT=rr(5,11);d.hop=1;}
      if(d.hop>0){d.hop-=dt*2.2;d.y=Math.sin(Math.max(0,d.hop)*3.1416)*0.35;}else d.y=0;d.pose=0;
      d.x=Math.sin(d.th)*d.r;d.z=Math.cos(d.th)*d.r;}
    const sp=proj(d.x,1,d.z),sc=proj(0,1,0);
    if(sp){if(d.run>0){if(d.lastSx!==null&&Math.abs(sp[0]-d.lastSx)>0.4)d.flip=sp[0]>d.lastSx?1:-1;d.lastSx=sp[0];}else if(sc)d.flip=sp[0]<sc[0]?1:-1;}
    const br=1+Math.sin(time*1.6+d.th)*0.012;
    bbPush(deerTex[d.pose],d.x,d.y+d.hh*0.87*br,d.z,d.hh,d.hh*br,d.flip,0,1,1,false);
    const nx=0.767*d.hh*d.flip,ny=d.y+d.hh*0.87+0.239*d.hh;
    dpush(d.x+cam.r[0]*nx-cam.f[0]*0.2,ny,d.z+cam.r[2]*nx-cam.f[2]*0.2,NOSEC,0.9,0.55+0.2*Math.sin(time*4+d.th),0);
  }
  // 礼物
  for(let i=gifts.length-1;i>=0;i--){const g=gifts[i];let sc=1,al=1;
    if(g.state===1){g.t+=dt;sc=1+g.t*1.2;al=clamp(1-g.t*2.4,0,1);if(g.t>0.45){gifts.splice(i,1);setTimeout(()=>{if(gifts.length<12){const s=giftSpot();addGift(s[0],s[1]);}},5000);continue;}}
    else if(g.pop<1){g.pop=Math.min(1,g.pop+dt*2.2);const k=g.pop;sc=k<0.7?k/0.7*1.18:lerp(1.18,1,(k-0.7)/0.3);}
    const bob=1+Math.sin(time*2+g.ph)*0.02;
    bbPush(giftTex[g.tex],g.x,g.hh*0.8*sc*bob,g.z,g.hh*sc,g.hh*sc*bob,1,Math.sin(time*1.3+g.ph)*0.03,al,1,false);}
  // 空投礼物
  for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.t+=dt/d.dur;const k=Math.min(1,d.t),e=k*k*(3-2*k);
    const x=lerp(d.sx,d.tx,e),z=lerp(d.sz,d.tz,e),y=lerp(d.sy,0.5,e)+Math.sin(k*3.1416)*2.5;
    const s=lerp(1.15,0.5,e);
    bbPush(giftTex[d.tex],x,y,z,s,s,1,Math.sin(time*6+i)*0.25,1,1.2,false);
    for(let j=0;j<2;j++)emit(x+rr(-0.2,0.2),y+rr(-0.2,0.2),z+rr(-0.2,0.2),rr(-0.3,0.3),rr(0,0.6),rr(-0.3,0.3),rr(0.5,1),rr(0.2,0.4)*lerp(2,1,e),any(FXC),Math.random()<0.5?T.kind:1,0.4,0.6);
    if(k>=1){drops.splice(i,1);if(gifts.length>=12){const idx=gifts.findIndex(g=>!g.state);if(idx>=0)gifts.splice(idx,1);}
      const g=addGift(d.tx,d.tz,d.tex);g.hh=0.52;burst(d.tx,0.5,d.tz,34,3.2,FXC,T.kind,1.3,0.26);bell(mtof(any(PENTA)),0,0.2,1.6);}}
  // 圣诞老人
  if(santa.on){santa.t+=dt/santa.dur;const t=santa.t;
    if(t>=1){santa.on=false;}else{
      const D=40,uv=santaUV(t),uv2=santaUV(t+0.004);const p=v2w(uv[0],uv[1],D);santa.pos=p;
      const ty=TANF*D,tx=ty*aspect;const hw=Math.min(Math.max(tx*0.38,ty*0.3),ty*0.56),hh=hw/4;
      const dx=(uv2[0]-uv[0])*tx,dy=(uv2[1]-uv[1])*ty;const rot=santa.dir>0?Math.atan2(dy,dx):-Math.atan2(dy,-dx);
      bbPush(teamTex[(time*7|0)&1],p[0],p[1],p[2],hw,hh,santa.dir,rot,1,1,true);
      const bx=-santa.dir*hw*0.85;
      for(let j=0;j<3;j++)emit(p[0]+cam.r[0]*bx+rr(-0.4,0.4),p[1]+rr(-0.5,0.3)-hh*0.3,p[2]+cam.r[2]*bx,rr(-0.5,0.5),rr(-1.2,0.2),rr(-0.5,0.5),rr(1.0,2.0),rr(0.28,0.62),any(FXC),Math.random()<0.5?T.kind:1,0.5,0.4);
      if(santa.dropAt.length&&t>santa.dropAt[0]){santa.dropAt.shift();const s=giftSpot();drops.push({sx:p[0],sy:p[1],sz:p[2],tx:s[0],tz:s[1],t:0,dur:2.6,tex:(Math.random()*giftTex.length)|0});}
    }}
  for(const p of pines){const dd=(p.x-cam.eye[0])*cam.f[0]+(p.z-cam.eye[2])*cam.f[2];const al=clamp((dd-cam.dist*0.75)/6,0,1);if(al>0.02)bbPush(pineTex,p.x,p.h*0.5,p.z,p.h*0.25,p.h*0.5,1,0,al,0.62,false);}
  updEmitters(dt);updWish(dt);updParticles(dt);
}
function drawPts(buf,n,mode){bindPts(buf);gl.uniform1f(PT.u.uMode,mode);gl.drawArrays(gl.POINTS,0,n);}
const sky=T.sky.map(hex),aurA=hex(T.aur[0]),aurB=hex(T.aur[1]),moonC=hex(T.moon),g1=hex(T.ground[0]),g2=hex(T.ground[1]);
function render(){
  gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.BLEND);
  gl.useProgram(BG.p);bindQuad();
  gl.uniform1f(BG.u.uT,time);gl.uniform1f(BG.u.uAsp,aspect);gl.uniform1f(BG.u.uYaw,cam.ayaw);gl.uniform1f(BG.u.uAur,T.aur[2]*(1+pulse*0.15));gl.uniform1f(BG.u.uFlash,starFlash);
  gl.uniform3fv(BG.u.uTop,sky[0]);gl.uniform3fv(BG.u.uMid,sky[1]);gl.uniform3fv(BG.u.uBot,sky[2]);gl.uniform3fv(BG.u.uA,aurA);gl.uniform3fv(BG.u.uB,aurB);gl.uniform3fv(BG.u.uMoonC,moonC);gl.uniform2f(BG.u.uMoon,moonUV[0],moonUV[1]);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  gl.useProgram(PT.p);gl.uniformMatrix4fv(PT.u.uVP,false,VP);gl.uniform1f(PT.u.uTime,time);gl.uniform1f(PT.u.uBloom,bloom);gl.uniform1f(PT.u.uPx,cv.height/(2*TANF));gl.uniform1f(PT.u.uWave,waveY);gl.uniform1f(PT.u.uPulse,pulse);gl.uniform1f(PT.u.uH,SNOWH);gl.uniform1f(PT.u.uDim,dim);
  drawPts(starBuf,starN,2);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(GR.p);bindQuad();gl.uniformMatrix4fv(GR.u.uVP,false,VP);gl.uniform1f(GR.u.uR,70);gl.uniform1f(GR.u.uTime,time);gl.uniform1f(GR.u.uGlow,pulse+starFlash);gl.uniform3fv(GR.u.uG1,g1);gl.uniform3fv(GR.u.uG2,g2);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.useProgram(BB.p);bindQuad();gl.uniformMatrix4fv(BB.u.uVP,false,VP);gl.uniform3f(BB.u.uRight,cam.r[0],cam.r[1],cam.r[2]);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(BB.u.uTex,0);
  bbs.sort((a,b)=>b.d-a.d);
  for(const b of bbs){
    gl.bindTexture(gl.TEXTURE_2D,b.tx);gl.uniform3f(BB.u.uCenter,b.x,b.y,b.z);
    if(b.view)gl.uniform3f(BB.u.uUp,cam.u[0],cam.u[1],cam.u[2]);else gl.uniform3f(BB.u.uUp,0,1,0);
    gl.uniform2f(BB.u.uSize,b.hw,b.hh);gl.uniform1f(BB.u.uFlip,b.flip);gl.uniform1f(BB.u.uRot,b.rot);gl.uniform1f(BB.u.uAlpha,b.alpha);gl.uniform3f(BB.u.uTint,b.tint,b.tint,b.tint);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE);
  gl.useProgram(PT.p);
  drawPts(treeBuf,treeN,0);drawPts(snowBuf,snowN,1);
  gl.bindBuffer(gl.ARRAY_BUFFER,dynBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,dyn.subarray(0,dn*13));
  drawPts(dynBuf,dn,3);
}
function frame(now){
  const t=now/1000;const dt=Math.min(0.05,Math.max(0.001,t-last));last=t;
  step(dt);
  requestAnimationFrame(frame);
}
function step(dt){time+=dt;dn=0;bbs.length=0;updCam(dt,time);update(dt);render();}
requestAnimationFrame(frame);
// 给手势模块用的接口：坐标都是屏幕像素
window.treeAPI={
  isStarted:()=>started,
  setBloom:v=>{gHold=!!v;},
  rotate:d=>{cam.tyaw-=d;},
  burstAt:(x,y)=>{const p=v2w(x/W,1-y/H,cam.dist);if(p[1]<0.4)p[1]=0.4;shapeBurst(p[0],p[1],p[2],rr(1.5,2.1));bell(mtof(PENTA[clamp(Math.round((1-y/H)*8),0,8)]),0,0.2,1.6);},
  trailAt:(x,y)=>trail(x,y),
  santa:()=>startSanta(),
  toast:(s,ms)=>toast(s,ms)
};
window.__tree={step:(n,dt)=>{for(let i=0;i<n;i++)step(dt||1/60);},santa:startSanta,wish:makeWish,begin,click:onClick,state:()=>({started,holding,yaw:+cam.tyaw.toFixed(2),dist:+cam.tdist.toFixed(1),bloom:+bloom.toFixed(2),dn,gifts:gifts.length,santa:santa.on,W,H,err:gl.getError()})};
})();
