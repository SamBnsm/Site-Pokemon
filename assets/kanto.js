/* Ciel de Kanto. Aucun visuel du JCC n'est traité par les animations. */
(() => {
  "use strict";
  const q=(s,p=document)=>p.querySelector(s),tous=(s,p=document)=>[...p.querySelectorAll(s)];
  const hero=q(".kanto");
  const mouvement=matchMedia("(prefers-reduced-motion:no-preference)");
  const mobile=matchMedia("(max-width:820px)");
  const telephone=matchMedia("(pointer:coarse) and (max-width:540px), (pointer:coarse) and (max-width:980px) and (max-height:500px)");
  const nav=q(".nav"),choix=q(".liaisons"),menu=q(".menu-k");
  if(!nav||!choix||!menu)return;
  const liens=tous("a",choix);
  const clicCourt={easing:"cubic-bezier(.16,1,.28,1)"};
  if(!hero){
    for(const lien of liens)lien.removeAttribute("aria-current");
    return;
  }
  // Un même repère pour les fonds, le soleil et les raccourcis, même
  // quand la hauteur change après l’ouverture d’une fiche ou du panier.
  const ecrin=q(".ecrin"),heures=q(".heures"),ciel=q(".journee"),
    soir=q(".ciel-soir"),nuit=q(".ciel-nuit"),soleil=q(".astre"),
    couchant=q("i",soleil),ombre=q(".ombre-lecture"),halo=q(".rayonnement");
  const destinations={aube:q("#energies"),soir:q("#collection"),nuit:q(".pied-boutique")};
  for(const bouton of tous("[data-heure]",heures)){
    bouton.onclick=()=>{
      const section=destinations[bouton.dataset.heure];
      section.scrollIntoView({behavior:mouvement.matches?"smooth":"instant",block:"start"});
      if(!section.hasAttribute("tabindex"))section.tabIndex=-1;
      section.focus({preventScroll:true});
    };
  }
  heures.hidden=false;
  // Les trois paysages se chargent avant d’entrer dans le champ.
  const duel=q(".galerie-duel.cinema");
  const gestes=["pointerdown","wheel","touchstart","keydown","scroll"];
  function preparerCiel(e){
    // Pendant le premier geste le film est opaque. Garder le décodage
    // du panorama hors de la sortie du titre et des cartes de l'accueil.
    if(e&&mouvement.matches&&duel&&
       !e.target.closest?.("a,[data-heure]")&&e.type!=="keydown")return;
    for(const nom of gestes)removeEventListener(nom,preparerCiel);
    ciel.classList.add("pret");
  }
  if(location.hash)preparerCiel();
  else for(const nom of gestes)addEventListener(nom,preparerCiel,{passive:true});
  let course=1,largeur=1,hauteur=1,rayon=0,depart=0,dernierY=-1;
  function opacite(el,x){
    const rendu=String(Number(x.toFixed(4)));
    if(el.style.opacity!==rendu)el.style.opacity=rendu;
  }
  function lumiere(y){
    if(dernierY===y)return;
    dernierY=y;
    const p=borner(y/course);
    const courbe=(a,b)=>{const t=borner((p-a)/(b-a));return t*t*(3-2*t)};
    // Pas de minuterie ni d’inertie ici. La position reste identique au retour.
    if(p>.4&&!ciel.classList.contains("nuit-prete"))ciel.classList.add("nuit-prete");
    opacite(soir,courbe(.025,.634));
    opacite(nuit,courbe(.632,1));
    opacite(ombre,courbe(0,.086)*(.49+.51*courbe(.54,.795)));
    opacite(couchant,courbe(.23,.89));
    opacite(halo,1-courbe(.84,1));
    // Plans avec vitesses distinctes. Les marges de la toile restent hors champ.
    if(mouvement.matches){
      if(p<.68)cielMatin.style.transform="translate3d(0,"+((.48-p)*8).toFixed(3)+"%,0)";
      if(p>.025)soir.style.setProperty("--recul",((.54-p)*4.7).toFixed(3)+"%");
      if(p>.63)nuit.style.setProperty("--recul",((.72-p)*2.8).toFixed(3)+"%");
    }
    opacite(soleil,1-courbe(.935,1));
    const x=largeur*(.924-.041*courbe(.56,1));
    const bas=hauteur*.66+rayon+2;
    const h=depart+(bas-depart)*p;
    halo.style.transform=soleil.style.transform="translate3d("+(x-rayon).toFixed(2)+"px,"+(h-rayon).toFixed(2)+"px,0)";
  }

  const titre=q(".lettrage"),lettres=tous("path",titre);
  const cercle=q(".couronne"), aura=q(".aura-trio"), cielMatin=q(".ciel-jour img");
  const bandeau=q(".voute p"),orbites=tous(".orbite-lum"),invitation=q(".invitation");
  // Les deux plans du ciel sont créés uniquement sur un écran de téléphone.
  // Ils suivent l'horloge de l'accueil, sans boucle supplémentaire.
  let panorama=null,nuage=null,dernierEclat=-Infinity;
  const eclats=new Set();
  function etincelles(e){
    if(!e.detail||performance.now()-dernierEclat<140||!Element.prototype.animate)return;
    const bouton=e.target.closest?.(".invitation,.cadran button,.nav a,.audio,.choix button,.bouton,.volet summary");
    if(!bouton||bouton.closest("dialog"))return;
    dernierEclat=performance.now();
    for(let i=0;i<9;i++){
      const point=document.createElement("i");
      point.className="etincelle";
      point.setAttribute("aria-hidden","true");
      point.style.cssText="left:"+e.clientX+"px;top:"+e.clientY+"px;width:"+(2+i%4)+"px;color:"+(i%2?"#ffd68a":"#ff764c");
      document.body.append(point);
      const a=i/9*2*Math.PI,l=27+(i%3)*16;
      const anim=point.animate([{transform:"scale(.6)"},{opacity:1,offset:.12},
        {opacity:0,transform:"translate("+Math.cos(a)*l+"px,"+(Math.sin(a)*l+5)+"px) scale(.1)"}],
        {duration:560,easing:"cubic-bezier(.17,.61,.31,1)"});
      eclats.add(anim);
      anim.onfinish=anim.oncancel=()=>{point.remove();eclats.delete(anim)};
    }
  }
  function decorTactile(){
    if(!telephone.matches||!mouvement.matches){
      panorama?.remove();
      panorama=nuage=null;
      document.removeEventListener("click",etincelles);
      for(const a of eclats)a.cancel();
      return;
    }
    if(panorama)return;
    panorama=document.createElement("div");
    panorama.className="panorama";
    const filantes=document.createElement("div");
    filantes.className="filantes";
    for(let i=0;i<3;i++)filantes.append(document.createElement("i"));
    nuage=document.createElement("div");
    nuage.className="poussiere";
    for(let i=0;i<14;i++){
      const grosse=i%5===0,etoile=document.createElement(grosse?"b":"i");
      const place=4+((i*33.3+4.4)%22),x=i%2?100-place:place;
      etoile.style.cssText="--x:"+x+"%;--y:"+(grosse?43+i*7%40:4+i*23%54)+"%;--r:"+(-i*.65)+"s;--d:"+(grosse?3+i%4:6+i%7)+"s;--e:"+(grosse?7+i%9:1+i%3)+"px";
      nuage.append(etoile);
    }
    panorama.append(filantes,nuage);
    ecrin.prepend(panorama);
    document.addEventListener("click",etincelles);
    avant=-5;
    prevoir();
  }
  // Le bouton panier est en dehors de la liste de liens, entre la
  // collection et l'aide dans l'ordre de lecture de la page.
  const panier=q(".nav-panier",nav),aide=liens.findIndex(a=>a.hash==="#aide");
  if(panier&&aide>=0&&q("#panier"))liens.splice(aide,0,panier);
  const zones=liens.map(a=>document.getElementById(a.hash.slice(1)));
  let bordFilm=0,derriere=false;
  let seuils=[],seuilLecture=0,taille=0,courant=liens.findIndex(a=>a.hasAttribute("aria-current")),
    frame=0,px=0,py=0,rx=0,ry=0,dernier=0,avant=-5,mesureRequise=true;
  const borner=x=>Math.min(1,Math.max(0,x));
  function dimensions(){
    taille=hero.offsetHeight;
    largeur=ciel.clientWidth;hauteur=ciel.clientHeight;
    // À faible hauteur, laisser le temps d’atteindre le bas de la galerie.
    seuilLecture=taille-.84*Math.min(taille,hauteur);
    rayon=soleil.getBoundingClientRect().width*.5;
    depart=Math.max(nav.offsetHeight+rayon+5,hauteur*(largeur/hauteur<.7?.124:.18));
    course=Math.max(1,document.documentElement.scrollHeight-document.documentElement.clientHeight);
    dernierY=-1;
    seuils=zones.map(el=>el.id==='duel'?(mouvement.matches?seuilLecture:Infinity):
      el.getBoundingClientRect().top+scrollY-innerHeight*.34);
    bordFilm=duel?destinations.aube.getBoundingClientRect().top+scrollY:0;
    avant=-5;
  }
  function prevoir(){if(!frame)frame=requestAnimationFrame(animer)}
  function mesurerAuRendu(){mesureRequise=true;prevoir()}
  function animer(t){
    frame=0;
    if(mesureRequise){mesureRequise=false;dimensions()}
    const y=window.positionOrbite?.(t)??scrollY;
    // Laisser le studio finir ses textures avant de décoder les panoramas
    // sur téléphone. Le combat est encore opaque à cet endroit.
    if(y>taille*(mobile.matches?2.45:1.85)&&!ciel.classList.contains("pret"))preparerCiel();
    // Le film est opaque jusqu’au studio. Le panorama sous le film ne
    // nécessite aucun recalcul par image tant que la caméra reste au-dessus.
    const couvert=mouvement.matches&&y<bordFilm;
    if(!couvert||!derriere||dernierY<0)lumiere(y);
    derriere=couvert;
    let actif=0;
    for(let i=1;i<seuils.length;i++)if(y>=seuils[i])actif=i;
    if(actif!==courant){
      if(courant!==-1)liens[courant].removeAttribute("aria-current");
      liens[actif].setAttribute("aria-current","location");
      courant=actif;
    }
    nav.classList.toggle("compacte",y>60);
    if(y>0&&!hero.classList.contains("exploration"))hero.classList.add("exploration");
    hero.classList.toggle("lecture",y>seuilLecture&&mouvement.matches);
    const visible=y<taille;
    hero.classList.toggle("en-vue",visible);
    if(!visible||!mouvement.matches)return;
    const p=borner(y/taille),k=1-Math.exp(-Math.min(68,t-dernier)/99);
    dernier=t;
    const rxAvant=rx,ryAvant=ry;
    rx+=k*(px-rx);ry+=k*(py-ry);
    if(Math.abs(rx-px)+Math.abs(ry-py)>.045)prevoir();
    const bouge=avant<0||rx!==rxAvant||ry!==ryAvant;
    if(bouge) titre.style.transform="translate3d("+(-rx*.72).toFixed(2)+"px,"+(-ry*.72).toFixed(2)+"px,0)";
    // Au retour, recalculer les deux parallaxes dès le premier pixel visible.
    if(p<.78&&(bouge||avant!==p)){
      cercle.style.transform="translate3d("+(-1.5*rx).toFixed(2)+"px,"+(ry*1.6+p*taille*.31).toFixed(2)+"px,0) rotate("+(-p*49-rx*.26).toFixed(2)+"deg) scale("+(1+p*.8).toFixed(3)+")";
      aura.style.transform="translate3d("+(rx*11).toFixed(1)+"px,"+(ry*7+p*taille*.16).toFixed(1)+"px,0)";
    }
    if(avant===p)return;
    // Le lettrage atteint sa butée bien avant la fin de l'effacement.
    const avance=borner(p*2.7);
    if(avant<0||avance!==borner(avant*2.7)){
      bandeau.style.transform="translateY("+(-avance*42)+"px)";
      for(let i=0;i<5;i++){
        const n=i-2;
        lettres[i].style.transform="translate("+n*avance*19+"%,"+((Math.abs(n)*11-24)*avance)+"%) rotate("+n*avance*5+"deg)";
      }
    }
    avant=p;
    // Le voile de la galerie se retire avec le geste, avant d'atteindre
    // le haut du film. Au retour, le même calcul restitue le même éclat.
    const effacement=borner(p/.78);
    opacite(ecrin,1-effacement*effacement*(3-2*effacement));
    panorama?.classList.toggle("estompe",effacement===1);
    if(effacement===1)return;
    if(panorama){
      panorama.style.transform="translate3d(0,"+(p*taille*.25).toFixed(2)+"px,0) scale("+(1+p*.12).toFixed(4)+")";
      nuage.style.transform="translate3d(0,"+(-p*15).toFixed(2)+"%,0)";
    }
    orbites[0].style.transform="rotate("+(-9+p*37)+"deg) scale("+(1+p*.67)+")";
    orbites[1].style.transform="rotate("+(8-p*48)+"deg) scale("+(1+p*.84)+")";
  }
  function centrer(){px=py=0;prevoir()}
  hero.addEventListener("pointermove",e=>{
    if(e.pointerType!=="mouse"||!mouvement.matches||mobile.matches)return;
    px=(e.clientX/innerWidth-.5)*17;
    py=(e.clientY/innerHeight-.5)*12;
    prevoir();
  },{passive:true});
  hero.addEventListener("pointerleave",centrer);
  addEventListener("scroll",prevoir,{passive:true});
  if(!window.ResizeObserver)addEventListener("resize",mesurerAuRendu);
  if(window.ResizeObserver){
    const surveiller=new ResizeObserver(()=>{
      // Le navigateur vient de calculer les rectangles. Les relever avant les écritures.
      dimensions();mesureRequise=false;prevoir();
    });
    for(const zone of [document.body,ciel,q(".accueil")])surveiller.observe(zone);
  }
  addEventListener("pageshow",e=>{if(e.persisted)mesurerAuRendu()});
  const apparitions=[];
  decorTactile();
  telephone.addEventListener("change",decorTactile);
  mouvement.addEventListener("change",()=>{
    decorTactile();
    if(!mouvement.matches)preparerCiel();
    if(!mouvement.matches){
      for(const el of [bandeau,cercle,titre,aura,cielMatin,...orbites,...lettres])el.style.removeProperty("transform");
      for(const a of apparitions)a.cancel();
      ecrin.style.removeProperty("opacity");
      soir.style.removeProperty("--recul");nuit.style.removeProperty("--recul");px=py=rx=ry=0;
    }
    centrer();mesurerAuRendu();
  });
  if(!window.ResizeObserver)mesurerAuRendu();
  if(!matchMedia("(max-width:680px)").matches&&!location.hash&&mouvement.matches&&window.scrollY<2&&titre.animate){
    const delai=document.documentElement.classList.contains("intro")?220:0;
    lettres.forEach((lettre,i)=>apparitions.push(lettre.animate([
      {opacity:0,translate:"0 68px",rotate:"5deg"},{opacity:1,translate:"0 0",rotate:"0deg"}
    ],{duration:780,delay:delai+42*i,easing:clicCourt.easing,fill:"backwards"})));
    for(const el of [bandeau,invitation,heures]){
      apparitions.push(el.animate([{opacity:0,translate:"0 21px"},{opacity:1,translate:"none"}],
        {duration:670,delay:delai+160,easing:clicCourt.easing,fill:"backwards"}));
    }
  }
})();
