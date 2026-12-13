/* Un geste désigne une destination. La caméra, le film et le ciel
   partagent la position réelle du document, y compris au retour. */
(()=>{
  "use strict";
  const q=s=>document.querySelector(s), studio=q("#energies"), galerie=q(".galerie-duel");
  if(!studio||!galerie)return;
  const reduit=matchMedia("(prefers-reduced-motion: reduce)");
  const collection=q("#collection"),menu=q(".menu-k"),haut=el=>Math.round(el.getBoundingClientRect().top+scrollY);
  const articles=[...collection.querySelectorAll(".chapitre"),q("#panier"),q("#confirmation"),q("#aide")];
  const paliers=[...studio.querySelectorAll(".paliers i")];
  let scenes=[],trajet=null,raf=0,mesure=0,relance=0,dernier=0,dir=1,doigt=null;
  let molette=0,derniereFin=0,dernierSens=0,barre=false,lecture=false;
  const filmDuel=galerie.querySelector("video");
  const accessible=()=>!reduit.matches&&!document.hidden&&!q("dialog[open],.nav.guide-ouvert,.nav.apercu-ouvert")&&menu?.getAttribute("aria-expanded")!=="true";
  const champ=el=>el?.closest?.("input,textarea,select,[contenteditable=true],dialog,.liaisons.ouverte-k,.guide-orbite,.apercu-panier");
  function mesurer(){
    mesure=0;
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
      const y=trajet.sens>0?cible.a:cible.b;
      if(Math.abs(y-trajet.fin)>1){
        const reste=Math.max(180,trajet.duree-trajet.temps);
        Object.assign(trajet,{depart:scrollY,fin:y,duree:reste,temps:0,avant:performance.now()});
      }
    }
  }
  function reevaluer(){if(!mesure)mesure=requestAnimationFrame(mesurer)}
  function annuler(){
    clearTimeout(relance);
    if(raf)cancelAnimationFrame(raf);
    raf=0;trajet=null;
  }
  function pose(y){
    scrollTo({top:y,behavior:"instant"});
    dernier=scrollY;
  }
  // Rampe courte puis vitesse constante pour tenir la cadence du film.
  function progression(t,film){
    if(!film)return t*t*(3-2*t);
    const r=.064;
    return t<r?t*t/(2*r*(1-r)):t>1-r?1-(1-t)**2/(2*r*(1-r)):(t-r/2)/(1-r);
  }
  function tracer(t){
    raf=0;
    const v=trajet;
    if(!v)return;
    let dt=Math.max(0,Math.min(70,t-v.avant));
    // Laisser respirer un décodeur occupé. Ne jamais bloquer sur un fichier
    // absent ou un appareil qui utilise l'affiche de secours.
    if(v.film&&filmDuel.seeking&&!filmDuel.parentElement.querySelector(".lecture-duel")&&!filmDuel.error){
      if(filmDuel.currentTime!==v.image){
        v.image=filmDuel.currentTime;v.recherche=t;
      }
      if(t-v.recherche>80&&v.retard<1150){
        v.retard+=dt;
        dt*=.048;
      }
    }else v.recherche=t;
    v.avant=t;
    v.vitesse+=(v.allure-v.vitesse)*(1-Math.exp(-dt/105));
    v.temps+=dt*v.vitesse;
    if(v.temps>=v.duree){
      trajet=null;pose(v.fin);
      derniereFin=performance.now();dernierSens=v.sens;
      v.suite?.();
      return;
    }
    const p=progression(v.temps/v.duree,v.film);
    pose(v.depart+(v.fin-v.depart)*p);
    raf=requestAnimationFrame(tracer);
  }
  function aller(cible,sens,suite=null){
    if(!cible)return;
    annuler();
    const depart=scrollY,fin=sens>0?cible.a:cible.b,ecart=Math.abs(fin-depart);
    if(ecart<=2){pose(fin);suite?.();return}
    const h=Math.max(1,scenes[1].a);
    const film=depart<=h+2&&fin<=h+2;
    if(film)dispatchEvent(new Event("orbite:depart-duel"));
    const temps=film?Math.max(250,3850*ecart/h):
      Math.min(1150,Math.max(320,815*Math.sqrt(ecart/innerHeight)));
    trajet={nom:cible.nom,depart,fin,sens,film,suite,temps:0,duree:temps,retard:0,image:-1,recherche:performance.now(),avant:performance.now(),allure:1,vitesse:1};
    dir=sens;
    raf=requestAnimationFrame(tracer);
  }
  function repere(sens){
    const y=scrollY;
    for(let i=0;i<scenes.length;i++){
      const s=scenes[i];
      if(y<s.a-2)return sens>0?s:scenes[i-1];
      if(y<=s.b+2){
        if(sens>0)return y>=s.b-2?scenes[i+1]:null;
        return y<=s.a+2?scenes[i-1]:null;
      }
    }
    return null;
  }
  function avancer(sens,repetition=false){
    if(!accessible())return false;
    lecture=false;
    if(mesure||!scenes.length){cancelAnimationFrame(mesure);mesurer()}
    if(trajet&&trajet.sens===sens){
      if(!repetition)trajet.allure=Math.min(1.7,trajet.allure+.27);
      return true;
    }
    const cible=repere(sens);
    if(!cible){
      if(trajet)annuler();
      return false;
    }
    if(repetition&&sens===dernierSens&&performance.now()-derniereFin<180)return true;
    aller(cible,sens);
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
  // Le premier glissement vertical engage le trajet. Le zoom à deux
  // doigts, les menus et le balayage horizontal restent natifs.
  addEventListener("touchstart",e=>{
    const p=e.touches[0];
    doigt=e.touches.length===1&&!champ(e.target)&&accessible()?{x:p.clientX,y:p.clientY,actif:false}:null;
  },{passive:true});
  addEventListener("touchmove",e=>{
    if(!doigt||!e.cancelable||e.touches.length!==1)return;
    const p=e.touches[0],x=doigt.x-p.clientX,y=doigt.y-p.clientY;
    if(doigt.actif){e.preventDefault();return}
    if(Math.abs(x)>Math.abs(y)||Math.abs(y)<5)return;
    if(avancer(Math.sign(y))){doigt.actif=true;e.preventDefault()}
    else doigt=null;
  },{passive:false});
  const relacher=()=>{const glisse=doigt?.actif;doigt=null;if(glisse&&!trajet)attendre()};
  addEventListener("touchend",relacher,{passive:true});
  addEventListener("touchcancel",relacher,{passive:true});
  function interaction(el){
    if(el?.closest?.("#collection,#panier,#confirmation,#aide,.pied-boutique")&&
       el.closest("button,a,summary,input,select,textarea")){
      lecture=true;annuler();
    }
  }
  document.addEventListener("focusin",e=>interaction(e.target));
  addEventListener("pointerdown",e=>{
    interaction(e.target);
    if(e.pointerType==="mouse"&&e.clientX>=document.documentElement.clientWidth){barre=true;lecture=false;annuler()}
  },{passive:true});
  addEventListener("pointerup",()=>{if(barre){barre=false;attendre(60)}},{passive:true});
  addEventListener("keydown",e=>{
    if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||champ(e.target)||!accessible())return;
    if(["Tab","Home","End"].includes(e.key)){annuler();if(e.key!=="Tab")lecture=false;return}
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
  addEventListener("resize",()=>{if(scenes.length){reevaluer();if(!trajet)attendre(220)}});
  if(window.ResizeObserver){
    const ro=new ResizeObserver(()=>{if(!scenes.length)mesurer();else reevaluer()});
    for(const el of [studio,collection,...articles])if(el)ro.observe(el);
  }
  reduit.addEventListener("change",()=>{annuler();reevaluer()});
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden){reevaluer();if(!trajet)attendre()}
  });
  addEventListener("pageshow",e=>{if(e.persisted){reevaluer();if(!trajet)attendre()}});
  if(!window.ResizeObserver)reevaluer();
  if(location.hash==="#duel"&&!reduit.matches)addEventListener("load",()=>requestAnimationFrame(duel),{once:true});
})();
