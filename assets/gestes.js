/* Les gestes accompagnent uniquement les changements confirmés par panier.js.
   Aucune lecture des données du vendeur ni des échanges de paiement. */
(() => {
  "use strict";
  const compteur=document.querySelector("[data-panier-compte]");
  const icone=document.querySelector("[data-panier-lien] svg");
  if(!compteur||!icone||!Element.prototype.animate)return;
  const mouvement=matchMedia("(prefers-reduced-motion:no-preference)");
  const actifs=new Map();
  let vol;
  function jouer(el,poses,temps){
    actifs.get(el)?.cancel();
    const animation=el.animate(poses,temps);
    actifs.set(el,animation);
    animation.onfinish=animation.oncancel=()=>{
      if(actifs.get(el)===animation)actifs.delete(el);
      if(el.classList.contains("vers-panier"))el.remove();
    };
    return animation;
  }
  function arreter(){
    for(const animation of actifs.values())animation.cancel();
    actifs.clear();
  }
  mouvement.addEventListener("change",arreter);
  window.addEventListener("pagehide",arreter);

  function envoyer(zone){
    vol?.cancel();
    if(compteur.hidden)return;
    const bouton=zone.closest("[data-produit]")?.querySelector("[data-panier-ajout]");
    if(!bouton)return;
    const plus=bouton.querySelector("span");
    const a=plus?.offsetWidth?plus.getBoundingClientRect():bouton.getBoundingClientRect();
    const b=icone.getBoundingClientRect();
    if(!a.width||!b.width||a.bottom<0||a.top>=innerHeight||b.bottom<0)return;
    const x=a.left+a.width/2,y=a.top+a.height/2;
    const dx=b.left+b.width/2-x,dy=b.top+b.height/2-y;
    const distance=Math.hypot(dx,dy);
    if(distance<64)return;
    const duree=Math.max(340,Math.min(565,235+distance*.36));
    // Le compteur réagit déjà à l’ajout. Caler son unique rebond sur l’arrivée.
    const bond=compteur.getAnimations?.().find(anim=>
      anim.effect?.getKeyframes().some(pose=>pose.transform==="scale(1.35)"));
    bond?.effect.updateTiming({delay:duree*.83-112});
    const carte=document.createElement("i");
    carte.className="vers-panier";
    carte.setAttribute("aria-hidden","true");
    const accent=getComputedStyle(bouton).getPropertyValue("--dominante");
    if(accent)carte.style.color=accent;
    const arc=Math.min(distance*.17,innerWidth*.11,100);
    const poses=[];
    for(let i=0;i<=16;i++){
      const u=i/16,t=u*u*(3-2*u),creux=4*t*(1-t);
      const X=Math.max(16,Math.min(innerWidth-16,x+t*dx-arc*creux));
      const Y=Math.max(15,y+t*dy-arc*.72*creux);
      const echelle=.38+.66*creux-.32*t;
      poses.push({
        opacity:Math.min(1,u*7,(1-u)*7),
        transform:"translate3d("+X+"px,"+Y+"px,0) rotate("+(-23+39*t)+"deg) scale("+echelle+")"
      });
    }
    document.body.append(carte);
    vol=jouer(carte,poses,{duration:duree,easing:"linear"});
  }

  const changements=new MutationObserver(liste=>{
    if(!mouvement.matches||document.hidden)return;
    // Un ajout peut aussi mettre à jour une ligne existante. Ne pas doubler le geste.
    const ajout=liste.find(({target})=>target.matches("[data-panier-confirmation]")&&target.querySelector("a[href='#panier']"));
    if(ajout){envoyer(ajout.target);return}
    for(const {target,removedNodes} of liste){
      if(target.matches("[data-nombre]")&&removedNodes.length){
        const sens=Math.sign(Number(target.textContent)-Number(removedNodes[0].textContent));
        if(!sens||!target.getClientRects().length)continue;
        // Chiffre et compteur restent lisibles même avec plusieurs pressions rapides.
        for(const el of [target,compteur]){
          jouer(el,[{translate:"0 "+sens*6+"px",opacity:.54},{translate:"0 0",opacity:1}],
            {duration:230,easing:"cubic-bezier(.16,1,.3,1)"});
        }
      }
    }
  });
  document.querySelectorAll("[data-panier-confirmation]").forEach(zone=>
    changements.observe(zone,{childList:true}));
  const lignes=document.querySelector("[data-panier-lignes]");
  if(lignes)changements.observe(lignes,{childList:true,subtree:true});
})();
