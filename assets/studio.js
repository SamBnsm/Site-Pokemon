/* [NOM] — enrichissements progressifs. Le panier reste indépendant de ce script. */
(() => {
  "use strict";
  const q = s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const mouvement = matchMedia("(prefers-reduced-motion:no-preference)");
  // Le contexte audio est créé par un clic explicite. Aucun fichier ni signal réseau.
  const son=q(".audio");
  let contexte,actif=false;
  function note(frequence){
    if(!actif || !contexte)return;
    const t=contexte.currentTime, onde=contexte.createOscillator(), gain=contexte.createGain();
    onde.frequency.value=frequence;
    onde.frequency.exponentialRampToValueAtTime(frequence*1.48,t+.088);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.034,t+.009);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.145);
    onde.connect(gain);gain.connect(contexte.destination);
    onde.start(t);onde.stop(t+.16);
  }
  if(son && window.AudioContext){
    son.hidden=false;
    son.addEventListener("click",async()=>{
      try{
        contexte ||= new AudioContext();
        if(!actif)await contexte.resume();
        actif=!actif;
        son.setAttribute("aria-pressed",String(actif));
        son.title=actif?"Couper le son":"Activer le son";
        son.setAttribute("aria-label",son.title);
        note(560);
      }catch{son.hidden=true}
    });
    for(const confirmation of all("[data-panier-confirmation]"))new MutationObserver(()=>{if(confirmation.querySelector("a"))note(690)}).observe(confirmation,{childList:true});
  }
  if(!q(".ouverture"))return;

  // Les liens internes utilisent le défilement et l’historique natifs.
  // Ouvrir les renseignements avant que le navigateur ne calcule la destination.
  function ouvrir(hash){
    const cible=document.getElementById(hash.slice(1));
    if(cible?.matches("details.volet"))cible.open=true;
    return cible;
  }
  document.addEventListener("click",event=>{
    const a=event.target.closest('a[href^="#"]');
    if(!a || event.defaultPrevented || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey)return;
    const cible=ouvrir(a.hash);
    if(cible?.matches("details"))cible.querySelector("summary").focus({preventScroll:true});
  });
  function retrouver(){
    const cible=ouvrir(location.hash);
    if(cible?.matches("details.volet"))cible.querySelector("summary").focus({preventScroll:true});
  }
  retrouver();
  window.addEventListener("hashchange",retrouver);
  if(location.hash==="#details")location.replace("#collection");

  // Anciennes versions des navigateurs sans timelines CSS. Un seul rappel
  // par image, avec lectures regroupées et effets limités aux objets visibles.
  if(CSS.supports("animation-timeline:view()") && CSS.supports("animation-range:exit 0% exit 100%"))return;
  const bandes=all(".bande div,.trajectoire,.envol");
  let frame=0;
  function mouvementNatif(){
    frame=0;
    if(!mouvement.matches){
      bandes.forEach(el=>el.style.removeProperty("transform"));
      return;
    }
    const h=innerHeight;
    const boxes=bandes.map(el=>el.parentElement.getBoundingClientRect());
    for(const [i,el] of bandes.entries()){
      const {top,bottom,height}=boxes[i];
      if(top>h || bottom<0)continue;
      const p=(h-top)/(h+height);
      if(el.matches(".bande div"))el.style.transform="translate3d("+(-p*26)+"%,0,0)";
      else if(el.matches(".trajectoire"))el.style.transform="rotate("+(p*48)+"deg)";
      else el.style.transform="rotate("+(-scrollY/h*16)+"deg)";
    }
  }
  const planifier=()=>{if(mouvement.matches&&bandes.length&&!frame)frame=requestAnimationFrame(mouvementNatif)};
  window.addEventListener("scroll",planifier,{passive:true});
  window.addEventListener("resize",planifier);
  mouvement.addEventListener("change",()=>{
    if(mouvement.matches){planifier();return}
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    for(const el of bandes)el.style.removeProperty("transform");
  });
  planifier();
})();
