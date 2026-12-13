/* À l'entrée dans la fenêtre, lancer une animation de durée fixe.
   Les champs, prix et boutons restent en place tout au long du geste. */
(() => {
  if (!("IntersectionObserver" in window)) return;
  const elements=document.querySelectorAll(
    "#collection .index-collection,#collection .satellite,#collection .achat h2,"+
    "#panier .titre-page,#confirmation .titre-page,#aide > h2"
  );
  if (!elements.length) return;
  const mouvement=matchMedia("(prefers-reduced-motion:no-preference)");
  const observer=new IntersectionObserver(entrees=>{
    if (!mouvement.matches) return;
    for (const {target,isIntersecting,boundingClientRect:r} of entrees){
      if (!isIntersecting || !r.height) target.removeAttribute("data-lecture");
      else if (!target.hasAttribute("data-lecture")){
        target.dataset.lecture=r.top<0?"haut":"bas";
      }
    }
  });
  function activer(){
    observer.disconnect();
    for (const el of elements){
      el.removeAttribute("data-lecture");
      if (mouvement.matches) observer.observe(el);
    }
  }
  mouvement.addEventListener("change",activer);
  activer();
})();
