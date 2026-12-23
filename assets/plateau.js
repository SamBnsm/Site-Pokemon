/* La caméra suit la position du document. Les gestes sont gérés par parcours.js. */
(() => {
  "use strict";
  const q=(s,p=document)=>p.querySelector(s), section=q(".ouverture");
  if(!section)return;
  const telephone=matchMedia("(max-width:540px), (max-width:980px) and (max-height:500px)");
  const scene=q(".plateau"), choix=q(".choix"), titre=q(".focus-article"),
    feu=q(".fournaise"), poudre=q(".poudre"), halo=q(".halo-sol"), mot=q(".manifeste"),
    lignes=[...section.querySelectorAll(".passage")], index=q(".jalons"), guide=q(".guide"),
    calme=matchMedia("(prefers-reduced-motion:reduce)");
  const articles=[...document.querySelectorAll("[data-carte]")].map(a=>({
    nom:a.textContent,ref:a.dataset.carte,usage:a.dataset.usage,lien:a.hash,
    texte:q(".resume-produit",document.getElementById(a.hash.slice(1))).textContent
  }));
  const detail=[
    ["Pleine vue","Exposez votre carte à la verticale.","Arc translucide","La base laisse apparaître le bord inférieur de la carte."],
    ["À emporter","Glissez une carte dans l’étui par le haut.","Ouverture haute","L’encoche arrondie facilite le retrait de la carte."],
    ["En série","Rassemblez vos cartes dans un seul classeur.","Neuf pochettes","Chaque page illustrée permet de présenter neuf cartes."]
  ];
  const planche=new Image();
  planche.decoding="async";
  let chargementPlanche=null;
  // Commencer le transfert en quittant l'accueil, puis laisser le décodage
  // au worker. L'affiche et les cartes partagent les
  // mêmes octets si le studio n'est pas encore prêt à la fin du combat.
  function prechargerPlanche(){
    if(chargementPlanche||!window.Worker||!toile.transferControlToOffscreen||
       !window.createImageBitmap||!URL.createObjectURL)return;
    affiche.style.backgroundImage="none";
    const signal=window.AbortSignal?.timeout?.(10000);
    chargementPlanche=fetch("/Site-Pokemon/assets/energies.svg",{priority:"low",signal}).then(reponse=>{
      if(!reponse.ok)throw Error("Planche indisponible");
      return reponse.blob();
    }).then(fichier=>{
      const url=URL.createObjectURL(fichier);
      affiche.style.backgroundImage='url("'+url+'")';
      return {url,fichier};
    }).catch(()=>{affiche.style.backgroundImage="";return null});
  }
  async function chargerPlanche(){
    if(!planche.src)planche.src=(await chargementPlanche)?.url||"/Site-Pokemon/assets/energies.svg";
    if(!planche.naturalWidth)await planche.decode();
    return planche;
  }
  const navigation=q(".nav"), orbite=document.createElement("div");
  orbite.className="rail-orbital";
  orbite.setAttribute("aria-hidden","true");
  scene.append(orbite);
  // Deux plans de particules. Un seul mouvement par plan, même en remontant.
  const azur=document.createElement("div"),aurore=document.createElement("div");
  azur.className="aurore azur";aurore.className="aurore iris";
  poudre.before(azur,aurore);
  let anneaux=[];
  const creerAnneaux=()=>[0,1].map(plan=>{
    const piste=document.createElement("div");
    piste.className="eclats-orbite";
    piste.setAttribute("aria-hidden","true");
    for(let i=0;i<18;i++){
      const e=document.createElement("i");
      e.style.transform="rotate("+(i*137.51+plan*31)+"deg) translateX("+(17+((i*13+plan*6)%38))+"vmax)";
      piste.append(e);
    }
    scene.append(piste);
    return piste;
  });
  function monterAnneaux(){
    if(!anneaux.length&&!calme.matches&&!section.classList.contains("statique"))anneaux=creerAnneaux();
  }
  const pi=Math.PI, clamp=x=>Math.min(1,Math.max(0,x)), mel=(a,b,x)=>a+(b-a)*x;
  function courbe(a,b,p){
    const t=clamp((p-a)/(b-a));return t*t*(3-2*t);
  }
  const mod=(a,n)=>(a%n+n)%n;
  let approche=-1,largeur=0,hauteur=0,ouvrier,boutique=false;
  let toile=q("#orbite"),moteur,w=0,h=0,course=1,depart=0,raf=0,angle=0,but=0,origine=0,
    temps=0,precedent=-1,position=-2,vue=true;
  // CSSOM relit « 1 » pour « 1.000 ». Comparer la même forme pour éviter
  // de réécrire tous les calques transparents à chaque image.
  const op=(el,a)=>{const v=String(Math.round(clamp(a)*1000)/1000);if(el.style.opacity!==v)el.style.opacity=v};
  // Import explicite seulement. La photo ne quitte pas cet onglet.
  const source=q("#scan-local"), importer=q(".importer"), message=q(".retour-import");
  // Conserver uniquement les fichiers choisis, sans copie des pixels, afin
  // de pouvoir réimprimer les faces si le pilote graphique se déconnecte.
  const rectos=new Map();
  let dernierMessage;
  function informer(texte){
    message.textContent=texte;
    clearTimeout(dernierMessage);
    dernierMessage=setTimeout(()=>{message.textContent=""},4500);
  }
  function libelle(i){
    importer.textContent=rectos.has(i)?"Retirer ma carte":"＋ Ma carte en 3D";
  }
  async function imprimerFace(i,fichier){
    if(!fichier&&!self.protectionOrbite)await import("/Site-Pokemon/assets/marquage.js");
    const dessin=fichier?await createImageBitmap(fichier):self.protectionOrbite(await chargerPlanche(),i);
    try{
      if(fichier&&dessin.width>dessin.height)return null;
      return await createImageBitmap(dessin,{resizeHeight:1408,resizeWidth:1008,resizeQuality:"high"});
    }finally{dessin.close?.()}
  }
  async function remplacer(i,fichier){
    const cible=moteur;
    if(!cible)return;
    importer.disabled=true;
    try{
      if(fichier&&(!["image/jpeg","image/png","image/webp"].includes(fichier.type)||fichier.size>16000000)){
        informer("Choisissez une image JPG, PNG ou WebP de 16 Mo maximum.");return;
      }
      const face=await imprimerFace(i,fichier);
      if(!face){informer("Choisissez une photo verticale de votre carte.");return}
      try{
        if(cible!==moteur){informer("Le studio redémarre, réessayez l’import.");return}
        cible.remplacer(i,face);
      }finally{face.close()}
      if(fichier)rectos.set(i,fichier);else rectos.delete(i);
      libelle(precedent);position=-2;prevoir();
      informer(fichier?"Carte ajoutée sur cet appareil uniquement.":"Carte retirée.");
    }catch{informer("Image illisible. Essayez un fichier JPG, PNG ou WebP.")}
    finally{importer.disabled=false}
  }
  importer.onclick=()=>{
    if(rectos.has(precedent))remplacer(precedent,null);
    else{source.value="";source.click()}
  };
  source.onchange=()=>{if(source.files.length)remplacer(precedent,source.files[0])};
  function ecrire(id){
    if(id===precedent)return;
    precedent=id;libelle(id);
    halo.style.backgroundColor=["#ff5b22","#00b5ff","#29ffd4"][id];
    scene.dataset.energie=["feu","eau","plante"][id];
    const a=articles[id],d=detail[id];
    titre.textContent=a.nom;titre.href=a.lien;
    [[a.nom,a.texte],[d[0],d[1]],[d[2],d[3]]].forEach(([nom,texte],i)=>{
      q("strong",lignes[i]).textContent=nom;q("p",lignes[i]).textContent=texte;
    });
  }
  let hauteurVue=0;
  function dimensions(e){
    hauteurVue=innerHeight;
    const largeurScene=scene.clientWidth,hauteurScene=scene.clientHeight;
    if(!largeurScene||!hauteurScene)return;
    const haut=section.getBoundingClientRect().top+scrollY;
    const longueur=Math.max(1,section.offsetHeight-hauteurScene);
    const plafond=telephone.matches&&scene.dataset.rendu?.startsWith("2d")?2:2.5;
    const d=Math.min(devicePixelRatio||1,plafond,Math.sqrt(3300000/(largeurScene*hauteurScene)));
    if(e?.type==="resize"&&w===largeurScene&&h===hauteurScene&&
       Math.abs(depart-haut)<.5&&course===longueur&&largeur===Math.round(w*d)&&hauteur===Math.round(h*d))return;
    w=largeurScene;h=hauteurScene;depart=haut;course=longueur;
    largeur=Math.round(w*d);hauteur=Math.round(h*d);
    if(moteur&&!ouvrier){
      if(toile.width!==largeur)toile.width=largeur;
      if(toile.height!==hauteur)toile.height=hauteur;
    }
    cinema=!!q(".galerie-duel.cinema");
    dernierePose=-1;toileVide=false;
    position=-2;prevoir();
  }
  // La géométrie est lue au redimensionnement. Une petite avance prépare
  // le bord du studio avant qu'il n'entre à nouveau dans la fenêtre.
  const direct=q(".direct"),distance=1.82;
  let dernierePose=-1,cinema=false,toileVide=false,dansLeChamp=false;
  // La scène 3D réelle se place dans le même cadre que le film avant
  // son ancre. Les trois cartes prennent le relais du duel.
  function raccorder(y){
    const passe=cinema&&!calme.matches;
    const u=passe?clamp(1+(y-depart)/(distance*h)):1;
    const approche=passe&&u<1&&u>0;
    if(approche||dernierePose!==u){
      // L’ancre est arrondie au pixel par le navigateur. Une fraction de pixel
      // ne doit pas laisser les flèches et les cartes sous pointer-events:none.
      scene.classList.toggle("arrivee",approche&&y<depart-1);
      op(direct,courbe(.828,1,u));
      if(direct.inert!==(u<.975))direct.inert=u<.975;
    }
    // Le décor de la boutique reste fixe quand le dernier éventail s'éloigne.
    const fin=(y-depart-course)/h;
    op(scene,passe?courbe(0,.034,u)*(1-courbe(.02,.87,fin)):1);
    dernierePose=u;
    return u;
  }
  function procheDuStudio(y){
    return !document.hidden && w>0 && h>0 &&
      y+Math.max(hauteurVue,distance*h)>=depart-96 && y<=depart+course+h+96;
  }
  function afficherChoix(visible){
    if(vue===visible)return;
    vue=visible;guide.inert=choix.inert=!visible;
    choix.style.visibility=visible?"visible":"hidden";
  }
  // En cas de chargement lent, ne montrer l'affiche existante qu'une
  // fois la caméra arrivée au studio, jamais au milieu du duel.
  const affiche=q(".affiche",scene);
  let retard=false,delaiAffiche=0;
  function attendreDessin(){
    clearTimeout(delaiAffiche);
    delaiAffiche=setTimeout(()=>{
      retard=true;
      if(moteur&&w&&h)prevoir();
      else dimensions();
    },650);
  }
  function confirmerDessin(){
    if(delaiAffiche){
      clearTimeout(delaiAffiche);delaiAffiche=0;
      retard=false;affiche.style.display="";
    }
    if(!section.classList.contains("visible"))section.classList.add("visible");
  }
  function prevoir(){
    if(!moteur&&!retard)return;
    if(document.hidden){
      if(raf)cancelAnimationFrame(raf);
      raf=0;dansLeChamp=false;position=-2;toileVide=false;
      return;
    }
    if(!raf)raf=requestAnimationFrame(image);
  }
  // Lire la position avec la vidéo, une seule fois par rafraîchissement.
  // Un événement de défilement ne force plus de calcul de mise en page.
  function situer(y){
    if(retard){
      const affichage=y>=depart-1&&y<depart+course+h?"block":"";
      if(affiche.style.display!==affichage)affiche.style.display=affichage;
    }
    if(!moteur)return false;
    const apres=y>depart+course+h*.5;
    if(boutique!==apres){
      boutique=apres;
      navigation.classList.toggle("en-boutique",apres);
    }
    dansLeChamp=procheDuStudio(y);
    if(!dansLeChamp){
      // Si un retour rapide a interrompu un effacement en attente du
      // worker, le redemander à la prochaine entrée avant les cartes.
      position=-2;toileVide=false;
      if(h&&w&&(dernierePose!==0||y>=depart))raccorder(y);
      afficherChoix(!apres||calme.matches);
    }
    return dansLeChamp;
  }
  function decaler(sens){
    origine=angle;but+=sens;temps=performance.now();position=-2;
    if(calme.matches)angle=but;
    prevoir();
  }
  // Les trois références imprimées sont présentées à plat, séparément du rendu 3D.
  const galerie=[...document.querySelectorAll(".fiche-kanto")], dialogue=q(".loupe");
  const agrandi=q(".agrandissement img",dialogue), rang=q(".rang",dialogue);
  // <picture> choisit une résolution mais ne réessaie pas l'autre après
  // une erreur réseau. Conserver les deux URL pour la loupe.
  const tirages=galerie.map(bouton=>{
    const recto=q("img",bouton),source=q("source",bouton);
    const hd=recto.src,apercu=source?.srcset?new URL(source.srcset,document.baseURI).href:hd;
    function secours(){
      if(!recto.complete||recto.naturalWidth||hd===apercu)return;
      recto.removeEventListener("error",secours);
      const autre=recto.currentSrc===apercu?hd:apercu;
      source.media="not all";
      recto.src=autre;
    }
    recto.addEventListener("error",secours);
    secours();
    return {hd,apercu};
  });
  const legendes=[...dialogue.querySelectorAll(".notice > :is(h2,.reference,.auteur)")];
  let selection=0, declencheur, animations=[], contact;
  function annulerLegende(){
    for(const animation of animations)animation.cancel();
    animations=[];
  }
  function consulter(index){
    const sens=Math.sign(index-selection), ouverture=!dialogue.open;
    selection=mod(index,galerie.length);
    const bouton=galerie[selection], d=bouton.dataset, recto=q("img",bouton);
    // Garder le recto à plat. Le cadre et sa légende changent de plan.
    annulerLegende();
    dialogue.dataset.type=d.type;
    rang.style.setProperty("--rang",selection);
    agrandi.alt=recto.alt;
    const {hd,apercu}=tirages[selection];
    agrandi.onerror=()=>{
      if(agrandi.complete&&!agrandi.naturalWidth&&agrandi.src===hd&&apercu!==hd){
        agrandi.onerror=null;
        agrandi.src=apercu;
      }
    };
    if(recto.naturalWidth&&recto.currentSrc&&recto.currentSrc!==hd){
      // Donner tout de suite la bonne carte. Un décodage tardif ne doit jamais
      // réafficher le recto précédent après un balayage rapide.
      agrandi.src=recto.currentSrc;
      const pleine=new Image();
      pleine.src=hd;
      pleine.decode().then(()=>{
        if(dialogue.open&&galerie[selection]===bouton)agrandi.src=pleine.src;
      }).catch(()=>{});
    }else agrandi.src=hd;
    q("#titre-loupe",dialogue).textContent=d.nom;
    q(".reference",dialogue).textContent="MEW "+d.numero+"/165  ·  "+d.type+"  ·  "+d.pv+" PV";
    q(".auteur",dialogue).textContent="Illustration de "+d.artiste;
    rang.textContent=(selection+1)+" / "+galerie.length;
    rang.setAttribute("aria-label",d.nom+", carte "+(selection+1)+" sur "+galerie.length);
    if(ouverture){
      declencheur=bouton;
      dialogue.showModal();
      dialogue.scrollTop=0;
    }
    if(calme.matches||!dialogue.animate)return;
    const origine=ouverture?"translateY(17px)":"translateX("+(sens*24)+"px)";
    animations=legendes.map((el,i)=>el.animate([
      {opacity:0,transform:origine},{opacity:1,transform:"none"}
    ],{duration:ouverture?450:330,delay:(ouverture?80:0)+i*36,easing:"cubic-bezier(.16,1,.28,1)",fill:"backwards"}));
  }
  galerie.forEach((carte,i)=>carte.addEventListener("click",()=>consulter(i)));
  q(".avant",dialogue).onclick=()=>consulter(selection-1);
  q(".apres",dialogue).onclick=()=>consulter(selection+1);
  q(".fermer",dialogue).onclick=()=>dialogue.close();
  dialogue.addEventListener("click",e=>{if(e.target===dialogue)dialogue.close()});
  dialogue.addEventListener("keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault();consulter(selection+(e.key==="ArrowRight"?1:-1));
    }
  });
  // Sur téléphone toute la fiche agrandie répond, boutons et zoom exceptés.
  dialogue.addEventListener("touchstart",e=>{
    contact=null;
    if(e.touches.length!==1||e.target.closest("button")||
       (!telephone.matches&&e.target!==agrandi)||window.visualViewport?.scale>1.01)return;
    const p=e.touches[0];
    contact={x:p.clientX,y:p.clientY,id:p.identifier};
  },{passive:true});
  dialogue.addEventListener("touchcancel",()=>{contact=null},{passive:true});
  dialogue.addEventListener("touchend",e=>{
    const debut=contact;contact=null;
    if(!debut||e.touches.length||!dialogue.open||window.visualViewport?.scale>1.01)return;
    const fin=e.changedTouches[0],dx=fin.clientX-debut.x,dy=fin.clientY-debut.y;
    if(fin.identifier!==debut.id||Math.abs(dx)<Math.max(telephone.matches?12:46,Math.abs(dy)*(telephone.matches?1.15:1.6)))return;
    if(e.cancelable)e.preventDefault();
    consulter(selection-Math.sign(dx));
  },{passive:false});
  // Après un balayage, certains navigateurs absorbent le clic tactile suivant.
  // Valider un appui bref au relâchement sur la commande, une seule fois.
  let appui=null;
  dialogue.addEventListener("touchstart",e=>{
    const bouton=e.target.closest("button");
    appui=bouton&&e.touches.length===1?{bouton,point:e.touches[0],temps:e.timeStamp}:null;
  },{passive:true});
  dialogue.addEventListener("touchcancel",()=>{appui=null},{passive:true});
  dialogue.addEventListener("touchend",e=>{
    const a=appui;appui=null;
    if(!a||e.touches.length||!e.cancelable||!dialogue.open||e.timeStamp-a.temps>550)return;
    const fin=e.changedTouches[0];
    if(Math.hypot(fin.clientX-a.point.clientX,fin.clientY-a.point.clientY)>10||
       !a.bouton.contains(document.elementFromPoint(fin.clientX,fin.clientY)))return;
    e.preventDefault();
    a.bouton.click();
  },{passive:false});
  dialogue.addEventListener("close",()=>{
    if(dialogue.open)return;
    annulerLegende();contact=null;
    if(document.activeElement===document.body)declencheur?.focus({preventScroll:true});
  });
  calme.addEventListener("change",annulerLegende);
  // Sept cadrages de référence, à une hauteur d’écran d’intervalle.
  // Interpolation entre les poses, réversible en conservant la même trajectoire.
  const repos=[0,.217,.35,.467,.58,.735,1];
  function cadrage(p){
    const mesure=p*(repos.length-1),index=Math.min(Math.floor(mesure),repos.length-2);
    const x=mesure-index;
    return mel(repos[index],repos[index+1],x*(1.15-.45*x+.3*x*x));
  }
  const pointeurFin=matchMedia("(hover:hover) and (pointer:fine)");
  const inclinaison={x:0,y:0};
  function orienter(x,y){
    if(inclinaison.x===x&&inclinaison.y===y)return;
    inclinaison.x=x;inclinaison.y=y;
    if(dernierePose<=.73||position>=.85)return;
    position=-2;
    prevoir();
  }
  scene.addEventListener("pointermove",e=>{
    if(!pointeurFin.matches||calme.matches||e.pointerType!=="mouse"||!w||!h)return;
    if(e.target.closest("button,a,input")){orienter(0,0);return}
    const x=(e.clientX-w*.5)/w, y=(e.clientY-h*.5)/h;
    orienter(clamp(.5+x*1.35)*2-1,clamp(.5+y*1.35)*2-1);
  },{passive:true});
  const recentrer=()=>orienter(0,0);
  scene.addEventListener("pointerleave",recentrer);
  calme.addEventListener("change",recentrer);
  pointeurFin.addEventListener("change",recentrer);
  window.addEventListener("blur",recentrer);
  function image(t){
    raf=0;
    const defilement=window.positionOrbite?.(t)??scrollY, reduit=calme.matches;
    if(!situer(defilement))return;
    // Une position de défilement donne la même pose dans les deux sens.
    const p=reduit?0:cadrage(clamp((defilement-depart)/course));
    const u=raccorder(defilement);
    const ouverture=1-courbe(.68,1,u);
    const changement=angle!==but;
    if(!changement&&p===position&&approche===u)return;
    const raccord=p===0&&position===0;
    // Avant la levée de la première carte, les trois modèles sont
    // entièrement sous l'écran. Conserver le premier effacement au retour.
    if(raccord&&!changement&&toileVide&&u<=.22&&approche<=.22){
      approche=u;return;
    }
    approche=u;
    position=p;
    let impulsion=0;
    if(changement){
      const f=clamp((t-temps)/550);
      angle=f===1||reduit?but:mel(origine,but,f*f*(3-2*f));
      if(!reduit)impulsion=Math.sign(but-origine)*Math.sin(f*pi);
      if(angle!==but)raf=requestAnimationFrame(image);
    }
    const courant=Math.round(angle), actif=mod(courant,3);
    ecrire(actif);
    const tel=telephone.matches,mobile=tel?w<=h:w/h<.91,petit=h<530;
    const portrait=tel&&mobile,paysage=tel&&!mobile;
    const H=Math.min(h*(petit?.41:.455),w*(mobile?.67:.81));
    const intro=courbe(0,.154,p),sortie=Math.max(ouverture,courbe(.025,.143,p)),avance=courbe(.105,.234,p),
      retour=courbe(.54,.727,p),lueur=courbe(.605,.74,p),rangee=courbe(.772,.944,p),
      diffuser=courbe(.83,.988,p);
    const detail=avance*(1-retour);
    const fin=rangee;
    // Trois accents liés à la position physique du défilement, réversibles à la molette.
    const plongee=courbe(.12,.23,p)*(1-courbe(.27,.37,p));
    const profil=courbe(.29,.375,p)*(1-courbe(.42,.52,p));
    const rappel=courbe(.51,.605,p)*(1-courbe(.64,.74,p));
    const reculer=courbe(.385,.461,p)*(1-courbe(.48,.558,p));
    const trio=courbe(.497,.578,p)*(1-courbe(.59,.688,p));
    // Réserver la place des coins projetés après inclinaison, en conservant
    // la perspective et les trois plans du studio.
    const ecartTrio=mobile?Math.min(w*(portrait?.224:.249),h*.19):Math.min(w*.132,h*(paysage?.22:.24));
    const tailleTrio=mobile?Math.min(h*.374,w*(portrait?.53:.574)):Math.min(h*(paysage?.455:.538),w*.32);
    const rotation=pi*(courbe(.37,.465,p)+courbe(.595,.716,p));
    const x0=w*(.5+detail*(mobile?.012:paysage?.15:.167)+profil*(mobile?.017:.038));
    const y0=h*(.47+detail*(mobile?(h<650?-.082:-.103):paysage?.064-.026*trio:.041)+.012*retour-.022*fin-.023*plongee-.023*rappel+.045*ouverture);
    const proche=portrait?Math.min(h*(h<650?.423:.478),w*.905,Math.max(h*.34,(h*.366-71)/.553)):
      paysage?Math.min(h*.706,Math.max(.43*h,(h-126)*.93),w*.643):
      mobile?Math.min(h*(h<650?.435:.494),w*.988):Math.min(h*.795,w*.643);
    const taille=-reculer*proche*.155+H*(1-.067*intro+.15*ouverture)+detail*(proche-H*.93)+retour*H*.15;
    const axe=.175*reculer-.115+intro*.04-.125*avance+.295*courbe(.29,.437,p)-.19*courbe(.425,.51,p)+.188*courbe(.49,.65,p)-.18*plongee+.15*profil;
    const tour=.215*rappel-.214-.81*ouverture+.615*intro+2.39*courbe(.225,.355,p)+.752*courbe(.33,.56,p)+2.96*courbe(.55,.704,p);
    const pas=Math.min(H*.956,w*(mobile?.273:.267));
    const liste=[];
    // Au raccord avec le film, seuls les trois modèles de l’éventail sont
    // dans le champ. Garder toute la rangée pendant les rotations du studio.
    const rayon=tel?(paysage&&p>.7?3:changement?2:1):p===0&&!changement?1:7;
    for(let i=courant-rayon;i<=courant+rayon;i++){
      const n=i-angle,b=Math.abs(n);
      const coeur=1-courbe(0,1,b);
      // L'éventail se déplie à partir du milieu. Le rang de chaque fourreau
      // retarde le passage de la crête et décale progressivement sa profondeur.
      const retard=Math.min(4,b)*.028+n*.004;
      const vague=courbe(.725+retard,.812+retard,p)*(1-courbe(.817+retard,.905+retard,p));
      const ecart=n*(.663+.337/(Math.max(1,b)))*pas;
      const hauteur=H*(1-.046*b-.113*(1-coeur));
      const sortieLaterale=Math.max(courbe(.025,.143,p),ouverture*courbe(1,1.92,b));
      // Seuls trois exemplaires composent le premier plan. Les autres
      // restent hors du champ jusqu'au carrousel ou à l'éventail final.
      const marge=courbe(1,1.8,b)*w*.55;
      const x=w*.5+ecart+Math.sign(n)*(marge+(1-coeur)*sortieLaterale*(w*.64+pas));
      const y=h*(.47+.028*Math.sin(n*1.57)+.036*(1-coeur)*Math.sin(1.7*n-2.6*p));
      const defile=portrait?Math.min(h*.352,w*.398):
        paysage?Math.min(h*.31,w*.165):Math.min(h*.352,w*(mobile?.53:.255));
      const raccourci=n*.022;
      const alignement=mel(n*(defile*1.11+Math.min(w*.15,200)),n*defile*.744*(1-raccourci),diffuser);
      let xx=mel(mel(x,x0+ecart,coeur),w*.5+alignement,fin)+vague*Math.sign(n)*defile*.085;
      let yy=mel(mel(y,y0,coeur),paysage?h*.53-n*defile*.15:h*.47-n*defile*.195,fin)-vague*defile*.26;
      let hh=mel(mel(hauteur,taille,coeur),defile*(1-raccourci),fin)*(1+.065*vague+.035*plongee*coeur);
      const reunir=trio*(1-courbe(1,1.58,b));
      if(reunir){
        xx=mel(xx,x0+n*ecartTrio,reunir);
        yy=mel(yy,y0+tailleTrio*(b*.11-.04),reunir);
        hh=mel(hh,tailleTrio*(1-b*.09),reunir);
      }
      // La carte centrale se lève, les deux autres montent en éventail.
      // Les trois trajectoires rejoignent exactement les poses du studio à u = 1.
      const naissance=1-courbe(.61,1,u);
      const trioEntree=naissance*(1-courbe(1,1.65,b));
      const levee=courbe(.22+.075*b,.626+.065*b,u);
      if(trioEntree>0){
        const cote=Math.min(1,b);
        const ecartEntree=Math.min(w*(portrait?.194:mobile?.277:.238),h*.392);
        const hauteurEntree=Math.min(h*(mobile?.484:.632),w*(portrait?.69:mobile?.81:.438));
        xx=mel(xx,w*.5+n*ecartEntree*(.34+.66*courbe(.29,.64,u)),trioEntree);
        yy=mel(yy,h*(.492+.835*(1-levee)+.072*cote-.028*Math.sin(Math.PI*levee)),trioEntree);
        hh=mel(hh,hauteurEntree*(.64+.36*levee)*(1-.156*cote),trioEntree);
      }
      if(xx+hh*.72<0||xx-hh*.72>w||yy-hh*.8>h)continue;
      liste.push({x:xx,y:yy,h:hh,modele:mod(i,3),
        ry:mel(mel(-.54*Math.sin(n*1.72)-n*.186-sortie*Math.sign(n)*.42,tour-n*.65,coeur),2*pi-.242+n*.23,fin)+vague*.54+impulsion*.12+rotation*coeur,
        rx:mel(mel(.17*Math.sin(n*3.86),-.086+.22*detail-.43*plongee+.25*profil-.21*rappel,coeur),n*.11-.04,fin)+vague*.36,
        rz:mel(mel(-.14*Math.cos(n*1.75)+n*.06,axe,coeur),-.13+.055*Math.sin(n),fin)+vague*Math.sign(n)*.19+impulsion*.085,
        reflecteur:.38*plongee-.58*profil+.32*rappel+.48*vague+.19*impulsion,
        lumiere:mel(.43+.57*coeur,.996-.079*Math.max(0,b-2),fin),b});
      if(trioEntree>0){
        const carte=liste[liste.length-1];
        carte.ry=mel(carte.ry,-.13-.19*n+(1-levee)*(1.55-.48*n),trioEntree);
        carte.rx=mel(carte.rx,.62*(1-levee)-.072,trioEntree);
        carte.rz=mel(carte.rz,n*(.22+.16*(1-levee))-.056,trioEntree);
        carte.lumiere=mel(carte.lumiere,1-.095*b,trioEntree);
        carte.reflecteur+=trioEntree*(1.55-2.4*levee+.66*Math.sin(16*u+n));
      }
      if(reunir){
        const pose=liste[liste.length-1];
        pose.ry=mel(pose.ry,coeur*(2*pi-.08)-n*.14,reunir);
        pose.rx=mel(pose.rx,.04,reunir);
        pose.rz=mel(pose.rz,n*.28,reunir);
        pose.lumiere=mel(pose.lumiere,1-b*.09,reunir);
      }
    }
    // Le même geste oriente le relief, la lumière et le dessous de la carte.
    if(!reduit && (inclinaison.x||inclinaison.y)){
      const poids=courbe(.73,1,u)*(1-courbe(.61,.85,p));
      for(const carte of liste){
        const force=poids*(1-courbe(.15,1.3,carte.b));
        carte.ry+=inclinaison.x*.19*force;
        carte.rx-=inclinaison.y*.134*force;
        carte.reflecteur+=(inclinaison.x*.74-inclinaison.y*.34)*force;
      }
    }
    liste.sort((a,b)=>b.b-a.b);
    // Effacer une seule fois après la sortie des cartes à la remontée.
    try{
      if(liste.length||!toileVide)moteur.dessiner(liste,w,h);
    }catch{secourir();return}
    toileVide=!liste.length;
    if(!ouvrier&&!toileVide)confirmerDessin();
    const premier=courbe(.828,1,u)*(1-courbe(.005,.108,p));
    afficherChoix(premier>.001);
    const verrou=premier<=.001||u<.975;
    if(choix.inert!==verrou)guide.inert=choix.inert=verrou;
    op(choix,premier);op(guide,premier);
    op(halo,.45*courbe(.59,.97,u)*(1-courbe(.005,.108,p)));
    if(!reduit&&ouverture<1&&!anneaux.length)monterAnneaux();
    if(!reduit&&anneaux.length){
      const battement=Math.sin(pi*clamp((defilement-depart)/course)*6)**2;
      const intensite=(1-ouverture)*(.43+.49*battement+.19*trio);
      for(let plan=0;plan<2;plan++){
        const piste=anneaux[plan];
        op(piste,intensite);
        if(!intensite)continue;
        const echelle=.82+.17*plan+(.16+plan*.19)*battement;
        const degres=(plan?-1:1)*(206*p+22*ouverture+11*impulsion);
        piste.style.transform="translate3d("+((x0-w*.5)*.8)+"px,"+((y0-h*.5)*.79)+"px,0) rotate("+degres+"deg) scale("+echelle+")";
      }
    }
    // Les décors et légendes qui suivent ne dépendent que de p. Une
    // première mise à zéro suffit pendant le raccord dans les deux sens.
    if(raccord)return;
    if(!reduit){
      const reveal=courbe(.015,.13,p)*(1-courbe(.43,.58,p));
      const sweep=courbe(.63,.78,p)*(1-courbe(.84,.977,p));
      op(orbite,.58*reveal+.69*sweep);
      if(reveal+sweep>0){
        orbite.style.transform="translate(-50%,-50%) rotate("+(-23+27*avance-18*retour+14*fin)+"deg) scale("+(1+.15*plongee-.13*retour)+")";
      }
    }else op(orbite,0);
    const bleu=courbe(.24,.342,p)*(1-courbe(.375,.46,p));
    const violet=courbe(.37,.46,p)*(1-courbe(.48,.573,p));
    op(azur,bleu);op(aurore,violet);
    op(feu,courbe(.035,.2,p)*(1-courbe(.763,.889,p))*(1-.89*bleu-.94*violet));
    op(poudre,lueur*(1-courbe(.75,.875,p)));
    const texte=courbe(.651,.732,p)*(1-courbe(.767,.86,p));
    op(mot,texte*.82);
    if(texte)mot.style.transform="translate(-50%,-50%) scale("+(1+(1-texte)*(mobile?.05:.28))+") skewX(-8deg)";
    const bornes=[.115,.285,.406,.509,.615];
    const fonds=courbe(.107,.165,p)*(1-courbe(.587,.642,p));
    op(index,fonds);
    for(let i=0;i<4;i++){
      const a=courbe(bornes[i]-.003,bornes[i]+.018,p),z=courbe(bornes[i+1]-.018,bornes[i+1]+.003,p);
      const v=a*(1-z);
      op(lignes[i],v);
      if(v)lignes[i].style.transform="translate3d("+(-16*(1-a))+"%,"+(55*(1-a)-52*z)+"%,0)";
      index.children[i].classList.toggle("allume",v>.5);
    }
  }
  function demarrer(){
    importer.hidden=typeof createImageBitmap!=="function";
    precedent=-1;
    section.classList.add("prete");
    requestAnimationFrame(()=>dimensions());
  }
  function afficheSeule(){
    clearTimeout(delaiAffiche);delaiAffiche=0;
    retard=false;affiche.style.display="";
    cinema=false;dernierePose=-1;
    scene.classList.remove("arrivee");
    scene.style.transform="";
    scene.style.opacity="";
    direct.inert=false;
    direct.style.opacity="";
    afficherChoix(true);
    choix.inert=false;
    op(choix,1);
    for(const el of [feu,poudre,mot,index,orbite,azur,aurore,...anneaux,...lignes])op(el,0);
    section.classList.remove("prete","visible");
    section.classList.add("statique");
    moteur=null;
    if(raf)cancelAnimationFrame(raf);
    raf=0;
    toile.hidden=true;importer.hidden=true;
  }
  function secourir(){
    if(!ouvrier&&!moteur)return;
    const dernierRecours=scene.dataset.rendu==="2d";
    ouvrier?.terminate();ouvrier=null;moteur=null;
    if(raf)cancelAnimationFrame(raf);
    raf=0;
    importer.hidden=true;
    if(dernierRecours)afficheSeule();
    else {attendreDessin();lancer(true).catch(afficheSeule)}
  }
  function lancerOuvrier(){
    const agent=ouvrier=new Worker("/Site-Pokemon/assets/metal.js");
    let derniere=null,occupe=false,envoi=0,controle=0,avecCartes=false;
    function relayer(){
      clearTimeout(controle);
      if(agent===ouvrier)secourir();
    }
    // Un pilote suspendu peut ne renvoyer ni image ni erreur. Une seule
    // minuterie surveille la série, sans surveiller l'onglet masqué.
    function verifier(){
      controle=0;
      if(agent!==ouvrier||moteur&&!occupe)return;
      if(!document.hidden&&performance.now()-envoi>=(moteur?2200:12000))relayer();
      else controle=setTimeout(verifier,1200);
    }
    function transmettre(){
      if(occupe||!derniere||agent!==ouvrier)return;
      if(!dansLeChamp||document.hidden){derniere=null;return}
      occupe=true;envoi=performance.now();avecCartes=derniere.liste.length>0;
      if(!controle)controle=setTimeout(verifier,2300);
      try{agent.postMessage(derniere)}catch{relayer()}
      derniere=null;
    }
    agent.onerror=e=>{e.preventDefault();relayer()};
    agent.onmessageerror=relayer;
    agent.onmessage=({data})=>{
      if(agent!==ouvrier)return;
      if(data==="secours"){relayer();return}
      if(data==="pret"||data==="pret-2d"){
        clearTimeout(controle);controle=0;
        moteur={
          dessiner(liste,w,h){derniere={liste,w,h,largeur,hauteur};transmettre()},
          remplacer(i,face){agent.postMessage({face,i},[face])}
        };
        scene.dataset.rendu=data==="pret"?"3d-parallele":"2d-parallele";demarrer();
      }else if(data==="image"){
        if(avecCartes&&!toileVide&&dansLeChamp)confirmerDessin();
        occupe=false;transmettre();
      }
    };
    const surface=toile.transferControlToOffscreen();
    const envoyer=ressource=>{
      if(agent!==ouvrier)return;
      try{agent.postMessage({toile:surface,articles,fichier:ressource?.fichier},[surface])}
      catch{relayer()}
    };
    if(chargementPlanche)chargementPlanche.then(envoyer);
    else envoyer();
    envoi=performance.now();controle=setTimeout(verifier,12000);
  }
  async function lancer(secours=false){
    if(!secours&&window.Worker&&toile.transferControlToOffscreen&&window.createImageBitmap){
      try{lancerOuvrier();return}
      catch{ouvrier?.terminate();ouvrier=null}
    }
    // Le worker importe lui-même les textures. Ne charger ces modules
    // dans la page que si le navigateur a besoin du rendu de secours.
    await Promise.all([chargerPlanche(),import("/Site-Pokemon/assets/dos-carte.js"),import("/Site-Pokemon/assets/marquage.js")]);
    try{
      if(!secours)await import("/Site-Pokemon/assets/metal.js");
      const gl=!secours&&toile.getContext("webgl",{antialias:true,alpha:true,depth:false,failIfMajorPerformanceCaveat:true});
      if(!gl)throw Error("Rendu 2D");
      moteur=await window.metalOrbite(gl,articles,planche);
      toile.addEventListener("webglcontextlost",secourir,{once:true});
      scene.dataset.rendu="3d";
    }catch{
      await import("/Site-Pokemon/assets/secours.js");
      // Garder le dernier dessin à l'écran jusqu'à la fin de la préparation.
      // La surface transférée ne peut pas être redimensionnée par la page.
      const copie=toile.cloneNode();
      const repli=await window.secoursOrbite(copie,articles,planche);
      for(const [i,fichier] of rectos){
        let face;
        try{face=await imprimerFace(i,fichier);repli.remplacer(i,face)}
        catch{rectos.delete(i);informer("Réimportez votre carte pour l’afficher.")}
        finally{face?.close()}
      }
      toile.replaceWith(copie);toile=copie;
      moteur=repli;
      toile.addEventListener("contextlost",secourir,{once:true});
      scene.dataset.rendu="2d";
    }
    demarrer();
  }
  // Déplacement horizontal à la souris. Les gestes tactiles restent au parcours.
  let prise=null;
  scene.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="mouse"||e.button!==0||!vue||choix.inert||
        e.target.closest("button,a,input,select,textarea,[contenteditable]"))return;
    prise={x:e.clientX,y:e.clientY,id:e.pointerId};
    scene.setPointerCapture(e.pointerId);
  });
  scene.addEventListener("lostpointercapture",()=>{prise=null});
  scene.addEventListener("pointerup",e=>{
    if(!prise||prise.id!==e.pointerId)return;
    const dx=e.clientX-prise.x,dy=e.clientY-prise.y;
    prise=null;
    if(vue&&!choix.inert&&Math.abs(dx)>Math.max(40,Math.abs(dy)*1.3))decaler(dx<0?1:-1);
  });
  q(".recul").onclick=()=>decaler(-1);q(".suite").onclick=()=>decaler(1);
  addEventListener("resize",dimensions);
  addEventListener("scroll",prevoir,{passive:true});
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)prevoir();
    else if(moteur)dimensions();
  });
  calme.addEventListener("change",dimensions);
  // Priorité au premier dessin du film et à la sortie de la galerie.
  const gestes=["wheel","touchstart","pointerdown","keydown","scroll","hashchange","orbite:depart-duel"];
  const auDepart=()=>!location.hash||location.hash==="#contenu"||location.hash==="#duel";
  let preparation=false,attente=0,disposition=0,dernierDepart=0;
  function approcher(){
    disposition=0;
    section.classList.add("approche");
  }
  function preparer(e){
    if(preparation)return;
    // Laisser le début du duel et les premiers gestes au lecteur vidéo.
    // Les liens directs et les sauts de position gardent la priorité.
    const y=scrollY,hauteur=hauteurVue||innerHeight;
    const debut=!calme.matches&&y<hauteur*2&&auDepart();
    if(e&&debut&&(e.type==="pointerdown"||e.type==="touchstart"))return;
    // Un demi-tour sur les premières poses ne doit pas démarrer le studio.
    // Les liens directs et la navigation sans animation restent immédiats.
    if(e&&debut&&telephone.matches&&e.type!=="hashchange"){
      // Annuler le réveil différé dès le changement de direction, y compris
      // si la caméra reste un instant bloquée sur la même pose du duel.
      const retour=e.detail?.sens<0||y<dernierDepart;
      dernierDepart=y;
      if(retour||y<hauteur*.32){
        if(attente){clearTimeout(attente);attente=0}
        if(retour&&disposition){cancelAnimationFrame(disposition);disposition=0}
        return;
      }
    }
    prechargerPlanche();
    // La galerie animée et le film se superposent pendant le premier
    // écran. Lancer les textures juste après, même sur une machine lente
    // où la galerie met plus de 320 ms à s'effacer.
    if(e&&debut&&y<hauteur&&e.type!=="hashchange"){
      // Préparer la mise en page hors champ avant de démarrer le moteur
      // et avant que les calques du titre quittent l'écran.
      if(telephone.matches&&y>=hauteur*.65&&!disposition&&!section.classList.contains("approche"))
        disposition=requestAnimationFrame(approcher);
      if(!attente)attente=setTimeout(preparer,850);
      return;
    }
    clearTimeout(attente);
    preparation=true;
    for(const nom of gestes)removeEventListener(nom,preparer);
    // Ne pas réveiller tous les calques du studio pendant la même image
    // que la lecture de la texture des cartes.
    if(!disposition&&!section.classList.contains("approche")){
      if(debut)requestAnimationFrame(()=>requestAnimationFrame(approcher));
      else approcher();
    }
    attendreDessin();
    lancer().catch(afficheSeule);
    // Le premier geste donne la priorité aux cartes. Les particules ne
    // sont visibles qu'à u > .68 et un accès direct les monte dans image().
    if(debut&&telephone.matches)setTimeout(()=>{
      if(!document.hidden&&scrollY>=y)monterAnneaux();
    },420);
    else if(debut&&window.requestIdleCallback)requestIdleCallback(monterAnneaux,{timeout:850});
    else if(debut)setTimeout(monterAnneaux,800);
    else monterAnneaux();
  }
  if(!auDepart()||scrollY>0)preparer();
  else {
    for(const nom of gestes)addEventListener(nom,preparer,{passive:true});
    addEventListener("pageshow",e=>{if(e.persisted&&scrollY>0)preparer()});
  }
})();
