/* Navigation d'un seul document. Les liens ordinaires restent utilisables
   indépendamment des enrichissements clavier, souris et tactiles. */
(() => {
  "use strict";
  const q=(s,p=document)=>p.querySelector(s),tous=(s,p=document)=>[...p.querySelectorAll(s)];
  const nav=q(".nav"),liens=q(".liaisons"),menu=q(".menu-k"),racine=document.documentElement;
  if(!nav||!liens||!menu)return;
  const guide=q(".guide-orbite"),explorer=q(".ouvrir-guide"),loupe=q(".ouvrir-recherche"),recherche=q(".recherche");
  const mobile=matchMedia("(max-width:980px)"),calme=matchMedia("(prefers-reduced-motion:reduce)");
  const pseudoFocus=CSS.supports("selector(:focus-visible)")?":focus-visible":":focus";
  const css=getComputedStyle(racine),actif=nom=>parseFloat(css.getPropertyValue("--"+nom))!==0;
  const focus=el=>el?.focus({preventScroll:true});
  const signal=detail=>document.dispatchEvent(new CustomEvent("orbite:panneau",{detail}));
  // Le guide est masqué par transparence. Même en chargement différé,
  // ses trois photos concurrenceraient le film dès l'ouverture du site.
  function illustrer(conteneur){
    for(const image of tous("img[data-vignette]",conteneur)){
      image.src=image.dataset.vignette;
      delete image.dataset.vignette;
    }
  }
  let rideau=false,panneau=false,epingle=false,delai,retour;
  const duree=nom=>Math.max(0,parseFloat(css.getPropertyValue("--"+nom))||0);
  const attenteRetour=duree("retour-nav"),attenteSurvol=duree("attente-survol");
  // Lire les réglages ensemble avant de changer la géométrie de l’en-tête.
  const options=Object.fromEntries(["masquer-nav","indicateur","menu-guide","recherche-locale","onde"].map(n=>[n,actif(n)]));
  nav.classList.add("equipee");
  menu.hidden=false;

  // Traduction seule durant la descente. Dès le premier mouvement inverse,
  // au clavier ou à la fin du geste, les commandes reviennent.
  let y=0,origine=0,demande=0;
  function montrer(){
    clearTimeout(retour);
    if(nav.classList.contains("effacee"))nav.classList.remove("effacee");
    origine=y;
  }
  function position(t){
    demande=0;
    const precedent=y;y=window.positionOrbite?.(t)??scrollY;
    if(calme.matches||y<85||y<precedent||rideau||panneau||nav.classList.contains("apercu-ouvert")){
      montrer();return;
    }
    if(!nav.classList.contains("effacee")&&(q(pseudoFocus,nav)||q("dialog[open]"))){
      montrer();return;
    }
    if(y-origine<24)return;
    if(!nav.classList.contains("effacee"))nav.classList.add("effacee");
    clearTimeout(retour);retour=setTimeout(montrer,attenteRetour);
  }
  if(options["masquer-nav"]){
    addEventListener("scroll",()=>{if(!demande)demande=requestAnimationFrame(position)},{passive:true});
    addEventListener("pointermove",e=>{if(e.clientY<20&&nav.classList.contains("effacee"))montrer()},{passive:true});
    nav.addEventListener("focusin",montrer);
    calme.addEventListener("change",montrer);
  }

  // Un seul trait glisse entre les ancres. Kanto.js connaît la section visible.
  if(options["indicateur"]){
    const rail=document.createElement("i");
    rail.className="rail-actif";rail.setAttribute("aria-hidden","true");liens.append(rail);
    let enAttente=0;
    function planifier(){if(!enAttente)enAttente=requestAnimationFrame(tracer)}
    function tracer(){
      enAttente=0;
      if(mobile.matches)return;
      const a=q("a"+pseudoFocus,liens)||q("a:hover",liens)||q("a[aria-current]",liens);
      const position=a?"translateX("+(a.offsetLeft+8)+"px) scaleX("+Math.max(1,a.offsetWidth-16)+")":"";
      if(rail.hidden===!!a)rail.hidden=!a;
      if(position&&rail.style.transform!==position)rail.style.transform=position;
    }
    for(const evt of ["pointerover","pointerleave","focusin","focusout"])liens.addEventListener(evt,planifier);
    new MutationObserver(planifier).observe(liens,{subtree:true,attributeFilter:["aria-current"]});
    if(window.ResizeObserver)new ResizeObserver(planifier).observe(liens);
    else addEventListener("resize",planifier);
    document.fonts.ready.then(planifier);
  }

  // Le rideau mobile garde les mêmes ancres HTML. Le reste de la boutique
  // redevient accessible avant de suivre un lien, y compris vers le duel.
  let suspendus=[];
  function ouvrirMenu(on,retablir=false){
    if(rideau===on)return;
    if(on){
      signal("menu");
      // Les trois vignettes ne sont demandées qu'à la première ouverture.
      if(guide&&options["menu-guide"]&&!q(".offre-mobile",liens)){
        const offre=q(".guide-collection",guide).cloneNode(true);
        illustrer(offre);
        offre.className="offre-mobile";liens.append(offre);
      }
    }
    rideau=on;
    menu.setAttribute("aria-expanded",String(on));
    menu.setAttribute("aria-label",on?"Fermer le menu":"Menu");
    liens.classList.toggle("ouverte-k",on);
    liens.inert=mobile.matches&&!on;
    racine.classList.toggle("rideau-ouvert",on);
    if(on){
      suspendus=tous("body>main,body>footer,body>.evitement").filter(el=>!el.inert);
      suspendus.forEach(el=>{el.inert=true});
      // Sur les écrans courts, la dernière rubrique consultée a pu faire
      // défiler le menu au-delà du premier lien, qui reçoit le focus.
      liens.scrollTop=0;
      focus(q("a",liens));
    }else{
      suspendus.forEach(el=>{el.inert=false});suspendus=[];
      if(retablir)focus(menu);
    }
  }
  menu.addEventListener("click",()=>ouvrirMenu(!rideau,true));
  function taille(){
    const masquer=liens.contains(document.activeElement)&&mobile.matches;
    ouvrirMenu(false);fermerGuide();
    liens.inert=mobile.matches;
    if(masquer)focus(menu);
  }

  function fermerGuide(retablir=false){
    clearTimeout(delai);
    if(!panneau)return;
    panneau=epingle=false;
    nav.classList.remove("guide-ouvert");guide.inert=true;
    explorer.setAttribute("aria-expanded","false");
    if(retablir)focus(explorer);
  }
  function ouvrirGuide(fixe){
    clearTimeout(delai);
    if(mobile.matches||q("dialog[open]"))return;
    if(fixe)epingle=true;
    if(panneau)return;
    signal("guide");panneau=true;
    illustrer(guide);
    nav.classList.add("guide-ouvert");guide.inert=false;
    guide.scrollTop=0;
    explorer.setAttribute("aria-expanded","true");
  }
  if(guide&&options["menu-guide"]){
    guide.hidden=explorer.hidden=false;
    explorer.addEventListener("click",()=>epingle?fermerGuide(true):ouvrirGuide(true));
    explorer.addEventListener("keydown",e=>{
      if(e.key==="ArrowDown"){e.preventDefault();ouvrirGuide(true);focus(q("a",guide))}
    });
    for(const el of [guide,explorer]){
      el.addEventListener("pointerenter",e=>{
        clearTimeout(delai);
        if(e.pointerType==="mouse"&&!panneau)delai=setTimeout(()=>ouvrirGuide(false),attenteSurvol);
      });
      el.addEventListener("pointerleave",()=>{
        clearTimeout(delai);
        if(!epingle&&!guide.contains(document.activeElement))delai=setTimeout(()=>fermerGuide(),265);
      });
    }
    const dehors=e=>{if(!e.target.closest?.(".ouvrir-guide,.guide-orbite"))fermerGuide()};
    document.addEventListener("pointerdown",dehors,{passive:true});
    document.addEventListener("focusin",dehors);
    for(const nom of ["wheel","touchstart","touchmove"])guide.addEventListener(nom,e=>e.stopPropagation(),{passive:true});
  }
  document.addEventListener("orbite:panneau",e=>{
    montrer();
    if(e.detail!=="menu")ouvrirMenu(false);
    if(e.detail!=="guide")fermerGuide();
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"&&(panneau||rideau)){
      e.preventDefault();ouvrirMenu(false,true);fermerGuide(true);
    }
    if(rideau&&e.key==="Tab"){
      const boutons=tous("a[href],button",nav).filter(el=>!el.closest("[inert],[hidden]")&&el.getClientRects().length);
      const index=boutons.indexOf(document.activeElement);
      if(e.shiftKey&&index<=0){e.preventDefault();focus(boutons.at(-1))}
      else if(!e.shiftKey&&index===boutons.length-1){e.preventDefault();focus(boutons[0])}
    }
  });
  nav.addEventListener("click",e=>{
    if(e.target.closest("a:not(.nav-panier)")){ouvrirMenu(false);fermerGuide()}
    if(e.target===liens)ouvrirMenu(false,true);
  });
  // Un geste hors d'un aperçu le replie avant le traitement par parcours.js.
  for(const nom of ["wheel","touchstart"])addEventListener(nom,e=>{
    if((panneau||nav.classList.contains("apercu-ouvert"))&&
       !e.target.closest?.(".guide-orbite,.apercu-panier"))signal("defilement");
  },{passive:true,capture:true});
  addEventListener("pagehide",()=>{ouvrirMenu(false);fermerGuide()});
  mobile.addEventListener("change",taille);taille();

  // Catalogue rendu par le générateur. Aucune saisie ne quitte la page.
  if(recherche&&options["recherche-locale"]&&recherche.showModal){
    const saisie=q("input",recherche),liste=q("ul",recherche),info=q("[role=status]",recherche);
    // HAL01, HAL-01 et HAL 01 désignent la même référence.
    const normaliser=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .replace(/([a-z])(\d)/g,"$1 $2").replace(/[^a-z0-9]+/g," ").trim();
    const cartes=tous(".fiche-kanto[data-nom]").map(c=>c.dataset.nom).join(" ");
    const entrees=tous("a[data-index]",guide).map(a=>({
      titre:q("b",a).textContent,ancre:a.hash,legende:q("small",a).textContent,
      mots:a.dataset.index+" accessoires cartes pokemon produits",image:q("img",a)
    }));
    for(const a of [...tous("a:not([data-index])",guide),q(".nav-panier",nav)]){
      const titre=a.hash==="#panier"?"Panier":a.textContent.replace("↗","").trim();
      const mots=({"#duel":"combat video mewtwo ectoplasma","#contenu":"accueil galerie cartes pokemon kanto "+cartes,
        "#energies":"cartes animation energies","#collection":"boutique","#aide":"FAQ aide","#panier":"commande achat"})[a.hash]||"";
      entrees.push({titre,ancre:a.hash,legende:"Rubrique",mots});
    }
    for(const entree of entrees)entree.cle=normaliser(entree.titre+" "+entree.mots);
    function proposer(){
      const termes=normaliser(saisie.value).split(" ").filter(Boolean);
      const trouves=termes.length?entrees.filter(item=>termes.every(mot=>item.cle.includes(mot))):entrees.slice(0,3);
      info.textContent=!termes.length?"La collection":!trouves.length?"Aucun résultat. Essayez « étui » ou « socle ».":
        trouves.length+(trouves.length>1?" résultats":" résultat");
      const fragment=document.createDocumentFragment();
      for(const entree of trouves){
        const li=document.createElement("li"),a=document.createElement("a"),prix=document.createElement("small");
        a.href=entree.ancre;
        if(entree.image){
          const image=entree.image.cloneNode();a.append(image);illustrer(a);
        }
        prix.textContent=entree.legende;
        a.append(entree.titre,prix);li.append(a);fragment.append(li);
      }
      liste.replaceChildren(fragment);liste.scrollTop=0;
    }
    function ouvrirRecherche(){
      signal("recherche");focus(loupe);saisie.value="";proposer();
      recherche.showModal();recherche.scrollTop=0;focus(saisie);
    }
    loupe.hidden=false;
    loupe.addEventListener("click",ouvrirRecherche);
    document.addEventListener("keydown",e=>{
      if(e.key!=="/"||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||q("dialog[open]")||
         e.target.closest("input,textarea,select,[contenteditable]"))return;
      e.preventDefault();ouvrirRecherche();
    });
    saisie.addEventListener("input",proposer);
    recherche.addEventListener("keydown",e=>{
      if(e.key==="Escape"){e.preventDefault();recherche.close();return}
      if(e.key==="Enter"&&e.target===saisie){e.preventDefault();q("a",liste)?.click();return}
      if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;
      e.preventDefault();
      const choix=[saisie,...tous("a",liste)],i=choix.indexOf(e.target);
      const suivant=choix[(i+choix.length+(e.key==="ArrowDown"?1:-1))%choix.length];
      suivant.focus();
    });
    recherche.addEventListener("click",e=>{
      if(e.target.closest("a,button"))recherche.close();
      else if(e.target===recherche){
        const b=recherche.getBoundingClientRect();
        if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)recherche.close();
      }
    });
  }

  // Module autonome, seulement au premier survol pertinent. Les liens,
  // les vues produits et le zoom restent indépendants de WebGL.
  const souris=matchMedia("(pointer:fine) and (hover:hover) and (prefers-reduced-motion:no-preference)");
  function onde(e){
    if(!souris.matches||e.pointerType!=="mouse"||!e.target.closest?.("#collection :is(.volume,.macro-cadre)"))return;
    document.removeEventListener("pointerover",onde);
    import("/Site-Pokemon/assets/ondulation.js").then(m=>m.activer(e)).catch(()=>{});
  }
  if(options["onde"]&&q("#collection"))document.addEventListener("pointerover",onde,{passive:true});
})();
