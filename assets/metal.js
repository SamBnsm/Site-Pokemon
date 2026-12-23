/* Une carte est une plaque 63 × 88 à deux faces, avec quatre coins arrondis
   et une tranche continue. Le dessin ne se déforme pas pendant la rotation. */
(() => {
  "use strict";
  const sommets=`
    attribute vec3 point;
    attribute vec2 coord;
    uniform vec4 cadre;
    uniform vec3 angle;
    varying vec2 uv;
    varying vec3 normal;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
      vec3 p=point;
      vec3 n=vec3(0.,0.,1.);
      p.xz=rot(-angle.y)*p.xz;
      n.xz=rot(-angle.y)*n.xz;
      p.yz=rot(angle.x)*p.yz;
      n.yz=rot(angle.x)*n.yz;
      p.xy=rot(-angle.z)*p.xy;
      n.xy=rot(-angle.z)*n.xy;
      uv=coord;normal=n;
      float w=1.-p.z/3.65;
      gl_Position=vec4(cadre.xy*w+p.xy*cadre.zw,-p.z*.8,w);
    }`;
  const foil=`
    precision highp float;
    uniform sampler2D encre;
    uniform float lumiere,face,reflecteur;
    varying vec2 uv;
    varying vec3 normal;
    float lobe(float v,float r){return exp(-v*v*r);}
    void main(){
      vec3 n=normal*face;
      float t=uv.x*.76+uv.y*.43+.78*n.x-.52*n.y+reflecteur;
      float e=clamp(1.-abs(n.z),0.,1.);
      vec3 teinte=texture2D(encre,uv).rgb;
      vec2 bord=min(uv,1.-uv);
      float marge=min(bord.x,bord.y*1.396);
      float contour=1.-smoothstep(.018,.03,marge);
      vec3 irise=.5+.5*cos(vec3(0.,2.094,4.189)+t*15.+uv.y*4.+n.x*4.);
      float trame=.5+.5*sin(uv.y*106.+uv.x*54.);
      float fibre=trame*trame*trame;
      float rayon=lobe(t-.21,38.)+lobe(t-1.09,75.);
      float fente=lobe(t-.22,2150.);
      float ivoire=dot(teinte,vec3(.21,.72,.07));
      float relief=.04+ivoire*.3+contour*.65;
      vec3 col=teinte*(.98-.3*e);
      col+=rayon*(.045+irise*(.23+fibre*.17))*relief;
      col+=fente*vec3(1.,.88,.75)*(.115+contour*.61);
      col+=irise*(.018+e*.12+contour*.19);
      // Deux sources opposées sur la tranche et les zones gravées.
      vec3 contrejour=mix(vec3(.24,.53,1.),vec3(1.,.34,.12),n.x*.5+.5);
      col+=contrejour*e*e*(.11+.34*contour);
      if(face==0.){
        col=vec3(.64,.62,.65)+irise*.24+.18*sin(uv.y*20.+uv.x*8.+reflecteur);
      }
      col=col*lumiere+contour*irise*(1.-lumiere)*.27;
      gl_FragColor=vec4(col,1.);
    }`;
  self.metalOrbite=async(gl,articles,atlas)=>{
    const program=gl.createProgram();
    function shader(type,src){
      const o=gl.createShader(type);
      gl.shaderSource(o,src);gl.compileShader(o);
      // Soumettre les deux shaders sans attendre le pilote entre les deux.
      // Une compilation impossible fait aussi échouer la liaison du programme.
      gl.attachShader(program,o);gl.deleteShader(o);
    }
    shader(gl.VERTEX_SHADER,sommets);shader(gl.FRAGMENT_SHADER,foil);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const u=Object.fromEntries(["cadre","angle","face","lumiere","reflecteur"].map(n=>[n,gl.getUniformLocation(program,n)]));
    const coins=[],s=[],ratio=63/88, r=52/1408,epaisseur=.00255;
    for(let i=0;i<4;i++){
      const cx=(i===0||i===3?1:-1)*(ratio/2-r),cy=(i<2?1:-1)*(.5-r);
      for(let j=0;j<=14;j++){
        const a=(i+j/14)*Math.PI*.5;
        coins.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);
      }
    }
    function vertex([x,y],z){s.push(x,y,z*epaisseur,.5+z*x/ratio,.5-y)}
    // Deux éventails et un ruban fermé sur les mêmes 60 points. La carte
    // conserve ses contours et chaque sommet adjacent est réutilisé.
    const n=coins.length,nb=n+2;
    for(const z of [1,-1]){
      vertex([0,0],z);
      for(let i=0;i<=n;i++)vertex(coins[(n+z*i)%n],z);
    }
    for(let i=0;i<=n;i++){
      vertex(coins[i%n],1);vertex(coins[i%n],-1);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(s),gl.STATIC_DRAW);
    for(const [nom,k,offset] of [["point",3,0],["coord",2,12]]){
      const a=gl.getAttribLocation(program,nom);
      gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,k,gl.FLOAT,false,20,offset);
    }
    const textures=await self.impressionOrbite(atlas,async(dessin,pause)=>{
      const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
      if(pause){
        // Hors worker, fractionner la copie RGBA pour laisser passer les
        // gestes. Ni rééchantillonnage, ni modification des dimensions.
        const {width:w,height:h}=dessin,c=dessin.getContext("2d");
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        let debut=performance.now();
        for(let y=0;y<h;y+=128){
          const lignes=Math.min(128,h-y);
          const bloc=c.getImageData(0,y,w,lignes);
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,gl.RGBA,gl.UNSIGNED_BYTE,bloc);
          if(y+lignes<h&&performance.now()-debut>=5){await pause();debut=performance.now()}
        }
      }else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,dessin);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      for(const axe of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axe,gl.CLAMP_TO_EDGE);
      dessin.width=dessin.height=1;
      return t;
    });
    // Une allocation refusée par le pilote ne déclenche pas d'exception JS.
    // Tester à l'initialisation uniquement, jamais dans la boucle d'animation.
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("Textures indisponibles");
    gl.enable(gl.CULL_FACE);
    let largeur=0,hauteur=0;
    function remplacer(i,dessin){
      gl.bindTexture(gl.TEXTURE_2D,textures[i]);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,dessin);
    }
    return {remplacer,dessiner(liste,w,h){
      if(largeur!==gl.canvas.width||hauteur!==gl.canvas.height){
        largeur=gl.canvas.width;hauteur=gl.canvas.height;
        gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      for(const ob of liste){
        gl.uniform4f(u.cadre,ob.x*2/w-1,1-ob.y*2/h,2*ob.h/w,2*ob.h/h);
        gl.uniform3f(u.angle,ob.rx,ob.ry,ob.rz);
        gl.uniform1f(u.lumiere,ob.lumiere);
        gl.uniform1f(u.reflecteur,ob.reflecteur||0);
        // Une seule face peut être orientée vers la caméra. Le culling
        // matériel traite toujours la vue exactement sur la tranche.
        const recto=Math.cos(ob.rx)*Math.cos(ob.ry)>=0;
        gl.bindTexture(gl.TEXTURE_2D,textures[recto?ob.modele:3]);
        gl.uniform1f(u.face,recto?1:-1);
        gl.drawArrays(gl.TRIANGLE_FAN,recto?0:nb,nb);
        gl.uniform1f(u.face,0);
        gl.drawArrays(gl.TRIANGLE_STRIP,2*nb,2*(n+1));
      }
    }};
  };
})();

