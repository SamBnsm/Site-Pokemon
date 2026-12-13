/* Une seule surface transparente pour les illustrations d'accessoires.
   Elle recouvre le tirage uniquement pendant le passage de la vague. */
const glsl=`
precision highp float;
varying vec2 uv;
uniform sampler2D photo;
uniform vec2 point;
uniform float temps, force, ratio;
void main(){
  vec2 e=vec2(ratio,1.),d=(uv-point)*e;
  float r=length(d),a=r-.24*temps;
  vec2 bord=min(uv,1.-uv);
  float masque=smoothstep(.0,.08,min(bord.x,bord.y));
  float vague=sin(a*39.)*exp(-a*a*28.)*masque;
  gl_FragColor=texture2D(photo,uv+force*vague*d/(.045+r)/e);
}`;

function liquide(toile){
  const g=toile.getContext("webgl",{antialias:false,depth:false,failIfMajorPerformanceCaveat:true});
  if(!g)return;
  const p=g.createProgram();
  function shader(type,code){
    const s=g.createShader(type);
    g.shaderSource(s,code);g.compileShader(s);g.attachShader(p,s);g.deleteShader(s);
  }
  shader(g.VERTEX_SHADER,`attribute vec2 a;varying vec2 uv;
    void main(){uv=.5+a*vec2(.5,-.5);gl_Position=vec4(a,0.,1.);}`);
  shader(g.FRAGMENT_SHADER,glsl);
  g.linkProgram(p);
  if(!g.getProgramParameter(p,g.LINK_STATUS))return;
  g.useProgram(p);
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);
  const a=g.getAttribLocation(p,"a"),u=nom=>g.getUniformLocation(p,nom);
  g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
  g.bindTexture(g.TEXTURE_2D,g.createTexture());
  const param=(k,v)=>g.texParameteri(g.TEXTURE_2D,k,v);
  param(g.TEXTURE_MIN_FILTER,g.LINEAR);
  param(g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);param(g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  const point=u("point"),force=u("force"),temps=u("temps"),ratio=u("ratio");
  let source;
  return (img,x,y,t,f)=>{
    if(img!==source){
      const w=img.naturalWidth,h=img.naturalHeight,k=Math.min(1,1250/w);
      toile.width=Math.round(k*w);toile.height=Math.round(k*h);
      g.viewport(0,0,toile.width,toile.height);
      g.uniform1f(ratio,w/h);
      // Rasteriser localement les SVG transparents pour une texture portable.
      let photo=img;
      if(img.currentSrc.endsWith(".svg")){
        photo=document.createElement("canvas");
        photo.width=toile.width;photo.height=toile.height;
        photo.getContext("2d").drawImage(img,0,0,photo.width,photo.height);
      }
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,photo);
      if(g.getError())return false;
      source=img;
    }
    g.uniform2f(point,x,y);g.uniform1f(temps,t);g.uniform1f(force,f);
    g.drawArrays(g.TRIANGLES,0,3);
    return !g.isContextLost();
  };
}

let actif=false;
export function activer(e){
  if(actif||navigator.connection?.saveData||navigator.deviceMemory<4||navigator.hardwareConcurrency<4)return;
  const mode=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
  if(!mode.matches)return;
  const style=getComputedStyle(document.documentElement);
  if(+style.getPropertyValue("--onde")!==1)return;
  const duree=Math.max(1,parseFloat(style.getPropertyValue("--duree-onde"))||850);
  const amplitude=Math.min(.04,parseFloat(style.getPropertyValue("--amplitude")));
  if(!(amplitude>0))return;
  actif=true;
  const toile=document.createElement("canvas");
  toile.className="ondulation";
  toile.setAttribute("aria-hidden","true");
  toile.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0";
  let dessiner;
  try{dessiner=liquide(toile)}catch{return}
  if(!dessiner)return;
  let cadre,img,raf=0,dernier=0,sortie=0,dx,dy,x,y,avant,phase,niveau;
  function fin(){
    cancelAnimationFrame(raf);raf=0;
    toile.style.opacity="0";
    if(img)img.style.opacity=avant;
    cadre=img=null;
  }
  function jouer(t){
    raf=0;
    const age=Math.max(0,(t-dernier)/duree);
    const finOnde=sortie?1-Math.max(0,t-sortie)/180:1;
    if(age>=1||finOnde<=0||!mode.matches||cadre.querySelector('[aria-pressed=true]'))return fin();
    const pas=1-Math.exp(-Math.max(1,t-phase)/54);
    phase=t;
    x+=(dx-x)*pas;y+=(dy-y)*pas;
    niveau+=(1-age*age-niveau)*pas;
    const etat=getComputedStyle(img);
    // Reprendre l'inclinaison déjà calculée par la galerie, au même instant.
    toile.style.transform=etat.transform;
    try{
      if(!dessiner(img,x,y,age,amplitude*niveau*finOnde*(1-age*age)))return fin();
    }catch{fin();return}
    if(toile.style.opacity==="0"){
      img.style.opacity="0";toile.style.opacity="1";
    }
    raf=requestAnimationFrame(jouer);
  }
  function suivre(el,evt){
    if(!mode.matches||evt?.pointerType==="touch")return;
    if(el!==cadre){
      fin();
      const photo=el.querySelector("img");
      if(!photo?.naturalWidth||el.querySelector('[aria-pressed=true]'))return;
      if(el.classList.contains("macro-cadre")&&photo.getAnimations().some(a=>a.playState==="running"))return;
      cadre=el;img=photo;avant=img.style.opacity;
      toile.style.objectFit=getComputedStyle(img).objectFit;
      img.after(toile);
    }
    const r=el.getBoundingClientRect();
    dx=evt?(evt.clientX-r.left)/r.width:.5;
    dy=evt?(evt.clientY-r.top)/r.height:.5;
    dernier=performance.now();sortie=0;
    if(!raf){x=dx;y=dy;phase=dernier;niveau=0;raf=requestAnimationFrame(jouer)}
  }
  for(const el of document.querySelectorAll("#collection .volume,#collection .macro-cadre")){
    el.addEventListener("pointermove",evt=>suivre(el,evt),{passive:true});
    el.addEventListener("pointerleave",()=>{if(el===cadre)sortie=performance.now()});
    el.addEventListener("click",fin,true);
    if(el.matches(":hover"))suivre(el,e);
  }
  toile.addEventListener("webglcontextlost",fin);
  mode.addEventListener("change",fin);
  document.addEventListener("visibilitychange",fin);
  window.addEventListener("blur",fin);
}
