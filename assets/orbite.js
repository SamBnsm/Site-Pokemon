/* Un objectif par vue de détail. Souris, clavier et geste tactile utilisent
   le même repère. Aucun geste vertical de la page n'est capturé. */
(() => {
  const borne=v=>Math.min(.5,Math.max(-.5,v));
  const rubrique=document.querySelector("#collection");
  if(!rubrique)return;
  for(const fiche of rubrique.querySelectorAll(".chapitre")){
    const figure=fiche.querySelector(".satellite");
    if(figure){
      const bague=document.createElement("span");
      bague.className="limbe";
      bague.setAttribute("aria-hidden","true");
      bague.append(document.createElement("i"));
      figure.querySelector(".volume").before(bague);
    }
    const cadre=fiche.querySelector(".macro-cadre");
    if(!cadre)continue;
    const bouton=document.createElement("button");
    bouton.className="inspecter";bouton.type="button";
    bouton.setAttribute("aria-label","Zoom ×2 sur le détail "+fiche.querySelector("h2").textContent);
    bouton.setAttribute("aria-pressed","false");
    cadre.append(bouton);
    let ouvert=false,x=0,y=0;
    function deplacer(a,b){
      x=borne(a);y=borne(b);
      cadre.style.setProperty("--decalage-x",(-x*100).toFixed(2)+"%");
      cadre.style.setProperty("--decalage-y",(-y*100).toFixed(2)+"%");
    }
    function suivre(e){
      const r=bouton.getBoundingClientRect();
      deplacer((e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5);
    }
    function fermer(){
      ouvert=false;
      bouton.setAttribute("aria-pressed","false");deplacer(0,0);
    }
    bouton.addEventListener("click",e=>{
      if(ouvert){fermer();return}
      ouvert=true;
      bouton.setAttribute("aria-pressed","true");
      if(e.detail&&e.offsetX<bouton.clientWidth-64)suivre(e);
      else deplacer(0,0);
    });
    bouton.addEventListener("pointermove",e=>{
      if(ouvert&&e.pointerType!=="touch")suivre(e);
    },{passive:true});
    bouton.addEventListener("keydown",e=>{
      if(!ouvert)return;
      if(e.key==="Escape"){fermer();return}
      const pas={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]}[e.key];
      if(pas){e.preventDefault();deplacer(x+pas[0],y+pas[1])}
    });
    cadre.closest("details")?.addEventListener("toggle",e=>{
      if(!e.target.open)fermer();
    });
  }
})();