// Seule la pose la plus récente est conservée pendant le calcul.
if(typeof document==="undefined"){
  importScripts("/Site-Pokemon/assets/dos-carte.js","/Site-Pokemon/assets/marquage.js");
  let scene,moteur;
  // Le fichier SVG contient un seul atlas WebP sans transformation.
  // L'ouvrir ici évite une rastérisation et une copie de 1870 × 841
  // sur le fil qui traite les gestes. Le rendu HTML reste le repli.
  async function ouvrirAtlas(fichier){
    const reponse=fichier||await fetch("energies.svg");
    if(!fichier&&!reponse.ok)throw Error("Atlas indisponible");
    const svg=await reponse.text();
    const image=svg.match(/"data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})"/);
    if(!image)throw Error("Utiliser le rendu SVG");
    let octets;
    if(Uint8Array.fromBase64)octets=Uint8Array.fromBase64(image[1]);
    else {
      const contenu=atob(image[1]);
      octets=new Uint8Array(contenu.length);
      for(let i=0;i<contenu.length;i++)octets[i]=contenu.charCodeAt(i);
    }
    return createImageBitmap(new Blob([octets],{type:"image/webp"}));
  }
  const signaler=()=>self.postMessage("secours");
  async function traiter(data){
    if(data.toile){
      scene=data.toile;
      let atlas,gl;
      try{
        atlas=data.atlas||await ouvrirAtlas(data.fichier);
        gl=scene.getContext("webgl",{antialias:true,alpha:true,depth:false,failIfMajorPerformanceCaveat:true});
        if(gl){
          scene.addEventListener("webglcontextlost",signaler,{once:true});
          moteur=await self.metalOrbite(gl,data.articles,atlas);
        }else{
          // Sans accélération matérielle, préparer les quatre impressions
          // et leurs miniatures ici aussi, sans bloquer le défilement.
          importScripts("/Site-Pokemon/assets/secours.js");
          scene.addEventListener("contextlost",signaler,{once:true});
          moteur=await self.secoursOrbite(scene,data.articles,atlas);
        }
      }
      finally{atlas?.close()}
      self.postMessage(gl?"pret":"pret-2d");
    }else if(data.face){
      try{moteur.remplacer(data.i,data.face)}
      finally{data.face.close()}
    }else if(moteur){
      const {liste,w,h,largeur,hauteur}=data;
      if(scene.width!==largeur)scene.width=largeur;
      if(scene.height!==hauteur)scene.height=hauteur;
      moteur.dessiner(liste,w,h);
      self.postMessage("image");
    }
  }
  // Le rejet d'une promesse dans onmessage ne libère pas la page qui
  // attend l'image. Signaler aussi les erreurs de dessin et d'import.
  self.onmessage=({data})=>traiter(data).catch(signaler);
  self.onmessageerror=signaler;
}
