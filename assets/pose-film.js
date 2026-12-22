// Préparer une seule conversion couleur à la fois, sans dépendance au DOM.
"use strict";
let toile,contexte;
self.onmessage=({data:pose})=>{
  try{
    if(!toile){
      toile=new OffscreenCanvas(pose.displayWidth,pose.displayHeight);
      contexte=toile.getContext("2d",{alpha:false});
      toile.addEventListener("contextlost",()=>self.postMessage(null),{once:true});
    }
    contexte.drawImage(pose,0,0);
    if(contexte.isContextLost?.()){self.postMessage(null);return}
    const dessin=toile.transferToImageBitmap();
    self.postMessage(dessin,[dessin]);
  }finally{pose.close()}
};
