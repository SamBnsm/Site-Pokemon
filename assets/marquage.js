/* Motifs originaux des protections. Les cartes de la galerie restent fixes. */
(() => {
  "use strict";
  const W=1008,H=1408, accents=["#ffc990","#befaff","#d1ffaa"];
  function surface(){
    const a=typeof document==="undefined"?new OffscreenCanvas(W,H):document.createElement("canvas");
    if(a.width!==W)a.width=W;
    if(a.height!==H)a.height=H;
    // Surfaces de préparation lues immédiatement par texImage2D.
    // Les peindre en mémoire évite de relire les pixels depuis la carte graphique.
    const c=a.getContext("2d",{willReadFrequently:true});
    // Les anciens moteurs de canevas possèdent arcTo avant roundRect.
    // La série utilise quatre coins de même rayon sur chaque face.
    if(!c.roundRect)c.roundRect=(x,y,w,h,r)=>{
      c.moveTo(x+r,y);
      c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
      c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
    };
    c.beginPath();c.roundRect(0,0,W,H,52);c.clip();return c;
  }
  function imprimer(img,i){
    const c=surface(),ton=accents[i];
    function degrade(x,y,w,h,etapes){
      const g=c.createLinearGradient(x,y,w,h);
      etapes.forEach((v,k)=>g.addColorStop(k/(etapes.length-1),v));return g;
    }
    function boite(x,y,w,h,r,fill,line=0){
      c.beginPath();c.roundRect(x,y,w,h,r);
      if(line){c.lineWidth=line;c.strokeStyle=fill;c.stroke()}
      else{c.fillStyle=fill;c.fill()}
    }
    const acier=degrade(0,0,1060,1160,["#3b4056","#f7fdff",ton,"#fff","#8b8592","#c8fdff","#f8fbff",ton,"#5a5968","#fcffff","#b0abfe","#fff"]);
    c.fillStyle=acier;c.fillRect(0,0,W,H);
    boite(6,6,W-12,H-12,47,"#fff8",3);boite(20,20,W-40,H-40,36,"#190e19",6);
    c.save();c.beginPath();c.roundRect(23,23,W-46,H-46,33);c.clip();
    const largeur=(img.naturalWidth||img.width)/3;
    c.imageSmoothingQuality="high";
    c.drawImage(img,i*largeur+1,0,largeur-2,img.naturalHeight||img.height,21,21,W-42,H-42);
    c.restore();
    // Liseré thermosoudé, intérieur du fourreau et reflets du plastique.
    boite(25,25,W-50,H-50,33,acier,4);
    boite(34,34,W-68,H-68,27,"#ffffff3b",2);
    c.fillStyle=degrade(34,40,914,1200,["#fff0","#fff2","#fff0","#fff0","#ffe7bc10","#fff0"]);
    c.fillRect(34,34,W-68,H-68);
    c.fillStyle=degrade(0,33,0,85,["#ffffff38","#dcedff16","#fff0"]);
    c.fillRect(36,38,W-72,47);
    c.beginPath();c.moveTo(46,45);c.lineTo(357,45);
    c.bezierCurveTo(450,45,423,97,504,97);
    c.bezierCurveTo(585,97,558,45,651,45);
    c.lineTo(962,45);c.strokeStyle="#ffffff97";c.lineWidth=4;c.stroke();
    return c.canvas;
  }
  self.protectionOrbite=imprimer;
  // WebGL peut importer et libérer chaque surface avant d'allouer la suivante.
  // Le moteur 2D, lui, conserve les originaux pour les gros plans.
  self.impressionOrbite=async(atlas,preparer=toile=>toile)=>{
    // Sans transfert de canvas, la préparation partage le fil des gestes.
    // Donner une occasion au navigateur de présenter le film entre les faces.
    const film=typeof document!=="undefined"&&document.querySelector(".fond-duel video");
    const pause=typeof document==="undefined"?null:async()=>{
      if(self.scheduler?.yield)await self.scheduler.yield();
      else await new Promise(fin=>setTimeout(fin,0));
      // Ne pas faire attendre l'événement seeked derrière une copie de texture.
      if(film?.seeking)await new Promise(fin=>{
        const pret=()=>{clearTimeout(max);film.removeEventListener("seeked",pret);fin()};
        const max=setTimeout(pret,65);
        film.addEventListener("seeked",pret,{once:true});
      });
    };
    const faces=[];
    for(let n=0;n<3;n++){
      if(pause)await pause();
      const dessin=imprimer(atlas,n);
      if(pause)await pause();
      faces.push(await preparer(dessin,pause));
    }
    if(pause)await pause();
    const revers=surface();await self.dosOrbite(revers,pause);
    if(pause)await pause();
    faces.push(await preparer(revers.canvas,pause));
    return faces;
  };
})();
