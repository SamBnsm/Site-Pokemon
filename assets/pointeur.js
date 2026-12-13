/* Souris uniquement. Le script ne modifie ni le focus ni les gestes du site. */
(() => {
  "use strict";
  const media=matchMedia("(pointer:fine) and (hover:hover) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
  const racine=document.documentElement;
  const choix=document.querySelector("#energies .choix");
  const boutons=".invitation,.bouton,.liaisons a,.nav-panier,.ouvrir-guide,.nav button";
  const exclus="form,input,textarea,select,dialog,[role=dialog],[contenteditable],iframe,:disabled,[aria-disabled=true]";
  const borner=(v,min,max)=>Math.max(min,Math.min(max,v));
  const placer=(el,x,y)=>el.style.transform="translate3d("+x.toFixed(2)+"px,"+y.toFixed(2)+"px,0)";

  function installer(){
    if(!media.matches)return;
    const css=getComputedStyle(racine);
    const option=(nom,defaut=1)=>parseFloat(css.getPropertyValue("--"+nom).trim()||defaut);
    const dureeClic=option("duree-clic",435),dureeTrace=option("duree-trainee",180);
    const curseur=option("pointeur"), aimant=option("aimant"), force=borner(option("force"),0,2);
    const inertie=borner(option("inertie",.17),.01,1);
    const interaction=new AbortController(), options={passive:true,signal:interaction.signal};
    const creer=(classe,balise="span")=>{
      const el=document.createElement(balise);
      el.className=classe;el.setAttribute("aria-hidden","true");el.hidden=true;
      if(curseur)document.body.append(el);
      return el;
    };
    const anneau=creer("viseur"), point=creer("point-souris"), onde=creer("onde-souris");
    const disque=document.createElement("span");
    anneau.append(disque);

    // Petit tampon centré sur le pointeur. Le coût reste fixe, même sur écran 4K.
    const toile=curseur&&option("trainee")?creer("trace-souris","canvas"):null;
    const ctx=toile?.getContext("2d");
    const traces=[];
    if(ctx){
      toile.width=toile.height=192;
      const lueur=ctx.createRadialGradient(0,0,0,0,0,1);
      lueur.addColorStop(0,css.getPropertyValue("--papier-interface").trim()||"#fff5e3");
      lueur.addColorStop(.24,css.getPropertyValue("--accent-interface").trim()||"#ff7044");
      lueur.addColorStop(1,"transparent");
      ctx.fillStyle=lueur;
    }
    function tracer(t){
      const p=traces.at(-1);
      if(deplace&&p&&Math.hypot(x-p.x,y-p.y)>145)traces.length=0;
      if(deplace&&(!p||Math.hypot(x-p.x,y-p.y)>2))traces.push({x,y,t});
      while(traces.length&&(t-traces[0].t>dureeTrace||traces.length>18))traces.shift();
      if(!traces.length){toile.hidden=true;return}
      placer(toile,x-96,y-96);
      ctx.resetTransform();ctx.clearRect(0,0,192,192);
      for(const p of traces){
        const vie=1-(t-p.t)/Math.max(1,dureeTrace), taille=3+6*vie;
        ctx.globalAlpha=vie*vie*.42;
        ctx.setTransform(taille,0,0,taille,96+p.x-x,96+p.y-y);
        ctx.fillRect(-1,-1,2,2);
      }
      toile.hidden=false;
    }

    let x,y,ax,ay,dernier=0,frame=0,cible=null,objet=null;
    let actif=false,lire=false,deplace=false,appui=false,echo;
    function quitter(){
      if(!objet)return;
      delete objet.dataset.survol;
      for(const nom of ["--rx","--ry","--x","--y","--aimant-x","--aimant-y"])objet.style.removeProperty(nom);
      objet=null;
    }
    function masquer(){
      if(frame)cancelAnimationFrame(frame);
      frame=dernier=0;actif=lire=deplace=appui=false;cible=null;
      quitter();traces.length=0;
      racine.classList.remove("souris-active");
      anneau.hidden=point.hidden=onde.hidden=true;
      delete anneau.dataset.sur;delete anneau.dataset.appui;
      if(toile)toile.hidden=true;
      echo?.cancel();
    }
    function etat(el,volume){
      if(volume||el.closest(".fiche-kanto,.macro-cadre,.inspecter"))return "carte";
      if(el.closest("a,button,summary,[role=button]"))return "lien";
      if(choix&&!choix.inert&&!choix.hidden&&!choix.closest(".statique")&&
         choix.style.visibility!=="hidden"&&el.closest("#energies .plateau"))return "drag";
      if(el.closest("img,picture"))return "carte";
      if(el.closest("p,h1,h2,h3,h4,h5,h6,li,dt,dd,small,blockquote,figcaption"))return "texte";
      return "";
    }
    function lireSurvol(){
      const el=cible||document.elementFromPoint(x,y);
      if(!el||el.closest(exclus)){masquer();return}
      const volume=el.closest(".volume,.vitrine");
      const element=volume||(aimant&&force?el.closest(boutons):null);
      const mode=etat(el,volume), rect=element?.getBoundingClientRect();
      if(element!==objet)quitter();
      if(anneau.dataset.sur!==mode){
        anneau.dataset.sur=point.dataset.sur=mode;
        disque.textContent=mode==="carte"?"Voir":mode==="drag"?"Drag":"";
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
      if(anneau.hidden){
        ax=x;ay=y;
        anneau.hidden=point.hidden=false;
        racine.classList.add("souris-active");
      }
      // Lerp normalisé à 60 Hz. Pas de boucle au repos.
      const k=1-Math.pow(1-inertie,Math.min(50,t-dernier)*.06);
      ax+=(x-ax)*k;ay+=(y-ay)*k;dernier=t;
      const enRoute=Math.abs(ax-x)+Math.abs(ay-y)>.3;
      if(!enRoute){ax=x;ay=y}
      if(deplace)placer(point,x,y);
      placer(anneau,ax,ay);
      if(ctx)tracer(t);
      deplace=false;
      if(enRoute||traces.length)demander();
    }
    function survol(e){
      if(e.pointerType!=="mouse"||document.hidden){masquer();return}
      x=e.clientX;y=e.clientY;cible=e.target;
      actif=lire=deplace=true;demander();
    }
    function actualiser(){
      if(!actif)return;
      lire=true;cible=null;demander();
    }
    document.addEventListener("pointermove",survol,options);
    document.addEventListener("pointerout",e=>e.relatedTarget?actualiser():masquer(),options);
    document.addEventListener("pointerdown",e=>{
      if(e.pointerType!=="mouse"){masquer();return}
      if(!curseur||e.button!==0||e.target.closest(exclus))return;
      survol(e);appui=true;anneau.dataset.appui="";
    },options);
    document.addEventListener("pointerup",e=>{
      if(!appui)return;
      appui=false;delete anneau.dataset.appui;
      if(e.target.closest(exclus)||!onde.animate)return;
      echo?.cancel();
      onde.style.translate=e.clientX+"px "+e.clientY+"px";onde.hidden=false;
      echo=onde.animate([{scale:".18",opacity:.8},{scale:"1",opacity:0}],
        {duration:dureeClic,easing:"cubic-bezier(.15,.55,.3,1)"});
      echo.onfinish=()=>{onde.hidden=true};
      actualiser();
    },options);
    for(const nom of ["pointerleave","pointercancel","keydown","visibilitychange"])document.addEventListener(nom,masquer,options);
    for(const nom of ["blur","pagehide"])window.addEventListener(nom,masquer,options);
    // Aucun calcul de cible ni de rectangle à chaque pas de la caméra.
    // Une souris immobile retrouve la cible réelle quand le mouvement finit.
    let finScroll=0;
    document.addEventListener("scroll",()=>{
      if(!actif)return;
      if(objet)quitter();
      clearTimeout(finScroll);finScroll=setTimeout(actualiser,95);
    },{...options,capture:true});
    interaction.signal.addEventListener("abort",()=>clearTimeout(finScroll),{once:true});
    for(const nom of ["click","toggle","close"])document.addEventListener(nom,actualiser,{...options,capture:true});
    window.addEventListener("resize",actualiser,options);
    media.addEventListener("change",()=>{
      interaction.abort();masquer();
      for(const el of [anneau,point,onde,toile])el?.remove();
    },{once:true});
  }
  installer();
  media.addEventListener("change",installer);
})();
