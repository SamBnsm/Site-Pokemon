/* Banc d'essai réservé à /test-mobile/. Même page et même lecteur que la boutique.
   Les mesures ne quittent jamais l'onglet. Aucun geste sur un lien ou le panier. */
(() => {
  "use strict";
  if("scrollRestoration" in history)history.scrollRestoration="manual";
  const fond = document.querySelector(".fond-duel"), film = fond.querySelector("video");
  const studio = document.querySelector("#energies");
  const panneau = document.createElement("aside");
  panneau.id = "test-mobile";
  panneau.style.cssText = "position:fixed;inset:auto 10px max(12px,env(safe-area-inset-bottom)) 10px;z-index:2147483647;max-width:415px;margin:auto;padding:14px 16px;border:1px solid #fff4;border-radius:20px;background:#0a0c17f7;color:#fff4db;font:500 14px/1.45 system-ui;text-align:left;letter-spacing:normal;max-height:83svh;overflow:auto;pointer-events:none;box-shadow:0 6px 26px #0005";
  document.body.append(panneau);
  const titre = document.createElement("strong"), texte = document.createElement("div");
  titre.style.cssText = "font:750 16px/1.45 system-ui;display:block;margin:0 0 4px";
  texte.style.whiteSpace = "pre-line";
  panneau.append(titre,texte);
  function afficher(nom,message){
    titre.textContent=nom;
    texte.textContent=message;
  }
  function bouton(nom,action){
    const b=document.createElement("button");
    b.type="button";b.textContent=nom;
    b.style.cssText="font:700 14px system-ui;padding:9px 13px;border-radius:28px;background:#fff3dc;color:#0b0c16;pointer-events:auto;margin:10px 6px 0 0";
    b.onclick=action;panneau.append(b);
  }
  const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent);
  const appareil=iOS?"iOS":/Android/.test(navigator.userAgent)?"Android":"Navigateur";
  const nom=appareil+" · "+innerWidth+" × "+innerHeight;
  const pause=ms=>new Promise(fin=>setTimeout(fin,ms));
  const calme=matchMedia("(prefers-reduced-motion: reduce)");
  if(calme.matches||navigator.connection?.saveData||!document.documentElement.classList.contains("parcours-tactile")){
    afficher(nom,calme.matches?"Animations réduites. La lecture automatique est désactivée.":navigator.connection?.saveData?"Économiseur de données actif. Vidéo désactivée.":"Ouvre ce lien en portrait sur ton téléphone.");
    return;
  }
  let phase=null,manuel=false,fini=false,arret=false,frame=0,dernier=-1,moteur="",rappel=0;
  let presentation=-1,compteur=0;
  const bilan=[];
  const h=()=>Math.round(studio.getBoundingClientRect().top+scrollY);
  function video(t,info){
    presentation=Math.round(info.mediaTime*24);compteur++;
    rappel=film.requestVideoFrameCallback(video);
  }
  if(film.requestVideoFrameCallback)rappel=film.requestVideoFrameCallback(video);
  function relever(){
    const a=phase;
    if(!a)return;
    const c=fond.querySelector(".lecture-duel");
    const relai=c&&fond.classList.contains("relai");
    let n=-1;
    if(fond.classList.contains("projete")){
      if(relai){
        n=Math.floor(Number(c.dataset.temps)*24);
        moteur="Canvas";
      }else if(!film.seeking&&film.readyState>=2){
        n=Math.min(71,Math.floor(film.currentTime*24));
        moteur="Vidéo";
      }
    }
    const t=Math.round(performance.now()-a.debut);
    if(n>=0&&n!==dernier){
      if(a.images.length)a.ecart=Math.max(a.ecart,t-a.temps);
      if(dernier>=0&&Math.abs(n-dernier)>1)a.sauts++;
      if(dernier>n&&a.retour!==null&&a.delai===null)a.delai=t-a.retour;
      a.images.push(n);
      dernier=n;a.temps=t;
    }
    if(!relai&&presentation>=0&&compteur!==a.numero){
      a.presentations.add(presentation);a.numero=compteur;
    }
    a.maximum=Math.max(a.maximum,scrollY);
    frame=requestAnimationFrame(relever);
  }
  function debut(libelle){
    dernier=-1;
    phase={libelle,debut:performance.now(),images:[],numero:compteur,presentations:new Set(),
      maximum:scrollY,sauts:0,ecart:0,retour:null,delai:null};
    if(presentation>=0)phase.presentations.add(presentation);
    relever();
  }
  function marquerRetour(){
    if(phase&&phase.retour===null)phase.retour=Math.round(performance.now()-phase.debut);
  }
  function clore(arrive){
    cancelAnimationFrame(frame);
    const a=phase;phase=null;
    const points=a.images;
    const distinctes=new Set(points).size;
    const mesure=a.retour===null?distinctes+"/72 · pause max "+a.ecart+" ms":
      (a.delai===null?"retour non mesuré":"retour "+a.delai+" ms")+" · "+(a.sauts?a.sauts+" saut"+(a.sauts===1?"":"s"):"aucun saut");
    const compte=moteur==="Vidéo"&&a.retour===null&&a.presentations.size?" ("+a.presentations.size+" signalées à l’écran)":"";
    bilan.push(a.libelle+"   "+mesure+compte+(arrive?"":" · incomplet"));
  }
  function resultat(message){
    fini=true;
    if(rappel)film.cancelVideoFrameCallback?.(rappel);
    afficher(nom+" · "+(moteur||"aucune image"),[...bilan,message,
      "Envoie une capture de ce résultat dans la conversation. Aucune mesure n’est transmise automatiquement."].filter(Boolean).join("\n"));
    panneau.style.pointerEvents="auto";
    bouton("Recommencer",()=>location.reload());
    bouton("Ouvrir la boutique",()=>location.assign("../"));
    panneau.dataset.fini="oui";
  }
  const attendre=async(test,duree)=>{
    const fin=performance.now()+duree;
    while(!test()){
      if(arret||performance.now()>=fin||document.hidden)return false;
      await pause(22);
    }
    return true;
  };
  // Émettre sur le décor, en empruntant les mêmes écouteurs que les gestes.
  let id=0;
  function geste(sens){
    const x=Math.floor(innerWidth*.52),y=Math.floor(innerHeight*.48);
    const contact={identifier:++id,clientX:x,clientY:y};
    function emettre(type){
      const e=new Event(type,{bubbles:true,cancelable:true});
      const p={...contact};
      Object.defineProperties(e,{touches:{value:type==="touchend"?[]:[p]},changedTouches:{value:[p]}});
      fond.dispatchEvent(e);
    }
    emettre("touchstart");contact.clientY-=12*sens;emettre("touchmove");emettre("touchend");
  }
  let origine=null;
  addEventListener("touchstart",e=>{
    if(!e.isTrusted||fini||panneau.contains(e.target))return;
    if(!manuel){arret=true;return}
    origine=e.touches[0]?.clientY;
  },{passive:true,capture:true});
  function toucher(e){
    if(!manuel||!phase||origine==null||!e.isTrusted)return;
    if((e.touches?.[0]||e.changedTouches?.[0]||e).clientY>origine+2)marquerRetour();
  }
  for(const type of ["touchmove","touchend"])addEventListener(type,toucher,{passive:true,capture:true});
  addEventListener("pointermove",e=>{if(e.pointerType==="touch")toucher(e)},{passive:true,capture:true});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)arret=true});
  async function lancer(){
    afficher("Test automatique · 1/3","Garde cet onglet ouvert sans toucher l’écran pendant le combat.");
    if(!await attendre(()=>!document.documentElement.classList.contains("intro")&&studio.querySelector(".paliers"),8000))
      return resultat("Démarrage interrompu.");
    const fin=h();
    for(const sens of [1,-1]){
      const aller=sens>0;
      if(!aller)afficher("Test automatique · 2/3","Lecture en sens inverse.");
      debut(aller?"Descente":"Remontée");geste(sens);
      const ok=await attendre(()=>Math.abs(scrollY-(aller?fin:0))<2,7500);
      await pause(145);
      clore(ok);
      if(arret||!ok)return resultat(arret?"Test interrompu. Relance le test.":"La destination n’a pas été atteinte.");
    }
    afficher("Test automatique · 3/3","Trois gestes rapides puis inversion.");
    debut("Rafale");
    for(let i=0;i<3;i++){geste(1);await pause(66)}
    const avance=await attendre(()=>scrollY>fin*.27,2400);
    marquerRetour();geste(-1);
    const retour=await attendre(()=>scrollY<2,3200);
    await pause(175);
    clore(avance&&retour&&scrollY<2);
    if(arret||!retour)return resultat("Test interrompu ou retour bloqué.");
    afficher("À toi de jouer","Glisse 3 fois vite vers le haut, puis immédiatement vers le bas pour revenir au début.");
    panneau.dataset.manuel="oui";manuel=true;
    debut("Tes gestes");
    const demarre=await attendre(()=>scrollY>4,15000);
    if(!demarre){cancelAnimationFrame(frame);phase=null;return resultat("Gestes manuels non mesurés.")}
    const arrive=await attendre(()=>scrollY<2&&phase.maximum>4,9000);
    await pause(165);
    clore(arrive&&scrollY<2);
    resultat("");
  }
  lancer().catch(()=>resultat("Mesure interrompue dans ce navigateur."));
})();
