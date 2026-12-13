/* Sous la collection, les reliefs et les lettres ont leur propre cadence.
   Ni boucle d'animation ni écouteur de défilement. */
(() => {
  "use strict";
  const collection = document.getElementById("collection");
  if (!collection) return;
  const mouvement = matchMedia("(prefers-reduced-motion:no-preference)");
  const natif = CSS.supports("animation-timeline:view()") &&
    CSS.supports("animation-range:cover 0% cover 25%");

  function titrer(titre) {
    if (!natif || !titre || titre.children.length) return;
    const nom = titre.textContent.trim();
    const texte = document.createDocumentFragment();
    let i = 0;
    for (const mot of nom.split(" ")) {
      if (i) texte.append(" ");
      const groupe = document.createElement("span");
      groupe.className = "mot-objet";
      groupe.setAttribute("aria-hidden", "true");
      for (const lettre of mot) {
        const glyphe = document.createElement("span");
        glyphe.style.setProperty("--decalage", Math.min(i++ * .63, 8) + "%");
        glyphe.textContent = lettre;
        groupe.append(glyphe);
      }
      texte.append(groupe);
    }
    titre.setAttribute("aria-label", nom);
    titre.replaceChildren(texte);
  }

  function paysage(figure) {
    if (!figure) return;
    const soleil = document.createElement("div");
    soleil.className = "soleil-objet";
    soleil.setAttribute("aria-hidden", "true");
    const espace = "http://www.w3.org/2000/svg";
    const dessin = document.createElementNS(espace, "svg");
    dessin.setAttribute("viewBox", "0 0 400 240");
    const plans = [
      "M0 94 44 74 61 80 110 58 124 59 167 26 190 6 214 8 245 41 259 46 292 69 307 64 351 85 400 74V240H0Z",
      "M0 66 44 81 51 79 105 109 118 106 147 115 203 107 227 91 235 95 264 86 283 91 313 68 333 72 370 49 400 41V240H0Z",
      "M0 97 38 88 78 108 106 115 148 121 201 131 231 128 288 119 332 99 365 103 400 91V240H0Z",
      "M0 133H400V135H0ZM41 144H232L147 148H41ZM395 152H185L301 156H395ZM85 164H255L180 168H85ZM149 180H271L198 184Z"
    ];
    for (const d of plans) {
      const relief = document.createElementNS(espace, "path");
      relief.setAttribute("d", d);
      dessin.append(relief);
    }
    soleil.append(dessin);
    figure.querySelector(".disque")?.after(soleil);
  }

  const objets=collection.querySelectorAll("[data-produit]");
  function animerTitres() {
    if (!natif || !mouvement.matches) return;
    mouvement.removeEventListener("change", animerTitres);
    for (const objet of objets) titrer(objet.querySelector("h2"));
  }
  function decorer() {
    if (natif && !mouvement.matches) mouvement.addEventListener("change", animerTitres);
    else animerTitres();
    for(const objet of objets){
      paysage(objet.querySelector(".satellite"));
    }
  }
  // Les trois titres et les prix sont déjà dans le document. Ne construire
  // les plans animés qu’une fois le visiteur à trois écrans du premier objet.
  const differe=matchMedia("(max-width:540px), (max-width:980px) and (max-height:500px)").matches;
  const debut=differe&&["#duel","#contenu"].includes(location.hash);
  if (!("IntersectionObserver" in window) || (location.hash&&!debut)) decorer();
  else if(differe) {
    // Étaler le décodage des trois grandes illustrations sur le parcours.
    // Chaque fiche est prête avant son entrée, y compris via un raccourci.
    const approche=new IntersectionObserver(entrees=>{
      for(const {isIntersecting,target} of entrees){
        if(!isIntersecting)continue;
        approche.unobserve(target);
        target.classList.remove("differee");
        if(mouvement.matches)titrer(target.querySelector("h2"));
        paysage(target.querySelector(".satellite"));
      }
    },{rootMargin:Math.round(innerHeight*1.85)+"px 0px"});
    if(natif&&!mouvement.matches)mouvement.addEventListener("change",animerTitres);
    for(const objet of objets){
      objet.classList.add("differee");
      approche.observe(objet);
    }
  }
  else {
    const approche=new IntersectionObserver(entrees=>{
      if(!entrees.some(e=>e.isIntersecting))return;
      approche.disconnect();
      decorer();
    },{rootMargin:"2300px 0px"});
    approche.observe(collection);
  }
  for (const objet of objets) {
    const annonce = objet.querySelector("[data-panier-confirmation]");
    const plus = objet.querySelector("[data-panier-ajout] span");
    if (!annonce || !plus?.animate) continue;
    // Le mouvement confirme l'écriture réussie par le panier.
    let impulsion;
    new MutationObserver(() => {
      impulsion?.cancel();
      if (!mouvement.matches || !annonce.querySelector("a")) return;
      impulsion = plus.animate([
        { transform: "scale(1) rotate(0)" },
        { transform: "scale(.55) rotate(80deg)", offset: .26 },
        { transform: "scale(1.38) rotate(143deg)", offset: .62 },
        { transform: "scale(1) rotate(180deg)" }
      ], {duration: 440, easing: "ease-out"});
    }).observe(annonce, { childList: true });
  }
})();
