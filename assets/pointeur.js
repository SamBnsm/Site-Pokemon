/* Pointeur Zeno Shop. Les gestes, le défilement et le focus restent natifs. */
(() => {
  "use strict";
  const media=matchMedia("(prefers-reduced-motion:no-preference) and (forced-colors:none)");
  const fin=matchMedia("(any-pointer:fine)");
  const racine=document.documentElement;
  const choix=document.querySelector("#energies .choix");
  const boutons=".invitation,.bouton,.liaisons a,.nav-panier,.ouvrir-guide,.nav button";
  const exclus="input,textarea,select,iframe,dialog,[role=dialog],[contenteditable],:disabled,[aria-disabled=true]";
  const cartes=".fiche-kanto,.macro-cadre,.inspecter,.panier-miniature,[data-index],[data-cursor-icon]";
  const borner=(v,min,max)=>Math.max(min,Math.min(max,v));

  function installer(){
    if(!media.matches)return;
    const css=getComputedStyle(racine);
    const option=(nom,defaut=1)=>parseFloat(css.getPropertyValue("--"+nom).trim()||defaut);
    const curseur=option("pointeur"),aimant=option("aimant"),force=borner(option("force"),0,2);
    const duree=Math.max(1,option("suivi-pointeur",550));
    const maintien=Math.max(0,option("maintien-tactile",200));
    const interaction=new AbortController(), options={passive:true,signal:interaction.signal};
    const outil=document.createElement("div");
    outil.className="viseur lx-suiveur est-cache";
    outil.setAttribute("aria-hidden","true");
    const disque=document.createElement("span"),axe=document.createElement("div");
    disque.className="lx-suiveur__disque";
    axe.innerHTML='<span class="lx-suiveur__icone"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8"/></svg></span>';
    outil.append(disque,axe);
    if(curseur)document.body.append(outil);

    let x=0,y=0,px=0,py=0,x0=0,y0=0,temps=duree,dernier=0,frame=0;
    let gain=1,gainDepart=1,gainFin=1,tempsGain=500;
    let actif=false,lire=false,cible=null,objet=null,contact=null,attente=0,finScroll=0;
    function quitter(){
      if(!objet)return;
      delete objet.dataset.survol;
      for(const nom of ["--rx","--ry","--x","--y","--aimant-x","--aimant-y"])objet.style.removeProperty(nom);
      objet=null;
    }
    function masquer(){
      clearTimeout(attente);clearTimeout(finScroll);
      if(frame)cancelAnimationFrame(frame);
      frame=dernier=0;actif=lire=false;cible=contact=null;
      gain=gainFin=gainDepart=1;tempsGain=500;
      quitter();
      if(racine.classList.contains("souris-active"))racine.classList.remove("souris-active");
      outil.className="viseur lx-suiveur est-cache";
      delete outil.dataset.sur;
    }
    function etat(el,volume){
      if(volume||el.closest(cartes))return "carte";
      if(el.closest("a,button,summary,label,[role=button]"))return "lien";
      if(choix&&!choix.inert&&!choix.hidden&&!choix.closest(".statique")&&
         choix.style.visibility!=="hidden"&&el.closest("#energies .plateau"))return "drag";
      return "";
    }
    function lireSurvol(){
      const el=cible||document.elementFromPoint(x,y);
      if(!el||el.closest(exclus)||document.querySelector("dialog[open]")){masquer();return}
      const volume=el.closest(".volume,.vitrine");
      const element=contact===null?(volume||(aimant&&force?el.closest(boutons):null)):null;
      const mode=etat(el,volume),rect=element?.getBoundingClientRect();
      if(element!==objet)quitter();
      if(outil.dataset.sur!==mode){
        outil.dataset.sur=mode;
        outil.classList.toggle("est-lien",mode==="lien");
        outil.classList.toggle("est-icone",mode==="carte");
        const suivant=mode==="carte"?2:1;
        if(suivant!==gainFin){gainDepart=gain;gainFin=suivant;tempsGain=0}
      }
      if(!rect?.width||!rect.height)return;
      objet=element;
      const dx=borner(2*(x-rect.left)/rect.width-1,-1,1);
      const dy=borner(2*(y-rect.top)/rect.height-1,-1,1);
      const poser=(nom,v,unite)=>element.style.setProperty("--"+nom,v.toFixed(2)+unite);
      if(volume){
        if(!volume.hasAttribute("data-survol"))volume.dataset.survol="";
        poser("rx",-10*dy,"deg");poser("ry",13*dx,"deg");
        poser("x",50+50*dx,"%");poser("y",50+50*dy,"%");
      }else{
        poser("aimant-x",dx*Math.min(rect.width*.052,9)*force,"px");
        poser("aimant-y",dy*Math.min(rect.height*.07,5)*force,"px");
      }
    }
    function demander(){if(!frame)frame=requestAnimationFrame(suivre)}
    function suivre(t){
      frame=0;
      if(lire){lire=false;lireSurvol()}
      if(!actif||!curseur)return;
      // Courbes du site de référence. L'axe de la flèche reste vertical.
      const dt=dernier?borner(t-dernier,0,64):1000/60;
      dernier=t;
      temps=Math.min(duree,temps+dt);
      const k=temps===duree?1:1-2**(-10*temps/duree);
      px=x0+(x-x0)*k;py=y0+(y-y0)*k;
      tempsGain=Math.min(500,tempsGain+dt);
      gain=gainDepart+(gainFin-gainDepart)*(1-(1-tempsGain/500)**2);
      const dx=x-px,dy=y-py;
      const etirement=Math.min(Math.hypot(dx,dy)*.001,.15)*gain;
      const angle=etirement?Math.atan2(dy,dx)*180/Math.PI:0;
      outil.style.transform="translate3d("+px.toFixed(2)+"px,"+py.toFixed(2)+"px,0) rotate("+angle.toFixed(2)+"deg) scale("+
        (1+etirement).toFixed(4)+","+(1-etirement).toFixed(4)+")";
      axe.style.transform=angle?"rotate("+(-angle).toFixed(2)+"deg)":"";
      if(outil.classList.contains("est-cache")){
        outil.classList.remove("est-cache");
        if(contact===null)racine.classList.add("souris-active");
      }
      if(temps<duree||tempsGain<500)demander();
      else dernier=0;
    }
    function placer(e){
      x=e.clientX;y=e.clientY;
      if(actif){x0=px;y0=py;temps=0}
      else {px=x0=x;py=y0=y;temps=duree}
      cible=contact===null?e.target:null;
      actif=lire=true;demander();
    }
    function actualiser(){
      if(!actif||contact!==null)return;
      lire=true;cible=null;demander();
    }
    function deplacer(e){
      if(document.hidden)return;
      if(e.pointerType==="mouse"){
        if(!fin.matches)return;
        if(contact!==null)masquer();
      }else if(contact!==e.pointerId)return;
      placer(e);
    }
    // Une fois le défilement natif engagé, pointercancel peut précéder
    // la fin du geste. Touch Events fournit alors la suite des positions.
    const tactile="ontouchstart" in window;
    function relacher(){
      outil.classList.remove("est-appuye");
      attente=setTimeout(masquer,maintien);
    }
    if(tactile){
      document.addEventListener("touchstart",e=>{
        masquer();
        if(!curseur||e.touches.length!==1||e.target.closest(exclus))return;
        contact="doigt";
        placer(e.touches[0]);
        outil.classList.add("est-appuye");
      },options);
      document.addEventListener("touchmove",e=>{
        if(contact==="doigt"&&e.touches.length===1)placer(e.touches[0]);
      },options);
      document.addEventListener("touchend",()=>{
        if(contact==="doigt")relacher();
      },options);
      document.addEventListener("touchcancel",masquer,options);
    }
    document.addEventListener("pointermove",deplacer,options);
    document.addEventListener("pointerout",e=>{
      if(e.pointerType==="mouse"&&contact===null){
        if(e.relatedTarget)actualiser();else masquer();
      }
    },options);
    document.addEventListener("pointerdown",e=>{
      if(tactile&&e.pointerType==="touch")return;
      if(!e.isPrimary){masquer();return}
      if(e.pointerType!=="mouse"){
        masquer();
        if(!curseur||e.target.closest(exclus))return;
        contact=e.pointerId;
      }
      deplacer(e);
      if(e.button===0)outil.classList.add("est-appuye");
    },options);
    document.addEventListener("pointerup",e=>{
      if(contact==="doigt")return;
      if(contact===e.pointerId){relacher();return}
      outil.classList.remove("est-appuye");actualiser();
    },options);
    document.addEventListener("pointerleave",e=>{
      if(e.pointerType==="mouse"&&contact===null)masquer();
    },options);
    document.addEventListener("pointercancel",()=>{
      if(contact!=="doigt")masquer();
    },options);
    for(const nom of ["keydown","visibilitychange","contextmenu"])
      document.addEventListener(nom,masquer,options);
    for(const nom of ["blur","pagehide"])window.addEventListener(nom,masquer,options);
    document.addEventListener("scroll",()=>{
      if(!actif||contact!==null)return;
      quitter();clearTimeout(finScroll);finScroll=setTimeout(actualiser,95);
    },{...options,capture:true});
    document.addEventListener("toggle",e=>{
      if(e.target.matches("dialog[open]"))masquer();else actualiser();
    },{...options,capture:true});
    document.addEventListener("click",actualiser,{...options,capture:true});
    window.addEventListener("resize",masquer,options);
    fin.addEventListener("change",masquer,options);
    media.addEventListener("change",()=>{
      interaction.abort();masquer();outil.remove();
    },{once:true});
  }
  installer();
  media.addEventListener("change",installer);
})();
