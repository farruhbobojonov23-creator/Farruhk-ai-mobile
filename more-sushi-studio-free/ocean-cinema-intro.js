/* Ocean Cinema — isolated, web-updateable opening animation. No business storage access. */
(function(){
'use strict';
const VERSION='ocean-cinema-1';
const style=document.createElement('style');
style.textContent=[
 '#mssCinema78{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 50% 32%,#1c7596 0%,#06344d 36%,#021523 85%);color:#fff;isolation:isolate;transition:opacity .35s ease;pointer-events:auto;font-family:system-ui,sans-serif}',
 '#mssCinema78 .mss-ocean{position:absolute;inset:0;width:100%;height:100%;opacity:.95}',
 '#mssCinema78 .mss-vignette{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,transparent 16%,#00152222 50%,#00101dd9 100%);pointer-events:none}',
 '#mssCinema78 .mss-light{position:absolute;inset:0;background:conic-gradient(from 150deg at 50% 18%,transparent,#b5eaff16,transparent 30%);opacity:.7;animation:mssCinemaLight 3.8s ease-in-out both}',
 '#mssCinema78 .mss-center{position:relative;width:min(90vw,520px);display:flex;align-items:center;flex-direction:column;text-align:center;transform:translateY(-5vh)}',
 '#mssCinema78 .mss-tail{position:absolute;top:0;width:clamp(145px,39vw,240px);height:auto;filter:drop-shadow(0 0 18px #72d5ff88);animation:mssCinemaTail 2.25s cubic-bezier(.2,.7,.2,1) both}',
 '#mssCinema78 .mss-emblem{width:clamp(115px,33vw,180px);height:auto;aspect-ratio:1;object-fit:contain;filter:drop-shadow(0 12px 22px #0009) drop-shadow(0 0 15px #9be7ff50);animation:mssCinemaEmblem 1.5s 1.2s cubic-bezier(.2,.8,.2,1) both}',
 '#mssCinema78 .mss-title{display:flex;align-items:baseline;justify-content:center;gap:.24em;margin-top:20px;letter-spacing:.11em;font-size:clamp(29px,8.2vw,48px);font-weight:800;white-space:nowrap;line-height:1.2;text-shadow:0 3px 18px #001522}',
 '#mssCinema78 .mss-title span{display:inline-block;animation:mssCinemaText .85s cubic-bezier(.2,.8,.2,1) both}',
 '#mssCinema78 .mss-title span:first-child{animation-delay:1.65s;color:#f2faff}',
 '#mssCinema78 .mss-title span:last-child{animation-delay:2.05s;color:#ff6464}',
 '#mssCinema78 .mss-sub{font-size:10px;letter-spacing:.38em;color:#d0eaf3;margin-top:12px;animation:mssCinemaText .6s 2.5s both}',
 '#mssCinema78 .mss-skip{position:absolute;bottom:max(22px,env(safe-area-inset-bottom));right:20px;border:1px solid #d0eeff44;background:#082f4380;color:#e8faff;border-radius:30px;padding:10px 17px;font:12px system-ui;min-height:42px}',
 '#mssCinema78 .mss-line{position:absolute;bottom:max(45px,calc(env(safe-area-inset-bottom) + 20px));left:7%;height:1px;width:34%;background:#b1e7ff30}',
 '#mssCinema78 .mss-line:after{content:"";display:block;width:100%;height:1px;transform-origin:left;background:#d5f7ff;animation:mssCinemaProgress 3.65s linear both}',
 '@keyframes mssCinemaTail{0%{opacity:0;transform:translateY(44px) scale(.72)}30%{opacity:1}58%{opacity:1;transform:translateY(-14px) scale(1.13)}100%{opacity:0;transform:translateY(0) scale(.65)}}',
 '@keyframes mssCinemaEmblem{0%{opacity:0;transform:scale(.78);filter:brightness(2) blur(5px)}100%{opacity:1;transform:scale(1)}}',
 '@keyframes mssCinemaText{0%{opacity:0;clip-path:inset(0 100% 0 0);transform:translateY(5px)}100%{opacity:1;clip-path:inset(0);transform:translateY(0)}}',
 '@keyframes mssCinemaLight{0%{transform:scale(1.08);opacity:0}45%{opacity:.8}100%{transform:scale(1);opacity:.2}}',
 '@keyframes mssCinemaProgress{from{transform:scaleX(0)}to{transform:scaleX(1)}}',
 '@media(prefers-reduced-motion:reduce){#mssCinema78 *,#mssCinema78 *:after{animation:none!important}#mssCinema78 .mss-tail{display:none}#mssCinema78{transition:none}}',
 '@media print{#mssCinema78{display:none!important}}'
].join('\n');
const vert='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const frag=[
'precision mediump float;uniform vec2 r;uniform float t;',
'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
'float sea(vec2 p){float h=0.;float a=.55;mat2 m=mat2(1.58,1.18,-1.18,1.58);for(int j=0;j<4;j++){float n=noise(p*.6);h+=a*sin(p.x+p.y*.43+n*2.7+t*(1.+float(j)*.12));p=m*p;a*=.48;}return h;}',
'void main(){vec2 uv=gl_FragCoord.xy/r;float x=(uv.x-.5)*r.x/r.y;float y=uv.y;float horizon=.52;vec3 col;float glw=exp(-abs(x)*4.4);',
'if(y>horizon){float h=(y-horizon)/(1.-horizon);col=mix(vec3(.15,.43,.54),vec3(.006,.065,.14),pow(h,.6));float cloud=noise(vec2(x*4.+t*.06,h*10.))*noise(vec2(x*9.,h*22.));col+=vec3(.25,.36,.40)*cloud*.42;col+=vec3(.50,.55,.47)*exp(-length(vec2(x,(y-.64)*1.3))*7.);}',
'else{float d=max(.025,horizon-y);float z=1./(d+.085);vec2 p=vec2(x*z*3.5,z*1.8-t*.75);float h=sea(p);float nx=sea(p+vec2(.035,0.))-h;float nz=sea(p+vec2(0.,.035))-h;vec3 n=normalize(vec3(-nx*11.,1.,-nz*11.));vec3 l=normalize(vec3(.18,.62,-.7));float spec=pow(max(0.,dot(reflect(-l,n),normalize(vec3(0.,.37,-.92)))),18.);float rim=pow(max(0.,h+.30),3.);col=mix(vec3(.003,.045,.092),vec3(.035,.27,.36),clamp(.42+h*.38,0.,1.));col+=vec3(.30,.65,.72)*spec*.75;col+=vec3(.16,.32,.34)*rim*.38;col+=vec3(.42,.63,.66)*glw*exp(-d*3.)*max(0.,h+.15)*.36;col=mix(col,vec3(.17,.40,.49),exp(-d*32.)*.65);}',
'float v=1.-.52*length(vec2(x,(y-.5)*.9));col*=max(.46,v);col+=vec3((hash(gl_FragCoord.xy+floor(t*24.))-.5)*.018);gl_FragColor=vec4(clamp(col,0.,1.),1.);}'
].join('\n');
function ocean(canvas){
 let gl,program,buffer,frame=0,active=true,start=performance.now(),last=0;
 try{
  gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)return ()=>{};
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('shader')}return s}
  const v=shader(gl.VERTEX_SHADER,vert),f=shader(gl.FRAGMENT_SHADER,frag);program=gl.createProgram();gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('link');
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'a'),res=gl.getUniformLocation(program,'r'),time=gl.getUniformLocation(program,'t');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  function size(){canvas.width=Math.min(540,Math.max(1,Math.round(canvas.clientWidth*.75)));canvas.height=Math.min(900,Math.max(1,Math.round(canvas.clientHeight*.75)));gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(res,canvas.width,canvas.height)}
  size();window.addEventListener('resize',size);
  function draw(now){if(!active)return;if(now-last>=33){last=now;gl.uniform1f(time,(now-start)/1000);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}frame=requestAnimationFrame(draw)}
  frame=requestAnimationFrame(draw);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;cancelAnimationFrame(frame);canvas.style.opacity='0'},{once:true});
  return ()=>{active=false;cancelAnimationFrame(frame);window.removeEventListener('resize',size);if(!gl.isContextLost()){gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext()}};
 }catch{canvas.style.opacity='0';return ()=>{}}
}
let closeCurrent=null;
function play(){
 if(closeCurrent)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!style.isConnected)document.head.append(style);
 const root=document.createElement('div');root.id='mssCinema78';root.dataset.version=VERSION;root.setAttribute('role','region');root.setAttribute('aria-label','Заставка Море Суши');
 root.innerHTML='<canvas class="mss-ocean" aria-hidden="true"></canvas><div class="mss-light" aria-hidden="true"></div><div class="mss-vignette" aria-hidden="true"></div><div class="mss-center"><svg class="mss-tail" aria-hidden="true" viewBox="0 0 180 140"><defs><linearGradient id="mssTailGrad78" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="#c5efff"/><stop offset=".42" stop-color="#419fc6"/><stop offset="1" stop-color="#04283e"/></linearGradient></defs><path fill="url(#mssTailGrad78)" stroke="#b2eaff" stroke-width=".65" d="M90 124C84 103 78 84 67 70C56 56 33 58 19 41C11 31 5 14 8 9C32 12 53 14 70 27C79 33 86 42 90 50C94 42 101 33 110 27C127 14 148 12 172 9C175 14 169 31 161 41C147 58 124 56 113 70C102 84 96 103 90 124Z"/></svg><img class="mss-emblem" src="photos/brand-whale-pearl-366.webp" alt=""><div class="mss-title"><span>МОРЕ</span><span>СУШИ</span></div><div class="mss-sub">ARCTIC OCEAN STUDIO</div></div><div class="mss-line" aria-hidden="true"></div><button class="mss-skip" type="button">Пропустить</button>';
 document.body.append(root);
 const canvas=root.querySelector('canvas'),stop=reduced?()=>{}:ocean(canvas);if(reduced)canvas.style.display='none';
 let timer,finished=false;
 const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);stop();root.style.pointerEvents='none';root.style.opacity='0';document.removeEventListener('keydown',key);setTimeout(()=>{root.remove();closeCurrent=null},reduced?0:360)};
 const key=e=>{if(e.key==='Escape')finish()};
 closeCurrent=finish;root.querySelector('button').addEventListener('click',finish,{once:true});document.addEventListener('keydown',key);timer=setTimeout(finish,reduced?550:3650);
}
window.MoreSushiIntro={play,version:VERSION};
function start(){
 const q=new URLSearchParams(location.search);
 const native=/(;\s*wv\b|FarruhWorkspaceNative|FarruhWorkspaceUpdate)/i.test(navigator.userAgent);
 if(q.has('intro')&&q.get('intro')==='1'){play();return}
 if(!native||q.has('view')||document.visibilityState==='hidden')return;
 let seen=false;try{seen=sessionStorage.getItem('mss-intro-seen')===VERSION;sessionStorage.setItem('mss-intro-seen',VERSION)}catch{}
 if(!seen||q.has('_mss_update'))play();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
