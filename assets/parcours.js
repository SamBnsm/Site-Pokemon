/* Un geste désigne une destination. La caméra, le film et le ciel
   partagent la position réelle du document, y compris au retour. */
(()=>{
  "use strict";
  const q=s=>document.querySelector(s), studio=q("#energies"), galerie=q(".galerie-duel");
  if(!studio||!galerie)return;
  const reduit=matchMedia("(prefers-reduced-motion: reduce)");
  const telephone=matchMedia("(max-width:540px), (max-width:980px) and (max-height:500px)");
  const zoom=()=>window.visualViewport?.scale>1.01;
  // Sur téléphone, un mouvement vertical ne doit pas à la fois déplacer la
  // fenêtre nativement et lancer la caméra. Le zoom à deux doigts reste natif.
  function modeTactile(){
    document.documentElement.classList.toggle("parcours-tactile",telephone.matches&&!reduit.matches&&!zoom());
  }
  modeTactile();
  telephone.addEventListener("change",modeTactile);
  reduit.addEventListener("change",modeTactile);
  window.visualViewport?.addEventListener("resize",modeTactile);
  const collection=q("#collection"),menu=q(".menu-k"),haut=el=>Math.round(el.getBoundingClientRect().top+scrollY);
  const articles=[...collection.querySelectorAll(".chapitre"),q("#panier"),q("#confirmation"),q("#aide")];
  const paliers=[...studio.querySelectorAll(".paliers i")];
  let scenes=[],trajet=null,raf=0,mesure=0,relance=0,dernier=0,dir=1,doigt=null;
  let molette=0,derniereFin=0,dernierSens=0,barre=false,lecture=false;
  // Ce script différé est le dernier de la page. Après une coupure réseau,
  // ne relancer qu'une fois le module manquant, sans doubler les écouteurs.
  function reprendre(nom,secours){
    const origine=q('script[src$="/'+nom+'.js"]');
    if(!origine){secours?.();return}
    const suite=document.createElement("script");
    suite.src=origine.src;
    if(secours)suite.onerror=secours;
    document.head.append(suite);
  }
  if(!galerie.dataset.rendu)reprendre("sequence");
  if(!studio.querySelector(".rail-orbital"))reprendre("plateau",()=>{
    // Un seul arrêt sur l'affiche si le studio reste indisponible.
    studio.classList.add("approche","statique");
    reevaluer();
  });
  const libre=()=>!document.hidden&&!q("dialog[open],.nav.guide-ouvert,.nav.apercu-ouvert")&&menu?.getAttribute("aria-expanded")!=="true";
  const accessible=()=>!reduit.matches&&libre();
  const champ=el=>el?.closest?.("input,textarea,select,[contenteditable=true],dialog,.liaisons.ouverte-k,.guide-orbite,.apercu-panier");
  let largeur=0,hauteur=0;
  // Un arrêt se définit par son nom. Entre deux arrêts, garder la fraction
  // parcourue, même si les barres du navigateur changent la hauteur utile.
  function transposer(y,avant){
    for(let i=0;i<avant.length;i++){
      const a=avant[i],b=avant[i+1];
      if(b&&y>=b.a-2)continue;
      const debut=scenes.find(s=>s.nom===a.nom);
      if(!debut)return y;
      if(y<=a.a+2)return debut.a;
      if(y<=a.b+2)return Math.min(debut.b,debut.a+y-a.a);
      const fin=b&&scenes.find(s=>s.nom===b.nom);
      if(!fin)return debut.b;
      return debut.b+(fin.a-debut.b)*(y-a.b)/Math.max(1,b.a-a.b);
    }
    return y;
  }
  function mesurer(){
    mesure=0;
    const avant=scenes;
    const redimensionne=telephone.matches&&avant.length&&!reduit.matches&&!zoom()&&
      (largeur!==innerWidth||hauteur!==innerHeight);
    largeur=innerWidth;hauteur=innerHeight;
    const max=document.documentElement.scrollHeight-innerHeight;
    const ajouter=(nom,y,bas=y)=>{
      const a=Math.max(0,Math.min(y,max));
      if(!scenes.length||a>scenes.at(-1).a+2)
        scenes.push({nom,a,b:Math.min(max,bas>a+38?bas:a)});
    };
    scenes=[];
    ajouter("accueil",0);
    if(studio.classList.contains("statique"))ajouter("studio-0",haut(studio));
    else paliers.forEach((p,i)=>ajouter("studio-"+i,haut(p)));
    // Dans un contenu plus haut que l'écran, la lecture est libre entre
    // son titre et sa dernière commande. Ne jamais sauter une ligne de texte.
    for(const el of articles){
      if(!el||!el.offsetHeight)continue;
      const a=haut(el);
      ajouter(el.id,a,el.id==="aide"?max:a+el.offsetHeight-innerHeight);
    }
    if(trajet){
      const cible=scenes.find(s=>s.nom===trajet.nom);
      if(!cible){annuler();return}
      const y=trajet.lecture!=null?Math.min(cible.b,Math.max(cible.a,cible.a+trajet.lecture)):
        trajet.sens>0?cible.a:cible.b;
      if(redimensionne){
        trajet.depart=transposer(trajet.depart,avant);
        trajet.fin=y;
        const p=progression(trajet.temps/trajet.duree,trajet);
        pose(trajet.depart+(y-trajet.depart)*p);
      }else if(Math.abs(y-trajet.fin)>1){
        const reste=Math.max(180,trajet.duree-trajet.temps);
        Object.assign(trajet,{depart:scrollY,fin:y,duree:reste,temps:0,etape:71,avant:performance.now()});
      }
    }else if(redimensionne&&libre()&&!champ(document.activeElement)){
      const y=transposer(dernier,avant);
      if(Math.abs(scrollY-y)>.6)pose(y);
    }else if(!avant.length)dernier=scrollY;
  }
  function reevaluer(){if(!mesure)mesure=requestAnimationFrame(mesurer)}
  function annuler(){
    clearTimeout(relance);
    if(raf)cancelAnimationFrame(raf);
    raf=0;trajet=null;instant=-1;
  }
  // Suspendre la caméra et son horloge sous les panneaux. Échap reprend
  // à la même pose. Un lien choisi dans le panneau annule le trajet.
  function synchroniserPanneau(){
    const v=trajet;
    if(!v)return;
    if(!libre()){
      if(raf)cancelAnimationFrame(raf);
      raf=0;v.suspendu=true;
    }else if(v.suspendu){
      if(Math.abs(scrollY-dernier)>2){annuler();return}
      v.suspendu=false;v.avant=performance.now();v.blocage=0;
      if(!raf)raf=requestAnimationFrame(tracer);
    }
  }
  const panneaux=new MutationObserver(synchroniserPanneau);
  panneaux.observe(document.body,{subtree:true,attributeFilter:["open"]});
  const navigation=q(".nav");
  if(navigation)panneaux.observe(navigation,{attributeFilter:["class"]});
  if(menu)panneaux.observe(menu,{attributeFilter:["aria-expanded"]});
  document.addEventListener("close",synchroniserPanneau,true);
  // Les rappels d'une même image reçoivent le même horodatage. Relire
  // scrollY après chaque transformation force une mise en page synchrone.
  let instant=-1;
  window.positionOrbite=t=>t===instant?dernier:scrollY;
  function pose(y,t=-1){
    scrollTo({top:y,behavior:"instant"});
    dernier=scrollY;
    instant=t;
  }
  // Rampe courte puis vitesse constante pour tenir la cadence du film.
  const rampe=v=>v.tactile?.026:.064;
  function progression(t,v){
    // Un geste en cours de route reprend la vitesse de la caméra et
    // freine uniquement à la nouvelle destination (cubique d'Hermite).
    if(v.elan!=null)return t*t*(3-2*t)+v.elan*t*(1-t)*(1-t)-v.sortie*t*t*(1-t);
    if(!v.film)return v.tactile?1-(1-t)**3:t*t*(3-2*t);
    const r=rampe(v);
    return t<r?t*t/(2*r*(1-r)):t>1-r?1-(1-t)**2/(2*r*(1-r)):(t-r/2)/(1-r);
  }
  // Inverse de la courbe de défilement. La caméra peut bouger dès le
  // contact, mais reste dans la pose en cours tant qu'elle n'a pas été
  // montrée. La marge sous 0,5 absorbe l'arrondi des pixels au défilement.
  function tempsFilm(v,p){
    const r=rampe(v);
    const d=Math.min(p,1-p)*(1-r);
    const t=d<r/2?Math.sqrt(2*d*r):d+r/2;
    return v.duree*(p<.5?t:1-t);
  }
  const limitePose=v=>tempsFilm(v,(v.etape+.38)/71);
  // Le studio peut se redimensionner pendant la traversée. Résoudre le
  // palier demandé avec les coordonnées courantes, sans empiler les gestes.
  function destination(cible){
    const s=scenes.find(s=>s.nom===cible.nom);
    if(!s||cible.lecture==null)return s;
    const y=Math.min(s.b,s.a+cible.lecture);
    return {...s,a:y,b:y,lecture:y-s.a};
  }
  function confirmer(v){
    if(!v.lecteur.pret(v.sens>0?v.etape:71-v.etape,v.sens))return;
    v.etape++;
    v.blocage=0;
    v.limite=v.etape<71?limitePose(v):v.duree;
  }
  function tracer(t){
    raf=0;
    if(mesure&&telephone.matches){cancelAnimationFrame(mesure);mesurer()}
    const v=trajet;
    if(!v)return;
    let dt=Math.max(0,Math.min(70,t-v.avant));
    // Une inversion commence au milieu du film. Sa première image doit
    // répondre même si le raf a été horodaté juste avant le contact.
    if(v.tactile&&v.pente==null)dt=Math.max(dt,12);
    v.avant=t;
    // Une rafale de molette peut accélérer le film tant que les données
    // suivent. À la remontée, les images sont déjà sur la machine.
    const debit=v.sens>0&&v.etape<71&&(!v.tactile||v.etape>=2)
      ? v.lecteur.rythme?.(v.tactile&&v.allure>1)??1 : 1;
    const allure=debit<1?debit:v.allure;
    v.vitesse+=(allure-v.vitesse)*(1-Math.exp(-dt/105));
    // Après une image coûteuse, ne pas rattraper tout le temps perdu d'un
    // seul coup. Le duel garde ses poses et le studio sa courbe de mouvement.
    const pas=dt*v.vitesse;
    // Un geste isolé garde le temps nécessaire aux 72 poses du duel.
    const plafond=v.tactile?(v.film?33:36):v.film&&(v.etape<71||v.allure===1)?49:Infinity;
    let avance=Math.min(pas,plafond);
    // Au changement de sens, franchir le seuil de l'image voisine dès
    // le premier rafraîchissement si elle est en mémoire. La limite de
    // synchronisation ci-dessous reste active et interdit un saut de pose.
    if(v.inversion&&v.etape<71){
      v.inversion=false;
      const image=v.sens>0?v.etape:71-v.etape;
      if(v.lecteur.pret(image,v.sens))
        avance=Math.max(avance,tempsFilm(v,(v.etape+.54)/71)-v.temps);
    }
    // Au toucher comme à la molette, ne compter que le blocage continu de
    // la pose en cours. Les retards de paquets distincts ne s'additionnent
    // jamais et une accélération ne désactive pas la synchronisation.
    if(v.etape<71){
      if(v.blocage&&t-v.blocage>8000)v.etape=71;
      else if(v.temps+avance>v.limite){
        // Après l'amorce, une recherche terminée depuis le dernier dessin
        // permet d'avancer immédiatement, sans perdre un rafraîchissement.
        if(v.etape>=2)confirmer(v);
        const reste=Math.max(0,v.limite-v.temps);
        if(avance>reste){
          if(!v.blocage)v.blocage=t;
          avance=reste;
        }
      }
    }
    v.temps+=avance;
    if(v.temps>=v.duree){
      // L'affiche remplace la vidéo à y=0. Laisser au lecteur le temps
      // de présenter la dernière pose avant de quitter le plan.
      if(v.tactile&&v.lecteur&&(!v.blocage||t-v.blocage<8000)&&
         !v.lecteur.pret(v.sens>0?71:0,0)){
        if(!v.blocage)v.blocage=t;
        v.temps=v.duree;
        pose(v.sens>0?v.fin-1:1,t);
        v.lecteur.afficher(t);
        raf=requestAnimationFrame(tracer);
        return;
      }
      trajet=null;pose(v.fin,t);
      v.lecteur?.afficher(t);
      if(v.apres){
        const cible=destination(v.apres);
        if(cible){aller(cible,v.sens,v.suite,true,true);return}
      }
      derniereFin=performance.now();dernierSens=v.sens;
      v.suite?.();
      return;
    }
    const p=progression(v.temps/v.duree,v);
    let y=v.depart+(v.fin-v.depart)*p;
    if(v.tactile&&v.film&&v.fin===0)y=Math.max(1,y);
    if(v.tactile&&dt>0)v.pente=(y-dernier)/dt;
    if(avance>0)pose(y,t);
    if(v.lecteur){
      if(avance>0)v.lecteur.afficher(t);
      if(v.etape<2)confirmer(v);
    }
    raf=requestAnimationFrame(tracer);
  }
  function aller(cible,sens,suite=null,tactile=false,rapide=false){
    if(!cible)return;
    const precedent=tactile&&trajet;
    annuler();
    const depart=scrollY,h=Math.max(1,scenes[1].a);
    let apres=null,fin=sens>0?cible.a:cible.b;
    // Au retour depuis les cartes, rejoindre le décor du combat puis
    // parcourir les 72 poses sur leur propre horloge, sans pause au studio.
    if(tactile&&depart>h+2&&fin<h-2){
      apres=cible;cible=scenes[1];fin=h;
    }
    const ecart=Math.abs(fin-depart);
    if(ecart<=2){pose(fin);suite?.();return}
    const film=depart<=h+2&&fin<=h+2;
    const liaison={sens,tactile};
    if(film)dispatchEvent(new CustomEvent("orbite:depart-duel",{detail:liaison}));
    let duree,elan,sortie=0;
    if(tactile&&film){
      duree=2450;
    }else if(precedent||rapide){
      // Continuer à travers la première carte sans freiner jusqu'à
      // l'arrêt, ni repartir d'un coup une fois le combat terminé.
      const vues=ecart/innerHeight;
      duree=Math.max(105,Math.min(340,(apres?155:218)*Math.sqrt(vues)));
      const raccord=Math.min(1.35,2*h*duree/(2450*ecart));
      elan=rapide?raccord:Math.min(2.4,Math.max(.7,(precedent.pente||0)*duree/(fin-depart)));
      if(apres)sortie=raccord;
    }else{
      duree=film?Math.max(250,3850*ecart/h):
        tactile?Math.min(320,Math.max(100,265*Math.sqrt(ecart/innerHeight))):
        Math.min(1150,Math.max(320,815*Math.sqrt(ecart/innerHeight)));
    }
    const lecteur=liaison.lecteur;
    const etape=lecteur&&!precedent&&Math.abs(ecart-h)<=2?0:71;
    trajet={nom:cible.nom,lecture:cible.lecture,tactile,depart,fin,sens,film,suite,apres,temps:0,duree,elan,sortie,blocage:0,avant:performance.now(),lecteur,etape,allure:1,vitesse:1};
    if(tactile&&film){
      // En inversion, retrouver le temps exact de la pose courante sur
      // la courbe inverse. Ne relancer ni l'intro ni une nouvelle rampe.
      const p=Math.max(0,Math.min(1,sens>0?depart/h:1-depart/h));
      trajet.depart=sens>0?0:h;
      trajet.temps=tempsFilm(trajet,p);
      if(lecteur){
        // Partager l'arrondi du lecteur, y compris au demi-index exact.
        // Arrondir la fraction inverse donnerait une image de décalage.
        const image=Math.round(71*Math.max(0,Math.min(1,depart/h)));
        trajet.etape=sens>0?image:71-image;
        trajet.inversion=precedent?.film&&precedent.sens!==sens&&trajet.etape>=2;
      }
      if(rapide||precedent){
        trajet.allure=2;
        trajet.vitesse=rapide?2:Math.max(1,precedent.vitesse);
      }
    }
    if(trajet.etape<71)trajet.limite=limitePose(trajet);
    dir=sens;
    raf=requestAnimationFrame(tracer);
  }
  function repere(sens,tactile=false,y=scrollY){
    for(let i=0;i<scenes.length;i++){
      const s=scenes[i];
      if(y<s.a-2)return sens>0?s:scenes[i-1];
      if(y<=s.b+2){
        // Garder une ligne de contexte en lisant une fiche ou une FAQ longue.
        if(tactile&&(sens>0?y<s.b-2:y>s.a+2)){
          const fin=Math.round(Math.max(s.a,Math.min(s.b,y+sens*innerHeight*.82)));
          return {nom:s.nom,a:fin,b:fin,lecture:fin-s.a};
        }
        if(sens>0)return y>=s.b-2?scenes[i+1]:null;
        return y<=s.a+2?scenes[i-1]:null;
      }
    }
    return null;
  }
  function avancer(sens,repetition=false,tactile=false){
    if(!accessible())return false;
    lecture=false;
    if(mesure||!scenes.length){cancelAnimationFrame(mesure);mesurer()}
    if(tactile&&trajet){
      if(trajet.film){
        // La direction opposée agit sur le plan visible, même si une
        // rafale visait déjà une carte plus loin dans le studio.
        if(sens!==trajet.sens)aller(scenes[sens>0?1:0],sens,null,true);
        else{
          trajet.allure=2;
          if(sens>0){
            const but=trajet.apres&&destination(trajet.apres);
            const cible=repere(1,true,but?.a??trajet.fin);
            if(cible)trajet.apres=cible;
          }
        }
        return true;
      }
      const inverse=sens!==trajet.sens&&(trajet.apres||trajet.depart<=scenes[1].a+2);
      const cible=repere(sens,true,inverse?scrollY:trajet.apres?.a??trajet.fin);
      if(cible)aller(cible,sens,null,true);
      return true;
    }
    if(trajet&&trajet.sens===sens){
      if(!repetition)trajet.allure=Math.min(1.7,trajet.allure+.27);
      return true;
    }
    const cible=repere(sens,tactile);
    if(!cible){
      if(trajet)annuler();
      // Même à la première ou dernière vue, un geste ne doit pas
      // devenir un clic sur le bouton qui se trouve sous le doigt.
      return tactile;
    }
    if(repetition&&sens===dernierSens&&performance.now()-derniereFin<180)return true;
    aller(cible,sens,null,tactile);
    return true;
  }
  function terminer(){
    if(trajet||barre||doigt||!accessible())return;
    if(mesure||!scenes.length){cancelAnimationFrame(mesure);mesurer()}
    const y=scrollY;
    if(lecture&&y>=haut(collection)-2)return;
    if(scenes.some(s=>y>=s.a-2&&y<=s.b+2))return;
    const cible=repere(dir);
    if(cible)aller(cible,dir);
  }
  function attendre(ms=145){
    clearTimeout(relance);relance=setTimeout(terminer,ms);
  }
  addEventListener("scroll",()=>{
    const y=scrollY;
    // La caméra a déjà enregistré cette position dans pose(). Pendant une
    // rafale, ne pas interroger les dimensions à chaque écho de scrollTo.
    // Les changements de fenêtre sont aussi suivis par les deux resize.
    if(trajet?.tactile&&Math.abs(y-dernier)<.6)return;
    if(telephone.matches&&!zoom()&&(largeur!==innerWidth||hauteur!==innerHeight)){
      reevaluer();return;
    }
    if(Math.abs(y-dernier)<.6)return;
    if(trajet&&Math.abs(y-dernier)>2)annuler();
    dir=y>dernier?1:-1;dernier=y;
    if(!trajet&&!doigt&&!barre&&!reduit.matches)attendre();
  },{passive:true});
  addEventListener("wheel",e=>{
    if(!e.cancelable||e.defaultPrevented||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||champ(e.target)||
       Math.abs(e.deltaY)<=Math.abs(e.deltaX)||!accessible())return;
    const t=performance.now(),suite=t-molette<125;
    molette=t;
    if(Math.abs(e.deltaY)<1&&e.deltaMode===0&&trajet){e.preventDefault();return}
    if(avancer(Math.sign(e.deltaY),suite))e.preventDefault();
  },{passive:false});
  // Un axe par contact. Pendant le duel, le même doigt peut repartir
  // dans l'autre sens. Certains navigateurs omettent touchmove.
  addEventListener("touchstart",e=>{
    const p=e.touches[0];
    doigt=null;
    if(e.touches.length!==1||champ(e.target)||!libre()||zoom())return;
    const mobile=telephone.matches,cartes=mobile&&studio.contains(e.target)&&!e.target.closest(".guide,.direct");
    if(reduit.matches&&!cartes)return;
    doigt={x:p.clientX,y:p.clientY,id:p.identifier,actif:false,mobile,cartes};
  },{passive:true});
  function balayer(e,p){
    if(!doigt||!p||zoom())return;
    if(e.type!=="pointermove"&&doigt.id!==p.identifier)return;
    if(doigt.actif){
      if(e.cancelable)e.preventDefault();
      if(doigt.sens&&trajet?.film&&!trajet.suspendu){
        // Mesurer depuis l'extrémité du geste, même si le doigt ne repasse
        // pas par son point de départ. Le bruit et les événements doublés
        // ne doivent ni inverser le film ni empiler une carte de plus.
        const recul=(p.clientY-doigt.extreme)*doigt.sens;
        if(recul<0)doigt.extreme=p.clientY;
        else if(recul>=14&&avancer(-doigt.sens,false,true)){
          doigt.sens=-doigt.sens;
          doigt.extreme=p.clientY;
        }
      }
      return;
    }
    const dx=doigt.x-p.clientX,dy=doigt.y-p.clientY,x=Math.abs(dx),y=Math.abs(dy);
    if(!doigt.mobile){
      if(!e.cancelable||x>y||y<5)return;
    }else if(x>y){
      if(x<9)return;
      // Une dérive latérale du pouce ne verrouille pas le geste tant
      // qu'aucune carte ne peut être balayée à cet endroit.
      if(trajet?.film||!doigt.cartes)return;
      if(x<y*1.15||trajet||!libre()){doigt=null;return}
      const choix=studio.querySelector(".choix");
      if(choix.inert||!studio.matches(".visible:not(.statique)")||choix.closest(".arrivee")){doigt=null;return}
      doigt.actif=true;
      if(e.cancelable)e.preventDefault();
      choix.querySelector(dx>0?".suite":".recul").click();
      return;
    }else if(reduit.matches||y<2||y<x*1.12)return;
    doigt.actif=avancer(Math.sign(dy),false,doigt.mobile);
    if(!doigt.actif){doigt=null;return}
    if(doigt.mobile&&trajet?.film){
      doigt.sens=Math.sign(dy);doigt.extreme=p.clientY;
    }
    if(e.cancelable)e.preventDefault();
  }
  addEventListener("pointermove",e=>{
    if(e.pointerType==="touch"&&e.isPrimary&&doigt?.mobile&&(!doigt.actif||doigt.sens))balayer(e,e);
  },{passive:false});
  addEventListener("touchmove",e=>{
    if(e.touches.length!==1){doigt=null;return}
    balayer(e,e.touches[0]);
  },{passive:false});
  addEventListener("touchend",e=>{
    if(doigt?.mobile&&!e.touches.length)balayer(e,e.changedTouches[0]);
    const glisse=doigt?.actif;
    doigt=null;
    if(glisse&&!trajet)attendre();
  },{passive:false});
  addEventListener("touchcancel",()=>{doigt=null},{passive:true});
  function interaction(el){
    if(el?.closest?.("#collection,#panier,#confirmation,#aide,.pied-boutique")&&
       el.closest("button,a,summary,input,select,textarea")){
      lecture=true;annuler();
    }
  }
  document.addEventListener("focusin",e=>interaction(e.target));
  addEventListener("pointerdown",e=>{
    // Sur un bouton produit, attendre de distinguer appui et balayage.
    if(e.pointerType==="touch"&&telephone.matches)return;
    interaction(e.target);
    if(e.pointerType==="mouse"&&e.clientX>=document.documentElement.clientWidth){barre=true;lecture=false;annuler()}
  },{passive:true});
  addEventListener("pointerup",()=>{if(barre){barre=false;attendre(60)}},{passive:true});
  addEventListener("keydown",e=>{
    if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||champ(e.target)||!accessible())return;
    // Tab peut rester dans la barre fixe. Le focus sur une véritable
    // destination est traité par focusin ou le défilement natif.
    if(e.key==="Home"||e.key==="End"){annuler();lecture=false;return}
    if(e.key===" "&&e.target.closest?.("button,a,summary,[role=button]"))return;
    const sens=e.key===" "?(e.shiftKey?-1:1):({PageDown:1,PageUp:-1,ArrowDown:1,ArrowUp:-1})[e.key];
    if(sens&&avancer(sens,e.repeat))e.preventDefault();
  });
  function duel(){
    mesurer();
    if(!accessible())return;
    const y=scrollY,studioY=scenes[1].a;
    if(y>studioY+2)aller(scenes[1],-1,()=>aller(scenes[0],-1));
    else if(y>=studioY-2)aller(scenes[0],-1);
    else aller(scenes[1],1);
  }
  document.addEventListener("click",e=>{
    if(telephone.matches)interaction(e.target);
    const a=e.target.closest?.("a[href^='#']");
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
    if(a||e.target.closest?.("[data-heure]")){annuler();lecture=true}
    if(a?.hash==="#duel"&&!reduit.matches){
      e.preventDefault();
      if(location.hash!=="#duel")history.pushState(null,"","#duel");
      duel();
    }
  });
  addEventListener("hashchange",()=>{annuler();if(location.hash==="#duel")duel()});
  addEventListener("resize",()=>{
    if(!scenes.length)return;
    if(telephone.matches)clearTimeout(relance);
    else if(!trajet)attendre(220);
    reevaluer();
  });
  window.visualViewport?.addEventListener("resize",()=>{
    if(trajet?.tactile&&!zoom()&&(largeur!==innerWidth||hauteur!==innerHeight))reevaluer();
  });
  if(window.ResizeObserver){
    const ro=new ResizeObserver(()=>{if(!scenes.length)mesurer();else reevaluer()});
    for(const el of [studio,collection,...articles])if(el)ro.observe(el);
  }
  reduit.addEventListener("change",()=>{annuler();reevaluer()});
  document.addEventListener("visibilitychange",()=>{
    synchroniserPanneau();
    if(document.hidden)return;
    if(trajet)trajet.blocage=0;
    reevaluer();if(!trajet)attendre();
  });
  addEventListener("pageshow",e=>{if(e.persisted){reevaluer();if(!trajet)attendre()}});
  if(!window.ResizeObserver)reevaluer();
  if(location.hash==="#duel"&&!reduit.matches)addEventListener("load",()=>requestAnimationFrame(duel),{once:true});
})();
