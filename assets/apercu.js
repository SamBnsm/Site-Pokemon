/* Aperçu sans stockage ni requête. panier.js reste la source des prix,
   des quantités et de la disponibilité du catalogue. */
(() => {
  "use strict";
  const nav=document.querySelector(".nav");
  const lien=nav?.querySelector("[data-panier-lien]"), panneau=nav?.querySelector("#apercu-panier");
  const panier=document.querySelector("#panier");
  if(!lien||!panneau||!panier)return;
  const q=(s,el=panier)=>el.querySelector(s);
  const lignes=q("[data-panier-lignes]"), montant=q("[data-panier-sous-total]");
  const erreurPanier=q("[data-panier-erreur]"), vide=q("[data-panier-vide]");
  if(!lignes||!montant||!vide)return;

  const creer=(type,classe,texte)=>{
    const el=document.createElement(type);
    if(classe)el.className=classe;
    if(texte)el.textContent=texte;
    return el;
  };
  const entete=creer("div","apercu-entete"), nombre=creer("span","apercu-nombre");
  const fermerBouton=creer("button","apercu-fermer");
  fermerBouton.type="button";
  fermerBouton.setAttribute("aria-label","Fermer l’aperçu du panier");
  entete.append(creer("h2","","Mon panier"),nombre,fermerBouton);
  const liste=creer("ul","apercu-liste"), message=creer("p","apercu-message");
  const prix=creer("strong"), bilan=creer("div","apercu-total");
  bilan.append(creer("span","","Sous-total"),prix);
  const action=creer("a","apercu-aller");
  panneau.append(entete,liste,message,bilan,action);

  function actualiser(){
    const items=[], erreur=erreurPanier&&!erreurPanier.hidden;
    for(const ligne of lignes.children){
      if(ligne.inert||ligne.hidden)continue;
      const item=creer("li"), image=creer("img"), description=creer("div");
      image.alt="";image.width=56;image.height=56;image.decoding="async";
      const src=q(".panier-miniature img",ligne)?.getAttribute("src");
      if(src&&/^\/Site-Pokemon\/assets\/[\w-]+\.svg$/.test(src))image.src=src;
      const quantite=q("[data-nombre]",ligne).textContent;
      const unitaire=q(".panier-unitaire-montant",ligne).textContent;
      description.append(creer("strong","",q(".panier-nom",ligne).textContent),
        creer("span","",quantite+" × "+unitaire));
      item.append(image,description,creer("strong","",q("[data-total-ligne]",ligne).textContent));
      items.push(item);
    }
    liste.replaceChildren(...items);
    const plein=items.length>0, explorer=!plein&&!vide.hidden&&!erreur;
    liste.hidden=bilan.hidden=nombre.hidden=!plein;
    nombre.textContent=q("[data-panier-articles]")?.textContent.replace(/[()]/g,"")||"";
    prix.textContent=montant.textContent;
    message.hidden=plein&&!erreur;
    message.textContent=erreur?"Vérifiez votre panier avant de poursuivre.":
      explorer?"Votre panier est vide.":"Chargement du panier…";
    action.href=explorer?"#collection":lien.getAttribute("href");
    action.textContent=explorer?"Découvrir la collection":"Voir le panier";
  }

  let entree,sortie,epingle=false;
  const delai=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--attente-survol"));
  const actif=()=>getComputedStyle(document.documentElement).getPropertyValue("--mini-panier").trim()!=="0";
  const annulerDelais=()=>{clearTimeout(entree);clearTimeout(sortie)};
  const dedans=el=>lien.contains(el)||panneau.contains(el);
  function fermer(retour=false){
    annulerDelais();epingle=false;
    if(panneau.hidden)return;
    if(retour&&panneau.contains(document.activeElement))lien.focus({preventScroll:true});
    panneau.hidden=true;
    nav.classList.remove("apercu-ouvert");
    if(lien.hasAttribute("aria-controls"))lien.setAttribute("aria-expanded","false");
  }
  function configurer(){
    if(!actif()){
      fermer(true);
      lien.removeAttribute("aria-controls");
      lien.removeAttribute("aria-expanded");
      return false;
    }
    lien.setAttribute("aria-controls",panneau.id);
    lien.setAttribute("aria-expanded",String(!panneau.hidden));
    return true;
  }
  function ouvrir(clic){
    annulerDelais();
    if(!configurer())return;
    if(clic)epingle=true;
    if(!panneau.hidden)return;
    document.dispatchEvent(new CustomEvent("orbite:panneau",{detail:"panier"}));
    actualiser();
    panneau.hidden=false;
    panneau.scrollTop=0;
    nav.classList.add("apercu-ouvert");
    lien.setAttribute("aria-expanded","true");
  }
  function basculer(e){
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||!configurer())return;
    e.preventDefault();
    if(epingle)fermer(true);else ouvrir(true);
  }
  configurer();
  new MutationObserver(configurer).observe(document.documentElement,{attributeFilter:["class","style"]});
  lien.addEventListener("click",basculer);
  lien.addEventListener("keydown",e=>{
    if(e.key===" "&&!e.repeat)basculer(e);
    if(e.key==="ArrowDown"&&configurer()){
      e.preventDefault();ouvrir(true);action.focus();
    }
  });
  lien.addEventListener("pointerenter",e=>{
    if(e.pointerType!=="mouse"||e.buttons)return;
    annulerDelais();
    if(panneau.hidden)entree=setTimeout(()=>ouvrir(false),delai);
  });
  panneau.addEventListener("pointerenter",annulerDelais);
  function quitter(){
    annulerDelais();
    if(!epingle)sortie=setTimeout(()=>{
      if(!panneau.contains(document.activeElement))fermer();
    },270);
  }
  lien.addEventListener("pointerleave",quitter);
  panneau.addEventListener("pointerleave",quitter);
  fermerBouton.addEventListener("click",()=>fermer(true));
  action.addEventListener("click",()=>fermer());
  document.addEventListener("keydown",e=>{
    if(!panneau.hidden&&e.key==="Escape"){
      e.preventDefault();fermer(true);
    }
  });
  const dehors=e=>{if(!dedans(e.target))fermer()};
  document.addEventListener("pointerdown",dehors,{passive:true});
  document.addEventListener("focusin",dehors);
  document.addEventListener("orbite:panneau",e=>{if(e.detail!=="panier")fermer()});
  window.addEventListener("pagehide",()=>fermer());
  window.addEventListener("hashchange",()=>fermer());

  // Garder le défilement dans le panneau, même sous la barre flottante.
  for(const type of ["wheel","touchstart","touchmove"]){
    panneau.addEventListener(type,e=>e.stopPropagation(),{passive:true});
  }
  panneau.addEventListener("keydown",e=>{
    if(["PageUp","PageDown","Home","End","ArrowUp","ArrowDown"," "].includes(e.key))e.stopPropagation();
  });
  new MutationObserver(()=>{
    if(!panneau.hidden)actualiser();
  }).observe(panier,{subtree:true,childList:true,characterData:true,attributeFilter:["hidden","inert"]});
})();
